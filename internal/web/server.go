package web

import (
	"context"
	"embed"
	"encoding/json"
	"errors"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os/signal"
	"syscall"
	"time"

	"dsatutor/internal/chapter"
	"dsatutor/internal/practice"
	"dsatutor/internal/sandbox"
	"dsatutor/internal/tts"
	"dsatutor/internal/tutor"
)

//go:embed static/*
var staticFiles embed.FS
var staticSub, _ = fs.Sub(staticFiles, "static")

// Server hosts a minimal web UI to browse chapters and play storyboards.
type Server struct {
	chapters       []chapter.Chapter
	mux            *http.ServeMux
	handler        http.Handler // mux behind the cross-origin check
	practiceServer *PracticeServer
	tts            *tts.Service
	tutor          *tutor.Client
}

// NewServer wires handlers for static content and chapter data.
func NewServer(chapters []chapter.Chapter) *Server {
	s := &Server{
		chapters: chapters,
		mux:      http.NewServeMux(),
	}
	s.routes()
	return s
}

// NewServerWithPractice creates a server with practice problem support.
func NewServerWithPractice(chapters []chapter.Chapter, problemLoader *practice.ProblemLoader) *Server {
	s := &Server{
		chapters:       chapters,
		mux:            http.NewServeMux(),
		practiceServer: NewPracticeServer(problemLoader),
	}
	s.routes()
	return s
}

// ServeHTTP satisfies http.Handler.
func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.handler.ServeHTTP(w, r)
}

// shutdownTimeout stays under the 10s Docker waits before killing a container.
const shutdownTimeout = 8 * time.Second

// Listen serves until the listener fails or the process gets SIGINT or
// SIGTERM, then lets in-flight requests finish.
func (s *Server) Listen(addr string) error {
	server := &http.Server{
		Addr:              addr,
		Handler:           s.handler,
		ReadHeaderTimeout: 5 * time.Second,
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	listener, err := listen(addr)
	if err != nil {
		return err
	}
	failed := make(chan error, 1)
	go func() { failed <- server.Serve(listener) }()
	log.Printf("Web UI listening on http://%s\n", listener.Addr())
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	stop() // a second signal kills the process right away
	log.Print("Shutting down")
	ctx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	err = server.Shutdown(ctx)
	if errors.Is(err, context.DeadlineExceeded) {
		// A long tutor stream is still open; cut it off.
		return server.Close()
	}
	return err
}

// listen binds addr, or a free port on the same host when addr is taken.
func listen(addr string) (net.Listener, error) {
	listener, err := net.Listen("tcp", addr)
	if !errors.Is(err, syscall.EADDRINUSE) {
		return listener, err
	}
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		return nil, err
	}
	// Browsers keep progress per address, so say why it looks empty.
	log.Printf("%s is already in use, so this run gets another port. Progress saved in the browser at %s won't show there.", addr, addr)
	return net.Listen("tcp", net.JoinHostPort(host, "0"))
}

func (s *Server) routes() {
	s.tts = tts.NewService()
	s.tutor = tutor.New()
	s.mux.HandleFunc("/api/chapters", s.handleChapters)
	s.mux.HandleFunc("/api/sandbox/execute", s.handleSandboxExecute)
	s.mux.HandleFunc("/api/tts", s.handleTTS)
	s.mux.HandleFunc("/api/tts/status", s.handleTTSStatus)
	s.mux.HandleFunc("/api/tutor/status", s.handleTutorStatus)
	s.mux.HandleFunc("/api/tutor/chat", s.handleTutorChat)
	s.mux.HandleFunc("/api/tutor/transcribe", s.handleTutorTranscribe)
	s.mux.HandleFunc("/api/tutor/interview/score", s.handleInterviewScore)
	s.mux.HandleFunc("/api/tutor/behavioral/questions", s.handleBehavioralQuestions)
	s.mux.HandleFunc("/api/tutor/behavioral/score", s.handleBehavioralScore)
	s.mux.HandleFunc("/api/tutor/behavioral/story", s.handleBehavioralStory)
	s.mux.HandleFunc("/api/teachme/lesson", s.handleTeachLesson)
	s.mux.HandleFunc("/api/teachme/respond", s.handleTeachRespond)
	s.mux.HandleFunc("/api/teachme/feedback", s.handleTeachRespond) // older pages
	s.mux.HandleFunc("/api/teachme/walk", s.handleTeachWalk)

	// Register practice routes if practice server is initialized
	if s.practiceServer != nil {
		s.practiceServer.RegisterRoutes(s.mux)
	}

	s.mux.HandleFunc("/", s.handleIndex)
	s.mux.Handle("/static/", http.StripPrefix("/static/", http.FileServer(http.FS(staticSub))))

	// The server has no login and runs submitted code, so another website open
	// in the same browser must not be able to POST to it. Narration is exempt:
	// the DSATutor Chrome extension calls it from its own origin.
	guard := http.NewCrossOriginProtection()
	guard.AddInsecureBypassPattern("/api/tts")
	s.handler = guard.Handler(s.mux)
}

func (s *Server) handleChapters(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	encoder := json.NewEncoder(w)
	if err := encoder.Encode(s.chapters); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	}
}

func (s *Server) handleIndex(w http.ResponseWriter, r *http.Request) {
	// The "/" pattern matches every otherwise-unrouted path; without this
	// check any typo or stale API URL gets the index page with a misleading
	// 200 instead of a 404.
	if r.URL.Path != "/" {
		http.NotFound(w, r)
		return
	}
	data, err := staticFiles.ReadFile("static/index.html")
	if err != nil {
		http.Error(w, "index not found", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Write(data)
}

func (s *Server) handleSandboxExecute(w http.ResponseWriter, r *http.Request) {
	// Only allow POST
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Parse request
	var req sandbox.ExecuteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(sandbox.ExecuteResponse{
			Success: false,
			Steps:   []sandbox.Step{},
			Error:   "Invalid request: " + err.Error(),
		})
		return
	}

	// Execute code
	response, err := sandbox.Execute(req)
	if err != nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(sandbox.ExecuteResponse{
			Success: false,
			Steps:   []sandbox.Step{},
			Error:   "Execution error: " + err.Error(),
		})
		return
	}

	// Return result
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(response)
}
