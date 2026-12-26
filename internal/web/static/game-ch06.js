// Chapter 6, Binary Search. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, box, bin, code, ask } = LessonGames.kit;

  const sorted = (list) => [...list].sort((a, b) => a - b);
  const mid2 = (lo, hi) => (lo + hi) >> 1;

  // ---- 1. Guess within a budget --------------------------------------------
  const guess = {
    id: "guess",
    intro: {
      problem: "A number is hidden in a sorted row. Each look tells you only whether the hidden number is higher, lower, or right here.",
      job: "Find it before you run out of looks. Click a cell, or in the last round type a guess.",
      why: "A million sorted numbers need only about 20 looks this way, not a million.",
    },
    title: "Guess with a budget",
    goal: "Find the hidden number in as few looks as the budget allows.",
    takeaway: "Each look should cut what is left in half. Sorted order lets one answer rule out a whole side.",
    code: `lo, hi = 0, len(nums) - 1
while lo <= hi:
    mid = (lo + hi) // 2
    if nums[mid] == target: return mid
    if nums[mid] < target: lo = mid + 1
    else: hi = mid - 1
return -1`,
    rounds: 3,
    setup(rng, round) {
      if (round === 2) return { mode: "ask", target: int(rng, 1, 100), lo: 1, hi: 100, left: 7, budget: 7, found: false, seen: [] };
      const n = round === 0 ? 15 : 31;
      const nums = sorted(distinct(rng, n, 1, n * 4));
      let i;
      do i = int(rng, 0, n - 1);
      while (i === mid2(0, n - 1));
      const budget = Math.floor(Math.log2(n)) + 1;
      return { mode: "cells", nums, target: nums[i], lo: 0, hi: n - 1, left: budget, budget, found: false, seen: nums.map(() => "") };
    },
    prompt(s) {
      return s.mode === "ask"
        ? `I'm thinking of a number from 1 to 100. Find it in **${s.budget}** guesses.`
        : `Find **${s.target}** in at most **${s.budget}** looks. The list is sorted. Click a cell to look.`;
    },
    view(s) {
      const range = s.mode === "ask" ? `${s.lo} to ${s.hi}` : `${s.lo} to ${s.hi}`;
      const status = chips({ "Looks left": s.left, "Still possible": s.mode === "ask" ? range : `cells ${range}` });
      if (s.mode === "ask") return status + ask("guess", "Your guess") + (s.seen.length ? cells(s.seen.map((g) => g[0]), { label: "so far", tag: (i) => s.seen[i][1] }) : "");
      return (
        cells(s.nums.map((v, i) => (s.seen[i] ? v : "?")), {
          index: true,
          cls: (i) => (s.seen[i] === "found" ? "is-good" : i < s.lo || i > s.hi ? "is-dim" : s.seen[i] ? "is-on" : ""),
          move: (i) => !s.found && `probe:${i}`,
          tag: (i) => (s.seen[i] && s.seen[i] !== "found" ? s.seen[i] : ""),
          title: (i) => `look at cell ${i}`,
        }) + status
      );
    },
    play(s, move) {
      let g;
      let i;
      if (move.startsWith("guess=")) {
        g = Number(move.slice(6));
        if (!Number.isInteger(g) || g < 1 || g > 100) return { ok: false, say: "Pick a whole number from 1 to 100." };
        if (g < s.lo || g > s.hi) return { ok: false, say: `${g} is already ruled out. Stay inside ${s.lo} to ${s.hi}.` };
      } else {
        i = Number(move.split(":")[1]);
        if (i < s.lo || i > s.hi) return { ok: false, say: "That cell is already ruled out. Look inside the bright cells." };
        g = s.nums[i];
      }
      s.left--;
      if (g === s.target) {
        s.found = true;
        if (i !== undefined) s.seen[i] = "found";
        return { ok: true, say: `Found it with ${s.budget - s.left} looks.` };
      }
      const low = g < s.target;
      if (i !== undefined) {
        s.seen[i] = low ? "low" : "high";
        if (low) s.lo = i + 1;
        else s.hi = i - 1;
      } else {
        s.seen.push([g, low ? "low" : "high"]);
        if (low) s.lo = g + 1;
        else s.hi = g - 1;
      }
      const say = low ? `${g} is too low. Everything at or below it is out.` : `${g} is too high. Everything at or above it is out.`;
      const left = s.hi - s.lo + 1;
      if (left > 2 ** s.left - 1) return { ok: false, reset: true, say: `${say} ${s.left} look${s.left === 1 ? "" : "s"} can't settle ${left} possibilities. Aim for the middle.` };
      return { ok: true, say };
    },
    best: (s) => (s.mode === "ask" ? `guess=${mid2(s.lo, s.hi)}` : `probe:${mid2(s.lo, s.hi)}`),
    hint: () => "Look at the middle of what is still possible.",
    done: (s) => s.found,
  };

  // ---- 2. First true boundary ----------------------------------------------
  const bounds = (s) => {
    let lo = 0;
    let hi = s.n;
    s.known.forEach((k, i) => {
      if (k === false) lo = Math.max(lo, i + 1);
      if (k === true) hi = Math.min(hi, i);
    });
    return [lo, hi];
  };
  const boundary = {
    id: "boundary",
    intro: {
      problem: "A row of cells hides F or T, and every F comes before every T. You see a cell only by looking at it.",
      job: "Look at as few cells as you can, then type the index of the first T. If there is none, type the row length.",
      why: "The same search finds the first bad version, the first value over a limit, and much more.",
    },
    title: "First true",
    goal: "Find where the row first turns T, within the budget.",
    takeaway: "Once the row turns T it stays T, so one look discards a whole side. Keep the T you found: it might be the first.",
    code: `lo, hi = 0, len(nums)
while lo < hi:
    mid = (lo + hi) // 2
    if test(mid): hi = mid
    else: lo = mid + 1
return lo`,
    rounds: 3,
    setup(rng, round) {
      const n = [8, 12, 16][round];
      const first = round === 1 ? n : round === 0 ? int(rng, 2, n - 3) : int(rng, 1, n - 2);
      return { n, first, known: Array(n).fill(null), left: Math.ceil(Math.log2(n + 1)), claimed: false };
    },
    prompt: (s) => `Cells hide F or T, and F always comes first. Find the first T. If there is none, answer ${s.n}.`,
    view(s) {
      const [lo, hi] = bounds(s);
      return (
        cells(s.known.map((k, i) => (k !== null ? (k ? "T" : "F") : i < lo ? "F" : i >= hi ? "T" : "?")), {
          index: true,
          cls: (i) => (s.known[i] !== null ? "is-on" : i < lo || i >= hi ? "is-dim" : ""),
          move: (i) => !s.claimed && `probe:${i}`,
          title: (i) => `look at cell ${i}`,
        }) +
        chips({ "Looks left": s.left }) +
        ask("first", "First T at index")
      );
    },
    play(s, move) {
      const [lo, hi] = bounds(s);
      if (move.startsWith("first=")) {
        const v = Number(move.slice(6));
        if (!Number.isInteger(v)) return { ok: false, say: "Type a whole number." };
        if (lo < hi) return { ok: false, say: v === s.first ? "A lucky guess isn't proof. Look until only one spot is possible." : "Not proven yet. More than one spot is still possible." };
        if (v !== lo) return { ok: false, say: `The cell before index ${lo} is F and index ${lo} is T (or the row ends). That is the boundary.` };
        s.claimed = true;
        return { ok: true, say: "Proven: everything before it is F, and it is the first T." };
      }
      const i = Number(move.split(":")[1]);
      if (i < lo || i >= hi) return { ok: false, say: "The row already tells you that cell. Look at an unknown one." };
      s.known[i] = i >= s.first;
      s.left--;
      const [nlo, nhi] = bounds(s);
      const say = s.known[i] ? `T. Every cell after it is T too. The first T is at ${i} or earlier.` : `F. Every cell before it is F too.`;
      if (nlo < nhi && nhi - nlo + 1 > 2 ** s.left) return { ok: false, reset: true, say: `${say} ${s.left} look${s.left === 1 ? "" : "s"} can't settle ${nhi - nlo + 1} spots. Look in the middle of the unknown part.` };
      return { ok: true, say };
    },
    best(s) {
      const [lo, hi] = bounds(s);
      return lo < hi ? `probe:${mid2(lo, hi)}` : `first=${lo}`;
    },
    hint: () => "Look at the middle of the cells you still can't tell apart.",
    done: (s) => s.claimed,
  };

  // ---- 3. The update that never ends -----------------------------------------
  // cfg: which update lines the learner's loop uses.
  function runLoop(s, cfg) {
    let { lo, hi } = s;
    let steps = 0;
    let same = 0;
    for (;;) {
      if (lo >= hi) return { lo, hi, steps, status: lo === s.goal ? "right" : "wrong" };
      const mid = cfg.ceil ? (lo + hi + 1) >> 1 : (lo + hi) >> 1;
      const ok = s.t[mid];
      const [a, b] = [lo, hi];
      if (s.mode === "first") {
        if (ok) hi = cfg.trueMinus ? mid - 1 : mid;
        else lo = cfg.falseSame ? mid : mid + 1;
      } else if (ok) lo = mid;
      else hi = mid - 1;
      steps++;
      same = a === lo && b === hi ? same + 1 : 0;
      if (same >= 2 || steps > 16) return { lo, hi, steps, status: "stuck" };
    }
  }
  const BASE = [
    { falseSame: false, trueMinus: false },
    { falseSame: false, trueMinus: false },
    { ceil: true },
  ];
  const stuck = {
    id: "stuck",
    intro: {
      problem: "A search loop moves `lo` and `hi` toward each other, and one line is missing. The wrong choice can make it fail.",
      job: "Pick the missing line, then run the loop. It must stop with the right answer.",
      why: "A loop that never ends, or throws away the answer, is the most common binary search bug.",
    },
    title: "Stuck loop",
    goal: "Choose the update line, then watch the loop run.",
    takeaway: "Throw away only what is proven wrong. `lo = mid` can stall, and `hi = mid - 1` can discard the answer.",
    rounds: 3,
    tickMs: 450,
    setup(rng, round) {
      const n = 8;
      for (let t = 0; ; t++) {
        const mode = round === 2 ? "last" : "first";
        const goal = mode === "first" ? int(rng, 1, n - 1) : int(rng, 1, n - 3);
        const flags = mode === "first" ? Array.from({ length: n }, (_, i) => i >= goal) : Array.from({ length: n }, (_, i) => i <= goal);
        const s = { mode, t: flags, goal, lo: 0, hi: mode === "first" ? n : n - 1, round, choice: null, status: "idle", mid: null, steps: 0, same: 0 };
        const good = runLoop(s, BASE[round]);
        const badCfg = [{ ...BASE[0], falseSame: true }, { ...BASE[1], trueMinus: true }, { ceil: false }][round];
        const bad = runLoop(s, badCfg);
        if (good.status === "right" && bad.status !== "right" && (round !== 1 || bad.status === "wrong")) {
          const labels = [["lo = mid + 1", "lo = mid"], ["hi = mid", "hi = mid - 1"], ["mid = (lo + hi + 1) // 2", "mid = (lo + hi) // 2"]][round];
          const opts = shuffle(rng, [{ label: labels[0], good: true }, { label: labels[1], good: false }]);
          return { ...s, opts, cfg: null };
        }
        if (t > 400) throw new Error("no usable stuck round");
      }
    },
    prompt: (s) => (s.round === 2 ? "Find the **last** T. Pick the middle rule, then run it." : "Find the **first** T. Pick the missing line, then run it."),
    view(s) {
      const pickLine = s.choice === null ? "____" : s.opts[s.choice].label;
      const lines =
        s.round === 0
          ? ["while lo < hi:", "    mid = (lo + hi) // 2", "    if ok(mid):", "        hi = mid", "    else:", `        ${pickLine}`]
          : s.round === 1
            ? ["while lo < hi:", "    mid = (lo + hi) // 2", "    if ok(mid):", `        ${pickLine}`, "    else:", "        lo = mid + 1"]
            : ["while lo < hi:", `    ${pickLine}`, "    if ok(mid):", "        lo = mid", "    else:", "        hi = mid - 1"];
      const live = s.status === "idle";
      return (
        code(lines.join("\n"), { hi: [s.round === 0 ? 6 : s.round === 1 ? 4 : 2] }) +
        cells(s.t.map((v) => (v ? "T" : "F")), {
          index: true,
          cls: (i) => (s.status === "right" && i === s.goal ? "is-good" : i < s.lo || i > s.hi ? "is-dim" : ""),
          tag: (i) => [i === s.lo && "lo", i === s.mid && "mid", i === s.hi && "hi"].filter(Boolean).join(" "),
        }) +
        chips({ lo: s.lo, hi: s.hi, Steps: s.steps }) +
        (live ? picks(s.opts.map((o, k) => ({ label: o.label, move: `choose:${k}`, code: true, cls: s.choice === k ? "is-on" : "" })).concat([{ label: "Run it", move: "run" }])) : "")
      );
    },
    play(s, move) {
      if (move.startsWith("choose:")) {
        s.choice = Number(move.slice(7));
        return { ok: true };
      }
      if (move !== "run") return { ok: false, say: "Pick a line or run it." };
      if (s.choice === null) return { ok: false, say: "Pick a line first." };
      const good = s.opts[s.choice].good;
      const roundCfg = s.round === 0 ? { falseSame: !good } : s.round === 1 ? { trueMinus: !good } : { ceil: good };
      s.cfg = roundCfg;
      s.status = "running";
      s.mid = null;
      s.steps = 0;
      s.same = 0;
      return { ok: true, run: true };
    },
    tick(s) {
      if (s.status !== "running") return false;
      if (s.lo >= s.hi) {
        s.mid = null;
        s.status = s.lo === s.goal ? "right" : "wrong";
        return false;
      }
      const mid = s.cfg.ceil ? (s.lo + s.hi + 1) >> 1 : (s.lo + s.hi) >> 1;
      const [a, b] = [s.lo, s.hi];
      s.mid = mid;
      if (s.mode === "first") {
        if (s.t[mid]) s.hi = s.cfg.trueMinus ? mid - 1 : mid;
        else s.lo = s.cfg.falseSame ? mid : mid + 1;
      } else if (s.t[mid]) s.lo = mid;
      else s.hi = mid - 1;
      s.steps++;
      s.same = a === s.lo && b === s.hi ? s.same + 1 : 0;
      if (s.same >= 2 || s.steps > 16) {
        s.status = "stuck";
        return false;
      }
      return true;
    },
    after(s) {
      if (s.status === "stuck") return `Stuck at lo = ${s.lo}, hi = ${s.hi}. The same step repeats forever.`;
      if (s.status === "wrong") return `It stopped at ${s.lo}, but the answer is ${s.goal}. The update threw it away.`;
      return `Found index ${s.goal}, and the loop ended.`;
    },
    lost: (s) => s.status === "stuck" || s.status === "wrong",
    best: (s) => (s.choice !== null && s.opts[s.choice].good ? "run" : `choose:${s.opts.findIndex((o) => o.good)}`),
    hint: () => "Which line keeps the answer in range and still shrinks it?",
    done: (s) => s.status === "right",
  };

  // ---- 4. Search the answer --------------------------------------------------
  const daysNeeded = (w, cap) => {
    if (Math.max(...w) > cap) return Infinity;
    let days = 1;
    let load = 0;
    for (const x of w) {
      if (load + x > cap) {
        days++;
        load = 0;
      }
      load += x;
    }
    return days;
  };
  const split = (w, cap) => {
    const out = [[]];
    for (const x of w) {
      if (out[out.length - 1].reduce((a, b) => a + b, 0) + x > cap) out.push([]);
      out[out.length - 1].push(x);
    }
    return out;
  };
  const ship = {
    id: "ship",
    intro: {
      problem: "Packages must ship in order within a set number of days. A ship carries up to its capacity each day.",
      job: "Find the smallest capacity that works. Type a capacity to see how many days it needs.",
      why: "You can search answers that aren't in a list. About 30 tries cover a billion capacities.",
    },
    title: "Ship capacity",
    goal: "Find the smallest capacity that ships everything in time.",
    takeaway: "If capacity c works, so does any bigger one. That makes the capacities themselves a no, no, yes, yes line to search.",
    code: `def feasible(cap):
    days, load = 1, 0
    for w in weights:
        if load + w > cap: days, load = days + 1, 0
        load += w
    return days <= D

lo, hi = max(weights), sum(weights)
while lo < hi:
    mid = (lo + hi) // 2
    if feasible(mid): hi = mid
    else: lo = mid + 1`,
    rounds: 3,
    setup(rng, round) {
      for (;;) {
        const n = [5, 6, 7][round];
        const w = Array.from({ length: n }, () => int(rng, 1, 9));
        const total = w.reduce((a, b) => a + b, 0);
        const days = [2, 3, 3][round];
        let answer = Math.max(...w);
        while (daysNeeded(w, answer) > days) answer++;
        if (answer > Math.max(...w) && answer < total - 1 && total >= 16) {
          return { w, days, answer, lo: 0, hi: total, left: Math.ceil(Math.log2(total)), last: null, solved: false };
        }
      }
    },
    prompt: (s) => `Ship the packages in order within **${s.days}** days. Try capacities.`,
    view(s) {
      const l = s.last;
      return (
        cells(s.w, { label: "packages" }) +
        (l ? cells(l.loads.map((d) => d.join("+")), { label: "days", cls: (i) => (i >= s.days ? "is-bad" : "is-good") }) : "") +
        chips({ "Looks left": s.left, "Fails at": s.lo || "–", "Works at": s.hi }) +
        ask("cap", "Capacity")
      );
    },
    play(s, move) {
      const c = Number(move.split("=")[1]);
      if (!Number.isInteger(c) || c < 1) return { ok: false, say: "Type a capacity of 1 or more." };
      if (c <= s.lo) return { ok: false, say: `Capacity ${s.lo} already failed, so ${c} fails too.` };
      if (c >= s.hi) return { ok: false, say: `Capacity ${s.hi} already works. Try smaller.` };
      const need = daysNeeded(s.w, c);
      s.left--;
      s.last = { cap: c, loads: need === Infinity ? [] : split(s.w, c) };
      const ok = need <= s.days;
      if (ok) s.hi = c;
      else s.lo = c;
      const say = need === Infinity ? `Capacity ${c} can't lift the heaviest package.` : ok ? `Capacity ${c} needs ${need} days. It works, and so does anything bigger.` : `Capacity ${c} needs ${need} days. Too slow, and so is anything smaller.`;
      if (s.hi - s.lo === 1) {
        s.solved = true;
        return { ok: true, say: `${s.hi} works and ${s.lo} fails. ${s.hi} is the smallest.` };
      }
      if (s.hi - s.lo > 2 ** s.left) return { ok: false, reset: true, say: `${say} ${s.left} look${s.left === 1 ? "" : "s"} can't settle ${s.hi - s.lo} capacities. Halve the range.` };
      return { ok: true, say };
    },
    best: (s) => `cap=${mid2(s.lo, s.hi)}`,
    hint: () => "Try the middle of the range between the last fail and the last success.",
    done: (s) => s.solved,
  };

  // ---- 5. Rotated array ------------------------------------------------------
  const inOrder = (a, i, j) => {
    for (let k = i; k < j; k++) if (a[k] > a[k + 1]) return false;
    return true;
  };
  const insideHalf = (s, side) => {
    const m = mid2(s.lo, s.hi);
    return side === "L" ? s.nums[s.lo] <= s.target && s.target < s.nums[m] : s.nums[m] < s.target && s.target <= s.nums[s.hi];
  };
  const rotated = {
    id: "rotated",
    intro: {
      problem: "A sorted row was rotated, so it reads like 4 5 6 7 0 1 2. Cut it in the middle and one half is still in order.",
      job: "Pick the half that is in order, then say whether the target fits between its ends.",
      why: "Partly sorted data can still be searched in O(log n).",
    },
    title: "Rotated array",
    goal: "Find the number in an array that was rotated.",
    takeaway: "Cut anywhere and one half is still in order. Ask that half whether the target fits between its ends.",
    code: `if nums[lo] <= nums[mid]:            # left is in order
    if nums[lo] <= target < nums[mid]: hi = mid - 1
    else: lo = mid + 1
else:                                 # right is in order
    if nums[mid] < target <= nums[hi]: lo = mid + 1
    else: hi = mid - 1`,
    rounds: 3,
    setup(rng, round) {
      const n = [7, 8, 9][round];
      for (;;) {
        const base = sorted(distinct(rng, n, 1, 40));
        const k = int(rng, 1, n - 1);
        const nums = [...base.slice(k), ...base.slice(0, k)];
        const target = pick(rng, nums);
        if (nums[mid2(0, n - 1)] !== target) return { nums, target, lo: 0, hi: n - 1, side: null, found: false };
      }
    },
    prompt(s) {
      return s.side ? `Is **${s.target}** between the ends of the marked half?` : `Find **${s.target}**. Which half is in order?`;
    },
    view(s) {
      const m = mid2(s.lo, s.hi);
      const marked = (i) => s.side && (s.side === "L" ? i >= s.lo && i <= m : i >= m && i <= s.hi);
      return (
        cells(s.nums, {
          index: true,
          cls: (i) => (i < s.lo || i > s.hi ? "is-dim" : marked(i) ? "is-mark" : ""),
          tag: (i) => [i === s.lo && "lo", i === m && "mid", i === s.hi && "hi"].filter(Boolean).join(" "),
        }) +
        (s.side
          ? picks([
              { label: "Yes: keep this half", move: "keep:yes" },
              { label: "No: keep the other", move: "keep:no" },
            ])
          : picks([
              { label: "Left half is in order", move: "sorted:L" },
              { label: "Right half is in order", move: "sorted:R" },
              { label: "The middle is it", move: "found" },
            ]))
      );
    },
    play(s, move) {
      const m = mid2(s.lo, s.hi);
      const v = s.nums[m];
      if (s.side ? !move.startsWith("keep:") : move.startsWith("keep:")) return { ok: false, say: s.side ? "Decide about the marked half first." : "Pick the half that is in order first." };
      if (move === "found") {
        if (v !== s.target) return { ok: false, say: `The middle holds ${v}, not ${s.target}.` };
        s.found = true;
        return { ok: true, say: "Found it." };
      }
      if (move.startsWith("sorted:")) {
        if (v === s.target) return { ok: false, say: "The middle is already the target. Claim it." };
        const side = move.slice(7);
        const [a, b] = side === "L" ? [s.lo, m] : [m, s.hi];
        if (!inOrder(s.nums, a, b)) {
          const d = s.nums.findIndex((x, i) => i >= a && i < b && x > s.nums[i + 1]);
          return { ok: false, say: `Not that half: it drops from ${s.nums[d]} to ${s.nums[d + 1]}. The wrap is inside it.` };
        }
        s.side = side;
        return { ok: true };
      }
      const yes = move === "keep:yes";
      const inside = insideHalf(s, s.side);
      const [a, b] = s.side === "L" ? [s.nums[s.lo], v] : [v, s.nums[s.hi]];
      if (yes !== inside) {
        return { ok: false, say: inside ? `${s.target} sits between ${a} and ${b}. The in-order half does hold it.` : `${s.target} is outside ${a} to ${b}. This half can't hold it.` };
      }
      if ((s.side === "L") === yes) s.hi = m - 1;
      else s.lo = m + 1;
      s.side = null;
      return { ok: true, say: yes ? "Kept the half that can hold it." : "It must be in the other half." };
    },
    best(s) {
      const m = mid2(s.lo, s.hi);
      if (s.side) return insideHalf(s, s.side) ? "keep:yes" : "keep:no";
      if (s.nums[m] === s.target) return "found";
      return inOrder(s.nums, s.lo, m) ? "sorted:L" : "sorted:R";
    },
    hint: () => "A half with no drop in it is in order. Only that half can answer.",
    done: (s) => s.found,
  };

  // ---- 6. Patience piles -----------------------------------------------------
  function dealPile(piles, x) {
    return piles.findIndex((p) => p[p.length - 1] >= x);
  }
  const patience = {
    id: "patience",
    intro: {
      problem: "Cards are dealt one by one onto piles. A card goes on the leftmost pile whose top is at least as big, or starts a new pile on the right.",
      job: "Deal every card by that rule, then type the length of the longest rising chain: numbers in order, each bigger than the last.",
      why: "This finds the longest rising chain in 100,000 numbers in a fraction of a second.",
    },
    title: "Patience piles",
    goal: "Deal the cards, then count the longest rising chain.",
    takeaway: "Pile tops stay sorted, so each card finds its pile by search. The pile count is the length of the longest rising chain.",
    code: `tails = []
for x in nums:
    k = bisect.bisect_left(tails, x)
    if k == len(tails): tails.append(x)
    else: tails[k] = x
return len(tails)`,
    rounds: 3,
    setup(rng, round) {
      const n = [6, 8, 9][round];
      for (;;) {
        const cards = Array.from({ length: n }, () => int(rng, 1, 9));
        const piles = [];
        let dup = false;
        for (const x of cards) {
          const k = dealPile(piles, x);
          if (k >= 0 && piles[k][piles[k].length - 1] === x) dup = true;
          if (k < 0) piles.push([x]);
          else piles[k].push(x);
        }
        if (piles.length >= 3 && piles.length <= n - 2 && (round < 2 || dup)) return { cards, i: 0, piles: [], answered: false };
      }
    },
    prompt(s) {
      if (s.i >= s.cards.length) return "All cards are dealt. How long is the longest rising chain?";
      return `Deal **${s.cards[s.i]}**: onto the leftmost pile whose top is at least as big, or start a new pile.`;
    },
    view(s) {
      const live = s.i < s.cards.length;
      return (
        cells(s.cards, { cls: (i) => (i < s.i ? "is-dim" : i === s.i ? "is-on" : "") }) +
        (s.piles.length ? cells(s.piles.map((p) => p[p.length - 1]), { label: "pile tops", move: (j) => live && `pile:${j}`, tag: (j) => `×${s.piles[j].length}`, key: (j) => `pile${j}` }) : "") +
        (live ? picks([{ label: "New pile on the right", move: "new" }]) : ask("len", "Longest rising chain"))
      );
    },
    play(s, move) {
      if (s.i >= s.cards.length) {
        const v = Number(move.split("=")[1]);
        if (v !== s.piles.length) return { ok: false, say: "Count the piles on the board." };
        s.answered = true;
        return { ok: true, say: `${v} piles, so a rising chain of length ${v}.` };
      }
      const x = s.cards[s.i];
      const want = dealPile(s.piles, x);
      if (move === "new") {
        if (want >= 0) return { ok: false, say: want >= 0 && s.piles[want][s.piles[want].length - 1] === x ? `${x} equals a pile top, so it can't extend a strictly rising chain. It covers that top.` : `The ${s.piles[want][s.piles[want].length - 1]} pile fits ${x}. A new pile would overcount.` };
        s.piles.push([x]);
        s.i++;
        return { ok: true, say: `${x} beats every top: a longer chain.` };
      }
      const j = Number(move.split(":")[1]);
      const top = s.piles[j][s.piles[j].length - 1];
      if (top < x) return { ok: false, say: `The top ${top} is smaller than ${x}. A card only goes on a top that is at least as big.` };
      if (j !== want) return { ok: false, say: `The pile to the left also fits. Skipping it leaves the tops out of order, so search stops working.` };
      s.piles[j].push(x);
      s.i++;
      return { ok: true, say: `${x} lowers that top. The chain length is unchanged.` };
    },
    best(s) {
      if (s.i >= s.cards.length) return `len=${s.piles.length}`;
      const w = dealPile(s.piles, s.cards[s.i]);
      return w < 0 ? "new" : `pile:${w}`;
    },
    hint: () => "Go left to right: the first top that is at least as big.",
    done: (s) => s.answered,
  };

  // ---- 7. Which loop? --------------------------------------------------------
  const JOBS = [
    ["Is 734 in this sorted list?", "exact", "One value that may be missing: stop when you hit it."],
    ["Find a name in a sorted phone book", "exact", "Look it up, or prove it isn't there."],
    ["First commit that broke the build", "first", "Once broken, always broken: first true."],
    ["First number at least 50 in sorted data", "first", "A boundary, not a lookup."],
    ["Where does a card go on the piles?", "first", "The first top that is at least as big."],
    ["Slowest speed to finish in 8 hours", "answer", "Faster always works too: search the speeds."],
    ["Smallest ship capacity for D days", "answer", "Capacity is monotonic: search the capacities."],
    ["Fewest days to make 5 bouquets", "answer", "Feasible or not, and monotonic."],
    ["Sorted list: two numbers add to 90", "other", "Two pointers do it in O(n)."],
    ["Unsorted list: any repeats?", "other", "No order to halve. Use a set."],
    ["Largest value in every window of 3", "other", "A sliding window with a deque."],
  ];
  const BINS = [["exact", "Exact value"], ["first", "First true"], ["answer", "Search the answer"], ["other", "Not binary search"]];
  const dispatch = {
    id: "dispatch",
    intro: {
      problem: "Each card is a job. Each box is a kind of search: an exact lookup, a first-true boundary, a search over possible answers, or something else.",
      job: "Put every card in the box that fits.",
      why: "Binary search hides in many problems. Choosing the right version avoids its classic bugs.",
    },
    title: "Which search?",
    goal: "Send each job to the right kind of search.",
    takeaway: "A lookup that may miss: exact. A turning point: first true. A smallest value that works: search the answer.",
    rounds: 2,
    setup(rng, round) {
      const jobs = BINS.flatMap(([kind]) => shuffle(rng, JOBS.map((_, i) => i).filter((i) => JOBS[i][1] === kind)).slice(0, round + 1));
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Drag each job to a search, or tap the job and then the search.",
    view(s) {
      return (
        `<div class="g-row">${s.todo.map((i) => box(JOBS[i][0], { drag: `job:${i}`, key: `job${i}`, cls: "wide" })).join("")}</div>` +
        `<div class="g-bins">${BINS.map(([kind, label]) => bin(label, s.placed.filter((i) => JOBS[i][1] === kind).map((i) => box(JOBS[i][0], { key: `job${i}`, cls: "wide is-good" })).join(""), { drop: kind })).join("")}</div>`
      );
    },
    play(s, move) {
      const [job, kind] = move.split(">");
      const i = Number(job.split(":")[1]);
      if (JOBS[i][1] !== kind) {
        const why = {
          exact: "Exact value means a lookup that can miss. Is this one?",
          first: "First true needs a yes/no test that flips once. Is there one?",
          answer: "Searching the answer needs a feasible/not test over possible values.",
          other: "Binary search needs sorted order or a monotonic test. Does this have either?",
        };
        return { ok: false, say: why[kind] };
      }
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: JOBS[i][2] };
    },
    best: (s) => `job:${s.todo[0]}>${JOBS[s.todo[0]][1]}`,
    hint: () => "Is it a lookup, a turning point, a smallest value that works, or none of those?",
    done: (s) => !s.todo.length,
  };

  LessonGames.add(6, {
    levels: [guess, boundary, stuck, ship, rotated, patience, dispatch],
    forge: [
      {
        completion: 0,
        brief: "Integer square root: find the first k whose square is too big.",
        decoys: ["lo <= hi", "hi = mid - 1", "lo = mid", "mid * mid >= x"],
        takeaway: "A square root is a first-true search. The answer is the one before the first that is too big.",
      },
      {
        completion: 1,
        brief: "Longest chain where equal numbers are allowed. Only the test changes.",
        decoys: ["tails[mid] >= x", "lo == 0", "tails.insert(0, x)", "tails[mid] = x"],
        takeaway: "Allow equals and the card lands past equal tops: first tail greater than x.",
      },
    ],
    boss: [
      { check: 0, q: "Smallest ship capacity that ships all packages in order within D days. Which pattern?", picks: ["Sliding window over packages", "Monotonic stack of heavy packages", "Two pointers from both ends", "Binary search on the capacity"], answer: 3, why: "Bigger capacity never hurts, so feasibility flips once. Search the capacities.", miss: { 0: "No window answers it.", 2: "Nothing is matched across ends." } },
      { check: 1, q: "A sorted array holds 1,000,000 numbers. About how many looks does binary search need at worst?", picks: ["About 500,000", "About 20", "About 1,000", "About 1,000,000"], answer: 1, why: "Each look halves it, and 2^20 is about a million." },
      { check: 2, q: "Exact search for 7 in `[1,3,5,7,9,11]`, lo = 0, hi = 5. Which mids?", picks: ["2, 4, 3", "2, 3", "5, 3", "2, 4, 5"], answer: 0, why: "mid 2 holds 5 (go right), mid 4 holds 9 (go left), mid 3 holds 7.", miss: { 1: "mid = (3 + 5) // 2 is 4, not 3." } },
      { check: 3, q: "Find the LAST true. What happens when lo = 3, hi = 4 and ok(3) is true?", code: "while lo < hi:\n    mid = (lo + hi) // 2\n    if ok(mid): lo = mid\n    else: hi = mid - 1", picks: ["Returns 3", "Raises IndexError", "Loops forever", "Skips 4 and returns wrong"], answer: 2, why: "mid rounds down to 3, so `lo = mid` changes nothing. Round mid up.", miss: { 0: "It never gets to return." } },
      { check: 4, q: "Which loop finds the first index where a monotonic test turns true?", picks: ["`while lo <= hi` with `hi = mid`", "`while lo < hi` with `lo = mid` and `hi = mid - 1`", "`while lo <= hi` with `hi = mid - 1`", "`while lo < hi` with `hi = mid` and `lo = mid + 1`"], answer: 3, why: "A true mid might be the answer, so keep it with `hi = mid`. Mixing templates stalls or skips.", miss: { 0: "`hi = mid` with `<=` spins when lo == hi." } },
      { check: 5, q: "Why is 'can Koko finish at speed k?' valid to binary search?", picks: ["The piles are sorted", "Ceil is always an integer", "If k works, every faster speed works", "The answer is max(piles)"], answer: 2, why: "It flips from no to yes once. The piles themselves are not sorted." },
      { check: 6, q: "Sorted array: find two numbers that add to a target. Best tool?", picks: ["Binary search each partner", "Two pointers from the ends", "Binary search on the answer", "A hash set only"], answer: 1, why: "Two pointers do it in O(n). Binary search per element costs O(n log n).", miss: { 0: "It works, but costs O(n log n)." } },
      { check: 7, q: "Patience on `[2,5,3,4,1]` ends with tails `[1,3,4]`. What does that tell you?", picks: ["`[1,3,4]` is a longest rising chain", "The chain length is 3, but `[1,3,4]` isn't a real chain", "Nothing, the 1 broke the count", "The chain ends at 4 and starts at 1"], answer: 1, why: "Only the length is trustworthy. 2,3,4 is a real chain; the 1 replaced the 2.", miss: { 0: "1 comes last in the input." } },
      { check: 8, q: "Patience on `[4,10,4,3,8,9]`, strictly rising chain. What is the length?", picks: ["2", "5", "3", "4"], answer: 2, why: "tails go [4], [4,10], [4,10], [3,10], [3,8], [3,8,9]. The second 4 only covers the first.", miss: { 3: "That counts the equal 4 as an extension." } },
    ],
  });
})();
