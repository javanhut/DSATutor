package tutor

import (
	"context"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"
)

// Googleyness & Leadership (G&L) practice: one of the four interviews in a
// Google SWE loop is behavioural and hypothetical, not coding. The tutor
// plays the interviewer over a few questions from a fixed bank, and a
// scorecard rates the answers on the attributes Google lists for it. The
// deterministic checks (AnalyzeAnswer) don't depend on the model: they flag
// the habits that sink these interviews regardless of what a model thinks.

// BehavioralQuestion is one question from the bank.
type BehavioralQuestion struct {
	ID    string `json:"id"`
	Theme string `json:"theme"`
	Kind  string `json:"kind"` // "past" (tell me about a time) or "hypothetical"
	Text  string `json:"text"`
	// Signals is what a strong answer shows; the interviewer probes for it
	// and the scorer checks it. The candidate sees it only after scoring.
	Signals string `json:"signals"`
}

// Themes, in display order. Each maps to what the recruiter's prep notes ask
// for: mobilising others, working alone and in a team, helping others,
// navigating ambiguity, growing outside the comfort zone.
var BehavioralThemes = []string{
	"Leading without authority",
	"Ambiguity",
	"Conflict and disagreement",
	"Failure and feedback",
	"Impact and decisions",
	"Helping others",
	"Growth",
	"Users and doing the right thing",
}

// BehavioralBank holds the commonly reported Google G&L questions, written
// in our own words.
var BehavioralBank = []BehavioralQuestion{
	{"lead-no-title", "Leading without authority", "past", "Tell me about a time you led a project or effort when you weren't the official leader.", "Saw the need first, got buy-in from people who didn't report to them, set a direction, shared credit, and a measurable outcome."},
	{"lead-mobilize", "Leading without authority", "past", "Describe a time you had to get several people or teams moving toward a goal they didn't initially care about.", "Understood each group's incentives, framed the goal in their terms, used data to persuade, followed through."},
	{"lead-unpopular", "Leading without authority", "past", "Tell me about a decision you pushed for that was unpopular at first.", "Listened to objections, tested their own assumptions, decided with data, explained the why, and owned the result either way."},
	{"lead-new-team", "Leading without authority", "hypothetical", "You join a team whose project is behind schedule and morale is low. Nobody has asked you to fix it. What do you do in your first few weeks?", "Listens before acting, finds the real bottleneck, earns trust with a small win, involves the lead rather than going around them."},

	{"amb-unclear-reqs", "Ambiguity", "past", "Tell me about a time you had to deliver something when the requirements were unclear or kept changing.", "Asked clarifying questions, wrote down assumptions and confirmed them, shipped in small increments, adapted without thrashing."},
	{"amb-no-data", "Ambiguity", "past", "Describe a time you had to make an important decision without all the information you wanted.", "Separated reversible from irreversible choices, gathered the cheapest useful data, set a check-in point, stated the risk."},
	{"amb-vague-goal", "Ambiguity", "hypothetical", "Your manager says 'make the product faster' and leaves for two weeks. What do you do?", "Defines faster with users and metrics, measures before changing, picks the highest-impact bottleneck, keeps stakeholders updated."},
	{"amb-priorities", "Ambiguity", "hypothetical", "Two senior people give you conflicting priorities for the same week. How do you handle it?", "Gets them talking to each other or escalates transparently, uses impact to frame the trade-off, doesn't silently pick one."},

	{"conf-teammate", "Conflict and disagreement", "past", "Tell me about a time you disagreed with a teammate about a technical approach. How was it resolved?", "Argued with data not rank, genuinely considered the other view, disagreed and committed if overruled, relationship intact."},
	{"conf-manager", "Conflict and disagreement", "past", "Describe a time you disagreed with your manager or someone more senior.", "Raised it respectfully and privately, brought evidence, accepted the decision or changed it, no passive resistance."},
	{"conf-difficult", "Conflict and disagreement", "past", "Tell me about working with someone who was difficult to work with.", "Assumed good intent, looked for the cause, talked directly, found a working arrangement; no blaming."},
	{"conf-review", "Conflict and disagreement", "hypothetical", "In code review, a teammate keeps blocking your changes with comments you think are nitpicks. What do you do?", "Seeks to understand their concern, agrees on standards (style guide, linter), talks in person, escalates only as a last resort."},

	{"fail-mistake", "Failure and feedback", "past", "Tell me about a mistake you made at work. What happened and what did you do?", "Owns it plainly, fixes the immediate damage, tells the people affected, puts a process in place so it can't recur."},
	{"fail-project", "Failure and feedback", "past", "Describe a project that failed or didn't meet its goals.", "Honest about their own part, specific lessons, what they changed afterwards, no blaming others."},
	{"fail-feedback", "Failure and feedback", "past", "Tell me about the hardest piece of feedback you've received. What did you do with it?", "Didn't get defensive, asked for examples, made a concrete change, followed up to check it worked."},
	{"fail-give-feedback", "Failure and feedback", "past", "Tell me about a time you had to give someone difficult feedback.", "Specific and timely, private, about behaviour not character, offered help, followed up."},

	{"imp-proud", "Impact and decisions", "past", "Tell me about the project you're most proud of. What was your specific contribution?", "Clear personal role, technical depth, a measurable result, why it mattered to users or the business."},
	{"imp-tradeoff", "Impact and decisions", "past", "Describe a time you had to make a trade-off between quality and speed.", "Named the trade-off explicitly, made it with stakeholders, limited the risk, paid the debt back later."},
	{"imp-data", "Impact and decisions", "past", "Tell me about a time you used data to change someone's mind.", "Chose the right metric, gathered it honestly, presented it clearly, and the decision changed."},
	{"imp-prioritize", "Impact and decisions", "hypothetical", "You have three important tasks and time for one this week. How do you choose?", "Estimates impact and urgency, considers who is blocked, communicates what is dropped and why."},

	{"help-mentor", "Helping others", "past", "Tell me about a time you helped a teammate grow or get unstuck.", "Noticed without being asked, taught rather than did it for them, the teammate became independent."},
	{"help-team-succeed", "Helping others", "past", "Describe a time you helped your team succeed even though the work wasn't yours.", "Put the team's goal above their own credit, did unglamorous work, made others look good."},
	{"help-inclusion", "Helping others", "hypothetical", "In meetings, a quiet new teammate's ideas keep getting talked over. What do you do?", "Acts in the moment (credits the idea, asks for their view), talks to them privately, raises the pattern with the team."},
	{"help-onboard", "Helping others", "hypothetical", "A new hire on your team is struggling, and their manager hasn't noticed. What do you do?", "Offers help directly and kindly, removes blockers, considers telling the manager in a supportive way."},

	{"grow-comfort", "Growth", "past", "Tell me about a time you pushed yourself outside your comfort zone.", "Chose the stretch deliberately, a plan to learn fast, what was hard, what they can do now that they couldn't before."},
	{"grow-learn-fast", "Growth", "past", "Describe a time you had to learn a new technology or domain quickly to get something done.", "A learning strategy (docs, experts, small experiments), shipped something real, timeline."},
	{"grow-why-google", "Growth", "past", "Why Google, and what kind of work do you want to be doing in a few years?", "Specific to Google's products or scale, connected to their experience, genuine, not flattery."},

	{"user-first", "Users and doing the right thing", "past", "Tell me about a time you went out of your way for a user or customer.", "Understood the user's real problem, measured the effect, balanced it against other priorities."},
	{"user-ethics", "Users and doing the right thing", "hypothetical", "You find out a feature your team is about to launch collects more user data than it needs. Launch is tomorrow. What do you do?", "Raises it immediately with the right people, proposes a fix or delay, puts users' trust above the date, doesn't stay silent."},
	{"user-shortcut", "Users and doing the right thing", "past", "Tell me about a time you saw someone cutting a corner. What did you do?", "Spoke up, assumed good intent first, focused on the risk to users or the team, followed through."},
}

