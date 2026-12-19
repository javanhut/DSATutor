package web

import (
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// The "/" handler must serve the index only at exactly "/", not act as a
// catch-all: unknown paths (e.g. an API route from a newer client against an
// older server) need an honest 404, not the index page with a 200.
func TestUnknownPathsReturn404(t *testing.T) {
	s := NewServer(nil)
	for _, path := range []string{"/no/such/page", "/api/nope", "/index.html"} {
		rec := httptest.NewRecorder()
		s.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, path, nil))
		if rec.Code != http.StatusNotFound {
			t.Errorf("GET %s = %d, want 404", path, rec.Code)
		}
	}
}

func TestIndexServedAtRoot(t *testing.T) {
	s := NewServer(nil)
	rec := httptest.NewRecorder()
	s.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("GET / = %d, want 200", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), "<!doctype html>") {
		t.Error("GET / did not return the index page")
	}
}

// Another website must not be able to submit code through a visitor's
// browser, while the app itself, non-browser clients and the Chrome
// extension's narration calls keep working.
func TestCrossOriginPosts(t *testing.T) {
	s := NewServer(nil)
	cases := []struct {
		path, site string
		blocked    bool
	}{
		{"/api/sandbox/execute", "cross-site", true},
		{"/api/sandbox/execute", "same-origin", false},
		{"/api/sandbox/execute", "", false},
		{"/api/tts", "cross-site", false},
	}
	for _, c := range cases {
		req := httptest.NewRequest(http.MethodPost, c.path, strings.NewReader("not json"))
		if c.site != "" {
			req.Header.Set("Sec-Fetch-Site", c.site)
		}
		rec := httptest.NewRecorder()
		s.ServeHTTP(rec, req)
		if blocked := rec.Code == http.StatusForbidden; blocked != c.blocked {
			t.Errorf("POST %s from %q = %d, want blocked=%v", c.path, c.site, rec.Code, c.blocked)
		}
	}
}

// A second copy of the app must start on a free port of the same host, and
// leave the copy already running alone.
func TestListenFallsBackWhenPortIsTaken(t *testing.T) {
	first, err := listen("127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer first.Close()
	second, err := listen(first.Addr().String())
	if err != nil {
		t.Fatalf("occupied port: %v", err)
	}
	defer second.Close()
	if second.Addr().String() == first.Addr().String() {
		t.Error("both listeners report the same address")
	}
	if ip := second.Addr().(*net.TCPAddr).IP; !ip.IsLoopback() {
		t.Errorf("fallback listens on %s, want loopback only", ip)
	}
}

// Only an occupied port falls back; a bad address is an error.
func TestListenRejectsBadAddress(t *testing.T) {
	if l, err := listen("https://127.0.0.1:8080"); err == nil {
		l.Close()
		t.Error("an address with a scheme should fail")
	}
}
