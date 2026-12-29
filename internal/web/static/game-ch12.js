// Chapter 12, Backtracking. Levels share one tree walker (choose, explore,
// un-choose) so the same board teaches the walk, pruning and duplicate skipping.
(() => {
  "use strict";
  const { int, shuffle, distinct, cells, picks, chips, box, bin, grid, code } = LessonGames.kit;

  // Phones show about three quarters of a board's width, so keep nodes inside it.
  const graph = (o) => LessonGames.kit.graph({ ...o, nodes: o.nodes.map((n) => ({ ...n, x: 4 + n.x * 0.72 })) });

  const sorted = (list) => [...list].sort((a, b) => a - b);
  const keyOf = (p) => p.join(",");
  const lastOf = (p) => (p.length ? p[p.length - 1] : -1);
  const show = (s, p) => `[${p.map((i) => s.nums[i]).join(", ")}]`;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  // ---- The tree walker: a path of indices into nums ------------------------
  // k > 0: combinations of size k. k = 0: every subset. dups: equal values sit
  // side by side and a twin sibling would rebuild a subtree. prune: refuse
  // branches that can no longer reach size k.
  const twin = (s, p, i) => s.dups && i > lastOf(p) + 1 && s.nums[i] === s.nums[i - 1];
  const alive = (s, p) => !s.k || s.nums.length - 1 - lastOf(p) >= s.k - p.length;
  const kids = (s, p) => {
    if (s.k && p.length >= s.k) return [];
    const out = [];
    for (let i = lastOf(p) + 1; i < s.nums.length; i++) out.push(i);
    return out;
  };
  const untried = (s, p) =>
    kids(s, p).filter((i) => !twin(s, p, i) && !(s.explored[keyOf(p)] || []).includes(i) && (!s.prune || alive(s, [...p, i])));
  // Answers in the whole tree, and nodes a search without pruning would visit.
  const answers = (s, p = []) =>
    ((s.k ? p.length === s.k : true) ? 1 : 0) + kids(s, p).reduce((n, i) => n + (twin(s, p, i) ? 0 : answers(s, [...p, i])), 0);
  const nodes = (s, p = []) => 1 + kids(s, p).reduce((n, i) => n + (twin(s, p, i) ? 0 : nodes(s, [...p, i])), 0);

  // Calls a search makes when it never enters a dead branch.
  const liveCalls = (s, p = []) =>
    kids(s, p).reduce((n, i) => (twin(s, p, i) || !alive(s, [...p, i]) ? n : n + 1 + liveCalls(s, [...p, i])), 0);

  function walkSetup(rng, { n, k = 0, dups = null, prune = false, auto = false }) {
    let nums;
    if (dups) {
      const base = sorted(distinct(rng, dups.length, 1, 9));
      nums = dups.map((d) => base[d]); // e.g. [0, 1, 1] -> a, b, b
    } else nums = sorted(distinct(rng, n, 1, 9));
    const s = { nums, k, dups: !!dups, prune, auto, path: [], explored: {}, seen: [""], found: [], calls: 0, total: 0, brute: 0 };
    s.total = answers({ ...s, prune: false });
    s.brute = nodes({ ...s, prune: false }) - 1;
    if (!k) s.found.push("[]");
    if (prune) s.limit = liveCalls(s) + 1;
    return s;
  }

  function layout(s) {
    const out = [];
    let slot = 0;
    let deep = 0;
    const walk = (p) => {
      const xs = kids(s, p)
        .filter((i) => !twin(s, p, i) && (!s.prune || alive(s, [...p, i])))
        .map((i) => walk([...p, i]));
      const x = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : slot++;
      out.push({ p, x });
      deep = Math.max(deep, p.length);
      return x;
    };
    walk([]);
    return { out, slots: Math.max(1, slot), deep };
  }

  // Only the nodes the walk has reached are drawn.
  function treeView(s) {
    const { out, slots, deep } = layout(s);
    const here = keyOf(s.path);
    const shown = out.filter((n) => s.seen.includes(keyOf(n.p)));
    const ns = shown.map((n) => {
      const k = keyOf(n.p);
      const onPath = n.p.length <= s.path.length && keyOf(s.path.slice(0, n.p.length)) === k;
      const done = s.found.includes(show(s, n.p)) && n.p.length > 0 && (s.k ? true : !onPath);
      return {
        id: `n${k}`, label: n.p.length ? s.nums[lastOf(n.p)] : "[]", x: ((n.x + 0.5) / slots) * 100, y: deep ? (n.p.length / deep) * 100 : 50,
        cls: k === here ? "is-on" : onPath ? "is-mark" : done ? "is-good" : "",
      };
    });
    const es = shown.filter((n) => n.p.length).map((n) => ({ a: `n${keyOf(n.p.slice(0, -1))}`, b: `n${keyOf(n.p)}` }));
    return graph({ nodes: ns, edges: es, height: 60 + (deep + 1) * 52 });
  }

  function walkView(s) {
    const info = { Path: show(s, s.path), Found: `${s.found.length} of ${s.total}` };
    if (s.prune) Object.assign(info, { Calls: `${s.calls} of ${s.limit}`, "Brute force": s.brute });
    return (
      treeView(s) +
      cells(s.nums, {
        index: s.dups,
        cls: (i) => (s.path.includes(i) ? "is-on" : ""),
        move: (i) => `pick:${i}`,
        title: (i) => `choose ${s.nums[i]}`,
      }) +
      chips(info) +
      (s.auto ? "" : picks([{ label: "Un-choose", move: "undo" }]))
    );
  }

  function walkPlay(s, move) {
    const p = s.path;
    if (move === "undo") {
      if (!p.length) return { ok: false, say: "You are at the root. There is nothing to take back." };
      const u = untried(s, p);
      if (u.length) return { ok: false, say: `${show(s, p)} still has ${u.map((i) => s.nums[i]).join(" and ")} to try. Finish this node before you back out.` };
      p.pop();
      return { ok: true, say: `Back at ${show(s, p)}.` };
    }
    const i = Number(move.split(":")[1]);
    const v = s.nums[i];
    if (s.k && p.length >= s.k) return { ok: false, say: `${show(s, p)} is full. Take a number back.` };
    if (i <= lastOf(p)) {
      if (p.includes(i)) return { ok: false, say: `${v} is already on the path.` };
      return { ok: false, say: `${show(s, [...p, i])} is the same set as one you reach the other way round.` };
    }
    if (twin(s, p, i)) return { ok: false, say: `This ${v} is a twin of the one before it. Starting with it rebuilds the same subtree.` };
    if ((s.explored[keyOf(p)] || []).includes(i)) return { ok: false, say: `You already explored ${v} under ${show(s, p)}.` };
    if (s.prune && !alive(s, [...p, i])) {
      const rest = s.nums.length - 1 - i;
      const need = s.k - p.length - 1;
      // A dead call is still a call: it spends the budget and then backs out.
      s.calls++;
      const say = `After ${v} only ${plural(rest, "number")} remain, and ${plural(need, "slot")} still need filling. A dead end: that call was wasted.`;
      return s.calls > s.limit ? { ok: false, reset: true, say: `${say} Out of calls.` } : { ok: false, say };
    }
    (s.explored[keyOf(p)] ||= []).push(i);
    p.push(i);
    s.seen.push(keyOf(p));
    s.calls++;
    const text = show(s, p);
    const recorded = (s.k ? p.length === s.k : true) && !s.found.includes(text);
    if (recorded) s.found.push(text);
    if (s.auto) while (p.length && !untried(s, p).length) p.pop();
    return { ok: true, say: recorded ? `Recorded ${text}.` : "" };
  }

  const walkBest = (s) => {
    const u = untried(s, s.path);
    return u.length ? `pick:${u[0]}` : "undo";
  };
  const walkDone = (s) => !s.path.length && !untried(s, []).length;

  // ---- 1. Choose, explore, un-choose ---------------------------------------
  const walk = {
    id: "walk",
    intro: {
      problem: "Every pair of numbers from this list is an answer. Each click on a number takes one step down a tree of choices.",
      job: "Click a number to step down. When nothing is left to try at a spot, click Un-choose to step back up. Find every pair.",
      why: "Walking a tree of choices lists every answer once, and misses none.",
    },
    title: "Walk the tree",
    goal: "List every combination by walking the decision tree.",
    takeaway: "Choose a number, explore below it, then un-choose to try the next sibling. Each answer is one root-to-node path.",
    code: `def backtrack(start):
    if len(path) == k:
        result.append(path[:])
        return
    for num in range(start, n + 1):
        path.append(num)       # choose
        backtrack(num + 1)     # explore
        path.pop()             # un-choose`,
    rounds: 2,
    setup: (rng, round) => walkSetup(rng, { n: [3, 4][round], k: 2 }),
    prompt: (s) => `Find every pair. Choose numbers one at a time, and walk back out when a node is done.`,
    view: walkView,
    play: walkPlay,
    best: walkBest,
    hint: () => "Try the untried numbers under this node. Back out only when none are left.",
    done: walkDone,
  };

  // ---- 2. The shared path must be restored ---------------------------------
  // Permutations with a used[] row: un-choosing means two separate undos.
  const undoPick = (s, p) => [0, 1, 2].filter((i) => !p.includes(i) && !(s.explored[keyOf(p)] || []).includes(i));
  const stale = (s) => s.used.findIndex((u, i) => u && !s.path.includes(i));
  const undoLevel = {
    id: "undo",
    intro: {
      problem: "Orderings of three numbers. The `path` holds your choices, and a `used` row remembers which numbers are in it so none is picked twice.",
      job: "Pick numbers to build orderings, and take choices back when a branch is finished. Record the number asked for.",
      why: "Backtracking reuses one path again and again. State you forget to restore silently breaks later branches.",
    },
    title: "Clean un-choose",
    goal: "Find permutations. Un-choose must restore everything.",
    takeaway: "Un-choose undoes every piece of state that choose touched, in reverse. A stale `used[i]` hides answers from the siblings.",
    code: `used[i] = True
path.append(nums[i])
backtrack()
path.pop()
used[i] = False`,
    rounds: 3,
    setup(rng, round) {
      return { nums: sorted(distinct(rng, 3, 1, 9)), path: [], used: [false, false, false], explored: {}, found: [], target: [2, 3, 4][round] };
    },
    prompt: (s) => `Record ${s.target} different orderings. Choose a number, or take back what you chose.`,
    view(s) {
      return (
        cells(s.path.map((i) => s.nums[i]).concat(Array(3 - s.path.length).fill(null)), { label: "path", cls: (i) => (i < s.path.length ? "is-on" : "") }) +
        cells(s.used.map((u) => (u ? "True" : "False")), {
          label: "used", tag: (i) => String(s.nums[i]), move: (i) => `free:${i}`,
          title: (i) => `used for ${s.nums[i]}`, cls: (i) => (s.used[i] ? "is-mark" : ""),
        }) +
        cells(s.nums, { label: "pick", move: (i) => `pick:${i}`, title: (i) => `choose ${s.nums[i]}`, cls: (i) => (s.path.includes(i) ? "is-dim" : "") }) +
        picks([{ label: "path.pop()", move: "pop", code: true }]) +
        chips({ Recorded: `${s.found.length} of ${s.target}` })
      );
    },
    play(s, move) {
      const p = s.path;
      const [kind, arg] = move.split(":");
      const i = Number(arg);
      if (kind === "pop") {
        if (!p.length) return { ok: false, say: "The path is already empty." };
        const u = undoPick(s, p);
        if (u.length) return { ok: false, say: `${s.nums[u[0]]} is still untried under ${show(s, p)}. Finish this node first.` };
        p.pop();
        return { ok: true, say: "Popped. Is `used` back to how it was?" };
      }
      if (kind === "free") {
        if (!s.used[i]) return { ok: false, say: `used for ${s.nums[i]} is already False.` };
        if (p.includes(i) && p[p.length - 1] !== i) return { ok: false, say: `${s.nums[i]} sits deeper in the path. Un-choose from the end first.` };
        s.used[i] = false;
        return { ok: true, say: `Cleared ${s.nums[i]}.` };
      }
      const v = s.nums[i];
      if (p.includes(i)) return { ok: false, say: `${v} is already in the path.` };
      if (s.used[i]) return { ok: false, say: `${v} is not in the path, but \`used\` still says True. Its un-choose never cleared it, so this branch is cut off.` };
      if ((s.explored[keyOf(p)] || []).includes(i)) return { ok: false, say: `You already explored ${v} under ${show(s, p)}.` };
      if (p.length >= 3) return { ok: false, say: "The path is full. Take one back." };
      (s.explored[keyOf(p)] ||= []).push(i);
      p.push(i);
      s.used[i] = true;
      if (p.length === 3) {
        s.found.push(show(s, p));
        return { ok: true, say: `Recorded ${show(s, p)}.` };
      }
      return { ok: true };
    },
    best(s) {
      const st = stale(s);
      if (st >= 0) return `free:${st}`;
      const u = undoPick(s, s.path);
      return u.length && s.path.length < 3 ? `pick:${u[0]}` : "pop";
    },
    hint: () => "After popping, is every flag that you set on the way down cleared?",
    done: (s) => s.found.length >= s.target,
  };

  // ---- 3. Start index, used[], reuse, or twins -----------------------------
  const JOBS = [
    ["All subsets of 4 different numbers", "start"],
    ["Every team of 3 from 8 players", "start"],
    ["Pick 3 different digits that sum to 15", "start"],
    ["Every ordering of 4 books on a shelf", "used"],
    ["Every arrangement of 4 different letters", "used"],
    ["Seat 5 guests in a row, every way", "used"],
    ["Make 10 from coins, any coin any number of times", "reuse"],
    ["Combination sum where candidates may repeat", "reuse"],
    ["Pay a bill with unlimited 2s, 3s and 5s", "reuse"],
    ["Subsets of [1, 2, 2] with no repeated subset", "twins"],
    ["Unique combinations from a list with repeated values", "twins"],
    ["Distinct subsets of the letters a, a, b", "twins"],
  ];
  const BINS = [["start", "Start index, i + 1"], ["used", "used[] flags"], ["reuse", "Start index, i"], ["twins", "Sort, skip twins"]];
  const WHY = {
    start: { used: "`used[]` also builds [2, 1] after [1, 2]: one answer, listed twice.", reuse: "Recursing with `i` lets one number be picked again.", twins: "No values repeat here, so there are no twins to skip." },
    used: { start: "A start index never builds [2, 1] after [1, 2]. Orderings go missing.", reuse: "A start index forbids going back to earlier items. Orderings go missing.", twins: "The values differ, and order matters. Twins are not the issue." },
    reuse: { start: "`i + 1` forbids picking the same number twice, so some answers go missing.", used: "`used[]` forbids repeats and also lists [2, 3] and [3, 2] separately.", twins: "Here repeats are allowed. Nothing is a twin to skip." },
    twins: { start: "Equal values reach the same subset by two paths, so it is listed twice.", used: "`used[]` lists the same set in every order, and twins double it again.", reuse: "Repeats come from the input here, not from reuse. Sort and skip twins." },
  };
  const GOOD = {
    start: "Order is irrelevant, so only later items may follow: one path per set.",
    used: "Order is the answer, so any unused item may come next.",
    reuse: "Reuse is allowed, so recurse with the same index.",
    twins: "Sort, then skip a value equal to the previous sibling.",
  };
  const tool = {
    id: "tool",
    intro: {
      problem: "Each card is a problem that asks for every answer. Each box is a way to loop over the choices so answers don't repeat or go missing.",
      job: "Drag each problem to the loop that fits it. Tap a problem, then a box, if you can't drag.",
      why: "The wrong loop gives missing answers, or the same answer twice.",
    },
    title: "Which loop?",
    goal: "Send each problem to the loop that avoids repeats.",
    takeaway: "Order irrelevant: start index. Order matters: `used[]`. Items reusable: recurse with `i`. Repeated values: sort and skip twins.",
    rounds: 2,
    setup(rng, round) {
      const per = round + 1;
      const jobs = BINS.flatMap(([kind]) => shuffle(rng, JOBS.map((_, i) => i).filter((i) => JOBS[i][1] === kind)).slice(0, per));
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Drag each problem to a loop, or tap the problem and then the loop.",
    view(s) {
      return (
        `<div class="g-row">${s.todo.map((i) => box(JOBS[i][0], { drag: `job:${i}`, key: `job${i}`, cls: "wide" })).join("")}</div>` +
        `<div class="g-bins">${BINS.map(([kind, label]) =>
          bin(label, s.placed.filter((i) => JOBS[i][1] === kind).map((i) => box(JOBS[i][0], { key: `job${i}`, cls: "wide is-good" })).join(""), { drop: kind })).join("")}</div>`
      );
    },
    play(s, move) {
      const [job, kind] = move.split(">");
      const i = Number(job.split(":")[1]);
      if (JOBS[i][1] !== kind) return { ok: false, say: WHY[JOBS[i][1]][kind] };
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: GOOD[kind] };
    },
    best: (s) => `job:${s.todo[0]}>${JOBS[s.todo[0]][1]}`,
    hint: () => "Would [1, 2] and [2, 1] count as two answers? Can an item repeat? Do values repeat?",
    done: (s) => !s.todo.length,
  };

  // ---- 4. Skip twins at the same depth only --------------------------------
  const twins = {
    id: "twins",
    intro: {
      problem: "The list has repeated numbers, sorted so equal ones sit side by side. Two different paths can build the same subset.",
      job: "Click numbers to walk down, and record every different subset once. Click Un-choose to step back up.",
      why: "Real data repeats. Handling repeats keeps the answer clean and the search small.",
    },
    title: "Twins",
    goal: "List every different subset of a list with repeats.",
    takeaway: "After sorting, skip a value that equals the previous one at the same depth. Deeper down the second copy is still allowed.",
    code: `nums.sort()
for i in range(start, len(nums)):
    if i > start and nums[i] == nums[i - 1]:
        continue
    path.append(nums[i])
    backtrack(i + 1)
    path.pop()`,
    rounds: 3,
    setup: (rng, round) => walkSetup(rng, { dups: [[0, 1, 1], [0, 0, 1, 2], [0, 0, 1, 1]][round] }),
    prompt: () => "Record every different subset. The numbers are sorted already.",
    view: walkView,
    play: walkPlay,
    best: walkBest,
    hint: () => "A repeat of the sibling just before is a twin. Under a chosen copy, the next copy is fine.",
    done: walkDone,
  };

  // ---- 5. Prune with a call budget -----------------------------------------
  const prune = {
    id: "prune",
    intro: {
      problem: "You list every combination of a few numbers. Some choices can never fill all the slots, because too few numbers are left after them.",
      job: "Record every combination in as few calls as you can. Each number you click is one call, and a wasted call counts against you.",
      why: "Cutting a hopeless choice skips everything below it, which can save most of the search.",
    },
    title: "Cut dead ends",
    goal: "Find every combination in as few calls as possible.",
    takeaway: "Check a choice before you recurse. If too few numbers remain to fill the slots, the whole subtree is skipped for free.",
    code: `for num in range(start, n + 1):
    if n - num + 1 < k - len(path):
        break
    path.append(num)
    backtrack(num + 1)
    path.pop()`,
    rounds: 3,
    setup: (rng, round) => walkSetup(rng, { n: [4, 5, 5][round], k: [3, 2, 3][round], prune: true, auto: true }),
    prompt: (s) => `Record every combination of ${s.k} in at most ${s.limit} calls.`,
    view: walkView,
    play: walkPlay,
    best: walkBest,
    hint: () => "Count what is left. Can the remaining numbers fill every open slot?",
    done: walkDone,
  };

  // ---- 6. N-Queens ---------------------------------------------------------
  const clash = (qs, r, c) => {
    for (const [r2, c2] of qs) {
      if (c2 === c) return `Column ${c} already holds the queen at (${r2}, ${c2}).`;
      if (r2 - c2 === r - c) return `(${r}, ${c}) has r - c = ${r - c}, the same as the queen at (${r2}, ${c2}).`;
      if (r2 + c2 === r + c) return `(${r}, ${c}) has r + c = ${r + c}, the same as the queen at (${r2}, ${c2}).`;
    }
    return "";
  };
  const freeCols = (s) => {
    const r = s.qs.length;
    return Array.from({ length: s.n }, (_, c) => c).filter((c) => !clash(s.qs, r, c) && !(s.tried[r] || []).includes(c));
  };
  const queens = {
    id: "queens",
    intro: {
      problem: "A queen attacks along her row, column and both diagonals. Place one queen in each row so that none attacks another.",
      job: "Click a square in the marked row. If a row has no safe square, take back the last queen.",
      why: "Each square must be checked fast. Three small sets answer it in one lookup, so the search stays quick.",
    },
    title: "Queens",
    goal: "Place a queen in every row, none attacking another.",
    takeaway: "One queen per row, and three sets answer 'attacked?' in one lookup: columns, `r - c`, `r + c`. Un-choose removes all three.",
    code: `def safe(row, col):
    return (col not in cols
        and row - col not in diag
        and row + col not in anti)`,
    rounds: 3,
    setup(rng, round) {
      const n = [4, 5, 6][round];
      return { n, qs: [], tried: {}, seed: int(rng, 0, 99) };
    },
    prompt: (s) => (s.qs.length < s.n ? `Row ${s.qs.length}: place a queen. Nothing may attack it.` : "All queens placed."),
    view(s) {
      const set = (f) => (s.qs.length ? s.qs.map(([r, c]) => f(r, c)).sort((a, b) => a - b).join(", ") : "none");
      const rows = Array.from({ length: s.n }, (_, r) => Array.from({ length: s.n }, (_, c) => (s.qs.some(([r2, c2]) => r2 === r && c2 === c) ? "♛" : "")));
      return (
        grid(rows, {
          rowHead: rows.map((_, r) => `r${r}`), colHead: rows.map((_, c) => `c${c}`), corner: "",
          move: (r, c) => `q:${r}:${c}`,
          cls: (r, c) => (rows[r][c] ? "is-on" : r === s.qs.length ? "is-mark" : ""),
        }) +
        chips({ Cols: set((r, c) => c), "r - c": set((r, c) => r - c), "r + c": set((r, c) => r + c) }) +
        (s.qs.length && s.qs.length < s.n ? picks([{ label: "Take back the last queen", move: "back" }]) : "")
      );
    },
    play(s, move) {
      if (move === "back") {
        if (!s.qs.length) return { ok: false, say: "No queen to take back." };
        const free = freeCols(s);
        if (free.length) return { ok: false, say: `(${s.qs.length}, ${free[0]}) is still safe. Try it before you give up on this row.` };
        s.tried[s.qs.length] = [];
        const [r, c] = s.qs.pop();
        return { ok: true, say: `Removed (${r}, ${c}), with its column and both diagonals.` };
      }
      const [, rs, cs] = move.split(":");
      const [r, c] = [Number(rs), Number(cs)];
      if (r !== s.qs.length) return { ok: false, say: `One queen per row. Fill row ${s.qs.length} first.` };
      const why = clash(s.qs, r, c);
      if (why) return { ok: false, say: why };
      if ((s.tried[r] || []).includes(c)) return { ok: false, say: `You already tried (${r}, ${c}) and it led nowhere.` };
      (s.tried[r] ||= []).push(c);
      for (let k = r + 1; k < s.n; k++) delete s.tried[k];
      s.qs.push([r, c]);
      return { ok: true, say: s.qs.length < s.n && !freeCols(s).length ? `Placed. Row ${r + 1} has no safe square now.` : "Placed." };
    },
    best(s) {
      const free = freeCols(s);
      return free.length && s.qs.length < s.n ? `q:${s.qs.length}:${free[0]}` : "back";
    },
    hint: () => "Compare the square's column, r - c and r + c with the three sets.",
    done: (s) => s.qs.length === s.n,
  };

  // ---- 7. Click the buggy line --------------------------------------------
  const BUGS = [
    {
      src: `def subsets(nums):
    result, path = [], []
    def backtrack(start):
        result.append(path)
        for i in range(start, len(nums)):
            path.append(nums[i])
            backtrack(i + 1)
            path.pop()
    backtrack(0)
    return result`,
      out: "subsets([1, 2]) -> [[], [], [], []]", bad: 4,
      notes: { 5: "The loop is fine. Each answer exists at record time.", 7: "Exploring with i + 1 is right here." },
      fix: "That line stores the shared `path` itself, so later pops empty every saved answer. Record `path[:]`.",
    },
    {
      src: `def combine(n, k):
    result, path = [], []
    def backtrack(start):
        if len(path) == k:
            result.append(path[:])
            return
        for num in range(start, n + 1):
            path.append(num)
            return backtrack(num + 1)
            path.pop()
    backtrack(1)
    return result`,
      out: "combine(4, 2) -> [[1, 2]]", bad: 9,
      notes: { 6: "This return ends a finished answer. Right place for it.", 5: "A copy is right here." },
      fix: "That `return` leaves the loop after the first choice. Only the base case may return.",
    },
    {
      src: `def combine(n, k):
    result, path = [], []
    def backtrack(start):
        if len(path) == k:
            result.append(path[:])
            return
        for num in range(start, n + 1):
            path.append(num)
            backtrack(start + 1)
            path.pop()
    backtrack(1)
    return result`,
      out: "combine(3, 2) -> [[1, 2], [1, 3], [2, 2], [2, 3], [3, 2], [3, 3]]", bad: 9,
      notes: { 7: "Starting the loop at `start` is right.", 8: "Choosing num is right." },
      fix: "`start + 1` ignores which number you chose, so [2, 2] and [3, 2] appear. Recurse with `num + 1`.",
    },
    {
      src: `def subsets_dup(nums):
    nums.sort()
    result, path = [], []
    def backtrack(start):
        result.append(path[:])
        for i in range(start, len(nums)):
            if i > 0 and nums[i] == nums[i - 1]:
                continue
            path.append(nums[i])
            backtrack(i + 1)
            path.pop()
    backtrack(0)
    return result`,
      out: "subsets_dup([1, 2, 2]) -> [[], [1], [1, 2], [2]]", bad: 7,
      notes: { 2: "Sorting first is needed so twins sit together.", 8: "Skipping with continue is right." },
      fix: "`i > 0` also skips the second 2 below a chosen 2, so [1, 2, 2] and [2, 2] vanish. Use `i > start`.",
    },
    {
      src: `def combo_sum(cands, target):
    result, path = [], []
    def backtrack(start, remain):
        if remain == 0:
            result.append(path[:])
            return
        for i in range(start, len(cands)):
            if cands[i] > remain:
                break
            path.append(cands[i])
            backtrack(i, remain - cands[i])
            path.pop()
    backtrack(0, target)
    return result`,
      out: "combo_sum([6, 2, 3], 5) -> []   # expected [[2, 3]]", bad: 9,
      notes: { 8: "Testing whether the value is too big is right.", 11: "Recursing with i allows reuse, as asked." },
      fix: "`cands` is not sorted, so a big value does not mean later ones are big. Use `continue`, not `break`.",
    },
    {
      src: `def safe(row, col):
    return (col not in cols
        and row - col not in diag)

def place(row, col):
    cols.add(col)
    diag.add(row - col)
    anti.add(row + col)`,
      out: "Queens placed at (0, 2) and (1, 1): they attack along a diagonal.", bad: 3,
      notes: { 2: "The column test is right.", 8: "`anti` is recorded here, so the data is there." },
      fix: "`safe` never reads `anti`, so one diagonal direction goes unchecked. Test `row + col not in anti` too.",
    },
  ];
  const bughunt = {
    id: "bughunt",
    intro: {
      problem: "Each program should list every answer, but its output is wrong. Exactly one line causes it.",
      job: "Read the output, then click the line that causes it.",
      why: "Backtracking bugs look alike. Reading from the wrong output back to its cause is the quickest fix.",
    },
    title: "Bug hunt",
    goal: "Click the line that causes the wrong output.",
    takeaway: "Classic backtracking bugs: recording `path` not a copy, returning inside the loop, a wrong next start, a wrong twin test, `break` for `continue`.",
    rounds: 3,
    // Each round draws from its own pair of bugs, so a level never repeats one.
    setup: (rng, round) => ({ bug: round + 3 * int(rng, 0, 1), salt: int(rng, 0, 99), hit: false, wrong: [] }),
    prompt: () => "Read the output, then click the line that causes it.",
    view(s) {
      const bug = BUGS[s.bug];
      return (
        code(bug.src, { move: (n) => !s.hit && `line:${n}`, cls: (n) => (s.hit && n === bug.bad ? "is-good" : s.wrong.includes(n) ? "is-bad" : "") }) +
        box(bug.out, { cls: "wide is-bad" })
      );
    },
    play(s, move) {
      const bug = BUGS[s.bug];
      const n = Number(move.split(":")[1]);
      if (n === bug.bad) {
        s.hit = true;
        return { ok: true, say: bug.fix };
      }
      if (!s.wrong.includes(n)) s.wrong.push(n);
      return { ok: false, say: bug.notes[n] || `Line ${n} does its job. Follow the output back to its cause.` };
    },
    best: (s) => `line:${BUGS[s.bug].bad}`,
    hint: () => "Trace the smallest input in the output by hand.",
    done: (s) => s.hit,
  };

  LessonGames.add(12, {
    levels: [walk, undoLevel, tool, twins, prune, queens, bughunt],
    forge: [
      {
        completion: 0,
        brief: "List every n-bit string with no two adjacent 1s.",
        decoys: ["len(path) == n - 1", "path[-1] == '1'", "path.pop(0)", "result.pop()"],
        takeaway: "Guard the empty path before reading `path[-1]`, and always pop exactly what you appended.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "What is the 4th list appended to `result` for `nums = [1, 2, 3]`?",
        code: `def backtrack(start):
    result.append(path[:])
    for i in range(start, len(nums)):
        path.append(nums[i])
        backtrack(i + 1)
        path.pop()`,
        picks: ["[2]", "[1, 2, 3]", "[1, 3]", "[3]"], answer: 1,
        why: "Depth first: [], [1], [1, 2], then [1, 2, 3] before backing up.",
        miss: { 0: "[2] comes after the whole [1] branch.", 2: "[1, 3] waits until [1, 2, 3] is done." },
      },
      {
        check: 1,
        q: "Every combination of k numbers from 1..9 that sum to n, each used once. Which approach?",
        picks: ["A sliding window that grows across 1 to 9", "Backtracking with a start index and `i + 1`", "DP that counts the number of ways to reach n", "Binary search on the numbers for each sum"], answer: 1,
        why: "'Return every' means list them. A start index with `i + 1` uses each number once.",
        miss: { 0: "A window finds contiguous runs only.", 2: "Counting does not list the combinations." },
      },
      {
        check: 2,
        q: "A queen sits at row 2, column 0. Which square does it attack diagonally?",
        picks: ["(0, 0)", "(0, 2)", "(1, 2)", "(3, 2)"], answer: 1,
        why: "(2, 0) and (0, 2) both have r + c = 2.",
        miss: { 0: "(0, 0) only shares the column.", 2: "(1, 2) has r + c = 3 and r - c = -1.", 3: "(3, 2) has r + c = 5." },
      },
      {
        check: 3,
        q: "Why record `path[:]` and not `path`?",
        picks: ["A copy stays unchanged when later pops happen", "Slicing is faster than appending to the list", "It removes duplicate answers from the result", "It stops the recursion from looping forever"], answer: 0,
        why: "`path` is one shared list. A copy freezes the answer as it is now.",
        miss: { 1: "Speed is not the point.", 2: "Duplicates come from the choices, not from copying." },
      },
      {
        check: 4,
        q: "Subsets of 10 elements: how many `backtrack` calls are on the stack at most?",
        picks: ["1024", "11", "3,628,800", "1"], answer: 1,
        why: "One frame per level of the current path: at most n + 1. The 2^n calls do not coexist.",
        miss: { 0: "2^10 is the total number of calls over time.", 2: "That is 10!, permutations." },
      },
      {
        check: 5,
        q: "How do you choose between a start index and `used[]`?",
        picks: ["Do [1, 2] and [2, 1] count as two answers?", "Is the input already sorted, smallest first?", "Is the input smaller than ten numbers?", "Is the final answer a list of lists?"], answer: 0,
        why: "Order irrelevant: start index. Order is the answer: `used[]`.",
        miss: { 1: "Sorting matters only for skipping twins.", 3: "Both produce lists of lists." },
      },
    ],
  });
})();