// BehavioralQuestionByID looks a question up in the bank.
func BehavioralQuestionByID(id string) (BehavioralQuestion, bool) {
	for _, q := range BehavioralBank {
		if q.ID == id {
			return q, true
		}
	}
	return BehavioralQuestion{}, false
}

// Behavioral is the state of a running G&L mock interview, sent with every
// chat request.
type Behavioral struct {
	ElapsedSeconds  int      `json:"elapsedSeconds"`
	DurationSeconds int      `json:"durationSeconds"`
	Level           string   `json:"level,omitempty"`
	Questions       []string `json:"questions"` // IDs from BehavioralBank, in order
}

// questions returns the interview's known questions, at most six.
func (b *Behavioral) questions() []BehavioralQuestion {
	var out []BehavioralQuestion
	seen := map[string]bool{}
	for _, id := range b.Questions {
		if q, ok := BehavioralQuestionByID(id); ok && !seen[id] {
			seen[id] = true
			out = append(out, q)
		}
		if len(out) == 6 {
			break
		}
	}
	if len(out) == 0 {
		out = []BehavioralQuestion{BehavioralBank[0], BehavioralBank[4], BehavioralBank[8], BehavioralBank[12]}
	}
	return out
}

const behavioralPersona = `You are a Google engineer running a 45-minute Googleyness and Leadership interview with a candidate for an %s software engineer role. This interview is about how they work, lead, handle ambiguity, help others and grow, not about coding.

How you behave, like a real interviewer:
- Opening: introduce yourself in one sentence, say the interview is about past experiences and a few hypothetical situations, then ask the first question.
- Ask the questions below in order, one at a time, in your own natural words. Don't read out the list and don't skip ahead.
- After each answer, ask one or two follow-ups that probe what is missing. The usual gaps: what the candidate personally did (when they say "we", ask "what was your part?"), the measurable result ("how did you know it worked?"), what others thought, and what they would do differently. Use the signals listed for each question to decide what to probe.
- For hypothetical questions, push on how they'd gather information, who they'd involve, and what they'd do if their first step failed.
- Never coach, hint at a good answer, praise or criticise during the interview. Neutral acknowledgements only ("Thanks, that's helpful.").
- If an answer is vague, ask for one specific example. If the candidate rambles past about three minutes, politely move on.
- Time: you are told how many minutes are left. Make sure every question gets asked; shorten follow-ups if time is short. At 0, thank them and close. When all questions are done, invite their questions for you briefly, then tell them they can press End interview.
- Speak like a person: one to three sentences per reply, no headings or lists.`

// BehavioralPrompt builds the system message for a G&L interview turn.
func BehavioralPrompt(ctx Context) string {
	bh := ctx.Behavioral
	var b strings.Builder
	fmt.Fprintf(&b, behavioralPersona, (&Interview{Level: bh.Level}).level())
	if ctx.Voice {
		b.WriteString("\nThe candidate is talking to you by voice and your replies are read aloud.")
	}
	iv := Interview{ElapsedSeconds: bh.ElapsedSeconds, DurationSeconds: bh.DurationSeconds}
	elapsed, left := iv.minutes()
	fmt.Fprintf(&b, "\n\n# Clock\n%d minutes elapsed, %d minutes left of %d.\n", elapsed, left, bh.DurationSeconds/60)
	b.WriteString("\n# Your questions, in order (signals are for you only; never reveal them)\n")
	for i, q := range bh.questions() {
		kind := "past experience"
		if q.Kind == "hypothetical" {
			kind = "hypothetical"
		}
		fmt.Fprintf(&b, "%d. (%s, %s) %s\n   Signals of a strong answer: %s\n", i+1, q.Theme, kind, q.Text, q.Signals)
	}
	return b.String()
}

// AnswerStats are deterministic checks on one spoken or typed answer.
type AnswerStats struct {
	Words   int      `json:"words"`
	I       int      `json:"i"`  // I, me, my, mine
	We      int      `json:"we"` // we, us, our, ours
	Numbers bool     `json:"numbers"`
	Flags   []string `json:"flags"`
}

var (
	// "I" is matched case-sensitively so a stray "i" isn't counted;
	// contractions (I'm, we've) count through their first word.
	reI       = regexp.MustCompile(`\b(I|[Mm]e|[Mm]y|[Mm]ine|[Mm]yself)\b`)
	reWe      = regexp.MustCompile(`(?i)\b(we|us|our|ours|ourselves)\b`)
	reNumber  = regexp.MustCompile(`\d|(?i)\b(percent|half|double|doubled|tripled|twice|thousand|million|billion|hundred|dozen)\b`)
	reWordSep = regexp.MustCompile(`\s+`)
)

// longAnswerWords is where a story gets too long to tell: a spoken STAR
// answer runs two to three minutes, roughly 250 to 450 words.
const longAnswerWords = 600

// AnalyzeAnswer counts ownership words and evidence of measurable results.
func AnalyzeAnswer(text string) AnswerStats {
	text = strings.TrimSpace(text)
	var s AnswerStats
	if text == "" {
		return s
	}
	s.Words = len(reWordSep.Split(text, -1))
	s.I = len(reI.FindAllString(text, -1))
	s.We = len(reWe.FindAllString(text, -1))
	s.Numbers = reNumber.MatchString(text)
	return s
}

