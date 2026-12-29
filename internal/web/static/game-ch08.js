// Chapter 8, Recursion and Divide and Conquer. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, box, bin, code, ask } = LessonGames.kit;

  // Phones show about three quarters of a board's width, so keep nodes inside it.
  const graph = (o) => LessonGames.kit.graph({ ...o, nodes: o.nodes.map((n) => ({ ...n, x: 4 + n.x * 0.72 })) });

  const bad = (say) => ({ ok: false, say });
  const sorted = (list) => [...list].sort((a, b) => a - b);

  // ---- 1. Base case: what stops the fall ------------------------------------
  // Each round runs a tiny function with the condition the learner picked and
  // records the stack as a film, so a bad base case visibly overflows.
  const MAX_FRAMES = 8;
  const BASES = [
    {
      name: "total",
      src: "def total(n):\n    if ____:\n        return 0\n    return n + total(n - 1)",
      start: (rng) => int(rng, 3, 5),
      opts: ["n == 0", "n <= 0", "n == 1", "n == 10"],
      goal: (n) => `total(${n}) adds 1 + 2 + ... + ${n}.`,
    },
    {
      name: "countdown",
      src: "def countdown(n):\n    if ____:\n        return\n    print(n)\n    countdown(n - 2)",
      start: (rng) => pick(rng, [5, 7, 9]),
      opts: ["n == 0", "n <= 0", "n == 1", "n == 2"],
      goal: (n) => `countdown(${n}) prints every odd number down to 1.`,
    },
    {
      name: "fib",
      src: "def fib(n):\n    if ____:\n        return n\n    return fib(n - 1) + fib(n - 2)",
      start: (rng) => int(rng, 3, 4),
      opts: ["n == 0", "n == 1", "n < 1", "n <= 1"],
      goal: (n) => `fib(${n}) must give ${fibv(n)}.`,
    },
  ];
  const WRONG = {
    "0:n == 1": "It stops at 1 and returns 0, so the 1 itself is never added.",
    "1:n == 1": "It stops at 1 before printing it.",
    "2:n < 1": "fib(1) is not a base case, so it calls fib(0) + fib(-1), and fib(-1) gives -1.",
  };
  const fibv = (n) => (n < 2 ? n : fibv(n - 1) + fibv(n - 2));
  const CONDS = {
    "n == 0": (n) => n === 0, "n <= 0": (n) => n <= 0, "n == 1": (n) => n === 1, "n == 10": (n) => n === 10,
    "n == 2": (n) => n === 2, "n < 1": (n) => n < 1, "n <= 1": (n) => n <= 1,
  };

  function runBase(kind, start, cond) {
    const film = [[]];
    const stack = [];
    let crash = false;
    const snap = () => film.push(stack.slice());
    const name = BASES[kind].name;
    const printed = [];
    function go(n) {
      if (crash) return 0;
      if (stack.length >= MAX_FRAMES) { crash = true; return 0; }
      stack.push(`${name}(${n})`);
      snap();
      let out;
      if (cond(n)) out = kind === 2 ? n : 0;
      else if (kind === 0) out = n + go(n - 1);
      else if (kind === 1) { printed.push(n); go(n - 2); out = 0; }
      else out = go(n - 1) + go(n - 2);
      if (crash) return 0;
      stack.pop();
      snap();
      return out;
    }
    const result = go(start);
    const want = kind === 0 ? (start * (start + 1)) / 2 : kind === 2 ? fibv(start) : null;
    let text;
    let ok = false;
    if (crash) text = "RecursionError";
    else if (kind === 1) {
      const need = Array.from({ length: (start + 1) / 2 }, (_, i) => start - 2 * i);
      ok = printed.join() === need.join();
      text = `printed ${printed.join(" ") || "nothing"}`;
    } else {
      ok = result === want;
      text = String(result);
    }
    return { film, crash, ok, text, want };
  }

  const base = {
    id: "base",
    intro: {
      problem: "A recursive function calls itself on a smaller input. The code has a blank: the condition that makes it stop calling and answer directly.",
      job: "Pick the condition, then watch the calls pile up. It must stop, and give the right answer.",
      why: "A function with no working stopping point calls itself until Python crashes.",
    },
    title: "Stop the fall",
    goal: "Pick the base case that ends the recursion with the right answer.",
    takeaway: "A base case must catch every path the input can take. Too narrow and it overflows; too early and the answer is wrong.",
    code: `def count_down(n):
    if n <= 0:
        return
    print(n)
    count_down(n - 2)`,
    rounds: 3,
    setup(rng, round) {
      const b = BASES[round];
      return { kind: round, start: b.start(rng), opts: shuffle(rng, b.opts), chosen: null, film: [[]], t: 0, crash: false, ok: false, text: "" };
    },
    prompt: (s) => `${BASES[s.kind].goal(s.start)} Choose the condition, then watch it run.`,
    view(s) {
      const b = BASES[s.kind];
      const src = b.src.replace("____", s.chosen === null ? "____" : s.opts[s.chosen]);
      const end = s.chosen !== null && s.t >= s.film.length - 1;
      return (
        code(src) +
        (s.chosen === null
          ? picks(s.opts.map((o, i) => ({ label: o, code: true, move: `base:${i}` })))
          : bin("Call stack, newest on top", `<div style="display:flex;flex-direction:column-reverse;gap:4px;align-items:center">${s.film[s.t].map((f, i, all) => box(f, { cls: i === all.length - 1 ? "is-on" : "", style: "flex:none" })).join("") || "&nbsp;"}</div>`) +
            (end ? chips({ Result: s.text }) : ""))
      );
    },
    play(s, move) {
      if (s.chosen !== null) return { ok: true };
      s.chosen = Number(move.split(":")[1]);
      const r = runBase(s.kind, s.start, CONDS[s.opts[s.chosen]]);
      Object.assign(s, { film: r.film, crash: r.crash, ok: r.ok, text: r.text, want: r.want, t: 0 });
      return { ok: true, run: true };
    },
    tickMs: 260,
    tick(s) {
      if (s.t < s.film.length - 1) s.t++;
      return s.t < s.film.length - 1;
    },
    after(s) {
      const c = s.opts[s.chosen];
      if (s.crash) return `\`${c}\` is never true for some value n reaches, so the calls never stop. The stack hit its limit.`;
      if (!s.ok) return `It stops, but the answer is wrong (${s.text}). ${WRONG[`${s.kind}:${c}`] || "It stops at the wrong place."}`;
      return `\`${c}\` catches every n that can arrive. Result: ${s.text}.`;
    },
    lost: (s) => !s.ok,
    best(s) {
      const i = s.opts.findIndex((o) => runBase(s.kind, s.start, CONDS[o]).ok);
      return `base:${i}`;
    },
    hint: (s) => (s.kind === 2 ? "fib looks two steps back. Where can n land?" : "List the values n takes on the way down."),
    done: (s) => s.chosen !== null && s.ok && s.t >= s.film.length - 1,
  };

  // ---- 2. Run the call stack by hand ----------------------------------------
  const STACKS = [
    {
      src: (s) => `def f(n):\n    if n == 0:\n        return ${s.c}\n    return n + f(n - 1)`,
      calls: [1], isBase: (s, n) => n === 0, bv: (s) => s.c, comb: (s, n, g) => n + g[0],
      expr: (s, n, g) => `${n} + ${g.length ? g[0] : `f(${n - 1})`}`,
    },
    {
      src: (s) => `def f(n):\n    if n == 0:\n        return 1\n    return 2 * f(n - 1) + ${s.c}`,
      calls: [1], isBase: (s, n) => n === 0, bv: () => 1, comb: (s, n, g) => 2 * g[0] + s.c,
      expr: (s, n, g) => `2 * ${g.length ? g[0] : `f(${n - 1})`} + ${s.c}`,
    },
    {
      src: (s) => `def f(n):\n    if n == 0: return ${s.b0}\n    if n == 1: return ${s.b1}\n    return f(n - 1) + f(n - 2)`,
      calls: [1, 2], isBase: (s, n) => n <= 1, bv: (s, n) => (n === 0 ? s.b0 : s.b1), comb: (s, n, g) => g[0] + g[1],
      expr: (s, n, g) => `${g.length > 0 ? g[0] : `f(${n - 1})`} + ${g.length > 1 ? g[1] : `f(${n - 2})`}`,
    },
  ];
  const stackNext = (s) => {
    const K = STACKS[s.kind];
    const top = s.stack[s.stack.length - 1];
    if (K.isBase(s, top.n)) return { ret: K.bv(s, top.n) };
    if (top.got.length < K.calls.length) return { call: K.calls[top.got.length] };
    return { ret: K.comb(s, top.n, top.got) };
  };
  const stackRun = {
    id: "stack",
    intro: {
      problem: "Every call gets its own frame, a box holding its input. Frames pile up, newest on top, while calls wait for answers.",
      job: "Push a call when the top frame needs another answer. Type its return value once it has all it needs.",
      why: "Reading the stack of waiting calls is how you debug recursion: it shows what waits and what comes back.",
    },
    title: "Run the stack",
    goal: "Play the computer: push the calls, then send answers back up.",
    takeaway: "Calls pile up until the base case answers. Then each frame finishes in reverse order, using what came back.",
    rounds: 3,
    setup(rng, round) {
      const n0 = [int(rng, 3, 4), int(rng, 2, 3), 3][round];
      return { kind: round, n0, c: int(rng, 0, 2), b0: int(rng, 0, 3), b1: int(rng, 1, 3), stack: [{ n: n0, got: [] }], ans: null };
    },
    prompt: (s) => `Run **f(${s.n0})** by hand. Push a call, or return a value.`,
    view(s) {
      const K = STACKS[s.kind];
      const frames = s.stack.map((f, i) => {
        const b = K.isBase(s, f.n);
        return box(`f(${f.n}) = ${b ? "base case" : K.expr(s, f.n, f.got)}`, { cls: `wide${i === s.stack.length - 1 ? " is-on" : ""}`, key: `fr${i}-${f.n}`, style: "flex:none" });
      });
      return (
        code(K.src(s)) +
        bin("Call stack, newest on top", `<div style="display:flex;flex-direction:column-reverse;gap:6px;min-width:min(300px,70vw)">${frames.join("") || "&nbsp;"}</div>`) +
        picks([{ label: "Call f(n - 1)", move: "call:1" }, { label: "Call f(n - 2)", move: "call:2" }]) +
        ask("ret", "Return")
      );
    },
    play(s, move) {
      const K = STACKS[s.kind];
      const top = s.stack[s.stack.length - 1];
      const isBase = K.isBase(s, top.n);
      if (move.startsWith("call:")) {
        const d = Number(move.slice(5));
        if (isBase) return bad(`f(${top.n}) is a base case. It answers without calling anything.`);
        if (top.got.length >= K.calls.length) return bad(`Every call this frame makes has come back. Combine them and return.`);
        if (d !== K.calls[top.got.length])
          return bad(top.got.length ? `f(n - 1) already came back. The next call is f(n - 2).` : K.calls.length > 1 ? `The code calls f(n - 1) first. f(n - 2) waits its turn.` : `This function only calls f(n - 1).`);
        s.stack.push({ n: top.n - d, got: [] });
        return { ok: true, say: `Pushed f(${top.n - d}). f(${top.n}) waits below it.` };
      }
      const v = Number(move.split("=")[1]);
      if (!Number.isFinite(v)) return bad("Type a whole number to return.");
      const next = stackNext(s);
      if (next.call) return bad(`f(${top.n}) is still waiting for f(${top.n - next.call}). It cannot return yet.`);
      if (v !== next.ret) return bad(isBase ? "Read the base case in the code. That is what it returns." : `f(${top.n}) = ${K.expr(s, top.n, top.got)}. Work that out.`);
      s.stack.pop();
      if (!s.stack.length) {
        s.ans = v;
        return { ok: true, say: `f(${s.n0}) = ${v}. The stack is empty.` };
      }
      const parent = s.stack[s.stack.length - 1];
      parent.got.push(v);
      return { ok: true, say: `f(${top.n}) returns ${v} to f(${parent.n}).` };
    },
    best(s) {
      const n = stackNext(s);
      return n.call ? `call:${n.call}` : `ret=${n.ret}`;
    },
    hint(s) {
      const n = stackNext(s);
      return n.call ? "What does the top frame still need before it can answer?" : "The top frame has everything it needs.";
    },
    done: (s) => !s.stack.length,
  };

  // ---- 3. Trust the contract: find the line that breaks it ------------------
  const FAMILIES = [
    { f: "sum_list", what: "the sum of the items", comb: "nums[0] + sum_list(nums[1:])", redo: ["rest += x", "nums[0] + rest"] },
    { f: "count_items", what: "how many items there are", comb: "1 + count_items(nums[1:])", redo: ["rest += 1", "1 + rest"] },
  ];
  function contractLines(fam, bug) {
    const head = [`def ${fam.f}(nums):`, "    if not nums:"];
    if (bug === 0) return { lines: [...head, "        return 1", `    return ${fam.comb}`], at: [3], why: `${fam.f}([]) should be 0. A wrong base value poisons every call above it.` };
    if (bug === 1) return { lines: [...head, "        return 0", `    ${fam.comb}`], at: [4], why: "Nothing is returned, so every call hands back None." };
    return {
      lines: [...head, "        return 0", `    rest = ${fam.f}(nums[1:])`, "    for x in nums[1:]:", `        ${fam.redo[0]}`, `    return ${fam.redo[1]}`],
      at: [5, 6],
      why: "The call already did the rest. Looping again counts it twice.",
    };
  }
  const contract = {
    id: "contract",
    intro: {
      problem: "A recursive function promises what each call returns. Every function here has exactly one line that breaks its promise.",
      job: "Click the one broken line.",
      why: "Most recursion bugs hide in the stopping case or the combining step. Knowing where to look saves hours.",
    },
    title: "Trust the call",
    goal: "Find the line that breaks the function's promise.",
    takeaway: "State what the call returns, then trust it. Check the base case and the combine step, not the calls below.",
    code: `def sum_list(nums):
    if not nums:
        return 0
    return nums[0] + sum_list(nums[1:])`,
    rounds: 3,
    setup(rng, round) {
      const bugs = shuffle(rng, [0, 1, 2]);
      const fam = int(rng, 0, FAMILIES.length - 1);
      return { fam, bug: bugs[round], found: false, tried: [] };
    },
    prompt: (s) => `Promise: \`${FAMILIES[s.fam].f}(nums)\` returns **${FAMILIES[s.fam].what}**. Click the broken line.`,
    view(s) {
      const c = contractLines(FAMILIES[s.fam], s.bug);
      return code(c.lines.join("\n"), {
        move: (n) => !s.found && `line:${n}`,
        cls: (n) => (s.found && c.at.includes(n) ? "is-bad" : s.tried.includes(n) ? "is-dim" : ""),
      });
    },
    play(s, move) {
      const n = Number(move.split(":")[1]);
      const c = contractLines(FAMILIES[s.fam], s.bug);
      if (c.at.includes(n)) {
        s.found = true;
        return { ok: true, say: c.why };
      }
      s.tried.push(n);
      const line = c.lines[n - 1];
      if (line.includes(`${FAMILIES[s.fam].f}(nums[1:])`) && !line.includes("rest ="))
        return bad("This line trusts the call, as it should. If the call keeps its promise, this one is right.");
      if (line.startsWith("def") || line.includes("if not")) return bad("That line is fine. Look at what each branch hands back.");
      return bad("That line follows the promise. Look for one that doesn't.");
    },
    best: (s) => `line:${contractLines(FAMILIES[s.fam], s.bug).at[0]}`,
    hint: () => "Pretend the recursive call is perfect. Which line still gives a wrong answer?",
    done: (s) => s.found,
  };

  // ---- 4. Price the recursion tree -------------------------------------------
  const SHAPES = {
    fib: { src: "def f(n):\n    if n <= 1: return n\n    return f(n - 1) + f(n - 2)", kids: (n) => [n - 1, n - 2], base: (n) => n <= 1 },
    twice: { src: "def f(n):\n    if n == 0: return 1\n    return f(n - 1) + f(n - 1)", kids: (n) => [n - 1, n - 1], base: (n) => n === 0 },
    half: { src: "def f(n):\n    if n == 0: return 1\n    return f(n // 2) * f(n // 2)", kids: (n) => [n >> 1, n >> 1], base: (n) => n === 0 },
    once: { src: "def f(n):\n    if n == 0: return 1\n    return f(n - 1) + 1", kids: (n) => [n - 1], base: (n) => n === 0 },
  };
  const calls = (sh, n) => 1 + (sh.base(n) ? 0 : sh.kids(n).reduce((a, k) => a + calls(sh, k), 0));
  const depth = (sh, n) => 1 + (sh.base(n) ? 0 : Math.max(...sh.kids(n).map((k) => depth(sh, k))));
  function callGraph(sh, n0) {
    const nodes = [];
    const edges = [];
    let leaves = 0;
    let deepest = 0;
    (function go(n, d, parent) {
      const node = { id: nodes.length, label: String(n), d };
      nodes.push(node);
      if (parent !== null) edges.push({ a: parent, b: node.id });
      deepest = Math.max(deepest, d);
      const kids = sh.base(n) ? [] : sh.kids(n);
      if (!kids.length) node.slot = leaves++;
      else {
        const slots = kids.map((k) => go(k, d + 1, node.id));
        node.slot = (slots[0] + slots[slots.length - 1]) / 2;
      }
      return node.slot;
    })(n0, 0, null);
    nodes.forEach((v) => { v.x = ((v.slot + 0.5) / leaves) * 100; v.y = deepest ? (v.d / deepest) * 100 : 50; });
    return { nodes, edges, height: 70 + deepest * 58 };
  }
  const SLICE = "def total(nums):\n    if not nums: return 0\n    return nums[0] + total(nums[1:])";
  const num = (text) => (/^\s*\d+\s*$/.test(text) ? Number(text) : NaN);
  const price = {
    id: "price",
    intro: {
      problem: "Each circle is one call of the function, labelled with its input. A call holds a frame of memory while it waits for its sub-calls.",
      job: "Work out how many calls happen in all, then how many frames wait on the stack at once. Type each number.",
      why: "Pricing a recursion before running it tells you whether it finishes in a second or a year.",
    },
    title: "Price the tree",
    goal: "Count the work a recursion does, and the memory it holds.",
    takeaway: "Time is every call in the tree. Space is only the frames alive at once: one path down. Hidden work per call multiplies.",
    rounds: 3,
    setup(rng, round) {
      const pool = [
        [["fib", 3], ["twice", 2], ["half", 2], ["once", 4]],
        [["fib", 4], ["twice", 3], ["half", 4]],
        [["fib", 6], ["twice", 5], ["half", 16], ["slice", 8], ["slice", 9]],
      ][round];
      const [shape, n] = pick(rng, pool);
      return { shape, n, drawn: round < 2, stage: 0 };
    },
    prompt(s) {
      if (s.shape === "slice") return s.stage ? `Each call slices. How many items are copied in all, for ${s.n} items?` : `\`total\` runs on ${s.n} items. How many calls, counting the first?`;
      return s.stage ? "At the deepest moment, how many frames are on the stack?" : `How many calls does \`f(${s.n})\` make, counting the first?`;
    },
    view(s) {
      const slice = s.shape === "slice";
      const sh = SHAPES[s.shape];
      return code(slice ? SLICE : sh.src) + (s.drawn ? (({ nodes, edges, height }) => graph({ nodes, edges, height }))(callGraph(sh, s.n)) : "") + ask(s.stage ? (slice ? "copied" : "depth") : "calls", s.stage ? (slice ? "Items copied" : "Frames") : "Calls");
    },
    answers(s) {
      if (s.shape === "slice") return { calls: s.n + 1, copied: (s.n * (s.n - 1)) / 2 };
      const sh = SHAPES[s.shape];
      return { calls: calls(sh, s.n), depth: depth(sh, s.n) };
    },
    play(s, move) {
      const [name, text] = move.split("=");
      const v = num(text);
      if (Number.isNaN(v)) return bad("Type a whole number.");
      const a = price.answers(s);
      const want = s.stage ? (s.shape === "slice" ? a.copied : a.depth) : a.calls;
      if (name !== (s.stage ? (s.shape === "slice" ? "copied" : "depth") : "calls")) return bad("Answer the question on the board.");
      if (v !== want) {
        if (!s.stage && v === a.depth && a.depth !== a.calls) return bad(`${v} is the depth. Time counts every node of the tree, not one path.`);
        if (s.stage && s.shape !== "slice" && v === a.calls) return bad("That's every call. The stack only holds one path from the top at a time.");
        if (s.stage && s.shape === "slice" && v === a.calls - 1) return bad(`That is one item per call. Call k copies the whole remaining list, not one item.`);
        return bad(v > want ? "Too high. Recount level by level." : "Too low. Recount level by level.");
      }
      if (!s.stage) {
        s.stage = 1;
        return { ok: true, say: `${v} calls. Now the memory.` };
      }
      s.stage = 2;
      return { ok: true, say: s.shape === "slice" ? `${v} copies from ${s.n + 1} calls. The slice hides O(n) work per call.` : `${v} frames at once, from ${a.calls} calls in all.` };
    },
    best(s) {
      const a = price.answers(s);
      return s.stage ? (s.shape === "slice" ? `copied=${a.copied}` : `depth=${a.depth}`) : `calls=${a.calls}`;
    },
    hint: (s) => (s.stage ? "Which stretch of the tree is open at once?" : "Each call is a node. Add up the children's calls too."),
    done: (s) => s.stage === 2,
  };

  // ---- 5. Merge two sorted halves --------------------------------------------
  const merge = {
    id: "merge",
    intro: {
      problem: "Two lists are already sorted. Merging builds one sorted list from them. You may only look at the front item of each list.",
      job: "Click the item that goes next into the merged list. When one list runs out, copy the rest.",
      why: "Merging is the combine step of merge sort, and it needs just one pass over the items.",
    },
    title: "Merge halves",
    goal: "Combine two sorted lists into one sorted list.",
    takeaway: "Only the fronts compete. Take the smaller, and when one list runs dry the other is already in order.",
    code: `while i < len(a) and j < len(b):
    if a[i] <= b[j]: out.append(a[i]); i += 1
    else: out.append(b[j]); j += 1
out += a[i:] + b[j:]`,
    rounds: 3,
    setup(rng, round) {
      const [na, nb] = [[3, 3], [4, 3], [4, 4]][round];
      for (let tries = 0; ; tries++) {
        const all = shuffle(rng, distinct(rng, na + nb, 1, 30));
        const L = sorted(all.slice(0, na));
        const R = sorted(all.slice(na));
        const mixed = L[0] < R[nb - 1] && R[0] < L[na - 1];
        const tail = round < 2 || L[na - 1] < R[nb - 2] || R[nb - 1] < L[na - 2];
        if ((mixed && tail) || tries > 300) return { L, R, out: [], li: 0, ri: 0, cmp: 0 };
      }
    },
    prompt: () => "Build the merged list one item at a time. Click the item that goes next.",
    view(s) {
      return (
        cells(s.L, { label: "Left", cls: (i) => (i < s.li ? "is-dim" : i === s.li ? "is-on" : ""), move: (i) => i >= s.li && `L:${i}` }) +
        cells(s.R, { label: "Right", cls: (i) => (i < s.ri ? "is-dim" : i === s.ri ? "is-on" : ""), move: (i) => i >= s.ri && `R:${i}` }) +
        cells(s.out.length ? s.out : [""], { label: "Merged", cls: () => "is-good" }) +
        chips({ Comparisons: s.cmp }) +
        picks([{ label: "Copy the rest", move: "rest" }])
      );
    },
    play(s, move) {
      const lo = s.li >= s.L.length;
      const ro = s.ri >= s.R.length;
      if (move === "rest") {
        if (!lo && !ro) return bad("Both lists still have items to compare. Copying now would break the order.");
        s.out.push(...s.L.slice(s.li), ...s.R.slice(s.ri));
        s.li = s.L.length;
        s.ri = s.R.length;
        return { ok: true, say: "One list ran dry. The other is already sorted, so it copies straight over." };
      }
      const [side, k] = move.split(":");
      const i = Number(k);
      const mine = side === "L" ? s.L : s.R;
      const at = side === "L" ? s.li : s.ri;
      if (i !== at) return bad(`${mine[i]} is stuck behind ${mine[at]}, which is smaller and must go first.`);
      const other = side === "L" ? s.R[s.ri] : s.L[s.li];
      if (other !== undefined) {
        if (other < mine[i]) return bad(`${other} is smaller than ${mine[i]}. Taking ${mine[i]} now puts the output out of order.`);
        s.cmp++;
      }
      s.out.push(mine[i]);
      if (side === "L") s.li++;
      else s.ri++;
      return { ok: true, say: other === undefined ? "" : `${mine[i]} beat ${other}.` };
    },
    best(s) {
      const lo = s.li >= s.L.length;
      const ro = s.ri >= s.R.length;
      if (lo !== ro && s.L.length - s.li + s.R.length - s.ri > 1) return "rest";
      if (ro || (!lo && s.L[s.li] < s.R[s.ri])) return `L:${s.li}`;
      return `R:${s.ri}`;
    },
    hint: () => "Only the two fronts compete. Which is smaller?",
    done: (s) => s.out.length === s.L.length + s.R.length,
  };

  // ---- 6. Merge sort cost, level by level --------------------------------------
  const levels = {
    id: "levels",
    intro: {
      problem: "Merge sort halves a list again and again down to single items, then merges the pieces back. Each box is a piece, labelled with its size.",
      job: "Type how many halving levels there are, then how many item moves all the merging takes in total.",
      why: "Knowing the cost lets you compare it with simple sorting, which needs about n times n steps.",
    },
    title: "Level by level",
    goal: "Work out what merge sort costs by looking at one level.",
    takeaway: "Every level of merging moves all n items once, and halving gives log n levels. Total: n log n.",
    rounds: 3,
    setup(rng, round) {
      const n = pick(rng, [[4, 8], [16, 32], [32, 64, 128]][round]);
      return { n, stage: 0 };
    },
    prompt: (s) => (s.stage ? "Every merge moves each item it merges once. How many item moves in total?" : `Merge sort splits ${s.n} items down to single items. How many levels of splitting?`),
    view(s) {
      const rows = s.n <= 8 ? Math.log2(s.n) + 1 : 3;
      const row = (d) => {
        const size = s.n / 2 ** d;
        const parts = Array.from({ length: 2 ** d }, () => `<i style="flex:1;min-width:0;border:2px solid var(--border-light);border-radius:6px;padding:2px 0;font:500 13px var(--mono);text-align:center;background:var(--bg-elevated)">${size}</i>`).join("");
        return `<div style="display:flex;gap:4px;width:100%">${parts}</div>`;
      };
      const body = Array.from({ length: rows }, (_, d) => row(d)).join("") + (s.n > 8 ? `<p style="color:var(--text-dim);text-align:center">...</p>` : "");
      return `<div style="display:flex;flex-direction:column;gap:6px;width:min(560px,100%)">${body}</div>` + ask(s.stage ? "moves" : "levels", s.stage ? "Item moves" : "Levels");
    },
    play(s, move) {
      const [name, text] = move.split("=");
      const v = num(text);
      if (Number.isNaN(v)) return bad("Type a whole number.");
      const L = Math.log2(s.n);
      if (name !== (s.stage ? "moves" : "levels")) return bad("Answer the question on the board.");
      if (!s.stage) {
        if (v !== L) return bad(v === L + 1 && s.n <= 8 ? "That counts the rows. Count the halvings between rows." : v === s.n ? `One level per item is too many. Each level halves the size: ${s.n} to ${s.n / 2} to ...` : "Count the halvings: how many until the pieces are single items?");
        s.stage = 1;
        return { ok: true, say: `${L} levels of halving, so ${L} levels of merging back.` };
      }
      if (v !== s.n * L) {
        if (v === s.n * (s.n - 1)) return bad("That prices n - 1 merges at full size. Most merges are tiny: look at one level at a time.");
        return bad(`Think about one level: how many items does it merge in total? Then multiply by ${L}.`);
      }
      s.stage = 2;
      return { ok: true, say: `${s.n} items per level, ${L} levels: ${v}.` };
    },
    best: (s) => (s.stage ? `moves=${s.n * Math.log2(s.n)}` : `levels=${Math.log2(s.n)}`),
    hint: (s) => (s.stage ? "One level merges every item exactly once." : "Halve until you reach 1."),
    done: (s) => s.stage === 2,
  };

  // ---- 7. Partition around a pivot ---------------------------------------------
  const partition = {
    id: "partition",
    intro: {
      problem: "Quicksort splits a list around a pivot, here the last item: smaller items go left, bigger right. Tag j is the item being checked, tag i the next small slot.",
      job: "For each item, swap it forward if it is smaller than the pivot, or leave it. Then place the pivot.",
      why: "Partitioning puts the pivot in its final position in one pass, and the two sides can be sorted separately.",
    },
    title: "Partition",
    goal: "Split the list around the last item, the pivot.",
    takeaway: "Smaller items swap to the front, in the slot tagged `i`. Then the pivot drops into `i`, its final place.",
    code: `pivot = nums[hi]
i = lo
for j in range(lo, hi):
    if nums[j] < pivot:
        nums[i], nums[j] = nums[j], nums[i]
        i += 1
nums[i], nums[hi] = nums[hi], nums[i]`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 6, 7][round];
      for (let tries = 0; ; tries++) {
        const nums = shuffle(rng, distinct(rng, n, 1, 20));
        const p = nums[n - 1];
        // A big item must come before a small one, or no swap ever matters.
        const a = nums.findIndex((v, i) => i < n - 1 && v > p);
        const b = nums.findIndex((v, i) => i > a && i < n - 1 && v < p);
        if ((a >= 0 && b > a) || tries > 300) return { nums, hi: n - 1, i: 0, j: 0, placed: false };
      }
    },
    prompt: (s) => `The pivot is **${s.nums[s.hi]}**. Check each item against it.`,
    view(s) {
      return (
        cells(s.nums, {
          cls: (k) => (s.placed ? (k < s.i ? "is-good" : k === s.i ? "is-mark" : "is-dim") : k === s.hi ? "is-mark" : k < s.i ? "is-good" : k < s.j ? "is-dim" : k === s.j ? "is-on" : ""),
          tag: (k) => [k === s.i && !s.placed && "i", k === s.j && !s.placed && s.j < s.hi && "j"].filter(Boolean).join(" ") || (k === s.hi && !s.placed ? "pivot" : ""),
        }) +
        (s.placed ? "" : picks([{ label: "Swap with i", move: "swap" }, { label: "Leave it", move: "keep" }, { label: "Place the pivot", move: "place" }]))
      );
    },
    play(s, move) {
      const p = s.nums[s.hi];
      if (move === "place") {
        if (s.j < s.hi) return bad("Items are still unchecked. The pivot waits until the end.");
        [s.nums[s.i], s.nums[s.hi]] = [s.nums[s.hi], s.nums[s.i]];
        s.placed = true;
        return { ok: true, say: `${p} has ${s.i} smaller on its left and the rest on its right. It never moves again.` };
      }
      if (s.j >= s.hi) return bad("Everything is checked. Place the pivot.");
      const v = s.nums[s.j];
      if (move === "swap") {
        if (v > p) return bad(`${v} is bigger than ${p}. Swapping it forward puts a big item on the small side.`);
        [s.nums[s.i], s.nums[s.j]] = [s.nums[s.j], s.nums[s.i]];
        s.i++;
        s.j++;
        return { ok: true, say: `${v} joins the small side.` };
      }
      if (v < p) return bad(`${v} is smaller than ${p} but would stay behind big items. The small side must stay together.`);
      s.j++;
      return { ok: true, say: `${v} stays. It is on the big side for now.` };
    },
    best: (s) => (s.j >= s.hi ? "place" : s.nums[s.j] < s.nums[s.hi] ? "swap" : "keep"),
    hint: () => "Compare the item tagged `j` with the pivot.",
    done: (s) => s.placed,
  };

  // ---- 8. Pivot choice under a budget -------------------------------------------
  const memo = {};
  const minCost = (n) => (n <= 1 ? 0 : memo[n] ?? (memo[n] = n - 1 + Math.min(...Array.from({ length: n }, (_, a) => minCost(a) + minCost(n - 1 - a)))));
  const pivots = {
    id: "pivots",
    intro: {
      problem: "Quicksort picks a pivot, then splits its range into items below and above. Each split costs one comparison per other item in the range.",
      job: "Click a pivot for each range until every item is placed, without going over the comparison budget.",
      why: "The same sort can take a blink or an hour, depending on which pivots you choose.",
    },
    title: "Pick the pivots",
    goal: "Sort within the comparison budget. Each partition costs its size minus 1.",
    takeaway: "A pivot near the middle halves the work. An end pivot on sorted input removes one item per pass: O(n^2). A random pivot avoids that.",
    rounds: 3,
    setup(rng, round) {
      const n = [7, 8, 9][round];
      let nums = sorted(distinct(rng, n, 1, 40));
      if (round === 1) nums.reverse();
      if (round === 2) {
        const k = int(rng, 1, n - 3);
        [nums[k], nums[k + 1]] = [nums[k + 1], nums[k]];
      }
      return { ranges: [nums], settled: [], used: 0, budget: minCost(n) + 2 };
    },
    prompt: (s) => `Click a pivot for each range until all are placed. Stay within ${s.budget} comparisons.`,
    view(s) {
      return (
        chips({ Used: s.used, Budget: s.budget }) +
        `<div class="g-bins">${s.ranges.map((r) => bin(`${r.length} items`, cells(r, { move: (i) => `p:${r[i]}` }))).join("")}</div>` +
        (s.settled.length ? cells(sorted(s.settled), { label: "Placed", cls: () => "is-good" }) : "")
      );
    },
    play(s, move) {
      const v = Number(move.split(":")[1]);
      const at = s.ranges.findIndex((r) => r.includes(v));
      if (at < 0) return bad("That one is already in place.");
      const r = s.ranges[at];
      const lo = r.filter((x) => x < v);
      const hi = r.filter((x) => x > v);
      s.used += r.length - 1;
      s.settled.push(v);
      s.ranges.splice(at, 1);
      for (const part of [lo, hi]) {
        if (part.length > 1) s.ranges.push(part);
        else if (part.length === 1) s.settled.push(part[0]);
      }
      const need = s.used + s.ranges.reduce((sum, x) => sum + minCost(x.length), 0);
      if (need > s.budget)
        return { ok: false, reset: true, say: `Even perfect picks from here cost ${need} comparisons, over the budget of ${s.budget}. A lopsided pivot removes just one item per pass.` };
      const note = !lo.length || !hi.length ? ` One side is empty: ${r.length - 1} comparisons for one item placed.` : "";
      return { ok: true, say: `Split ${lo.length} and ${hi.length}.${note}` };
    },
    best(s) {
      const r = sorted(s.ranges[0]);
      return `p:${r[Math.floor(r.length / 2)]}`;
    },
    hint: () => "Which item leaves about as many on each side?",
    done: (s) => !s.ranges.length,
  };

  // ---- 9. Recursion or a loop ------------------------------------------------------
  const JOBS = [
    ["Height of a balanced tree, 1,000,000 nodes", "ok", "About 20 frames deep. Plenty of room."],
    ["Recursive binary search over a billion items", "ok", "Halving gives about 30 frames."],
    ["Merge sort on 1,000,000 numbers", "ok", "Depth is about 20. The work is wide, not deep."],
    ["Fast power with exponent 10^18", "ok", "About 60 frames."],
    ["All orderings of 8 letters", "ok", "Depth 8: one frame per letter placed."],
    ["Sum a linked list of 200,000 nodes, one call per node", "loop", "200,000 frames. Python stops near 1,000."],
    ["Tail-recursive factorial of 5,000", "loop", "Python keeps every frame, tail call or not."],
    ["DFS down a chain of 100,000 nodes", "loop", "A chain is depth n. Use an explicit stack."],
    ["Count down from 50,000, one call per step", "loop", "50,000 frames deep. A loop needs one."],
    ["Visit a 1,000 x 1,000 grid, one call per cell", "loop", "A million cells in one chain of calls."],
  ];
  const BINS = [["ok", "Recursion is fine"], ["loop", "Switch to a loop"]];
  const limit = {
    id: "limit",
    intro: {
      problem: "Python stops a recursion that goes about 1,000 calls deep. Each job below would be written with one recursive call per step.",
      job: "Drag each job to the bin where recursion works, or to the bin where a loop is needed instead.",
      why: "Picking wrong crashes real programs as soon as the input gets big.",
    },
    title: "Deep or shallow",
    goal: "Send each job to recursion or to a loop.",
    takeaway: "Recursion costs one frame per level of depth. Safe when depth is about log n, risky when it grows with n.",
    rounds: 2,
    setup(rng, round) {
      const jobs = BINS.flatMap(([kind]) => shuffle(rng, JOBS.map((_, i) => i).filter((i) => JOBS[i][1] === kind)).slice(0, round + 2));
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Python allows about 1,000 frames. Drag each job, or tap the job and then a bin.",
    view(s) {
      return (
        `<div class="g-row">${s.todo.map((i) => box(JOBS[i][0], { drag: `job:${i}`, key: `job${i}`, cls: "wide" })).join("")}</div>` +
        `<div class="g-bins">${BINS.map(([kind, label]) => bin(label, s.placed.filter((i) => JOBS[i][1] === kind).map((i) => box(JOBS[i][0], { key: `job${i}`, cls: "wide is-good" })).join(""), { drop: kind })).join("")}</div>`
      );
    },
    play(s, move) {
      const [job, kind] = move.split(">");
      const i = Number(job.split(":")[1]);
      if (JOBS[i][1] !== kind)
        return bad(kind === "ok" ? `Count the frames alive at once: ${JOBS[i][2]}` : "How deep does this actually go? Depth, not total work, fills the stack.");
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: JOBS[i][2] };
    },
    best: (s) => `job:${s.todo[0]}>${JOBS[s.todo[0]][1]}`,
    hint: () => "How many frames sit on the stack at the deepest point?",
    done: (s) => !s.todo.length,
  };

  LessonGames.add(8, {
    levels: [base, stackRun, contract, price, merge, levels, partition, pivots, limit],
    forge: [
      {
        completion: 0,
        brief: "Compute base ** exp with about log2(exp) multiplications. Reuse the half.",
        decoys: ["0", "exp - 1", "half + half", "half * base"],
        takeaway: "One call on half the exponent, stored once. An odd exponent needs one extra factor.",
      },
      {
        completion: 1,
        brief: "Sort nums[lo..hi] in place around the last item. The pivot is already home after the loop.",
        decoys: ["lo == hi", "nums[i] < pivot", "hi", "len(nums) - 1"],
        takeaway: "Partition, then recurse on both sides of the pivot, never including it.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "What does `count_down(5)` do?",
        code: "def count_down(n):\n    if n == 0:\n        return\n    print(n)\n    count_down(n - 2)",
        picks: ["Prints 5, 3, 1, then stops quietly", "Prints 5, 3, 1, -1, -3 ... then crashes", "Prints 5, 3, 1, 0, then stops quietly", "Prints nothing and returns None at once"],
        answer: 1,
        why: "n jumps from 1 to -1 and never equals 0. Write `n <= 0` to catch every path.",
        miss: { 0: "Nothing tells it to stop at 1.", 2: "n never lands on 0: it is odd all the way down." },
      },
      {
        check: 1,
        q: "Merge sort does n - 1 merges, each up to O(n). Why isn't it O(n^2)?",
        picks: ["Each level handles n items, and there are log n levels", "Each single merge costs only O(log n), so the total is small", "It is O(n^2) in the worst case but fast on average", "It skips the merge whenever both halves are already sorted"],
        answer: 0,
        why: "Most merges are tiny. Per level the sizes add up to n, and halving gives log n levels.",
        miss: { 1: "One merge is O(n), not O(log n).", 2: "Halving never goes lopsided here. That worst case belongs to quicksort." },
      },
      {
        check: 2,
        q: "Count pairs i < j with nums[i] > nums[j] in 100,000 numbers. Which pattern?",
        picks: ["A hash map of the values seen so far", "Two pointers moving in from both ends", "Merge sort, counting pairs while merging", "A sliding window over a contiguous range of items"],
        answer: 2,
        why: "Inversions = left + right + crossing pairs. Merging two sorted halves counts the crossing ones.",
        miss: { 0: "A map finds exact values, not how many bigger ones came before.", 3: "These pairs are not a contiguous range." },
      },
      {
        check: 3,
        q: "How many times can you halve 1,000,000 before reaching 1?",
        picks: ["About 1,000, one per thousand items", "About 20, so 20 levels of merging", "About 500,000, half of a million", "About 6, the number of digits"],
        answer: 1,
        why: "2^20 is about a million. 20 levels of n work each is about 2 * 10^7 steps.",
        miss: { 3: "That's log base 10. Halving uses base 2." },
      },
      {
        check: 4,
        q: "What does `mystery(6)` return?",
        code: "def mystery(n):\n    if n == 0:\n        return \"\"\n    return mystery(n // 2) + str(n % 2)",
        picks: ["\"011\"", "\"110\"", "\"6\"", "\"101\""],
        answer: 1,
        why: "mystery(1) = \"1\", mystery(3) = \"11\", mystery(6) = \"110\": binary, high bits first.",
        miss: { 0: "The lowest bit is appended last, after the higher bits come back." },
      },
      {
        check: 5,
        q: "In `1 + max(height(left), height(right))`, what do you do with the two calls?",
        picks: ["Trace every call down to the leaves before trusting anything", "Trust each call returns a true height; check base and combine", "Replace both calls with a loop over all the nodes in the tree", "Call them on the same node so the answers can be compared"],
        answer: 1,
        why: "That is induction: a correct base case plus a correct combine on smaller inputs makes it correct for all.",
        miss: { 0: "Tracing every level is how you get lost. Trust the contract.", 3: "Each call must be on a smaller subtree, or it never ends." },
      },
      {
        check: 6,
        q: "Quicksort takes the first item as pivot, on a sorted list of 1,000. What happens?",
        picks: ["Every split is 0 and 999: O(n^2), 1,000 frames deep", "Nothing special: sorted input is quicksort's best case", "It never terminates, because the range never shrinks", "It returns a list that is still unsorted at the end"],
        answer: 0,
        why: "Each pass removes only the pivot. A random pivot makes balanced splits expected.",
        miss: { 1: "Sorted input is the worst case for first-item pivots.", 2: "It terminates, just slowly: the range shrinks by one." },
      },
      {
        check: 7,
        q: "Naive `fib(n)` recurses on n - 1 and n - 2. Time and extra space?",
        picks: ["O(n) time, O(n) space", "Exponential time, O(n) space", "O(n log n) time", "Exponential time, exponential space"],
        answer: 1,
        why: "Time counts every node of the tree (about 1.6^n). Space counts one path of frames: n.",
        miss: { 0: "Depth n does not mean n calls. The tree branches.", 3: "Only one path of frames is alive at a time." },
      },
    ],
  });
})();
