// Lesson games: every chapter opens on a set of short, playable levels, one
// per idea, instead of pages of prose. This file is the engine; each chapter's
// levels live in game-chNN.js and register with LessonGames.add. The contract
// a level must keep is in docs/lesson-games.md, and testdata/games.cjs plays
// every level to the end to check it.
//
// Loaded before the game-chNN.js files. Uses learn.js for progress.

const LessonGames = (() => {
  "use strict";

  const chapters = {};

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  // Short text with `code` and **bold**; everything else is escaped.
  const rich = (v) =>
    esc(v).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

  // -------------------------------------------------------------------------
  // Randomness. Levels only use the rng they are given, so a round can be
  // replayed exactly.
  // -------------------------------------------------------------------------

  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1)); // inclusive
  const pick = (rng, list) => list[int(rng, 0, list.length - 1)];
  function shuffle(rng, list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(rng, 0, i);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  // n different integers from lo..hi, in random order.
  function distinct(rng, n, lo, hi) {
    return shuffle(rng, Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, n);
  }

  // -------------------------------------------------------------------------
  // Drawing. Everything returns an HTML string. `move` options are functions
  // from index to a move string (or a falsy value for "not clickable").
  // Shared state classes: is-on (current), is-good, is-bad, is-mark
  // (candidate), is-dim (ruled out), is-new (just changed).
  // -------------------------------------------------------------------------

  const at = (opt, ...args) => (typeof opt === "function" ? opt(...args) : opt) || "";
  const moveAttr = (move) => (move ? ` data-move="${esc(move)}"` : "");

  // One clickable (or plain) box. drag/drop make it a drag source or target.
  function box(label, { move, cls = "", key, drag, drop, title, style } = {}) {
    const live = move || drag;
    const attrs =
      moveAttr(move) +
      (drag ? ` data-drag="${esc(drag)}" draggable="true"` : "") +
      (drop ? ` data-drop="${esc(drop)}"` : "") +
      (key != null ? ` data-key="${esc(key)}"` : "") +
      (title ? ` aria-label="${esc(title)}"` : "") +
      (style ? ` style="${esc(style)}"` : "");
    return live
      ? `<button type="button" class="g-box ${esc(cls)}"${attrs}>${rich(label)}</button>`
      : `<span class="g-box ${esc(cls)}"${attrs}>${rich(label)}</span>`;
  }

  // An array as a row of cells. opts: move(i), cls(i), tag(i) (pointer names
  // under the cell), key(i), drag(i), drop(i), index (show indices), label.
  function cells(values, opts = {}) {
    return `<div class="g-row"${opts.label ? ` role="group" aria-label="${esc(opts.label)}"` : ""}>${opts.label ? `<span class="g-row-label">${rich(opts.label)}</span>` : ""}${values
      .map(
        (v, i) => `<span class="g-cell">
        ${opts.index ? `<small>${i}</small>` : ""}
        ${box(v === null || v === "" ? "\u00a0" : v, {
          move: at(opts.move, i), cls: at(opts.cls, i), key: opts.key ? at(opts.key, i) : null,
          drag: at(opts.drag, i), drop: at(opts.drop, i), title: at(opts.title, i),
        })}
        ${opts.tag ? `<b class="g-tag">${esc(at(opts.tag, i)) || "\u00a0"}</b>` : ""}
      </span>`,
      )
      .join("")}</div>`;
  }

  // Values as bars. Same options as cells, plus max.
  function bars(values, opts = {}) {
    const max = opts.max || Math.max(1, ...values);
    return `<div class="g-bars">${values
      .map((v, i) => {
        const move = at(opts.move, i);
        const tag = move ? "button" : "span";
        return `<span class="g-bar-col"><${tag}${move ? ' type="button"' : ""} class="g-bar ${esc(at(opts.cls, i))}" style="height:${Math.round((v / max) * 100)}%"${moveAttr(move)}${opts.key ? ` data-key="${esc(at(opts.key, i))}"` : ""} aria-label="${esc(at(opts.title, i) || `bar ${v}`)}"><i>${esc(v)}</i></${tag}>${opts.tag ? `<b class="g-tag">${esc(at(opts.tag, i)) || "\u00a0"}</b>` : ""}</span>`;
      })
      .join("")}</div>`;
  }

  // A 2-D table. opts: move(r,c), cls(r,c), rowHead[], colHead[], corner.
  function grid(rows, opts = {}) {
    const head = opts.colHead
      ? `<tr>${opts.rowHead ? `<th>${esc(opts.corner)}</th>` : ""}${opts.colHead.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>`
      : "";
    return `<div class="g-scroll"><table class="g-grid">${head}${rows
      .map(
        (row, r) => `<tr>${opts.rowHead ? `<th>${esc(opts.rowHead[r])}</th>` : ""}${row
          .map((v, c) => `<td>${box(v === null || v === "" ? "\u00a0" : v, { move: at(opts.move, r, c), cls: at(opts.cls, r, c), title: at(opts.title, r, c) || (at(opts.move, r, c) ? `row ${r}, column ${c}: ${v ?? "empty"}` : "") })}</td>`)
          .join("")}</tr>`,
      )
      .join("")}</table></div>`;
  }

  // Nodes at x,y (0..100 on both axes, y down) joined by edges.
  // node: {id, x, y, label, note, cls, move}; edge: {a, b, label, cls, move, directed}
  function graph({ nodes, edges = [], height = 260 }) {
    const W = 560;
    const pad = 30;
    const px = (n) => pad + (n.x / 100) * (W - 2 * pad);
    const py = (n) => pad + (n.y / 100) * (height - 2 * pad);
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const live = (o, name) => (o.move ? `${moveAttr(o.move)} tabindex="0" role="button" aria-label="${esc(name)}"` : "");
    const lines = edges
      .map((e) => {
        const a = byId[e.a];
        const b = byId[e.b];
        const [x1, y1, x2, y2] = [px(a), py(a), px(b), py(b)];
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
        const [sx, sy, ex, ey] = [x1 + ux * 20, y1 + uy * 20, x2 - ux * 20, y2 - uy * 20];
        const arrow = e.directed
          ? `<path class="g-arrow" d="M${ex} ${ey} L${ex - ux * 10 - uy * 5} ${ey - uy * 10 + ux * 5} L${ex - ux * 10 + uy * 5} ${ey - uy * 10 - ux * 5}Z"/>`
          : "";
        const [mx, my] = [(sx + ex) / 2, (sy + ey) / 2];
        const text = e.label != null && e.label !== ""
          ? `<circle class="g-weight-bg" cx="${mx}" cy="${my}" r="12"/><text class="g-weight" x="${mx}" y="${my}">${esc(e.label)}</text>`
          : "";
        return `<g class="g-edge ${esc(e.cls || "")}"${live(e, `edge ${a.label} to ${b.label}${text ? `, ${e.label}` : ""}`)}>${e.move ? `<line class="g-hit" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}"/>` : ""}<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}"/>${arrow}${text}</g>`;
      })
      .join("");
    const dots = nodes
      .map(
        (n) => `<g class="g-node ${esc(n.cls || "")}"${live(n, `node ${n.label}${n.note != null && n.note !== "" ? `, ${n.note}` : ""}`)}><circle cx="${px(n)}" cy="${py(n)}" r="20"/><text x="${px(n)}" y="${py(n)}">${esc(n.label)}</text>${n.note != null && n.note !== "" ? `<text class="g-note" x="${px(n)}" y="${py(n) - 28}">${esc(n.note)}</text>` : ""}</g>`,
      )
      .join("");
    return `<div class="g-scroll"><svg class="g-graph" viewBox="0 0 ${W} ${height}">${lines}${dots}</svg></div>`;
  }

  // A binary tree given in heap order (null for gaps). opts: cls(i), move(i),
  // note(i), label(i), edgeCls(childIndex).
  function tree(values, opts = {}) {
    const depth = Math.floor(Math.log2(Math.max(1, values.length))) + 1;
    const nodes = [];
    const edges = [];
    values.forEach((v, i) => {
      if (v === null || v === undefined) return;
      const level = Math.floor(Math.log2(i + 1));
      const first = 2 ** level - 1;
      nodes.push({
        id: i, label: opts.label ? at(opts.label, i) : v, cls: at(opts.cls, i), move: at(opts.move, i),
        note: opts.note ? opts.note(i) : "",
        x: ((i - first + 0.5) / 2 ** level) * 100, y: depth === 1 ? 50 : (level / (depth - 1)) * 100,
      });
      if (i) edges.push({ a: (i - 1) >> 1, b: i, cls: at(opts.edgeCls, i) });
    });
    return graph({ nodes, edges, height: opts.height || 60 + depth * 62 });
  }

  // Buttons for a choice. items: strings (the move is "pick:<index>") or
  // {label, move, cls, code}.
  function picks(items, { wide = false } = {}) {
    return `<div class="g-picks${wide ? " wide" : ""}">${items
      .map((it, i) => {
        const o = typeof it === "string" ? { label: it } : it;
        return `<button type="button" class="g-pick ${esc(o.cls || "")}"${moveAttr(o.move || `pick:${i}`)}>${o.code ? `<code>${esc(o.label)}</code>` : rich(o.label)}</button>`;
      })
      .join("")}</div>`;
  }

  // Small counters: chips({Checks: 3, Budget: 5})
  const chips = (map) =>
    `<div class="g-chips">${Object.entries(map).map(([k, v]) => `<span><small>${esc(k)}</small><b>${esc(v)}</b></span>`).join("")}</div>`;

  // Code with line numbers. hi: 1-based lines to highlight; move(line) makes
  // lines clickable (bug hunts, "which line runs next").
  function code(src, { hi = [], move, cls } = {}) {
    return `<div class="g-code" role="group" aria-label="Code">${src
      .split("\n")
      .map((line, i) => {
        const n = i + 1;
        const m = at(move, n);
        const tag = m ? "button" : "span";
        return `<${tag}${m ? ' type="button"' : ""} class="g-line${hi.includes(n) ? " is-on" : ""} ${esc(at(cls, n))}"${moveAttr(m)}><i>${n}</i><code>${esc(line) || " "}</code></${tag}>`;
      })
      .join("")}</div>`;
  }

  // A labelled container; pass drop to let things be dropped (or tapped) in.
  const bin = (label, inner, { drop, cls = "" } = {}) =>
    drop
      ? `<div class="g-bin ${esc(cls)}" data-drop="${esc(drop)}" tabindex="0" role="button" aria-label="${esc(label)}"><h5>${rich(label)}</h5><div>${inner}</div></div>`
      : `<div class="g-bin ${esc(cls)}"><h5>${rich(label)}</h5><div>${inner}</div></div>`;

  // A number to type in. The move is "<name>=<value>".
  const ask = (name, label) =>
    `<form class="g-ask" data-ask="${esc(name)}"><label>${rich(label)} <input inputmode="numeric" autocomplete="off" size="6"></label><button type="submit" class="primary">Go</button></form>`;

  const columns = (...parts) => `<div class="g-columns">${parts.map((p) => `<div>${p}</div>`).join("")}</div>`;

  // -------------------------------------------------------------------------
  // The two levels every chapter ends with, built from its data
  // -------------------------------------------------------------------------

  const flat = (s) => String(s).replace(/\s+/g, "").replace(/["']/g, "'");

  // Fill the blanks of a completion problem with tiles.
  function forgeLevel(item, ch, n) {
    const source = ch.completions[item.completion];
    return {
      id: `forge-${item.completion}`,
      kind: "forge",
      title: `Code forge: ${source.title}`,
      goal: "Rebuild the missing lines of code.",
      intro: {
        problem: item.brief,
        job: "Click a tile to fill the highlighted blank. Some tiles look right but break the code.",
        why: "You have made these moves by hand. This turns them into code you can write yourself.",
      },
      takeaway: item.takeaway || "That is the whole algorithm. You can write this from scratch now.",
      rounds: 1,
      setup(rng) {
        const tiles = [...new Set([...source.blanks, ...item.decoys])];
        return { tiles: shuffle(rng, tiles), filled: source.blanks.map(() => null), slot: 0 };
      },
      prompt: () => item.brief,
      view(s) {
        let i = 0;
        const html = esc(source.code).replace(/____/g, () => {
          const k = i++;
          const has = s.filled[k] !== null;
          return `<button type="button" class="g-slot${has ? " is-good" : ""}${k === s.slot && !has ? " is-on" : ""}"${has ? " disabled" : moveAttr(`slot:${k}`)} aria-label="blank ${k + 1}">${has ? esc(s.filled[k]) : `&nbsp;${k + 1}&nbsp;`}</button>`;
        });
        return `<pre class="g-forge">${html}</pre><div class="g-tiles">${s.tiles
          .map((t, k) => `<button type="button" class="g-tile" data-move="tile:${k}">${esc(t)}</button>`)
          .join("")}</div>`;
      },
      play(s, move) {
        const [kind, k] = move.split(":");
        if (kind === "slot") {
          s.slot = Number(k);
          return { ok: true };
        }
        // Never call a tile broken when the program would in fact run.
        const also = (item.also || []).find((a) => a.blanks.includes(s.slot + 1) && a.tile === s.tiles[k]);
        if (also) return { ok: true, say: also.say };
        if (flat(s.tiles[k]) !== flat(source.blanks[s.slot]))
          return { ok: false, say: `\`${s.tiles[k]}\` breaks blank ${s.slot + 1}. Trace one small input through it.` };
        s.filled[s.slot] = source.blanks[s.slot];
        s.slot = Math.max(0, s.filled.indexOf(null));
        return { ok: true, say: "That fits." };
      },
      best: (s) => `tile:${s.tiles.findIndex((t) => flat(t) === flat(source.blanks[s.slot]))}`,
      done: (s) => s.filled.every((f) => f !== null),
      record(s, clean) {
        updateChapterProgress(ch.number, (p) => {
          p.completionAttempts = p.completionAttempts || {};
          p.completionAttempts[n] = (p.completionAttempts[n] || 0) + 1;
          if (!clean) return;
          p.completions[n] = true;
          resolveMisconceptions(p, source.title);
        });
      },
    };
  }

  // One quick question per check question of the chapter.
  function bossLevel(items, ch) {
    return {
      id: "boss",
      kind: "boss",
      title: "Boss round",
      goal: "Answer from memory. No peeking at the notes.",
      intro: {
        problem: "Quick questions on everything this chapter's levels showed you.",
        job: "Pick the best answer. A wrong pick tells you why, then you try again.",
        why: "Pulling an idea out of your own memory is what makes it stay there.",
      },
      takeaway: "Recalling it is what makes it stick. Come back tomorrow and beat it again.",
      rounds: items.length,
      setup(rng, round) {
        const item = items[round];
        return { item: round, order: shuffle(rng, item.picks.map((_, i) => i)), wrong: [], right: false };
      },
      prompt: (s) => items[s.item].q,
      view(s) {
        const item = items[s.item];
        return (
          (item.code ? code(item.code) : "") +
          picks(
            s.order.map((i) => ({
              label: item.picks[i],
              move: `pick:${i}`,
              cls: s.wrong.includes(i) ? "is-bad" : s.right && i === item.answer ? "is-good" : "",
            })),
            { wide: true },
          )
        );
      },
      play(s, move) {
        const i = Number(move.split(":")[1]);
        const item = items[s.item];
        if (i === item.answer) {
          s.right = true;
          return { ok: true, say: item.why };
        }
        if (!s.wrong.includes(i)) s.wrong.push(i);
        return { ok: false, say: item.miss?.[i] || "Not that one. What would it do on a tiny example?" };
      },
      best: (s) => `pick:${items[s.item].answer}`,
      done: (s) => s.right,
      record(s, clean) {
        const item = items[s.item];
        updateChapterProgress(ch.number, (p) => {
          p.checkAttempts = p.checkAttempts || {};
          p.checkAttempts[item.check] = (p.checkAttempts[item.check] || 0) + s.wrong.length + 1;
          if (s.wrong.length) rememberMisconception(p, `${item.q} Chose: ${item.picks[s.wrong[0]]}`);
          else if (clean) resolveMisconceptions(p, item.q);
          if (clean) p.checks[item.check] = true;
        });
      },
    };
  }

  function levelsFor(ch) {
    const game = chapters[ch.number];
    if (!game) return [];
    return [
      ...game.levels,
      ...game.forge.map((item) => forgeLevel(item, ch, item.completion)),
      bossLevel(game.boss, ch),
    ];
  }

  // -------------------------------------------------------------------------
  // Playing
  // -------------------------------------------------------------------------

  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const starText = (n) => "★".repeat(n) + "☆".repeat(3 - n);
  const starsFor = (misses, hints) => (hints || misses > 3 ? 1 : misses ? 2 : 3);

  let run = null; // the level on screen
  let timer = null;

  function stop() {
    clearTimeout(timer);
    timer = null;
    run = null;
  }

  const savedStars = (ch) => chapterProgress(ch.number).games || {};

  // The chapter's level map.
  function showMap(host, ch) {
    stop();
    const levels = levelsFor(ch);
    host.classList.toggle("hidden", !levels.length);
    if (!levels.length) return;
    const stars = savedStars(ch);
    const won = levels.filter((l) => stars[l.id]).length;
    const next = levels.find((l) => !stars[l.id]);
    host.innerHTML = `<div class="g-map">
      <div class="g-map-head">
        <p>${won === levels.length ? "Every level cleared. Replay one, or take it to Practice." : won ? `${won} of ${levels.length} levels cleared.` : "Learn it by playing. Each level takes about a minute."}</p>
        <button type="button" class="primary" data-level="${esc((next || levels[0]).id)}">${won === levels.length ? "Play again" : won ? "Continue" : "Start"}</button>
      </div>
      <ol class="g-levels">${levels
        .map(
          (l, i) => `<li><button type="button" class="g-level${stars[l.id] ? " won" : ""}${l === next ? " next" : ""}${l.kind ? ` ${l.kind}` : ""}" data-level="${esc(l.id)}">
          <span class="g-level-num">${i + 1}</span>
          <strong>${esc(l.title)}</strong>
          <span class="g-level-goal">${rich(l.goal)}</span>
          <span class="g-stars" aria-label="${stars[l.id] || 0} of 3 stars">${starText(stars[l.id] || 0)}</span>
        </button></li>`,
        )
        .join("")}</ol>
    </div>`;
    host.onclick = (e) => {
      const btn = e.target.closest("[data-level]");
      if (btn) startLevel(host, ch, levels.findIndex((l) => l.id === btn.dataset.level));
    };
    host.onsubmit = host.onkeydown = host.ondragstart = host.ondragover = host.ondrop = null;
  }

  function startLevel(host, ch, index) {
    stop();
    const levels = levelsFor(ch);
    run = { host, ch, levels, index, level: levels[index], round: 0, misses: 0, hints: 0, seed: Math.floor(Math.random() * 2 ** 31) };
    host.innerHTML = `<div class="g-play">
      <header class="g-top">
        <button type="button" class="ghost" data-act="map">← Levels</button>
        <h2 tabindex="-1">${esc(run.level.title)}</h2>
        <span class="g-dots"></span>
      </header>
      <div class="g-intro"></div>
      <p class="g-prompt"></p>
      <div class="g-stage"></div>
      <div class="g-say" role="status" aria-live="polite"></div>
      <footer class="g-foot">
        <button type="button" class="ghost" data-act="hint">Hint</button>
        <button type="button" class="ghost" data-act="again">Restart round</button>
        <button type="button" class="ghost" data-act="intro">What is this level?</button>
        ${canAsk() ? '<button type="button" class="ghost" data-act="ask">Ask the tutor</button>' : ""}
      </footer>
    </div>`;
    host.onclick = onClick;
    host.onkeydown = onKey;
    host.onsubmit = (e) => {
      e.preventDefault();
      const input = e.target.querySelector("input");
      if (e.target.dataset.ask && input.value.trim()) move(`${e.target.dataset.ask}=${input.value.trim()}`);
    };
    host.ondragstart = (e) => {
      const src = e.target.closest?.("[data-drag]");
      if (!src || !run) return;
      run.held = src.dataset.drag;
      e.dataTransfer.setData("text/plain", src.dataset.drag);
    };
    host.ondragover = (e) => {
      if (run?.held && e.target.closest("[data-drop]")) e.preventDefault();
    };
    host.ondrop = (e) => {
      const target = e.target.closest("[data-drop]");
      if (!target || !run?.held) return;
      e.preventDefault();
      move(`${run.held}>${target.dataset.drop}`);
    };
    newRound();
    // A level already won opens straight on the board; the button still explains it.
    showIntro(!savedStars(ch)[run.level.id]);
    host.querySelector("h2").focus({ preventScroll: true });
    host.scrollIntoView?.({ block: "start" });
  }

  // The problem, the job and the reason, above the board they describe. The
  // board stays visible but can't be played until the intro is closed.
  function showIntro(open) {
    const { host, level } = run;
    const { problem, job, why } = level.intro || {};
    open = open && !!problem;
    host.querySelector(".g-play").classList.toggle("explaining", open);
    host.querySelector(".g-stage").inert = open;
    host.querySelector(".g-intro").innerHTML = open
      ? `<dl><dt>The problem</dt><dd>${rich(problem)}</dd><dt>Your job</dt><dd>${rich(job)}</dd><dt>Why it matters</dt><dd>${rich(why)}</dd></dl>
         <button type="button" class="primary" data-act="play">Got it, play</button>`
      : "";
  }

  // The tutor is optional, and its sidebar button is hidden without one.
  const tutorButton = () => document.getElementById("tutor-toggle");
  const canAsk = () => tutorButton() && !tutorButton().classList.contains("hidden");

  function newRound() {
    const r = run;
    clearTimeout(timer);
    r.state = r.level.setup(seeded(r.seed + r.round * 7919), r.round);
    r.held = null;
    r.streak = 0;
    r.roundHints = 0;
    r.busy = false;
    r.over = false;
    say("", "");
    paint();
  }

  function paint() {
    const { host, level, state, round } = run;
    const stage = host.querySelector(".g-stage");
    const rounds = level.rounds || 3;
    host.querySelector(".g-dots").innerHTML = Array.from({ length: rounds }, (_, i) => `<i class="${i < round ? "won" : i === round ? "now" : ""}"></i>`).join("");
    host.querySelector(".g-dots").setAttribute("aria-label", `Round ${round + 1} of ${rounds}`);
    host.querySelector(".g-prompt").innerHTML = rich(level.prompt(state));

    // Things with a data-key glide from where they were to where they are.
    const before = {};
    stage.querySelectorAll("[data-key]").forEach((n) => { before[n.dataset.key] = n.getBoundingClientRect(); });
    const focused = document.activeElement;
    const refocus = stage.contains(focused) ? focused.dataset.move || focused.dataset.drag || focused.dataset.drop || "?" : "";
    stage.innerHTML = level.view(state);
    if (!reducedMotion()) {
      stage.querySelectorAll("[data-key]").forEach((n) => {
        const was = before[n.dataset.key];
        if (!was || !n.animate) return;
        const now = n.getBoundingClientRect();
        const [dx, dy] = [was.left - now.left, was.top - now.top];
        if (Math.abs(dx) + Math.abs(dy) > 2) n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 260, easing: "ease-out" });
      });
    }
    if (refocus) {
      const all = [...stage.querySelectorAll("[data-move], [data-drag], [data-drop], input")];
      (all.find((n) => [n.dataset.move, n.dataset.drag, n.dataset.drop].includes(refocus)) || all[0])?.focus({ preventScroll: true });
    }
  }

  function say(text, tone) {
    const node = run.host.querySelector(".g-say");
    node.className = `g-say ${tone}`;
    node.innerHTML = text ? rich(text) : "";
    if (text) node.scrollIntoView?.({ block: "nearest" });
  }

  function onClick(e) {
    if (!run) return;
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "map") return showMap(run.host, run.ch);
    if (act === "again") return newRound();
    if (act === "next") return advance();
    if (act === "replay") return startLevel(run.host, run.ch, run.index);
    if (act === "level") return startLevel(run.host, run.ch, run.index + 1);
    if (act === "practice") return showLessonTab("practice");
    if (act === "hint") return hint();
    if (act === "ask") return tutorButton().click();
    if (act === "intro") {
      showIntro(true);
      return run.host.scrollIntoView?.({ block: "start" });
    }
    if (act === "play") {
      showIntro(false);
      return run.host.querySelector(".g-stage :is([data-move], [data-drag], input)")?.focus({ preventScroll: true });
    }
    const src = e.target.closest("[data-drag]");
    if (src) {
      // Tap to pick up, tap a target to put down: drag without a mouse.
      const same = run.held === src.dataset.drag;
      run.host.querySelectorAll(".is-held").forEach((n) => n.classList.remove("is-held"));
      run.held = same ? null : src.dataset.drag;
      if (!same) src.classList.add("is-held");
      return;
    }
    const target = e.target.closest("[data-drop]");
    if (target && run.held) return move(`${run.held}>${target.dataset.drop}`);
    const btn = e.target.closest("[data-move]");
    if (btn) move(btn.dataset.move);
  }

  // Buttons handle Enter and Space themselves; SVG nodes and bins need help.
  function onKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const node = e.target.closest?.('[role="button"]');
    if (!node) return;
    e.preventDefault();
    if (node.dataset.move) move(node.dataset.move);
    else if (node.dataset.drop && run?.held) move(`${run.held}>${node.dataset.drop}`);
  }

  function hint() {
    if (run.busy || run.over) return;
    run.hints++;
    run.roundHints++;
    const { level, state, host } = run;
    const best = level.best(state);
    say(level.hint?.(state) || "Try the glowing one, then ask why it works.", "hint");
    const wanted = best.includes(">") ? best.split(">") : [best.split("=")[0], best];
    let shown = false;
    host.querySelectorAll(".g-stage [data-move], .g-stage [data-drag], .g-stage [data-drop], .g-stage [data-ask]").forEach((n) => {
      const mine = [n.dataset.move, n.dataset.drag, n.dataset.drop, n.dataset.ask].some((v) => v && wanted.includes(v));
      n.classList.toggle("is-hint", mine);
      shown = shown || mine;
    });
    if (best.includes("=")) say(`${level.hint?.(state) || "Work it out by hand."} It is ${best.split("=")[1]}.`, "hint");
  }

  function move(name) {
    const r = run;
    if (!r || r.busy || r.over) return;
    r.held = null;
    const result = r.level.play(r.state, name) || { ok: true };
    if (result.ok === false) {
      r.misses++;
      r.streak++;
      paint();
      say(result.say, "bad");
      const stage = r.host.querySelector(".g-stage");
      stage.classList.remove("shake");
      void stage.offsetWidth;
      stage.classList.add("shake");
      if (result.reset) endRound("lost", result.say);
      else if (r.streak >= 3) r.host.querySelector('[data-act="hint"]').classList.add("is-hint");
      return;
    }
    r.streak = 0;
    r.host.querySelector('[data-act="hint"]')?.classList.remove("is-hint");
    paint();
    say(result.say || "", result.say ? "good" : "");
    if (result.run) return animate(result.say);
    if (r.level.done(r.state)) endRound("won", result.say);
  }

  // Play out what the learner set in motion, one tick at a time.
  function animate(text) {
    const r = run;
    r.busy = true;
    const step = () => {
      if (run !== r) return;
      const more = r.level.tick(r.state);
      paint();
      if (more !== false) {
        timer = setTimeout(step, r.level.tickMs || 350);
        return;
      }
      r.busy = false;
      const after = r.level.after?.(r.state) || text;
      if (r.level.lost?.(r.state)) {
        r.misses++;
        endRound("lost", after);
      } else {
        say(after || "", after ? "good" : "");
        if (r.level.done(r.state)) endRound("won", after);
      }
    };
    timer = setTimeout(step, r.level.tickMs || 350);
  }

  function endRound(how, text) {
    const r = run;
    r.over = true;
    const foot = r.host.querySelector(".g-foot");
    const node = r.host.querySelector(".g-say");
    const show = () => {
      const btn = node.querySelector("button");
      btn.focus({ preventScroll: true });
      node.scrollIntoView?.({ block: "nearest" });
    };
    if (how === "lost") {
      node.className = "g-say bad";
      node.innerHTML = `${rich(text || "Out of moves.")} <button type="button" class="primary" data-act="again">Try again</button>`;
      show();
      return;
    }
    r.level.record?.(r.state, !r.roundHints);
    const last = r.round + 1 >= (r.level.rounds || 3);
    node.className = "g-say good";
    node.innerHTML = `${rich(text || "Solved.")} <button type="button" class="primary" data-act="next">${last ? "Finish" : "Next round"}</button>`;
    foot.classList.toggle("hidden", last);
    show();
  }

  function advance() {
    const r = run;
    if (!r.over) return;
    if (r.round + 1 < (r.level.rounds || 3)) {
      r.round++;
      newRound();
      return;
    }
    const stars = starsFor(r.misses, r.hints);
    updateChapterProgress(r.ch.number, (p) => {
      p.games = p.games || {};
      p.games[r.level.id] = Math.max(p.games[r.level.id] || 0, stars);
    });
    const next = r.levels[r.index + 1];
    const code_ = r.level.code;
    r.host.innerHTML = `<div class="g-win">
      <p class="g-stars big" aria-label="${stars} of 3 stars">${starText(stars)}</p>
      <h2 tabindex="-1">${esc(r.level.title)} cleared</h2>
      <p class="g-takeaway">${rich(r.level.takeaway)}</p>
      ${code_ ? `<p class="g-code-label">What you just did, in Python</p>${code(code_)}` : ""}
      <div class="g-win-actions">
        ${next ? `<button type="button" class="primary" data-act="level">Next: ${esc(next.title)}</button>` : r.ch.category ? '<button type="button" class="primary" data-act="practice">Take it to Practice</button>' : ""}
        <button type="button" data-act="replay">Replay</button>
        <button type="button" class="ghost" data-act="map">Levels</button>
      </div>
    </div>`;
    r.host.querySelector("h2").focus({ preventScroll: true });
  }

  return {
    add(number, game) { chapters[number] = { levels: [], forge: [], boss: [], ...game }; },
    has: (number) => !!chapters[number],
    game: (number) => chapters[number],
    levelsFor, showMap, stop, starText, savedStars,
    // For chapter files: const { cells, picks, int, ... } = LessonGames.kit;
    kit: { esc, rich, int, pick, shuffle, distinct, box, cells, bars, grid, graph, tree, picks, chips, code, bin, ask, columns },
    seeded,
  };
})();