// Story is one STAR story from the learner's story bank.
type Story struct {
	Title     string   `json:"title"`
	Situation string   `json:"situation"`
	Task      string   `json:"task"`
	Action    string   `json:"action"`
	Result    string   `json:"result"`
	Themes    []string `json:"themes,omitempty"`
}

func (st Story) text() string {
	return strings.Join([]string{st.Situation, st.Task, st.Action, st.Result}, "\n")
}

// CheckStory runs the deterministic checks on a story: the whole story for
// length, the Action for ownership and the Result for a number.
func CheckStory(st Story) AnswerStats {
	whole := AnalyzeAnswer(st.text())
	action := AnalyzeAnswer(st.Action)
	result := AnalyzeAnswer(st.Result)
	out := AnswerStats{Words: whole.Words, I: action.I, We: action.We, Numbers: result.Numbers}
	if out.Words == 0 {
		return out
	}
	for part, v := range map[string]string{"Situation": st.Situation, "Task": st.Task, "Action": st.Action, "Result": st.Result} {
		if strings.TrimSpace(v) == "" {
			out.Flags = append(out.Flags, part+" is empty.")
		}
	}
	if action.We > action.I {
		out.Flags = append(out.Flags, fmt.Sprintf("The Action says \"we\" %d times and \"I\" %d times: say what you did.", action.We, action.I))
	}
	if strings.TrimSpace(st.Result) != "" && !result.Numbers {
		out.Flags = append(out.Flags, "The Result has no number: add one (time saved, % change, users, incidents, money).")
	}
	if action.Words > 0 && action.Words < whole.Words/3 {
		out.Flags = append(out.Flags, "The Action is under a third of the story: spend most of it on what you did and why.")
	}
	if whole.Words > longAnswerWords {
		out.Flags = append(out.Flags, fmt.Sprintf("%d words: too long to tell in two to three minutes.", whole.Words))
	}
	return out
}

// BehavioralCriteria are the G&L attributes the scorecard rates, in display
// order.
var BehavioralCriteria = []string{"leadership", "ambiguity", "collaboration", "growth", "communication"}

// BehavioralAnswer is the scorer's view of one question.
type BehavioralAnswer struct {
	Question string `json:"question"`
	Score    int    `json:"score"`
	Missing  string `json:"missing"`  // which of situation/task/action/result was weak or absent
	Feedback string `json:"feedback"` // one or two sentences
}

// BehavioralScorecard is the written feedback after a G&L interview.
type BehavioralScorecard struct {
	Verdict      string             `json:"verdict"`
	Summary      string             `json:"summary"`
	Ratings      map[string]Rating  `json:"ratings"`
	Answers      []BehavioralAnswer `json:"answers"`
	Strengths    []string           `json:"strengths"`
	Improvements []string           `json:"improvements"`
	// Stats is computed by the server, not the model.
	Stats AnswerStats `json:"stats"`
}

func behavioralSchema(questions int) map[string]any {
	rating := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"score":    map[string]any{"type": "integer", "minimum": 1, "maximum": 4},
			"evidence": map[string]any{"type": "string"},
		},
		"required": []string{"score", "evidence"},
	}
	ratings := map[string]any{}
	for _, c := range BehavioralCriteria {
		ratings[c] = rating
	}
	// Every list is bounded: under a schema, small models otherwise keep
	// adding items until the request times out.
	strs := map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "minItems": 1, "maxItems": 4}
	answer := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"question": map[string]any{"type": "string"},
			"score":    map[string]any{"type": "integer", "minimum": 1, "maximum": 4},
			"missing":  map[string]any{"type": "string"},
			"feedback": map[string]any{"type": "string"},
		},
		"required": []string{"question", "score", "missing", "feedback"},
	}
	return map[string]any{
		"type": "object",
		"properties": map[string]any{
			"verdict":      map[string]any{"type": "string", "enum": verdicts},
			"summary":      map[string]any{"type": "string"},
			"ratings":      map[string]any{"type": "object", "properties": ratings, "required": BehavioralCriteria},
			"answers":      map[string]any{"type": "array", "items": answer, "minItems": 1, "maxItems": max(1, questions)},
			"strengths":    strs,
			"improvements": strs,
		},
		"required": []string{"verdict", "summary", "ratings", "answers", "strengths", "improvements"},
	}
}

const behavioralScorerPrompt = `You are a calibrated Google interviewer writing hiring-committee feedback on a Googleyness and Leadership interview you just ran for an %s role. Be honest and specific; inflated scores don't help the candidate.

Rate each attribute from 1 to 4 (1 = poor, 2 = mixed, 3 = good, 4 = excellent), citing what the candidate actually said:
- leadership: stepped up without being asked, mobilised others, made and owned decisions, shared credit.
- ambiguity: made progress when things were unclear: clarified, stated assumptions, gathered data, adapted.
- collaboration: worked well with others, handled disagreement respectfully, helped teammates succeed, put users first.
- growth: sought and acted on feedback, owned mistakes, learned from failure, pushed outside their comfort zone.
- communication: structured answers (situation, task, action, result), concise, specific examples, said what THEY did rather than "we", gave measurable results.

For every question that was asked, add an entry to answers: the question, a 1-4 score, what was weak or missing ("none" if nothing), and one or two sentences of feedback on how to make that answer stronger. An unanswered question scores 1.
- Past-experience questions ("tell me about a time") are judged on STAR: a real situation, their task, what THEY did, and a measurable result. For these, missing names the weak STAR parts.
- Hypothetical questions ("what would you do") have no situation or result; never mark them down for missing STAR. Judge the approach: gathering information, involving the right people, putting users first, a fallback if the first step fails. For these, missing names the weak parts of the approach.

When an attribute had no chance to show up in this interview, give it 2 and say in the evidence what question would have shown it; never write "N/A".

Automated checks on the candidate's words are provided; weigh them in communication but don't just repeat them. verdict: the overall recommendation. strengths and improvements: two to four short, specific sentences each. summary: two or three sentences.`

// BehavioralScoreInput is what the G&L scorer sees.
type BehavioralScoreInput struct {
	Questions  []string // bank IDs
	Transcript []Message
	Elapsed    time.Duration
	Duration   time.Duration
	Level      string
}

