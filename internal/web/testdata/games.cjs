// Plays every lesson game to the end, on many random rounds, without a
// browser. Called by TestLessonGames in games_test.go, which pipes in the
// chapters as JSON. GAME_CHAPTERS=3,5 checks only those chapters.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SEEDS = 40;
const chapters = JSON.parse(fs.readFileSync(0, "utf8"));
const only = process.env.GAME_CHAPTERS ? process.env.GAME_CHAPTERS.split(",").map(Number) : null;
const dir = path.join(__dirname, "../static");

const progress = {};
const context = {
  console, localStorage: { getItem: () => null, setItem() {} },
  chapterProgress: (n) => (progress[n] ??= { checks: {}, completions: {} }),
  updateChapterProgress: (n, fn) => fn((progress[n] ??= { checks: {}, completions: {} })),
  rememberMisconception() {}, resolveMisconceptions() {},
};
context.window = context;
vm.createContext(context);
const files = fs.readdirSync(dir).filter((f) => /^game-ch\d\d\.js$/.test(f));
const problems = [];
for (const file of ["games.js", ...files]) {
  const number = Number(file.match(/\d\d/)?.[0]);
  if (number && only && !only.includes(number)) continue;
  try {
    vm.runInContext(fs.readFileSync(path.join(dir, file), "utf8"), context, { filename: file });
  } catch (e) {
    problems.push(`${file}: ${e.stack}`);
  }
}
const Games = vm.runInContext("LessonGames", context);

