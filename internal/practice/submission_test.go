package practice

import "testing"

func TestCalculateStatus(t *testing.T) {
	pass := TestResult{Passed: true}
	wrong := TestResult{}
	crash := TestResult{Error: "IndexError: list index out of range"}
	slow := TestResult{Error: "Execution timed out after 5000 ms", TimedOut: true}
	cases := []struct {
		name    string
		results []TestResult
		want    SubmitStatus
	}{
		{"all pass", []TestResult{pass, pass}, StatusAccepted},
		{"no cases", nil, StatusWrongAnswer},
		{"wrong answer", []TestResult{pass, wrong}, StatusWrongAnswer},
		{"crash beats wrong", []TestResult{wrong, crash}, StatusRuntimeError},
		{"timeout beats crash", []TestResult{crash, slow, wrong}, StatusTimeLimitExceeded},
	}
	for _, c := range cases {
		sr := &SubmitResponse{Results: c.results, TotalCount: len(c.results)}
		for _, r := range c.results {
			if r.Passed {
				sr.PassedCount++
			}
		}
		sr.CalculateStatus()
		if sr.Status != c.want {
			t.Errorf("%s: got %s, want %s", c.name, sr.Status, c.want)
		}
	}
}