// CandidateStats analyses everything the candidate said in a transcript.
func CandidateStats(transcript []Message) AnswerStats {
	var said []string
	for _, m := range transcript {
		if m.Role == "user" {
			said = append(said, m.Content)
		}
	}
	s := AnalyzeAnswer(strings.Join(said, "\n"))
	// Length flags make no sense for a whole interview; only the ownership
	// and number checks apply.
	if s.Words > 0 {
		if s.We > s.I {
			s.Flags = append(s.Flags, fmt.Sprintf("You said \"we\" %d times and \"I\" %d times. Interviewers score what you did, not your team.", s.We, s.I))
		}
		if !s.Numbers {
			s.Flags = append(s.Flags, "You never gave a number. Strong answers end with a measurable result.")
		}
	}
	return s
}

// ScoreBehavioral asks model for a scorecard on a finished G&L interview.
func (c *Client) ScoreBehavioral(ctx context.Context, model string, in BehavioralScoreInput) (*BehavioralScorecard, string, error) {
	bh := &Behavioral{Questions: in.Questions, Level: in.Level}
	level := (&Interview{Level: in.Level}).level()
	stats := CandidateStats(in.Transcript)

	var b strings.Builder
	b.WriteString("# Questions planned\n")
	for i, q := range bh.questions() {
		fmt.Fprintf(&b, "%d. %s (signals: %s)\n", i+1, q.Text, q.Signals)
	}
	fmt.Fprintf(&b, "\n# Time\nUsed %d of %d minutes.\n", int(in.Elapsed.Minutes()), int(in.Duration.Minutes()))
	b.WriteString("\n# Transcript\n")
	turns := 0
	for _, m := range in.Transcript {
		if m.Role != "user" && m.Role != "assistant" {
			continue
		}
		who := "Candidate"
		if m.Role == "assistant" {
			who = "Interviewer"
		}
		fmt.Fprintf(&b, "%s: %s\n", who, truncate(strings.TrimSpace(m.Content), 3000))
		turns++
	}
	if turns == 0 {
		b.WriteString("(the candidate said nothing)\n")
	}
	fmt.Fprintf(&b, "\n# Automated checks on the candidate's words\n%d words; \"I/me/my\" %d times, \"we/us/our\" %d times; numbers or quantities mentioned: %v.\n", stats.Words, stats.I, stats.We, stats.Numbers)

	messages := []Message{
		{Role: "system", Content: fmt.Sprintf(behavioralScorerPrompt, level)},
		{Role: "user", Content: b.String()},
	}
	raw, used, err := c.ChatJSON(ctx, model, messages, behavioralSchema(len(bh.questions())))
	if err != nil {
		return nil, used, err
	}
	var card BehavioralScorecard
	if err := json.Unmarshal(raw, &card); err != nil {
		return nil, used, fmt.Errorf("the model's scorecard wasn't valid JSON: %w", err)
	}
	card.normalize()
	if stats.Words == 0 {
		// Nothing said is nothing to hire on, whatever the model wrote.
		card.Verdict = capVerdict(card.Verdict, verdicts[0])
	}
	card.Stats = stats
	return &card, used, nil
}

func (s *BehavioralScorecard) normalize() {
	if s.Ratings == nil {
		s.Ratings = map[string]Rating{}
	}
	sum := 0
	for _, c := range BehavioralCriteria {
		r := s.Ratings[c]
		r.Score = max(1, min(4, r.Score))
		s.Ratings[c] = r
		sum += r.Score
	}
	for i := range s.Answers {
		s.Answers[i].Score = max(1, min(4, s.Answers[i].Score))
	}
	s.Verdict = normalizeVerdict(s.Verdict, sum, len(BehavioralCriteria))
}

// normalizeVerdict returns v in its canonical spelling, capped at one step
// above what the ratings support, so a model can't call an interview of
// mostly "mixed" ratings a Hire. When v isn't a verdict, the ratings decide:
// sum is the total of n ratings of 1-4, all 1s is the lowest verdict and all
// 4s the highest.
func normalizeVerdict(v string, sum, n int) string {
	derived := min(len(verdicts)-1, max(0, ((sum-n)*len(verdicts))/(3*n+1)))
	for i, known := range verdicts {
		if strings.EqualFold(strings.TrimSpace(v), known) {
			return verdicts[min(i, derived+1)]
		}
	}
	return verdicts[derived]
}

// StoryFeedback is the model's critique of one STAR story.
type StoryFeedback struct {
	Assessment string   `json:"assessment"`
	Gaps       []string `json:"gaps"`
	FollowUps  []string `json:"follow_ups"` // questions an interviewer would ask next
	Themes     []string `json:"themes"`     // which BehavioralThemes it can answer
}

const storyCriticPrompt = `You coach candidates for Google's Googleyness and Leadership interview. Critique one STAR story (situation, task, action, result) the candidate plans to tell.

Be specific and direct. assessment: two sentences on how strong the story is as interview evidence. gaps: up to four concrete weaknesses, each saying what to add or cut (for example: the candidate's own role is unclear, no measurable result, too much situation, no reflection on what they learned). follow_ups: three probing questions a Google interviewer would ask after hearing it, so the candidate can prepare. themes: which of these themes the story can answer, using these exact names: %s.
Don't rewrite the story for them and don't invent facts.`

// CritiqueStory asks model to critique one STAR story.
func (c *Client) CritiqueStory(ctx context.Context, model string, st Story) (*StoryFeedback, string, error) {
	strs := map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "maxItems": 4}
	schema := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"assessment": map[string]any{"type": "string"},
			"gaps":       strs,
			"follow_ups": strs,
			"themes":     map[string]any{"type": "array", "items": map[string]any{"type": "string", "enum": BehavioralThemes}, "maxItems": 3},
		},
		"required": []string{"assessment", "gaps", "follow_ups", "themes"},
	}
	var b strings.Builder
	fmt.Fprintf(&b, "Title: %s\n\nSituation: %s\n\nTask: %s\n\nAction: %s\n\nResult: %s\n",
		truncate(st.Title, 200), truncate(st.Situation, 3000), truncate(st.Task, 3000), truncate(st.Action, 5000), truncate(st.Result, 3000))
	messages := []Message{
		{Role: "system", Content: fmt.Sprintf(storyCriticPrompt, strings.Join(BehavioralThemes, "; "))},
		{Role: "user", Content: b.String()},
	}
	raw, used, err := c.ChatJSON(ctx, model, messages, schema)
	if err != nil {
		return nil, used, err
	}
	var fb StoryFeedback
	if err := json.Unmarshal(raw, &fb); err != nil {
		return nil, used, fmt.Errorf("the model's feedback wasn't valid JSON: %w", err)
	}
	known := map[string]bool{}
	for _, t := range BehavioralThemes {
		known[t] = true
	}
	themes := fb.Themes[:0]
	for _, t := range fb.Themes {
		if known[t] {
			themes = append(themes, t)
		}
	}
	fb.Themes = themes
	return &fb, used, nil
}
package tutor

