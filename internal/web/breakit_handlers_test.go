package web

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"dsatutor/internal/judge"
)

type breakResp struct {
	Cases   []judge.BreakCaseResult
	Mutants []judge.MutantResult
	Caught  int
	Total   int
}

func postBreak(t *testing.T, mux *http.ServeMux, body string) (int, breakResp) {
	t.Helper()
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/api/practice/breakit", bytes.NewBufferString(body)))
	var out breakResp
	if rec.Code == http.StatusOK {
		if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
	}
	return rec.Code, out
}

func TestBreakItGradesLearnerTests(t *testing.T) {
	mux := practiceTestServer(t)
	code, out := postBreak(t, mux, `{"problemId":"two-sum","cases":[
		{"input":{"nums":[3,2,4],"target":6},"expected":[1,2]},
		{"input":{"nums":[3,2,4],"target":6},"expected":[0,1]}
		]}`)
	if code != http.StatusOK {
		t.Fatalf("status %d", code)
	}
	if !out.Cases[0].Valid || out.Cases[1].Valid {
		t.Errorf("case validity = %+v", out.Cases)
	}
	if !strings.Contains(out.Cases[1].Message, "reference returns") {
		t.Errorf("invalid case message = %q", out.Cases[1].Message)
	}
	byID := map[string]judge.MutantResult{}
	for _, m := range out.Mutants {
		byID[m.ID] = m
	}
	// [3,2,4] target 6 exposes the self-pair bug; the invalid case must not count.
	self := byID["self-pair"]
	if !self.Killed || self.KilledBy != 0 || self.Bug == "" {
		t.Errorf("self-pair = %+v, want killed by case 0 with its bug revealed", self)
	}
	if out.Caught == 0 || out.Total != len(out.Mutants) || out.Caught == out.Total {
		t.Errorf("caught %d of %d, want some but not all", out.Caught, out.Total)
	}
	for _, m := range out.Mutants {
		if !m.Killed && m.Bug != "" {
			t.Errorf("surviving mutant %s leaked its bug", m.ID)
		}
	}

	// Giving up reveals every bug but does not change who survived.
	_, out = postBreak(t, mux, `{"problemId":"two-sum","giveUp":true,"cases":[]}`)
	for _, m := range out.Mutants {
		if m.Killed || m.Bug == "" {
			t.Errorf("give up: %+v, want alive with its bug shown", m)
		}
	}
}

func TestBreakItRejectsBadRequests(t *testing.T) {
	mux := practiceTestServer(t)
	for body, want := range map[string]int{
		`{"problemId":"nope","cases":[]}`:                    http.StatusNotFound,
		`{"problemId":"drill-build-binary-tree","cases":[]}`: http.StatusNotFound,
		`not json`: http.StatusBadRequest,
		`{"problemId":"two-sum","cases":[` + strings.Repeat(`{"input":{},"expected":1},`, 20) + `{"input":{},"expected":1}]}`: http.StatusBadRequest,
	} {
		if code, _ := postBreak(t, mux, body); code != want {
			t.Errorf("%.40s = %d, want %d", body, code, want)
		}
	}
	// A case that misses a parameter is invalid, not a server error.
	code, out := postBreak(t, mux, `{"problemId":"two-sum","cases":[{"input":{"nums":[1]},"expected":[]}]}`)
	if code != http.StatusOK || out.Cases[0].Valid || out.Cases[0].Message == "" {
		t.Errorf("missing parameter: code %d, %+v", code, out.Cases)
	}
}

func reviewRequest(t *testing.T, mux *http.ServeMux, method, target, body string) (int, map[string]json.RawMessage) {
	t.Helper()
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(method, target, bytes.NewBufferString(body)))
	out := map[string]json.RawMessage{}
	if rec.Code == http.StatusOK {
		if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
	}
	return rec.Code, out
}

func TestReviewListsCodeWithoutGivingTheBugAway(t *testing.T) {
	mux := practiceTestServer(t)
	code, out := reviewRequest(t, mux, http.MethodGet, "/api/practice/review?problemId=two-sum", "")
	if code != http.StatusOK {
		t.Fatalf("status %d", code)
	}
	body := string(out["solutions"])
	if !strings.Contains(body, "def twoSum") {
		t.Errorf("solutions = %.200s", body)
	}
	for _, leak := range []string{"self-pair", "stores each number"} {
		if strings.Contains(body, leak) {
			t.Errorf("listing leaks %q", leak)
		}
	}
	if code, _ := reviewRequest(t, mux, http.MethodGet, "/api/practice/review?problemId=nope", ""); code != http.StatusNotFound {
		t.Errorf("unknown problem status %d", code)
	}
}

