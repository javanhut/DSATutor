# Chapter System

Chapters are the lessons of the curriculum, numbered in learning order. Each
chapter teaches one pattern and, when it has a `Category`, leads straight into
that category's practice ladder. What a chapter must contain, and the research
behind it, is in [pedagogy.md](pedagogy.md). This page covers the mechanics.

## Where chapters live

- `internal/chapter/chapter.go`: the data model
- `internal/chapter/templates.go`: `DefaultChapters()`, the curriculum order
- `internal/chapter/chNN_<slug>.go`: one file per chapter
- `internal/contentcheck/content_test.go`: the checks every chapter must pass

## Chapter page layout

A chapter has three tabs and always opens on the first:

- **Play**: the chapter's levels, a code forge per completion problem and a
  boss round. See [lesson-games.md](lesson-games.md).
- **Practice**: the category's problem ladder.
- **Notes**: the written lesson below, which reads top to bottom.

1. **Overview**: summary, the motivating problem ("why you need this"),
   objectives, and prerequisite chapters.
2. **Understanding the Algorithm**: each concept's *why it works*, mental
   model, key points and common mistakes.
3. **When to Use It**: cues in a problem statement that point to the pattern.
4. **Worked Example**: revealed one subgoal-labelled step at a time, with a
   prompt to predict each step first.
5. **Visualization** and **Steps to Remember**: the animated storyboard and
   its memory tips (hidden when a chapter has no storyboard).
6. **Your Turn: Complete the Code**: the faded example, checked in the browser.
7. **Check Your Understanding**: retrieval questions, answered before the
   answer is shown. These and the completions are the same ones the boss
   round and code forge use, and either place counts towards ✓ in the sidebar.
8. **Practice Ladder**: the category's problems in order, with progress.
9. **Code Examples**: every concept's code in one place.

## Technique lessons

Some practice problems need a technique beyond their chapter's core
pattern. Each of those techniques is taught inside the chapter that owns the
pattern, as a full lesson: a concept (why it works, intuition, mistakes,
code), a worked example with traced steps, a completion exercise and check
questions. The problems that need it name the lesson in their key-insight
hint. Worked examples and exercises never use the practice problem itself,
so the lesson teaches the technique without giving away the answer.

| Chapter | Lesson | Used by |
|---|---|---|
| 2 | Index as a hash: cyclic sort | First Missing Positive |
| 4 | Rolling hash: a window summary for strings | Longest Duplicate Substring |
| 6 | Patience sorting: binary search over tails | Russian Doll Envelopes |
| 9 | Rerooting: an answer for every root in two passes | Sum of Distances in Tree |
| 11 | Sweep line with a heap of active items | The Skyline Problem, Meeting Rooms III |
| 15 | Probability DP: average over the moves | New 21 Game |

## Data model

```go
type Chapter struct {
    Number, Slug, Title string
    Category       string              // practice category it teaches
    Prerequisites  []int               // earlier chapters
    Summary        string
    Motivation     string              // concrete problem solved the slow way
    Objectives     []string
    WhenToUse      []string            // recognition cues
    Concepts       []Concept           // WhyItWorks, Intuition, CoreIdeas, CommonMistakes, Examples
    Animations     []Storyboard        // ID must have an animator in app.js
    WorkedExamples []WorkedExample     // steps: Subgoal, Explanation, Code, State
    Completions    []CompletionProblem // Code with ____ blanks + Blanks answers
    CheckQuestions []CheckQuestion     // multiple choice (Choices + Answer) or free recall
}
```

`Exercises`, `Tutorials` and `Visualizers` are older fields that the page no
longer shows.

## Adding a chapter

1. Create `internal/chapter/chNN_<slug>.go` with a `chapterNN()` function, and
   add it to `DefaultChapters()` in order.
2. If it teaches a practice category, set `Category` and make that category's
   `ChapterRefs[0]` (in `internal/practice/category.go`) point at it.
3. Storyboard IDs must match an animator registered in
   `internal/web/static/app.js` (`animationRegistry['id'] = ...`); see
   [visualizer-system.md](visualizer-system.md) to add one.
4. Write its levels in `internal/web/static/game-chNN.js` and add the script to
   `index.html`; see [lesson-games.md](lesson-games.md).
5. Run `imlazy test`. The content and game checks report anything missing.
