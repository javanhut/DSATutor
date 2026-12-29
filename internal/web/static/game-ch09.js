// Chapter 9, Binary Trees and BSTs. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, ask, code } = LessonGames.kit;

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
  const sorted = (list) => [...list].sort((a, b) => a - b);
  const num = (text) => (/^\s*-?\d+\s*$/.test(text) ? Number(text) : NaN);

  // Trees are heap-ordered arrays: children of i are 2i+1 and 2i+2, null is a gap.
  const has = (a, i) => i >= 0 && i < a.length && a[i] !== null && a[i] !== undefined;
  const lvl = (i) => Math.floor(Math.log2(i + 1));
  const parentOf = (i) => (i - 1) >> 1;
  const kids = (a, i) => [2 * i + 1, 2 * i + 2].filter((c) => has(a, c));
  const trim = (a) => {
    const out = [...a];
    while (out.length && !has(out, out.length - 1)) out.pop();
    return out;
  };
  const isAnc = (a, b) => {
    while (b > a) b = parentOf(b);
    return b === a;
  };
  const lca = (a, b) => {
    while (a !== b) a > b ? (a = parentOf(a)) : (b = parentOf(b));
    return a;
  };
  const subtree = (a, i) => (has(a, i) ? 1 + subtree(a, 2 * i + 1) + subtree(a, 2 * i + 2) : 0);
  const heightOf = (a, i) => (has(a, i) ? 1 + Math.max(heightOf(a, 2 * i + 1), heightOf(a, 2 * i + 2)) : 0);

  // A random shape of n nodes that fits in levels 0..maxLevel.
  function shape(rng, n, maxLevel) {
    const cap = 2 ** (maxLevel + 1) - 1;
    const a = new Array(cap).fill(null);
    a[0] = 1;
    for (let count = 1; count < n; count++) {
      const open = [];
      for (let i = 0; i < cap; i++) if (a[i]) for (const c of [2 * i + 1, 2 * i + 2]) if (c < cap && !a[c]) open.push(c);
      a[pick(rng, open)] = 1;
    }
    return a;
  }
  const inorder = (a, i = 0) => (has(a, i) ? [...inorder(a, 2 * i + 1), i, ...inorder(a, 2 * i + 2)] : []);
  const preorder = (a, i = 0) => (has(a, i) ? [i, ...preorder(a, 2 * i + 1), ...preorder(a, 2 * i + 2)] : []);
  const postorder = (a, i = 0) => (has(a, i) ? [...postorder(a, 2 * i + 1), ...postorder(a, 2 * i + 2), i] : []);
  // Random labels, or sorted ones so the tree is a valid BST.
  function label(rng, a, asBst) {
    const slots = a.map((v, i) => i).filter((i) => has(a, i));
    const vals = distinct(rng, slots.length, 1, 60);
    const out = a.map(() => null);
    if (asBst) {
      const ranks = sorted(vals);
      inorder(a).forEach((i, k) => (out[i] = ranks[k]));
    } else slots.forEach((i, k) => (out[i] = vals[k]));
    return out;
  }
  function bstInsert(a, v) {
    let i = 0;
    while (has(a, i)) i = v < a[i] ? 2 * i + 1 : 2 * i + 2;
    return i;
  }
  function randomBst(rng, n, maxLevel) {
    const cap = 2 ** (maxLevel + 1) - 1;
    for (let tries = 0; tries < 400; tries++) {
      const a = new Array(cap).fill(null);
      let ok = true;
      for (const v of distinct(rng, n, 1, 60)) {
        const i = bstInsert(a, v);
        if (i >= cap) { ok = false; break; }
        a[i] = v;
      }
      if (ok) return a;
    }
    return label(rng, shape(rng, n, maxLevel), true);
  }

  // ---- 1. Visit order: where the visit line sits ----------------------------
  const DFS = {
    pre: "def dfs(node):\n    if node is None: return\n    visit(node)\n    dfs(node.left)\n    dfs(node.right)",
    in: "def dfs(node):\n    if node is None: return\n    dfs(node.left)\n    visit(node)\n    dfs(node.right)",
    post: "def dfs(node):\n    if node is None: return\n    dfs(node.left)\n    dfs(node.right)\n    visit(node)",
  };
  const VISIT_LINE = { pre: 3, in: 4, post: 5 };
  const ORDER = { pre: preorder, in: inorder, post: postorder };
  function whyNot(kind, vals, x, e) {
    if (isAnc(e, x)) return kind === "in" ? `${vals[e]} comes before its right subtree.` : `${vals[e]} is visited before anything below it.`;
    if (isAnc(x, e)) return kind === "in" ? `${vals[x]} waits until its whole left subtree is done.` : `${vals[x]} waits for both of its subtrees.`;
    return `Under ${vals[lca(x, e)]}, the left subtree is finished before the right one starts.`;
  }
  const orders = {
    id: "orders",
    intro: {
      problem: "A binary tree has nodes with up to two children. A program visits every node by calling itself on the left child, the right child, and doing `visit` on the node.",
      job: "Read the code to see when `visit` happens. Click the nodes in the order they get visited.",
      why: "Different orders suit different jobs: copying a tree, listing sorted values, or clearing from the bottom up.",
    },
    title: "Visit order",
    goal: "Click the nodes in the order this code visits them.",
    takeaway: "Visit first is **preorder**, between the calls is **inorder**, last is **postorder**. On a BST, inorder comes out sorted.",
    code: `def inorder(node):
    if node is None: return
    inorder(node.left)
    visit(node)
    inorder(node.right)`,
    rounds: 3,
    setup(rng, round) {
      const kind = ["pre", "in", "post"][round];
      const n = [5, 7, 9][round];
      return { kind, vals: label(rng, shape(rng, n, 3), kind === "in"), seen: [] };
    },
    prompt: () => "Run the code by hand. Click each node as `visit` reaches it.",
    view(s) {
      const live = s.seen.length < ORDER[s.kind](s.vals).length;
      return (
        code(DFS[s.kind], { hi: [VISIT_LINE[s.kind]] }) +
        tree(trim(s.vals), {
          cls: (i) => (s.seen.includes(i) ? "is-good" : ""),
          move: (i) => live && !s.seen.includes(i) && `visit:${i}`,
          note: (i) => (s.seen.includes(i) ? String(s.seen.indexOf(i) + 1) : ""),
        })
      );
    },
    play(s, move) {
      const order = ORDER[s.kind](s.vals);
      const want = order[s.seen.length];
      const x = Number(move.split(":")[1]);
      if (x !== want) return bad(s.seen.includes(x) ? `${s.vals[x]} is already visited.` : whyNot(s.kind, s.vals, x, want));
      s.seen.push(x);
      if (s.seen.length < order.length) return { ok: true };
      return { ok: true, say: s.kind === "in" ? `Read the numbers off in order: ${s.seen.map((i) => s.vals[i]).join(" ")}. Sorted.` : "Every node visited exactly once." };
    },
    best: (s) => `visit:${ORDER[s.kind](s.vals)[s.seen.length]}`,
    hint: () => "Where does `visit` sit relative to the two calls?",
    done: (s) => s.seen.length === ORDER[s.kind](s.vals).length,
  };

  // ---- 2. What each node reports to its parent: height ---------------------------
  const nextLeaf = (s) => {
    for (let i = s.vals.length - 1; i >= 0; i--) if (has(s.vals, i) && s.h[i] === null) return i;
    return -1;
  };
  const heights = {
    id: "heights",
    intro: {
      problem: "A node's height is the number of nodes on the longest path from it down to a leaf. An empty side counts as 0.",
      job: "Fill in heights from the leaves up: click a node whose children are done, then type its height.",
      why: "Many tree problems come down to asking each child a question and combining the answers.",
    },
    title: "Report upward",
    goal: "Fill in every node's height, leaves first.",
    takeaway: "A node needs only its children's heights. It reports `1 + max(left, right)` up, and an empty side counts 0.",
    code: `def height(node):
    if node is None: return 0
    return 1 + max(height(node.left), height(node.right))`,
    rounds: 3,
    setup(rng, round) {
      const n = [4, 6, 8][round];
      const vals = label(rng, shape(rng, n, round === 0 ? 2 : 3), false);
      return { vals, h: vals.map(() => null), sel: null };
    },
    prompt: () => "Height counts the nodes on the longest path down. Click a node, then enter its height.",
    view(s) {
      return (
        tree(trim(s.vals), {
          cls: (i) => (i === s.sel ? "is-on" : s.h[i] !== null ? "is-good" : ""),
          move: (i) => s.h[i] === null && `sel:${i}`,
          note: (i) => (s.h[i] !== null ? String(s.h[i]) : ""),
        }) + ask("h", s.sel === null ? "Height" : `Height of ${s.vals[s.sel]}`)
      );
    },
    play(s, move) {
      if (move.startsWith("sel:")) {
        const i = Number(move.slice(4));
        const wait = kids(s.vals, i).find((c) => s.h[c] === null);
        if (wait !== undefined) return bad(`${s.vals[i]} needs ${s.vals[wait]}'s height first. A node can only report once its children have.`);
        s.sel = i;
        return { ok: true };
      }
      if (s.sel === null) return bad("Click a node first.");
      const v = num(move.split("=")[1]);
      if (Number.isNaN(v)) return bad("Type a whole number.");
      const [l, r] = [s.h[2 * s.sel + 1] ?? 0, s.h[2 * s.sel + 2] ?? 0];
      const want = 1 + Math.max(l, r);
      if (v !== want) {
        if (v === Math.max(l, r)) return bad(`${v} is the taller child's height. This node adds one more level.`);
        if (v === l + r + 1 && l && r) return bad(`Left ${l}, right ${r}. A path goes down one side only, not both.`);
        return bad(`Children report ${l} and ${r} (an empty side is 0). What does this node report?`);
      }
      s.h[s.sel] = v;
      const at = s.sel;
      s.sel = null;
      return { ok: true, say: `${s.vals[at]} reports ${v} to its parent.` };
    },
    best(s) {
      if (s.sel !== null) return `h=${1 + Math.max(s.h[2 * s.sel + 1] ?? 0, s.h[2 * s.sel + 2] ?? 0)}`;
      return `sel:${nextLeaf(s)}`;
    },
    hint: (s) => (s.sel === null ? "Start from a node whose children are both settled." : "Take the taller child and add this node."),
    done: (s) => s.h[0] !== null,
  };

  // ---- 3. The answer vs what you report: diameter ------------------------------------
  function diameterInfo(vals) {
    const h = vals.map((_, i) => (has(vals, i) ? heightOf(vals, i) : 0));
    // A missing child has no entry in h, so it counts as 0.
    const t = vals.map((_, i) => (has(vals, i) ? (h[2 * i + 1] || 0) + (h[2 * i + 2] || 0) : -1));
    return { h, t, top: Math.max(...t) };
  }
  const diameter = {
    id: "diameter",
    intro: {
      problem: "The diameter is the longest path between any two nodes. The small number above each node is its height.",
      job: "Click the node where the longest path turns, with one arm down each side.",
      why: "The longest path does not have to pass through the root, so looking only at the root gives wrong answers.",
    },
    title: "Where the path bends",
    goal: "Find the node where the longest path bends.",
    takeaway: "A node reports its height upward, but the best path through it is left height plus right height. Track that globally.",
    code: `best = 0
def height(node):
    if node is None: return 0
    l, r = height(node.left), height(node.right)
    best = max(best, l + r)
    return 1 + max(l, r)`,
    rounds: 3,
    setup(rng, round) {
      const n = [7, 8, 9][round];
      for (let tries = 0; ; tries++) {
        const vals = label(rng, shape(rng, n, 3), false);
        const d = diameterInfo(vals);
        const winners = vals.map((_, i) => i).filter((i) => d.t[i] === d.top);
        const rootWins = winners.includes(0);
        if ((round === 0 ? rootWins : !rootWins) || tries > 400) return { vals, found: false, tried: [] };
      }
    },
    prompt: () => "Heights are on the nodes. Click the node where the longest path bends.",
    view(s) {
      const d = diameterInfo(s.vals);
      return tree(trim(s.vals), {
        cls: (i) => (s.found && d.t[i] === d.top ? "is-good" : s.tried.includes(i) ? "is-dim" : ""),
        move: (i) => !s.found && `bend:${i}`,
        note: (i) => String(d.h[i]),
      });
    },
    play(s, move) {
      const i = Number(move.split(":")[1]);
      const d = diameterInfo(s.vals);
      const l = d.h[2 * i + 1] || 0;
      const r = d.h[2 * i + 2] || 0;
      if (d.t[i] !== d.top) {
        s.tried.push(i);
        return bad(`A path bending at ${s.vals[i]} is only ${l} + ${r} = ${l + r} long. Another node does better.`);
      }
      s.found = true;
      return { ok: true, say: `${l} + ${r} = ${l + r} edges, the longest. It did not need to pass through the root.` };
    },
    best(s) {
      const d = diameterInfo(s.vals);
      return `bend:${d.t.indexOf(d.top)}`;
    },
    hint: () => "A path bending here goes down both sides. How long is each side?",
    done: (s) => s.found,
  };

  // ---- 4. BFS by levels --------------------------------------------------------------
  const bfs = {
    id: "bfs",
    intro: {
      problem: "Breadth-first search lists a tree one level at a time. A queue holds the waiting nodes: new ones join the back, and you take from the front.",
      job: "Pop nodes into the current level, then close the level when it is complete.",
      why: "Level order answers questions about rows, depth, and which node is closest to the root.",
    },
    title: "Queue the levels",
    goal: "List the tree one level at a time using a queue.",
    takeaway: "A queue serves the oldest node first, so levels stay in order. Snapshot the queue's length to know where a level ends.",
    code: `queue = deque([root])
while queue:
    size = len(queue)
    level = [queue.popleft() for _ in range(size)]`,
    rounds: 3,
    setup(rng, round) {
      const vals = label(rng, shape(rng, [6, 8, 10][round], 3), false);
      return { vals, queue: [0], cur: [], levels: [], size: 1 };
    },
    prompt: () => "Process the queue. Pop nodes into this level, then close the level.",
    view(s) {
      const done = s.levels.flat();
      return (
        tree(trim(s.vals), { cls: (i) => (s.cur.includes(i) || done.includes(i) ? "is-good" : s.queue.includes(i) ? "is-mark" : "") }) +
        cells(s.queue.length ? s.queue.map((i) => s.vals[i]) : [""], { label: "Queue", tag: (k) => (k === 0 && s.queue.length ? "front" : "") }) +
        [...s.levels, s.cur].map((lv, k) => (lv.length ? cells(lv.map((i) => s.vals[i]), { label: `Level ${k + 1}`, cls: () => (k < s.levels.length ? "is-good" : "is-on") }) : "")).join("") +
        chips({ "Level size": s.size, Popped: s.cur.length }) +
        picks([{ label: "Pop the front", move: "front" }, { label: "Pop the newest", move: "back" }, { label: "Close the level", move: "cut" }])
      );
    },
    play(s, move) {
      if (move === "cut") {
        if (s.cur.length < s.size) return bad(`${s.size - s.cur.length} nodes of this level are still waiting in the queue.`);
        s.levels.push(s.cur);
        s.cur = [];
        s.size = s.queue.length;
        return { ok: true, say: s.queue.length ? `Closed. The queue now holds exactly the next level: ${s.size} nodes.` : "The queue is empty. Every level is listed." };
      }
      if (move === "back" && s.queue.length > 1) return bad("The newest node is the deepest one. Popping it dives down the tree: that's DFS.");
      if (s.cur.length >= s.size || !s.queue.length) return bad(`Those ${s.cur.length} are the whole level. Anything else in the queue belongs to the next one. Close it.`);
      const i = s.queue.shift();
      s.cur.push(i);
      s.queue.push(...kids(s.vals, i));
      return { ok: true, say: `${s.vals[i]} goes out, its children queue up behind.` };
    },
    best: (s) => (s.cur.length < s.size ? "front" : "cut"),
    hint: () => "Compare the popped count with the level size.",
    done: (s) => !s.queue.length && !s.cur.length && s.levels.length > 0,
  };

  // ---- 5. BST search: higher or lower -----------------------------------------------
  const reachable = (s, i) => i === 0 || s.probed.includes(parentOf(i));
  function ruledOut(s, i) {
    let a = i;
    while (a > 0) {
      const p = parentOf(a);
      if (s.probed.includes(p) && s.target !== s.vals[p] && (s.target < s.vals[p] ? a === 2 * p + 2 : a === 2 * p + 1)) return p;
      a = p;
    }
    return -1;
  }
  const search = {
    id: "search",
    intro: {
      problem: "In a binary search tree, everything left of a node is smaller and everything right is bigger. Values stay hidden until you click a node to look inside.",
      job: "Find the target by looking at as few nodes as you can. If it is not stored, say so.",
      why: "This is binary search on a tree: even a huge tree takes only a few looks.",
    },
    title: "Higher or lower",
    goal: "Find the target. Values stay hidden until you look.",
    takeaway: "Each comparison throws away a whole subtree. Search costs the height of the tree, not its size.",
    code: `node = root
while node and node.val != target:
    node = node.left if target < node.val else node.right
return node`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const vals = randomBst(rng, [7, 9, 11][round], 3);
        const idx = vals.map((_, i) => i).filter((i) => has(vals, i));
        let target;
        if (round < 2) {
          const deep = idx.filter((i) => lvl(i) >= 2);
          if (!deep.length && tries < 400) continue;
          target = vals[pick(rng, deep)];
        } else {
          const free = Array.from({ length: 60 }, (_, k) => k + 1).filter((v) => !vals.includes(v));
          const end = (v) => { let i = 0, last = 0; while (has(vals, i)) { last = i; i = v < vals[i] ? 2 * i + 1 : 2 * i + 2; } return last; };
          const deep = free.filter((v) => lvl(end(v)) >= 2);
          if (!deep.length && tries < 400) continue;
          target = pick(rng, deep);
        }
        return { vals, target, probed: [], found: false, absent: !vals.includes(target), over: false, waste: 0 };
      }
    },
    prompt: (s) => `Find **${s.target}**, or show it isn't there. Click a node to look inside. A second wasted look ends the round.`,
    view(s) {
      return (
        tree(trim(s.vals), {
          label: (i) => (s.probed.includes(i) ? s.vals[i] : "?"),
          cls: (i) => (s.probed.includes(i) ? (s.vals[i] === s.target ? "is-good" : "is-on") : ruledOut(s, i) >= 0 ? "is-dim" : ""),
          move: (i) => !s.over && reachable(s, i) && !s.probed.includes(i) && `probe:${i}`,
        }) +
        chips({ Target: s.target, Probes: s.probed.length, "Wasted looks": s.waste }) +
        (s.over ? "" : picks([{ label: "It's not in the tree", move: "absent" }]))
      );
    },
    play(s, move) {
      if (move === "absent") {
        if (!s.probed.length) return bad("Look at the root first.");
        const last = s.probed[s.probed.length - 1];
        const next = s.target < s.vals[last] ? 2 * last + 1 : 2 * last + 2;
        if (!s.absent) return bad(`${s.target} is in there. Keep following higher or lower.`);
        if (has(s.vals, next)) return bad(`${s.vals[last]} still has a ${s.target < s.vals[last] ? "left" : "right"} child to look at.`);
        s.over = true;
        return { ok: true, say: `No slot left on that side, so ${s.target} is not stored. ${s.probed.length} probes.` };
      }
      const i = Number(move.split(":")[1]);
      if (!reachable(s, i)) return bad("You can only reach a node through its parent.");
      const out = ruledOut(s, i);
      if (out >= 0) {
        s.waste++;
        const say = `${s.vals[out]} is ${s.target < s.vals[out] ? "bigger" : "smaller"} than ${s.target}, so that whole side is ruled out.`;
        return s.waste > 1 ? { ok: false, reset: true, say: `${say} Two wasted looks.` } : bad(say);
      }
      s.probed.push(i);
      const v = s.vals[i];
      if (v === s.target) {
        s.found = s.over = true;
        return { ok: true, say: `Found ${s.target} in ${s.probed.length} probes.` };
      }
      const cut = subtree(s.vals, target2(s, i));
      return { ok: true, say: `${s.target} is ${s.target < v ? "smaller" : "bigger"} than ${v}. ${cut ? `${cut} nodes ruled out at once.` : "Nothing left on that side."}` };
    },
    best(s) {
      if (!s.probed.length) return "probe:0";
      const last = s.probed[s.probed.length - 1];
      const next = s.target < s.vals[last] ? 2 * last + 1 : 2 * last + 2;
      return has(s.vals, next) ? `probe:${next}` : "absent";
    },
    hint: () => "Compare the target with the last value you saw.",
    done: (s) => s.over,
  };
  // The side that the comparison at i throws away.
  const target2 = (s, i) => (s.target < s.vals[i] ? 2 * i + 2 : 2 * i + 1);

  // ---- 6. BST insert: the one right gap ------------------------------------------------
  function gapFor(vals, v) {
    return bstInsert(vals, v);
  }
  const insert = {
    id: "insert",
    intro: {
      problem: "A binary search tree keeps smaller values on the left and bigger on the right. A + circle is an empty slot where a node could hang.",
      job: "For each new value, click the one slot where it belongs.",
      why: "Adding values this way keeps the tree searchable without rebuilding it.",
    },
    title: "Find the gap",
    goal: "Insert each new value into the one gap where search would look for it.",
    takeaway: "Insert is a failed search. Walk down comparing, and the empty slot you fall into is where the value lives.",
    code: `def insert(node, v):
    if node is None: return Node(v)
    if v < node.val: node.left = insert(node.left, v)
    else: node.right = insert(node.right, v)
    return node`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const base = randomBst(rng, [4, 5, 6][round], 2);
        const vals = [...base, ...new Array(8).fill(null)];
        const pool = Array.from({ length: 60 }, (_, k) => k + 1).filter((v) => !vals.includes(v));
        const todo = shuffle(rng, pool).slice(0, [2, 3, 3][round]);
        const probe = [...vals];
        const spots = todo.map((v) => { const i = gapFor(probe, v); probe[i] = v; return i; });
        const fits = spots.every((i) => i < 15);
        const deepOne = spots.some((i) => i >= 3);
        if ((fits && deepOne) || tries > 400) return { vals, todo };
      }
    },
    prompt: (s) => (s.todo.length ? `Insert **${s.todo[0]}**. Click the gap where it belongs.` : "Every value is in its gap."),
    view(s) {
      const show = s.vals.map((v, i) => (has(s.vals, i) ? v : i < 15 && i > 0 && has(s.vals, parentOf(i)) ? "+" : null));
      return (
        tree(trim(show), {
          cls: (i) => (show[i] === "+" ? "is-mark" : ""),
          move: (i) => show[i] === "+" && `gap:${i}`,
        }) + chips({ Inserting: s.todo.length ? s.todo[0] : "-", "Still to place": s.todo.length })
      );
    },
    play(s, move) {
      const g = Number(move.split(":")[1]);
      const v = s.todo[0];
      const want = gapFor(s.vals, v);
      if (g !== want) {
        let a = 0;
        let anc = 0;
        // The first ancestor on the way to this gap where v would turn the other way.
        const route = [];
        for (let x = g; x > 0; x = parentOf(x)) route.unshift(x);
        for (const x of route) {
          const p = parentOf(x);
          const left = x === 2 * p + 1;
          if ((v < s.vals[p]) !== left) { anc = p; a = left ? "left" : "right"; break; }
        }
        return bad(`At ${s.vals[anc]}, ${v} goes ${v < s.vals[anc] ? "left" : "right"}, but this gap is on its ${a}.`);
      }
      s.vals[want] = v;
      s.todo.shift();
      return { ok: true, say: `${v} lands at depth ${lvl(want)}.` };
    },
    best: (s) => `gap:${gapFor(s.vals, s.todo[0])}`,
    hint: () => "Compare with the root, then with each node you land on.",
    done: (s) => !s.todo.length,
  };

  // ---- 7. The node that breaks a BST ------------------------------------------------------
  function invalidNodes(vals) {
    const out = [];
    (function go(i, lo, hi) {
      if (!has(vals, i)) return;
      if (!(vals[i] > lo && vals[i] < hi)) out.push(i);
      go(2 * i + 1, lo, Math.min(hi, vals[i]));
      go(2 * i + 2, Math.max(lo, vals[i]), hi);
    })(0, -Infinity, Infinity);
    return out;
  }
  function bounds(vals, i) {
    let lo = null;
    let hi = null;
    for (let x = i; x > 0; x = parentOf(x)) {
      const p = parentOf(x);
      if (x === 2 * p + 1) hi = hi === null ? vals[p] : Math.min(hi, vals[p]);
      else lo = lo === null ? vals[p] : Math.max(lo, vals[p]);
    }
    return [lo, hi];
  }
  const badBst = {
    id: "badbst",
    intro: {
      problem: "In a valid binary search tree, smaller values sit to the left of a node and bigger values to the right. This tree has one node out of place.",
      job: "Click the node that makes the tree invalid.",
      why: "A tree that looks fine at a glance can still fail searches. Validating one properly is a classic interview problem.",
    },
    title: "Break the BST",
    goal: "Click the node that makes this an invalid BST.",
    takeaway: "Each node must fit the range set by all its ancestors, not just its parent. Pass bounds down.",
    code: `def ok(node, low, high):
    if node is None: return True
    if not low < node.val < high: return False
    return ok(node.left, low, node.val) and ok(node.right, node.val, high)`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const n = [6, 7, 9][round];
        const vals = randomBst(rng, n, 3);
        const leaves = vals.map((_, i) => i).filter((i) => i > 0 && has(vals, i) && !kids(vals, i).length && lvl(i) >= (round === 0 ? 1 : 2));
        for (const x of shuffle(rng, leaves)) {
          const p = parentOf(x);
          const left = x === 2 * p + 1;
          for (const v of shuffle(rng, Array.from({ length: 70 }, (_, k) => k + 1).filter((v) => !vals.includes(v)))) {
            const local = left ? v < vals[p] : v > vals[p];
            if (local === (round === 0)) continue;
            const test = [...vals];
            test[x] = v;
            if (invalidNodes(test).join() === String(x)) return { vals: test, bad: x, tried: [], found: false };
          }
        }
        if (tries > 150) {
          const test = [...vals];
          return { vals: test, bad: 0, tried: [], found: false };
        }
      }
    },
    prompt: () => "This is not a valid BST. Click the node that breaks it.",
    view(s) {
      return tree(trim(s.vals), {
        cls: (i) => (s.found && i === s.bad ? "is-bad" : s.tried.includes(i) ? "is-dim" : ""),
        move: (i) => !s.found && `pick:${i}`,
      });
    },
    play(s, move) {
      const i = Number(move.split(":")[1]);
      const v = s.vals[i];
      if (i !== s.bad) {
        s.tried.push(i);
        const [lo, hi] = bounds(s.vals, i);
        return bad(`${v} fits: it must lie between ${lo ?? "no lower limit"} and ${hi ?? "no upper limit"}.`);
      }
      s.found = true;
      for (let x = i; x > 0; x = parentOf(x)) {
        const p = parentOf(x);
        const left = x === 2 * p + 1;
        if (left ? v >= s.vals[p] : v <= s.vals[p])
          return { ok: true, say: `${v} sits in ${s.vals[p]}'s ${left ? "left" : "right"} subtree, so it must be ${left ? "smaller" : "bigger"} than ${s.vals[p]}.` };
      }
      return { ok: true, say: "That one is out of range." };
    },
    best: (s) => `pick:${s.bad}`,
    hint: () => "For each node, which values are allowed by every ancestor above it?",
    done: (s) => s.found,
  };

  // ---- 8. Rerooting: move the root across one edge ------------------------------------------
  const sumDepth = (a) => a.reduce((t, v, i) => t + (has(a, i) ? lvl(i) : 0), 0);
  const reroot = {
    id: "reroot",
    intro: {
      problem: "Each circle shows its subtree size. The number above is the total distance from that node to every other node, if it were the root.",
      job: "The top node's total is given. Pick a node below a finished one and type its total.",
      why: "Recomputing every root from scratch takes about n times n steps. Moving the root one edge at a time takes n.",
    },
    title: "Slide the root",
    goal: "Move the root down one edge at a time. Update the total distance.",
    takeaway: "Across one edge only two groups change: the subtree gets closer, everyone else farther. That is an O(1) fix per move.",
    code: `answer[c] = answer[p] - size[c] + (n - size[c])`,
    rounds: 3,
    setup(rng, round) {
      const n = [4, 5, 7][round];
      const vals = shape(rng, n, 2);
      const size = vals.map((_, i) => subtree(vals, i));
      const ans = vals.map(() => null);
      ans[0] = sumDepth(vals);
      return { vals, size, ans, n, sel: null };
    },
    prompt: () => "Circles show subtree sizes; the number above is the sum of distances. Slide the root to each node.",
    view(s) {
      const shown = s.vals.map((v, i) => (has(s.vals, i) ? s.size[i] : null));
      return (
        tree(trim(shown), {
          cls: (i) => (i === s.sel ? "is-on" : s.ans[i] !== null ? "is-good" : ""),
          move: (i) => s.ans[i] === null && `sel:${i}`,
          note: (i) => (s.ans[i] !== null ? String(s.ans[i]) : "?"),
        }) + ask("ans", s.sel === null ? "New total" : "Total with the root here")
      );
    },
    play(s, move) {
      if (move.startsWith("sel:")) {
        const i = Number(move.slice(4));
        if (s.ans[parentOf(i)] === null) return bad("Work from the top: this node's parent has to be the root first.");
        s.sel = i;
        return { ok: true };
      }
      if (s.sel === null) return bad("Click a node first.");
      const v = num(move.split("=")[1]);
      if (Number.isNaN(v)) return bad("Type a whole number.");
      const c = s.sel;
      const pa = s.ans[parentOf(c)];
      const [closer, farther] = [s.size[c], s.n - s.size[c]];
      const want = pa - closer + farther;
      if (v !== want) {
        if (v === pa + closer - farther) return bad(`Reversed. The ${closer} nodes below get closer, the other ${farther} get farther.`);
        if (v === pa - closer) return bad(`The ${farther} nodes outside also move one step farther.`);
        return bad(`From ${pa}: ${closer} nodes one step closer, ${farther} one step farther.`);
      }
      s.ans[c] = v;
      s.sel = null;
      return { ok: true, say: `${pa} - ${closer} + ${farther} = ${v}. No new search needed.` };
    },
    best(s) {
      if (s.sel !== null) return `ans=${s.ans[parentOf(s.sel)] - s.size[s.sel] + (s.n - s.size[s.sel])}`;
      const i = s.vals.findIndex((_, k) => has(s.vals, k) && s.ans[k] === null && s.ans[parentOf(k)] !== null);
      return `sel:${i}`;
    },
    hint: () => "Which nodes get closer to the new root, and which get farther?",
    done: (s) => s.vals.every((_, i) => !has(s.vals, i) || s.ans[i] !== null),
  };

  LessonGames.add(9, {
    levels: [orders, heights, diameter, bfs, search, insert, badBst, reroot],
    forge: [
      {
        completion: 0,
        brief: "Return the height, or -1 as soon as any subtree is unbalanced.",
        decoys: ["-1", "abs(left_h - right_h) > 0", "max(left_h, right_h)"],
        takeaway: "One pass: the -1 signal rides up through the height, so nothing is recomputed.",
      },
      {
        completion: 1,
        brief: "Walk down the BST. Use the order to pick a side at every node.",
        decoys: ["node.val.left", "root.left", "node.left.left"],
        takeaway: "Smaller goes left, bigger goes right. One path from the root: O(h).",
      },
      {
        completion: 2,
        brief: "Count the guesses that hold for each root, moving the root one edge at a time.",
        decoys: ["(v, parent[v]) in guessed", "(node, p) not in guessed", "len(guessed)"],
        takeaway: "Only the guess about the edge you cross can change. Lose one, gain one.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "Return the average of the values on each level, top to bottom. Which pattern?",
        picks: ["A sliding window over the preorder list of values", "BFS by levels, summing len(queue) nodes each pass", "Binary search on the inorder list of node values", "Two pointers moving through the level-order array"],
        answer: 1,
        why: "Only the `len(queue)` snapshot says where one level ends.",
        miss: { 0: "A window can't tell where a level ends.", 2: "Inorder values don't carry level boundaries." },
      },
      {
        check: 1,
        q: "A recursive DFS on a chain of 10,000 nodes. Frames at the deepest point?",
        picks: ["About 14, since the tree has 10,000 nodes", "About 10,000, one per node on the path", "Just 2, one per child of the root", "About 20,000, one per edge in both directions"],
        answer: 1,
        why: "The stack holds the current root-to-leaf path. A chain has height n, so Python's limit bites.",
        miss: { 0: "log n only holds for balanced trees." },
      },
      {
        check: 2,
        q: "A validator only checks each node against its own children. Which tree does it wrongly accept?",
        picks: ["[2,1,3]", "[5,1,4,null,null,3,6]", "[5,4,6,null,null,3,7]", "[1]"],
        answer: 2,
        why: "3 sits right of 5 yet is smaller than 5. Only bounds from every ancestor catch it.",
        miss: { 1: "4 on the right of 5 fails even the local check." },
      },
      {
        check: 3,
        q: "For the tree [1,2,3,4,5,null,6], what is the postorder?",
        picks: ["4 5 2 6 3 1", "4 2 5 1 3 6", "1 2 4 5 3 6", "4 5 6 2 3 1"],
        answer: 0,
        why: "Left, right, node at every level. The root comes last.",
        miss: { 1: "That is inorder: left, node, right.", 2: "That is preorder: node first." },
      },
      {
        check: 4,
        q: "`maxDepth(node)` returns what to its parent?",
        picks: ["1 + the larger child depth; 0 if empty", "The depth of the deepest leaf's stored value", "The sum of both child depths, plus one", "Nothing: it only updates a global counter"],
        answer: 0,
        why: "The parent needs a height. The base case is None: 0.",
        miss: { 2: "That is the path through the node. Diameter tracks it, but doesn't report it." },
      },
      {
        check: 5,
        q: "Level-order BFS without `size = len(queue)`. What goes wrong?",
        picks: ["Nothing: the queue already keeps the levels apart by itself", "You can't tell where one level ends and the next begins", "It quietly turns into DFS and visits nodes in a new order", "It becomes O(n^2) because levels are scanned again"],
        answer: 1,
        why: "Children of this level join the back while you pop. The snapshot marks the boundary.",
        miss: { 2: "It's still a queue, so still breadth-first." },
      },
      {
        check: 6,
        q: "Root moves from p to its child c. Which nodes get one step closer?",
        picks: ["Only c itself, the node the root moved to", "The size[c] nodes in c's subtree", "The n - size[c] nodes outside it", "Every node except the old root p"],
        answer: 1,
        why: "Their paths to p went through c. Everyone outside now crosses the edge, one step farther.",
        miss: { 2: "That's reversed: the outside nodes get farther." },
      },
      {
        check: 7,
        q: "Houses on a line 0-1-2-3, people [3,1,1,1], rooted at 0. What is answer for each house?",
        picks: ["[6, 6, 8, 12]", "[6, 6, 4, 0]", "[6, 3, 1, 0]", "[6, 6, 8, 10]"],
        answer: 0,
        why: "Weights [6,3,2,1]. answer[c] = answer[p] - w[c] + (6 - w[c]) gives 6, 6, 8, 12.",
        miss: { 1: "That reverses the two groups.", 2: "It forgets the people outside, who walk farther." },
      },
    ],
  });
})();
