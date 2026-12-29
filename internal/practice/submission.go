package practice

import (
	"time"
)

// SubmitStatus indicates submission outcome.
type SubmitStatus string

const (
	StatusAccepted          SubmitStatus = "Accepted"
	StatusWrongAnswer       SubmitStatus = "Wrong Answer"
	StatusTimeLimitExceeded SubmitStatus = "Time Limit Exceeded"
	StatusRuntimeError      SubmitStatus = "Runtime Error"
	StatusCompileError      SubmitStatus = "Compile Error"
	StatusPending           SubmitStatus = "Pending"
)

// Submission represents a user's code submission.
type Submission struct {
	ID          string       `json:"id"`
	ProblemID   string       `json:"problemId"`
	Code        string       `json:"code"`
	Language    string       `json:"language"`
	Status      SubmitStatus `json:"status"`
	Results     []TestResult `json:"results"`
	SubmittedAt time.Time    `json:"submittedAt"`
	Runtime     int          `json:"runtime"` // Total execution time (ms)
}

// TestResult shows outcome for a single test case.
type TestResult struct {
	TestCaseID string      `json:"testCaseId"`
	Passed     bool        `json:"passed"`
	Input      interface{} `json:"input,omitempty"`
	Expected   interface{} `json:"expected,omitempty"`
	Actual     interface{} `json:"actual,omitempty"`
	Runtime    int         `json:"runtime"` // ms
	Error      string      `json:"error,omitempty"`
	Message    string      `json:"message,omitempty"` // why the answer was judged wrong, when known
	Output     string      `json:"output,omitempty"`  // what the code printed
	Note       string      `json:"note,omitempty"`    // what this case checks
	Hidden     bool        `json:"hidden"`
	TimedOut   bool        `json:"timedOut,omitempty"` // ran past the case's time limit
}

// RunRequest represents a request to run code on a test case.
type RunRequest struct {
	ProblemID     string `json:"problemId"`
	Code          string `json:"code"`
	TestCaseID    string `json:"testCaseId,omitempty"`
	TestCaseIndex *int   `json:"testCaseIndex,omitempty"`
	Language      string `json:"language,omitempty"` // python (default) or oxigen
}

// RunResponse includes execution trace for visualization.
type RunResponse struct {
	Success    bool        `json:"success"`
	Passed     bool        `json:"passed"`
	Output     string      `json:"output"`
	Error      string      `json:"error,omitempty"`
	Steps      interface{} `json:"steps"`
	Structures interface{} `json:"structures"`
	Result     *TestResult `json:"result,omitempty"`
	Runtime    int         `json:"runtime"`
	Actual     interface{} `json:"actual,omitempty"`
	Expected   interface{} `json:"expected,omitempty"`
	Message    string      `json:"message,omitempty"`
	Truncated  bool        `json:"truncated,omitempty"` // the visualization shows only the first steps
}

// SubmitRequest represents a full submission for validation.
type SubmitRequest struct {
	ProblemID string `json:"problemId"`
	Code      string `json:"code"`
	Language  string `json:"language,omitempty"` // python (default) or oxigen
}

// SubmitResponse includes all test results.
type SubmitResponse struct {
	Status       SubmitStatus `json:"status"`
	PassedCount  int          `json:"passedCount"`
	TotalCount   int          `json:"totalCount"`
	Results      []TestResult `json:"results"`
	TotalRuntime int          `json:"totalRuntime"`
}

// NewSubmitResponse creates a response with initial values.
func NewSubmitResponse() *SubmitResponse {
	return &SubmitResponse{
		Status:  StatusPending,
		Results: make([]TestResult, 0),
	}
}

// CalculateStatus determines the final status based on results. Running out
// of time outranks crashing, which outranks a wrong answer: a learner whose
// code is too slow needs to hear that first.
func (sr *SubmitResponse) CalculateStatus() {
	if sr.PassedCount == sr.TotalCount && sr.TotalCount > 0 {
		sr.Status = StatusAccepted
		return
	}
	sr.Status = StatusWrongAnswer
	for _, r := range sr.Results {
		switch {
		case r.Passed:
		case r.TimedOut:
			sr.Status = StatusTimeLimitExceeded
			return
		case r.Error != "":
			sr.Status = StatusRuntimeError
		}
	}
}
