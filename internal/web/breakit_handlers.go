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