func TestReviewGradesBreakingInputAndFix(t *testing.T) {
	mux := practiceTestServer(t)
	// Solution 0 of two-sum is the self-pair bug: [3,2,4], 6 breaks it.
	code, out := reviewRequest(t, mux, http.MethodPost, "/api/practice/review",
		`{"problemId":"two-sum","index":0,"case":{"input":{"nums":[3,2,4],"target":6},"expected":[1,2]}}`)
	if code != http.StatusOK {
		t.Fatalf("status %d", code)
	}
	var res judge.ReviewResult
	json.Unmarshal(out["case"], &res)
	if !res.Case.Valid || !res.Breaks || out["bug"] == nil {
		t.Errorf("breaking input: case %+v, bug %s", res, out["bug"])
	}

	// An input the bug doesn't affect: valid, doesn't break it, bug stays hidden.
	_, out = reviewRequest(t, mux, http.MethodPost, "/api/practice/review",
		`{"problemId":"two-sum","index":0,"case":{"input":{"nums":[1,5],"target":6},"expected":[0,1]}}`)
	res = judge.ReviewResult{}
	json.Unmarshal(out["case"], &res)
	if !res.Case.Valid || res.Breaks || out["bug"] != nil {
		t.Errorf("harmless input: case %+v, bug %s", res, out["bug"])
	}

	// A wrong expected value is rejected before the buggy code is judged.
	_, out = reviewRequest(t, mux, http.MethodPost, "/api/practice/review",
		`{"problemId":"two-sum","index":0,"case":{"input":{"nums":[3,2,4],"target":6},"expected":[0,0]}}`)
	res = judge.ReviewResult{}
	json.Unmarshal(out["case"], &res)
	if res.Case.Valid || res.Breaks {
		t.Errorf("wrong expected value accepted: %+v", res)
	}

	// A correct fix passes every test.
	fix := `def twoSum(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen:\n            return [seen[target - x], i]\n        seen[x] = i\n    return []\n`
	_, out = reviewRequest(t, mux, http.MethodPost, "/api/practice/review",
		`{"problemId":"two-sum","index":0,"fix":"`+fix+`"}`)
	var fixed struct {
		Status        string
		Passed, Total int
	}
	json.Unmarshal(out["fix"], &fixed)
	if fixed.Status != "Accepted" || fixed.Passed != fixed.Total {
		t.Errorf("fix = %+v", fixed)
	}
	if out["bug"] == nil {
		t.Error("a passing fix didn't reveal the bug")
	}

	if code, _ := reviewRequest(t, mux, http.MethodPost, "/api/practice/review", `{"problemId":"two-sum","index":99}`); code != http.StatusNotFound {
		t.Errorf("bad index status %d", code)
	}
}
package web

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"dsatutor/internal/judge"
)

type breakResp struct {
	Cases   []judge.BreakCaseResult
	Mutants []judge.MutantResult
	Caught  int
	Total   int
}

func postBreak(t *testing.T, mux *http.ServeMux, body string) (int, breakResp) {
	t.Helper()
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/api/practice/breakit", bytes.NewBufferString(body)))
	var out breakResp
	if rec.Code == http.StatusOK {
		if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
			t.Fatal(err)
		}
	}
	return rec.Code, out
}

func TestBreakItGradesLearnerTests(t *testing.T) {
	mux := practiceTestServer(t)
	code, out := postBreak(t, mux, `{"problemId":"two-sum","cases":[
		{"input":{"nums":[3,2,4],"target":6},"expected":[1,2]},
		{"input":{"nums":[3,2,4],"target":6},"expected":[0,1]}
		]}`)
	if code != http.StatusOK {
		t.Fatalf("status %d", code)
	}
	if !out.Cases[0].Valid || out.Cases[1].Valid {
		t.Errorf("case validity = %+v", out.Cases)
	}
	if !strings.Contains(out.Cases[1].Message, "reference returns") {
		t.Errorf("invalid case message = %q", out.Cases[1].Message)
	}
	byID := map[string]judge.MutantResult{}
	for _, m := range out.Mutants {
		byID[m.ID] = m
	}
	// [3,2,4] target 6 exposes the self-pair bug; the invalid case must not count.
	self := byID["self-pair"]
	if !self.Killed || self.KilledBy != 0 || self.Bug == "" {
		t.Errorf("self-pair = %+v, want killed by case 0 with its bug revealed", self)
	}
	if out.Caught == 0 || out.Total != len(out.Mutants) || out.Caught == out.Total {
		t.Errorf("caught %d of %d, want some but not all", out.Caught, out.Total)
	}
	for _, m := range out.Mutants {
		if !m.Killed && m.Bug != "" {
			t.Errorf("surviving mutant %s leaked its bug", m.ID)
		}
	}

	// Giving up reveals every bug but does not change who survived.
	_, out = postBreak(t, mux, `{"problemId":"two-sum","giveUp":true,"cases":[]}`)
	for _, m := range out.Mutants {
		if m.Killed || m.Bug == "" {
			t.Errorf("give up: %+v, want alive with its bug shown", m)
		}
	}
}

func TestBreakItRejectsBadRequests(t *testing.T) {
	mux := practiceTestServer(t)
	for body, want := range map[string]int{
		`{"problemId":"nope","cases":[]}`:                    http.StatusNotFound,
		`{"problemId":"drill-build-binary-tree","cases":[]}`: http.StatusNotFound,
		`not json`: http.StatusBadRequest,
		`{"problemId":"two-sum","cases":[` + strings.Repeat(`{"input":{},"expected":1},`, 20) + `{"input":{},"expected":1}]}`: http.StatusBadRequest,
	} {
		if code, _ := postBreak(t, mux, body); code != want {
			t.Errorf("%.40s = %d, want %d", body, code, want)
		}
	}
	// A case that misses a parameter is invalid, not a server error.
	code, out := postBreak(t, mux, `{"problemId":"two-sum","cases":[{"input":{"nums":[1]},"expected":[]}]}`)
	if code != http.StatusOK || out.Cases[0].Valid || out.Cases[0].Message == "" {
		t.Errorf("missing parameter: code %d, %+v", code, out.Cases)
	}
}
