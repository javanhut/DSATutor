package judge

import (
	"fmt"
	"strings"
	"testing"

	"dsatutor/internal/practice"
)

// Every mutant must be a real bug: it runs, and at least one of the
// problem's own tests rejects it, while the reference passes them all.
func TestMutantsAreRealBugs(t *testing.T) {
	checked := 0
	for _, p := range practice.EmbeddedProblems {
		mutants := p.GetMutants()
		if len(mutants) == 0 {
			continue
		}
		checked++
		p, mutants := p, mutants
		t.Run(p.ID, func(t *testing.T) {
			t.Parallel()
			for i := range p.TestCases {
				res, err := Run(p, p.Solution.Code, &p.TestCases[i], Options{})
				if err != nil || !res.Passed {
					t.Errorf("reference fails test %d: %v %+v", i, err, res)
				}
			}
			seen := map[string]bool{}
			for _, m := range mutants {
				if seen[m.ID] {
					t.Errorf("duplicate mutant ID %s", m.ID)
				}
				seen[m.ID] = true
				failed, ran := 0, 0
				var errs []string
				for i := range p.TestCases {
					res, err := Run(p, m.Code, &p.TestCases[i], Options{})
					if err != nil {
						t.Errorf("%s: sandbox error: %v", m.ID, err)
						break
					}
					ran++
					if !res.Passed {
						failed++
						if res.Error != "" {
							errs = append(errs, res.Error)
						}
					}
				}
				if failed == 0 && ran > 0 {
					t.Errorf("%s survives every test of %s, so it is not a detectable bug", m.ID, p.ID)
				}
				for _, e := range errs {
					if strings.Contains(e, "SyntaxError") || strings.Contains(e, "IndentationError") {
						t.Errorf("%s does not compile: %s", m.ID, e)
						break
					}
				}
			}
		})
	}
	if checked == 0 {
		t.Skip("no problem has mutants")
	}
	fmt.Println("problems with mutants:", checked)
}