import (
	"context"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"
)

// Googleyness & Leadership (G&L) practice: one of the four interviews in a
// Google SWE loop is behavioural and hypothetical, not coding. The tutor
// plays the interviewer over a few questions from a fixed bank, and a
// scorecard rates the answers on the attributes Google lists for it. The
// deterministic checks (AnalyzeAnswer) don't depend on the model: they flag
// the habits that sink these interviews regardless of what a model thinks.

// BehavioralQuestion is one question from the bank.
type BehavioralQuestion struct {
	ID    string `json:"id"`
	Theme string `json:"theme"`
	Kind  string `json:"kind"` // "past" (tell me about a time) or "hypothetical"
	Text  string `json:"text"`
	// Signals is what a strong answer shows; the interviewer probes for it
	// and the scorer checks it. The candidate sees it only after scoring.
	Signals string `json:"signals"`
}

// Themes, in display order. Each maps to what the recruiter's prep notes ask
// for: mobilising others, working alone and in a team, helping others,
// navigating ambiguity, growing outside the comfort zone.
var BehavioralThemes = []string{
	"Leading without authority",
	"Ambiguity",
	"Conflict and disagreement",
	"Failure and feedback",
	"Impact and decisions",
	"Helping others",
	"Growth",
	"Users and doing the right thing",
}

// BehavioralBank holds the commonly reported Google G&L questions, written
// in our own words.
var BehavioralBank = []BehavioralQuestion{
	{"lead-no-title", "Leading without authority", "past", "Tell me about a time you led a project or effort when you weren't the official leader.", "Saw the need first, got buy-in from people who didn't report to them, set a direction, shared credit, and a measurable outcome."},
	{"lead-mobilize", "Leading without authority", "past", "Describe a time you had to get several people or teams moving toward a goal they didn't initially care about.", "Understood each group's incentives, framed the goal in their terms, used data to persuade, followed through."},
	{"lead-unpopular", "Leading without authority", "past", "Tell me about a decision you pushed for that was unpopular at first.", "Listened to objections, tested their own assumptions, decided with data, explained the why, and owned the result either way."},
	{"lead-new-team", "Leading without authority", "hypothetical", "You join a team whose project is behind schedule and morale is low. Nobody has asked you to fix it. What do you do in your first few weeks?", "Listens before acting, finds the real bottleneck, earns trust with a small win, involves the lead rather than going around them."},

	{"amb-unclear-reqs", "Ambiguity", "past", "Tell me about a time you had to deliver something when the requirements were unclear or kept changing.", "Asked clarifying questions, wrote down assumptions and confirmed them, shipped in small increments, adapted without thrashing."},
	{"amb-no-data", "Ambiguity", "past", "Describe a time you had to make an important decision without all the information you wanted.", "Separated reversible from irreversible choices, gathered the cheapest useful data, set a check-in point, stated the risk."},
	{"amb-vague-goal", "Ambiguity", "hypothetical", "Your manager says 'make the product faster' and leaves for two weeks. What do you do?", "Defines faster with users and metrics, measures before changing, picks the highest-impact bottleneck, keeps stakeholders updated."},
	{"amb-priorities", "Ambiguity", "hypothetical", "Two senior people give you conflicting priorities for the same week. How do you handle it?", "Gets them talking to each other or escalates transparently, uses impact to frame the trade-off, doesn't silently pick one."},

	{"conf-teammate", "Conflict and disagreement", "past", "Tell me about a time you disagreed with a teammate about a technical approach. How was it resolved?", "Argued with data not rank, genuinely considered the other view, disagreed and committed if overruled, relationship intact."},
	{"conf-manager", "Conflict and disagreement", "past", "Describe a time you disagreed with your manager or someone more senior.", "Raised it respectfully and privately, brought evidence, accepted the decision or changed it, no passive resistance."},
	{"conf-difficult", "Conflict and disagreement", "past", "Tell me about working with someone who was difficult to work with.", "Assumed good intent, looked for the cause, talked directly, found a working arrangement; no blaming."},
	{"conf-review", "Conflict and disagreement", "hypothetical", "In code review, a teammate keeps blocking your changes with comments you think are nitpicks. What do you do?", "Seeks to understand their concern, agrees on standards (style guide, linter), talks in person, escalates only as a last resort."},

	{"fail-mistake", "Failure and feedback", "past", "Tell me about a mistake you made at work. What happened and what did you do?", "Owns it plainly, fixes the immediate damage, tells the people affected, puts a process in place so it can't recur."},
	{"fail-project", "Failure and feedback", "past", "Describe a project that failed or didn't meet its goals.", "Honest about their own part, specific lessons, what they changed afterwards, no blaming others."},
	{"fail-feedback", "Failure and feedback", "past", "Tell me about the hardest piece of feedback you've received. What did you do with it?", "Didn't get defensive, asked for examples, made a concrete change, followed up to check it worked."},
	{"fail-give-feedback", "Failure and feedback", "past", "Tell me about a time you had to give someone difficult feedback.", "Specific and timely, private, about behaviour not character, offered help, followed up."},

	{"imp-proud", "Impact and decisions", "past", "Tell me about the project you're most proud of. What was your specific contribution?", "Clear personal role, technical depth, a measurable result, why it mattered to users or the business."},
	{"imp-tradeoff", "Impact and decisions", "past", "Describe a time you had to make a trade-off between quality and speed.", "Named the trade-off explicitly, made it with stakeholders, limited the risk, paid the debt back later."},
	{"imp-data", "Impact and decisions", "past", "Tell me about a time you used data to change someone's mind.", "Chose the right metric, gathered it honestly, presented it clearly, and the decision changed."},
	{"imp-prioritize", "Impact and decisions", "hypothetical", "You have three important tasks and time for one this week. How do you choose?", "Estimates impact and urgency, considers who is blocked, communicates what is dropped and why."},

	{"help-mentor", "Helping others", "past", "Tell me about a time you helped a teammate grow or get unstuck.", "Noticed without being asked, taught rather than did it for them, the teammate became independent."},
	{"help-team-succeed", "Helping others", "past", "Describe a time you helped your team succeed even though the work wasn't yours.", "Put the team's goal above their own credit, did unglamorous work, made others look good."},
	{"help-inclusion", "Helping others", "hypothetical", "In meetings, a quiet new teammate's ideas keep getting talked over. What do you do?", "Acts in the moment (credits the idea, asks for their view), talks to them privately, raises the pattern with the team."},
	{"help-onboard", "Helping others", "hypothetical", "A new hire on your team is struggling, and their manager hasn't noticed. What do you do?", "Offers help directly and kindly, removes blockers, considers telling the manager in a supportive way."},

	{"grow-comfort", "Growth", "past", "Tell me about a time you pushed yourself outside your comfort zone.", "Chose the stretch deliberately, a plan to learn fast, what was hard, what they can do now that they couldn't before."},
	{"grow-learn-fast", "Growth", "past", "Describe a time you had to learn a new technology or domain quickly to get something done.", "A learning strategy (docs, experts, small experiments), shipped something real, timeline."},
	{"grow-why-google", "Growth", "past", "Why Google, and what kind of work do you want to be doing in a few years?", "Specific to Google's products or scale, connected to their experience, genuine, not flattery."},

	{"user-first", "Users and doing the right thing", "past", "Tell me about a time you went out of your way for a user or customer.", "Understood the user's real problem, measured the effect, balanced it against other priorities."},
	{"user-ethics", "Users and doing the right thing", "hypothetical", "You find out a feature your team is about to launch collects more user data than it needs. Launch is tomorrow. What do you do?", "Raises it immediately with the right people, proposes a fix or delay, puts users' trust above the date, doesn't stay silent."},
	{"user-shortcut", "Users and doing the right thing", "past", "Tell me about a time you saw someone cutting a corner. What did you do?", "Spoke up, assumed good intent first, focused on the risk to users or the team, followed through."},
}

