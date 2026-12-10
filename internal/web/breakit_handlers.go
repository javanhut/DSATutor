package web

import (
	"encoding/json"
	"net/http"
	"strings"

	"dsatutor/internal/judge"
)

// maxBreakCases bounds one hunt: every case runs against every mutant.
const maxBreakCases = 15

// handleBreakIt grades learner-written tests by how many buggy solutions
// they catch.
func (ps *PracticeServer) handleBreakIt(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var req struct {
		ProblemID string            `json:"problemId"`
		Cases     []judge.BreakCase `json:"cases"`
		GiveUp    bool              `json:"giveUp"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request: "+err.Error(), http.StatusBadRequest)
		return
	}
	problem, err := ps.loader.GetProblem(req.ProblemID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}
	if len(problem.GetMutants()) == 0 {
		http.Error(w, "this problem has no Break it mode yet", http.StatusNotFound)
		return
	}
	if len(req.Cases) > maxBreakCases {
		http.Error(w, "too many cases", http.StatusBadRequest)
		return
	}
	writeJSON(w, http.StatusOK, judge.BreakIt(problem, req.Cases, req.GiveUp))
}

// handleReview serves "Review this code": a teammate's solution with one bug
// in it (a mutant, named only by its position so the ID can't give the bug
// away). GET lists the code; POST grades an input the learner says breaks
// it, a fix (run against every test), or both. The bug is described once
// the learner has broken or fixed it, or when they give up.
func (ps *PracticeServer) handleReview(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		problem, err := ps.loader.GetProblem(r.URL.Query().Get("problemId"))
		if err != nil {
			http.Error(w, err.Error(), http.StatusNotFound)
			return
		}
		codes := []string{}
		for _, m := range problem.GetMutants() {
			codes = append(codes, m.Code)
		}
		if len(codes) == 0 {
			http.Error(w, "this problem has no code to review yet", http.StatusNotFound)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"solutions": codes})
	case http.MethodPost:
		var req struct {
			ProblemID string           `json:"problemId"`
			Index     int              `json:"index"`
			Case      *judge.BreakCase `json:"case"`
			Fix       string           `json:"fix"`
			Reveal    bool             `json:"reveal"`
		}
		r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			http.Error(w, "Invalid request: "+err.Error(), http.StatusBadRequest)
			return
		}
		problem, err := ps.loader.GetProblem(req.ProblemID)
		if err != nil {
			http.Error(w, err.Error(), http.StatusNotFound)
			return
		}
		mutants := problem.GetMutants()
		if req.Index < 0 || req.Index >= len(mutants) {
			http.Error(w, "no such solution to review", http.StatusNotFound)
			return
		}
		m := mutants[req.Index]
		out := map[string]any{}
		reveal := req.Reveal
		if req.Case != nil {
			res := judge.ReviewCase(problem, m, *req.Case)
			out["case"] = res
			reveal = reveal || res.Breaks
		}
		if strings.TrimSpace(req.Fix) != "" {
			tests := judgeAll(problem, req.Fix, "python")
			out["fix"] = map[string]any{
				"status": tests.Status, "passed": tests.PassedCount, "total": tests.TotalCount, "failures": failedNotes(tests),
			}
			reveal = reveal || tests.Status == "Accepted"
		}
		if reveal {
			out["bug"] = m.Bug
		}
		writeJSON(w, http.StatusOK, out)
	default:
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
	}
}
package web

import (
	"encoding/json"
	"net/http"

	"dsatutor/internal/judge"
)

// maxBreakCases bounds one hunt: every case runs against every mutant.
const maxBreakCases = 15

// handleBreakIt grades learner-written tests by how many buggy solutions
// they catch.
func (ps *PracticeServer) handleBreakIt(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var req struct {
		ProblemID string            `json:"problemId"`
		Cases     []judge.BreakCase `json:"cases"`
		GiveUp    bool              `json:"giveUp"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request: "+err.Error(), http.StatusBadRequest)
		return
	}
	problem, err := ps.loader.GetProblem(req.ProblemID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusNotFound)
		return
	}
	if len(problem.GetMutants()) == 0 {
		http.Error(w, "this problem has no Break it mode yet", http.StatusNotFound)
		return
	}
	if len(req.Cases) > maxBreakCases {
		http.Error(w, "too many cases", http.StatusBadRequest)
		return
	}
	writeJSON(w, http.StatusOK, judge.BreakIt(problem, req.Cases, req.GiveUp))
}
