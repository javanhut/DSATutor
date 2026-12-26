package contentcheck

import (
	"strings"
	"testing"

	"dsatutor/internal/practice"
)

func TestReasoningCases(t *testing.T) {
	tools := map[string]bool{}
	for _, tool := range practice.ReasoningTools {
		if tools[tool.ID] {
			t.Errorf("tool %s is listed twice", tool.ID)
		}
		tools[tool.ID] = true
		if tool.Name == "" || tool.Answers == "" || tool.Cost == "" {
			t.Errorf("tool %s is incomplete", tool.ID)
		}
	}
	titles := map[string]string{}
	for _, p := range practice.EmbeddedProblems {
		if p.Kind != practice.KindDrill {
			titles[p.ID] = p.Title
		}
	}

	seen, best := map[string]bool{}, map[string]bool{}
	survives := 0
	for _, c := range practice.ReasoningCases {
		title, ok := titles[c.ProblemID]
		if !ok {
			t.Errorf("%s is not a ladder problem", c.ProblemID)
		}
		if seen[c.ProblemID] {
			t.Errorf("%s appears twice", c.ProblemID)
		}
		seen[c.ProblemID] = true
		for name, text := range map[string]string{
			"story": c.Story, "example": c.Example, "slow way": c.SlowWay, "question": c.Question, "clue": c.Clue,
			"twist": c.Twist.Change, "twist reason": c.Twist.Why, "twist alternative": c.Twist.Instead,
		} {
			if strings.TrimSpace(text) == "" {
				t.Errorf("%s: no %s", c.ProblemID, name)
			}
		}
		if len(c.Limits) == 0 {
			t.Errorf("%s: no limits", c.ProblemID)
		}
		// Nothing shown before the learner chooses may name the problem or a tool.
		before := strings.ToLower(c.Story + " " + strings.Join(c.Limits, " ") + " " + c.Example + " " + c.SlowWay + " " + c.Question)
		leaks := []string{strings.ToLower(title), "hash", "sliding window", "two pointers", "stack", "heap", "binary search", "prefix",
			"breadth-first", "depth-first", "dijkstra", "union-find", "dynamic programming", "greedy", "backtracking"}
		for _, leak := range leaks {
			if strings.Contains(before, leak) {
				t.Errorf("%s: %q gives the approach away before the choice", c.ProblemID, leak)
			}
		}
		count, offered := 0, map[string]bool{}
		for _, o := range c.Options {
			if !tools[o.Tool] || offered[o.Tool] {
				t.Errorf("%s: unknown or repeated tool %q", c.ProblemID, o.Tool)
			}
			offered[o.Tool] = true
			if o.Why == "" {
				t.Errorf("%s: %s has no reason", c.ProblemID, o.Tool)
			}
			switch o.Verdict {
			case practice.VerdictBest:
				count++
				best[o.Tool] = true
			case practice.VerdictWorks, practice.VerdictFails:
			default:
				t.Errorf("%s: %s has verdict %q", c.ProblemID, o.Tool, o.Verdict)
			}
		}
		if count != 1 || len(c.Options) < 4 {
			t.Errorf("%s: want 4+ options and exactly one best, got %d and %d", c.ProblemID, len(c.Options), count)
		}
		if c.Twist.Survives {
			survives++
		}
	}
	// Otherwise "it breaks" (or one favourite tool) is a winning guess.
	if n := len(practice.ReasoningCases); survives*3 < n || survives*3 > 2*n {
		t.Errorf("%d of %d twists survive; keep it between a third and two thirds", survives, n)
	}
	if len(best)*4 < len(practice.ReasoningCases)*3 {
		t.Errorf("only %d different tools are ever the answer", len(best))
	}
}