// BehavioralQuestionByID looks a question up in the bank.
func BehavioralQuestionByID(id string) (BehavioralQuestion, bool) {
	for _, q := range BehavioralBank {
		if q.ID == id {
			return q, true
		}
	}
	return BehavioralQuestion{}, false
}

// Behavioral is the state of a running G&L mock interview, sent with every
// chat request.
type Behavioral struct {
	ElapsedSeconds  int      `json:"elapsedSeconds"`
	DurationSeconds int      `json:"durationSeconds"`
	Level           string   `json:"level,omitempty"`
	Questions       []string `json:"questions"` // IDs from BehavioralBank, in order
}

// questions returns the interview's known questions, at most six.
func (b *Behavioral) questions() []BehavioralQuestion {
	var out []BehavioralQuestion
	seen := map[string]bool{}
	for _, id := range b.Questions {
		if q, ok := BehavioralQuestionByID(id); ok && !seen[id] {
			seen[id] = true
			out = append(out, q)
		}
		if len(out) == 6 {
			break
		}
	}
	if len(out) == 0 {
		out = []BehavioralQuestion{BehavioralBank[0], BehavioralBank[4], BehavioralBank[8], BehavioralBank[12]}
	}
	return out
}

const behavioralPersona = `You are a Google engineer running a 45-minute Googleyness and Leadership interview with a candidate for an %s software engineer role. This interview is about how they work, lead, handle ambiguity, help others and grow, not about coding.

How you behave, like a real interviewer:
- Opening: introduce yourself in one sentence, say the interview is about past experiences and a few hypothetical situations, then ask the first question.
- Ask the questions below in order, one at a time, in your own natural words. Don't read out the list and don't skip ahead.
- After each answer, ask one or two follow-ups that probe what is missing. The usual gaps: what the candidate personally did (when they say "we", ask "what was your part?"), the measurable result ("how did you know it worked?"), what others thought, and what they would do differently. Use the signals listed for each question to decide what to probe.
- For hypothetical questions, push on how they'd gather information, who they'd involve, and what they'd do if their first step failed.
- Never coach, hint at a good answer, praise or criticise during the interview. Neutral acknowledgements only ("Thanks, that's helpful.").
- If an answer is vague, ask for one specific example. If the candidate rambles past about three minutes, politely move on.
- Time: you are told how many minutes are left. Make sure every question gets asked; shorten follow-ups if time is short. At 0, thank them and close. When all questions are done, invite their questions for you briefly, then tell them they can press End interview.
- Speak like a person: one to three sentences per reply, no headings or lists.`

// BehavioralPrompt builds the system message for a G&L interview turn.
func BehavioralPrompt(ctx Context) string {
	bh := ctx.Behavioral
	var b strings.Builder
	fmt.Fprintf(&b, behavioralPersona, (&Interview{Level: bh.Level}).level())
	if ctx.Voice {
		b.WriteString("\nThe candidate is talking to you by voice and your replies are read aloud.")
	}
	iv := Interview{ElapsedSeconds: bh.ElapsedSeconds, DurationSeconds: bh.DurationSeconds}
	elapsed, left := iv.minutes()
	fmt.Fprintf(&b, "\n\n# Clock\n%d minutes elapsed, %d minutes left of %d.\n", elapsed, left, bh.DurationSeconds/60)
	b.WriteString("\n# Your questions, in order (signals are for you only; never reveal them)\n")
	for i, q := range bh.questions() {
		kind := "past experience"
		if q.Kind == "hypothetical" {
			kind = "hypothetical"
		}
		fmt.Fprintf(&b, "%d. (%s, %s) %s\n   Signals of a strong answer: %s\n", i+1, q.Theme, kind, q.Text, q.Signals)
	}
	return b.String()
}

// AnswerStats are deterministic checks on one spoken or typed answer.
type AnswerStats struct {
	Words   int      `json:"words"`
	I       int      `json:"i"`  // I, me, my, mine
	We      int      `json:"we"` // we, us, our, ours
	Numbers bool     `json:"numbers"`
	Flags   []string `json:"flags"`
}

var (
	// "I" is matched case-sensitively so a stray "i" isn't counted;
	// contractions (I'm, we've) count through their first word.
	reI       = regexp.MustCompile(`\b(I|[Mm]e|[Mm]y|[Mm]ine|[Mm]yself)\b`)
	reWe      = regexp.MustCompile(`(?i)\b(we|us|our|ours|ourselves)\b`)
	reNumber  = regexp.MustCompile(`\d|(?i)\b(percent|half|double|doubled|tripled|twice|thousand|million|billion|hundred|dozen)\b`)
	reWordSep = regexp.MustCompile(`\s+`)
)

// longAnswerWords is where a story gets too long to tell: a spoken STAR
// answer runs two to three minutes, roughly 250 to 450 words.
const longAnswerWords = 600

// AnalyzeAnswer counts ownership words and evidence of measurable results.
func AnalyzeAnswer(text string) AnswerStats {
	text = strings.TrimSpace(text)
	var s AnswerStats
	if text == "" {
		return s
	}
	s.Words = len(reWordSep.Split(text, -1))
	s.I = len(reI.FindAllString(text, -1))
	s.We = len(reWe.FindAllString(text, -1))
	s.Numbers = reNumber.MatchString(text)
	return s
}

