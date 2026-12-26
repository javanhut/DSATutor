// Chapter 4, Sliding Window. Levels follow docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, box, bin } = LessonGames.kit;

  const sum = (list) => list.reduce((a, b) => a + b, 0);

  // ---- 1. Fixed window: add one, drop one -----------------------------------
  const slide = {
    id: "slide",
    intro: {
      problem: "A window is a block of k neighbours in a list. You want every window's total. Adding up k numbers for each window repeats work.",
      job: "Slide the window to the end. Click the number that enters, then the one that leaves. Stay within the ops.",
      why: "Each slide costs two operations, however wide the window is.",
    },
    title: "Slide",
    goal: "Slide a window across the list within a tight budget.",
    takeaway: "Each slide adds the new element and drops the one k places behind: two operations, however big k is.",
    code: `window_sum = sum(nums[:k])
best = window_sum
for right in range(k, len(nums)):
    window_sum += nums[right]
    window_sum -= nums[right - k]
    best = max(best, window_sum)`,
    rounds: 3,
    setup(rng, round) {
      const [n, k] = [[7, 3], [8, 3], [9, 4]][round];
      const nums = Array.from({ length: n }, () => int(rng, 1, 9));
      const first = sum(nums.slice(0, k));
      return { nums, k, lo: 0, sum: first, best: first, left: 2 * (n - k), addDone: false, dropDone: false };
    },
    prompt: (s) => `Move the window of ${s.k} to the end. Adding or dropping one number costs 1 op.`,
    view(s) {
      const { lo, k } = s;
      const done = s.lo + k >= s.nums.length;
      return (
        cells(s.nums, {
          index: true,
          cls: (i) => (i < lo || (s.dropDone && i === lo) ? "is-dim" : i < lo + k || (s.addDone && i === lo + k) ? "is-on" : ""),
          move: (i) => !done && `${i >= lo + k ? "add" : "drop"}:${i}`,
          title: (i) => `${s.nums[i]} at position ${i}`,
        }) +
        chips({ "Window sum": s.sum, Best: s.best, "Ops left": s.left }) +
        (done ? "" : picks([{ label: "Re-add the whole next window", move: "redo" }]))
      );
    },
    play(s, move) {
      const { k } = s;
      const spend = (cost) => {
        if (cost > s.left) return { ok: false, reset: true, say: `That costs ${cost} but only ${s.left} ops are left.` };
        s.left -= cost;
        return null;
      };
      if (move === "redo") {
        if (s.addDone || s.dropDone) return { ok: false, say: "Finish the slide you started." };
        const out = spend(k);
        if (out) return out;
        s.lo++;
        s.sum = sum(s.nums.slice(s.lo, s.lo + k));
        s.best = Math.max(s.best, s.sum);
        const slides = s.nums.length - k - s.lo;
        if (s.left < 2 * slides) return { ok: false, reset: true, say: `Re-adding cost ${k}. ${s.left} ops can't cover ${slides} more slide${slides === 1 ? "" : "s"} at 2 each.` };
        return { ok: true, say: `Re-added ${k} numbers to get ${s.sum}. A slide needs only two.` };
      }
      const [kind, at] = move.split(":");
      const i = Number(at);
      if (kind === "add") {
        if (i !== s.lo + k) return { ok: false, say: i < s.lo + k ? `${s.nums[i]} is already inside.` : `${s.nums[s.lo + k]} comes in before ${s.nums[i]}: the window moves one step at a time.` };
        if (s.addDone) return { ok: false, say: "Already added. Now drop one." };
        const out = spend(1);
        if (out) return out;
        s.addDone = true;
        s.sum += s.nums[i];
      } else {
        if (i !== s.lo) {
          return { ok: false, say: i > s.lo ? `${s.nums[i]} stays in the next window. The one leaving is ${s.nums[s.lo]}, ${k} places behind the new one.` : `${s.nums[i]} already left.` };
        }
        if (s.dropDone) return { ok: false, say: "Already dropped. Now add one." };
        const out = spend(1);
        if (out) return out;
        s.dropDone = true;
        s.sum -= s.nums[i];
      }
      if (s.addDone && s.dropDone) {
        s.lo++;
        s.addDone = s.dropDone = false;
        s.best = Math.max(s.best, s.sum);
        return { ok: true, say: `Window sum ${s.sum}.` };
      }
      return { ok: true, say: kind === "add" ? `+${s.nums[i]}. The window is one too wide until you drop.` : `-${s.nums[i]}.` };
    },
    best(s) {
      return s.addDone ? `drop:${s.lo}` : `add:${s.lo + s.k}`;
    },
    hint: (s) => (s.addDone ? "Which number just fell off the back?" : "One enters on the right, one leaves on the left."),
    done: (s) => s.lo + s.k >= s.nums.length && !s.addDone && !s.dropDone,
  };

  // ---- 2. Variable window: longest ------------------------------------------
  const RULES = {
    uniq: { text: () => "no letter twice", ok: (w) => new Set(w).size === w.length },
    two: { text: () => "at most 2 different letters", ok: (w) => new Set(w).size <= 2 },
    sum: { text: (S) => `total at most ${S}`, ok: (w, S) => sum(w) <= S },
  };
  const okWindow = (s, l, r) => RULES[s.rule].ok(s.seq.slice(l, r), s.S);
  // The smallest left edge that makes the window [l, r) valid again.
  const repairedLeft = (s) => {
    let l = s.left;
    while (l < s.right && !okWindow(s, l, s.right)) l++;
    return l;
  };
  const longest = {
    id: "longest",
    intro: {
      problem: "Find the longest stretch of the list that obeys a rule. You keep a window with a left and a right edge.",
      job: "Grow right while the window is valid. When it breaks, shrink from the left until it is valid again.",
      why: "Each edge only moves forward, so one pass finds the answer.",
    },
    title: "Grow and shrink",
    goal: "Find the longest stretch that obeys the rule.",
    takeaway: "Grow while it's valid. When it breaks, drop from the left until it's valid again. Left never goes back, so it's O(n).",
    code: `left = 0
for right in range(len(s)):
    add(s[right])
    while not valid():
        remove(s[left])
        left += 1
    best = max(best, right - left + 1)`,
    rounds: 3,
    setup(rng, round) {
      const rule = ["uniq", "two", "sum"][round];
      for (;;) {
        const letters = shuffle(rng, ["a", "b", "c", "d"]).slice(0, 3 + (round === 1 ? 1 : 0));
        const seq = round === 2 ? Array.from({ length: 9 }, () => int(rng, 1, 6)) : Array.from({ length: 9 + round }, () => pick(rng, letters));
        const S = round === 2 ? int(rng, 8, 11) : 0;
        // Reject rounds where restarting from the new item is always as good as shrinking.
        const s = { seq, rule, S, left: 0, right: 0, best: 0 };
        let trap = false;
        while (s.right < seq.length) {
          s.right++;
          if (!okWindow(s, s.left, s.right)) {
            const l = repairedLeft(s);
            if (l < s.right - 1) trap = true;
            s.left = l;
          }
        }
        if (trap) return { seq, rule, S, left: 0, right: 0, best: 0 };
      }
    },
    prompt: (s) => `Longest window with ${RULES[s.rule].text(s.S)}.`,
    view(s) {
      const stats = { Window: s.right - s.left, Best: s.best };
      if (s.rule === "sum") stats.Total = sum(s.seq.slice(s.left, s.right));
      return (
        cells(s.seq, {
          index: true,
          cls: (i) => (i >= s.left && i < s.right ? "is-on" : i < s.left ? "is-dim" : ""),
          tag: (i) => [i === s.left && "left", i === s.right - 1 && "right"].filter(Boolean).join(" "),
        }) +
        chips(stats) +
        picks([
          { label: "Grow right →", move: "grow" },
          { label: "Shrink left →", move: "shrink" },
          { label: "Restart at the new item", move: "restart" },
        ])
      );
    },
    play(s, move) {
      const valid = okWindow(s, s.left, s.right);
      if (move === "grow") {
        if (!valid) return { ok: false, say: "The window is already broken. Repair it before adding more." };
        if (s.right >= s.seq.length) return { ok: false, say: "Nothing left to add." };
        s.right++;
      } else if (move === "shrink") {
        if (valid) return { ok: false, say: `The window is fine. Dropping ${s.seq[s.left]} only makes it shorter.` };
        s.left++;
      } else {
        if (valid) return { ok: false, say: "Nothing is broken, so there is nothing to restart." };
        const keep = repairedLeft(s);
        if (keep < s.right - 1) return { ok: false, say: `Restarting throws away ${s.right - 1 - keep} item${s.right - 1 - keep === 1 ? "" : "s"} that still fit with the new one.` };
        s.left = s.right - 1;
      }
      if (okWindow(s, s.left, s.right)) s.best = Math.max(s.best, s.right - s.left);
      return { ok: true, say: okWindow(s, s.left, s.right) ? "" : "Broken. Fix it from the left." };
    },
    best: (s) => (okWindow(s, s.left, s.right) ? "grow" : "shrink"),
    hint: (s) => (okWindow(s, s.left, s.right) ? "The window is valid: can it get longer?" : "Which end holds the problem?"),
    done: (s) => s.right >= s.seq.length && okWindow(s, s.left, s.right),
  };

  // ---- 3. Shortest window with formed/required ---------------------------------
  const counts = (s) => {
    const c = {};
    s.text.slice(s.left, s.right).forEach((ch) => (c[ch] = (c[ch] || 0) + 1));
    return c;
  };
  const formedOf = (s) => {
    const c = counts(s);
    return Object.keys(s.need).filter((ch) => (c[ch] || 0) >= s.need[ch]).length;
  };
  const covers = (s) => formedOf(s) === Object.keys(s.need).length;
  const NEEDS = [{ A: 1, B: 1, C: 1 }, { A: 2, B: 1 }, { A: 1, B: 1, C: 2 }];
  const cover = {
    id: "cover",
    intro: {
      problem: "Find the shortest stretch of letters that contains every needed letter, some more than once. The counters show how many of each you hold.",
      job: "Grow right until everything needed is inside. Then shrink left to make it shorter.",
      why: "Searching for the shortest valid window is a different loop from the longest one.",
    },
    title: "Shortest cover",
    goal: "Find the shortest window with every needed letter.",
    takeaway: "formed counts needs met, not letters seen. Once formed equals required, shrink to find shorter windows.",
    code: `need = Counter(t)
formed, required = 0, len(need)
for right, ch in enumerate(s):
    have[ch] += 1
    if have[ch] == need[ch]: formed += 1
    while formed == required:
        best = min(best, right - left + 1)
        ...`,
    rounds: 3,
    setup(rng, round) {
      const need = NEEDS[round];
      const n = [8, 9, 10][round];
      for (;;) {
        const text = Array.from({ length: n }, () => pick(rng, ["A", "B", "C", "D"]));
        const s = { text, need, left: 0, right: 0, best: 0 };
        // Needs enough room that a longer window than the shortest one has to be shrunk.
        const test = { ...s, right: n };
        let short = n + 1;
        for (let l = 0; l < n; l++) for (let r = l + 1; r <= n; r++) if (covers({ ...test, left: l, right: r })) short = Math.min(short, r - l);
        if (short < n - 2) return s;
      }
    },
    prompt: (s) => `Shortest window containing ${Object.entries(s.need).map(([c, k]) => (k > 1 ? `${k} ${c}s` : c)).join(", ")}.`,
    view(s) {
      const c = counts(s);
      const need = Object.fromEntries(Object.entries(s.need).map(([ch, k]) => [ch, `${c[ch] || 0} / ${k}`]));
      return (
        cells(s.text, {
          index: true,
          cls: (i) => (i >= s.left && i < s.right ? "is-on" : i < s.left ? "is-dim" : ""),
          tag: (i) => [i === s.left && "left", i === s.right - 1 && "right"].filter(Boolean).join(" "),
        }) +
        chips({ ...need, Formed: `${formedOf(s)} of ${Object.keys(s.need).length}`, Shortest: s.best || "–" }) +
        picks([{ label: "Grow right →", move: "grow" }, { label: "Shrink left →", move: "shrink" }])
      );
    },
    play(s, move) {
      const ok = covers(s);
      if (move === "grow") {
        if (ok) return { ok: false, say: "It already covers everything. A longer window can't be shorter." };
        if (s.right >= s.text.length) return { ok: false, say: "Nothing left to add." };
        s.right++;
      } else {
        if (!ok) return { ok: false, say: `Dropping ${s.text[s.left] ?? "anything"} can't bring back what is missing.` };
        s.left++;
      }
      if (covers(s)) s.best = s.best ? Math.min(s.best, s.right - s.left) : s.right - s.left;
      return { ok: true, say: covers(s) ? `Covers it with ${s.right - s.left}.` : "" };
    },
    best: (s) => (covers(s) ? "shrink" : "grow"),
    hint: (s) => (covers(s) ? "Everything is there. Can it be tighter?" : "Is anything still missing?"),
    done: (s) => s.right >= s.text.length && !covers(s),
  };

  // ---- 4. Rolling hash ---------------------------------------------------------
  const BASE = 10;
  const modPow = (L, mod) => {
    let h = 1;
    for (let i = 1; i < L; i++) h = (h * BASE) % mod;
    return h;
  };
  const hashOf = (digits, mod) => digits.reduce((h, d) => (h * BASE + d) % mod, 0);
  const eqList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const winOf = (s) => s.digits.slice(s.lo, s.lo + s.L);
  const roll = {
    id: "roll",
    intro: {
      problem: "A hash is a short number that stands for a block of digits. You want the pattern's hash to show up while sliding over the text.",
      job: "Slide with drop, shift, add. If the hash matches, compare the real digits before you report.",
      why: "Each slide takes constant time, however long the pattern is.",
    },
    title: "Rolling hash",
    goal: "Slide a fingerprint along the digits and spot the pattern.",
    takeaway: "Drop the leading digit, shift, add the new one: O(1) per slide. A matching hash is only a candidate, so check the text.",
    code: `h = (h - code[s[right - L]] * high) % mod   # drop
h = (h * base) % mod                        # shift
h = (h + code[s[right]]) % mod              # add
if h == target and s[right-L+1:right+1] == pat: ...`,
    rounds: 3,
    setup(rng, round) {
      const L = 3;
      const mod = round === 0 ? 1000000007 : 97;
      for (;;) {
        const p = Array.from({ length: L }, (_, i) => int(rng, i ? 0 : 1, 9));
        const ph = hashOf(p, mod);
        let digits;
        if (round === 2) {
          // A different window with the same fingerprint comes first.
          const twins = [];
          for (let v = 100; v < 1000; v++) {
            const d = [Math.floor(v / 100), Math.floor(v / 10) % 10, v % 10];
            if (!eqList(d, p) && hashOf(d, mod) === ph) twins.push(d);
          }
          if (!twins.length) continue;
          digits = [...pick(rng, twins), ...p];
        } else {
          const at = int(rng, 1, 3);
          digits = Array.from({ length: 6 }, () => int(rng, 0, 9));
          p.forEach((d, i) => (digits[at + i] = d));
          let clean = true;
          let firstAt = -1;
          for (let lo = 0; lo + L <= 6; lo++) {
            const w = digits.slice(lo, lo + L);
            if (eqList(w, p)) firstAt = firstAt < 0 ? lo : firstAt;
            else if (hashOf(w, mod) === ph) clean = false;
          }
          if (!clean || firstAt < 1) continue;
        }
        return { digits, L, mod, p, ph, lo: 0, h: hashOf(digits.slice(0, L), mod), step: 0, found: false, looked: -1 };
      }
    },
    prompt: (s) => `Find ${s.p.join("")} in the digits. Each slide: drop, shift, add.`,
    view(s) {
      const stage = ["", "after drop", "after shift"][s.step];
      return (
        cells(s.digits, { cls: (i) => (i >= s.lo && i < s.lo + s.L ? "is-on" : i < s.lo ? "is-dim" : "") }) +
        chips({ Pattern: `${s.p.join("")} → ${s.ph}`, Hash: s.h + (stage ? ` ${stage}` : ""), ...(s.mod < 1000 ? { Mod: s.mod } : {}) }) +
        picks([
          { label: "Drop the leading digit", move: "drop" },
          { label: "Shift (× 10)", move: "shift" },
          { label: "Add the new digit", move: "add" },
          { label: "Compare the text", move: "compare" },
          { label: "Report a match", move: "report" },
        ])
      );
    },
    play(s, move) {
      const { L, mod } = s;
      const same = eqList(winOf(s), s.p);
      const hashEq = s.h === s.ph && s.step === 0;
      const next = ["drop", "shift", "add"][s.step];
      if (move === "compare") {
        if (!hashEq) return { ok: false, say: "Different hashes mean different text. No need to look." };
        s.looked = s.lo;
        return { ok: true, say: same ? "The text matches too." : `Same hash, different text: ${winOf(s).join("")} is not ${s.p.join("")}.` };
      }
      if (move === "report") {
        if (!hashEq) return { ok: false, say: "The hash doesn't match this window." };
        if (!same) return { ok: false, say: `${winOf(s).join("")} only shares the hash. It is not ${s.p.join("")}.` };
        s.found = true;
        return { ok: true, say: "Confirmed: the hash and the text agree." };
      }
      if (move !== next) {
        if (move === "shift" && s.step === 0) return { ok: false, say: `Shifting first pushes the leaving ${s.digits[s.lo]} up a place, so dropping it no longer works. Drop first.` };
        if (move === "add") return { ok: false, say: "Add last. Added earlier, the new digit would be multiplied by 10 as well." };
        return { ok: false, say: move === "drop" ? "The leading digit is already dropped." : "Shift comes after dropping and before adding." };
      }
      if (move === "drop") {
        if (s.lo + L >= s.digits.length) return { ok: false, say: "No more digits to slide in." };
        if (hashEq && same) return { ok: false, reset: true, say: "You slid past a real match. A matching hash needs a look." };
        s.h = (((s.h - s.digits[s.lo] * modPow(L, mod)) % mod) + mod) % mod;
        s.step = 1;
        return { ok: true, say: `${s.digits[s.lo]} leaves, from the ${BASE ** (L - 1)}s place.` };
      }
      if (move === "shift") {
        s.h = (s.h * BASE) % mod;
        s.step = 2;
        return { ok: true, say: `Every kept digit moves up one place.` };
      }
      s.h = (s.h + s.digits[s.lo + L]) % mod;
      s.step = 0;
      s.lo++;
      return { ok: true, say: `${s.digits[s.lo + L - 1]} joins. Hash ${s.h}.` };
    },
    best(s) {
      const hashEq = s.h === s.ph && s.step === 0;
      if (hashEq && s.looked !== s.lo) return "compare";
      if (hashEq && eqList(winOf(s), s.p)) return "report";
      return ["drop", "shift", "add"][s.step];
    },
    hint: (s) => (s.h === s.ph && s.step === 0 ? "A matching hash proves little. Look at the text." : "Order matters: the leaving digit sits in the leading place."),
    done: (s) => s.found,
  };

  // ---- 5. When a window breaks ---------------------------------------------------
  // The grow/shrink answer for "longest run with total <= S", and the true one.
  const windowLongest = (a, S) => {
    let left = 0;
    let total = 0;
    let best = 0;
    for (let right = 0; right < a.length; right++) {
      total += a[right];
      while (total > S && left <= right) total -= a[left++];
      best = Math.max(best, right - left + 1);
    }
    return best;
  };
  const trueLongest = (a, S) => {
    let best = 0;
    for (let i = 0; i < a.length; i++) {
      let total = 0;
      for (let j = i; j < a.length; j++) {
        total += a[j];
        if (total <= S) best = Math.max(best, j - i + 1);
      }
    }
    return best;
  };
  const breaks = (a, S) => windowLongest(a, S) !== trueLongest(a, S);
  const breaker = {
    id: "breaker",
    intro: {
      problem: "The grow and shrink method finds the longest run with a total at most S. It was built for positive numbers.",
      job: "Click the list where the method's answer is wrong. Each box shows a list.",
      why: "Knowing when a method fails is as useful as knowing how it works.",
    },
    title: "Break the window",
    goal: "Find the list where grow-and-shrink gives the wrong answer.",
    takeaway: "Shrinking only works if a smaller window can never become valid by growing. Negatives break that, so use prefix sums.",
    rounds: 3,
    setup(rng, round) {
      const S = int(rng, 3, 6);
      const make = () => Array.from({ length: 6 }, () => int(rng, -4, 6));
      const positive = () => Array.from({ length: 6 }, () => int(rng, 1, 6));
      for (;;) {
        const pool = Array.from({ length: 30 }, make);
        const bad = pool.filter((a) => breaks(a, S));
        const okNeg = pool.filter((a) => !breaks(a, S) && a.some((v) => v < 0));
        if (!bad.length || !okNeg.length) continue;
        const arrs = shuffle(rng, [positive(), okNeg[0], bad[0], round === 0 ? positive() : pick(rng, pool)]);
        return { arrs, S, won: false, tried: [] };
      }
    },
    prompt: (s) => `Longest run with total at most **${s.S}**. Click a list where the window method gets it wrong.`,
    view: (s) =>
      `<div class="g-row">${s.arrs
        .map((a, i) => box(`[${a.join(", ")}]`, { move: s.won ? "" : `list:${i}`, cls: s.won && breaks(a, s.S) ? "is-good" : s.tried.includes(i) ? "is-dim" : "" }))
        .join("")}</div>`,
    play(s, move) {
      const i = Number(move.split(":")[1]);
      const a = s.arrs[i];
      const [w, t] = [windowLongest(a, s.S), trueLongest(a, s.S)];
      if (!breaks(a, s.S)) {
        if (!s.tried.includes(i)) s.tried.push(i);
        return { ok: false, say: a.some((v) => v < 0) ? `Both say ${t}. This one has negatives, but shrinking never lost a window.` : `Both say ${t}. With no negatives, shrinking is safe.` };
      }
      s.won = true;
      return { ok: true, say: `The window says ${w}, but a run of ${t} exists. Shrinking dropped a number it still needed.` };
    },
    best: (s) => `list:${s.arrs.findIndex((a) => breaks(a, s.S))}`,
    hint: () => "A negative can let a dropped window recover. Try one.",
    done: (s) => s.won,
  };

  // ---- 6. Which window? -----------------------------------------------------------
  const JOBS = [
    ["Best total of any 5 days in a row", "fixed", "The length is given: slide a fixed window."],
    ["Does s2 hold a rearrangement of s1?", "fixed", "Every candidate is as long as s1."],
    ["Is any 3 readings in a row averaging above 40?", "fixed", "The length is given."],
    ["Longest stretch with no repeated letter", "grow", "The length is the unknown, and shrinking repairs it."],
    ["Shortest run of positive days totalling 100+", "grow", "Positive numbers keep the rule monotonic."],
    ["Longest run with at most 2 kinds of fruit", "grow", "Dropping from the left can repair it."],
    ["Count runs summing to exactly k, negatives allowed", "none", "Negatives break shrinking. Use prefix sums and a map."],
    ["Longest run totalling at most S, negatives allowed", "none", "Adding a negative can fix a total, so shrinking misleads."],
    ["Best total of any 3 numbers, not nearby", "none", "Not contiguous, so no window."],
  ];
  const KINDS = [["fixed", "Fixed window"], ["grow", "Grow and shrink"], ["none", "Not a window"]];
  const WHY = {
    fixed: "A fixed window needs the length handed to you.",
    grow: "Grow and shrink needs a rule that dropping from the left can repair.",
    none: "A plain window needs a contiguous run and a rule that shrinking can repair.",
  };
  const which = {
    id: "which",
    intro: {
      problem: "Each card is a question about a list. A fixed window has a given length. Grow and shrink needs a rule that dropping from the left can repair.",
      job: "Drag each question to the window it needs, or to Not a window.",
      why: "Choosing the right method before you code is half the solution.",
    },
    title: "Which window?",
    goal: "Choose the right window for each question, or none.",
    takeaway: "Length given: fixed. Length unknown and shrinking repairs it: grow and shrink. Negatives or non-contiguous: no window.",
    rounds: 2,
    setup(rng, round) {
      const jobs = KINDS.flatMap(([kind]) => shuffle(rng, JOBS.map((_, i) => i).filter((i) => JOBS[i][1] === kind)).slice(0, round + 1));
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Drag each question to the window it needs.",
    view(s) {
      return (
        `<div class="g-row">${s.todo.map((i) => box(JOBS[i][0], { drag: `job:${i}`, key: `job${i}`, cls: "wide" })).join("")}</div>` +
        `<div class="g-bins">${KINDS.map(([kind, label]) => bin(label, s.placed.filter((i) => JOBS[i][1] === kind).map((i) => box(JOBS[i][0], { key: `job${i}`, cls: "wide is-good" })).join(""), { drop: kind })).join("")}</div>`
      );
    },
    play(s, move) {
      const [from, kind] = move.split(">");
      const i = Number(from.split(":")[1]);
      if (JOBS[i][1] !== kind) return { ok: false, say: WHY[kind] };
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: JOBS[i][2] };
    },
    best: (s) => `job:${s.todo[0]}>${JOBS[s.todo[0]][1]}`,
    hint: () => "Is the length given? Can negatives appear? Is it contiguous?",
    done: (s) => !s.todo.length,
  };

  LessonGames.add(4, {
    levels: [slide, longest, cover, roll, breaker, which],
    forge: [
      {
        completion: 0,
        brief: "Shortest run reaching the target: record, then shrink while it is valid.",
        decoys: ["window_sum -= nums[left]", "window_sum <= target", "max(best, right - left + 1)"],
        takeaway: "For shortest, the shrink loop runs while valid and records before each removal.",
      },
      {
        completion: 1,
        brief: "Slide a window of k and count the ones that meet the threshold.",
        decoys: ["arr[right - k + 1]", "right >= k", "arr[left]"],
        takeaway: "The element leaving is k behind. The first window is complete at k - 1.",
      },
      {
        completion: 2,
        brief: "Roll the hash along the DNA, and verify every hit.",
        decoys: ["code[s[right - L]] * base", "(h + code[s[right]]) % mod", "seen[h]"],
        takeaway: "Drop with the leading place value, shift and add, then confirm the text.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "Longest run of positive numbers with total at most S.",
        picks: ["Two pointers from both ends", "A fixed window of length S", "Grow right, shrink left while the total is over S", "Sort, then take the smallest"],
        answer: 2,
        why: "Positive numbers make the rule monotonic, and the length is the unknown.",
        miss: { 1: "S is a total, not a length." },
      },
      {
        check: 1,
        q: "Count runs that sum to exactly k, with negatives allowed.",
        picks: ["Shrink while the total is above k", "A fixed window of length k", "Prefix sums with a hash map", "Binary search on the length"],
        answer: 2,
        why: "A negative can lower a total, so shrinking has no safe rule.",
        miss: { 0: "With negatives, dropping may be wrong." },
      },
      {
        check: 2,
        q: "Final `left` and `best` on `\"abba\"`?",
        code: "seen = set(); left = best = 0\nfor right in range(len(s)):\n    while s[right] in seen:\n        seen.remove(s[left]); left += 1\n    seen.add(s[right])\n    best = max(best, right - left + 1)",
        picks: ["left = 1, best = 3", "left = 2, best = 2", "left = 3, best = 2", "left = 0, best = 4"],
        answer: 1,
        why: "The second b removes a and b. The last a joins `b`: left stays 2.",
        miss: { 0: "Jumping left to the old b's index plus one gives that, wrongly." },
      },
      {
        check: 3,
        q: "How does a shortest-window loop differ from a longest one?",
        picks: ["It shrinks while valid and records inside that loop", "It never shrinks", "It records only at the end", "It grows while valid"],
        answer: 0,
        why: "Only valid windows are candidates, so it records before each removal.",
      },
      {
        check: 4,
        q: "Why is a while loop inside the for loop only O(n)?",
        picks: ["The while loop runs once per step", "left only moves forward, at most n times in total", "Set operations are O(1)", "It is O(n²) in the worst case"],
        answer: 1,
        why: "Count total moves of left, not loop levels.",
        miss: { 2: "Needed, but not the reason." },
      },
      {
        check: 5,
        q: "Why can a window's left edge be dropped for good?",
        picks: ["It is the smallest value", "It was used in an earlier window", "Once it breaks the rule, it breaks it for every longer window", "The array is sorted"],
        answer: 2,
        why: "A window that is invalid at this left stays invalid as right grows. Two pointers argue the same way.",
      },
      {
        check: 6,
        q: "Which one needs a fixed window?",
        picks: ["Longest substring with at most k distinct", "Does s2 contain a rearrangement of s1?", "Shortest subarray with sum at least target", "Longest substring with no repeats"],
        answer: 1,
        why: "A rearrangement of s1 is exactly len(s1) long. The others ask for the longest or shortest.",
      },
      {
        check: 7,
        q: "Rabin-Karp: the hashes match. Why compare the text?",
        picks: ["The hash covers only the first and last characters", "The rolling update drifts away from the true hash", "Different strings can share a hash, so a hit is only a candidate", "It need not: equal hashes mean equal text"],
        answer: 2,
        why: "There are more strings than hash values. Equal text gives equal hashes, not the reverse.",
        miss: { 1: "The rolling update is exact." },
      },
      {
        check: 8,
        q: "Mod 97, `\"31415\"`, L = 3, window `314` has hash 23 and `high` = 3. Hash of `141`?",
        picks: ["37", "10", "44", "141"],
        answer: 2,
        why: "(23 - 3·3) = 14, then 14·10 + 1 = 141, and 141 mod 97 = 44.",
        miss: { 0: "That skips dropping the 3.", 1: "That drops with the wrong place value." },
      },
    ],
  });
})();
