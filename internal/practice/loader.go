package practice

import (
	"fmt"
	"sort"
	"strings"
)

// ProblemLoader indexes the built-in problems (EmbeddedProblems).
type ProblemLoader struct {
	problems   map[string]*Problem
	categories []Category
}

// NewProblemLoader indexes every embedded problem by ID.
func NewProblemLoader() *ProblemLoader {
	pl := &ProblemLoader{
		problems:   make(map[string]*Problem, len(EmbeddedProblems)),
		categories: Blind75Categories,
	}
	for _, p := range EmbeddedProblems {
		pl.problems[p.ID] = p
	}
	return pl
}

// GetProblem returns a problem by ID.
func (pl *ProblemLoader) GetProblem(id string) (*Problem, error) {
	problem, ok := pl.problems[id]
	if !ok {
		return nil, fmt.Errorf("problem not found: %s", id)
	}
	return problem, nil
}

// GetAllProblems returns all loaded problems.
func (pl *ProblemLoader) GetAllProblems() []*Problem {
	problems := make([]*Problem, 0, len(pl.problems))
	for _, p := range pl.problems {
		problems = append(problems, p)
	}

	sortByLadder(problems)
	return problems
}

// sortByLadder orders problems the way a learner should meet them: by
// category (in curriculum order), then foundations drills before the ladder,
// then by position.
func sortByLadder(problems []*Problem) {
	catOrder := make(map[string]int, len(Blind75Categories))
	for _, c := range Blind75Categories {
		catOrder[c.ID] = c.Order
	}
	sort.SliceStable(problems, func(i, j int) bool {
		a, b := problems[i], problems[j]
		if catOrder[a.Category] != catOrder[b.Category] {
			return catOrder[a.Category] < catOrder[b.Category]
		}
		if a.IsDrill() != b.IsDrill() {
			return a.IsDrill()
		}
		if a.Order != b.Order {
			return a.Order < b.Order
		}
		return a.Number < b.Number
	})
}

// GetProblemsByCategory returns problems in a specific category.
func (pl *ProblemLoader) GetProblemsByCategory(categoryID string) []*Problem {
	problems := make([]*Problem, 0)
	for _, p := range pl.problems {
		if p.Category == categoryID {
			problems = append(problems, p)
		}
	}

	sortByLadder(problems)
	return problems
}

// GetCategories returns all categories.
func (pl *ProblemLoader) GetCategories() []Category {
	return pl.categories
}

// GetStats returns statistics about loaded problems.
func (pl *ProblemLoader) GetStats() map[string]int {
	stats := map[string]int{
		"total":  0,
		"easy":   0,
		"medium": 0,
		"hard":   0,
		"drills": 0,
	}

	// Drills are counted on their own so "total" stays the ladder count.
	for _, p := range pl.problems {
		if p.IsDrill() {
			stats["drills"]++
			continue
		}
		stats["total"]++
		switch strings.ToLower(p.Difficulty) {
		case "easy":
			stats["easy"]++
		case "medium":
			stats["medium"]++
		case "hard":
			stats["hard"]++
		}
	}

	return stats
}

// FilterProblems applies multiple filters and returns matching problems.
func (pl *ProblemLoader) FilterProblems(category, difficulty, tag, search string) []*Problem {
	problems := pl.GetAllProblems()
	result := make([]*Problem, 0)

	for _, p := range problems {
		if category != "" && p.Category != category {
			continue
		}

		if difficulty != "" && !strings.EqualFold(p.Difficulty, difficulty) {
			continue
		}

		if tag != "" {
			hasTag := false
			for _, t := range p.Tags {
				if strings.EqualFold(t, tag) {
					hasTag = true
					break
				}
			}
			if !hasTag {
				continue
			}
		}

		if search != "" {
			searchLower := strings.ToLower(search)
			if !strings.Contains(strings.ToLower(p.Title), searchLower) &&
				!strings.Contains(strings.ToLower(p.Description), searchLower) {
				continue
			}
		}

		result = append(result, p)
	}

	return result
}
