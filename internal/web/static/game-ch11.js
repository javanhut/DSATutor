// Chapter 11, Heaps and Priority Queues. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, box, ask, code } = LessonGames.kit;

  // Phones show about three quarters of a board's width, so keep nodes inside it.
  const graph = (o) => LessonGames.kit.graph({ ...o, nodes: o.nodes.map((n) => ({ ...n, x: 4 + n.x * 0.72 })) });

  // Same layout as the kit's tree(), drawn through the narrower graph().
  function tree(values, opts = {}) {
    const at = (o, ...a) => (typeof o === "function" ? o(...a) : o) || "";
    const depth = Math.floor(Math.log2(Math.max(1, values.length))) + 1;
    const nodes = [];
    const edges = [];
    values.forEach((v, i) => {
      if (v === null || v === undefined) return;
      const level = Math.floor(Math.log2(i + 1));
      const first = 2 ** level - 1;
      nodes.push({
        id: i, label: opts.label ? at(opts.label, i) : v, cls: at(opts.cls, i), move: at(opts.move, i), note: opts.note ? opts.note(i) : "",
        x: ((i - first + 0.5) / 2 ** level) * 100, y: depth === 1 ? 50 : (level / (depth - 1)) * 100,
      });
      if (i) edges.push({ a: (i - 1) >> 1, b: i, cls: at(opts.edgeCls, i) });
    });
    return graph({ nodes, edges, height: opts.height || 60 + depth * 62 });
  }

  const bad = (say) => ({ ok: false, say });
  const num = (text) => (/^\s*-?\d+\s*$/.test(text) ? Number(text) : NaN);
  const par = (i) => (i - 1) >> 1;

  function siftUp(a, i) {
    while (i > 0 && a[par(i)] > a[i]) {
      [a[par(i)], a[i]] = [a[i], a[par(i)]];
      i = par(i);
    }
    return i;
  }
  const smallerKid = (a, i) => {
    const kids = [2 * i + 1, 2 * i + 2].filter((c) => c < a.length);
    return kids.length ? kids.reduce((m, c) => (a[c] < a[m] ? c : m)) : -1;
  };
  function siftDown(a, i) {
    let swaps = 0;
    for (;;) {
      const m = smallerKid(a, i);
      if (m < 0 || a[m] >= a[i]) return swaps;
      [a[m], a[i]] = [a[i], a[m]];
      i = m;
      swaps++;
    }
  }
  function heapify(list) {
    const a = [...list];
    for (let i = (a.length >> 1) - 1; i >= 0; i--) siftDown(a, i);
    return a;
  }

  // ---- 1. The array is the tree --------------------------------------------------
  const index = {
    id: "index",
    intro: {
      problem: "A heap is a tree stored in a plain array: the first item is the top, and the tree's rows follow in order. The small numbers are array indexes.",
      job: "Click the cells that are the children, or the parent, of the marked cell.",
      why: "No pointers means less memory, and moving up or down the tree is plain arithmetic.",
    },
    title: "Find the family",
    goal: "Use the array positions to find a node's family.",
    takeaway: "Children of `i` sit at `2i+1` and `2i+2`. The parent sits at `(i-1)//2`. No pointers needed.",
    code: `left = 2 * i + 1
right = 2 * i + 2
parent = (i - 1) // 2`,
    rounds: 3,
    setup(rng, round) {
      if (round === 1) {
        const n = int(rng, 9, 12);
        return { vals: heapify(distinct(rng, n, 1, 60)), i: int(rng, 3, n - 1), kind: "parent", got: [] };
      }
      const i = round === 0 ? int(rng, 1, 2) : int(rng, 2, 4);
      const n = round === 0 ? int(rng, 8, 10) : 2 * i + 2;
      return { vals: heapify(distinct(rng, n, 1, 60)), i, kind: "kids", got: [] };
    },
    prompt: (s) => (s.kind === "parent" ? `Click the parent of index **${s.i}**.` : `Click every child of index **${s.i}**.`),
    answers: (s) => (s.kind === "parent" ? [par(s.i)] : [2 * s.i + 1, 2 * s.i + 2].filter((c) => c < s.vals.length)),
    view(s) {
      const done = index.done(s);
      return (
        cells(s.vals, { index: true, cls: (k) => (s.got.includes(k) ? "is-good" : k === s.i ? "is-mark" : ""), move: (k) => !done && `at:${k}` }) +
        (done ? tree(s.vals, { cls: (k) => (s.got.includes(k) ? "is-good" : k === s.i ? "is-mark" : "") }) : "")
      );
    },
    play(s, move) {
      const k = Number(move.split(":")[1]);
      const want = index.answers(s);
      if (!want.includes(k)) {
        if (s.kind === "parent") return bad(`Index ${k} isn't it. The parent of ${s.i} is (${s.i} - 1) // 2 = ${want[0]}.`);
        return bad(k >= s.vals.length ? `Index ${k} is past the end of the array.` : `Index ${k} isn't a child. Children of ${s.i} sit at 2*${s.i}+1 = ${2 * s.i + 1} and 2*${s.i}+2 = ${2 * s.i + 2}.`);
      }
      if (s.got.includes(k)) return bad("Already picked.");
      s.got.push(k);
      if (!index.done(s)) return { ok: true };
      return { ok: true, say: s.kind === "kids" && want.length === 1 ? `Only one child: index ${2 * s.i + 2} would be past the end.` : "Now see the same family in the tree." };
    },
    best: (s) => `at:${index.answers(s).find((k) => !s.got.includes(k))}`,
    hint: (s) => (s.kind === "parent" ? "Subtract 1, then halve and round down." : "Double the index, then add 1 or 2."),
    done: (s) => index.answers(s).every((k) => s.got.includes(k)),
  };

  // ---- 2. Sift up ------------------------------------------------------------------
  function swapsUp(a) {
    const c = [...a];
    const start = c.length - 1;
    let n = 0;
    for (let i = start; i > 0 && c[par(i)] > c[i]; i = par(i)) {
      [c[par(i)], c[i]] = [c[i], c[par(i)]];
      n++;
    }
    return n;
  }
  const up = {
    id: "up",
    intro: {
      problem: "A min-heap keeps the smallest value on top: every parent is smaller than its children. A new value was added at the bottom, which may break that.",
      job: "Move the new value up the tree until the heap is valid again.",
      why: "Adding to a heap takes only a few swaps, even with a million items.",
    },
    title: "Sift up",
    goal: "A new item sits at the end. Move it to where it belongs.",
    takeaway: "Compare with the parent only. Swap while the parent is bigger, and stop the moment it isn't.",
    code: `heap.append(value)
i = len(heap) - 1
while i > 0 and heap[(i - 1) // 2] > heap[i]:
    heap[(i - 1) // 2], heap[i] = heap[i], heap[(i - 1) // 2]
    i = (i - 1) // 2`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const base = heapify(distinct(rng, [6, 8, 10][round], 10, 60));
        const v = int(rng, 1, 60);
        if (base.includes(v)) continue;
        const vals = [...base, v];
        const n = swapsUp(vals);
        const depth = Math.floor(Math.log2(vals.length));
        const okay = round === 0 ? n >= 2 : round === 1 ? n >= 1 && n < depth : n === depth;
        if (okay || tries > 500) return { vals, i: vals.length - 1, settled: false };
      }
    },
    prompt: (s) => `**${s.vals[s.i]}** was just added at the bottom. Fix the heap.`,
    view(s) {
      return (
        tree(s.vals, { cls: (k) => (k === s.i ? "is-on" : s.i > 0 && k === par(s.i) ? "is-mark" : "") }) +
        (s.settled ? "" : picks([{ label: "Swap with parent", move: "swap" }, { label: "Stop here", move: "stop" }]))
      );
    },
    play(s, move) {
      const v = s.vals[s.i];
      if (s.i === 0) return bad("It is already at the top.");
      const p = s.vals[par(s.i)];
      if (move === "stop") {
        if (p > v) return bad(`The parent ${p} is bigger than ${v}. A parent may never be bigger.`);
        s.settled = true;
        return { ok: true, say: `${p} is not bigger than ${v}. Nothing above can be wrong, so stop.` };
      }
      if (p < v) return bad(`${p} is smaller than ${v}. Swapping puts a bigger item above a smaller one.`);
      [s.vals[par(s.i)], s.vals[s.i]] = [v, p];
      s.i = par(s.i);
      if (s.i === 0) s.settled = true;
      return { ok: true, say: `${v} is smaller than ${p}: they trade places.${s.i === 0 ? " It is the new minimum." : ""}` };
    },
    best: (s) => (s.i > 0 && s.vals[par(s.i)] > s.vals[s.i] ? "swap" : "stop"),
    hint: () => "Compare with the parent, the highlighted node.",
    done: (s) => s.settled,
  };

  // ---- 3. Sift down after a pop --------------------------------------------------------
  function downPath(a) {
    const c = [...a];
    const path = [];
    let i = 0;
    for (;;) {
      const m = smallerKid(c, i);
      if (m < 0 || c[m] >= c[i]) return path;
      path.push(m === 2 * i + 2);
      [c[m], c[i]] = [c[i], c[m]];
      i = m;
    }
  }
  const down = {
    id: "down",
    intro: {
      problem: "A min-heap keeps the smallest value on top. We removed the top and moved the last item there, which may break the order.",
      job: "Move that item down the tree until the heap is valid again.",
      why: "Removing the smallest takes only a few swaps, so a priority queue stays fast.",
    },
    title: "Sift down",
    goal: "The top was popped and the last item took its place. Fix the heap.",
    takeaway: "Swap with the smaller child, never the larger one, and stop when both children are bigger.",
    code: `heap[0] = heap.pop()
i = 0
while child_smaller_than(heap[i]):
    swap(heap[i], smaller_child)
    i = smaller_child_index`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const full = heapify(distinct(rng, [7, 9, 11][round], 1, 60));
        const popped = full[0];
        const last = full.pop();
        full[0] = last;
        const path = downPath(full);
        if ((path.length >= [1, 2, 2][round] && (round === 0 || path.includes(true))) || tries > 500) return { vals: full, popped, i: 0, settled: false };
      }
    },
    prompt: (s) => `The minimum **${s.popped}** left. **${s.vals[s.i]}** moved to the top. Fix the heap.`,
    view(s) {
      const kids = [2 * s.i + 1, 2 * s.i + 2].filter((c) => c < s.vals.length);
      return (
        tree(s.vals, { cls: (k) => (k === s.i ? "is-on" : !s.settled && kids.includes(k) ? "is-mark" : ""), move: (k) => !s.settled && kids.includes(k) && `down:${k}` }) +
        (s.settled ? "" : picks([{ label: "Stop here", move: "stop" }]))
      );
    },
    play(s, move) {
      const v = s.vals[s.i];
      const small = smallerKid(s.vals, s.i);
      if (move === "stop") {
        if (small >= 0 && s.vals[small] < v) return bad(`${s.vals[small]} is below ${v} and smaller. A parent may never be bigger.`);
        s.settled = true;
        return { ok: true, say: "Both children are bigger. Nothing below can be wrong." };
      }
      const c = Number(move.split(":")[1]);
      if (small < 0 || s.vals[small] >= v) return bad(`${v} is already smaller than its children. Swapping puts a bigger item on top.`);
      if (c !== small) return bad(`If ${s.vals[c]} moves up, ${s.vals[small]} ends up below a bigger parent. Pick the smaller child.`);
      [s.vals[s.i], s.vals[c]] = [s.vals[c], v];
      s.i = c;
      if (smallerKid(s.vals, s.i) < 0) s.settled = true;
      return { ok: true, say: `${s.vals[s.i === c ? par(c) : 0]} moves up.` };
    },
    best(s) {
      const small = smallerKid(s.vals, s.i);
      return small >= 0 && s.vals[small] < s.vals[s.i] ? `down:${small}` : "stop";
    },
    hint: () => "Which child is smaller?",
    done: (s) => s.settled,
  };

  // ---- 4. Heapify: fix from the bottom -----------------------------------------------------
  const heapifyLevel = {
    id: "heapify",
    intro: {
      problem: "Heapify turns any array into a heap. Clicking a node sifts it down: it keeps swapping with its smaller child until it is in place.",
      job: "Click nodes until the whole tree is a valid heap. The order you pick matters.",
      why: "Building a heap this way is faster than adding the items one at a time.",
    },
    title: "Build it in place",
    goal: "Turn the unordered array into a heap. Click a node to sift it down.",
    takeaway: "Start at the last parent and work back to the root. Then every subtree is already a heap when you reach it.",
    code: `for i in range(len(a) // 2 - 1, -1, -1):
    sift_down(a, i)`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const vals = distinct(rng, [6, 7, 9][round], 1, 60);
        if (JSON.stringify(heapify(vals)) !== JSON.stringify(vals) || tries > 200) return { vals, doneAt: [], swaps: 0 };
      }
    },
    prompt: () => "Click a node to sift it down. Which order makes every sift safe?",
    view(s) {
      return (
        tree(s.vals, { cls: (k) => (s.doneAt.includes(k) ? "is-good" : ""), move: (k) => !heapifyLevel.done(s) && `sift:${k}` }) +
        chips({ Swaps: s.swaps })
      );
    },
    play(s, move) {
      const i = Number(move.split(":")[1]);
      const n = s.vals.length;
      if (2 * i + 1 >= n) return bad(`${s.vals[i]} is a leaf. A single node is already a heap.`);
      if (s.doneAt.includes(i)) return bad("That one is done.");
      const open = [2 * i + 1, 2 * i + 2].find((c) => 2 * c + 1 < n && !s.doneAt.includes(c));
      if (open !== undefined) return bad(`${s.vals[open]} below it isn't a heap yet. Sifting ${s.vals[i]} now could leave that subtree broken.`);
      s.swaps += siftDown(s.vals, i);
      s.doneAt.push(i);
      return { ok: true, say: `Subtree under index ${i} is a heap.` };
    },
    best(s) {
      for (let i = (s.vals.length >> 1) - 1; i >= 0; i--) if (!s.doneAt.includes(i)) return `sift:${i}`;
      return "sift:0";
    },
    hint: () => "Start from the last node that has a child.",
    done: (s) => s.doneAt.includes(0),
  };

  // ---- 5. Keep the k best: who gets evicted? -------------------------------------------------
  const topk = {
    id: "topk",
    intro: {
      problem: "Numbers arrive one at a time, but you can remember only the best few. The tree is your memory, and its top is the first item to go when you need room.",
      job: "For each new number, choose who is evicted: the new one or the top. At the end, click the answer.",
      why: "This finds the top 100 of billions of numbers using memory for just 100.",
    },
    title: "Keep the best k",
    goal: "A stream arrives. Keep only the best k, and decide who goes.",
    takeaway: "Pick the heap by who you evict. Keep the largest: a min-heap, so the weakest sits on top, ready to go.",
    code: `heap = []
for x in stream:
    heappush(heap, x)
    if len(heap) > k:
        heappop(heap)`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const k = 3;
        const stream = distinct(rng, [7, 9, 9][round], 1, 60);
        const mode = round === 2 ? "smallest" : "largest";
        const first = stream.slice(0, k).sort((a, b) => (mode === "largest" ? a - b : b - a));
        const s = { mode, k, heap: first, stream, at: k, final: false, ok: false };
        const sim = { mode, heap: [...first] };
        const kinds = stream.slice(k).map((x) => {
          const evict = topk.evictTop(sim, x);
          if (evict) sim.heap = [...sim.heap.slice(1), x].sort((a, b) => (mode === "largest" ? a - b : b - a));
          return evict;
        });
        if ((kinds.includes(true) && kinds.includes(false) && kinds.filter(Boolean).length >= 2) || tries > 300) return s;
      }
    },
    evictTop: (s, x) => (s.mode === "largest" ? x > s.heap[0] : x < s.heap[0]),
    prompt(s) {
      const ord = s.mode === "largest" ? "largest" : "smallest";
      return s.final ? `The stream is over. Click the ${s.k}rd ${ord} overall.` : `Keep the **${s.k} ${ord}**. Next in line: **${s.stream[s.at]}**. Who is evicted?`;
    },
    view(s) {
      return (
        tree(s.heap, { cls: (i) => (i === 0 ? "is-mark" : ""), move: (i) => s.final && !s.ok && `ans:${i}` }) +
        cells(s.stream, { cls: (i) => (i < s.at ? "is-dim" : i === s.at ? "is-on" : "") }) +
        (s.final ? "" : picks([{ label: "Evict the new one", move: "drop:new" }, { label: "Evict the top", move: "drop:top" }]))
      );
    },
    play(s, move) {
      if (move.startsWith("ans:")) {
        const i = Number(move.slice(4));
        if (i !== 0) return bad(`${s.heap[i]} is kept, but it isn't the ${s.k}rd. The weakest kept item is the ${s.k}rd best: the top.`);
        s.ok = true;
        return { ok: true, say: `${s.heap[0]} is the ${s.k}rd ${s.mode}, read in O(1).` };
      }
      const x = s.stream[s.at];
      const top = s.heap[0];
      const evictTop = topk.evictTop(s, x);
      if (move === "drop:new" && evictTop) return bad(`${x} beats ${top}, the weakest kept. Dropping ${x} throws away a better item.`);
      if (move === "drop:top" && !evictTop) return bad(`${top} still beats ${x}. Evicting it keeps a worse item.`);
      if (evictTop) s.heap = [...s.heap.slice(1), x].sort((a, b) => (s.mode === "largest" ? a - b : b - a));
      s.at++;
      if (s.at >= s.stream.length) s.final = true;
      return { ok: true, say: evictTop ? `${top} out, ${x} in.` : `${x} is worse than all ${s.k} kept. It never enters.` };
    },
    best(s) {
      if (s.final) return "ans:0";
      return topk.evictTop(s, s.stream[s.at]) ? "drop:top" : "drop:new";
    },
    hint: () => "Is the new item better than the weakest one kept?",
    done: (s) => s.ok,
  };

  // ---- 6. heapq: negate and tuples ---------------------------------------------------------------
  const cmpKey = (a, b) => {
    const x = Array.isArray(a) ? a : [a];
    const y = Array.isArray(b) ? b : [b];
    for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
    return 0;
  };
  const TASKS = [["write", 2], ["test", 1], ["ship", 2], ["plan", 3], ["fix", 1], ["demo", 3]];
  const KEYS = {
    low: [["(prio, name)", (t) => [t[1], t[0]]], ["(name, prio)", (t) => [t[0], t[1]]], ["(-prio, name)", (t) => [-t[1], t[0]]]],
    high: [["(-prio, name)", (t) => [-t[1], t[0]]], ["(prio, name)", (t) => [t[1], t[0]]], ["(-prio, -name)", null], ["(name, -prio)", (t) => [t[0], -t[1]]]],
  };
  const heapq = {
    id: "heapq",
    intro: {
      problem: "Python's heapq always pops the smallest item first. To get another order, you change what you push.",
      job: "Choose the missing piece of code, then watch what gets printed. You win when the order matches the goal.",
      why: "Biggest-first queues and task queues with ties all rely on this.",
    },
    title: "Push the right key",
    goal: "heapq only pops the smallest. Choose what to push, then watch the pops.",
    takeaway: "Negate for largest-first, and negate again when you read. Tuples compare left to right, so put the key first.",
    code: `import heapq
for x in nums:
    heapq.heappush(h, -x)
while h:
    print(-heapq.heappop(h))`,
    rounds: 3,
    setup(rng, round) {
      if (round === 0) return { kind: 0, nums: distinct(rng, 4, 1, 9), opts: shuffle(rng, ["x", "-x"]), reads: shuffle(rng, ["heappop(h)", "-heappop(h)"]), picked: [], film: [], t: 0, ok: false, text: "" };
      for (let tries = 0; ; tries++) {
        const tasks = shuffle(rng, TASKS).slice(0, 4).map((t) => [...t]);
        if (new Set(tasks.map((t) => t[1])).size === tasks.length) tasks[1][1] = tasks[0][1];
        const opts = shuffle(rng, KEYS[round === 1 ? "low" : "high"].map((_, i) => i));
        const st = { kind: round, tasks, opts, picked: [], film: [], t: 0, ok: false, text: "" };
        const right = opts.filter((_, i) => heapq.evaluate({ ...st, picked: [i] }).ok).length;
        if (right === 1 || tries > 200) return st;
      }
    },
    prompt(s) {
      if (s.kind === 0) return s.picked.length ? "Now choose what to print for each pop." : "Print the numbers largest first. What do you push?";
      return s.kind === 1 ? "Serve the lowest priority first. Ties go alphabetically. What do you push?" : "Serve the highest priority first. Ties go alphabetically. What do you push?";
    },
    view(s) {
      let list;
      if (s.kind === 0) {
        const stage = s.picked.length;
        const labels = stage ? s.reads : s.opts;
        list = (s.picked.length >= 2 ? "" : picks(labels.map((o, i) => ({ label: o, code: true, move: `pick:${i}` }))));
        return code(`for x in nums:\n    heappush(h, ${s.picked.length ? s.opts[s.picked[0]] : "____"})\nwhile h:\n    print(${s.picked.length >= 2 ? s.reads[s.picked[1]] : "____"})`) + `<div class="g-row">${s.nums.map((n) => box(n)).join("")}</div>` + list + (s.film.length ? cells(s.film.slice(0, s.t).length ? s.film.slice(0, s.t) : [""], { label: "Printed", cls: () => (s.ok ? "is-good" : "is-bad") }) : "");
      }
      const keys = KEYS[s.kind === 1 ? "low" : "high"];
      list = s.picked.length ? "" : picks(s.opts.map((o, i) => ({ label: keys[o][0], code: true, move: `pick:${i}` })));
      return `<div class="g-row">${s.tasks.map((t) => box(`${t[0]}, priority ${t[1]}`)).join("")}</div>` + list + (s.film.length ? cells(s.film.slice(0, s.t).length ? s.film.slice(0, s.t) : [""], { label: "Served", cls: () => (s.ok ? "is-good" : "is-bad") }) : "");
    },
    evaluate(s) {
      if (s.kind === 0) {
        const neg = s.opts[s.picked[0]] === "-x";
        const out = [...s.nums].map((x) => (neg ? -x : x)).sort((a, b) => a - b).map((k) => (s.reads[s.picked[1]] === "-heappop(h)" ? -k : k));
        const want = [...s.nums].sort((a, b) => b - a);
        return { film: out, ok: out.join() === want.join(), text: out.join(" ") };
      }
      const [label, fn] = KEYS[s.kind === 1 ? "low" : "high"][s.opts[s.picked[0]]];
      if (!fn) return { film: [], ok: false, text: "TypeError", error: true };
      const out = [...s.tasks].map((t) => [fn(t), t[0]]).sort((a, b) => cmpKey(a[0], b[0])).map((e) => e[1]);
      const want = [...s.tasks].sort((a, b) => (s.kind === 1 ? a[1] - b[1] : b[1] - a[1]) || (a[0] < b[0] ? -1 : 1)).map((t) => t[0]);
      return { film: out, ok: out.join() === want.join(), text: out.join(" "), want, label };
    },
    play(s, move) {
      if (s.film.length || s.picked.length >= (s.kind === 0 ? 2 : 1)) return { ok: true };
      s.picked.push(Number(move.split(":")[1]));
      if (s.kind === 0 && s.picked.length < 2) return { ok: true };
      const r = heapq.evaluate(s);
      Object.assign(s, { film: r.film, ok: r.ok, text: r.text, err: !!r.error, t: 0, fin: true });
      if (!r.film.length) return { ok: true, run: true };
      return { ok: true, run: true };
    },
    tickMs: 400,
    tick(s) {
      if (s.t < s.film.length) s.t++;
      return s.t < s.film.length;
    },
    after(s) {
      if (s.err) return "A string can't be negated: TypeError. Negate only numbers.";
      if (!s.ok) return s.kind === 0 ? `Printed ${s.text}. Check both ends: what goes in, and what comes out.` : `Order came out ${s.text}. Which part of the key decides first?`;
      return s.kind === 0 ? "Negate going in, negate coming out." : "Key first, tie-breaker second.";
    },
    lost: (s) => !!s.fin && !s.ok,
    best(s) {
      const ok = (picked) => heapq.evaluate({ ...s, picked }).ok;
      if (s.kind === 0) {
        if (!s.picked.length) return `pick:${[0, 1].find((a) => [0, 1].some((b) => ok([a, b])))}`;
        return `pick:${[0, 1].find((b) => ok([s.picked[0], b]))}`;
      }
      return `pick:${s.opts.findIndex((_, i) => ok([i]))}`;
    },
    hint: (s) => (s.kind === 0 ? "heapq pops the smallest. How do you flip that?" : "Tuples compare the first element, then the second."),
    done: (s) => s.film.length > 0 && s.t >= s.film.length && s.ok,
  };

  // ---- 7. Sweep line with lazy deletion --------------------------------------------------------------
  function sweepArrive(s) {
    const t = s.times[s.qi];
    s.iv.forEach((v, k) => {
      if (v[0] <= t && !s.pushed.includes(k)) {
        s.pushed.push(k);
        s.heap.push(k);
      }
    });
    s.heap.sort((a, b) => s.iv[b][2] - s.iv[a][2]);
  }
  const sweep = {
    id: "sweep",
    intro: {
      problem: "Each interval has a value, a start time, and an end time. The heap holds the intervals that have started, tallest on top. Times are checked in order.",
      job: "At each time, report the value of the tallest interval that is still going.",
      why: "A heap answers 'what is the best item right now?' without rescanning every interval.",
    },
    title: "Tallest right now",
    goal: "At each time, report the tallest active interval. Keep a heap.",
    takeaway: "Push what starts. Before reading, pop expired tops. Expired items buried below can wait: only the top is ever read.",
    code: `for t in times:
    while next_start <= t: heappush(heap, (-value, end))
    while heap and heap[0][1] <= t: heappop(heap)
    answer.append(-heap[0][0] if heap else 0)`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const count = [4, 5, 5][round];
        const vals = distinct(rng, count, 1, 9);
        const iv = vals.map((v) => {
          const a = int(rng, 0, 6);
          return [a, a + int(rng, 2, 6), v];
        });
        const times = [...new Set(Array.from({ length: [3, 4, 5][round] }, () => int(rng, 1, 11)))].sort((a, b) => a - b);
        const s = { iv, times, qi: 0, heap: [], pushed: [], out: [] };
        sweepArrive(s);
        // Some answer must need an expired top popped, or there is nothing to learn.
        let pops = 0;
        const sim = JSON.parse(JSON.stringify(s));
        while (!sweep.done(sim)) {
          const m = sweep.best(sim);
          if (m.startsWith("pop")) pops++;
          sweep.play(sim, m);
        }
        if ((pops >= round + 1 && times.length >= 3) || tries > 500) return s;
      }
    },
    prompt: (s) => (s.qi < s.times.length ? `Time **${s.times[s.qi]}**. What is the tallest interval still going?` : "All times answered."),
    view(s) {
      const t = s.times[s.qi];
      return (
        cells(s.times, { label: "Times", cls: (k) => (k < s.qi ? "is-dim" : k === s.qi ? "is-on" : "") }) +
        (s.heap.length ? `<div class="g-row">${s.heap.map((k, n) => box(`${s.iv[k][2]} ends ${s.iv[k][1]}`, { move: `pop:${k}`, cls: n === 0 ? "is-on" : "", key: `iv${k}` })).join("")}</div>` : `<div class="g-row">${box("empty heap")}</div>`) +
        chips({ Time: t, Answers: s.out.length ? s.out.join(" ") : "-" }) +
        picks([{ label: "Read the top", move: "read" }])
      );
    },
    play(s, move) {
      const t = s.times[s.qi];
      if (move === "read") {
        if (s.heap.length && s.iv[s.heap[0]][1] <= t) return bad(`The top ended at ${s.iv[s.heap[0]][1]}, before time ${t}. It would give a stale answer. Pop it first.`);
        const ans = s.heap.length ? s.iv[s.heap[0]][2] : 0;
        s.out.push(ans);
        s.qi++;
        if (s.qi < s.times.length) sweepArrive(s);
        return { ok: true, say: `Answer at ${t}: ${ans}.` };
      }
      const k = Number(move.split(":")[1]);
      if (k !== s.heap[0]) return bad(`A heap only gives up its top. ${s.iv[k][2]} stays buried until it reaches the top.`);
      if (s.iv[k][1] > t) return bad(`${s.iv[k][2]} lasts until ${s.iv[k][1]}. At time ${t} it is still active.`);
      s.heap.shift();
      return { ok: true, say: `${s.iv[k][2]} ended at ${s.iv[k][1]}. Out.` };
    },
    best(s) {
      const t = s.times[s.qi];
      return s.heap.length && s.iv[s.heap[0]][1] <= t ? `pop:${s.heap[0]}` : "read";
    },
    hint: () => "Is the top still active? Compare its end with the time.",
    done: (s) => s.qi >= s.times.length,
  };

  // ---- 8. Car pooling: release before boarding ---------------------------------------------------------
  const poolLoad = (trips, strict) => {
    let load = 0;
    let top = 0;
    const riding = [];
    for (const [n, a, b] of trips) {
      for (let k = riding.length - 1; k >= 0; k--) if (strict ? riding[k][1] < a : riding[k][1] <= a) { load -= riding[k][0]; riding.splice(k, 1); }
      riding.push([n, b]);
      load += n;
      top = Math.max(top, load);
    }
    return top;
  };
  const carpool = {
    id: "carpool",
    intro: {
      problem: "A car has limited seats and drives one way. Each trip picks people up at one point and drops them off at another. Trips are taken in pickup order.",
      job: "Board each trip. Release riders whose seats have freed up. Report it if the car ever holds too many.",
      why: "Walking through events in order checks every moment without testing each point on the road.",
    },
    title: "Car pool",
    goal: "Board each trip in order. Never exceed the seats.",
    takeaway: "Before boarding, release everyone whose drop-off is at or before this pickup. Seats free up at the same kilometre.",
    code: `for n, a, b in sorted(trips, key=lambda t: t[1]):
    while riding and riding[0][0] <= a:
        load -= heappop(riding)[1]
    heappush(riding, (b, n))
    load += n`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const starts = distinct(rng, 4, 1, 8).sort((a, b) => a - b);
        const trips = starts.map((a) => [int(rng, 1, 3), a, a + int(rng, 2, 5)]);
        const max = poolLoad(trips, false);
        const fussy = poolLoad(trips, true) !== max;
        const hasTie = trips.some((t) => trips.some((u) => u[1] === t[2]));
        const cap = round === 1 ? max - 1 : max;
        if (cap < 1) continue;
        if ((round === 2 ? fussy && hasTie : round === 1 ? max >= 3 : true) || tries > 800)
          return { trips, cap, i: 0, riding: [], load: 0, alarm: false, over: false };
      }
    },
    prompt: (s) => (s.i < s.trips.length ? `Next pickup at **${s.trips[s.i][1]}**. Seats: ${s.cap}. Board it, or report a problem.` : "Everyone fit."),
    view(s) {
      const next = s.trips[s.i];
      return (
        `<div class="g-row">${s.trips.map((t, k) => box(`${t[0]} ${t[0] === 1 ? "person" : "people"}, ${t[1]} to ${t[2]}`, { cls: k < s.i ? "is-dim" : k === s.i ? "is-on" : "" })).join("")}</div>` +
        (s.riding.length ? `<div class="g-row">${s.riding.map((k) => box(`${s.trips[k][0]} leave at ${s.trips[k][2]}`, { move: `rel:${k}`, cls: k === s.riding[0] ? "is-mark" : "" })).join("")}</div>` : "") +
        chips({ Load: `${s.load} of ${s.cap}`, ...(next ? { Pickup: next[1] } : {}) }) +
        picks([{ label: "Board next trip", move: "board" }, { label: "Over capacity", move: "over" }])
      );
    },
    play(s, move) {
      const next = s.trips[s.i];
      const top = s.riding[0];
      if (move === "over") {
        if (!s.alarm) return bad(`Load is ${s.load} and there are ${s.cap} seats. It fits.`);
        s.over = true;
        return { ok: true, say: `${s.load} people for ${s.cap} seats. The trips don't fit.` };
      }
      if (s.alarm || !next) return bad("There is nothing left to board.");
      if (move === "board") {
        if (top !== undefined && s.trips[top][2] <= next[1]) return bad(`${s.trips[top][0]} people leave at ${s.trips[top][2]}, by the time of pickup ${next[1]}. Their seats are free: release them first.`);
        s.riding.push(s.i);
        s.riding.sort((a, b) => s.trips[a][2] - s.trips[b][2] || a - b);
        s.load += next[0];
        s.i++;
        if (s.load > s.cap) {
          s.alarm = true;
          return { ok: true, say: `Load ${s.load}, seats ${s.cap}. Something is wrong.` };
        }
        return { ok: true };
      }
      const k = Number(move.split(":")[1]);
      if (k !== top) return bad("Releases come out in drop-off order: only the top of the heap.");
      if (s.trips[k][2] > next[1]) return bad(`They ride until ${s.trips[k][2]}, after pickup ${next[1]}. Still on board.`);
      s.riding.shift();
      s.load -= s.trips[k][0];
      return { ok: true, say: `${s.trips[k][0]} seats free again.` };
    },
    best(s) {
      if (s.alarm) return "over";
      const next = s.trips[s.i];
      return s.riding.length && s.trips[s.riding[0]][2] <= next[1] ? `rel:${s.riding[0]}` : "board";
    },
    hint: () => "Has anyone's drop-off already passed this pickup?",
    done: (s) => s.over || (!s.alarm && s.i >= s.trips.length),
  };

  // ---- 9. Cooldown: most copies left, except the one just used --------------------------------------------
  const greedyOk = (counts) => {
    const c = counts.map((x) => [...x]);
    let last = "";
    for (;;) {
      const live = c.filter(([, n]) => n > 0);
      if (!live.length) return true;
      const pool = live.filter(([ch]) => ch !== last);
      if (!pool.length) return false;
      const top = pool.reduce((m, x) => (x[1] > m[1] ? x : m));
      top[1]--;
      last = top[0];
    }
  };
  const cooldown = {
    id: "cooldown",
    intro: {
      problem: "You must write these letters with no two equal letters side by side. Each box shows a letter and how many copies are left.",
      job: "Click the next letter to write. If no arrangement is possible, say so.",
      why: "The same idea schedules tasks that need a cooldown between repeats.",
    },
    title: "Cooldown",
    goal: "Write the letters so no two equal letters touch.",
    takeaway: "Always take the letter with the most copies left, except the one just written. If only that one remains, there is no answer.",
    code: `count, ch = heappop(heap)
result.append(ch)
if held: heappush(heap, held)
held = (count + 1, ch) if count + 1 < 0 else None`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const letters = shuffle(rng, ["a", "b", "c", "d"]).slice(0, round === 0 ? 3 : round === 1 ? 3 : 2 + int(rng, 0, 1));
        const counts = letters.map((ch) => [ch, int(rng, 1, 3)]).sort((a, b) => b[1] - a[1]);
        if (round === 2) counts[0][1] = counts.slice(1).reduce((t, x) => t + x[1], 0) + 2;
        const total = counts.reduce((t, x) => t + x[1], 0);
        const feasible = greedyOk(counts);
        if ((round === 2 ? !feasible : feasible && total >= 5) || tries > 300) return { counts, last: "", out: [], none: false, total };
      }
    },
    prompt: (s) => (s.out.length ? "Keep going. The last letter is cooling down." : "Click the next letter to write."),
    view(s) {
      return (
        cells(s.out.length ? s.out : [""], { label: "Written", cls: () => "is-good" }) +
        `<div class="g-row">${s.counts.map(([ch, n]) => box(`${ch} x${n}`, { move: n > 0 && `pick:${ch}`, cls: ch === s.last ? "is-dim" : n === 0 ? "is-dim" : "" })).join("")}</div>` +
        picks([{ label: "No valid arrangement", move: "none" }])
      );
    },
    play(s, move) {
      const pool = s.counts.filter(([ch, n]) => n > 0 && ch !== s.last);
      if (move === "none") {
        if (pool.length || s.counts.every(([, n]) => n === 0)) return bad("There is still a letter you can write.");
        s.none = true;
        return { ok: true, say: `Only '${s.last}' is left, and it just went out. No letter can separate it.` };
      }
      const ch = move.split(":")[1];
      const entry = s.counts.find(([c]) => c === ch);
      if (!entry || entry[1] === 0) return bad("None of those left.");
      if (ch === s.last) return bad(`'${ch}' was just written. Two in a row aren't allowed.`);
      const top = Math.max(...pool.map(([, n]) => n));
      if (entry[1] < top) {
        const rich = pool.find(([, n]) => n === top)[0];
        return bad(`'${rich}' has ${top} left and '${ch}' only ${entry[1]}. Delay '${rich}' and it may end up with no neighbours to hide behind.`);
      }
      entry[1]--;
      s.last = ch;
      s.out.push(ch);
      return { ok: true };
    },
    best(s) {
      const pool = s.counts.filter(([ch, n]) => n > 0 && ch !== s.last);
      if (!pool.length) return "none";
      return `pick:${pool.reduce((m, x) => (x[1] > m[1] ? x : m))[0]}`;
    },
    hint: () => "Which letter is hardest to place? Is it cooling down?",
    done: (s) => s.none || s.counts.every(([, n]) => n === 0),
  };

  LessonGames.add(11, {
    levels: [index, up, down, heapifyLevel, topk, heapq, sweep, carpool, cooldown],
    forge: [
      {
        completion: 0,
        brief: "Return the k smallest, ascending. Evict the largest kept value.",
        decoys: ["num", "len(heap) >= k", "x"],
        takeaway: "Negate to flip heapq, push then trim, and negate back when you read.",
      },
      {
        completion: 1,
        brief: "Find the most meetings in progress at once, and the earliest time it happens.",
        decoys: ["running and running[0] < start", "start", "len(running) >= best_count"],
        takeaway: "Release the ended, add the new, then measure. Strictly bigger keeps the earliest time.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "The min-heap is `[1, 3, 2, 7, 4]`. Which values are the children of 3?",
        picks: ["2 and 7", "7 and 4", "1 and 2", "4 only"],
        answer: 1,
        why: "3 is at index 1. Children sit at 2*1+1 = 3 and 2*1+2 = 4: the values 7 and 4.",
        miss: { 0: "2 is at index 2, a sibling of 3.", 2: "Those are the parent and the sibling." },
      },
      {
        check: 1,
        q: "Millions of numbers arrive. After each, report the 100th largest so far. Which pattern?",
        picks: ["Append to a list and re-sort each time", "A min-heap holding the 100 largest", "Binary search on the numbers received", "A sliding window of the last 100"],
        answer: 1,
        why: "Size-100 min-heap: O(log 100) per number, answer at heap[0].",
        miss: { 3: "A window keeps the latest 100, not the largest 100." },
      },
      {
        check: 2,
        q: "Keep the k closest points while scanning. What do you push with heapq?",
        picks: ["(distance, point), pop when size > k", "(-distance, point), pop when size > k", "Every point, then pop k times", "A heap isn't useful here"],
        answer: 1,
        why: "Keeping the smallest distances means evicting the largest. Negate so it sits on top.",
        miss: { 0: "That evicts the closest point.", 2: "It works but needs O(n) memory and no stream." },
      },
      {
        check: 3,
        q: "Why is a heap of 1,000,000 items only about 20 levels tall?",
        picks: ["Levels double, so 20 levels hold about a million nodes", "The heap is fully sorted, so every lookup is a binary search", "Each node can have up to 20 children, so levels fill fast", "Python caps the height of every heap at 20 levels"],
        answer: 0,
        why: "A complete tree has 2^d nodes at level d. Push and pop move along one root-to-leaf path.",
        miss: { 1: "A heap is only partly ordered." },
      },
      {
        check: 4,
        q: "Why is `heapify` O(n), while n pushes cost O(n log n)?",
        picks: ["It sifts every node up from the bottom, one swap at a time", "It sifts down from the last parent; most nodes barely move", "It sorts the array first with a faster algorithm than usual", "It only fixes the root, since the rest is already in order"],
        answer: 1,
        why: "Half the nodes are leaves and never move. Costs sum to under n.",
        miss: { 0: "Pushing sifts up. Heapify works the other way.", 3: "Every parent is sifted, not just the root." },
      },
      {
        check: 5,
        q: "What does this print?",
        code: "import heapq\nh = []\nfor x in [4, 9, 1, 7]:\n    heapq.heappush(h, -x)\n    if len(h) > 2:\n        heapq.heappop(h)\nprint(sorted(-v for v in h))",
        picks: ["[7, 9]", "[1, 4]", "[4, 9]", "[1, 7]"],
        answer: 1,
        why: "Negated values make a max-heap. Popping the largest keeps the 2 smallest: 1 and 4.",
        miss: { 0: "That keeps the largest. Popping the top of a max-heap evicts the largest.", 2: "9 is the first thing evicted." },
      },
      {
        check: 6,
        q: "An expired interval sits buried in the heap under the top. Why is that fine?",
        picks: ["It isn't fine: expired items should be removed at once", "Only the top is read, and expired tops get popped first", "Heaps drop expired items on their own as time passes", "It is only fine when the buried value is smaller"],
        answer: 1,
        why: "Lazy deletion: the release loop runs before every read, so a buried item is popped the moment it surfaces.",
        miss: { 0: "Removing from the middle costs O(n).", 3: "A bigger expired item would reach the top and be popped first." },
      },
      {
        check: 7,
        q: "`tallest_active([[0,4,3],[1,3,7],[2,6,5]], [1,3,4,6])` returns?",
        picks: ["[7, 5, 5, 0]", "[7, 7, 5, 0]", "[7, 5, 3, 0]", "[7, 5, 5, 3]"],
        answer: 0,
        why: "At 3 the 7 has ended and is popped. At 4 the buried 3 has ended but stays. At 6 both pop.",
        miss: { 1: "At time 3 the interval 7 has already ended (end <= t).", 3: "At 6 the buried 3 has ended too." },
      },
    ],
  });
})();
