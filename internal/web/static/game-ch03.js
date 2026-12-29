// Chapter 3, Two Pointers. The reference for writing a chapter's levels; see
// docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, bars, picks, chips, box, bin } = LessonGames.kit;

  const sorted = (list) => [...list].sort((a, b) => a - b);

  // ---- 1. Opposite ends on a sorted list ----------------------------------
  const squeeze = {
    id: "squeeze",
    intro: {
      problem: "The numbers are sorted, smallest to largest. Somewhere in them are two that add up to the target.",
      job: "Compare the two ends with the target. Click an end to throw it out for good, or claim the pair when the sum matches.",
      why: "Trying every pair of 100,000 numbers takes 5 billion checks. This way takes under 100,000.",
    },
    title: "Squeeze",
    goal: "Find the pair by throwing away numbers that can't be in it.",
    takeaway: "Sorted order turns one sum into proof: too big kills the right end, too small kills the left.",
    code: `left, right = 0, len(nums) - 1
while left < right:
    total = nums[left] + nums[right]
    if total == target: return True
    if total < target: left += 1
    else: right -= 1`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 7, 9][round];
      for (;;) {
        const nums = sorted(distinct(rng, n, 1, n * 3));
        const i = int(rng, 1, n - 3);
        const j = int(rng, i + 1, n - 2);
        const s = { nums, target: nums[i] + nums[j], left: 0, right: n - 1, found: false };
        // The first pair shown must not already be the answer.
        if (nums[0] + nums[n - 1] !== s.target) return s;
      }
    },
    prompt: (s) => `Which pair adds to **${s.target}**? Click an end to throw it away, or claim the pair.`,
    view(s) {
      const inside = (i) => i >= s.left && i <= s.right;
      const end = (i) => i === s.left || i === s.right;
      return (
        cells(s.nums, {
          cls: (i) => (!inside(i) ? "is-dim" : end(i) ? (s.found ? "is-good" : "is-on") : ""),
          move: (i) => !s.found && end(i) && (i === s.left ? "drop:left" : "drop:right"),
          title: (i) => end(i) && `throw away ${s.nums[i]}`,
          tag: (i) => (i === s.left ? "left" : i === s.right ? "right" : ""),
        }) +
        chips({ Sum: `${s.nums[s.left]} + ${s.nums[s.right]} = ${s.nums[s.left] + s.nums[s.right]}`, Target: s.target }) +
        (s.found ? "" : picks([{ label: "That's the pair", move: "claim" }]))
      );
    },
    play(s, move) {
      const [a, b] = [s.nums[s.left], s.nums[s.right]];
      const sum = a + b;
      if (move === "claim") {
        if (sum !== s.target) return { ok: false, say: `${a} + ${b} is ${sum}, not ${s.target}.` };
        s.found = true;
        return { ok: true, say: `Found it. The other pairs never needed checking.` };
      }
      if (sum === s.target) return { ok: false, say: `Look at the sum again before you throw anything away.` };
      if (move === "drop:left") {
        if (sum > s.target) return { ok: false, say: `Without ${a}, every sum with ${b} gets even bigger. Which end is too big?` };
        s.left++;
        return { ok: true, say: `${b} was ${a}'s biggest partner and it still fell short. ${a} is out for good.` };
      }
      if (sum < s.target) return { ok: false, say: `Without ${b}, every sum with ${a} gets even smaller. Which end is too small?` };
      s.right--;
      return { ok: true, say: `${a} was ${b}'s smallest partner and it was still too much. ${b} is out for good.` };
    },
    best(s) {
      const sum = s.nums[s.left] + s.nums[s.right];
      return sum === s.target ? "claim" : sum < s.target ? "drop:left" : "drop:right";
    },
    hint: () => "Too big or too small? Only one end can be to blame.",
    done: (s) => s.found,
  };

  // ---- 2. Read and write pointers -----------------------------------------
  const compactor = {
    id: "compactor",
    intro: {
      problem: "A list has junk mixed in. You must pack the good numbers at the front, inside the same list, with no spare list to copy into.",
      job: "You read one number at a time. Click the slot a good number should go in, or bin it if it's junk.",
      why: "Deleting from the middle shifts everything after it, every time. Packing touches each number once.",
    },
    title: "Compactor",
    goal: "Pack the keepers to the front without a second list.",
    takeaway: "`write` marks the next free slot. It never passes `read`, so nothing unread is ever lost.",
    code: `write = 0
for read in range(len(nums)):
    if nums[read] != bad:
        nums[write] = nums[read]
        write += 1`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 7, 8][round];
      const bad = int(rng, 1, 9);
      const others = distinct(rng, n, 1, 20).filter((v) => v !== bad);
      const nums = others.slice(0, n - [2, 3, 4][round]);
      while (nums.length < n) nums.push(bad);
      const mixed = shuffle(rng, nums);
      // Start with a junk value or a keeper, but always leave something to move.
      const i = mixed.indexOf(bad);
      if (i > 1) [mixed[1], mixed[i]] = [mixed[i], mixed[1]];
      return { nums: mixed, bad, read: 0, write: 0 };
    },
    prompt: (s) =>
      s.read < s.nums.length
        ? `Reading **${s.nums[s.read]}**. Junk is **${s.bad}**. Click the slot it belongs in, or bin it.`
        : `Packed: ${s.write} kept.`,
    view(s) {
      const live = s.read < s.nums.length;
      return (
        cells(s.nums, {
          index: true,
          cls: (i) => (i < s.write ? "is-good" : i === s.read ? "is-on" : i < s.read ? "is-dim" : ""),
          move: (i) => live && `put:${i}`,
          title: (i) => live && `slot ${i}, holding ${s.nums[i]}`,
          tag: (i) => [i === s.read && "read", i === s.write && "write"].filter(Boolean).join(" "),
        }) + (live ? picks([{ label: "Bin it", move: "skip" }]) : "")
      );
    },
    play(s, move) {
      const v = s.nums[s.read];
      if (move === "skip") {
        if (v !== s.bad) return { ok: false, say: `${v} isn't junk. Bin it and it's gone from the answer.` };
        s.read++;
        return { ok: true, say: "Only `read` moves. The free slot stays where it is." };
      }
      const i = Number(move.split(":")[1]);
      if (v === s.bad) return { ok: false, say: `${v} is junk. It doesn't get a slot.` };
      if (i < s.write) return { ok: false, say: `Slot ${i} already holds a keeper. You'd overwrite ${s.nums[i]}.` };
      if (i > s.write) return { ok: false, say: `That leaves a gap at slot ${s.write}. Keepers must sit side by side.` };
      s.nums[s.write] = v;
      s.write++;
      s.read++;
      return { ok: true, say: "Copied. Both pointers move." };
    },
    best: (s) => (s.nums[s.read] === s.bad ? "skip" : `put:${s.write}`),
    hint: () => "Keepers go in the first free slot, the one tagged `write`.",
    done: (s) => s.read >= s.nums.length,
  };

  // ---- 3. Sort, fix one, pair-search the rest -------------------------------
  function trios(nums) {
    const out = new Set();
    for (let i = 0; i < nums.length; i++)
      for (let j = i + 1; j < nums.length; j++)
        for (let k = j + 1; k < nums.length; k++) if (nums[i] + nums[j] + nums[k] === 0) out.add([nums[i], nums[j], nums[k]].join(", "));
    return [...out];
  }
  // What the algorithm does next: skip a repeated fixed value, bank a match,
  // or move the end that can't help.
  function trioNext(s) {
    const { nums, fix, left, right } = s;
    if (fix > 0 && nums[fix] === nums[fix - 1]) return "skip";
    if (left >= right) return "skip";
    const sum = nums[fix] + nums[left] + nums[right];
    return sum === 0 ? "bank" : sum < 0 ? "left" : "right";
  }
  const trio = {
    id: "trio",
    intro: {
      problem: "The list is sorted and has negatives. A trio is three of its numbers that add to 0. One number stays fixed while you hunt for the other two.",
      job: "Move `left` and `right` between the fixed number and the end. Bank each different trio once.",
      why: "Testing every trio of 1,000 numbers takes 166 million checks. This takes about half a million.",
    },
    title: "Zero trio",
    goal: "Find every trio that sums to 0, with no repeats.",
    takeaway: "Fix one number and the rest is a pair search. Sorting puts twins side by side, so repeats are easy to skip.",
    rounds: 3,
    setup(rng, round) {
      const n = [5, 6, 7][round];
      for (;;) {
        const nums = sorted(Array.from({ length: n }, () => int(rng, -4, 4)));
        const all = trios(nums);
        const twins = nums.some((v, i) => i && v < 0 && v === nums[i - 1]);
        const wanted = round === 0 ? all.length === 1 : all.length === 2 && twins;
        if (wanted && nums[0] < 0) return { nums, fix: 0, left: 1, right: n - 1, bank: [], total: all.length };
      }
    },
    prompt: (s) => `**${s.nums[s.fix]}** is fixed. Steer \`left\` and \`right\` until all three sum to 0.`,
    view(s) {
      const live = trioNext(s) && s.bank.length < s.total;
      const sum = s.left < s.right ? s.nums[s.fix] + s.nums[s.left] + s.nums[s.right] : "–";
      return (
        cells(s.nums, {
          cls: (i) => (i === s.fix ? "is-mark" : i < s.left || i > s.right ? "is-dim" : i === s.left || i === s.right ? "is-on" : ""),
          tag: (i) => [i === s.fix && "fixed", i === s.left && "left", i === s.right && "right"].filter(Boolean).join(" "),
        }) +
        chips({ Sum: sum, Found: `${s.bank.length} of ${s.total}` }) +
        (live
          ? picks([
              { label: "Move left →", move: "left" },
              { label: "← Move right", move: "right" },
              { label: "Bank this trio", move: "bank" },
              { label: "Next fixed number", move: "skip" },
            ])
          : "") +
        (s.bank.length ? `<div class="g-row">${s.bank.map((t) => box(t, { cls: "is-good" })).join("")}</div>` : "")
      );
    },
    play(s, move) {
      const want = trioNext(s);
      const { nums } = s;
      const twin = s.fix > 0 && nums[s.fix] === nums[s.fix - 1];
      const sum = nums[s.fix] + nums[s.left] + nums[s.right];
      if (move !== want) {
        if (twin) return { ok: false, say: `You already fixed a ${nums[s.fix]}. This twin finds the same trios again.` };
        if (want === "skip") return { ok: false, say: "The pointers have met. No pairs are left for this fixed number." };
        if (want === "bank") return { ok: false, say: "Check the sum. That's a zero." };
        if (move === "skip") return { ok: false, say: "There are still pairs to try with this fixed number." };
        if (move === "bank") return { ok: false, say: `That sums to ${sum}, not 0.` };
        return { ok: false, say: sum < 0 ? `${sum} is too small. Which move makes it bigger?` : `${sum} is too big. Which move makes it smaller?` };
      }
      if (move === "skip") {
        s.fix++;
        s.left = s.fix + 1;
        s.right = nums.length - 1;
        return { ok: true, say: twin ? "Twin skipped." : "On to the next fixed number." };
      }
      if (move === "left") s.left++;
      if (move === "right") s.right--;
      if (move === "bank") {
        s.bank.push([nums[s.fix], nums[s.left], nums[s.right]].join(", "));
        const used = nums[s.left];
        while (s.left < s.right && nums[s.left] === used) s.left++;
        s.right--;
        return { ok: true, say: `Banked. \`left\` jumps past every ${used}, or you'd bank it twice.` };
      }
      return { ok: true };
    },
    best: trioNext,
    hint: () => "Below 0, raise the small end. Above 0, lower the big end. Same fixed value as before? Skip it.",
    done: (s) => s.bank.length === s.total,
  };

  // ---- 4. Discard the limiting side ----------------------------------------
  const area = (h, l, r) => (r - l) * Math.min(h[l], h[r]);
  const walls = {
    id: "walls",
    intro: {
      problem: "Each bar is a wall. Pick two and water fills the space between them, only as high as the shorter wall. Area is distance times that height.",
      job: "You start with the outermost walls. Each turn, click the one to give up, until the walls meet.",
      why: "You find the biggest tank in one pass instead of measuring every pair of walls.",
    },
    title: "Flood walls",
    goal: "Trap the most water between two walls.",
    takeaway: "The shorter wall has already done its best. Every narrower tank that keeps it holds less, so drop it.",
    code: `while left < right:
    best = max(best, (right - left) * min(h[left], h[right]))
    if h[left] < h[right]: left += 1
    else: right -= 1`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 7, 8][round];
      for (;;) {
        const h = Array.from({ length: n }, () => int(rng, 1, 9));
        let top = 0;
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) top = Math.max(top, area(h, i, j));
        // The widest tank must not be the best one, or there is nothing to learn.
        if (area(h, 0, n - 1) < top && h[0] !== h[n - 1]) return { h, left: 0, right: n - 1, best: area(h, 0, n - 1) };
      }
    },
    prompt: (s) => (s.left < s.right ? "Click the wall to give up. The best tank so far is saved for you." : "The walls met. Every other tank was ruled out."),
    view(s) {
      const live = s.left < s.right;
      return (
        bars(s.h, {
          max: 9,
          move: (i) => live && (i === s.left ? "give:left" : i === s.right && "give:right"),
          cls: (i) => (i < s.left || i > s.right ? "is-dim" : i === s.left || i === s.right ? "is-on" : ""),
          title: (i) => `wall of height ${s.h[i]}`,
          tag: (i) => (i === s.left ? "left" : i === s.right ? "right" : ""),
        }) + chips({ "This tank": live ? `${s.right - s.left} × ${Math.min(s.h[s.left], s.h[s.right])} = ${area(s.h, s.left, s.right)}` : "–", Best: s.best })
      );
    },
    play(s, move) {
      const [l, r] = [s.h[s.left], s.h[s.right]];
      const left = move === "give:left";
      if (left ? l > r : r > l)
        return { ok: false, say: `Give up the tall one and the ${Math.min(l, r)} still caps the water, in a narrower tank.` };
      if (left) s.left++;
      else s.right--;
      const now = area(s.h, s.left, s.right);
      const better = s.left < s.right && now > s.best;
      if (better) s.best = now;
      return { ok: true, say: better ? `New best: ${now}.` : l === r ? "A tie: both walls limit it, so either can go." : "Safe: that wall could never do better." };
    },
    best: (s) => (s.h[s.left] < s.h[s.right] ? "give:left" : "give:right"),
    hint: () => "Which wall is holding the water level down?",
    done: (s) => s.left >= s.right,
  };

  // ---- 5. When to use it ---------------------------------------------------
  const JOBS = [
    ["Sorted prices, find two that sum to 90", "ends", "Sorted plus a pair: squeeze from both ends."],
    ["Is this word a palindrome?", "ends", "Compare the mirror positions, moving inward."],
    ["Sorted list, pair sum closest to 50", "ends", "A hash map only finds exact matches. The squeeze gets closest."],
    ["Drop every 0 from a list, no extra memory", "same", "One pointer reads, one writes."],
    ["Remove repeats from a sorted list in place", "same", "Read everything, write only new values."],
    ["Move the blanks to the back, keep the order", "same", "Write keepers to the front as you read."],
    ["Unsorted list, return the two original positions", "map", "Sorting would scramble the positions. Remember values in a map."],
    ["Unsorted stream, has this value shown up before?", "map", "Order tells you nothing here. Remember what you saw."],
    ["Unsorted list, count how often each word appears", "map", "Counting by value is a map's job."],
  ];
  const BINS = [["ends", "Two ends, moving in"], ["same", "Read + write"], ["map", "Hash map instead"]];
  const dispatch = {
    id: "dispatch",
    intro: {
      problem: "Each card is a small job. Each box is a way of doing it: two ends moving in, a read and a write position, or a hash map (a lookup table).",
      job: "Put every card in the box that does the job with the least work and memory.",
      why: "Real problems never say which tool to use. Spotting the clue is half the solution.",
    },
    title: "Dispatch",
    goal: "Send each job to the tool that fits.",
    takeaway: "Sorted, or limited by one side: two ends. Rewriting in place: read and write. Need positions in unsorted data: a map.",
    rounds: 2,
    setup(rng, round) {
      const jobs = BINS.flatMap(([kind]) => shuffle(rng, JOBS.map((_, i) => i).filter((i) => JOBS[i][1] === kind)).slice(0, round + 1));
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Drag each job to a tool, or tap the job and then the tool.",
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
        const why = { ends: "Two ends needs sorted data or mirror positions.", same: "Read + write is for rewriting a list in place.", map: "A map costs extra memory. Can order do the work instead?" };
        return { ok: false, say: why[kind] };
      }
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: JOBS[i][2] };
    },
    best: (s) => `job:${s.todo[0]}>${JOBS[s.todo[0]][1]}`,
    hint: () => "Ask: is it sorted? Am I rewriting it in place? Do I need the original positions?",
    done: (s) => !s.todo.length,
  };

  LessonGames.add(3, {
    levels: [squeeze, compactor, trio, walls, dispatch],
    forge: [
      {
        completion: 0,
        brief: "Square a sorted list with negatives, and keep it sorted. The biggest square is at one of the ends.",
        decoys: ["abs(nums[left])", "left -= 1", "right += 1"],
        takeaway: "Two ends again, but filling the answer from the back.",
      },
      {
        completion: 1,
        brief: "Push every 0 to the back, in place, keeping the rest in order.",
        decoys: ["nums[read] == 0", "nums[write] != 0", "write = read"],
        takeaway: "`nums[:write]` always holds the nonzero values seen so far, in order.",
      },
    ],
    boss: [
      { check: 0, q: "Sorted `[1, 2, 4, 7, 11]`, target 9. Your ends are 1 and 11. Next?", picks: ["Drop 1", "Drop 11", "Drop both", "Give up: no pair"], answer: 1, why: "1 is the smallest partner 11 can get, and 12 is still too big.", miss: { 0: "That only makes the sum bigger.", 2: "Only one end is proven useless.", 3: "2 + 7 is still in there." } },
      { check: 1, q: "`remove_duplicates([0, 0, 1, 1, 1, 2])` returns what?", picks: ["3, front is `[0, 1, 2]`", "6, nothing changes", "2, front is `[0, 1]`", "3, front is `[0, 1, 1]`"], answer: 0, why: "Only values that differ from the last keeper get written." },
      { check: 2, q: "**Unsorted** list. Find two numbers that hit a target and return their original positions.", picks: ["Two ends, as is", "Hash map of value to position", "Sort, then two ends", "Read + write"], answer: 1, why: "No order to squeeze, and sorting would scramble the positions.", miss: { 0: "Unsorted means a sum proves nothing.", 2: "Sorting scrambles the positions you must return." } },
      { check: 3, q: "Find out if a list has repeats using O(1) extra memory. You may change the list.", picks: ["Sort it, compare neighbours", "Use a dict", "Keep a list of seen values", "Two ends on the unsorted list"], answer: 0, why: "Sorting puts twins side by side. It trades O(n) time for O(n log n) but saves the memory." },
      { check: 4, q: "What stays true after every squeeze move?", picks: ["If a pair exists, it is still between the pointers", "The sum gets closer to the target", "Both pointers have moved the same number of times", "The middle value is part of the answer"], answer: 0, why: "Each move only drops a number proven to be in no answer. That's the invariant.", miss: { 1: "The sum can overshoot and swing back." } },
      { check: 5, q: "When do two pointers beat a hash map for a pair sum?", picks: ["The list is unsorted and you need positions", "The list is sorted, or memory must be O(1)", "Always", "Only when the numbers are positive"], answer: 1, why: "They also find the **closest** sum, which a lookup can't.", miss: { 0: "That's exactly the map's home turf." } },
    ],
  });
})();
