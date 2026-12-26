// Chapter 16, Dynamic Programming on Grids and Strings. Levels: grid paths
// with walls, two-string tables (LCS and edit distance), knapsack loop
// direction, loop order for counting, state machines and interval DP.
(() => {
  "use strict";
  const { int, pick, shuffle, cells, grid, picks, chips, ask, box, esc } = LessonGames.kit;

  const whole = (text) => (/^-?\d+$/.test(String(text).trim()) ? Number(text) : NaN);
  const same = (p, q) => p[0] === q[0] && p[1] === q[1];
  // A numbered row that never wraps, so ten cells still fit a phone.
  const strip = (values, { label, cls, tag }) =>
    `<div style="display:flex;align-items:flex-end;justify-content:center;gap:3px;width:min(560px,100%)">${label ? `<span class="g-row-label" style="min-width:0;padding-right:4px">${esc(label)}</span>` : ""}${values
      .map((v, i) => `<span style="flex:1 1 0;min-width:0;max-width:48px;display:flex;flex-direction:column;align-items:center;gap:2px"><small style="font:400 11px var(--mono);color:var(--muted)">${i}</small>${box(String(v), { cls: cls ? cls(i) : "", style: "min-width:0;width:100%;padding:6px 0;font-size:14px" })}<b class="g-tag">${tag ? esc(tag(i)) || "\u00a0" : ""}</b></span>`)
      .join("")}</div>`;

  // ---- 1. Grid paths with walls ---------------------------------------------
  function pathGrid(R, C, blocks) {
    const v = Array.from({ length: R }, () => Array(C).fill(0));
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) {
        if (blocks.some((b) => same(b, [r, c]))) continue;
        v[r][c] = r + c === 0 ? 1 : (r ? v[r - 1][c] : 0) + (c ? v[r][c - 1] : 0);
      }
    return v;
  }
  // The cells that carry routes into (r, c): above and left, not walls.
  const feeders = (s, r, c) =>
    [[r - 1, c], [r, c - 1]].filter(([a, b]) => a >= 0 && b >= 0 && !s.blocks.some((w) => same(w, [a, b])));
  const pathCell = (s) => s.todo[s.k] || [-1, -1];

  const paths = {
    id: "paths",
    intro: {
      problem: "A robot crosses a grid moving only right or down. Walls (×) block it. Each box shows how many routes lead to it from the top-left.",
      job: "For the ? box, click every neighbour that routes can arrive from. Then type the total number of routes.",
      why: "Counting cell by cell takes one pass over the grid. Listing every route could take billions of steps.",
    },
    title: "Grid paths",
    goal: "Fill each cell from the cells that lead into it.",
    takeaway: "A cell's routes arrive from above or from the left. Add those, and a wall adds nothing because no route crosses it.",
    code: `for r in range(R):
    for c in range(C):
        if wall[r][c]: continue            # stays 0
        up = paths[r - 1][c] if r else 0   # r - 1 would wrap to the last row
        left = paths[r][c - 1] if c else 0
        paths[r][c] = 1 if r == c == 0 else up + left`,
    rounds: 3,
    setup(rng, round) {
      const [R, C] = [[3, 3], [3, 4], [4, 4]][round];
      for (let tries = 0; tries < 300; tries++) {
        const blocks = [];
        while (blocks.length < [1, 1, 2][round]) {
          const b = [int(rng, 0, R - 1), int(rng, 0, C - 1)];
          if (!same(b, [0, 0]) && !same(b, [R - 1, C - 1]) && !blocks.some((x) => same(x, b))) blocks.push(b);
        }
        const vals = pathGrid(R, C, blocks);
        if (!vals[R - 1][C - 1]) continue;
        const free = [];
        for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (!blocks.some((b) => same(b, [r, c]))) free.push([r, c]);
        const todo = free.slice(-[3, 4, 5][round]);
        if (todo.some(([r, c]) => feeders({ blocks }, r, c).length < [r > 0, c > 0].filter(Boolean).length)) return { R, C, blocks, vals, todo, k: 0, got: [] };
      }
      const blocks = [[1, 1]];
      return { R, C, blocks, vals: pathGrid(R, C, blocks), todo: [[R - 1, C - 2], [R - 1, C - 1]], k: 0, got: [] };
    },
    prompt(s) {
      const [r, c] = pathCell(s);
      const ready = feeders(s, r, c).every((f) => s.got.some((g) => same(g, f)));
      if (s.k >= s.todo.length) return "Every route counted.";
      return ready ? "Total the routes into the **?** cell." : "Moves go right or down. Click every cell that leads into the **?** cell.";
    },
    view(s) {
      const [r, c] = pathCell(s);
      const pending = (a, b) => s.todo.findIndex((t) => same(t, [a, b])) >= s.k;
      const ready = s.k < s.todo.length && feeders(s, r, c).every((f) => s.got.some((g) => same(g, f)));
      const rows = s.vals.map((row, a) => row.map((v, b) => (s.blocks.some((w) => same(w, [a, b])) ? "×" : same([a, b], [r, c]) ? "?" : pending(a, b) ? "" : v)));
      return (
        grid(rows, {
          move: (a, b) => `cell:${a},${b}`,
          cls: (a, b) => (s.got.some((g) => same(g, [a, b])) ? "is-mark" : same([a, b], [r, c]) ? "is-on" : s.blocks.some((w) => same(w, [a, b])) ? "is-dim" : ""),
        }) + (ready ? ask("val", "Routes =") : "")
      );
    },
    play(s, move) {
      const [r, c] = pathCell(s);
      const need = feeders(s, r, c);
      if (move.startsWith("val=")) {
        const v = whole(move.slice(4));
        if (!need.every((f) => s.got.some((g) => same(g, f)))) return { ok: false, say: "Pick the cells that lead in first." };
        if (Number.isNaN(v)) return { ok: false, say: "Type a whole number." };
        if (v !== s.vals[r][c]) return { ok: false, say: `Those cells hold ${need.map(([a, b]) => s.vals[a][b]).join(" and ") || "nothing"}. Add them.` };
        s.k++;
        s.got = [];
        return { ok: true, say: need.length ? `Yes: ${need.map(([a, b]) => s.vals[a][b]).join(" + ")}.` : "Yes: boxed in, so no routes." };
      }
      const cell = move.split(":")[1].split(",").map(Number);
      if (s.got.some((g) => same(g, cell))) return { ok: true };
      if (same(cell, [r, c])) return { ok: false, say: "That is the cell you are filling." };
      if (s.blocks.some((w) => same(w, cell))) return { ok: false, say: [[r - 1, c], [r, c - 1]].some((p) => same(p, cell)) ? "A wall carries no routes. Skip it." : "Nothing can cross a wall." };
      if (!need.some((f) => same(f, cell))) return { ok: false, say: "Only the cell directly above and the one directly left lead in." };
      s.got.push(cell);
      return { ok: true, say: "Routes arrive from there." };
    },
    best(s) {
      const [r, c] = pathCell(s);
      const next = feeders(s, r, c).find((f) => !s.got.some((g) => same(g, f)));
      return next ? `cell:${next[0]},${next[1]}` : `val=${s.vals[r][c]}`;
    },
    hint: () => "Which neighbours can the last step come from? Walls don't count.",
    done: (s) => s.k >= s.todo.length,
  };

  // ---- 2 and 3. Two strings: LCS and edit distance --------------------------
  function alignTable(a, b, edit) {
    const t = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (edit ? (i ? (j ? 0 : i) : j) : 0)));
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++) {
        const eq = a[i - 1] === b[j - 1];
        t[i][j] = edit
          ? Math.min(t[i - 1][j] + 1, t[i][j - 1] + 1, t[i - 1][j - 1] + (eq ? 0 : 1))
          : eq ? t[i - 1][j - 1] + 1 : Math.max(t[i - 1][j], t[i][j - 1]);
      }
    return t;
  }
  // What each neighbour would give this cell, or null if it can't be used.
  function routes(s, i, j) {
    const eq = s.a[i - 1] === s.b[j - 1];
    const t = s.t;
    return s.edit
      ? { up: t[i - 1][j] + 1, left: t[i][j - 1] + 1, diag: t[i - 1][j - 1] + (eq ? 0 : 1) }
      : { up: t[i - 1][j], left: t[i][j - 1], diag: eq ? t[i - 1][j - 1] + 1 : null };
  }

  function aligner({ id, intro, title, goal, takeaway, code, edit, take }) {
    return {
      id, intro, title, goal, takeaway, code,
      rounds: 3,
      setup(rng, round) {
        const [m, n, count] = [[3, 3, 3], [3, 4, 6], [4, 4, 6]][round];
        for (let tries = 0; tries < 200; tries++) {
          const word = (len) => Array.from({ length: len }, () => pick(rng, ["A", "B", "C"])).join("");
          const a = word(m);
          const b = word(n);
          const t = alignTable(a, b, edit);
          const todo = [];
          for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) todo.push([i, j]);
          const last = todo.slice(-count);
          const eqs = last.map(([i, j]) => a[i - 1] === b[j - 1]);
          if (eqs.includes(true) && eqs.includes(false)) return { a, b, edit, t, todo: last, k: 0 };
        }
        return { a: "ABA", b: "BAB", edit, t: alignTable("ABA", "BAB", edit), todo: [[3, 1], [3, 2], [3, 3]], k: 0 };
      },
      prompt(s) {
        if (s.k >= s.todo.length) return "Table complete.";
        const [i, j] = s.todo[s.k];
        return `Last letters: **${s.a[i - 1]}** and **${s.b[j - 1]}**. Click the neighbour this cell ${take}.`;
      },
      view(s) {
        const [ci, cj] = s.todo[s.k] || [-1, -1];
        const pending = (i, j) => s.todo.findIndex((q) => same(q, [i, j])) >= s.k;
        const rows = s.t.map((row, i) => row.map((v, j) => (same([i, j], [ci, cj]) ? "?" : pending(i, j) ? "" : v)));
        return grid(rows, {
          rowHead: ["", ...s.a], colHead: ["", ...s.b], corner: "",
          move: (i, j) => `from:${i},${j}`,
          cls: (i, j) => (same([i, j], [ci, cj]) ? "is-on" : pending(i, j) ? "is-dim" : ""),
        });
      },
      play(s, move) {
        const [ci, cj] = s.todo[s.k];
        const [i, j] = move.split(":")[1].split(",").map(Number);
        const dir = same([i, j], [ci - 1, cj]) ? "up" : same([i, j], [ci, cj - 1]) ? "left" : same([i, j], [ci - 1, cj - 1]) ? "diag" : "";
        if (same([i, j], [ci, cj])) return { ok: false, say: "That is the cell you are filling." };
        if (!dir) return { ok: false, say: "Only the three cells touching it feed it: up, left and diagonal." };
        const r = routes(s, ci, cj);
        const want = s.t[ci][cj];
        const eq = s.a[ci - 1] === s.b[cj - 1];
        if (r[dir] === null) return { ok: false, say: "The letters differ, so there is no match to extend. Skip a letter instead." };
        if (r[dir] !== want) {
          const others = Object.values(r).filter((v) => v !== null && v !== r[dir]);
          return { ok: false, say: edit ? `That route costs ${r[dir]}. Another neighbour gives ${want}.` : `That cell gives ${r[dir]}, but another gives ${Math.max(...others)}. Keep the larger.` };
        }
        s.k++;
        const named = edit
          ? { diag: eq ? "Same letter: free." : `Replace ${s.a[ci - 1]} with ${s.b[cj - 1]}.`, up: `Delete ${s.a[ci - 1]}.`, left: `Insert ${s.b[cj - 1]}.` }
          : { diag: "A match extends the diagonal.", up: `Skip ${s.a[ci - 1]} from the first word.`, left: `Skip ${s.b[cj - 1]} from the second word.` };
        return { ok: true, say: `${named[dir]} Cell is ${want}.` };
      },
      best(s) {
        const [ci, cj] = s.todo[s.k];
        const r = routes(s, ci, cj);
        const want = s.t[ci][cj];
        const dir = ["diag", "up", "left"].find((d) => r[d] === want);
        const [i, j] = { diag: [ci - 1, cj - 1], up: [ci - 1, cj], left: [ci, cj - 1] }[dir];
        return `from:${i},${j}`;
      },
      hint: () => (edit ? "Same letter? The diagonal is free. Otherwise find the cheapest neighbour." : "Same letter? Extend the diagonal. Otherwise take the larger side."),
      done: (s) => s.k >= s.todo.length,
    };
  }

  const lcs = aligner({
    id: "lcs",
    intro: {
      problem: "Two words can share letters in the same order, with gaps allowed. Each box holds the longest shared run for the left word's first i letters and the top word's first j.",
      job: "Click the neighbouring box that the ? box takes its value from. Boxes fill row by row.",
      why: "Comparing every pair of letter subsets takes exponential time. This table does it in one pass over the grid.",
    },
    title: "Common letters",
    goal: "Fill the table: match goes diagonal, otherwise skip a letter.",
    takeaway: "A match extends the diagonal. A mismatch skips one letter from either word and keeps the better side.",
    code: `if a[i - 1] == b[j - 1]:
    t[i][j] = t[i - 1][j - 1] + 1
else:
    t[i][j] = max(t[i - 1][j], t[i][j - 1])`,
    edit: false,
    take: "copies from",
  });
  const edit = aligner({
    id: "edit",
    intro: {
      problem: "Edit distance: the fewest inserts, deletes and replaces to turn one word into another. Each box holds it for the left word's first i letters and the top word's first j.",
      job: "Click the neighbouring box that gives the ? box its cheapest total. Boxes fill row by row.",
      why: "Spell checkers rank suggestions this way. The table finds the cheapest edits without trying every sequence.",
    },
    title: "Edit distance",
    goal: "Fill the table with the fewest edits between two words.",
    takeaway: "Diagonal replaces, up deletes, left inserts. Equal letters make the diagonal free. Pick the cheapest.",
    code: `if a[i - 1] == b[j - 1]:
    t[i][j] = t[i - 1][j - 1]
else:
    t[i][j] = 1 + min(t[i - 1][j], t[i][j - 1], t[i - 1][j - 1])`,
    edit: true,
    take: "is cheapest from",
  });

  // ---- 3b. Knapsack as a table: take or skip --------------------------------
  const KNAP_CAP = 5;
  const knap = {
    id: "knap",
    intro: {
      problem: "You pack a bag with a weight limit. Each box holds the most value possible using the items down to its row, for the weight at the top.",
      job: "For the ? box, click the two boxes it chooses between: skip the item or take it. Then type the better value.",
      why: "Taking an item once means reading the row above. That one rule is the whole 0/1 knapsack.",
    },
    title: "Take or skip",
    goal: "Fill each box from the two boxes it chooses between.",
    takeaway: "Skip copies the box above. Take reads the row above, one item weight to the left, and adds the value. Both read the row above, so an item is used once.",
    code: `best[i][w] = best[i - 1][w]                      # skip
if wt <= w:                                       # take
    best[i][w] = max(best[i][w], best[i - 1][w - wt] + v)`,
    rounds: 3,
    setup(rng, round) {
      const n = round === 0 ? 2 : 3;
      const first = KNAP_CAP - (round === 0 ? 1 : 2);
      let items;
      let t;
      for (let tries = 0; tries < 300; tries++) {
        items = Array.from({ length: n }, (_, i) => ({ n: "ABC"[i], w: int(rng, 2, 4), v: int(rng, 2, 9) }));
        t = [Array(KNAP_CAP + 1).fill(0)];
        for (const it of items) t.push(t[t.length - 1].map((x, w) => (w >= it.w ? Math.max(x, t[t.length - 1][w - it.w] + it.v) : x)));
        const prev = t[n - 1];
        const takes = [];
        for (let w = first; w <= KNAP_CAP; w++) takes.push(prev[w - items[n - 1].w] + items[n - 1].v > prev[w]);
        if (takes.some(Boolean) && (round === 0 || takes.some((x) => !x))) break;
      }
      return { items, t, R: n, first, k: 0, got: [] };
    },
    prompt(s) {
      if (s.k > KNAP_CAP - s.first) return "Row complete.";
      const it = s.items[s.R - 1];
      const w = s.first + s.k;
      return `Item ${it.n}: weight ${it.w}, value ${it.v}. Weight limit ${w}. ${knapReady(s) ? "Type the better value." : "Click the two boxes it chooses between."}`;
    },
    view(s) {
      const w = s.first + s.k;
      const cur = s.k <= KNAP_CAP - s.first;
      const rows = s.t.map((row, i) => row.map((v, c) => (i === s.R && c >= s.first ? (c === w && cur ? "?" : c < w ? v : "") : v)));
      return (
        grid(rows, {
          rowHead: ["none", ...s.items.map((it) => `+${it.n}`)], colHead: Array.from({ length: KNAP_CAP + 1 }, (_, c) => c), corner: "",
          move: (i, c) => `cell:${i},${c}`,
          cls: (i, c) => (s.got.some((g) => same(g, [i, c])) ? "is-mark" : i === s.R && c === w && cur ? "is-on" : i === s.R && c > w ? "is-dim" : ""),
        }) + (knapReady(s) && cur ? ask("val", `Box (+${s.items[s.R - 1].n}, ${w}) =`) : "")
      );
    },
    play(s, move) {
      const it = s.items[s.R - 1];
      const w = s.first + s.k;
      const need = knapNeed(s);
      const skip = s.t[s.R - 1][w];
      const take = w >= it.w ? s.t[s.R - 1][w - it.w] + it.v : null;
      if (move.startsWith("val=")) {
        const v = whole(move.slice(4));
        if (!knapReady(s)) return { ok: false, say: "Click the boxes it chooses between first." };
        if (Number.isNaN(v)) return { ok: false, say: "Type a whole number." };
        if (v !== s.t[s.R][w]) return { ok: false, say: take === null ? `${it.n} is too heavy here. Copy the box above.` : `Skip gives ${skip}, take gives ${take}. Type the larger.` };
        s.k++;
        s.got = [];
        return { ok: true, say: take === null ? `Too heavy, so skip: ${skip}.` : take > skip ? `Take wins: ${take - it.v} + ${it.v} = ${take}.` : `Skip wins: ${skip} is at least ${take}.` };
      }
      const cell = move.split(":")[1].split(",").map(Number);
      if (s.got.some((g) => same(g, cell))) return { ok: true };
      if (need.some((c) => same(c, cell))) {
        s.got.push(cell);
        return { ok: true, say: cell[1] === w ? `Skip ${it.n}: the best without it.` : `Take ${it.n}: it uses up ${it.w}, leaving ${w - it.w}.` };
      }
      if (cell[0] === s.R) return { ok: false, say: `That row already counts ${it.n}. Reading it could pack ${it.n} twice.` };
      if (cell[0] < s.R - 1) return { ok: false, say: `Only the row just above is read. Older rows are out of date.` };
      return { ok: false, say: take === null ? `${it.n} weighs more than ${w}. Only skipping is possible.` : `Not that box. Taking ${it.n} uses up ${it.w} of the ${w} weight.` };
    },
    best(s) {
      const next = knapNeed(s).find((c) => !s.got.some((g) => same(g, c)));
      return next ? `cell:${next[0]},${next[1]}` : `val=${s.t[s.R][s.first + s.k]}`;
    },
    hint: (s) => `Both choices live in the row above. How far left does ${s.items[s.R - 1].n}'s weight reach?`,
    done: (s) => s.k > KNAP_CAP - s.first,
  };
  function knapNeed(s) {
    const it = s.items[s.R - 1];
    const w = s.first + s.k;
    return w >= it.w ? [[s.R - 1, w], [s.R - 1, w - it.w]] : [[s.R - 1, w]];
  }
  const knapReady = (s) => s.k <= KNAP_CAP - s.first && knapNeed(s).every((c) => s.got.some((g) => same(g, c)));

  // ---- 4. Knapsack: which way does the row sweep? ---------------------------
  const sweepRow = (row, it, forward) => {
    const out = [...row];
    const ws = Array.from({ length: row.length - it.w }, (_, i) => it.w + i);
    for (const w of forward ? ws : ws.reverse()) out[w] = Math.max(out[w], out[w - it.w] + it.v);
    return out;
  };

  const sweep = {
    id: "sweep",
    intro: {
      problem: "A bag holds at most weight 9. The row `best` shows the most value you can carry at each weight limit. Items are added one at a time by sweeping across the row.",
      job: "For each item, pick a sweep direction and watch the row update. You win when the row ends with the true best values.",
      why: "One row of numbers replaces a whole table, so a knapsack with a huge capacity still fits in memory.",
    },
    title: "Sweep the row",
    goal: "Pack items into one row. Choose each sweep's direction.",
    takeaway: "Going forward lets a cell read a total this item already joined, so it is reused. Going backward keeps each item single.",
    code: `for w in range(wt, cap + 1):          # unbounded: forwards
    best[w] = max(best[w], best[w - wt] + val)
for w in range(cap, wt - 1, -1):      # 0/1: backwards
    best[w] = max(best[w], best[w - wt] + val)`,
    rounds: 3,
    tickMs: 380,
    setup(rng, round) {
      const unlimited = round === 1 ? true : round === 0 ? false : rng() < 0.5;
      const count = round === 2 ? 3 : 2;
      for (let tries = 0; tries < 400; tries++) {
        const cap = 9;
        const items = Array.from({ length: count }, () => ({ w: int(rng, 2, 4), v: int(rng, 2, 9) }));
        let row = Array(cap + 1).fill(0);
        const want = [];
        let differs = true;
        for (const it of items) {
          const right = sweepRow(row, it, unlimited);
          if (sweepRow(row, it, !unlimited).join() === right.join()) differs = false;
          row = right;
          want.push(row);
        }
        if (differs) return { items, unlimited, row: Array(cap + 1).fill(0), copies: Array(cap + 1).fill(0), want, idx: 0, at: -1, dir: "", bad: false };
      }
      const items = [{ w: 2, v: 3 }, { w: 3, v: 5 }];
      const row0 = Array(10).fill(0);
      const a = sweepRow(row0, items[0], unlimited);
      return { items, unlimited, row: row0, copies: Array(10).fill(0), want: [a, sweepRow(a, items[1], unlimited)], idx: 0, at: -1, dir: "", bad: false };
    },
    prompt(s) {
      const it = s.items[Math.min(s.idx, s.items.length - 1)];
      return `Item ${Math.min(s.idx, s.items.length - 1) + 1}: weight ${it.w}, value ${it.v}. ${s.unlimited ? "Any number of copies." : "One copy only."} Which way do you sweep?`;
    },
    view(s) {
      const it = s.items[Math.min(s.idx, s.items.length - 1)];
      const live = s.at < 0 && s.idx < s.items.length;
      return (
        strip(s.row, {
          label: "best",
          cls: (w) => (w === s.at ? "is-on" : s.at >= 0 && w === s.at - it.w ? "is-mark" : !s.unlimited && s.copies[w] > 1 ? "is-bad" : ""),
          tag: (w) => (s.copies[w] ? `×${s.copies[w]}` : ""),
        }) +
        (live ? picks([{ label: "Sweep forwards →", move: "dir:fwd" }, { label: "← Sweep backwards", move: "dir:back" }]) : "")
      );
    },
    play(s, move) {
      const it = s.items[s.idx];
      s.dir = move.split(":")[1];
      s.copies = Array(s.row.length).fill(0);
      s.at = s.dir === "fwd" ? it.w : s.row.length - 1;
      return { ok: true, run: true, say: "" };
    },
    tick(s) {
      const it = s.items[s.idx];
      const w = s.at;
      if (w >= it.w && s.row[w - it.w] + it.v > s.row[w]) {
        s.row[w] = s.row[w - it.w] + it.v;
        s.copies[w] = s.copies[w - it.w] + 1;
      }
      s.at += s.dir === "fwd" ? 1 : -1;
      if (s.at >= it.w && s.at < s.row.length) return true;
      s.at = -1;
      s.bad = s.row.join() !== s.want[s.idx].join();
      if (!s.bad) s.idx++;
      return false;
    },
    lost: (s) => s.bad,
    after(s) {
      if (s.bad) return s.dir === "fwd" ? "Going forwards, a cell read one this item had already joined. The item went in twice." : "Going backwards, every cell read a total from before this item. Only one copy ever fits.";
      return s.idx >= s.items.length ? "Row complete." : "Row updated. Next item.";
    },
    best: (s) => (s.unlimited ? "dir:fwd" : "dir:back"),
    hint: () => "Ask: should the cell you read already include this item?",
    done: (s) => s.idx >= s.items.length && !s.bad,
  };

  // ---- 5. Counting: which loop goes outside? ---------------------------------
  const countWays = (coins, A, coinsOutside) => {
    const w = [1, ...Array(A).fill(0)];
    if (coinsOutside) for (const c of coins) for (let a = c; a <= A; a++) w[a] += w[a - c];
    else for (let a = 1; a <= A; a++) for (const c of coins) if (c <= a) w[a] += w[a - c];
    return w[A];
  };

  const order = {
    id: "order",
    intro: {
      problem: "You count the ways to make an amount from coins. The row shows the ways for each amount. Two loops fill it: one over coins, one over amounts.",
      job: "Choose which loop goes on the outside and watch the counts build. You win when the total matches what the question asks.",
      why: "Swapping the loops silently changes the answer. It is a classic bug in Coin Change II.",
    },
    title: "Loop order",
    goal: "Count the ways. The loop nesting decides what counts as different.",
    takeaway: "Coins outside builds each combination in one fixed order. Amounts outside lets any coin be last, so orders count separately.",
    code: `for coin in coins:             # combinations
    for a in range(coin, amount + 1):
        ways[a] += ways[a - coin]
for a in range(1, amount + 1): # ordered sequences
    for coin in coins:
        if coin <= a: ways[a] += ways[a - coin]`,
    rounds: 3,
    tickMs: 600,
    setup(rng, round) {
      const mode = round === 0 ? "combos" : round === 1 ? "seq" : pick(rng, ["combos", "seq"]);
      for (;;) {
        const coins = pick(rng, [[1, 2], [1, 3], [2, 3], [1, 2, 3], [1, 4]]);
        const A = int(rng, 4, 6);
        const truth = countWays(coins, A, mode === "combos");
        if (truth !== countWays(coins, A, mode !== "combos") && coins.every((c) => c <= A)) return { coins, A, mode, truth, ways: [1, ...Array(A).fill(0)], outer: "", step: 0, hot: [], bad: false, fin: false };
      }
    },
    prompt(s) {
      const [x, y] = s.coins;
      return s.mode === "combos"
        ? `Count the ways to make **${s.A}** from ${s.coins.join(", ")}. ${x}+${y} and ${y}+${x} are the **same** way.`
        : `Count the ways to make **${s.A}** from ${s.coins.join(", ")}. ${x}+${y} and ${y}+${x} are **different** ways.`;
    },
    view: (s) =>
      strip(s.ways, { label: "ways", cls: (a) => (s.hot.includes(a) ? "is-mark" : "") }) +
      (s.outer ? "" : picks([{ label: "for coin: for amount", move: "outer:coins", code: true }, { label: "for amount: for coin", move: "outer:amount", code: true }])),
    play(s, move) {
      s.outer = move.split(":")[1];
      return { ok: true, run: true, say: "" };
    },
    tick(s) {
      s.hot = [];
      if (s.outer === "coins") {
        const c = s.coins[s.step];
        for (let a = c; a <= s.A; a++) { s.ways[a] += s.ways[a - c]; s.hot.push(a); }
        s.step++;
        if (s.step < s.coins.length) return true;
      } else {
        const a = s.step + 1;
        for (const c of s.coins) if (c <= a) s.ways[a] += s.ways[a - c];
        s.hot.push(a);
        s.step++;
        if (s.step < s.A) return true;
      }
      s.fin = true;
      s.bad = s.ways[s.A] !== s.truth;
      return false;
    },
    lost: (s) => s.bad,
    after(s) {
      if (!s.bad) return `${s.truth} ways.`;
      return s.outer === "amount" ? `That gave ${s.ways[s.A]}. With amounts outside, any coin can come last, so each order was counted again.` : `That gave ${s.ways[s.A]}. With coins outside, each coin is used in one fixed order, so reorderings collapse into one.`;
    },
    best: (s) => (s.mode === "combos" ? "outer:coins" : "outer:amount"),
    hint: () => "Which loop makes 1+2 and 2+1 look the same? Which keeps them apart?",
    done: (s) => s.fin && !s.bad,
  };

  // ---- 6. State machines ---------------------------------------------------
  const MACHINES = [
    {
      rule: "Buy once and sell once, in total.",
      states: ["Before", "Holding", "After"],
      go: [[0, 0, "Wait."], [0, 1, "Buy."], [1, 1, "Hold."], [1, 2, "Sell."], [2, 2, "Done, wait."]],
      no: [[2, 1, "A second buy is not allowed."], [1, 0, "Selling puts you After, never Before."], [0, 2, "You cannot sell what you never bought."]],
    },
    {
      rule: "After selling, rest one day before buying.",
      states: ["Rest", "Holding", "Sold"],
      go: [[0, 0, "Wait."], [0, 1, "Buy."], [1, 1, "Hold."], [1, 2, "Sell."], [2, 0, "Cooldown over."]],
      no: [[2, 1, "Buying the day after a sale breaks the cooldown."], [1, 0, "A sale makes you Sold first, not Rest."], [0, 2, "Nothing to sell."], [2, 2, "Cooldown lasts one day."]],
    },
    {
      rule: "A share must be held at least one night before selling.",
      states: ["Cash", "Bought", "Holding"],
      go: [[0, 0, "Wait."], [0, 1, "Buy."], [1, 2, "A night passes."], [2, 2, "Hold."], [2, 0, "Sell."]],
      no: [[1, 0, "Too soon to sell."], [1, 1, "Bought today becomes Holding tonight."], [0, 2, "Buy first."]],
    },
    {
      rule: "At most two trades: buy, sell, buy, sell.",
      states: ["Start", "Hold 1", "Sold 1", "Hold 2", "Sold 2"],
      go: [[0, 0, "Wait."], [0, 1, "Buy."], [1, 1, "Hold."], [1, 2, "Sell."], [2, 2, "Wait."], [2, 3, "Buy again."], [3, 3, "Hold."], [3, 4, "Sell."], [4, 4, "Done."]],
      no: [[4, 3, "Only two trades."], [2, 1, "That trade is over."], [0, 3, "Trade one comes first."], [1, 3, "Sell before buying again."], [3, 2, "No going back."], [0, 2, "Nothing to sell."]],
    },
  ];

  const machine = {
    id: "machine",
    intro: {
      problem: "Each day a trader is in one situation, called a state, such as Holding. The rules limit which state tomorrow can follow today.",
      job: "Each row is today's state and each column is tomorrow's. Click every box that is an allowed move.",
      why: "A state machine turns messy trading rules into a few clean moves, ready for dynamic programming.",
    },
    title: "State machine",
    goal: "Mark every move the rule allows from one day to the next.",
    takeaway: "Each situation with different rules for tomorrow needs its own state. Merge two and the machine allows moves it shouldn't.",
    rounds: 3,
    setup(rng, round) {
      const m = round === 2 ? MACHINES[3] : pick(rng, MACHINES.slice(0, 3));
      const perm = shuffle(rng, m.states.map((_, i) => i));
      const pos = perm.map((_, i) => perm.indexOf(i));
      const key = (a, b) => `${pos[a]},${pos[b]}`;
      return {
        rule: m.rule,
        names: perm.map((i) => m.states[i]),
        allow: Object.fromEntries(m.go.map(([a, b, t]) => [key(a, b), t])),
        no: Object.fromEntries(m.no.map(([a, b, t]) => [key(a, b), t])),
        marked: [],
      };
    },
    prompt: (s) => `${s.rule} Click each allowed move.`,
    view: (s) =>
      grid(
        s.names.map((_, r) => s.names.map((_, c) => (s.marked.includes(`${r},${c}`) ? "✓" : ""))),
        { rowHead: s.names, colHead: s.names, corner: "", move: (r, c) => `arrow:${r},${c}`, cls: (r, c) => (s.marked.includes(`${r},${c}`) ? "is-good" : "") },
      ) + chips({ Rows: "today", Columns: "tomorrow" }),
    play(s, move) {
      const k = move.split(":")[1];
      if (s.marked.includes(k)) return { ok: true };
      const [r, c] = k.split(",").map(Number);
      if (!(k in s.allow)) return { ok: false, say: s.no[k] || `Nothing in the rule takes you from ${s.names[r]} to ${s.names[c]}.` };
      s.marked.push(k);
      return { ok: true, say: `${s.names[r]} to ${s.names[c]}: ${s.allow[k]}` };
    },
    best: (s) => `arrow:${Object.keys(s.allow).find((k) => !s.marked.includes(k))}`,
    hint: () => "Ask what you could be doing tomorrow, given what you are doing today.",
    done: (s) => Object.keys(s.allow).every((k) => s.marked.includes(k)),
  };

  // ---- 7. Interval DP: choose the last split --------------------------------
  function burstTable(p) {
    const N = p.length;
    const d = Array.from({ length: N }, () => Array(N).fill(0));
    for (let gap = 2; gap < N; gap++)
      for (let l = 0; l + gap < N; l++) {
        const r = l + gap;
        for (let k = l + 1; k < r; k++) d[l][r] = Math.max(d[l][r], d[l][k] + d[k][r] + p[l] * p[k] * p[r]);
      }
    return d;
  }
  const score = (s, l, r, k) => s.d[l][k] + s.d[k][r] + s.p[l] * s.p[k] * s.p[r];

  const burst = {
    id: "burst",
    intro: {
      problem: "Popping a balloon scores its number times its two neighbours' numbers. The ends count as 1. Each table box holds the best total for the balloons between walls l and r.",
      job: "Click a box to fill, then click the balloon between its walls that should pop last.",
      why: "Choosing the last pop splits the problem into two separate halves. That is the key to every range-based dynamic program.",
    },
    title: "Last balloon",
    goal: "Fill the table: pick the balloon that bursts last in each range.",
    takeaway: "The last balloon is a wall that splits the range in two. The halves never interact, so each is a smaller version of the same problem.",
    code: `for gap in range(2, n + 2):
    for l in range(0, n + 2 - gap):
        r = l + gap
        for k in range(l + 1, r):
            best[l][r] = max(best[l][r], best[l][k] + best[k][r] + v[l] * v[k] * v[r])`,
    rounds: 3,
    setup(rng, round) {
      const n = [3, 3, 4][round];
      const p = [1, ...Array.from({ length: n }, () => int(rng, 2, 8)), 1];
      const d = burstTable(p);
      const todo = [];
      for (let gap = 3; gap < p.length; gap++) for (let l = 0; l + gap < p.length; l++) todo.push([l, l + gap]);
      return { p, d, todo, k: 0, sel: null };
    },
    prompt: (s) => (s.sel ? `Balloons between walls ${s.p[s.sel[0]]} and ${s.p[s.sel[1]]}. Which bursts **last**?` : "Burst scores: left wall × balloon × right wall. Click a cell to fill, smallest range first."),
    view(s) {
      const N = s.p.length;
      const pending = (l, r) => s.todo.findIndex((q) => same(q, [l, r])) >= s.k;
      const inside = (i) => s.sel && i > s.sel[0] && i < s.sel[1];
      const rows = Array.from({ length: N - 1 }, (_, l) => Array.from({ length: N - 1 }, (_, c) => { const r = c + 1; return r <= l ? "" : s.sel && same(s.sel, [l, r]) ? "?" : pending(l, r) ? "" : s.d[l][r]; }));
      return (
        cells(s.p, {
          index: true,
          move: (i) => inside(i) && `last:${i}`,
          cls: (i) => (inside(i) ? "is-mark" : s.sel && (i === s.sel[0] || i === s.sel[1]) ? "is-on" : s.sel ? "is-dim" : ""),
          tag: (i) => (i === 0 || i === N - 1 ? "wall" : ""),
        }) +
        grid(rows, {
          rowHead: s.p.slice(0, -1).map((_, l) => `l=${l}`), colHead: s.p.slice(1).map((_, c) => `r=${c + 1}`), corner: "",
          move: (l, c) => c + 1 > l && `cell:${l},${c + 1}`,
          cls: (l, c) => (s.sel && same(s.sel, [l, c + 1]) ? "is-on" : c + 1 <= l ? "is-dim" : ""),
        })
      );
    },
    play(s, move) {
      const [kind, arg] = move.split(":");
      if (kind === "cell") {
        const cell = arg.split(",").map(Number);
        const at = s.todo.findIndex((q) => same(q, cell));
        if (at < s.k) return { ok: false, say: "That cell is already known." };
        const blocker = s.todo.slice(s.k, at).find(([a, b]) => a >= cell[0] && b <= cell[1]);
        if (blocker) return { ok: false, say: `It needs the range l=${blocker[0]}, r=${blocker[1]} first. Smaller ranges come first.` };
        s.sel = cell;
        return { ok: true };
      }
      if (!s.sel) return { ok: false, say: "Pick a table cell first." };
      const k = Number(arg);
      const [l, r] = s.sel;
      const got = score(s, l, r, k);
      if (got < s.d[l][r]) return { ok: false, say: `With ${s.p[k]} last: ${s.d[l][k]} + ${s.d[k][r]} + ${s.p[l]}×${s.p[k]}×${s.p[r]} = ${got}. Another balloon scores more.` };
      // Filled cells sit before index k, whatever order they were done in.
      s.todo.splice(s.todo.findIndex((q) => same(q, s.sel)), 1);
      s.todo.splice(s.k, 0, s.sel);
      s.k++;
      s.sel = null;
      return { ok: true, say: `Yes: ${s.p[k]} last scores ${got}.` };
    },
    best(s) {
      if (!s.sel) return `cell:${s.todo[s.k][0]},${s.todo[s.k][1]}`;
      const [l, r] = s.sel;
      let top = l + 1;
      for (let k = l + 1; k < r; k++) if (score(s, l, r, k) > score(s, l, r, top)) top = k;
      return `last:${top}`;
    },
    hint: (s) => (s.sel ? "Whatever bursts last still has both walls beside it." : "Start with the shortest range that is still empty."),
    done: (s) => s.k >= s.todo.length && !s.sel,
  };

  LessonGames.add(16, {
    levels: [paths, lcs, edit, knap, sweep, order, machine, burst],
    forge: [
      {
        completion: 0,
        brief: "Longest block both words share. A mismatch breaks the run.",
        decoys: ["run[i - 1][j] + 1", "max(run[i - 1][j], run[i][j - 1])", "run[m][n]"],
        takeaway: "A run extends only along the diagonal, and the best run can end anywhere, so keep a running best.",
      },
      {
        completion: 1,
        brief: "Items can repeat. Pick the sweep direction and the take value.",
        decoys: ["range(capacity, weights[i] - 1, -1)", "best[w - weights[i]]", "best[w] + values[i]"],
        takeaway: "Forwards, best[w - weight] already includes this item, so copies stack.",
      },
    ],
    boss: [
      { check: 0, q: "Fewest letters to delete from either word to make them equal. Best fit?", picks: ["A 2-D table over pairs of prefixes", "Two pointers moving together", "A sliding window", "A 1-D DP over one word"], answer: 0, why: "Whether to delete depends on later letters in both words, so the state needs a position in each.", miss: { 1: "Two pointers commit to the first match and fail on abc vs cab." } },
      { check: 1, q: "Fewest moves through a maze, in four directions. Best fit?", picks: ["Breadth-first search", "A table filled row by row", "Interval DP", "Backtracking over all paths"], answer: 0, why: "Cells depend on each other in cycles, so no fill order exists. BFS handles it.", miss: { 1: "Row by row works only when moves go right or down." } },
      { check: 2, q: "Item weight 2, value 3, capacity 4, swept forwards. What is `best[4]`?", picks: ["6, the item packed twice", "3, packed once", "0, never reached"], answer: 0, why: "Cell 4 reads cell 2, already updated for this item. Backwards would give 3.", miss: { 1: "That is the backwards result." } },
      { check: 3, q: "What does `f('aab', 'aba')` return?", code: "def f(x, y):\n    t = [[0] * (len(y) + 1) for _ in range(len(x) + 1)]\n    for i in range(1, len(x) + 1):\n        for j in range(1, len(y) + 1):\n            if x[i - 1] == y[j - 1]:\n                t[i][j] = t[i - 1][j - 1] + 1\n            else:\n                t[i][j] = max(t[i - 1][j], t[i][j - 1])\n    return t[-1][-1]", picks: ["2", "1", "3", "0"], answer: 0, why: "It is LCS: 'ab' or 'aa'. 'aab' is not a subsequence of 'aba', so 3 is out.", miss: { 2: "That would need all of aab inside aba." } },
      { check: 4, q: "With two indices, which recipe steps need the most new care?", picks: ["State meaning and evaluation order", "Only the base case", "Only the answer cell", "None, it is identical"], answer: 0, why: "What does dp[i][j] mean, and do all arrows point to filled cells? Base cases become a row and column.", miss: { 3: "The steps are the same, but two indices make state and order harder." } },
      { check: 5, q: "Where can top-down recursion fail in Python while a table works?", picks: ["Very deep chains, past the recursion limit", "Whenever there are two indices", "When the answer is a count", "When there are repeated subproblems"], answer: 0, why: "A 5000-deep chain exceeds Python's default depth. A loop has no such limit.", miss: { 3: "Repeats are what memoising is for." } },
      { check: 6, q: "In Burst Balloons, why choose the balloon burst **last**?", picks: ["It splits the range into two independent halves", "It always scores the most", "It makes the table smaller", "The first balloon is always zero"], answer: 0, why: "The last balloon stays standing as a wall. Bursting first makes its neighbours adjacent and the halves interact.", miss: { 1: "Its score is not special." } },
      { check: 7, q: "Coin Change II with the loops swapped (amounts outside). Amount 4, coins 1 and 2 gives?", picks: ["5, orders counted apart", "3, combinations", "4", "2"], answer: 0, why: "Any coin may be last, so 1+1+2, 1+2+1 and 2+1+1 all count. Coins outside gives 3.", miss: { 1: "That is the coins-outside answer." } },
      { check: 8, q: "In an edit table, a cell takes `1 + dist[i][j - 1]`. Which edit is it?", picks: ["Insert word2[j - 1]", "Delete word1[i - 1]", "Replace the letters", "Keep a matching letter"], answer: 0, why: "Moving left makes one more letter of word2 without using one of word1: an insert.", miss: { 1: "Deleting is the move from the cell above." } },
    ],
  });
})();