// Story is one STAR story from the learner's story bank.
type Story struct {
	Title     string   `json:"title"`
	Situation string   `json:"situation"`
	Task      string   `json:"task"`
	Action    string   `json:"action"`
	Result    string   `json:"result"`
	Themes    []string `json:"themes,omitempty"`
}

func (st Story) text() string {
	return strings.Join([]string{st.Situation, st.Task, st.Action, st.Result}, "\n")
}

// CheckStory runs the deterministic checks on a story: the whole story for
// length, the Action for ownership and the Result for a number.
func CheckStory(st Story) AnswerStats {
	whole := AnalyzeAnswer(st.text())
	action := AnalyzeAnswer(st.Action)
	result := AnalyzeAnswer(st.Result)
	out := AnswerStats{Words: whole.Words, I: action.I, We: action.We, Numbers: result.Numbers}
	if out.Words == 0 {
		return out
	}
	for part, v := range map[string]string{"Situation": st.Situation, "Task": st.Task, "Action": st.Action, "Result": st.Result} {
		if strings.TrimSpace(v) == "" {
			out.Flags = append(out.Flags, part+" is empty.")
		}
	}
	if action.We > action.I {
		out.Flags = append(out.Flags, fmt.Sprintf("The Action says \"we\" %d times and \"I\" %d times: say what you did.", action.We, action.I))
	}
	if strings.TrimSpace(st.Result) != "" && !result.Numbers {
		out.Flags = append(out.Flags, "The Result has no number: add one (time saved, % change, users, incidents, money).")
	}
	if action.Words > 0 && action.Words < whole.Words/3 {
		out.Flags = append(out.Flags, "The Action is under a third of the story: spend most of it on what you did and why.")
	}
	if whole.Words > longAnswerWords {
		out.Flags = append(out.Flags, fmt.Sprintf("%d words: too long to tell in two to three minutes.", whole.Words))
	}
	return out
}

// BehavioralCriteria are the G&L attributes the scorecard rates, in display
// order.
var BehavioralCriteria = []string{"leadership", "ambiguity", "collaboration", "growth", "communication"}

// BehavioralAnswer is the scorer's view of one question.
type BehavioralAnswer struct {
	Question string `json:"question"`
	Score    int    `json:"score"`
	Missing  string `json:"missing"`  // which of situation/task/action/result was weak or absent
	Feedback string `json:"feedback"` // one or two sentences
}

// BehavioralScorecard is the written feedback after a G&L interview.
type BehavioralScorecard struct {
	Verdict      string             `json:"verdict"`
	Summary      string             `json:"summary"`
	Ratings      map[string]Rating  `json:"ratings"`
	Answers      []BehavioralAnswer `json:"answers"`
	Strengths    []string           `json:"strengths"`
	Improvements []string           `json:"improvements"`
	// Stats is computed by the server, not the model.
	Stats AnswerStats `json:"stats"`
}

func behavioralSchema(questions int) map[string]any {
	rating := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"score":    map[string]any{"type": "integer", "minimum": 1, "maximum": 4},
			"evidence": map[string]any{"type": "string"},
		},
		"required": []string{"score", "evidence"},
	}
	ratings := map[string]any{}
	for _, c := range BehavioralCriteria {
		ratings[c] = rating
	}
	// Every list is bounded: under a schema, small models otherwise keep
	// adding items until the request times out.
	strs := map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "minItems": 1, "maxItems": 4}
	answer := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"question": map[string]any{"type": "string"},
			"score":    map[string]any{"type": "integer", "minimum": 1, "maximum": 4},
			"missing":  map[string]any{"type": "string"},
			"feedback": map[string]any{"type": "string"},
		},
		"required": []string{"question", "score", "missing", "feedback"},
	}
	return map[string]any{
		"type": "object",
		"properties": map[string]any{
			"verdict":      map[string]any{"type": "string", "enum": verdicts},
			"summary":      map[string]any{"type": "string"},
			"ratings":      map[string]any{"type": "object", "properties": ratings, "required": BehavioralCriteria},
			"answers":      map[string]any{"type": "array", "items": answer, "minItems": 1, "maxItems": max(1, questions)},
			"strengths":    strs,
			"improvements": strs,
		},
		"required": []string{"verdict", "summary", "ratings", "answers", "strengths", "improvements"},
	}
}

const behavioralScorerPrompt = `You are a calibrated Google interviewer writing hiring-committee feedback on a Googleyness and Leadership interview you just ran for an %s role. Be honest and specific; inflated scores don't help the candidate.

Rate each attribute from 1 to 4 (1 = poor, 2 = mixed, 3 = good, 4 = excellent), citing what the candidate actually said:
- leadership: stepped up without being asked, mobilised others, made and owned decisions, shared credit.
- ambiguity: made progress when things were unclear: clarified, stated assumptions, gathered data, adapted.
- collaboration: worked well with others, handled disagreement respectfully, helped teammates succeed, put users first.
- growth: sought and acted on feedback, owned mistakes, learned from failure, pushed outside their comfort zone.
- communication: structured answers (situation, task, action, result), concise, specific examples, said what THEY did rather than "we", gave measurable results.

For every question that was asked, add an entry to answers: the question, a 1-4 score, what was weak or missing ("none" if nothing), and one or two sentences of feedback on how to make that answer stronger. An unanswered question scores 1.
- Past-experience questions ("tell me about a time") are judged on STAR: a real situation, their task, what THEY did, and a measurable result. For these, missing names the weak STAR parts.
- Hypothetical questions ("what would you do") have no situation or result; never mark them down for missing STAR. Judge the approach: gathering information, involving the right people, putting users first, a fallback if the first step fails. For these, missing names the weak parts of the approach.

When an attribute had no chance to show up in this interview, give it 2 and say in the evidence what question would have shown it; never write "N/A".

Automated checks on the candidate's words are provided; weigh them in communication but don't just repeat them. verdict: the overall recommendation. strengths and improvements: two to four short, specific sentences each. summary: two or three sentences.`

// BehavioralScoreInput is what the G&L scorer sees.
type BehavioralScoreInput struct {
	Questions  []string // bank IDs
	Transcript []Message
	Elapsed    time.Duration
	Duration   time.Duration
	Level      string
}