const clone = (s) => JSON.parse(JSON.stringify(s));
const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const attr = (html, name) => [...html.matchAll(new RegExp(`data-${name}="([^"]*)"`, "g"))].map((m) => unescape(m[1]));
const words = (s) => String(s).replace(/`[^`]*`/g, "x").split(/\s+/).filter((w) => /[a-z]{2}/i.test(w)).length;
// Words of prose on the board: code and drawings don't count.
const viewWords = (html) =>
  words(html.replace(/<div class="g-code"[\s\S]*?<\/div>|<pre[\s\S]*?<\/pre>|<svg[\s\S]*?<\/svg>|<div class="g-tiles">[\s\S]*?<\/div>/g, " ").replace(/<[^>]*>/g, " "));

const LIMIT = { intro: 32, goal: 16, prompt: 30, say: 30, takeaway: 32, view: 75 };

for (const ch of chapters) {
  if (only && !only.includes(ch.number)) continue;
  const where = `chapter ${ch.number}`;
  const seen = new Set();
  const fail = (msg) => { if (!seen.has(msg)) { seen.add(msg); problems.push(`${where}: ${msg}`); } };
  const game = Games.game(ch.number);
  if (!game) { fail("has no games"); continue; }
  if (game.levels.length < 4) fail(`needs at least 4 levels of its own, has ${game.levels.length}`);

  // The forge covers every completion and the boss every check question, so a
  // chapter can be finished by playing alone.
  const covered = (list, key, total, name) => {
    const got = list.map((x) => x[key]).sort((a, b) => a - b).join();
    const want = Array.from({ length: total }, (_, i) => i).join();
    if (got !== want) fail(`${name} covers [${got}], want [${want}]`);
  };
  covered(game.forge, "completion", (ch.completions || []).length, "forge");
  covered(game.boss, "check", (ch.checkQuestions || []).length, "boss");
  for (const f of game.forge) {
    const blanks = ch.completions[f.completion]?.blanks || [];
    if (!f.decoys || f.decoys.length < 2) fail(`forge ${f.completion} needs 2+ decoys`);
    if (f.decoys?.some((d) => blanks.some((b) => b.replace(/\s/g, "") === d.replace(/\s/g, "")))) fail(`forge ${f.completion}: a decoy equals an answer`);
  }
  for (const b of game.boss) {
    if (!(b.picks?.length >= 3) || !(b.answer in b.picks) || !b.why) fail(`boss ${b.check} needs 3+ picks, a valid answer and a why`);
    if (new Set(b.picks).size !== b.picks.length) fail(`boss ${b.check} repeats a pick`);
  }

  const ids = new Set();
  const levels = Games.levelsFor(ch);
  for (const level of levels) {
    const lv = `level "${level.id}"`;
    const cap = (text, kind, n = words(text)) => { if (n > LIMIT[kind]) fail(`${lv}: ${kind} is ${n} words, the limit is ${LIMIT[kind]}: ${String(text).slice(0, 90)}`); };
    if (!level.id || !level.title || !level.goal || !level.takeaway) fail(`${lv} needs id, title, goal and takeaway`);
    if (ids.has(level.id)) fail(`${lv}: duplicate id`);
    ids.add(level.id);
    for (const part of ["problem", "job", "why"]) {
      const text = level.intro?.[part];
      if (words(text || "") < 4) fail(`${lv} needs intro.${part}: one plain sentence shown before play (docs/lesson-games.md, "The intro")`);
      else cap(text, "intro");
    }
    cap(level.goal, "goal");
    cap(level.takeaway, "takeaway");

    let wrong = 0;
    const openings = new Set();
    const settle = (s, result) => {
      if (!result.run) return;
      for (let i = 0; level.tick(s) !== false; i++) if (i > 2000) throw new Error("tick never returns false");
    };
    const render = (s) => {
      const html = level.view(s);
      const text = html.replace(/<[^>]*>/g, " ");
      if (/undefined|NaN|\[object|Infinity/.test(html)) fail(`${lv}: the board shows ${html.match(/undefined|NaN|\[object|Infinity/)[0]}`);
      const prompt = level.prompt(s);
      if (!prompt || /undefined|NaN|\[object/.test(prompt)) fail(`${lv}: bad prompt: ${prompt}`);
      cap(prompt, "prompt");
      cap(text, "view", viewWords(html));
      return html;
    };
    try {
      for (let seed = 1; seed <= SEEDS; seed++) {
        for (let round = 0; round < (level.rounds || 3); round++) {
          const s = level.setup(Games.seeded(seed * 104729 + round * 7919), round);
          if (JSON.stringify(clone(s)) !== JSON.stringify(s)) fail(`${lv}: state must be plain JSON`);
          openings.add(JSON.stringify(s));
          if (level.done(s)) fail(`${lv}: round ${round + 1} starts already solved (seed ${seed})`);
          let moves = 0;
          while (!level.done(s)) {
            if (++moves > 200) throw new Error(`round ${round + 1} is not solved after 200 best moves (seed ${seed})`);
            const html = render(s);
            const [clicks, drags, drops, asks] = ["move", "drag", "drop", "ask"].map((n) => attr(html, n));
            const best = level.best(s);
            const offered = clicks.includes(best) ||
              (best.includes(">") && drags.includes(best.split(">")[0]) && drops.includes(best.slice(best.indexOf(">") + 1))) ||
              (best.includes("=") && asks.includes(best.split("=")[0]));
            if (!offered) throw new Error(`best move "${best}" is not on the board (round ${round + 1}, seed ${seed})`);

            // Every other move on the board must be handled too.
            if (seed <= 8) {
              const others = [...clicks, ...drags.flatMap((d) => drops.map((t) => `${d}>${t}`)), ...asks.flatMap((a) => [`${a}=-7`, `${a}=abc`])];
              for (const m of others) {
                const copy = clone(s);
                const r = level.play(copy, m) || { ok: true };
                if (r.say) { cap(r.say, "say"); if (/undefined|NaN|\[object/.test(r.say)) fail(`${lv}: feedback shows a broken value: ${r.say}`); }
                if (r.ok === false) { wrong++; if (!r.say) fail(`${lv}: wrong move "${m}" gets no explanation`); }
                settle(copy, r);
                if (level.lost?.(copy)) wrong++;
                render(copy);
              }
            }
            const r = level.play(s, best) || { ok: true };
            if (r.ok === false) throw new Error(`best move "${best}" was refused: ${r.say} (round ${round + 1}, seed ${seed})`);
            if (r.say) cap(r.say, "say");
            settle(s, r);
            if (level.lost?.(s)) throw new Error(`best move "${best}" loses the round (round ${round + 1}, seed ${seed})`);
          }
          render(s);
          level.record?.(s, true);
        }
      }
    } catch (e) {
      fail(`${lv}: ${e.message}${e instanceof TypeError || e instanceof ReferenceError ? `\n${e.stack.split("\n").slice(1, 4).join("\n")}` : ""}`);
    }
    if (!wrong) fail(`${lv}: no move is ever wrong, so there is nothing to work out`);
    if (!level.kind && openings.size < 6) fail(`${lv}: only ${openings.size} different openings, so replaying it is rote`);
  }
  const p = progress[ch.number];
  if (!seen.size) {
    if ((ch.checkQuestions || []).some((_, i) => !p.checks[i]) || (ch.completions || []).some((_, i) => !p.completions[i])) fail("winning every level must complete the chapter's checks and completions");
    console.log(`${where}: ${levels.length} levels ok`);
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
