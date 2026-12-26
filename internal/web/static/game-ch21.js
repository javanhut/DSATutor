// Chapter 21, Scale and Hard Problems. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, bars, grid, graph, picks, chips, box, bin, ask, esc } = LessonGames.kit;

  const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);

  // ---- 1. Beat the tour ---------------------------------------------------------------
  const dd = (a, b) => Math.hypot((a.x - b.x) * 5, (a.y - b.y) * 2.4) / 10;
  const pathLen = (pts, route, closed) => {
    let t = 0;
    for (let i = 1; i < route.length; i++) t += dd(pts[route[i - 1]], pts[route[i]]);
    return closed ? t + dd(pts[route[route.length - 1]], pts[route[0]]) : t;
  };
  function perms(list) {
    if (list.length <= 1) return [list];
    return list.flatMap((x, i) => perms([...list.slice(0, i), ...list.slice(i + 1)]).map((p) => [x, ...p]));
  }
  function bestRoute(pts, route) {
    const rest = pts.map((_, i) => i).filter((i) => !route.includes(i));
    let best = null;
    let bl = Infinity;
    for (const p of perms(rest)) {
      const r = [...route, ...p];
      const l = pathLen(pts, r, true);
      if (l < bl - 1e-9) { bl = l; best = r; }
    }
    return { route: best, len: bl };
  }
  const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
  const letter = (i) => (i ? String.fromCharCode(64 + i) : "H");
  const tour = {
    id: "tour",
    intro: {
      problem: "A courier starts at H, must visit every city once, and return. The shortest loop is wanted. The chips show how many different tours exist.",
      job: "Click cities in order. Beat the par length within your tries.",
      why: "Delivery, drilling and chip routing all have this shape, and the number of tours explodes as cities are added.",
    },
    title: "Beat the tour",
    goal: "Visit every city once and return, within par.",
    takeaway: "Every extra city multiplies the possible tours. Past a dozen cities no one can try them all, so exact is out of reach.",
    rounds: 3,
    setup(rng, round) {
      const n = [5, 6, 8][round];
      let pts = [];
      for (let t = 0; t < 200; t++) {
        pts = Array.from({ length: n }, () => ({ x: int(rng, 4, 96), y: int(rng, 4, 96) }));
        if (pts.every((a, i) => pts.every((b, j) => j <= i || dd(a, b) > 6))) break;
      }
      const opt = bestRoute(pts, [0]).len;
      return { pts, route: [0], tries: 0, budget: [3, 3, 4][round], par: opt * (round === 2 ? 1.08 : 1), won: false };
    },
    prompt: () => "Click the cities in the order you visit them. The tour returns home by itself.",
    view(s) {
      const n = s.pts.length;
      const X = (p) => 30 + (p.x / 100) * 500;
      const Y = (p) => 30 + (p.y / 100) * 240;
      const edges = s.route
        .slice(1)
        .map((b2, k) => {
          const [p, q] = [s.pts[s.route[k]], s.pts[b2]];
          const len = Math.hypot(X(q) - X(p), Y(q) - Y(p)) || 1;
          const [ux, uy] = [(X(q) - X(p)) / len, (Y(q) - Y(p)) / len];
          const [x2, y2] = [X(q) - ux * 24, Y(q) - uy * 24];
          return `<g class="g-edge is-good"><line x1="${X(p) + ux * 24}" y1="${Y(p) + uy * 24}" x2="${x2}" y2="${y2}"/><path class="g-arrow" d="M${x2} ${y2} L${x2 - ux * 10 - uy * 5} ${y2 - uy * 10 + ux * 5} L${x2 - ux * 10 + uy * 5} ${y2 - uy * 10 - ux * 5}Z"/></g>`;
        })
        .join("");
      const dots = s.pts
        .map((p, i) => {
          const cls = i === s.route[s.route.length - 1] ? "is-on" : s.route.includes(i) ? "is-good" : "";
          const live = !s.won && !s.route.includes(i);
          return `<g class="g-node ${cls}"${live ? ` data-move="go:${i}" tabindex="0" role="button" aria-label="city ${letter(i)}" style="cursor:pointer"` : ""}><circle cx="${X(p)}" cy="${Y(p)}" r="24"/><text x="${X(p)}" y="${Y(p)}" style="font:500 20px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central;pointer-events:none">${letter(i)}</text></g>`;
        })
        .join("");
      const map = `<svg viewBox="0 0 560 300" style="display:block;width:100%;max-width:620px;margin:0 auto">${edges}${dots}</svg>`;
      return (
        map +
        chips({ "Tour so far": f1(pathLen(s.pts, s.route, s.route.length === n)), Par: f1(s.par), "Tries left": s.budget - s.tries, "Possible tours": fact(n - 1).toLocaleString("en-US") })
      );
    },
    play(s, move) {
      const i = Number(move.split(":")[1]);
      s.route.push(i);
      const closed = s.route.length >= s.pts.length;
      const len = pathLen(s.pts, s.route, closed);
      const bound = closed ? len : bestRoute(s.pts, s.route).len;
      if (!closed && bound <= s.par + 1e-6) return { ok: true, say: "" };
      s.tries++;
      if (closed && len <= s.par + 1e-6) { s.won = true; return { ok: true, say: `Tour ${f1(len)}, within par ${f1(s.par)}.` }; }
      s.route = [0];
      const say = closed ? `Tour ${f1(len)}. Par is ${f1(s.par)}. You tried ${s.tries} of ${fact(s.pts.length - 1)} tours.` : `From here even the best finish is ${f1(bound)}. Par is ${f1(s.par)}.`;
      return s.tries >= s.budget ? { ok: false, reset: true, say } : { ok: false, say };
    },
    best: (s) => `go:${bestRoute(s.pts, s.route).route[s.route.length]}`,
    hint: () => "Look for a loop that never crosses itself.",
    done: (s) => s.won,
  };

  // ---- 2. Held-Karp: reuse smaller subsets -------------------------------------------------
  function heldKarp(n, d) {
    const dp = {};
    for (let j = 1; j < n; j++) dp[`${1 << j}:${j}`] = d[0][j];
    for (let size = 2; size < n; size++)
      for (let mask = 2; mask < 1 << n; mask += 2) {
        if ([...Array(n).keys()].filter((b) => mask & (1 << b)).length !== size) continue;
        for (let j = 1; j < n; j++) {
          if (!(mask & (1 << j))) continue;
          const prev = mask ^ (1 << j);
          let best = Infinity;
          for (let p = 1; p < n; p++) if (prev & (1 << p)) best = Math.min(best, dp[`${prev}:${p}`] + d[p][j]);
          dp[`${mask}:${j}`] = best;
        }
      }
    return dp;
  }
  const cityList = (mask, n) => [...Array(n).keys()].filter((b) => b && mask & (1 << b));
  const hk = {
    id: "reuse",
    intro: {
      problem: "To find the cheapest tour, a table stores the cheapest trip that starts at H, visits a set of cities and ends at one of them. Bigger sets reuse smaller ones.",
      job: "Pick the city that comes just before the end city. Each choice shows its table cost and its edge.",
      why: "Reusing the table shrinks n! tours to about 2^n \u00d7 n\u00b2 steps, enough for 20 cities.",
    },
    title: "Reuse the table",
    goal: "Fill table entries by reusing smaller trips.",
    takeaway: "The best way to end at c after visiting a set is the best way to reach a smaller set, plus one edge. Reuse turns n! into about 2^n × n² steps.",
    rounds: 3,
    setup(rng, round) {
      const n = round === 0 ? 4 : 5;
      for (;;) {
        const d = Array.from({ length: n }, () => Array(n).fill(0));
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) d[i][j] = d[j][i] = int(rng, 2, 9);
        const dp = heldKarp(n, d);
        const all = (1 << n) - 2;
        const triples = cityList(all, n).length;
        const sets = [];
        if (round === 0) for (let c = 1; c < n; c++) sets.push([all, c]);
        else if (round === 1) {
          const trio = shuffle(rng, cityList(all, n)).slice(0, 3);
          const m3 = trio.reduce((a, c) => a | (1 << c), 0);
          sets.push([m3, trio[0]], [m3, trio[1]], [all, int(rng, 1, 4)]);
        } else for (let c = 1; c < n; c++) sets.push([all, c]);
        const qs = sets.map(([mask, c]) => ({ mask, c }));
        const tie = qs.every((q) => {
          const prev = q.mask ^ (1 << q.c);
          const totals = cityList(prev, n).map((p) => dp[`${prev}:${p}`] + d[p][q.c]);
          return new Set(totals).size === 1;
        });
        if (!tie && triples >= 3) return { n, d, dp, qs, qi: 0 };
      }
    },
    prompt(s) {
      if (s.qi >= s.qs.length) return "Table filled.";
      const q = s.qs[s.qi];
      return `Cheapest trip from H through {${cityList(q.mask, s.n).join(",")}} ending at **${q.c}**. Which city comes just before?`;
    },
    view(s) {
      const labels = Array.from({ length: s.n }, (_, i) => String(i || "H"));
      const g = grid(s.d, { rowHead: labels, colHead: labels, corner: "d" });
      const q = s.qs[Math.min(s.qi, s.qs.length - 1)];
      const prev = q.mask ^ (1 << q.c);
      const opts = s.qi >= s.qs.length ? [] : cityList(prev, s.n).map((p) => ({ label: `via ${p}: table ${s.dp[`${prev}:${p}`]}, edge ${s.d[p][q.c]}`, move: `via:${p}` }));
      return g + chips({ "Orders at n = 15": "87 billion", "Table steps at n = 15": "7 million" }) + picks(opts);
    },
    play(s, move) {
      const p = Number(move.split(":")[1]);
      const q = s.qs[s.qi];
      const prev = q.mask ^ (1 << q.c);
      const cost = (x) => s.dp[`${prev}:${x}`] + s.d[x][q.c];
      const best = Math.min(...cityList(prev, s.n).map(cost));
      if (cost(p) !== best) {
        const b = cityList(prev, s.n).find((x) => cost(x) === best);
        return { ok: false, say: `Via ${p} costs ${s.dp[`${prev}:${p}`]} + ${s.d[p][q.c]} = ${cost(p)}. Via ${b} costs ${best}.` };
      }
      s.qi++;
      return { ok: true, say: `Entry ${best}. Saved for later use.` };
    },
    best(s) {
      const q = s.qs[s.qi];
      const prev = q.mask ^ (1 << q.c);
      const cost = (x) => s.dp[`${prev}:${x}`] + s.d[x][q.c];
      const bestCost = Math.min(...cityList(prev, s.n).map(cost));
      return `via:${cityList(prev, s.n).find((x) => cost(x) === bestCost)}`;
    },
    hint: () => "Add the table value and the edge for each choice. Smaller wins.",
    done: (s) => s.qi >= s.qs.length,
  };

  // ---- 3. Subset sum table ------------------------------------------------------------------------
  function reachable(items, W) {
    let r = Array(W + 1).fill(false);
    r[0] = true;
    for (const it of items) r = r.map((v, k) => v || (k >= it && r[k - it]));
    return r[W];
  }
  const subset = {
    id: "subset",
    intro: {
      problem: "Given some numbers, can some of them add to exactly the target? The strip lists every total from 0 up. Green totals are possible so far.",
      job: "For each item, tap every new total it makes possible, using each item once. Then answer.",
      why: "Splitting costs, loads and budgets are this problem. The table shows why it is only fast for small totals.",
    },
    title: "Fill the sums",
    goal: "Mark every total you can make, one item at a time.",
    takeaway: "Each item adds its value to totals reachable before it. The table has n × W cells: fine for small W, hopeless for huge W.",
    code: `reach = [True] + [False] * W
for item in items:
    for k in range(W, item - 1, -1):
        reach[k] = reach[k] or reach[k - item]`,
    rounds: 3,
    setup(rng, round) {
      const n = [3, 3, 4][round];
      const W = [11, 13, 14][round];
      const want = [true, false, true][round];
      for (let t = 0; t < 400; t++) {
        const items = distinct(rng, n, 2, 8);
        if (reachable(items, W) === want) {
          const reach = Array(W + 1).fill(false);
          reach[0] = true;
          return { items, W, reach, before: [...reach], i: 0, ans: null, fresh: [] };
        }
      }
      return { items: [3, 5, 7], W: 11, reach: [true, ...Array(11).fill(false)], before: [true, ...Array(11).fill(false)], i: 0, ans: null, fresh: [] };
    },
    prompt: (s) => (s.i < s.items.length ? `Item **${s.items[s.i]}**. Tap each total it newly makes possible.` : `Can you make exactly **${s.W}**?`),
    view(s) {
      const live = s.i < s.items.length;
      return (
        cells(s.reach.map((_, k) => k), { cls: (k) => (s.fresh.includes(k) ? "is-mark" : s.reach[k] ? "is-good" : ""), move: (k) => live && `sum:${k}` }) +
        chips({ "Table cells": `${s.items.length} × ${s.W + 1}` }) +
        (live ? picks([{ label: "Next item", move: "next" }]) : picks([{ label: "Yes", move: "ans:yes" }, { label: "No", move: "ans:no" }]))
      );
    },
    play(s, move) {
      const it = s.items[s.i];
      if (move.startsWith("ans:")) {
        if ((move === "ans:yes") !== s.reach[s.W]) return { ok: false, say: s.reach[s.W] ? `${s.W} is marked in the table.` : `${s.W} is not marked. No mix of these adds to it.` };
        s.ans = move;
        return { ok: true, say: "" };
      }
      if (move === "next") {
        const miss = s.reach.findIndex((v, k) => !v && k >= it && s.before[k - it]);
        if (miss >= 0) return { ok: false, say: `${miss} is still unmarked: ${miss - it} was reachable, plus ${it}.` };
        s.i++;
        s.before = [...s.reach];
        s.fresh = [];
        return { ok: true, say: "" };
      }
      const k = Number(move.split(":")[1]);
      if (s.reach[k]) return { ok: false, say: `${k} is already marked.` };
      if (k < it || !s.before[k - it]) {
        if (k >= it && s.reach[k - it]) return { ok: false, say: `${k - it} only became possible with ${it} itself. That would use ${it} twice.` };
        return { ok: false, say: k < it ? `${k} is smaller than ${it}.` : `${k} - ${it} = ${k - it}, and ${k - it} isn't reachable yet.` };
      }
      s.reach[k] = true;
      s.fresh.push(k);
      return { ok: true, say: "" };
    },
    best(s) {
      if (s.i >= s.items.length) return `ans:${s.reach[s.W] ? "yes" : "no"}`;
      const it = s.items[s.i];
      const k = s.reach.findIndex((v, x) => !v && x >= it && s.before[x - it]);
      return k >= 0 ? `sum:${k}` : "next";
    },
    hint: () => "Take a total that was already reachable. Add this item.",
    done: (s) => s.ans !== null,
  };

  // ---- 4. Hard in disguise ------------------------------------------------------------------------------
  const JOBS = [
    ["Visit 15 stops once each, shortest loop", "hard", "That is travelling salesman: NP-hard."],
    ["Fill a truck with all-or-nothing crates for most value", "hard", "0/1 knapsack: NP-hard."],
    ["Fewest exam slots so no student has two at once", "hard", "Graph colouring: NP-hard."],
    ["Fewest guards so every corridor is watched", "hard", "Vertex cover: NP-hard."],
    ["Pack parcels into the fewest boxes", "hard", "Bin packing: NP-hard."],
    ["Fewest stations so every town is covered", "hard", "Set cover: NP-hard."],
    ["Shortest road between two towns", "easy", "Dijkstra solves it exactly."],
    ["Cheapest wiring that joins every house", "easy", "A minimum spanning tree: greedy and exact."],
    ["Split people into 2 teams with no friends together", "easy", "2-colouring is a BFS."],
    ["Load a truck with sliceable goods for most value", "easy", "Fractions allowed: greedy by value per kilo is exact."],
    ["Walk every road exactly once and return", "easy", "An Euler circuit: check degrees."],
    ["Pair each worker with one job", "easy", "Bipartite matching is polynomial."],
  ];
  const disguise = {
    id: "disguise",
    intro: {
      problem: "Some stories look different but are famous hard problems with no known fast exact solution. Others look almost the same but have a fast exact method.",
      job: "Drag each story to NP-hard or Easy.",
      why: "Spotting a hard problem early saves you hunting for a clever fast answer that does not exist.",
    },
    title: "Spot the disguise",
    goal: "Sort each story into hard or easy.",
    takeaway: "A best selection, tour or cover among exponentially many is usually NP-hard. A small change (slices, two colours, paths) makes a lookalike easy.",
    rounds: 2,
    setup(rng, round) {
      const jobs = ["hard", "easy"].flatMap((k) => shuffle(rng, JOBS.map((_, i) => i).filter((i) => JOBS[i][1] === k)).slice(0, round + 2));
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Drag each story to NP-hard or Easy. Look for the lookalikes.",
    view(s) {
      const bins = [["hard", "NP-hard"], ["easy", "Easy, in P"]];
      return (
        `<div class="g-row">${s.todo.map((i) => box(JOBS[i][0], { drag: `job:${i}`, key: `job${i}`, cls: "wide" })).join("")}</div>` +
        `<div class="g-bins">${bins.map(([k, label]) => bin(label, s.placed.filter((i) => JOBS[i][1] === k).map((i) => box(JOBS[i][0], { key: `job${i}`, cls: "wide is-good" })).join(""), { drop: k })).join("")}</div>`
      );
    },
    play(s, move) {
      const [job, kind] = move.split(">");
      const i = Number(job.split(":")[1]);
      if (JOBS[i][1] !== kind)
        return { ok: false, say: kind === "hard" ? `Careful: ${JOBS[i][2].toLowerCase()} Easy lookalike.` : `${JOBS[i][2]} No fast exact method is known.` };
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: JOBS[i][2] };
    },
    best: (s) => `job:${s.todo[0]}>${JOBS[s.todo[0]][1]}`,
    hint: () => "Is it a best choice among exponentially many, or a known easy cousin?",
    done: (s) => !s.todo.length,
  };

  // ---- 5. External merge --------------------------------------------------------------------------------------
  const merge = {
    id: "runs",
    intro: {
      problem: "A huge list was cut into pieces that each fit in memory and were sorted. Each piece is a run. Memory now holds only one number per run.",
      job: "Repeatedly move the next number to the output, so the output ends up sorted.",
      why: "This sorts files far bigger than memory, such as terabyte logs.",
    },
    title: "Merge the runs",
    goal: "Build one sorted output from sorted runs, holding little in memory.",
    takeaway: "Only each run's front item needs to be in memory. Output the smallest front, pull the next from that run: memory stays one item per run.",
    code: `heap = [(run[0], i, 0) for i, run in enumerate(runs)]
heapify(heap)
while heap:
    v, i, j = heappop(heap)
    out.append(v)`,
    rounds: 3,
    setup(rng, round) {
      const [k, len] = [[3, 3], [3, 4], [4, 3]][round];
      const vals = distinct(rng, k * len, 1, 60);
      const runs = Array.from({ length: k }, (_, r) => vals.slice(r * len, r * len + len).sort((a, b) => a - b));
      return { runs, ptr: runs.map(() => 0), out: [], total: k * len };
    },
    prompt: (s) => `Memory holds ${s.runs.length} numbers. Move the next number to the output.`,
    view(s) {
      return (
        s.runs.map((run, r) => cells(run, { label: `run ${r + 1}`, cls: (i) => (i < s.ptr[r] ? "is-dim" : i === s.ptr[r] ? "is-on" : ""), move: (i) => i === s.ptr[r] && `take:${r}` })).join("") +
        cells(s.out.length ? s.out : [""], { label: "output", cls: () => "is-good" }) +
        picks([{ label: "Load every run into memory", move: "all" }])
      );
    },
    play(s, move) {
      if (move === "all") return { ok: false, say: `That is ${s.total - s.out.length} numbers in memory. Only ${s.runs.length} fit.` };
      const r = Number(move.split(":")[1]);
      const heads = s.runs.map((run, i) => run[s.ptr[i]]).filter((v) => v !== undefined);
      const v = s.runs[r][s.ptr[r]];
      const m = Math.min(...heads);
      if (v !== m) return { ok: false, say: `${v} would be written before ${m}, which is waiting at the front of another run.` };
      s.out.push(v);
      s.ptr[r]++;
      return { ok: true, say: "" };
    },
    best(s) {
      const heads = s.runs.map((run, i) => (run[s.ptr[i]] === undefined ? Infinity : run[s.ptr[i]]));
      return `take:${heads.indexOf(Math.min(...heads))}`;
    },
    hint: () => "Only the front of each run is in play. Which front is smallest?",
    done: (s) => s.out.length === s.total,
  };

  // ---- 6. Reservoir sampling -----------------------------------------------------------------------------------------
  const TRIALS = 1200;
  function simulate(rule, k, n, seed) {
    const r = LessonGames.seeded(seed);
    const counts = Array(n).fill(0);
    for (let t = 0; t < TRIALS; t++) {
      const res = [];
      for (let i = 1; i <= n; i++) {
        if (i <= k) res.push(i - 1);
        else if (rule === "coin") { if (r() < 0.5) res[Math.floor(r() * k)] = i - 1; }
        else if (rule === "slot") res[Math.floor(r() * k)] = i - 1;
        else if (rule === "fair") { const j = Math.floor(r() * i); if (j < k) res[j] = i - 1; }
      }
      res.forEach((it) => { counts[it]++; });
    }
    return counts;
  }
  const RULES = {
    first: "Keep the first k items, then ignore the rest",
    coin: "Flip a coin for each new item: heads swaps it in",
    slot: "Always swap each new item into a random slot",
    fair: "Draw j from 0..i-1, swap in slot j if j < k",
  };
  const reservoir = {
    id: "reservoir",
    intro: {
      problem: "Items arrive in a stream of unknown length. You keep a sample of k items and must decide what to do with each new one. A fair rule gives every item an equal chance.",
      job: "Pick a rule and watch 1,200 runs. Win with the rule that makes all bars equal.",
      why: "Sampling logs or events without knowing how many there will be is common in monitoring.",
    },
    title: "A fair sample",
    goal: "Pick the rule that gives every item the same chance.",
    takeaway: "Item i replaces a slot with probability k/i. Then every item, early or late, ends up in the sample with probability k/n.",
    code: `for i, x in enumerate(stream):
    if i < k: sample.append(x)
    else:
        j = random.randint(0, i)
        if j < k: sample[j] = x`,
    rounds: 3,
    setup(rng, round) {
      const [k, n] = [[1, 5], [2, 6], [3, 7]][round];
      return { k, n, seed: int(rng, 1, 1e6), order: shuffle(rng, Object.keys(RULES)), rule: null, counts: [], step: 0 };
    },
    prompt: (s) => `Sample ${s.k} of ${s.n} items from a stream. Choose how to treat each new item.`,
    view(s) {
      if (!s.rule)
        return cells(Array.from({ length: s.n }, (_, i) => i + 1), { label: "stream" }) + picks(s.order.map((r) => ({ label: RULES[r], move: `rule:${r}` })), { wide: true });
      const fair = Math.round((TRIALS * s.k) / s.n);
      const shown = s.counts.map((c) => Math.round((c * s.step) / 4));
      return bars(shown, { max: Math.max(...s.counts, fair) * 1.1, tag: (i) => String(i + 1), cls: () => "is-on" }) + chips({ "Fair share": fair, Trials: TRIALS });
    },
    play(s, move) {
      s.rule = move.split(":")[1];
      s.counts = simulate(s.rule, s.k, s.n, s.seed);
      return { ok: true, run: true };
    },
    tick(s) {
      s.step++;
      return s.step < 4;
    },
    after(s) {
      if (s.rule === "fair") return "Flat bars: every item had the same chance.";
      return s.rule === "first" ? "Later items never get in. The sample ignores most of the stream." : "Late items win too often and early ones get pushed out.";
    },
    lost: (s) => !!s.rule && s.step >= 4 && s.rule !== "fair",
    best: () => "rule:fair",
    hint: () => "Fair means the bars come out the same height.",
    done: (s) => s.rule === "fair" && s.step >= 4,
  };

  // ---- 7. Count-min sketch ---------------------------------------------------------------------------------------------
  const NAMES = ["cat", "dog", "owl", "fox", "bee", "ant", "elk", "yak"];
  const sketch = {
    id: "sketch",
    intro: {
      problem: "A count-min sketch counts items in a small table. Each row hashes an item to one counter, and different items can share a counter. Purple cells are the item's counters.",
      job: "Click the counter you trust as the item's count.",
      why: "It counts billions of distinct items in a few kilobytes, at the cost of small errors.",
    },
    title: "Read the sketch",
    goal: "Estimate how often each item appeared, from shared counters.",
    takeaway: "Collisions only add. Every counter is at least the true count, so the smallest of an item's counters is the best estimate.",
    code: `def estimate(x):
    return min(table[r][h(r, x)] for r in range(d))`,
    rounds: 3,
    setup(rng, round) {
      const w = [6, 5, 4][round];
      const d = 3;
      for (;;) {
        const names = distinct(rng, 4, 0, NAMES.length - 1).map((i) => NAMES[i]);
        const items = names.map((name) => ({ name, count: int(rng, 1, 6), cols: Array.from({ length: d }, () => int(rng, 0, w - 1)) }));
        const tab = Array.from({ length: d }, () => Array(w).fill(0));
        items.forEach((it) => it.cols.forEach((c, r) => { tab[r][c] += it.count; }));
        const qs = items.map((it, i) => ({ i, vals: it.cols.map((c, r) => tab[r][c]) })).filter((q) => Math.min(...q.vals) !== Math.max(...q.vals)).slice(0, round === 0 ? 2 : 3);
        if (qs.length >= (round === 0 ? 2 : 3)) return { w, items, tab, qs: qs.map((q) => q.i), qi: 0, d };
      }
    },
    prompt: (s) => (s.qi < s.qs.length ? `How often did **${s.items[s.qs[s.qi]].name}** appear? Read one of its counters.` : "Done."),
    view(s) {
      const it = s.items[s.qs[Math.min(s.qi, s.qs.length - 1)]];
      return (
        grid(s.tab, {
          rowHead: Array.from({ length: s.d }, (_, r) => `row ${r + 1}`),
          colHead: Array.from({ length: s.w }, (_, c) => String(c)),
          corner: "",
          cls: (r, c) => (it.cols[r] === c ? "is-mark" : ""),
          move: (r, c) => s.qi < s.qs.length && it.cols[r] === c && `read:${r}`,
        }) + chips({ Seen: s.items.map((x) => x.name).join(" ") })
      );
    },
    play(s, move) {
      const r = Number(move.split(":")[1]);
      const it = s.items[s.qs[s.qi]];
      const vals = it.cols.map((c, k) => s.tab[k][c]);
      if (vals[r] !== Math.min(...vals)) return { ok: false, say: `Row ${r + 1} reads ${vals[r]}. Another item shares that counter, and sharing only adds. A lower reading exists.` };
      s.qi++;
      return { ok: true, say: `Estimate ${vals[r]}. True count ${it.count}: never below it.` };
    },
    best(s) {
      const it = s.items[s.qs[s.qi]];
      const vals = it.cols.map((c, k) => s.tab[k][c]);
      return `read:${vals.indexOf(Math.min(...vals))}`;
    },
    hint: () => "Which counter is least likely to include other items?",
    done: (s) => s.qi >= s.qs.length,
  };

  // ---- 7b. Bloom filter ---------------------------------------------------------------------------------------------------------
  const bloom = {
    id: "bloom",
    intro: {
      problem: "A Bloom filter remembers words in a row of bits, without storing the words. Each word has two bit positions. Adding a word turns both on.",
      job: "Add each word by tapping its two bits. Then say for each question: definitely not there, or probably there.",
      why: "Sites check huge lists, such as unsafe links, with a few kilobytes, before any slow lookup.",
    },
    title: "Bloom filter",
    goal: "Add words, then say what the bits can and cannot prove.",
    takeaway: "An off bit proves a word was never added. All bits on only means probably: other words may have set them. Never a false no, sometimes a false yes.",
    code: `def might_contain(word):
    return all(bits[h(word, i)] for i in range(2))`,
    rounds: 3,
    setup(rng, round) {
      const m = 6;
      const n = round === 0 ? 2 : 3;
      for (let t = 0; t < 800; t++) {
        const names = distinct(rng, n + 2, 0, NAMES.length - 1).map((i) => NAMES[i]);
        const spot = () => distinct(rng, 2, 0, m - 1);
        const words = names.slice(0, n).map((name) => ({ name, pos: spot() }));
        const bits = Array(m).fill(0);
        words.forEach((w) => w.pos.forEach((p) => { bits[p] = 1; }));
        const off = bits.map((b, i) => (b ? -1 : i)).filter((i) => i >= 0);
        const on = bits.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
        if (off.length < 2 || on.length < 3) continue;
        const absentNo = { name: names[n], pos: [pick(rng, off), pick(rng, [...off, ...on])], present: false };
        const falseYes = { name: names[n + 1], pos: shuffle(rng, on).slice(0, 2), present: false };
        if (absentNo.pos[0] === absentNo.pos[1]) continue;
        const asks = [{ ...words[0], present: true }, absentNo, ...(round > 0 ? [falseYes] : [])];
        return { m, words, bits: Array(m).fill(0), phase: "add", wi: 0, got: [], asks: shuffle(rng, asks), qi: 0 };
      }
      return { m: 6, words: [{ name: "cat", pos: [1, 4] }, { name: "dog", pos: [4, 5] }], bits: Array(6).fill(0), phase: "add", wi: 0, got: [], asks: [{ name: "cat", pos: [1, 4], present: true }, { name: "owl", pos: [0, 5], present: false }], qi: 0 };
    },
    prompt(s) {
      if (s.phase === "add") return `Add **${s.words[s.wi].name}**. It hashes to bits ${s.words[s.wi].pos.join(" and ")}. Tap both.`;
      const q = s.asks[Math.min(s.qi, s.asks.length - 1)];
      if (s.qi >= s.asks.length) return "All answered.";
      return `Is **${q.name}** in the filter? It hashes to bits ${q.pos.join(" and ")}.`;
    },
    view(s) {
      const q = s.phase === "ask" && s.qi < s.asks.length ? s.asks[s.qi] : null;
      return (
        cells(s.bits, { index: true, label: "bits", move: (i) => s.phase === "add" && `bit:${i}`, cls: (i) => (q && q.pos.includes(i) ? "is-mark" : s.bits[i] ? "is-good" : "") }) +
        (q ? picks([{ label: "Definitely not there", move: "ans:no" }, { label: "Probably there", move: "ans:yes" }]) : "")
      );
    },
    play(s, move) {
      if (s.phase === "add") {
        const i = Number(move.split(":")[1]);
        const w = s.words[s.wi];
        if (!w.pos.includes(i)) return { ok: false, say: `${w.name} does not hash to bit ${i}. Its bits are ${w.pos.join(" and ")}.` };
        if (s.got.includes(i)) return { ok: true };
        s.bits[i] = 1;
        s.got.push(i);
        if (s.got.length === 2) {
          s.wi++;
          s.got = [];
          if (s.wi >= s.words.length) s.phase = "ask";
          return { ok: true, say: `${w.name} added. Its word is gone: only the bits remain.` };
        }
        return { ok: true };
      }
      const q = s.asks[s.qi];
      const off = q.pos.find((p) => !s.bits[p]);
      const yes = off === undefined;
      if ((move === "ans:yes") !== yes) return { ok: false, say: yes ? "Both bits are on, so the filter cannot rule it out. Only an off bit proves a word absent." : `Bit ${off} is off. Adding this word would have turned it on.` };
      s.qi++;
      return { ok: true, say: !yes ? `Bit ${off} is off: definitely not there.` : q.present ? "Both bits on: probably there, and it was." : "Both bits on, so probably there. But it was never added. Other words set those bits: a false alarm." };
    },
    best(s) {
      if (s.phase === "add") {
        const w = s.words[s.wi];
        return `bit:${w.pos.find((p) => !s.got.includes(p))}`;
      }
      return `ans:${s.asks[s.qi].pos.every((p) => s.bits[p]) ? "yes" : "no"}`;
    },
    hint: (s) => (s.phase === "add" ? "Turn on both of the word's bits." : "What does a single off bit prove?"),
    done: (s) => s.phase === "ask" && s.qi >= s.asks.length,
  };

  // ---- 8. KNN: keep k closest, then vote --------------------------------------------------------------------------------------
  const knn = {
    id: "knn",
    intro: {
      problem: "To label a new point, look at the labelled points nearest to it and let them vote. Each box shows a distance and its label.",
      job: "Keep only the closest points seen, then vote. In the last round, choose how many neighbours to ask.",
      why: "No training is needed. Recommenders and classifiers use this idea.",
    },
    title: "Nearest neighbours",
    goal: "Find the nearest labelled points and let them vote.",
    takeaway: "Keep only the k closest in a small heap: a new point must beat the farthest kept. Then vote. A big or tiny k can mislead.",
    code: `nearest = heapq.nsmallest(k, distances)
votes = Counter(label for _, label in nearest)
return votes.most_common(1)[0][0]`,
    rounds: 3,
    setup(rng, round) {
      if (round === 2) {
        const a = int(rng, 3, 5);
        const far = a + int(rng, 3, 6);
        const rank = ["B", ...Array(a).fill("A"), ...Array(far).fill("B")];
        return { mode: "pick", rank, ks: shuffle(rng, [1, 3, rank.length]), truth: "A", k: null, voted: false };
      }
      const n = [6, 8][round];
      const dists = distinct(rng, n, 2, 40);
      return { mode: "scan", k: 3, dists, labels: dists.map(() => pick(rng, ["A", "B"])), i: 0, heap: [], vote: null };
    },
    prompt: (s) => {
      if (s.mode === "pick") return "Query's neighbours, nearest first. Choose k, then the majority decides.";
      if (s.i < s.dists.length) return `Keep the ${s.k} closest. Point ${s.i + 1}: distance **${s.dists[s.i]}**, label ${s.labels[s.i]}.`;
      return "Scan finished. What do the kept points vote?";
    },
    view(s) {
      if (s.mode === "pick") {
        const n = s.rank.length;
        return cells(s.rank, { tag: (i) => String(i + 1) }) + picks(s.ks.map((k) => ({ label: k === n ? `k = ${n}, everyone` : `k = ${k}`, move: `k:${k}` })));
      }
      const far = s.heap.length ? Math.max(...s.heap.map((j) => s.dists[j])) : "–";
      return (
        cells(s.dists.map((d, i) => `${d}${s.labels[i]}`), { cls: (i) => (i === s.i ? "is-on" : s.heap.includes(i) ? "is-good" : i < s.i ? "is-dim" : "") }) +
        chips({ Kept: `${s.heap.length} of ${s.k}`, "Farthest kept": far }) +
        (s.i < s.dists.length ? picks([{ label: "Keep it", move: "keep" }, { label: "Skip it", move: "skip" }]) : picks([{ label: "A", move: "vote:A" }, { label: "B", move: "vote:B" }]))
      );
    },
    play(s, move) {
      if (s.mode === "pick") {
        const k = Number(move.split(":")[1]);
        const nn = s.rank.slice(0, k);
        const a = nn.filter((x) => x === "A").length;
        const win = a * 2 > k ? "A" : "B";
        if (win !== s.truth) return { ok: false, say: k === 1 ? "The nearest is a stray B. One neighbour is easily fooled." : `All ${k} vote: ${k - a} B against ${a} A. The overall majority drowns the local picture.` };
        s.voted = true;
        return { ok: true, say: `${a} A against ${k - a} B. The stray gets outvoted.` };
      }
      if (move.startsWith("vote:")) {
        const top = s.heap.map((j) => s.labels[j]);
        const win = top.filter((x) => x === "A").length * 2 > top.length ? "A" : "B";
        if (move.split(":")[1] !== win) return { ok: false, say: `The kept labels are ${top.join(" ")}. Count them.` };
        s.vote = win;
        return { ok: true, say: "" };
      }
      const d = s.dists[s.i];
      const full = s.heap.length >= s.k;
      const farJ = full ? s.heap.reduce((a, b) => (s.dists[b] > s.dists[a] ? b : a)) : -1;
      const need = !full || d < s.dists[farJ];
      if (move === "keep" && !need) return { ok: false, say: `${d} is farther than the ${s.dists[farJ]} you hold. Keeping it loses a closer point.` };
      if (move === "skip" && need) return { ok: false, say: full ? `${d} beats the ${s.dists[farJ]} you hold. Skipping loses a nearer neighbour.` : `You hold only ${s.heap.length} of ${s.k}. There is still room.` };
      if (move === "keep") {
        if (full) s.heap = s.heap.filter((j) => j !== farJ);
        s.heap.push(s.i);
      }
      s.i++;
      return { ok: true, say: "" };
    },
    best(s) {
      if (s.mode === "pick") return "k:3";
      if (s.i >= s.dists.length) {
        const top = s.heap.map((j) => s.labels[j]);
        return `vote:${top.filter((x) => x === "A").length * 2 > top.length ? "A" : "B"}`;
      }
      const full = s.heap.length >= s.k;
      const far = full ? Math.max(...s.heap.map((j) => s.dists[j])) : Infinity;
      return !full || s.dists[s.i] < far ? "keep" : "skip";
    },
    hint: (s) => (s.mode === "pick" ? "Which k gets past the stray point without drowning the local picture?" : "Compare with the farthest point you hold."),
    done: (s) => (s.mode === "pick" ? s.voted : s.vote !== null),
  };

  // ---- 9. Feature scaling --------------------------------------------------------------------------------------------------------
  const SETS = [
    { f: ["income", "age"], lo: [20000, 18], hi: [200000, 90], names: ["Ana", "Ben", "Cy"] },
    { f: ["price", "rooms"], lo: [100000, 1], hi: [900000, 6], names: ["Elm St", "Oak St", "Fir St"] },
    { f: ["salary", "years"], lo: [30000, 0], hi: [150000, 30], names: ["Dee", "Eli", "Flo"] },
  ];
  const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const scaleP = (p, set) => p.map((v, i) => (v - set.lo[i]) / (set.hi[i] - set.lo[i]));
  const nearest = (q, cs, set, scaled) => {
    const ds = cs.map((c) => (scaled ? dist2(scaleP(q, set), scaleP(c, set)) : dist2(q, c)));
    return ds.indexOf(Math.min(...ds));
  };
  const scale = {
    id: "scale",
    intro: {
      problem: "Similarity is measured by distance across features. The features here use very different units, such as dollars and years.",
      job: "Find the row most similar to the query. The buttons show each distance.",
      why: "Unscaled features let big units decide everything, so nearest-neighbour answers quietly go wrong.",
    },
    title: "Same ruler",
    goal: "Find the person or place most like the query.",
    takeaway: "Distance adds squared gaps, so big units win. Rescale every feature to the same range first, with the training min and max.",
    code: `scaled = (x - lo) / (hi - lo)   # per feature`,
    rounds: 3,
    setup(rng, round) {
      const set = SETS[round];
      for (let t = 0; t < 600; t++) {
        const rnd = (k) => set.lo[k] + Math.round(((set.hi[k] - set.lo[k]) * int(rng, 5, 95)) / 100);
        const pt = () => [rnd(0), rnd(1)];
        const q = pt();
        const cs = [pt(), pt(), pt()];
        if (nearest(q, cs, set, false) !== nearest(q, cs, set, true) && new Set(cs.map((c) => c.join())).size === 3) return { round, q, cs, scaled: false, chosen: false };
      }
      return { round, q: [100000, 40], cs: [[101000, 80], [140000, 41], [170000, 20]], scaled: false, chosen: false };
    },
    prompt: (s) => `Which is nearest to the query? Distances are in ${s.scaled ? "scaled units" : "raw units"}.`,
    view(s) {
      const set = SETS[s.round];
      const rows = [s.q, ...s.cs];
      const tbl = grid(rows.map((r) => r.map((v) => v.toLocaleString("en-US"))), { rowHead: ["query", ...set.names], colHead: set.f, corner: "" });
      const opts = s.cs.map((c, i) => ({ label: `${set.names[i]}: ${s.scaled ? dist2(scaleP(s.q, set), scaleP(c, set)).toFixed(2) : Math.round(dist2(s.q, c)).toLocaleString("en-US")}`, move: `pick:${i}` }));
      return tbl + picks(opts) + (s.scaled ? "" : picks([{ label: "Rescale features to 0..1", move: "scale" }]));
    },
    play(s, move) {
      const set = SETS[s.round];
      if (move === "scale") {
        if (s.scaled) return { ok: false, say: "Already scaled." };
        s.scaled = true;
        return { ok: true, say: "Each feature now runs 0 to 1." };
      }
      const i = Number(move.split(":")[1]);
      const right = nearest(s.q, s.cs, set, true);
      if (i === right) { s.chosen = true; return { ok: true, say: `${set.names[i]} is close on both features.` }; }
      if (!s.scaled) {
        const g = s.cs[i].map((v, k) => Math.abs(v - s.q[k]));
        return { ok: false, say: `Squared gaps for ${set.names[i]}: ${set.f[0]} ${(g[0] ** 2).toLocaleString("en-US")}, ${set.f[1]} ${g[1] ** 2}. One feature drowns the other.` };
      }
      const d = (k) => dist2(scaleP(s.q, set), scaleP(s.cs[k], set)).toFixed(2);
      return { ok: false, say: `${set.names[i]} is ${d(i)} away. ${set.names[right]} is only ${d(right)}.` };
    },
    best: (s) => `pick:${nearest(s.q, s.cs, SETS[s.round], true)}`,
    hint: () => "Are the gaps in the two columns even on the same scale?",
    done: (s) => s.chosen,
  };

  // ---- 10. MapReduce -----------------------------------------------------------------------------------------------------------------
  const mapred = {
    id: "mapreduce",
    intro: {
      problem: "A job over huge data runs on many machines. Map turns each record into (key, value) pairs. Pairs with the same key must meet.",
      job: "Send each pair to its key's box, then compute the result for each key.",
      why: "This is how word counts and totals run over data too large for one machine.",
    },
    title: "Map, shuffle, reduce",
    goal: "Group the pairs by key, then reduce each group.",
    takeaway: "Map emits (key, value) pairs. The shuffle sends every pair of a key to one reducer. Reduce folds each key's values into one result.",
    code: `groups = defaultdict(list)
for key, value in pairs:
    groups[key].append(value)
return {k: reduce(vs) for k, vs in groups.items()}`,
    rounds: 3,
    setup(rng, round) {
      if (round === 1) {
        const cities = distinct(rng, 3, 0, 4).map((i) => ["oslo", "rome", "lima", "kiev", "cairo"][i]);
        const lines = Array.from({ length: 6 }, (_, k) => `${cities[k % 3]},${int(rng, 0, 30)}`);
        const pairs = lines.map((l) => [l.split(",")[0], Number(l.split(",")[1])]);
        return { task: "max", lines, stage: "key", pairs, keys: [...new Set(pairs.map((p) => p[0]))], todo: pairs.map((_, i) => i), placed: {}, ri: 0, fin: false };
      }
      const keys = ["a", "b", "c"].slice(0, round === 0 ? 2 : 3);
      const lines = Array.from({ length: round === 0 ? 2 : 3 }, () => Array.from({ length: int(rng, 2, 3) }, () => pick(rng, keys)).join(" "));
      const pairs = lines.flatMap((l) => l.split(" ").map((w) => [w, 1]));
      const used = [...new Set(pairs.map((p) => p[0]))].sort();
      return { task: "sum", lines, stage: "shuffle", pairs, keys: used, todo: pairs.map((_, i) => i), placed: {}, ri: 0, fin: false };
    },
    prompt(s) {
      if (s.stage === "key") return "Each line is a record. What should the key be, to get each city's hottest day?";
      if (s.stage === "shuffle") return "Shuffle: drag each pair to its key's reducer.";
      if (s.ri < s.keys.length) return `Reduce **${s.keys[s.ri]}**: ${s.task === "sum" ? "add up" : "take the highest of"} its values.`;
      return "All keys reduced.";
    },
    view(s) {
      const k = (i) => `(${s.pairs[i][0]}, ${s.pairs[i][1]})`;
      const groups = (key) => Object.keys(s.placed).filter((i) => s.placed[i] === key).map((i) => box(k(i), { cls: "is-good", key: `p${i}` })).join("");
      if (s.stage === "key") return `<div class="g-row">${s.lines.map((l) => box(l)).join("")}</div>` + picks([{ label: "The city", move: "key:city" }, { label: "The temperature", move: "key:temp" }, { label: "The whole line", move: "key:line" }]);
      const bins = `<div class="g-bins">${s.keys.map((key) => bin(key, groups(key), s.stage === "shuffle" ? { drop: key } : {})).join("")}</div>`;
      if (s.stage === "shuffle") return `<div class="g-row">${s.todo.map((i) => box(k(i), { drag: `pair:${i}`, key: `p${i}` })).join("")}</div>${bins}`;
      return bins + (s.ri < s.keys.length ? ask("val", `Result for ${s.keys[s.ri]}:`) : "");
    },
    play(s, move) {
      if (move.startsWith("key:")) {
        const v = move.split(":")[1];
        if (v === "city") { s.stage = "shuffle"; return { ok: true, say: "Records for one city will meet." }; }
        return { ok: false, say: v === "temp" ? "Every temperature would sit alone. Nothing to compare." : "No two lines share a key, so nothing is grouped." };
      }
      if (move.startsWith("val=")) {
        const v = Number(move.split("=")[1]);
        const vals = Object.keys(s.placed).filter((i) => s.placed[i] === s.keys[s.ri]).map((i) => s.pairs[i][1]);
        const want = s.task === "sum" ? vals.reduce((a, b) => a + b, 0) : Math.max(...vals);
        if (v !== want) return { ok: false, say: `Its values are ${vals.join(", ")}. Check again.` };
        s.ri++;
        if (s.ri >= s.keys.length) s.fin = true;
        return { ok: true, say: "" };
      }
      const [from, to] = move.split(">");
      const i = Number(from.split(":")[1]);
      if (s.pairs[i][0] !== to) return { ok: false, say: `The key is ${s.pairs[i][0]}. Each reducer must see all values of one key.` };
      s.todo = s.todo.filter((x) => x !== i);
      s.placed[i] = to;
      if (!s.todo.length) s.stage = "reduce";
      return { ok: true, say: "" };
    },
    best(s) {
      if (s.stage === "key") return "key:city";
      if (s.stage === "shuffle") return `pair:${s.todo[0]}>${s.pairs[s.todo[0]][0]}`;
      const vals = Object.keys(s.placed).filter((i) => s.placed[i] === s.keys[s.ri]).map((i) => s.pairs[i][1]);
      return `val=${s.task === "sum" ? vals.reduce((a, b) => a + b, 0) : Math.max(...vals)}`;
    },
    hint: (s) => (s.stage === "key" ? "What do you want one answer per?" : "Which pairs must be seen together?"),
    done: (s) => s.fin,
  };

  LessonGames.add(21, {
    levels: [tour, hk, subset, disguise, merge, reservoir, sketch, bloom, knn, scale, mapred],
    forge: [
      {
        completion: 0,
        brief: "Predict a price: average the prices of the k nearest houses.",
        decoys: ["len(distances)", "d2", "1"],
        takeaway: "Regression swaps the vote for a mean. Same distances, same k closest.",
      },
      {
        completion: 1,
        brief: "Hottest temperature per city: choose the key, then the reduce.",
        decoys: ["temp", "min(temps)", "sum(temps)"],
        takeaway: "The key decides what is grouped. `max` is order-independent, so it is a safe reduce.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "Visit 15 addresses once and return, shortest distance. Best response?",
        picks: ["Name it travelling salesman, NP-hard. Bitmask DP at n = 15, nearest neighbour for large n", "Try every ordering: 15! is small enough", "Run Dijkstra from the depot", "Sort by distance from home, which is optimal"],
        answer: 0,
        why: "15! is over a trillion. The table needs about 7 million steps.",
        miss: { 1: "15! is about 1.3 trillion.", 2: "Dijkstra gives paths, not tours.", 3: "That heuristic isn't optimal." },
      },
      {
        check: 1,
        q: "Schedule exams so no student has two at once, using the fewest slots. Which problem?",
        picks: ["Interval scheduling: sort by end", "Graph colouring, NP-hard: use a greedy heuristic, not guaranteed minimal", "Kruskal's minimum spanning tree", "Topological sort"],
        answer: 1,
        why: "Exams are nodes, shared students are edges, slots are colours.",
        miss: { 0: "Exams have no fixed times.", 2: "Nothing needs connecting.", 3: "There is no required order." },
      },
      {
        check: 2,
        q: "Fewest fire stations so every town is covered, 200 candidates. What is true?",
        picks: ["Set cover, NP-hard. Repeatedly taking the most new towns is a good approximation, not exact", "Set cover is in P, so greedy is exact", "It is shortest path, so BFS solves it", "It is 2-colouring"],
        answer: 0,
        why: "Greedy is within about ln n of the best but not always optimal.",
        miss: { 1: "Small counterexamples beat greedy.", 2: "No path is asked for.", 3: "There are no two classes here." },
      },
      {
        check: 3,
        q: "The 100 most frequent queries in a stream of 50 billion lines that don't fit in memory.",
        picks: ["Sort the whole log", "Hash queries to M machines, count exactly, keep a size-100 heap each, merge", "A max-heap of all lines", "A reservoir sample as the exact top 100"],
        answer: 1,
        why: "Hashing sends one query to one machine, so each counts exactly. Then merge the small heaps.",
        miss: { 0: "It doesn't fit to sort.", 2: "A heap of everything doesn't fit.", 3: "A sample only estimates." },
      },
      {
        check: 4,
        q: "Knapsack DP costs O(n·W). Why is that no proof of P = NP?",
        picks: ["W is a number: it takes log W bits, so the table is exponential in the input size", "It does prove P = NP", "The DP is only approximate", "It only works for fractional items"],
        answer: 0,
        why: "W = 2^60 has just 60 bits but would need 2^60 columns.",
        miss: { 1: "Pseudo-polynomial isn't polynomial.", 2: "It is exact for 0/1 items.", 3: "It handles whole items." },
      },
      {
        check: 5,
        q: "What does NP-complete mean?",
        picks: ["In NP, and every NP problem reduces to it", "Not solvable in polynomial time", "Needs exponential memory", "Only brute force can solve it"],
        answer: 0,
        why: "A fast exact algorithm for one would give one for all. Then: recognise, say it, use the limits.",
        miss: { 1: "Nobody has proven that either.", 2: "It's about time, not memory.", 3: "Clever exact methods exist for small cases." },
      },
      {
        check: 6,
        q: "A uniform random sample of 100 lines from a file of unknown length.",
        picks: ["Reservoir sampling", "Count-min sketch", "External merge sort", "A min-heap of size 100"],
        answer: 0,
        why: "Item i replaces a slot with probability k/i. One pass, O(k) memory.",
        miss: { 1: "That counts, it doesn't sample.", 2: "That sorts.", 3: "That keeps the largest, not random ones." },
      },
      {
        check: 7,
        q: "The 5 closest of 1,000,000 stored points, once. Which pattern?",
        picks: ["Max-heap of size 5 while scanning: O(n log k)", "Sort all distances: the only way", "Binary search over the distances", "Two pointers from both ends"],
        answer: 0,
        why: "It is the top-k pattern. Sorting does about 20n work, a heap about 2.3n.",
        miss: { 1: "It works but does more than needed.", 2: "Distances aren't sorted.", 3: "There is no pair condition." },
      },
      {
        check: 8,
        q: "Income runs 20,000 to 200,000 and age 18 to 90, unscaled. What decides the neighbours?",
        picks: ["Income: its gaps are thousands of times bigger", "Age, listed second", "Both equally", "Neither"],
        answer: 0,
        why: "A 1,000 income gap adds 1,000,000 to the squared distance, a 30-year gap only 900.",
        miss: { 1: "Order doesn't matter.", 2: "The units aren't equal.", 3: "Values are all it uses." },
      },
      {
        check: 9,
        q: "Word count by MapReduce on `[\"a b a\", \"b a\"]`.",
        picks: ["`{'a': 3, 'b': 2}`", "`{'a': 2, 'b': 1}`", "`{'a': 1, 'b': 1}`", "`{'a b a': 1, 'b a': 1}`"],
        answer: 0,
        why: "Map emits five pairs. The shuffle gives a: 1, 1, 1 and b: 1, 1.",
        miss: { 1: "That is only the first line.", 3: "The key must be a word." },
      },
      {
        check: 10,
        q: "One KNN query over n examples with d features. Cost, and what if n doubles?",
        picks: ["O(n·d): doubling n doubles it", "O(d), independent of n", "O(log n)", "O(n²·d)"],
        answer: 0,
        why: "Each of n distances costs d. Indexes like k-d trees exist for that reason.",
        miss: { 1: "Every example is measured.", 2: "The distances aren't sorted.", 3: "Training pairs aren't compared." },
      },
      {
        check: 11,
        q: "Why does MapReduce need the shuffle, and what does it imitate on one machine?",
        picks: ["It brings each key's pairs to one reducer: a dict of lists", "It sorts the final answer", "It copies data for safety", "It compresses the pairs"],
        answer: 0,
        why: "Reduce needs all values of a key in one place. `defaultdict(list)` does that.",
        miss: { 1: "Sorting isn't required.", 2: "Copies are replication.", 3: "Nothing is compressed." },
      },
      {
        check: 12,
        q: "How do you learn a new topic with this course's routine?",
        picks: ["Name the earlier pattern it extends, study one worked example, implement it, practise spaced out", "Read the whole book once", "Memorise the code", "Jump to the hardest problems"],
        answer: 0,
        why: "Anchor it to a pattern you know, then trace, build and revisit.",
        miss: { 1: "One pass fades.", 2: "Code without ideas breaks.", 3: "Without a base you only guess." },
      },
    ],
  });
})();
