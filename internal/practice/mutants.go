package practice

import "sync"

// Mutant is a full solution with one realistic bug, used by "Break it": the
// learner writes tests, and a mutant is caught when one of them fails on it.
type Mutant struct {
	ID   string `json:"id"`
	Bug  string `json:"bug"`  // what is wrong, shown only once the mutant is caught
	Code string `json:"code"` // Python, same function signature as the reference
}

var (
	mutantMu       sync.RWMutex
	mutantRegistry = map[string][]Mutant{}
)

// RegisterMutants attaches mutants to a problem by ID. The mutants_*.go
// files call it from init(), so they need not touch the problem files.
func RegisterMutants(problemID string, mutants ...Mutant) {
	mutantMu.Lock()
	defer mutantMu.Unlock()
	mutantRegistry[problemID] = append(mutantRegistry[problemID], mutants...)
}

// GetMutants returns the mutants written on the problem plus any registered
// for its ID.
func (p *Problem) GetMutants() []Mutant {
	mutantMu.RLock()
	defer mutantMu.RUnlock()
	out := append([]Mutant{}, p.Mutants...)
	return append(out, mutantRegistry[p.ID]...)
}
