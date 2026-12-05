package judge

import (
	"encoding/json"
	"fmt"
	"sync"

	"dsatutor/internal/practice"
)

// BreakCase is one test the learner wrote: named arguments and the output
// they expect.
type BreakCase struct {
	Input    interface{} `json:"input"`
	Expected interface{} `json:"expected"`
}

// BreakCaseResult says whether a learner case agrees with the reference.
type BreakCaseResult struct {
	Valid   bool        `json:"valid"`
	Message string      `json:"message,omitempty"`
	Actual  interface{} `json:"actual,omitempty"` // the reference's output, when it disagrees
}

// MutantResult is the outcome of the learner's cases against one mutant.
type MutantResult struct {
	ID       string `json:"id"`
	Killed   bool   `json:"killed"`
	KilledBy int    `json:"killedBy"` // index of the first case that caught it, -1 if none
	Bug      string `json:"bug,omitempty"`
}

// BreakResult is the whole hunt.
type BreakResult struct {
	Cases   []BreakCaseResult `json:"cases"`
	Mutants []MutantResult    `json:"mutants"`
	Caught  int               `json:"caught"`
	Total   int               `json:"total"`
}

// caseTimeoutMS bounds every learner case, on the reference and on mutants.
const caseTimeoutMS = 3000

// BreakIt checks the learner's cases against the reference solution, then
// runs the valid ones against every mutant. A mutant is caught when a valid
// case's output differs from the expected one, or it errors or times out.
// Bug text is revealed for caught mutants, or for all when reveal is set.
func BreakIt(p *practice.Problem, cases []BreakCase, reveal bool) *BreakResult {
	mutants := p.GetMutants()
	res := &BreakResult{
		Cases:   make([]BreakCaseResult, len(cases)),
		Mutants: make([]MutantResult, len(mutants)),
		Total:   len(mutants),
	}
	tcs := make([]*practice.TestCase, len(cases))
	for i, c := range cases {
		tc := &practice.TestCase{Input: c.Input, Expected: c.Expected, Timeout: caseTimeoutMS}
		tcs[i] = tc
		r, err := Run(p, p.Solution.Code, tc, Options{})
		switch {
		case err != nil:
			res.Cases[i] = BreakCaseResult{Message: "could not run this case: " + err.Error()}
		case r.Error != "":
			res.Cases[i] = BreakCaseResult{Message: "the reference solution could not run this input: " + r.Error}
		case r.Passed:
			res.Cases[i] = BreakCaseResult{Valid: true}
		default:
			res.Cases[i] = BreakCaseResult{
				Actual:  r.Actual,
				Message: fmt.Sprintf("the reference returns %s for this input, so your expected value is wrong", show(r.Actual)),
			}
		}
	}

	var wg sync.WaitGroup
	for mi := range mutants {
		wg.Add(1)
		go func(mi int) {
			defer wg.Done()
			mr := MutantResult{ID: mutants[mi].ID, KilledBy: -1}
			for ci, tc := range tcs {
				if !res.Cases[ci].Valid {
					continue
				}
				r, err := Run(p, mutants[mi].Code, tc, Options{})
				if err != nil || r.Error != "" || !r.Passed {
					mr.Killed, mr.KilledBy = true, ci
					break
				}
			}
			if mr.Killed || reveal {
				mr.Bug = mutants[mi].Bug
			}
			res.Mutants[mi] = mr
		}(mi)
	}
	wg.Wait()
	for _, m := range res.Mutants {
		if m.Killed {
			res.Caught++
		}
	}
	return res
}

func show(v interface{}) string {
	b, err := jsonMarshal(v)
	if err != nil {
		return fmt.Sprint(v)
	}
	return b
}

func jsonMarshal(v interface{}) (string, error) {
	b, err := json.Marshal(v)
	return string(b), err
}
