// Chapter 13, Graphs: BFS, DFS, topological sort, union-find.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, box, grid, ask } = LessonGames.kit;

  // Phones show about three quarters of a board's width, so keep nodes inside it.
  const graph = (o) => LessonGames.kit.graph({ ...o, nodes: o.nodes.map((n) => ({ ...n, x: 4 + n.x * 0.72 })) });

  const LETTERS = "ABCDEFGH";
  const labelsFor = (rng, n) => shuffle(rng, LETTERS.split("")).slice(0, n);

  // ---- 1. Edge list to adjacency list --------------------------------------
  // Undirected: both lists. A prerequisite pair [a, b] means b comes first, so
  // the edge runs b -> a and only adj[b] changes.
  function wireSetup(rng, round) {
    const n = [4, 4, 5][round];
    const directed = round > 0;
    const pairs = [];
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) pairs.push([a, b]);
    const edges = shuffle(rng, pairs).slice(0, [3, 3, 4][round]).map(([a, b]) => (rng() < 0.5 ? [a, b] : [b, a]));
    return { n, edges, directed, i: 0, adj: Array.from({ length: n }, () => []), got: [] };
  }
  const wire = {
    id: "wire",
    intro: {
      problem: "A graph is nodes joined by edges. An adjacency list gives each node a list of the nodes it can reach in one step.",
      job: "For each edge, click the list or lists that must store it. Read each edge carefully: some only work one way.",
      why: "Walking a graph needs each node's neighbours fast. These lists give them without scanning every edge.",
    },
    title: "Wire it up",
    goal: "Turn an edge list into adjacency lists.",
    takeaway: "An undirected edge goes into both lists. A directed edge goes into one, and prerequisite pairs point from the prerequisite to the course.",
    code: `adj = [[] for _ in range(n)]
for a, b in edges:
    adj[a].append(b)
    adj[b].append(a)      # undirected only`,
    rounds: 3,
    setup: wireSetup,
    prompt(s) {
      if (s.i >= s.edges.length) return "Every edge is stored.";
      const [a, b] = s.edges[s.i];
      return s.directed ? `Pair **[${a}, ${b}]**: course ${a} needs course ${b} first. Store the edge.` : `Edge **${a} – ${b}**. Store it so both ends can find each other.`;
    },
    view(s) {
      const rows = s.adj.map((list, v) => `<div class="g-row">${box(`adj[${v}]`, { move: `add:${v}`, cls: "is-mark", title: `add to adj ${v}` })}${list.map((x) => box(x, { cls: "is-good" })).join("") || box("empty", { cls: "is-dim" })}</div>`).join("");
      return (
        `<div class="g-row">${s.edges.map((e, k) => box(s.directed ? `[${e[0]}, ${e[1]}]` : `${e[0]} – ${e[1]}`, { cls: k < s.i ? "is-good" : k === s.i ? "is-on" : "" })).join("")}</div>` + rows
      );
    },
    play(s, move) {
      const v = Number(move.split(":")[1]);
      const [a, b] = s.edges[s.i];
      if (s.directed) {
        if (v === a) return { ok: false, say: `adj[${a}] would say ${b} comes after ${a}. It is the other way round.` };
        if (v !== b) return { ok: false, say: `adj[${v}] has nothing to do with this pair.` };
        s.adj[b].push(a);
        s.i++;
        return { ok: true, say: `${b} comes first, so ${a} goes in adj[${b}].` };
      }
      if (v !== a && v !== b) return { ok: false, say: `adj[${v}] has nothing to do with this edge.` };
      if (s.got.includes(v)) return { ok: false, say: `adj[${v}] already has it. The other end still needs it.` };
      s.adj[v].push(v === a ? b : a);
      s.got.push(v);
      if (s.got.length === 2) {
        s.got = [];
        s.i++;
        return { ok: true, say: "Both ends know each other." };
      }
      return { ok: true, say: "One list is not enough. Who else must know?" };
    },
    best(s) {
      const [a, b] = s.edges[s.i];
      return s.directed ? `add:${b}` : `add:${s.got.includes(a) ? b : a}`;
    },
    hint: () => "A walk can only go where a list sends it. Must it work both ways?",
    done: (s) => s.i >= s.edges.length,
  };

  // ---- 2. BFS: a queue, marked on discovery --------------------------------
  const TPL = [
    { pos: [[8, 50], [32, 18], [32, 82], [58, 18], [58, 82], [88, 50]], edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 5], [4, 5]] },
    { pos: [[50, 8], [20, 40], [80, 40], [8, 88], [35, 88], [65, 88], [92, 88]], edges: [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6], [4, 5]] },
    { pos: [[10, 20], [50, 20], [90, 20], [10, 80], [50, 80], [90, 80]], edges: [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5]] },
  ];
  const nbrs = (s, v) => s.edges.flatMap(([a, b]) => (a === v ? [b] : b === v ? [a] : []));
  const unseen = (s, v) => nbrs(s, v).filter((x) => !s.seen[x]);
  function bfsSetup(rng, round) {
    const t = TPL[round];
    const n = t.pos.length;
    const src = round === 2 ? [0, 5] : [int(rng, 0, n - 1)];
    return {
      pos: t.pos, edges: t.edges, labels: labelsFor(rng, n), src, seen: Array(n).fill(false), dist: Array(n).fill(null),
      done: Array(n).fill(false), queue: [], cur: -1, seeded: 0,
    };
  }
  function expandDone(s) {
    if (s.cur >= 0 && !unseen(s, s.cur).length) {
      s.done[s.cur] = true;
      s.cur = -1;
    }
  }
  const bfs = {
    id: "queue",
    intro: {
      problem: "BFS spreads from a start node like ripples, nearer nodes first. A queue holds nodes waiting for a turn. The front has waited longest.",
      job: "Queue the start. Then take the front node and queue its neighbours that nobody has found yet. Repeat until all are done.",
      why: "BFS finds the fewest steps to every node. That is how shortest routes in mazes and boards are found.",
    },
    title: "Queue rings",
    goal: "Run BFS: take turns from the queue, mark nodes as you find them.",
    takeaway: "First in, first out gives rings: distance 1, then 2, then 3. Mark a node when it is queued, so it is never queued twice.",
    code: `queue = deque([start]); seen = {start}
while queue:
    node = queue.popleft()
    for nxt in graph[node]:
        if nxt not in seen:
            seen.add(nxt)        # mark on enqueue
            queue.append(nxt)`,
    rounds: 3,
    setup: bfsSetup,
    prompt(s) {
      if (s.seeded < s.src.length) return s.src.length > 1 ? "Several sources start together. Queue them all first." : "Queue the start node first.";
      return s.cur >= 0 ? `Expanding **${s.labels[s.cur]}**. Queue each newly found neighbour.` : "Whose turn is it? Take a node from the queue.";
    },
    view(s) {
      const nodes = s.pos.map(([x, y], i) => ({
        id: i, x, y, label: s.labels[i], move: `enq:${i}`,
        note: s.seen[i] ? s.dist[i] : s.src.includes(i) ? "start" : "",
        cls: i === s.cur ? "is-on" : s.done[i] ? "is-good" : s.seen[i] ? "is-mark" : "",
      }));
      return (
        graph({ nodes, edges: s.edges.map(([a, b]) => ({ a, b })), height: 250 }) +
        chips({ "Small numbers": "steps from the start" }) +
        cells(s.queue.map((v) => s.labels[v]), { label: "queue", move: (i) => `deq:${i}`, tag: (i) => (i === 0 ? "front" : ""), title: (i) => `take ${s.labels[s.queue[i]]}` })
      );
    },
    play(s, move) {
      const [kind, arg] = move.split(/[:]/);
      const i = Number(arg);
      const name = (v) => s.labels[v];
      if (kind === "deq") {
        if (s.seeded < s.src.length) return { ok: false, say: "Queue every start node before you take anything out." };
        if (s.cur >= 0) return { ok: false, say: `Finish ${name(s.cur)} first: queue everything new next to it.` };
        if (i !== 0) return { ok: false, say: `First in, first out. ${name(s.queue[0])} has waited longest, so it goes first.` };
        s.cur = s.queue.shift();
        const nothing = !unseen(s, s.cur).length;
        expandDone(s);
        return { ok: true, say: nothing ? "Nothing new next to it." : "" };
      }
      if (s.seeded < s.src.length) {
        if (!s.src.includes(i)) return { ok: false, say: `${name(i)} is not a start node. Seed the queue first.` };
        if (s.seen[i]) return { ok: false, say: `${name(i)} is queued already.` };
        s.seen[i] = true;
        s.dist[i] = 0;
        s.queue.push(i);
        s.seeded++;
        return { ok: true };
      }
      if (s.cur < 0) return { ok: false, say: "Take the node at the front of the queue first." };
      if (!nbrs(s, s.cur).includes(i)) return { ok: false, say: `${name(i)} is not next to ${name(s.cur)}.` };
      if (s.done[i]) return { ok: false, say: `${name(i)} is finished already.` };
      if (s.seen[i]) return { ok: false, say: `${name(i)} is already in the queue, marked when it was found. Queue it again and the work doubles.` };
      s.seen[i] = true;
      s.dist[i] = s.dist[s.cur] + 1;
      s.queue.push(i);
      expandDone(s);
      return { ok: true, say: `${name(i)} is ${s.dist[i]} step${s.dist[i] === 1 ? "" : "s"} out.` };
    },
    best(s) {
      if (s.seeded < s.src.length) return `enq:${s.src.find((v) => !s.seen[v])}`;
      if (s.cur >= 0) return `enq:${unseen(s, s.cur)[0]}`;
      return "deq:0";
    },
    hint: () => "Who has waited longest? And is this neighbour already known?",
    done: (s) => s.done.every(Boolean),
  };

  // ---- 3. Flood fill: count islands ----------------------------------------
  const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function islands(g, dirs) {
    const seen = g.map((row) => row.map(() => false));
    let count = 0;
    g.forEach((row, r) => row.forEach((v, c) => {
      if (!v || seen[r][c]) return;
      count++;
      const stack = [[r, c]];
      seen[r][c] = true;
      while (stack.length) {
        const [y, x] = stack.pop();
        for (const [dy, dx] of dirs) {
          const [ny, nx] = [y + dy, x + dx];
          if (g[ny]?.[nx] && !seen[ny][nx]) { seen[ny][nx] = true; stack.push([ny, nx]); }
        }
      }
    }));
    return count;
  }
  const DIRS8 = [...DIRS4, [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const wetNext = (s) => s.g.some((row, r) => row.some((v, c) => v && !s.wet[r][c] && DIRS4.some(([dy, dx]) => s.wet[r + dy]?.[c + dx])));
  const allWet = (s) => s.g.every((row, r) => row.every((v, c) => !v || s.wet[r][c]));
  const flood = {
    id: "flood",
    intro: {
      problem: "The grid is a map. \u25a0 is land and ~ is water. Land that touches forms one island.",
      job: "Click land to flood it, island by island. When all land is wet, type how many islands you found.",
      why: "Flooding one connected area at a time counts regions on any grid or network.",
    },
    title: "Flood fill",
    goal: "Flood every island, then count them.",
    takeaway: "Scan for dry land, flood its whole island, repeat. Only up, down, left and right connect, and every flood is one island.",
    code: `for r in range(rows):
    for c in range(cols):
        if grid[r][c] == "1":
            count += 1
            sink(r, c)       # flood the island`,
    rounds: 3,
    setup(rng, round) {
      const [rows, cols] = [[4, 4], [5, 5], [5, 6]][round];
      let g;
      for (let tries = 0; tries < 400; tries++) {
        g = Array.from({ length: rows }, () => Array.from({ length: cols }, () => (rng() < 0.5 ? 1 : 0)));
        const land = g.flat().filter(Boolean).length;
        const a = islands(g, DIRS4);
        const wantDiag = round > 0 ? islands(g, DIRS8) < a : true;
        if (land >= 6 && land <= 14 && a >= 2 && a <= 4 && wantDiag) break;
      }
      return { g, wet: g.map((row) => row.map(() => 0)), starts: 0, answer: islands(g, DIRS4), diag: islands(g, DIRS8), counted: false };
    },
    prompt: (s) => (allWet(s) ? "Everything is flooded. How many islands did you start?" : "Click dry land to flood it."),
    view(s) {
      const rows = s.g.map((row, r) => row.map((v, c) => (v ? "■" : "~")));
      return (
        grid(rows, {
          move: (r, c) => `wet:${r}:${c}`,
          cls: (r, c) => (!s.g[r][c] ? "is-dim" : s.wet[r][c] ? "is-on" : "is-mark"),
          title: (r, c) => `${s.g[r][c] ? (s.wet[r][c] ? "wet land" : "dry land") : "water"}, row ${r}, column ${c}`,
        }) + (allWet(s) ? ask("count", "Islands:") : "")
      );
    },
    play(s, move) {
      if (move.startsWith("count=")) {
        const n = Number(move.slice(6));
        if (!allWet(s)) return { ok: false, say: "Flood all the land first." };
        if (n === s.answer) { s.counted = true; return { ok: true, say: `${n} islands: one for every flood you started.` }; }
        if (n === s.diag) return { ok: false, say: "That treats diagonal neighbours as connected. Only up, down, left and right connect." };
        return { ok: false, say: "Count the times you had to start a new flood." };
      }
      const [, rs, cs] = move.split(":");
      const [r, c] = [Number(rs), Number(cs)];
      if (!s.g[r][c]) return { ok: false, say: "Water. A flood only spreads over land." };
      if (s.wet[r][c]) return { ok: false, say: "Already wet." };
      const spread = DIRS4.some(([dy, dx]) => s.wet[r + dy]?.[c + dx]);
      if (!spread && wetNext(s)) return { ok: false, say: "This island still has dry land next to the flood. Finish it before starting a new one." };
      s.wet[r][c] = 1;
      if (!spread) {
        s.starts++;
        return { ok: true, say: "Not touching the flood: a new island starts here." };
      }
      return { ok: true };
    },
    best(s) {
      if (allWet(s)) return `count=${s.answer}`;
      const open = [];
      s.g.forEach((row, r) => row.forEach((v, c) => { if (v && !s.wet[r][c] && DIRS4.some(([dy, dx]) => s.wet[r + dy]?.[c + dx])) open.push([r, c]); }));
      const [r, c] = open[0] || s.g.flatMap((row, y) => row.map((v, x) => [y, x, v && !s.wet[y][x]])).find((t) => t[2]).slice(0, 2);
      return `wet:${r}:${c}`;
    },
    hint: () => "Spread to dry land touching the water. Start somewhere new only when nothing is left.",
    done: (s) => s.counted,
  };

  // ---- 4. Three colours: is it a cycle? ------------------------------------
  const DTPL = {
    diamond: { pos: [[8, 50], [36, 18], [36, 82], [64, 50], [92, 50]], edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [1, 4]] },
    loop: { pos: [[8, 50], [36, 20], [66, 20], [50, 84], [92, 50]], edges: [[0, 1], [1, 2], [2, 3], [3, 1], [0, 4]] },
    loop2: { pos: [[8, 50], [36, 18], [36, 82], [64, 18], [92, 82]], edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [4, 2]] },
    // A finished node is met again (0 to 2) before the one real cycle.
    tail: { pos: [[8, 50], [36, 12], [64, 50], [92, 50], [36, 88], [64, 88]], edges: [[0, 1], [1, 2], [0, 2], [2, 3], [0, 4], [4, 5], [5, 0]] },
    layers: { pos: [[6, 50], [30, 18], [30, 82], [58, 18], [58, 82], [92, 50]], edges: [[0, 1], [0, 2], [1, 3], [2, 4], [1, 4], [3, 5], [4, 5], [2, 3]] },
  };
  const outs = (s, v) => s.edges.filter(([a]) => a === v).map(([, b]) => b);
  // Close finished nodes and open the next unvisited start, like the outer loop.
  function settle(s) {
    for (;;) {
      const top = s.stack[s.stack.length - 1];
      if (top && top[1] < outs(s, top[0]).length) return;
      if (top) {
        s.color[top[0]] = 2;
        s.stack.pop();
        if (s.stack.length) s.stack[s.stack.length - 1][1]++;
        continue;
      }
      const next = s.color.indexOf(0);
      if (next < 0) { s.finished = true; return; }
      s.color[next] = 1;
      s.stack.push([next, 0]);
    }
  }
  const curEdge = (s) => {
    const top = s.stack[s.stack.length - 1];
    return top ? [top[0], outs(s, top[0])[top[1]]] : null;
  };
  const cycle3 = {
    id: "colours",
    intro: {
      problem: "A cycle is a route that loops back to where it began. DFS paints nodes: white is new, gray is on your current path, black is finished.",
      job: "For every edge the DFS follows, choose: go deeper, skip it, or call a cycle.",
      why: "Cycles in dependencies mean tasks can never be ordered. Finding them early saves a broken plan.",
    },
    title: "Three colours",
    goal: "Follow each edge in a DFS and decide what it means.",
    takeaway: "Only an edge back into a GRAY node, one on your current path, is a cycle. A BLACK node was finished, so meeting it again is harmless.",
    code: `color[node] = GRAY
for nxt in graph[node]:
    if color[nxt] == GRAY: return True
    if color[nxt] == WHITE and visit(nxt): return True
color[node] = BLACK`,
    rounds: 3,
    setup(rng, round) {
      const t = DTPL[[["diamond", "layers"], ["loop", "loop2"], ["tail", "tail"]][round][int(rng, 0, 1)]];
      const n = t.pos.length;
      const s = { pos: t.pos, edges: t.edges, labels: labelsFor(rng, n), color: Array(n).fill(0), stack: [[0, 0]], finished: false, found: false };
      s.color[0] = 1;
      settle(s);
      return s;
    },
    prompt(s) {
      const e = curEdge(s);
      return e ? `Following **${s.labels[e[0]]} → ${s.labels[e[1]]}**. What does it tell you?` : "Done.";
    },
    view(s) {
      const e = curEdge(s);
      const nodes = s.pos.map(([x, y], i) => ({ id: i, x, y, label: s.labels[i], cls: s.color[i] === 1 ? "is-mark" : s.color[i] === 2 ? "is-good" : "" }));
      const edges = s.edges.map(([a, b]) => ({ a, b, directed: true, cls: e && e[0] === a && e[1] === b ? "is-on" : "" }));
      return (
        `<div class="g-row">${box("white: new")}${box("gray: on the path", { cls: "is-mark" })}${box("black: finished", { cls: "is-good" })}</div>` +
        graph({ nodes, edges, height: 250 }) +
        (s.found || s.finished ? "" : picks([{ label: "Go deeper", move: "deeper" }, { label: "Skip it", move: "skip" }, { label: "Cycle!", move: "cycle" }]))
      );
    },
    play(s, move) {
      const [u, v] = curEdge(s);
      const c = s.color[v];
      const name = s.labels[v];
      if (move === "cycle") {
        if (c === 1) { s.found = true; return { ok: true, say: `${name} is still on your path, so this edge loops back into it.` }; }
        if (c === 2) return { ok: false, say: `${name} is BLACK: finished, with no cycle below it. Two routes reaching it is not a loop.` };
        return { ok: false, say: `${name} is brand new. Nothing has looped yet.` };
      }
      if (move === "deeper") {
        if (c === 1) return { ok: false, say: `${name} is on your current path. Going in again would loop forever. That is a cycle.` };
        if (c === 2) return { ok: false, say: `${name} is finished already. Exploring it again repeats work.` };
        s.color[v] = 1;
        s.stack.push([v, 0]);
        settle(s);
        return { ok: true };
      }
      if (c === 0) return { ok: false, say: `${name} is new. Skip it and nothing below it is ever explored.` };
      if (c === 1) return { ok: false, say: `${name} is on your path. Skipping it hides a cycle.` };
      s.stack[s.stack.length - 1][1]++;
      settle(s);
      return { ok: true, say: `${name} was finished: nothing new here.` };
    },
    best(s) {
      const [, v] = curEdge(s);
      return s.color[v] === 1 ? "cycle" : s.color[v] === 2 ? "skip" : "deeper";
    },
    hint: () => "Check the colour of the node the edge points to.",
    done: (s) => s.found || s.finished,
  };

  // ---- 5. Kahn's algorithm --------------------------------------------------
  const KTPL = [
    { pos: [[8, 50], [36, 18], [36, 82], [66, 50], [92, 50]], edges: [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]], show: true },
    { pos: [[8, 22], [8, 78], [36, 50], [66, 20], [66, 80], [92, 50]], edges: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 5], [4, 5], [1, 4]], show: false },
    { pos: [[8, 50], [36, 20], [66, 20], [50, 84], [92, 50]], edges: [[0, 1], [1, 2], [2, 3], [3, 1], [0, 4]], show: false },
  ];
  const indeg = (s, v) => s.edges.filter(([a, b]) => b === v && !s.out.includes(a)).length;
  const free = (s) => s.pos.map((_, i) => i).filter((i) => !s.out.includes(i) && indeg(s, i) === 0);
  const kahn = {
    id: "kahn",
    intro: {
      problem: "Each arrow means this task comes before that one. A task can't start while one of its prerequisites is unfinished.",
      job: "Click a task that is ready to start. If none is ready but tasks remain, say so.",
      why: "Course planners and build tools use this to find a valid order, or to report that none exists.",
    },
    title: "Prerequisites",
    goal: "Order the tasks so every prerequisite comes first.",
    takeaway: "A node with nothing left to wait for can go next; finishing it frees its successors. If none is free but tasks remain, there is a cycle.",
    code: `while ready:
    node = ready.popleft()
    order.append(node)
    for nxt in graph[node]:
        indegree[nxt] -= 1
        if indegree[nxt] == 0:
            ready.append(nxt)
return order if len(order) == n else []`,
    rounds: 3,
    setup(rng, round) {
      const t = KTPL[round];
      return { pos: t.pos, edges: t.edges, show: t.show, labels: labelsFor(rng, t.pos.length), out: [], stuck: false };
    },
    prompt: (s) => (s.out.length ? `Order so far: ${s.out.map((v) => s.labels[v]).join(", ")}. Next?` : `An arrow means 'before'. Click a task to schedule it.${s.show ? " The small number is how many tasks it still waits for." : ""}`),
    view(s) {
      const nodes = s.pos.map(([x, y], i) => ({
        id: i, x, y, label: s.labels[i], move: `take:${i}`,
        note: s.show && !s.out.includes(i) ? indeg(s, i) : "", cls: s.out.includes(i) ? "is-good" : "",
      }));
      const edges = s.edges.map(([a, b]) => ({ a, b, directed: true, cls: s.out.includes(a) ? "is-dim" : "" }));
      return graph({ nodes, edges, height: 250 }) + picks([{ label: "None is free: a cycle", move: "stuck" }]);
    },
    play(s, move) {
      if (move === "stuck") {
        if (free(s).length) return { ok: false, say: `${s.labels[free(s)[0]]} is still free. Schedule it first.` };
        s.stuck = true;
        return { ok: true, say: "Every left-over task waits on another one. They form a cycle." };
      }
      const v = Number(move.split(":")[1]);
      if (s.out.includes(v)) return { ok: false, say: `${s.labels[v]} is already scheduled.` };
      const waits = s.edges.filter(([a, b]) => b === v && !s.out.includes(a)).map(([a]) => s.labels[a]);
      if (waits.length) return { ok: false, say: `${s.labels[v]} still waits for ${waits.join(" and ")}.` };
      s.out.push(v);
      return { ok: true, say: "" };
    },
    best: (s) => (free(s).length ? `take:${free(s)[0]}` : "stuck"),
    hint: () => "Which task is not waiting for anything that is still unscheduled?",
    done: (s) => s.stuck || s.out.length === s.pos.length,
  };

  // ---- 6 and 7. Union-find forest ------------------------------------------
  const rootOf = (parent, x) => {
    while (parent[x] !== x) x = parent[x];
    return x;
  };
  function forest(parent, sel, mark = []) {
    const n = parent.length;
    const kids = Array.from({ length: n }, () => []);
    const roots = [];
    parent.forEach((p, i) => (p === i ? roots.push(i) : kids[p].push(i)));
    let slot = 0;
    let deep = 0;
    const at = {};
    const walk = (v, d) => {
      deep = Math.max(deep, d);
      const xs = kids[v].map((c) => walk(c, d + 1));
      const x = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : slot++;
      at[v] = { x, d };
      return x;
    };
    roots.forEach((r) => { walk(r, 0); slot += 0.3; });
    const total = Math.max(1, slot - 0.3);
    const nodes = parent.map((_, i) => ({
      id: i, label: i, move: `node:${i}`, x: ((at[i].x + 0.5) / total) * 100, y: deep ? (at[i].d / deep) * 100 : 50,
      cls: i === sel ? "is-on" : mark.includes(i) ? "is-mark" : "",
    }));
    const edges = parent.flatMap((p, i) => (p === i ? [] : [{ a: i, b: p, directed: true }]));
    return graph({ nodes, edges, height: 80 + (deep + 1) * 50 });
  }
  const parentRow = (parent) => cells(parent, { label: "parent", index: true });

  // Groups as chains: [3, 2, 1] gives 3 -> 2 -> root, 2 -> root, a loner.
  function linkSetup(rng, round) {
    const sizes = [[3, 2, 1], [3, 2, 1, 1], [3, 3, 1, 1]][round];
    const n = sizes.reduce((a, b) => a + b, 0);
    const ids = shuffle(rng, Array.from({ length: n }, (_, i) => i));
    const parent = Array.from({ length: n }, (_, i) => i);
    const size = Array(n).fill(1);
    const groups = [];
    let at = 0;
    for (const k of sizes) {
      const g = ids.slice(at, at + k);
      at += k;
      for (let j = 0; j + 1 < g.length; j++) parent[g[j]] = g[j + 1]; // g[0] is deepest, g[k-1] the root
      size[g[k - 1]] = k;
      groups.push(g);
    }
    const [a, b, c, d] = groups;
    const leaf = (g) => g[0];
    const mid = (g) => g[Math.min(1, g.length - 1)];
    const edges = [[leaf(a), leaf(b)], [mid(a), leaf(b)]]; // join the groups, then the same group again
    if (c) edges.push([leaf(c), leaf(a)]);
    if (d) edges.push([leaf(d), c ? leaf(c) : mid(b)]);
    return { parent, size, edges, i: 0, sel: -1 };
  }
  const link = {
    id: "link",
    intro: {
      problem: "Friends form groups. Each group is a tree of arrows pointing up to one top node, and the top node names the group.",
      job: "For each friendship, merge the two groups: tap one node, then the node to hang it under. Skip friends who are already together.",
      why: "Merging groups fast answers how many groups exist after every new friendship.",
    },
    title: "Link the roots",
    goal: "Merge groups edge by edge. Skip edges inside a group.",
    takeaway: "Compare roots, never parents. Hang one root under the other, and skip an edge whose ends already share a root.",
    code: `ra, rb = find(a), find(b)
if ra != rb:
    parent[rb] = ra      # link roots
    groups -= 1`,
    rounds: 3,
    setup: linkSetup,
    prompt: (s) => {
      if (s.i >= s.edges.length) return "Every edge is handled.";
      const [a, b] = s.edges[s.i];
      return `Friends **${a} – ${b}**. Merge their groups: tap one node, then the node to hang it under. Or skip.`;
    },
    view(s) {
      const [a, b] = s.edges[s.i] || [];
      return (
        forest(s.parent, s.sel, [a, b]) +
        parentRow(s.parent) +
        picks([{ label: "Same group: skip", move: "same" }])
      );
    },
    play(s, move) {
      const [a, b] = s.edges[s.i];
      const [ra, rb] = [rootOf(s.parent, a), rootOf(s.parent, b)];
      if (move === "same") {
        if (ra !== rb) return { ok: false, say: `${a} and ${b} are in different groups. Skipping leaves them apart.` };
        s.i++;
        s.sel = -1;
        return { ok: true, say: "Same root already. Linking would only close a loop." };
      }
      const x = Number(move.split(":")[1]);
      if (s.sel < 0) {
        s.sel = x;
        return { ok: true };
      }
      const y = x;
      const from = s.sel;
      s.sel = -1;
      if (from === y) return { ok: true };
      if (ra === rb) return { ok: false, say: `${a} and ${b} already share root ${ra}. Linking again makes a cycle. Skip it.` };
      if (new Set([from, y]).size === 2 && [from, y].includes(ra) && [from, y].includes(rb)) {
        const [lo, hi] = s.size[from] <= s.size[y] ? [from, y] : [y, from];
        s.parent[from] = y;
        s.size[y] += s.size[from];
        s.i++;
        return { ok: true, say: from === lo ? `Joined. The smaller tree went under ${hi}.` : `Joined, but the bigger tree went under the smaller one. That makes the next finds longer.` };
      }
      const stray = [from, y].find((v) => v !== ra && v !== rb);
      return { ok: false, say: `${stray} is not a root. Linking it leaves the rest of its tree behind. Link the roots, ${ra} and ${rb}.` };
    },
    best(s) {
      const [a, b] = s.edges[s.i];
      const [ra, rb] = [rootOf(s.parent, a), rootOf(s.parent, b)];
      if (ra === rb) return "same";
      const [lo, hi] = s.size[ra] <= s.size[rb] ? [ra, rb] : [rb, ra];
      if (s.sel >= 0 && s.sel !== lo) return `node:${s.sel}`; // let go of a wrong pick
      return s.sel < 0 ? `node:${lo}` : `node:${hi}`;
    },
    hint: () => "Follow the arrows up. Each group is named by the node at the top.",
    done: (s) => s.i >= s.edges.length,
  };

  const stepsUp = (s) => {
    let n = 0;
    for (let x = s.q; s.parent[x] !== x; x = s.parent[x]) n++;
    return n;
  };
  const flatten = {
    id: "flatten",
    intro: {
      problem: "find(q) climbs the arrows from q up to the top of its group. On its way it tidies the tree.",
      job: "Click every node whose parent changes after find(q) runs.",
      why: "Short paths make every later find almost instant.",
    },
    title: "Flatten the path",
    goal: "find(q) just ran with path compression. Show the result.",
    takeaway: "On the way back up, every node that find walked through is re-pointed straight at the root. Later finds are one step.",
    code: `def find(x):
    if parent[x] != x:
        parent[x] = find(parent[x])
    return parent[x]`,
    rounds: 3,
    setup(rng, round) {
      const len = [3, 4, 5][round];
      const n = len + 3;
      const ids = shuffle(rng, Array.from({ length: n }, (_, i) => i));
      const chain = ids.slice(0, len + 1); // chain[0] is the root, the last is q
      const parent = Array(n).fill(0);
      chain.forEach((v, j) => (parent[v] = j ? chain[j - 1] : v));
      const [x, y] = [ids[len + 1], ids[len + 2]];
      parent[x] = chain[Math.max(1, len - 2)];
      parent[y] = chain[0];
      return { parent, q: chain[len], root: chain[0], path: chain.slice(1) };
    },
    prompt: (s) => `\`find(${s.q})\` just ran with path compression. Click the nodes whose parent changed.`,
    view: (s) => forest(s.parent, -1, [s.q]) + parentRow(s.parent) + chips({ "Steps from q to the top": stepsUp(s) }),
    play(s, move) {
      const x = Number(move.split(":")[1]);
      if (x === s.root) return { ok: false, say: "The root is its own parent. It has nothing to change." };
      if (!s.path.includes(x)) return { ok: false, say: `find(${s.q}) never walks through ${x}, so it is left alone.` };
      if (s.parent[x] === s.root) return { ok: false, say: `${x} already points at the root.` };
      s.parent[x] = s.root;
      return { ok: true, say: `${x} now points straight at ${s.root}.` };
    },
    best: (s) => `node:${s.path.find((v) => s.parent[v] !== s.root)}`,
    hint: () => "Which nodes did the walk up from q pass through?",
    done: (s) => s.path.every((v) => s.parent[v] === s.root),
  };

  LessonGames.add(13, {
    levels: [wire, bfs, flood, cycle3, kahn, link, flatten],
    forge: [
      {
        completion: 0,
        brief: "Count friend groups with a stack. Friendship goes both ways.",
        decoys: ["graph[a].append(b)", "not seen[start]", "seen[person] = True", "stack.pop()"],
        takeaway: "Mark a node the moment you push it, and start a new flood only from unseen nodes.",
      },
      {
        completion: 1,
        brief: "Detect a directed cycle. The first and last blanks mark a node being visited and finished.",
        decoys: ["visit(node)", "color[node][nxt]"],
        takeaway: "GRAY means on the current path. Only an edge into GRAY closes a cycle.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "A knight is on (0, 0) of an endless board. Fewest moves to (x, y)?",
        picks: ["Backtracking over every possible move sequence", "BFS over squares, one knight move per edge", "A heap of squares ordered by distance from (0, 0)", "Two pointers moving in toward the target square"], answer: 1,
        why: "Every move costs the same, so the first BFS ring that reaches (x, y) is the answer.",
        miss: { 0: "That is exponential and revisits squares.", 2: "A heap is for unequal costs. A queue is enough here." },
      },
      {
        check: 1,
        q: "Friendships arrive one at a time. After each, how many groups are there?",
        picks: ["A fresh DFS from scratch after every announcement", "Union-find, counting a merge only if roots differ", "A topological sort of the friendships each time"], answer: 1,
        why: "Each union is near constant time. DFS every time costs O(V + E) per announcement.",
        miss: { 0: "That repeats the whole scan each time.", 2: "Friendships are undirected: there is no order." },
      },
      {
        check: 2,
        q: "`parent = [0, 0, 1, 2]` is the chain 3 → 2 → 1 → 0. What is `parent` after `find(3)` with compression?",
        picks: ["[0, 0, 1, 2]", "[0, 0, 1, 0]", "[0, 0, 0, 0]"], answer: 2,
        why: "Every call on the way back sets its own parent to the root.",
        miss: { 0: "Compression writes as it goes.", 1: "Nodes 1 and 2 were on the path too." },
      },
      {
        check: 3,
        q: "Kahn on A→C, B→C, C→D with `ready = [A, B]`. What order comes out?",
        picks: ["A, B, C, D", "A, C, B, D", "A, B, D, C", "Nothing: it is a cycle"], answer: 0,
        why: "C has in-degree 2: it frees only after A and B. D follows C.",
        miss: { 1: "C still waits for B.", 3: "There is no cycle: every node gets output." },
      },
      {
        check: 4,
        q: "BFS marks a node visited when it is popped, not when pushed. On a grid, what happens?",
        picks: ["Distances come out wrong on every grid", "Distances stay right, but cells get queued repeatedly", "BFS quietly turns into DFS on a grid", "Nothing changes: same result, same speed"], answer: 1,
        why: "The first pop is still the shortest. But until then, every neighbour pushes another copy.",
        miss: { 0: "The first pop of a cell is still at its shortest distance.", 3: "The queue and the work blow up on open grids." },
      },
      {
        check: 5,
        q: "Tree recursion needs no visited set. Why must graph DFS have one?",
        picks: ["Graphs can loop back to a node", "Graphs have more nodes", "Trees are always smaller", "Recursion is slower on graphs"], answer: 0,
        why: "A tree has one path to each node. A graph can have cycles and several routes in.",
        miss: { 1: "Size is not the reason.", 3: "Speed is not the reason." },
      },
      {
        check: 6,
        q: "In three-colour DFS you follow an edge to a BLACK node. What does it mean?",
        picks: ["A cycle, because we have been at that node before", "No cycle here: that node was fully explored", "The graph is disconnected, so start a new search"], answer: 1,
        why: "Only GRAY nodes are on the current path. BLACK ones merely share a descendant.",
        miss: { 0: "That is the single visited-set bug: the bottom of a diamond is not a cycle." },
      },
    ],
  });
})();
