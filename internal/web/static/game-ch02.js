// Chapter 2, Arrays and Hash Maps. Levels follow docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, box, bin, ask } = LessonGames.kit;

  const sortedAsc = (list) => [...list].sort((a, b) => a - b);

  // ---- 1. What a shift costs ------------------------------------------------
  // In order service, with the oldest ticket at the front of a plain list, the
  // rest can only be afforded if a deque or a reversal fits in the shifts left.
  const cantFinish = (s) => {
    const n = s.items.length;
    if (!s.fifo || s.deque || n <= 1) return false;
    const descending = s.items.every((v, i) => !i || v < s.items[i - 1]);
    return !descending && s.left < n;
  };
  const shift = {
    id: "shift",
    intro: {
      problem: "People wait in a line stored as a list. Taking one out of the front makes everyone behind slide forward one place. Each slide is a shift.",
      job: "Serve the whole line before the shifts run out. Pick which end to serve from.",
      why: "Hidden shifts make code slow. Knowing which end is cheap avoids them.",
    },
    title: "Shifting line",
    goal: "Serve everyone without running out of shifts.",
    takeaway: "A list moves every item behind a removal. The end is free, the front costs n. A deque makes both ends free.",
    code: `queue.pop(0)          # O(n): the rest shift left
queue.pop()           # O(1): nothing moves
from collections import deque
q = deque(queue)
q.popleft()           # O(1)`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 6, 8][round];
      return { items: sortedAsc(distinct(rng, n, 10, 99)), left: [4, n + 1, n + 1][round], tools: round > 0, fifo: round > 0, deque: false };
    },
    prompt: (s) => (s.fifo ? "Serve the lowest ticket first, then the next." : "Empty the line before the shifts run out."),
    view(s) {
      const n = s.items.length;
      return (
        cells(s.items, { tag: (i) => (i === 0 ? "front" : i === n - 1 ? "back" : "") }) +
        chips({ "Shifts left": s.left, Holds: s.deque ? "deque" : "list" }) +
        picks([
          { label: "Serve the front `pop(0)`", move: "front" },
          { label: "Serve the back `pop()`", move: "back" },
          ...(s.tools ? [{ label: "Reverse the list", move: "reverse" }, { label: "Switch to a deque", move: "deque" }] : []),
        ])
      );
    },
    play(s, move) {
      const n = s.items.length;
      const spend = (cost, what) => {
        if (cost > s.left) return { ok: false, reset: true, say: `${what} moves ${cost} items but only ${s.left} shifts are left.` };
        s.left -= cost;
        return null;
      };
      if (move === "reverse" || move === "deque") {
        if (!s.tools) return { ok: false, say: "Not available this round." };
        if (move === "deque" && s.deque) return { ok: false, say: "Already a deque." };
        const out = spend(n, move === "reverse" ? "Reversing" : "Copying into a deque");
        if (out) return out;
        if (move === "reverse") s.items.reverse();
        else s.deque = true;
        return { ok: true, say: `${n} items moved once.` };
      }
      const front = move === "front";
      const at = front ? 0 : n - 1;
      const who = s.items[at];
      if (s.fifo && who !== Math.min(...s.items)) return { ok: false, say: `Ticket ${who} is not the oldest. ${Math.min(...s.items)} waits longer.` };
      const cost = front && !s.deque ? n - 1 : 0;
      const out = spend(cost, "pop(0)");
      if (out) return out;
      s.items.splice(at, 1);
      const said = cost ? `Ticket ${who} served. ${cost} items slid left.` : `Ticket ${who} served. Nothing else moved.`;
      if (cantFinish(s)) return { ok: false, reset: true, say: `${said} Only ${s.left} shifts left: not enough to keep serving the front.` };
      return { ok: true, say: said };
    },
    best(s) {
      if (!s.fifo) return "back";
      const oldest = Math.min(...s.items);
      if (s.items[s.items.length - 1] === oldest) return "back";
      if (s.deque) return "front";
      return "deque";
    },
    hint: (s) => (s.fifo ? "Can you make the front as cheap as the back?" : "Which end moves nothing?"),
    done: (s) => !s.items.length,
  };

  // ---- 2. Buckets and collisions --------------------------------------------
  const BUCKETS = 5;
  const bucketOf = (k) => k % BUCKETS;
  const buckets = {
    id: "buckets",
    intro: {
      problem: "A hash table stores keys in a few buckets. A key's bucket is its remainder after dividing by 5, written key mod 5.",
      job: "Drag each key to its bucket. Then find a number by opening just one bucket.",
      why: "Opening one bucket instead of every key is why set and dict lookups are fast.",
    },
    title: "Buckets",
    goal: "Hash keys into buckets, then find one without searching.",
    takeaway: "Hash the key, and only one bucket can hold it. Keys sharing a bucket is a collision: normal, and still fast on average.",
    code: `bucket = hash(key) % len(table)
# a lookup opens only that bucket`,
    rounds: 3,
    setup(rng, round) {
      const make = (b) => b + BUCKETS * int(rng, 1, 9);
      if (round < 2) {
        const spots = distinct(rng, round === 0 ? 4 : 4, 0, BUCKETS - 1);
        const keys = spots.map(make);
        if (round === 1) {
          let twin = make(spots[0]);
          while (keys.includes(twin)) twin = make(spots[0]);
          keys.push(twin);
        }
        return { mode: "place", todo: shuffle(rng, keys), table: Array.from({ length: BUCKETS }, () => []) };
      }
      const keys = [];
      const base = distinct(rng, 6, 1, 60);
      base.forEach((k) => keys.push(k));
      const table = Array.from({ length: BUCKETS }, () => []);
      keys.forEach((k) => table[bucketOf(k)].push(k));
      const chains = table.flat().filter((k) => table[bucketOf(k)].length > 1);
      let target;
      if (chains.length && int(rng, 0, 1)) target = pick(rng, chains);
      else {
        do target = int(rng, 1, 60);
        while (keys.includes(target) || !table[bucketOf(target)].length);
      }
      return { mode: "find", table, target, opened: -1 };
    },
    prompt: (s) => (s.mode === "place" ? "Bucket = key mod 5. Drag each key to its bucket." : `Bucket = key mod 5. Is **${s.target}** in the table? Open one bucket.`),
    view(s) {
      if (s.mode === "place") {
        const row = s.todo.map((k) => box(k, { drag: `key:${k}`, key: `k${k}` })).join("");
        return (
          `<div class="g-row">${row}</div>` +
          `<div class="g-bins">${s.table.map((b, j) => bin(`Bucket ${j}`, b.map((k) => box(k, { key: `k${k}`, cls: "is-good" })).join(""), { drop: `b:${j}` })).join("")}</div>`
        );
      }
      const open = (j) => s.opened === j;
      return (
        `<div class="g-bins">${s.table.map((b, j) => bin(`Bucket ${j}`, open(j) ? b.map((k) => box(k, { cls: k === s.target ? "is-good" : "is-on" })).join("") || "empty" : b.length ? "?" : "")).join("")}</div>` +
        (s.opened < 0 ? picks(s.table.map((_, j) => ({ label: `Open bucket ${j}`, move: `open:${j}` }))) : "")
      );
    },
    play(s, move) {
      if (s.mode === "place") {
        const [from, to] = move.split(">");
        const k = Number(from.split(":")[1]);
        const j = Number(to.split(":")[1]);
        if (j !== bucketOf(k)) return { ok: false, say: `${k} mod ${BUCKETS} is ${bucketOf(k)}, not ${j}. Only bucket ${bucketOf(k)} will ever be checked for it.` };
        s.todo.splice(s.todo.indexOf(k), 1);
        s.table[j].push(k);
        return { ok: true, say: s.table[j].length > 1 ? `Collision: bucket ${j} holds ${s.table[j].length} keys now. That's normal.` : `${k} goes to bucket ${j}.` };
      }
      const j = Number(move.split(":")[1]);
      const home = bucketOf(s.target);
      if (j !== home) return { ok: false, say: `${s.target} mod ${BUCKETS} is ${home}. If it is anywhere, it is in bucket ${home}.` };
      s.opened = j;
      const len = s.table[j].length;
      return s.table[j].includes(s.target)
        ? { ok: true, say: `Found, after checking ${s.table[j].indexOf(s.target) + 1} of the ${len} in that bucket.` }
        : { ok: true, say: `Not in the table. Only ${len} key${len === 1 ? "" : "s"} to rule out, not all 6.` };
    },
    best: (s) => {
      if (s.mode === "find") return `open:${bucketOf(s.target)}`;
      return `key:${s.todo[0]}>b:${bucketOf(s.todo[0])}`;
    },
    hint: () => "What is the key mod 5?",
    done: (s) => (s.mode === "place" ? !s.todo.length : s.opened >= 0),
  };

  // ---- 3. Counting with a dict ----------------------------------------------
  const LINES = {
    add: { code: "counts[x] += 1" },
    one: { code: "counts[x] = 1" },
    set: { code: "seen.add(x)" },
    get: { code: "counts[x] = counts.get(x, 0) + 1" },
  };
  const tally = {
    id: "tally",
    intro: {
      problem: "You count how often each letter appears using a dict, which maps a letter to its count. A letter you have not seen has no entry yet.",
      job: "For each letter, pick the one line of code that updates the tally correctly.",
      why: "Counting is the base of many fast solutions, such as anagrams and most common word.",
    },
    title: "Tally",
    goal: "Count every letter with one line of code per step.",
    takeaway: "A new key has no count to add to; an old key must not be reset. `counts.get(x, 0) + 1` covers both.",
    code: `counts = {}
for x in word:
    counts[x] = counts.get(x, 0) + 1`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 7, 9][round];
      const alphabet = shuffle(rng, ["a", "b", "c", "d"]).slice(0, round === 2 ? 4 : 3);
      let stream;
      do stream = Array.from({ length: n }, () => pick(rng, alphabet));
      while (new Set(stream).size < 2 || new Set(stream).size === n);
      return { stream, i: 0, counts: {}, round };
    },
    prompt: (s) => (s.i < s.stream.length ? `Next letter: **${s.stream[s.i]}**. Which line updates the tally?` : "Tallied."),
    view(s) {
      const keys = ["add", "one", "set", ...(s.round === 2 ? ["get"] : [])];
      return (
        cells(s.stream, { cls: (i) => (i < s.i ? "is-good" : i === s.i ? "is-on" : "") }) +
        chips(Object.keys(s.counts).length ? s.counts : { empty: "–" }) +
        picks(keys.map((k) => ({ label: LINES[k].code, code: true, move: `line:${k}` })), { wide: true })
      );
    },
    play(s, move) {
      const k = move.split(":")[1];
      const x = s.stream[s.i];
      const has = x in s.counts;
      if (k === "set") return { ok: false, say: `A set records that \`${x}\` appeared, but forgets how many times.` };
      if (k === "add" && !has) return { ok: false, say: `KeyError: \`${x}\` has no count yet, so there is nothing to add to.` };
      if (k === "one" && has) return { ok: false, say: `\`${x}\` was ${s.counts[x]}. This resets it to 1 and loses the earlier ones.` };
      if (!(k in LINES)) return { ok: false, say: "Pick one of the lines." };
      s.counts[x] = has ? s.counts[x] + 1 : 1;
      s.i++;
      return { ok: true, say: has ? `\`${x}\` is now ${s.counts[x]}.` : `\`${x}\` starts at 1.` };
    },
    best(s) {
      if (s.round === 2) return "line:get";
      return `line:${s.stream[s.i] in s.counts ? "add" : "one"}`;
    },
    hint: (s) => `Has \`${s.stream[s.i]}\` been counted yet?`,
    done: (s) => s.i >= s.stream.length,
  };

  // ---- 4. Seen so far -------------------------------------------------------
  const seenLevel = {
    id: "seen",
    intro: {
      problem: "Find two numbers in a list that add up to the target. Checking every pair is slow. Instead, remember the numbers passed so far.",
      job: "For each number, type the partner it needs, look it up among earlier numbers, then store it.",
      why: "One pass with a dict replaces checking every pair.",
    },
    title: "Seen so far",
    goal: "Find two numbers that add to the target in a single pass.",
    takeaway: "Ask what partner this number needs, look it up among earlier numbers, and only then store it.",
    code: `seen = {}
for i, x in enumerate(nums):
    if target - x in seen:
        return [seen[target - x], i]
    seen[x] = i`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 6, 7][round];
      for (;;) {
        const nums = distinct(rng, n, 1, 14);
        const p = int(rng, 0, n - 3);
        const q = int(rng, p + 2, n - 1);
        const target = nums[p] + nums[q];
        if (round > 0) {
          // A number that is exactly half the target tempts you to pair it with itself.
          if (target % 2 || nums.includes(target / 2) === false) continue;
        }
        let first = n;
        for (let i = 0; i < n && first === n; i++) for (let j = 0; j < i; j++) if (nums[i] + nums[j] === target) first = i;
        if (first < 2) continue;
        return { nums, target, i: 0, seen: {}, looked: false, found: false };
      }
    },
    prompt: (s) => `Target **${s.target}**. Does anything seen so far pair with **${s.nums[s.i]}**?`,
    view(s) {
      const stored = Object.fromEntries(Object.entries(s.seen).map(([v, i]) => [v, `at ${i}`]));
      return (
        cells(s.nums, { index: true, cls: (i) => (s.found && i === s.i ? "is-good" : i < s.i ? "is-dim" : i === s.i ? "is-on" : "") }) +
        chips(Object.keys(stored).length ? stored : { seen: "empty" }) +
        (s.found ? "" : ask("need", "Partner to look up:") + picks([{ label: `Store ${s.nums[s.i]}, next`, move: "store" }]))
      );
    },
    play(s, move) {
      const x = s.nums[s.i];
      if (move === "store") {
        if (!s.looked)
          return { ok: false, say: s.target === 2 * x ? `${x} would find itself: ${x} + ${x} = ${s.target}. Look up first.` : "Look up the partner before you store, or a number can pair with itself." };
        s.seen[x] = s.i;
        s.i++;
        s.looked = false;
        return { ok: true, say: `${x} is stored at index ${s.i - 1}.` };
      }
      const need = Number(move.split("=")[1]);
      if (!Number.isFinite(need) || move.split("=")[1].trim() === "") return { ok: false, say: "Type the number you need." };
      if (need !== s.target - x) return { ok: false, say: `${x} + ? = ${s.target}. What completes it?` };
      s.looked = true;
      if (need in s.seen) {
        s.found = true;
        return { ok: true, say: `${need} was seen at index ${s.seen[need]}. The pair is ${s.seen[need]} and ${s.i}.` };
      }
      return { ok: true, say: `${need} hasn't appeared yet. Store ${x} for later numbers.` };
    },
    best(s) {
      return s.looked ? "store" : `need=${s.target - s.nums[s.i]}`;
    },
    hint: (s) => `${s.nums[s.i]} plus what makes ${s.target}?`,
    done: (s) => s.found,
  };

  // ---- 5. Cyclic sort -------------------------------------------------------
  const homeOf = (v) => v - 1;
  const canSwap = (s) => {
    const v = s.nums[s.i];
    return v >= 1 && v <= s.nums.length && s.nums[homeOf(v)] !== v;
  };
  const firstMisfit = (s) => s.nums.findIndex((v, j) => v !== j + 1);
  const home = {
    id: "home",
    intro: {
      problem: "A list of numbers 1 to n can store itself in order: number v belongs in slot v - 1. Some lists have a repeat, a gap or numbers out of range.",
      job: "At each slot, swap its number home or move on. Then click the first slot with the wrong number.",
      why: "It finds missing and repeated numbers with no extra memory.",
    },
    title: "Send it home",
    goal: "Use the list as its own table: put every number in its place.",
    takeaway: "Swap a value to slot v - 1 until its home is taken. Every swap settles a value for good, so it is O(n).",
    code: `for i in range(n):
    while 1 <= nums[i] <= n and nums[nums[i] - 1] != nums[i]:
        home = nums[i] - 1
        nums[i], nums[home] = nums[home], nums[i]`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 5, 6][round];
      const base = shuffle(rng, Array.from({ length: n }, (_, i) => i + 1));
      let nums = base;
      if (round === 1) {
        const [a, b] = distinct(rng, 2, 0, n - 1);
        nums = base.map((v, i) => (i === a ? base[b] : v));
      }
      if (round === 2) {
        const [a, b] = distinct(rng, 2, 0, n - 1);
        nums = base.map((v, i) => (i === a ? 0 : i === b ? n + pick(rng, [2, 3, 4]) : v));
      }
      if (nums.every((v, i) => v === i + 1)) nums = [...nums.slice(1), nums[0]];
      return { nums, i: 0, scan: false, round, over: false };
    },
    prompt(s) {
      if (s.over) return s.scan ? "Found it." : "Every number that can be home is home.";
      if (s.scan) return s.round === 1 ? "Placed. Click the slot that gives away the duplicate and the missing number." : "Placed. Click the slot that names the smallest missing number.";
      return `Slot ${s.i} holds **${s.nums[s.i]}**. Number v belongs in slot v - 1.`;
    },
    view(s) {
      return (
        cells(s.nums, {
          index: true,
          cls: (j) => (s.scan ? (j === firstMisfit(s) && s.over ? "is-bad" : s.nums[j] === j + 1 ? "is-good" : "") : j === s.i ? "is-on" : s.nums[j] === j + 1 ? "is-good" : j < s.i ? "is-dim" : ""),
          move: (j) => s.scan && !s.over && `slot:${j}`,
          tag: (j) => (!s.scan && j === s.i ? "i" : ""),
        }) + (s.scan || s.over ? "" : picks([{ label: "Swap it home", move: "swap" }, { label: "Move on", move: "next" }]))
      );
    },
    play(s, move) {
      const n = s.nums.length;
      if (s.scan) {
        const j = Number(move.split(":")[1]);
        const first = firstMisfit(s);
        if (j !== first) return { ok: false, say: s.nums[j] === j + 1 ? `Slot ${j} holds ${j + 1}, its own number.` : `Slot ${first} is wrong too, and it comes first.` };
        s.over = true;
        return { ok: true, say: s.round === 1 ? `Slot ${j} holds the extra ${s.nums[j]}, so ${j + 1} is missing.` : `Slot ${j} should hold ${j + 1} but holds ${s.nums[j]}, so ${j + 1} is missing.` };
      }
      const v = s.nums[s.i];
      if (move === "swap") {
        if (v < 1 || v > n) return { ok: false, say: `${v} has no slot in a list of ${n}. Leave it.` };
        if (s.nums[homeOf(v)] === v) return { ok: false, say: s.i === homeOf(v) ? `${v} is already home.` : `Slot ${homeOf(v)} already holds a ${v}. Swapping again changes nothing, forever.` };
        const h = homeOf(v);
        [s.nums[s.i], s.nums[h]] = [s.nums[h], s.nums[s.i]];
        return { ok: true, say: `${v} is home. Slot ${s.i} now holds ${s.nums[s.i]}: ask again.` };
      }
      if (canSwap(s)) return { ok: false, say: `Slot ${homeOf(v)} doesn't hold ${v} yet. Send ${v} home first.` };
      s.i++;
      if (s.i >= n) {
        if (s.round === 0) s.over = true;
        else s.scan = true;
      }
      return { ok: true, say: "Settled." };
    },
    best(s) {
      if (s.scan) return `slot:${firstMisfit(s)}`;
      return canSwap(s) ? "swap" : "next";
    },
    hint: (s) => (s.scan ? "Which slot is the first without its own number?" : "Is the number in range, and is its home already taken?"),
    done: (s) => s.over,
  };

  // ---- 6. Which store? ------------------------------------------------------
  const TASKS = [
    ["Has any value appeared twice?", "set", "Only seen or not seen matters."],
    ["Return the first value that repeats", "set", "Remember what you passed, stop at the first hit."],
    ["Is this ID on the blocked list?", "set", "Presence is the whole question."],
    ["Which word appears most often?", "count", "How many: that is a count."],
    ["Can this note be built from magazine letters?", "count", "Count what you have, then spend it."],
    ["Does any value appear 3 or more times?", "count", "A set can't tell a second copy from a third."],
    ["Return the positions of two numbers that hit the target", "index", "You must return where, so store positions."],
    ["Where did this value last appear?", "index", "Value to position."],
    ["For each value, how far back was its previous copy?", "index", "Positions are the answer."],
    ["Smallest difference between any two values", "sort", "Nearest is an ordered question. A hash only matches exactly."],
    ["Find the two closest ages among 10^5 people", "sort", "Hashes can't find nearest. Neighbours in order can."],
    ["Is any value within 2 of another value?", "sort", "Neighbours in sorted order are the candidates."],
  ];
  const STORES = [["set", "Set"], ["count", "Dict of counts"], ["index", "Dict of positions"], ["sort", "Sort instead"]];
  const MISFIT = {
    set: "A set only knows seen or not seen.",
    count: "A count says how many, not where.",
    index: "A position map answers exact lookups, one place each.",
    sort: "Sorting is for nearest or ordered partners, not exact lookups.",
  };
  const stores = {
    id: "stores",
    intro: {
      problem: "Each card is a question about a list. Each box is a way to answer it: a set, counts, positions, or sorting first.",
      job: "Drag each question to the structure that answers it.",
      why: "Picking the right structure is most of the solution.",
    },
    title: "Pick the store",
    goal: "Give each question the structure that answers it.",
    takeaway: "Seen or not: set. How many: counts. Where: positions. Nearest: sort, because a hash only finds exact matches.",
    rounds: 2,
    setup(rng, round) {
      const jobs = STORES.flatMap(([kind]) => shuffle(rng, TASKS.map((_, i) => i).filter((i) => TASKS[i][1] === kind)).slice(0, round + 1));
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Drag each question to the structure that answers it.",
    view(s) {
      return (
        `<div class="g-row">${s.todo.map((i) => box(TASKS[i][0], { drag: `task:${i}`, key: `task${i}`, cls: "wide" })).join("")}</div>` +
        `<div class="g-bins">${STORES.map(([kind, label]) => bin(label, s.placed.filter((i) => TASKS[i][1] === kind).map((i) => box(TASKS[i][0], { key: `task${i}`, cls: "wide is-good" })).join(""), { drop: kind })).join("")}</div>`
      );
    },
    play(s, move) {
      const [from, kind] = move.split(">");
      const i = Number(from.split(":")[1]);
      if (TASKS[i][1] !== kind) return { ok: false, say: MISFIT[kind] };
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: TASKS[i][2] };
    },
    best: (s) => `task:${s.todo[0]}>${TASKS[s.todo[0]][1]}`,
    hint: () => "Is the answer seen-or-not, a number, a position, or the nearest value?",
    done: (s) => !s.todo.length,
  };

  LessonGames.add(2, {
    levels: [shift, buckets, tally, seenLevel, home, stores],
    forge: [
      {
        completion: 0,
        brief: "Count the pairs that add to the target in one pass.",
        decoys: ["x - target", "count_of[x] + 1", "count_of.get(x, 0)"],
        takeaway: "Look up the partner count first, then add this value to the table.",
      },
      {
        completion: 1,
        brief: "Count the magazine's letters, then spend them on the note.",
        decoys: ["available[ch] + 1", "1", "available[ch] += 1"],
        takeaway: "Count what you have, then spend it. A missing key counts as zero.",
      },
      {
        completion: 2,
        brief: "Place every value, then find the one slot that does not hold its own number.",
        decoys: ["nums[i], nums[home] = nums[i], nums[home]", "nums[i] == i + 1", "i"],
        takeaway: "After placing, the misfit slot holds the duplicate and names the missing number.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "Why is `x in s` fast for a set but slow for a list?",
        picks: ["A set is kept sorted, so Python halves the range", "A set hashes x to the one bucket it could be in", "A list follows a pointer at every step", "A set simply holds fewer items"],
        answer: 1,
        why: "One bucket to check, not every slot.",
        miss: { 0: "Sets aren't sorted. They hash." },
      },
      {
        check: 1,
        q: "`nums = [4, 1, 3, 4]`, `target = 8`. What does this return?",
        code: "seen = {}\nfor i, x in enumerate(nums):\n    if target - x in seen:\n        return [seen[target - x], i]\n    seen[x] = i",
        picks: ["[0, 0]", "[3, 0]", "[0, 3]", "None"],
        answer: 2,
        why: "At i = 3 the partner 4 was stored at index 0.",
        miss: { 0: "That happens only if you store before you look up." },
      },
      {
        check: 2,
        q: "Does any value appear 3 or more times in 10^5 unsorted numbers?",
        picks: ["Compare every triple of positions", "A set of values seen so far", "Selection sort, then scan", "Count each value in a dict"],
        answer: 3,
        why: "The question is how many, so keep counts. O(n).",
        miss: { 1: "A set can't tell a second copy from a third.", 0: "That is about n³ steps." },
      },
      {
        check: 3,
        q: "(A) Smallest gap between two values. (B) Is some value another plus k?",
        picks: ["Hash set for both", "Sort for both", "Hash set for A, sort for B", "Sort for A, hash set for B"],
        answer: 3,
        why: "A needs nearest, which sorting finds. B names an exact partner, which a hash finds.",
        miss: { 0: "A hash can't find the nearest value." },
      },
      {
        check: 4,
        q: "n iterations, each with one dict lookup and one insert. Average time?",
        picks: ["O(n²)", "O(1)", "O(n)", "O(n log n)"],
        answer: 2,
        why: "O(1) work, n times.",
      },
      {
        check: 5,
        q: "Two different keys land in the same bucket. What is that?",
        picks: ["A crash that rebuilds the table", "A collision: normal, and handled by checking the bucket", "A key stored twice", "A sign the table is full"],
        answer: 1,
        why: "Resizing keeps buckets short, so lookups stay O(1) on average.",
        miss: { 3: "Resizing happens before a table is full." },
      },
      {
        check: 6,
        q: "Which can be a dictionary key?",
        picks: ["`[1, 2]`", "`{1, 2}`", "`{1: 2}`", "`(1, 2)`"],
        answer: 3,
        why: "A key must be immutable. A tuple is. Lists, sets and dicts can change.",
      },
      {
        check: 7,
        q: "What does `nums.insert(0, x)` cost?",
        picks: ["O(1)", "O(log n)", "O(n)", "O(n²)"],
        answer: 2,
        why: "Every item shifts one slot right.",
      },
      {
        check: 8,
        q: "Why is the swap loop inside the for loop only O(n)?",
        picks: ["The while loop runs once per i", "Each swap settles a value for good: at most n swaps in all", "Loops in loops are only slow on average", "Out-of-range values are skipped"],
        answer: 1,
        why: "Count swaps, not loop levels.",
        miss: { 0: "For [2, 3, 1], i = 0 swaps twice." },
      },
      {
        check: 9,
        q: "Cyclic sort on `[2, 3, 1]`. How many swaps?",
        picks: ["1", "3", "2", "0"],
        answer: 2,
        why: "[2,3,1] to [3,2,1] to [1,2,3]. The third value arrives home free.",
      },
    ],
  });
})();
