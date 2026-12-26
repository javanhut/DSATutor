// Chapter 1, Start Here: Big O and the first O(n^2) algorithm. Levels follow
// docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, grid, picks, chips, code, box, bin, ask } = LessonGames.kit;

  const fmt = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  // Big numbers as 1.2×10^10 so the size reads at a glance.
  const big = (x) => {
    if (x < 100000) return fmt(x);
    const e = Math.floor(Math.log10(x));
    const m = Math.round((x / 10 ** e) * 10) / 10;
    return `${m === 1 ? "" : `${m}×`}10^${e}`;
  };
  const halvings = (n) => {
    let c = 0;
    for (let m = n; m > 1; m = Math.floor(m / 2)) c++;
    return c;
  };

  // ---- 1. Predict how the work grows ----------------------------------------
  const LOOPS = {
    once: {
      src: "for x in nums:\n    total += x",
      steps: (n) => n,
      why: (n) => `One pass over ${n} items.`,
      grew: "Twice the items, twice the steps.",
    },
    twice: {
      src: "for x in nums:\n    total += x\nfor x in nums:\n    top = max(top, x)",
      steps: (n) => 2 * n,
      why: (n) => `Two passes, ${n} items each.`,
      grew: "Two passes in a row still double with n.",
    },
    fixed: {
      src: "for c in range(26):\n    seen[c] = False\nfor x in nums:\n    total += x",
      steps: (n) => 26 + n,
      why: (n) => `The 26 never changes, plus a pass over ${n}.`,
      grew: "Only the n part doubles. The 26 is a one-off.",
    },
    nested: {
      src: "for a in nums:\n    for b in nums:\n        pairs += 1",
      steps: (n) => n * n,
      why: (n) => `The outer loop runs ${n} times, each with ${n} inner steps.`,
      grew: "Twice the items, four times the steps.",
    },
    half: {
      src: "m = len(nums)\nwhile m > 1:\n    m //= 2",
      steps: halvings,
      why: (n) => `${n} can be halved only so many times before 1.`,
      grew: "Doubling n adds just one step.",
    },
    tri: {
      src: "for i in range(len(nums)):\n    for j in range(i + 1, len(nums)):\n        pairs += 1",
      steps: (n) => (n * (n - 1)) / 2,
      why: (n) => `Pass i starts after i, so the inner loops shrink: ${n - 1}, ${n - 2}, ... down to 1.`,
      grew: "About four times the steps: pairs grow like n squared.",
    },
  };
  const LOOP_POOLS = [
    { kinds: ["once", "twice", "fixed"], ns: [4, 6, 8, 10] },
    { kinds: ["nested", "half"], ns: [4, 8, 16] },
    { kinds: ["tri", "nested", "half"], ns: [4, 6, 8, 16] },
  ];
  const doubleIt = {
    id: "double",
    intro: {
      problem: "Code takes some steps for a list of n items. Double the list and the steps may double, quadruple or barely change. The way they grow is called Big O.",
      job: "Read the code, type how many steps it takes at double the size, then watch it run.",
      why: "How steps grow decides whether a program still works on a million items.",
    },
    title: "Double it",
    goal: "Predict the work when the input doubles, then watch it run.",
    takeaway: "Big O is how the work grows when n does: ×2 for a pass, ×4 for nested loops, +1 for halving, ×1 for a constant.",
    rounds: 3,
    setup(rng, round) {
      const pool = LOOP_POOLS[round];
      return { kind: pick(rng, pool.kinds), n: pick(rng, pool.ns), shown: 0, finished: false, started: false };
    },
    prompt(s) {
      const L = LOOPS[s.kind];
      return `\`nums\` has ${s.n} items and this took **${fmt(L.steps(s.n))}** steps. How many steps with ${2 * s.n} items?`;
    },
    view(s) {
      const L = LOOPS[s.kind];
      const [a, b] = [L.steps(s.n), L.steps(2 * s.n)];
      const bar = (label, v) =>
        `<div style="display:flex;align-items:center;gap:10px;width:100%;max-width:520px"><b style="width:5.2em;font:500 14px var(--mono)">${label}</b><div style="flex:1;height:22px;border-radius:6px;background:var(--panel-alt)"><div style="width:${Math.max(1, Math.round((v / b) * 100))}%;height:100%;border-radius:6px;background:var(--accent)"></div></div><span style="width:3.6em;font:500 14px var(--mono)">${fmt(v)}</span></div>`;
      return (
        code(L.src) +
        (s.started ? bar(`n = ${s.n}`, a) + bar(`n = ${2 * s.n}`, s.shown) : ask("total", `Steps at ${2 * s.n}:`))
      );
    },
    play(s, move) {
      const L = LOOPS[s.kind];
      const guess = Number(move.split("=")[1].replace(/[,\s]/g, ""));
      const [a, b] = [L.steps(s.n), L.steps(2 * s.n)];
      if (!Number.isFinite(guess) || move.split("=")[1].trim() === "") return { ok: false, say: "Type a number of steps." };
      if (guess !== b) {
        const lead = guess === 2 * a ? "Doubling the count only works if the work grows with n. " : guess === a ? "Same count only works if n doesn't matter. " : "";
        return { ok: false, say: `${lead}Run it in your head with ${2 * s.n}: ${L.why(2 * s.n)}` };
      }
      s.started = true;
      return { ok: true, run: true, say: `Yes, ${fmt(b)}.` };
    },
    best: (s) => `total=${LOOPS[s.kind].steps(2 * s.n)}`,
    hint: () => "Trace the loops with the bigger n. Don't scale the old number.",
    tick(s) {
      const b = LOOPS[s.kind].steps(2 * s.n);
      s.shown = Math.min(b, s.shown + Math.max(1, Math.ceil(b / 8)));
      if (s.shown < b) return true;
      s.finished = true;
      return false;
    },
    after: (s) => LOOPS[s.kind].grew,
    done: (s) => s.finished,
  };

  // ---- 2. Find the line that dominates ---------------------------------------
  // Each line is [text, how many times it runs for this n].
  const POOLS = [
    {
      ns: [1000, 2000, 5000],
      cases: [
        (n) => [["total = 0", 1], ["for x in nums:", n], ["    total += x", n], ["for i in range(n):", n], ["    for j in range(n):", n * n], ["        pairs += 1", n * n]],
        (n) => [["best = 0", 1], ["for i in range(n):", n], ["    for j in range(n):", n * n], ["        best += 1", n * n], ["for k in range(n):", n], ["    best -= 1", n]],
        // The deepest line is not the busiest here.
        (n) => [["for i in range(n):", n], ["    for j in range(n):", n * n], ["        total += 1", n * n], ["for a in range(3):", 3], ["    for b in range(3):", 9], ["        for c in range(3):", 27], ["            fixed += 1", 27]],
      ],
    },
    {
      ns: [1000, 2000, 5000],
      cases: [
        (n) => [["for w in words:", n], ["    for k in range(26):", 26 * n], ["        tally[k] += 1", 26 * n], ["for i in range(n):", n], ["    top = max(top, i)", n]],
        (n) => [["for i in range(n):", n], ["    for k in range(3):", 3 * n], ["        hits += 1", 3 * n], ["for j in range(n):", n], ["    for m in range(n):", n * n], ["        total += 1", n * n]],
      ],
    },
    {
      ns: [1024, 2048, 4096],
      cases: [
        (n) => [["for i in range(n):", n], ["    m = n", n], ["    while m > 1:", n * halvings(n)], ["        m //= 2", n * halvings(n)], ["for j in range(n):", n], ["    total += j", n]],
        (n) => [["for i in range(n):", n], ["    for j in range(i, n):", (n * (n + 1)) / 2], ["        count += 1", (n * (n + 1)) / 2], ["for k in range(n):", n], ["    m = k", n], ["    while m > 1:", n * halvings(n)], ["        m //= 2", n * halvings(n)]],
      ],
    },
  ];
  const linesOf = (s) => POOLS[s.round].cases[s.which](s.n);
  const dominant = {
    id: "dominant",
    intro: {
      problem: "A line inside a loop runs once per trip. A loop inside a loop multiplies the trips. Here `n` is the size of the list.",
      job: "Click the line that runs the most times.",
      why: "The busiest line sets the speed of the whole program. The rest hardly matter.",
    },
    title: "Hot line",
    goal: "Find the line that decides how slow the code is.",
    takeaway: "Add what runs in sequence, multiply what nests, then keep only the biggest term. A loop over a fixed 26 is not n.",
    code: `for x in nums:           # n
    total += x           # n
for i in range(n):       # n ...
    for j in range(n):   # ... times n
        pairs += 1       # n * n: this decides it`,
    rounds: 3,
    setup(rng, round) {
      const pool = POOLS[round];
      return { round, which: int(rng, 0, pool.cases.length - 1), n: pick(rng, pool.ns), found: 0, tried: [] };
    },
    prompt: (s) => `\`n\` is ${fmt(s.n)}. Click the line that runs the most times.`,
    view(s) {
      const src = linesOf(s).map((l) => l[0]).join("\n");
      return code(src, { move: (n) => !s.found && `line:${n}`, cls: (n) => (n === s.found ? "is-good" : s.tried.includes(n) ? "is-dim" : "") });
    },
    play(s, move) {
      const lines = linesOf(s);
      const k = Number(move.split(":")[1]);
      const top = Math.max(...lines.map((l) => l[1]));
      const count = lines[k - 1][1];
      if (count !== top) {
        if (!s.tried.includes(k)) s.tried.push(k);
        const sev = count === 1 ? "once" : `${big(count)} times`;
        return { ok: false, say: `That runs ${sev}. Another line runs ${big(top)} times.` };
      }
      s.found = k;
      return { ok: true, say: `${big(count)} runs. Everything else is small beside it.` };
    },
    best(s) {
      const lines = linesOf(s);
      const top = Math.max(...lines.map((l) => l[1]));
      return `line:${lines.findIndex((l) => l[1] === top) + 1}`;
    },
    hint: () => "Multiply the loops around a line. Is a loop really over n?",
    done: (s) => !!s.found,
  };

  // ---- 3. Does it fit the time limit? ---------------------------------------
  const BUDGET = 1e8;
  const SHAPES = [
    ["O(n)", (n) => n, [100000, 1000000, 10000000, 1000000000]],
    ["O(n log n)", (n) => n * Math.log2(n), [100000, 1000000, 100000000]],
    ["O(n²)", (n) => n * n, [1000, 5000, 100000, 1000000]],
    ["O(n³)", (n) => n ** 3, [100, 300, 2000]],
    ["O(2^n)", (n) => 2 ** n, [20, 40, 60]],
  ];
  // Jobs close to the budget are left out: the point is the order of magnitude.
  const JOBS = SHAPES.flatMap(([name, f, ns]) => ns.map((n) => ({ name, n, steps: f(n) }))).filter((j) => j.steps < BUDGET / 3 || j.steps > BUDGET * 3);
  const limit = {
    id: "limit",
    intro: {
      problem: "A program that takes more than about 100,000,000 simple steps is too slow. Each card is a plan with its input size, n.",
      job: "Estimate each plan's steps, then drag it to Finishes in time or Too slow.",
      why: "Checking the size before you write code saves you from plans that can never finish.",
    },
    title: "Time limit",
    goal: "Send each plan to the right side of the time limit.",
    takeaway: "Python does about 10^8 simple steps in the time limit. Read n, work out the steps, and rule plans out before coding.",
    rounds: 3,
    setup(rng, round) {
      const fast = shuffle(rng, JOBS.filter((j) => j.steps < BUDGET));
      const slow = shuffle(rng, JOBS.filter((j) => j.steps > BUDGET));
      const k = round + 2;
      const take = shuffle(rng, [...fast.slice(0, k), ...slow.slice(0, k + (round % 2))]).map((j) => ({ name: j.name, n: j.n }));
      return { todo: take, placed: [] };
    },
    prompt: () => "The limit is about **10^8** steps. Drag each plan to a side.",
    view(s) {
      const label = (j) => `${j.name} · n = ${fmt(j.n)}`;
      const key = (j) => `job${j.name}${j.n}`;
      const placed = (side) =>
        s.placed.filter((p) => p.side === side).map((p) => box(label(p.job), { key: key(p.job), cls: "wide is-good" })).join("");
      return (
        `<div class="g-row">${s.todo.map((j, k) => box(label(j), { drag: `job:${k}`, key: key(j), cls: "wide" })).join("")}</div>` +
        `<div class="g-bins">${bin("Finishes in time", placed("fast"), { drop: "fast" })}${bin("Too slow", placed("slow"), { drop: "slow" })}</div>`
      );
    },
    play(s, move) {
      const [from, side] = move.split(">");
      const k = Number(from.split(":")[1]);
      const j = s.todo[k];
      const shape = SHAPES.find((x) => x[0] === j.name);
      const steps = shape[1](j.n);
      const fits = steps < BUDGET;
      if (fits !== (side === "fast")) {
        return { ok: false, say: fits ? `${j.name} at n = ${fmt(j.n)} is only about ${big(steps)} steps. That fits.` : `${j.name} at n = ${fmt(j.n)} is about ${big(steps)} steps, far past 10^8.` };
      }
      s.todo.splice(k, 1);
      s.placed.push({ job: j, side });
      return { ok: true, say: `About ${big(steps)} steps.` };
    },
    best(s) {
      const j = s.todo[0];
      const steps = SHAPES.find((x) => x[0] === j.name)[1](j.n);
      return `job:0>${steps < BUDGET ? "fast" : "slow"}`;
    },
    hint: () => "Plug n into the formula. Is it under 100,000,000?",
    done: (s) => !s.todo.length,
  };

  // ---- 4. Which lines need extra memory? ------------------------------------
  // [text, grows?, why]. `$` is replaced by the list's name.
  const MEMORY = [
    [
      [
        ["def best_of($):", 0, ""],
        ["    n = len($)", 0, "One number, however long the list is."],
        ["    lo, hi = 0, n - 1", 0, "Two numbers."],
        ["    ordered = sorted($)", 1, "A sorted copy holds every item."],
        ["    return ordered[-1]", 0, "One value."],
      ],
      [
        ["def total($):", 0, ""],
        ["    s = 0", 0, "One number."],
        ["    for x in $:", 0, "One loop variable."],
        ["        s += x", 0, "Still one number."],
        ["    mirror = $[::-1]", 1, "A reversed copy holds every item."],
        ["    return s, mirror[0]", 0, "Just returns values."],
      ],
    ],
    [
      [
        ["def has_dup($):", 0, ""],
        ["    seen = set()", 0, "Empty to start. The add below fills it."],
        ["    for x in $:", 0, "One loop variable."],
        ["        if x in seen: return True", 0, "A lookup stores nothing."],
        ["        seen.add(x)", 1, "The set gains one value per step."],
        ["    return False", 0, ""],
      ],
      [
        ["def depth($, i):", 0, ""],
        ["    if i == len($):", 0, "A comparison stores nothing."],
        ["        return 0", 0, "One value."],
        ["    return 1 + depth($, i + 1)", 1, "Each pending call keeps a frame: n deep."],
      ],
    ],
    [
      [
        ["def pairs($):", 0, ""],
        ["    out = []", 0, "Empty to start."],
        ["    for a in $:", 0, "One loop variable."],
        ["        for b in $:", 0, "One loop variable."],
        ["            out.append((a, b))", 1, "n times n pairs are stored."],
        ["    first = $[0]", 0, "One value."],
        ["    rest = $[1:]", 1, "A slice copies n - 1 items."],
        ["    return out, rest", 0, ""],
      ],
      [
        ["def flip($):", 0, ""],
        ["    lo, hi = 0, len($) - 1", 0, "Two numbers."],
        ["    while lo < hi:", 0, "A comparison."],
        ["        $[lo], $[hi] = $[hi], $[lo]", 0, "Swaps inside the list. Nothing new is made."],
        ["        lo += 1; hi -= 1", 0, "Two numbers change."],
        ["    table = [0] * len($)", 1, "A new list with n slots."],
        ["    return $, table", 0, ""],
      ],
    ],
  ];
  const memLines = (s) => MEMORY[s.round][s.which];
  const grower = (s) => memLines(s).map((l, i) => (l[1] ? i + 1 : 0)).filter(Boolean);
  const space = {
    id: "space",
    intro: {
      problem: "Code also uses memory. Some lines need the same memory however long the list is. Others need more as it grows.",
      job: "Click every line that needs more memory when the list gets longer.",
      why: "Many problems limit memory. Spotting the greedy lines lets you avoid them.",
    },
    title: "Memory audit",
    goal: "Find the lines whose memory grows with the list.",
    takeaway: "Count what the code builds: a few variables are O(1); a copy, a set that fills up, or n pending calls is O(n).",
    code: `def reverse_in_place(nums):   # O(1) extra
    left, right = 0, len(nums) - 1
    while left < right:
        nums[left], nums[right] = nums[right], nums[left]
        left += 1
        right -= 1`,
    rounds: 3,
    setup(rng, round) {
      return { round, which: int(rng, 0, 1), name: pick(rng, ["nums", "data", "items"]), found: [], tried: [] };
    },
    prompt: (s) => `Click each line that needs more memory as \`${s.name}\` gets longer. ${grower(s).length - s.found.length} left.`,
    view(s) {
      const src = memLines(s).map((l) => l[0].replace(/\$/g, s.name)).join("\n");
      return code(src, {
        move: (n) => !s.found.includes(n) && n > 1 && `line:${n}`,
        cls: (n) => (s.found.includes(n) ? "is-good" : s.tried.includes(n) ? "is-dim" : ""),
      });
    },
    play(s, move) {
      const k = Number(move.split(":")[1]);
      const [, grows, why] = memLines(s)[k - 1];
      if (!grows) {
        if (!s.tried.includes(k)) s.tried.push(k);
        return { ok: false, say: why || "That line stores nothing new." };
      }
      s.found.push(k);
      return { ok: true, say: why };
    },
    best: (s) => `line:${grower(s).find((n) => !s.found.includes(n))}`,
    hint: () => "Look for a copy, a slice, a set being filled, or recursion.",
    done: (s) => grower(s).every((n) => s.found.includes(n)),
  };

  // ---- 5. Brute force, then find the wasted work ------------------------------
  const jumpKey = (i, j) => `${i},${j}`;
  // The sorted numbers on a line, to scale, with an arc over each measured pair.
  function numberLine(s) {
    const x = (i) => 24 + (s.nums[i] / 40) * 352;
    const arc = (i, j, colour, dash) => {
      const rise = 22 + (x(j) - x(i)) * 0.32;
      const mid = (x(i) + x(j)) / 2;
      return `<path d="M${x(i)} 128 Q${mid} ${128 - rise * 2} ${x(j)} 128" fill="none" stroke="${colour}" stroke-width="2.5"${dash ? ' stroke-dasharray="6 5"' : ""}/><text x="${mid}" y="${118 - rise}">${s.nums[j] - s.nums[i]}</text>`;
    };
    const dots = s.nums
      .map((v, i) => `<g class="g-node ${i === s.from ? "is-on" : ""}" data-move="dot:${i}" tabindex="0" role="button" aria-label="number ${v}"><circle cx="${x(i)}" cy="140" r="13"/><text x="${x(i)}" y="140">${v}</text></g>`)
      .join("");
    return `<svg class="g-graph" style="min-width:0" viewBox="0 0 400 170"><line x1="10" y1="140" x2="390" y2="140" stroke="var(--border-light)" stroke-width="2"/>${s.hit.map((h) => arc(...h.split(",").map(Number), "var(--accent-2)")).join("")}${s.bad ? arc(...s.bad, "var(--error)", true) : ""}${dots}</svg>`;
  }

  const neighbours = {
    id: "neighbours",
    intro: {
      problem: "Which two numbers are closest together? The gap between two numbers is how far apart they are: 3 and 9 have a gap of 6.",
      job: "Click two numbers to measure their gap. You get only a few checks, so spend them where the smallest gap could be.",
      why: "1,000 numbers make 499,500 pairs. A program that knows which pairs can't win needs only 999 checks.",
    },
    title: "Closest pair",
    goal: "Find the smallest gap without measuring every pair.",
    takeaway: "In sorted order, the closest two are always side by side. That's n - 1 checks instead of n(n-1)/2.",
    code: `nums.sort()
best = min(nums[i + 1] - nums[i]
           for i in range(len(nums) - 1))`,
    rounds: 3,
    setup(rng, round) {
      const n = [4, 5, 6][round];
      let nums;
      // Dots closer than 3 would overlap on the line.
      do nums = distinct(rng, n, 1, 40).sort((a, b) => a - b);
      while (nums.some((v, i) => i && v - nums[i - 1] < 3));
      const ordered = round < 2;
      if (!ordered) {
        const inOrder = nums;
        do nums = shuffle(rng, inOrder);
        while (nums.every((v, i) => v === inOrder[i]));
      }
      return { nums, ordered, hit: [], from: null, bad: null };
    },
    prompt(s) {
      if (!s.ordered) return "The numbers arrive jumbled. What do you do before measuring?";
      const left = s.nums.length - 1 - s.hit.length;
      if (!left) return "No pair you skipped can beat your best.";
      if (s.from !== null) return `Measure from **${s.nums[s.from]}** to which number?`;
      return `**${left}** ${left === 1 ? "check" : "checks"} left. Click two numbers to measure their gap.`;
    },
    view(s) {
      if (!s.ordered) return cells(s.nums) + picks([{ label: "Measure side-by-side numbers now", move: "asis" }, { label: "Sort them first", move: "sort" }]);
      const n = s.nums.length;
      const gaps = s.hit.map((h) => h.split(",").map(Number)).map(([i, j]) => s.nums[j] - s.nums[i]);
      return numberLine(s) + chips({ "Smallest gap so far": gaps.length ? Math.min(...gaps) : "–", "Pairs measured": `${s.hit.length} of ${(n * (n - 1)) / 2}` });
    },
    play(s, move) {
      s.bad = null;
      if (move === "asis") {
        const order = [...s.nums].sort((a, b) => a - b);
        const i = order.findIndex((v, k) => k && Math.abs(s.nums.indexOf(v) - s.nums.indexOf(order[k - 1])) > 1);
        return i < 0
          ? { ok: false, say: "It would work for this list by luck. Jumbled lists usually hide close numbers far apart." }
          : { ok: false, say: `${order[i - 1]} and ${order[i]} are close in value but not side by side here. You'd never measure them.` };
      }
      if (move === "sort") {
        s.nums = [...s.nums].sort((a, b) => a - b);
        s.ordered = true;
        return { ok: true, say: "In order, close values end up side by side." };
      }
      const k = Number(move.split(":")[1]);
      if (s.from === null || s.from === k) {
        s.from = s.from === k ? null : k;
        return { ok: true };
      }
      const [i, j] = [Math.min(s.from, k), Math.max(s.from, k)];
      s.from = null;
      const [a, b, m] = [s.nums[i], s.nums[j], s.nums[i + 1]];
      if (j > i + 1) {
        s.bad = [i, j];
        return { ok: false, say: `${a} to ${b} is ${b - a}, but it passes ${m}. Stopping there is only ${m - a}, so this pair can't be the closest.` };
      }
      if (s.hit.includes(jumpKey(i, j))) return { ok: true, say: "You already measured that one." };
      s.hit.push(jumpKey(i, j));
      return { ok: true, say: `${a} to ${b}: a gap of ${b - a}. Nothing sits between them, so it had to be checked.` };
    },
    best(s) {
      if (!s.ordered) return "sort";
      const todo = s.nums.map((_, i) => i).filter((i) => i < s.nums.length - 1 && !s.hit.includes(jumpKey(i, i + 1)));
      if (s.from === null) return `dot:${todo[0]}`;
      if (todo.includes(s.from)) return `dot:${s.from + 1}`;
      return `dot:${todo.includes(s.from - 1) ? s.from - 1 : s.from}`;
    },
    hint: (s) => (s.ordered ? "If a jump passes over another number, is it ever the shortest?" : "Where do close numbers sit once a list is in order?"),
    done: (s) => s.ordered && s.hit.length === s.nums.length - 1,
  };

  // ---- 6. Selection sort by hand ------------------------------------------
  const selection = {
    id: "selection",
    intro: {
      problem: "Selection sort puts a list in order. Each pass finds the smallest value in the unsorted part and moves it to the front.",
      job: "Click the smallest unsorted value on every pass. At the end, count the comparisons.",
      why: "Counting the steps of a simple sort shows where n squared comes from.",
    },
    title: "Selection sort",
    goal: "Sort by picking the smallest of the rest, pass after pass.",
    takeaway: "Each pass scans less, n-1 then n-2 down to 1, so about n²/2 comparisons. The sorted part never moves again.",
    code: `for i in range(n - 1):
    smallest = i
    for j in range(i + 1, n):
        if nums[j] < nums[smallest]:
            smallest = j
    nums[i], nums[smallest] = nums[smallest], nums[i]`,
    rounds: 3,
    setup(rng, round) {
      const n = [4, 5, 6][round];
      const sortedNums = distinct(rng, n, 1, 30).sort((a, b) => a - b);
      let nums;
      do nums = shuffle(rng, sortedNums);
      while (nums.every((v, i) => v === sortedNums[i]));
      return { nums, i: 0, solved: false, passed: false };
    },
    prompt(s) {
      return s.passed
        ? "Sorted. Each pass compared the smallest so far with every value after it. How many comparisons in all?"
        : `Pass ${s.i + 1}. Click the smallest value in the unsorted part.`;
    },
    view(s) {
      const n = s.nums.length;
      return (
        cells(s.nums, {
          index: true,
          cls: (k) => (k < s.i || s.passed ? "is-good" : k === s.i ? "is-mark" : ""),
          move: (k) => !s.passed && k >= s.i && `min:${k}`,
          title: (k) => `${s.nums[k]} at position ${k}`,
          tag: (k) => (!s.passed && k === s.i ? "next slot" : ""),
        }) + (s.passed ? ask("total", "Comparisons:") : chips({ "Passes left": n - 1 - s.i }))
      );
    },
    play(s, move) {
      const n = s.nums.length;
      if (move.startsWith("total=")) {
        if (!s.passed) return { ok: false, say: "Finish sorting first." };
        const guess = Number(move.split("=")[1].replace(/[,\s]/g, ""));
        if (guess === (n * (n - 1)) / 2) { s.solved = true; return { ok: true, say: `${n - 1} + ${n - 2} + ... + 1 = ${guess}. That's about n²/2.` }; }
        if (!Number.isFinite(guess) || move.split("=")[1].trim() === "") return { ok: false, say: "Type a number." };
        const parts = Array.from({ length: n - 1 }, (_, k) => n - 1 - k).join(" + ");
        return { ok: false, say: guess === n * n ? `Pass 1 doesn't compare a value with itself. Add up the scans: ${parts}.` : `Add up each pass's scan: ${parts}.` };
      }
      if (s.passed) return { ok: false, say: "Already sorted. Count the comparisons." };
      const k = Number(move.split(":")[1]);
      const rest = s.nums.slice(s.i);
      const low = Math.min(...rest);
      if (s.nums[k] !== low) {
        const left = s.nums[k] > low ? `${low} is smaller and still unsorted.` : "";
        return { ok: false, say: `${s.nums[k]} isn't the smallest left. ${left}` };
      }
      const scans = n - 1 - s.i;
      [s.nums[s.i], s.nums[k]] = [s.nums[k], s.nums[s.i]];
      s.i++;
      if (s.i >= n - 1) s.passed = true;
      return { ok: true, say: `${low} goes to slot ${s.i - 1}. That scan made ${scans} comparison${scans === 1 ? "" : "s"}.` };
    },
    best(s) {
      const n = s.nums.length;
      if (s.passed) return `total=${(n * (n - 1)) / 2}`;
      const low = Math.min(...s.nums.slice(s.i));
      return `min:${s.nums.indexOf(low, s.i)}`;
    },
    hint: (s) => (s.passed ? "Each scan compares against every value after it." : "Only look at the part after the sorted prefix."),
    done: (s) => s.solved,
  };

  // ---- 7. Name the growth ----------------------------------------------------
  const CLASSES = [["one", "O(1)"], ["log", "O(log n)"], ["lin", "O(n)"], ["nlog", "O(n log n)"], ["sq", "O(n²)"]];
  // [text, class, the part that decides it]
  const EXPRS = [
    ["100", "one", "a fixed number"],
    ["26 + 4", "one", "a fixed number"],
    ["halve n until 1", "log", "log n"],
    ["log n + 20", "log", "log n"],
    ["3n + 100 log n + 7", "lin", "3n"],
    ["n / 2", "lin", "n / 2"],
    ["26n", "lin", "26n"],
    ["n + n", "lin", "2n"],
    ["n log n + n", "nlog", "n log n"],
    ["10 n log n", "nlog", "10 n log n"],
    ["n² + 5n", "sq", "n²"],
    ["n(n - 1) / 2", "sq", "n² / 2"],
    ["3n² + 1000n", "sq", "3n²"],
  ];
  const growth = {
    id: "growth",
    intro: {
      problem: "Big O keeps only the part of a step count that grows fastest, and drops constant factors. Each card is an exact count of steps.",
      job: "Drag each card to the class it belongs to.",
      why: "Programs are compared by their class, not by exact counts that change with the machine.",
    },
    title: "Name the growth",
    goal: "Sort each step count into its Big O class.",
    takeaway: "Keep the fastest-growing part and drop constants and smaller parts. 3n + 100 log n + 7 is just O(n).",
    rounds: 3,
    setup(rng, round) {
      const per = [["one", "lin", "sq"], ["one", "log", "lin", "nlog", "sq"], ["lin", "lin", "nlog", "nlog", "sq", "sq", "log"]][round];
      const used = new Set();
      const jobs = per.map((kind) => {
        const opts = EXPRS.map((e, i) => i).filter((i) => EXPRS[i][1] === kind && !used.has(i));
        const i = pick(rng, opts);
        used.add(i);
        return i;
      });
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Which class is each count? Drag it over.",
    view(s) {
      const card = (i, cls) => box(EXPRS[i][0], { drag: cls ? "" : `e:${i}`, key: `e${i}`, cls: `wide ${cls}` });
      return (
        `<div class="g-row">${s.todo.map((i) => card(i, "")).join("")}</div>` +
        `<div class="g-bins">${CLASSES.map(([k, label]) => bin(label, s.placed.filter((i) => EXPRS[i][1] === k).map((i) => card(i, "is-good")).join(""), { drop: k })).join("")}</div>`
      );
    },
    play(s, move) {
      const [from, k] = move.split(">");
      const i = Number(from.split(":")[1]);
      const [text, want, part] = EXPRS[i];
      if (want !== k) {
        const order = CLASSES.map((c) => c[0]);
        const label = CLASSES.find((c) => c[0] === k)[1];
        return {
          ok: false,
          say: order.indexOf(k) < order.indexOf(want) ? `The biggest part, ${part}, grows faster than ${label}.` : `Nothing in ${text} grows that fast. Its biggest part is ${part}.`,
        };
      }
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: `${text} is ${CLASSES.find((c) => c[0] === k)[1]}: ${part} decides.` };
    },
    best: (s) => `e:${s.todo[0]}>${EXPRS[s.todo[0]][1]}`,
    hint: () => "Find the part that grows fastest. Ignore its constant.",
    done: (s) => !s.todo.length,
  };

  // ---- 8. What to do next -----------------------------------------------------
  const HABITS = [
    ["I do not get what the task wants", "example", "A small example shows what is really asked."],
    ["The sample output makes no sense", "example", "Work one by hand before any code."],
    ["No idea how to start", "brute", "The slowest correct version is a start and a checker."],
    ["I need a baseline to test against", "brute", "A slow, obvious answer checks the fast one."],
    ["It works but takes 10^10 steps", "waste", "Find what it repeats, then remove that."],
    ["It re-adds the same numbers every time", "waste", "Repeated work is what a better idea removes."],
    ["It passes the samples. Could the list be empty?", "edge", "Empty, single, equal and extreme inputs break code."],
    ["It fails when all numbers are equal", "edge", "That is an edge case. Add it to your tests."],
    ["Stuck for five minutes on a practice problem", "hint", "One hint, then think. Struggling a little makes it stick."],
    ["I solved this last week and may have forgotten", "review", "Coming back after a gap strengthens memory."],
  ];
  const STEPS = [["example", "Try an example"], ["brute", "Brute force"], ["waste", "Cut the waste"], ["edge", "Test the edges"], ["hint", "Take one hint"], ["review", "Review later"]];
  const habits = {
    id: "habits",
    intro: {
      problem: "Good problem solvers follow a loop: try an example, write brute force, cut its waste, then test the edges. When stuck, they take one hint or return later.",
      job: "Drag each situation to the step that helps most.",
      why: "A fixed routine beats staring at a blank screen. It is how this app teaches you too.",
    },
    title: "What next?",
    goal: "Match each situation to the best next step.",
    takeaway: "Example, then brute force, then cut the waste, then edges. Stuck: one hint. Fading: review.",
    rounds: 2,
    setup(rng, round) {
      const jobs = STEPS.flatMap(([k]) => {
        const all = HABITS.map((_, i) => i).filter((i) => HABITS[i][1] === k);
        return [all[round % all.length]];
      });
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Drag each situation to the step that fits.",
    view(s) {
      return (
        `<div class="g-row">${s.todo.map((i) => box(HABITS[i][0], { drag: `h:${i}`, key: `h${i}`, cls: "wide" })).join("")}</div>` +
        `<div class="g-bins">${STEPS.map(([k, label]) => bin(label, s.placed.filter((i) => HABITS[i][1] === k).map((i) => box(HABITS[i][0], { key: `h${i}`, cls: "wide is-good" })).join(""), { drop: k })).join("")}</div>`
      );
    },
    play(s, move) {
      const [from, k] = move.split(">");
      const i = Number(from.split(":")[1]);
      if (HABITS[i][1] !== k) return { ok: false, say: "That step doesn't fix this. What is the problem here?" };
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: HABITS[i][2] };
    },
    best: (s) => `h:${s.todo[0]}>${HABITS[s.todo[0]][1]}`,
    hint: () => "What is wrong or missing: understanding, a baseline, speed, safety, or memory?",
    done: (s) => !s.todo.length,
  };

  LessonGames.add(1, {
    levels: [habits, neighbours, doubleIt, dominant, growth, limit, space, selection],
    forge: [
      {
        completion: 0,
        brief: "Scan only the unsorted part, then swap once per pass.",
        decoys: ["0", "nums[i]", "nums[i], nums[smallest]"],
        also: [{ blanks: [1], tile: "smallest", say: "That runs, because `smallest` is `i` here. But it compares a value with itself first. Which start skips that?" }],
        takeaway: "Scan from i + 1, track the smallest so far, swap once.",
      },
      {
        completion: 1,
        brief: "Return the largest gap between neighbours once the list is sorted.",
        decoys: ["nums.sort()", "ordered[i] - ordered[0]", "abs(nums[i] - nums[i - 1])"],
        takeaway: "Sort, then only neighbours matter: the recipe's waste-removal step.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "What is the running time of this loop?",
        code: "total = 0\nfor i in range(n):\n    for j in range(i, n):\n        total += 1",
        picks: ["O(n)", "O(n²)", "O(n log n)", "O(n²/2), a smaller class"],
        answer: 1,
        why: "n + (n-1) + ... + 1 is about n²/2, and Big O drops the 1/2.",
        miss: { 3: "Constants vanish. n²/2 is still O(n²)." },
      },
      {
        check: 1,
        q: "3n + 100 log n + 7 steps. What is the Big O?",
        picks: ["O(n log n)", "O(3n)", "O(log n)", "O(n)"],
        answer: 3,
        why: "n outgrows log n, and the 3 is a dropped constant.",
        miss: { 0: "These terms add. They don't multiply.", 1: "Constants don't belong in Big O." },
      },
      {
        check: 2,
        q: "Selection sort on `[4, 3, 1, 2]`. The list after two passes?",
        picks: ["[1, 3, 4, 2]", "[1, 2, 3, 4]", "[1, 2, 4, 3]", "[3, 4, 1, 2]"],
        answer: 2,
        why: "Pass 1 sends 1 to slot 0. Pass 2 sends 2 to slot 1.",
        miss: { 0: "That is after one pass.", 1: "4 and 3 still need their pass." },
      },
      {
        check: 3,
        q: "n is up to 100,000. Which plan is fast enough?",
        picks: ["Try every subset: 2^n steps", "Check every pair: n² steps", "Sort, then scan: n log n steps", "Any of them will do"],
        answer: 2,
        why: "About 1.7 million steps. Every pair is 10^10.",
        miss: { 1: "10^10 steps takes minutes.", 0: "2^100000 never finishes." },
      },
      {
        check: 4,
        q: "Stuck for a few minutes on a practice problem. Best move?",
        picks: ["Open the model solution and read it", "Skip to the next problem", "Re-read the whole chapter again", "Take hint 1, think, try again"],
        answer: 3,
        why: "Struggling a little first is what makes the idea stick.",
        miss: { 0: "Seeing the answer too soon skips the learning." },
      },
      {
        check: 5,
        q: "Your brute force is correct but slow. What is the next recipe step?",
        picks: ["Submit it and hope", "Find the work it repeats", "Test edge cases only", "Start over with a trick"],
        answer: 1,
        why: "The repeated work points to the pattern that removes it.",
        miss: { 2: "Testing comes last, after you optimise." },
      },
      {
        check: 6,
        q: "Why does Mixed Practice hide the category?",
        picks: ["To make it harder for its own sake", "So you learn to spot the pattern", "To shorten the page", "So scores are fair"],
        answer: 1,
        why: "Nobody labels a real problem. Spotting the pattern is the skill.",
      },
      {
        check: 7,
        q: "Extra space used by selection sort?",
        picks: ["O(n)", "O(1)", "O(log n)", "O(n²)"],
        answer: 1,
        why: "It swaps inside the list. A few indices are all it adds.",
        miss: { 0: "That would need a sorted copy. It sorts in place." },
      },
    ],
  });
})();
