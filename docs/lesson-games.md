# Lesson games

A chapter opens on **Play**: a map of short levels, each teaching one idea by
making the learner carry out the algorithm's own moves. **Practice** is the
problem ladder and **Notes** is the written lesson (the Go chapter data, which
the tutor and narration also use).

- `static/games.js`: the engine: level map, rounds, hints, stars, feedback,
  drawing kit, and the two levels built for every chapter (code forge, boss)
- `static/game-chNN.js`: one chapter's levels. `game-ch03.js` is the reference.
- `static/games.css`: all styling, scoped to `.lesson-game`
- `testdata/games.cjs`: plays every level on many random rounds (`TestLessonGames`)

## What makes a good level

1. **The mechanic is the concept.** The learner performs the step that matters
   (discard an end, relax an edge, pop the stack), on a board that shows the
   state. A multiple-choice question about the concept is not a level; the
   boss round already does that.
2. **A wrong move is tempting and its feedback shows the damage**, using the
   numbers on the board: "Give up the tall one and the 2 still caps the
   water." Never just "wrong, try again". It must be a real misconception,
   usually one of the chapter's `CommonMistakes`.
3. **Purpose first, trick later.** The intro makes the problem, the job and the
   reason clear before the first move. It never gives away the trick, which the
   learner finds by playing; the takeaway names it.
4. **Rounds grow**: the first is tiny, the last needs the insight. Rounds are
   random, so replaying is real practice. Reject openings that are trivial or
   that a wrong strategy also wins.
5. **No walls of text.** One short sentence at a time. The test enforces: goal
   16 words, each intro part 32, prompt 30, feedback 30, takeaway 32, words on the board 75
   (code and drawings are free). Aim for half of that.
6. **Variety.** A chapter's levels use at least three different kinds of play:
   steer an algorithm; build or repair a structure; sort jobs by tool (drag);
   beat a budget (win within k probes); find the input that breaks a rule;
   click the buggy line; predict, then watch it run; race two strategies.
7. **Every concept of the chapter has a level**, including the technique
   lessons in [chapters.md](chapters.md). Usually 4 to 6 levels.
8. **Nothing gives the answer away**: no pre-highlighting of the right move, no
   prompt that states the rule being taught. Hints are for that.

## The intro

Every level needs `intro: {problem, job, why}`, shown above the board before the
first round and reopened with "What is this level?". One or two short sentences
each, for someone who has never seen the topic:

- `problem`: a plain, concrete situation. Define every term it uses, and say what
  the things on the board are.
- `job`: what to click and what counts as winning.
- `why`: what this saves or makes possible.

This came from a learner who met the smallest-gap level cold and couldn't tell
what it was about. "Gap" wasn't defined, nothing said a grid box was a pair of
numbers, and "click only the pairs that could hold the smallest gap" read as
"click the smallest number". An intro that works:

> **The problem**: Which two numbers are closest together? The gap between two
> numbers is how far apart they are: 3 and 9 have a gap of 6.
> **Your job**: Click two numbers to measure their gap. You get only a few
> checks, so spend them where the smallest gap could be.
> **Why it matters**: 1,000 numbers make 499,500 pairs. A program that knows which
> pairs can't win needs only 999 checks.

Prompts and board labels must also make sense to someone who has read only the
intro. If the board needs explaining at length, change the board.

## The level contract

```js
const { int, pick, shuffle, distinct, cells, picks, chips } = LessonGames.kit;

{
  id: "squeeze",            // unique in the chapter; stars are saved under it, so never rename
  intro: { problem, job, why },
  title, goal, takeaway,    // short strings; `code` and **bold** work
  code: "...",              // optional Python (up to 10 lines) shown after winning
  rounds: 3,                // default 3
  setup(rng, round) {},     // -> state: plain JSON only (no Map, Set, undefined, functions)
  prompt(state) {},         // -> what to do now
  view(state) {},           // -> HTML string, a pure function of state
  play(state, move) {},     // mutates state, returns {ok, say}
  best(state) {},           // -> a correct move, exactly as it appears on the board
  hint(state) {},           // optional nudge shown with the highlighted move
  done(state) {},           // -> true when the round is won
}
```

- Clickable things carry a move: `data-move="drop:left"`. The kit adds it from
  each helper's `move` option.
- Drag and drop: `drag: "job:3"` on a box and `drop: "ends"` on a bin give the
  move `job:3>ends`. Tapping one then the other also works.
- `ask("total", "How many?")` is a number input; its move is `total=12`. Accept
  any text without breaking.
- `play` returns `{ok: false, say}` for a wrong move and must leave the state
  playable. Add `reset: true` to end the round as lost and offer a retry.
  Neutral moves (selecting something) return `{ok: true}`.
- **Budgets**: define `lost(state)`. It is only read after a `run`, so for a
  click-by-click budget return `{ok: false, reset: true, say}` from `play` on
  the move that exhausts it.
- **Watch it run**: return `{ok: true, run: true}` and define `tick(state)`,
  called every `tickMs` (350) until it returns `false`. Optional
  `after(state)` gives the closing line.
- Accept every correct move, not only the one `best` picks (ties, either child,
  any valid order).
- Use only the given `rng`, never `Math.random`. Loops that retry a random
  opening must always finish quickly.
- `s.view` must escape text it didn't get from the kit (`esc`).

### Drawing kit

`cells` (array), `bars`, `grid` (2-D table), `graph` (nodes at x,y in 0..100),
`tree` (heap order, `null` gaps), `picks` (buttons), `chips` (counters), `bin`,
`box`, `code` (optionally clickable lines), `ask`, `columns`. See the comments
in `games.js` for options. Items given a `key` glide when they move.
State classes: `is-on` current, `is-good` settled or right, `is-bad`,
`is-mark` candidate, `is-dim` ruled out, `is-new` just changed. For anything the
kit lacks, return your own HTML or SVG with inline styles that use the theme's
CSS variables (`var(--accent)`, `var(--panel)`, `var(--text)`), never fixed colours.

## Forge and boss

```js
LessonGames.add(3, {
  levels: [...],
  forge: [{ completion: 0, brief, decoys: [2+ wrong lines], takeaway }],
  boss:  [{ check: 0, q, picks: [3+], answer: index, why, miss: {pickIndex: "why it fails"}, code }],
});
```

`forge` has one entry per `Completions` item and `boss` one per
`CheckQuestions` item, in any order; winning them without hints is what marks
the chapter's completions and checks done. Rewrite each check question short,
testing the same idea; a free-recall question becomes picks whose wrong answers
are real misconceptions. A decoy must be wrong in **every** blank it could go
in, and must not be merely another way to write the answer. If an odd tile still makes a
working program, add `also: [{blanks: [1], tile, say}]` (blanks count from 1) to
explain it instead of calling it broken. Don't let the right pick be the longest
one every time.

## Checking

```sh
GAME_CHAPTERS=3 go test ./internal/web -run TestLessonGames -v
```

It wins every level on 40 random seeds with `best`, tries every wrong move on
the board, and checks the text limits. It can't tell whether the *lesson* is
right: compare `play` with a brute force, and play the level in the browser.