// CandidateStats analyses everything the candidate said in a transcript.
func CandidateStats(transcript []Message) AnswerStats {
	var said []string
	for _, m := range transcript {
		if m.Role == "user" {
			said = append(said, m.Content)
		}
	}
	s := AnalyzeAnswer(strings.Join(said, "\n"))
	// Length flags make no sense for a whole interview; only the ownership
	// and number checks apply.
	if s.Words > 0 {
		if s.We > s.I {
			s.Flags = append(s.Flags, fmt.Sprintf("You said \"we\" %d times and \"I\" %d times. Interviewers score what you did, not your team.", s.We, s.I))
		}
		if !s.Numbers {
			s.Flags = append(s.Flags, "You never gave a number. Strong answers end with a measurable result.")
		}
	}
	return s
}

// ScoreBehavioral asks model for a scorecard on a finished G&L interview.
func (c *Client) ScoreBehavioral(ctx context.Context, model string, in BehavioralScoreInput) (*BehavioralScorecard, string, error) {
	bh := &Behavioral{Questions: in.Questions, Level: in.Level}
	level := (&Interview{Level: in.Level}).level()
	stats := CandidateStats(in.Transcript)

	var b strings.Builder
	b.WriteString("# Questions planned\n")
	for i, q := range bh.questions() {
		fmt.Fprintf(&b, "%d. %s (signals: %s)\n", i+1, q.Text, q.Signals)
	}
	fmt.Fprintf(&b, "\n# Time\nUsed %d of %d minutes.\n", int(in.Elapsed.Minutes()), int(in.Duration.Minutes()))
	b.WriteString("\n# Transcript\n")
	turns := 0
	for _, m := range in.Transcript {
		if m.Role != "user" && m.Role != "assistant" {
			continue
		}
		who := "Candidate"
		if m.Role == "assistant" {
			who = "Interviewer"
		}
		fmt.Fprintf(&b, "%s: %s\n", who, truncate(strings.TrimSpace(m.Content), 3000))
		turns++
	}
	if turns == 0 {
		b.WriteString("(the candidate said nothing)\n")
	}
	fmt.Fprintf(&b, "\n# Automated checks on the candidate's words\n%d words; \"I/me/my\" %d times, \"we/us/our\" %d times; numbers or quantities mentioned: %v.\n", stats.Words, stats.I, stats.We, stats.Numbers)

	messages := []Message{
		{Role: "system", Content: fmt.Sprintf(behavioralScorerPrompt, level)},
		{Role: "user", Content: b.String()},
	}
	raw, used, err := c.ChatJSON(ctx, model, messages, behavioralSchema(len(bh.questions())))
	if err != nil {
		return nil, used, err
	}
	var card BehavioralScorecard
	if err := json.Unmarshal(raw, &card); err != nil {
		return nil, used, fmt.Errorf("the model's scorecard wasn't valid JSON: %w", err)
	}
	card.normalize()
	card.Stats = stats
	return &card, used, nil
}

func (s *BehavioralScorecard) normalize() {
	if s.Ratings == nil {
		s.Ratings = map[string]Rating{}
	}
	sum := 0
	for _, c := range BehavioralCriteria {
		r := s.Ratings[c]
		r.Score = max(1, min(4, r.Score))
		s.Ratings[c] = r
		sum += r.Score
	}
	for i := range s.Answers {
		s.Answers[i].Score = max(1, min(4, s.Answers[i].Score))
	}
	s.Verdict = normalizeVerdict(s.Verdict, sum, len(BehavioralCriteria))
}

// normalizeVerdict returns v in its canonical spelling, capped at one step
// above what the ratings support, so a model can't call an interview of
// mostly "mixed" ratings a Hire. When v isn't a verdict, the ratings decide:
// sum is the total of n ratings of 1-4, all 1s is the lowest verdict and all
// 4s the highest.
func normalizeVerdict(v string, sum, n int) string {
	derived := min(len(verdicts)-1, max(0, ((sum-n)*len(verdicts))/(3*n+1)))
	for i, known := range verdicts {
		if strings.EqualFold(strings.TrimSpace(v), known) {
			return verdicts[min(i, derived+1)]
		}
	}
	return verdicts[derived]
}

// StoryFeedback is the model's critique of one STAR story.
type StoryFeedback struct {
	Assessment string   `json:"assessment"`
	Gaps       []string `json:"gaps"`
	FollowUps  []string `json:"follow_ups"` // questions an interviewer would ask next
	Themes     []string `json:"themes"`     // which BehavioralThemes it can answer
}

const storyCriticPrompt = `You coach candidates for Google's Googleyness and Leadership interview. Critique one STAR story (situation, task, action, result) the candidate plans to tell.

Be specific and direct. assessment: two sentences on how strong the story is as interview evidence. gaps: up to four concrete weaknesses, each saying what to add or cut (for example: the candidate's own role is unclear, no measurable result, too much situation, no reflection on what they learned). follow_ups: three probing questions a Google interviewer would ask after hearing it, so the candidate can prepare. themes: which of these themes the story can answer, using these exact names: %s.
Don't rewrite the story for them and don't invent facts.`

// CritiqueStory asks model to critique one STAR story.
func (c *Client) CritiqueStory(ctx context.Context, model string, st Story) (*StoryFeedback, string, error) {
	strs := map[string]any{"type": "array", "items": map[string]any{"type": "string"}, "maxItems": 4}
	schema := map[string]any{
		"type": "object",
		"properties": map[string]any{
			"assessment": map[string]any{"type": "string"},
			"gaps":       strs,
			"follow_ups": strs,
			"themes":     map[string]any{"type": "array", "items": map[string]any{"type": "string", "enum": BehavioralThemes}, "maxItems": 3},
		},
		"required": []string{"assessment", "gaps", "follow_ups", "themes"},
	}
	var b strings.Builder
	fmt.Fprintf(&b, "Title: %s\n\nSituation: %s\n\nTask: %s\n\nAction: %s\n\nResult: %s\n",
		truncate(st.Title, 200), truncate(st.Situation, 3000), truncate(st.Task, 3000), truncate(st.Action, 5000), truncate(st.Result, 3000))
	messages := []Message{
		{Role: "system", Content: fmt.Sprintf(storyCriticPrompt, strings.Join(BehavioralThemes, "; "))},
		{Role: "user", Content: b.String()},
	}
	raw, used, err := c.ChatJSON(ctx, model, messages, schema)
	if err != nil {
		return nil, used, err
	}
	var fb StoryFeedback
	if err := json.Unmarshal(raw, &fb); err != nil {
		return nil, used, fmt.Errorf("the model's feedback wasn't valid JSON: %w", err)
	}
	known := map[string]bool{}
	for _, t := range BehavioralThemes {
		known[t] = true
	}
	themes := fb.Themes[:0]
	for _, t := range fb.Themes {
		if known[t] {
			themes = append(themes, t)
		}
	}
	fb.Themes = themes
	return &fb, used, nil
}
