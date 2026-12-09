package tutor

import (
	"strings"
	"testing"
)

func TestBehavioralBankIsWellFormed(t *testing.T) {
	themes := map[string]int{}
	for _, th := range BehavioralThemes {
		themes[th] = 0
	}
	ids := map[string]bool{}
	for _, q := range BehavioralBank {
		if ids[q.ID] {
			t.Errorf("duplicate question id %q", q.ID)
		}
		ids[q.ID] = true
		if _, ok := themes[q.Theme]; !ok {
			t.Errorf("%s: unknown theme %q", q.ID, q.Theme)
		}
		themes[q.Theme]++
		if q.Kind != "past" && q.Kind != "hypothetical" {
			t.Errorf("%s: kind %q", q.ID, q.Kind)
		}
		if q.Text == "" || q.Signals == "" {
			t.Errorf("%s: missing text or signals", q.ID)
		}
	}
	for th, n := range themes {
		if n < 3 {
			t.Errorf("theme %q has %d questions, want at least 3", th, n)
		}
	}
}

func TestBehavioralPromptListsQuestionsAndClock(t *testing.T) {
	ctx := Context{View: "behavioral", Behavioral: &Behavioral{
		ElapsedSeconds: 20 * 60, DurationSeconds: 45 * 60, Level: "L5",
		Questions: []string{"conf-manager", "nope", "amb-vague-goal", "conf-manager"},
	}}
	got := BehavioralPrompt(ctx)
	for _, want := range []string{"L5 software engineer", "20 minutes elapsed, 25 minutes left of 45", "1. (Conflict and disagreement", "2. (Ambiguity, hypothetical)", "what was your part?"} {
		if !strings.Contains(got, want) {
			t.Errorf("prompt lacks %q", want)
		}
	}
	if strings.Count(got, "disagreed with your manager") != 1 {
		t.Error("a repeated question id was asked twice")
	}
	if strings.Contains(got, "3. ") {
		t.Error("an unknown question id made it into the prompt")
	}
}

func TestBehavioralUnknownQuestionsFallBack(t *testing.T) {
	if got := (&Behavioral{Questions: []string{"x"}}).questions(); len(got) != 4 {
		t.Errorf("fallback has %d questions, want 4", len(got))
	}
}

func TestAnalyzeAnswerCountsOwnershipAndNumbers(t *testing.T) {
	s := AnalyzeAnswer("We shipped it. Our team was happy, and we celebrated. I wrote the tests.")
	if s.We != 3 || s.I != 1 || s.Numbers {
		t.Errorf("stats = %+v, want we 3, I 1, no numbers", s)
	}
	s = AnalyzeAnswer("I cut p99 latency by 40% and my fix saved two engineers a week.")
	if s.I != 2 || s.We != 0 || !s.Numbers {
		t.Errorf("stats = %+v, want I 2, we 0, numbers", s)
	}
	if s := AnalyzeAnswer("i think this is fine"); s.I != 0 {
		t.Errorf("lower-case i counted: %+v", s)
	}
	if s := AnalyzeAnswer("   "); s.Words != 0 {
		t.Errorf("blank answer has %d words", s.Words)
	}
}

func TestCheckStoryFlagsWeakStories(t *testing.T) {
	weak := CheckStory(Story{
		Situation: "Our service was slow.",
		Action:    "We profiled it and we fixed the queries together as a team.",
		Result:    "Things got a lot better.",
	})
	joined := strings.Join(weak.Flags, "\n")
	for _, want := range []string{"Task is empty", "\"we\" 2 times and \"I\" 0", "Result has no number"} {
		if !strings.Contains(joined, want) {
			t.Errorf("flags lack %q:\n%s", want, joined)
		}
	}
	strong := CheckStory(Story{
		Situation: "Checkout latency doubled after a launch.",
		Task:      "I owned finding the cause before the holiday freeze.",
		Action:    "I profiled the service, found an N+1 query, batched it, added a regression test and walked the team through the fix so I wasn't the only one who knew it.",
		Result:    "p99 latency dropped from 900 ms to 250 ms.",
	})
	if len(strong.Flags) != 0 {
		t.Errorf("a strong story was flagged: %v", strong.Flags)
	}
}

func TestBehavioralScorecardNormalize(t *testing.T) {
	s := BehavioralScorecard{Verdict: "lean hire", Ratings: map[string]Rating{
		"leadership": {Score: 7}, "ambiguity": {Score: 3}, "collaboration": {Score: 3}, "communication": {Score: 3},
	}, Answers: []BehavioralAnswer{{Score: 0}}}
	s.normalize()
	if s.Verdict != "Lean Hire" {
		t.Errorf("verdict = %q", s.Verdict)
	}
	if s.Ratings["leadership"].Score != 4 || s.Ratings["growth"].Score != 1 || s.Answers[0].Score != 1 {
		t.Errorf("scores not clamped: %+v %+v", s.Ratings, s.Answers)
	}
	s = BehavioralScorecard{Verdict: "??"}
	s.normalize()
	if s.Verdict != "Strong No Hire" {
		t.Errorf("all-ones verdict = %q", s.Verdict)
	}
	top := BehavioralScorecard{Verdict: "??", Ratings: map[string]Rating{}}
	for _, c := range BehavioralCriteria {
		top.Ratings[c] = Rating{Score: 4}
	}
	top.normalize()
	if top.Verdict != "Strong Hire" {
		t.Errorf("all-fours verdict = %q", top.Verdict)
	}
}

func TestCandidateStatsOnlyCountsCandidate(t *testing.T) {
	s := CandidateStats([]Message{
		{Role: "assistant", Content: "We would love to hear what I mean by 100 things."},
		{Role: "user", Content: "We did it together."},
	})
	if s.We != 1 || s.I != 0 || s.Numbers || len(s.Flags) != 2 {
		t.Errorf("stats = %+v", s)
	}
}

func TestVerdictCannotOutrunRatings(t *testing.T) {
	// Ratings 3,2,2,2,2 support Lean No Hire; the model said Hire.
	if got := normalizeVerdict("Hire", 11, 5); got != "Lean Hire" {
		t.Errorf("verdict = %q, want it capped at Lean Hire", got)
	}
	// A harsher verdict than the ratings is the model's call.
	if got := normalizeVerdict("No Hire", 20, 5); got != "No Hire" {
		t.Errorf("verdict = %q, want No Hire kept", got)
	}
	if got := normalizeVerdict("strong hire", 20, 5); got != "Strong Hire" {
		t.Errorf("verdict = %q", got)
	}
}
