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
      grew: "Just over four times the steps: pairs grow like n squared.",
    },
  };
  const LOOP_POOLS = [
    { kinds: ["once", "twice", "fixed"], ns: [4, 6, 8, 10] },
    { kinds: ["nested", "half"], ns: [4, 8, 16] },
    { kinds: ["tri", "nested", "half"], ns: [4, 6, 8, 16] },
  ];
  const doubleIt = {
    id: "double",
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
  const gap = (nums, i, j) => Math.abs(nums[i] - nums[j]);
  const neighbours = {
    id: "neighbours",
    title: "Wasted work",
    goal: "Find the pair of numbers closest together, without checking every pair.",
    takeaway: "Sorted, the closest partner is always a neighbour. That's n - 1 checks instead of n(n-1)/2.",
    code: `nums.sort()
best = min(nums[i + 1] - nums[i]
           for i in range(len(nums) - 1))`,
    rounds: 3,
    setup(rng, round) {
      const n = [4, 5, 6][round];
      const sortedNums = distinct(rng, n, 1, 40).sort((a, b) => a - b);
      let nums = sortedNums;
      if (round === 2) {
        do nums = shuffle(rng, sortedNums);
        while (nums.every((v, i) => v === sortedNums[i]));
      }
      return { nums, ordered: round < 2, hit: [] };
    },
    prompt: (s) => (s.ordered ? "Click only the pairs that could hold the smallest gap." : "Find the two closest numbers. Where do you start?"),
    view(s) {
      if (!s.ordered) return cells(s.nums) + picks([{ label: "Sort the list", move: "sort" }, { label: "Compare neighbours as they are", move: "asis" }]);
      const n = s.nums.length;
      const rows = s.nums.map((_, i) => s.nums.map((_, j) => (j > i ? gap(s.nums, i, j) : "")));
      const key = (i, j) => `${i},${j}`;
      const small = s.hit.length ? Math.min(...s.hit.map((h) => gap(s.nums, ...h.split(",").map(Number)))) : "–";
      return (
        grid(rows, {
          rowHead: s.nums,
          colHead: s.nums,
          corner: "",
          move: (i, j) => j > i && !s.hit.includes(key(i, j)) && `pair:${i},${j}`,
          cls: (i, j) => (j <= i ? "is-dim" : s.hit.includes(key(i, j)) ? "is-good" : ""),
          title: (i, j) => j > i && `${s.nums[i]} and ${s.nums[j]}`,
        }) + chips({ "Smallest gap found": small, "Pairs checked": `${s.hit.length} of ${(n * (n - 1)) / 2}` })
      );
    },
    play(s, move) {
      if (move === "asis") return { ok: false, say: `${s.nums[0]} and ${s.nums[1]} are side by side, but the closest pair could sit anywhere.` };
      if (move === "sort") {
        s.nums = [...s.nums].sort((a, b) => a - b);
        s.ordered = true;
        return { ok: true, say: "Sorted. Now only some pairs matter." };
      }
      if (!s.ordered) return { ok: false, say: "Unsorted, a neighbour can be far away in value. Sort first." };
      const [i, j] = move.split(":")[1].split(",").map(Number);
      const [a, b] = [s.nums[i], s.nums[j]];
      if (j > i + 1) return { ok: false, say: `${s.nums[i + 1]} sits between ${a} and ${b}, so it is closer to both. That pair can never win.` };
      s.hit.push(`${i},${j}`);
      return { ok: true, say: `${a} and ${b}: gap ${b - a}.` };
    },
    best(s) {
      if (!s.ordered) return "sort";
      const i = s.nums.findIndex((_, k) => k < s.nums.length - 1 && !s.hit.includes(`${k},${k + 1}`));
      return `pair:${i},${i + 1}`;
    },
    hint: () => "In sorted order, what sits between two far-apart numbers?",
    done: (s) => s.ordered && s.hit.length === s.nums.length - 1,
  };

  // ---- 6. Selection sort by hand ------------------------------------------
  const selection = {
    id: "selection",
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
  LessonGames.add(1, {
    levels: [neighbours, doubleIt, dominant, limit, space, selection],
    forge: [
      {
        completion: 0,
        brief: "Scan only the unsorted part, then swap once per pass.",
        decoys: ["0", "nums[i]", "nums[i], nums[smallest]"],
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
        picks: ["Try every subset, O(2^n)", "Check every pair, O(n²)", "Sort, then one pass, O(n log n)", "Any of them"],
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
        picks: ["To make it harder for its own sake", "So you must recognise the pattern yourself", "To shorten the page", "So scores are fair"],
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
