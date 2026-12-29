// Chapter 14, Shortest Paths and Spanning Trees: Dijkstra, Bellman-Ford,
// Prim and Kruskal, Hierholzer.
(() => {
  "use strict";
  const { int, shuffle, distinct, cells, picks, chips, ask } = LessonGames.kit;

  // Phones show about three quarters of a board's width, so keep nodes inside it.
  const graph = (o) => LessonGames.kit.graph({ ...o, nodes: o.nodes.map((n) => ({ ...n, x: 4 + n.x * 0.72 })) });

  const LETTERS = "ABCDEFGH";
  const labelsFor = (rng, n) => shuffle(rng, LETTERS.split("")).slice(0, n);
  const INF = Infinity;
  const num = (v) => (v === null || v === undefined ? "∞" : v);

  // ---- Shortest-path helpers (used by setup and as the oracle) -------------
  // Dijkstra as the chapter writes it: a node is final when popped.
  function dijkstra(n, edges, src) {
    const dist = Array(n).fill(INF);
    const done = Array(n).fill(false);
    dist[src] = 0;
    const heap = [[0, src]];
    while (heap.length) {
      heap.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      const [d, u] = heap.shift();
      if (done[u]) continue;
      done[u] = true;
      for (const [a, b, w] of edges) if (a === u && !done[b] && d + w < dist[b]) { dist[b] = d + w; heap.push([dist[b], b]); }
    }
    return dist;
  }
  // Rounds of edge relaxation. snapshot: read last round's values.
  function rounds(n, edges, src, count, snapshot = true) {
    let dist = Array(n).fill(INF);
    dist[src] = 0;
    for (let r = 0; r < count; r++) {
      const read = snapshot ? [...dist] : dist;
      const next = snapshot ? [...dist] : dist;
      for (const [a, b, w] of edges) if (read[a] + w < next[b]) next[b] = read[a] + w;
      dist = next;
    }
    return dist;
  }

  // ---- 1. Dijkstra: settle the nearest unsettled node ----------------------
  const DJ = {
    five: { pos: [[6, 50], [34, 16], [34, 84], [66, 84], [94, 50]], names: "SABCT", edges: [[0, 1, [1, 5]], [0, 2, [1, 6]], [1, 2, [1, 3]], [2, 3, [1, 4]], [3, 4, [1, 4]], [1, 4, [7, 12]]] },
    six: { pos: [[6, 50], [32, 16], [32, 84], [62, 16], [62, 84], [94, 50]], names: "SABCDT", edges: [[0, 1, [1, 5]], [0, 2, [1, 6]], [1, 2, [1, 3]], [1, 3, [2, 7]], [2, 4, [2, 8]], [3, 5, [1, 8]], [4, 5, [1, 8]], [3, 4, [1, 4]], [1, 5, [8, 13]]] },
  };
  // How often Dijkstra changes the target's offer: more than once means an early offer is a trap.
  function offers(n, edges) {
    const dist = Array(n).fill(INF);
    const done = Array(n).fill(false);
    dist[0] = 0;
    let count = 0;
    for (let it = 0; it < n; it++) {
      let u = -1;
      for (let v = 0; v < n; v++) if (!done[v] && dist[v] < INF && (u < 0 || dist[v] < dist[u])) u = v;
      if (u < 0) break;
      done[u] = true;
      for (const [a, b, w] of edges) if (a === u && !done[b] && dist[u] + w < dist[b]) { dist[b] = dist[u] + w; if (b === n - 1) count++; }
    }
    return count;
  }
  const live = (s) => s.dist.map((d, i) => (!s.final[i] && d !== null ? i : -1)).filter((i) => i >= 0);
  const nearest = (s) => Math.min(...live(s).map((i) => s.dist[i]));
  const dijkstraLevel = {
    id: "settle",
    intro: {
      problem: "Roads have costs. Each city shows the cheapest total found so far from S. A ? means it could still drop, and \u221e means no route yet.",
      job: "Click a city whose total is certain, again and again, until T is certain.",
      why: "This is how maps find the cheapest route without trying every path.",
    },
    title: "Settle the nearest",
    goal: "Find the cheapest route from S to T.",
    takeaway: "Settle the unsettled node with the smallest total distance, then offer its neighbours new distances. A pushed value is only an offer.",
    code: `heap = [(0, start)]
while heap:
    d, node = heappop(heap)
    if node in final: continue
    final[node] = d
    for nxt, w in graph[node]:
        if nxt not in final:
            heappush(heap, (d + w, nxt))`,
    rounds: 3,
    setup(rng, round) {
      const t = round ? DJ.six : DJ.five;
      let edges;
      for (let tries = 0; tries < 400; tries++) {
        edges = t.edges.map(([a, b, [lo, hi]]) => [a, b, int(rng, lo, hi)]);
        if (offers(t.pos.length, edges) >= 2) break;
      }
      const n = t.pos.length;
      const dist = Array(n).fill(null);
      dist[0] = 0;
      return { pos: t.pos, names: t.names.split(""), edges, dist, final: Array(n).fill(false), target: n - 1 };
    },
    prompt: (s) => `Click the node whose distance is certain. Stop when **${s.names[s.target]}** is settled.`,
    view(s) {
      const nodes = s.pos.map(([x, y], i) => ({
        id: i, x, y, label: s.names[i], move: `settle:${i}`, note: s.final[i] ? s.dist[i] : s.dist[i] === null ? "∞" : `${s.dist[i]}?`,
        cls: s.final[i] ? "is-good" : "",
      }));
      return graph({ nodes, edges: s.edges.map(([a, b, w]) => ({ a, b, label: w, directed: true })), height: 270 });
    },
    play(s, move) {
      const v = Number(move.split(":")[1]);
      const name = s.names[v];
      if (s.final[v]) return { ok: false, say: `${name} is settled already.` };
      if (s.dist[v] === null) return { ok: false, say: `Nothing has reached ${name} yet. It has no distance to settle.` };
      const low = nearest(s);
      if (s.dist[v] > low) {
        const y = live(s).find((i) => s.dist[i] === low);
        return { ok: false, say: `${name} says ${s.dist[v]}, but ${s.names[y]} sits at ${low}. A route through ${s.names[y]} could still beat ${s.dist[v]}.` };
      }
      s.final[v] = true;
      const gains = [];
      for (const [a, b, w] of s.edges) {
        if (a === v && !s.final[b] && (s.dist[b] === null || s.dist[v] + w < s.dist[b])) {
          s.dist[b] = s.dist[v] + w;
          gains.push(`${s.names[b]} ${s.dist[b]}`);
        }
      }
      return { ok: true, say: gains.length ? `${name} is final at ${s.dist[v]}. New offers: ${gains.join(", ")}.` : `${name} is final at ${s.dist[v]}.` };
    },
    best(s) {
      const low = nearest(s);
      return `settle:${live(s).find((i) => s.dist[i] === low)}`;
    },
    hint: () => "Which unsettled node has the smallest total so far?",
    done: (s) => s.final[s.target],
  };

  // ---- 2. Break Dijkstra with one negative edge ----------------------------
  const LT = [
    { pos: [[6, 50], [36, 16], [36, 84], [68, 50], [94, 50]], names: "SABCT", edges: [[0, 1], [0, 2], [2, 1], [1, 3], [2, 3], [3, 4]] },
    { pos: [[6, 50], [30, 16], [30, 84], [58, 16], [58, 84], [94, 50]], names: "SABCDT", edges: [[0, 1], [0, 2], [1, 3], [2, 4], [1, 4], [3, 5], [4, 5], [3, 4]] },
    { pos: [[6, 50], [28, 16], [28, 84], [56, 50], [80, 16], [94, 80]], names: "SABCDT", edges: [[0, 1], [0, 2], [1, 2], [2, 3], [1, 3], [3, 4], [2, 5], [4, 5], [3, 5]] },
  ];
  const breaks = (n, edges, i) => {
    const flipped = edges.map(([a, b, w], k) => [a, b, k === i ? -w : w]);
    const dj = dijkstra(n, flipped, 0);
    const truth = rounds(n, flipped, 0, n - 1);
    const at = dj.findIndex((d, k) => d !== truth[k]);
    return at < 0 ? null : { at, dj: dj[at], truth: truth[at] };
  };
  const liar = {
    id: "liar",
    intro: {
      problem: "Dijkstra's method settles the nearest city and never looks back. It is built for roads whose costs are all positive.",
      job: "Click one road to make its cost negative, so that Dijkstra's answer for some city is wrong.",
      why: "Knowing when a method breaks tells you when to reach for another.",
    },
    title: "Break Dijkstra",
    goal: "Make one edge negative so Dijkstra gets a distance wrong.",
    takeaway: "Dijkstra settles a node believing no later route can be cheaper. A negative edge can break that promise. Use Bellman-Ford.",
    rounds: 3,
    setup(rng, round) {
      const t = LT[round];
      const n = t.pos.length;
      let edges;
      for (let tries = 0; tries < 400; tries++) {
        edges = t.edges.map(([a, b]) => [a, b, int(rng, 1, 6)]);
        const hits = edges.filter((_, i) => breaks(n, edges, i)).length;
        if (hits >= 1 && hits <= edges.length - 2) break;
      }
      return { pos: t.pos, names: t.names.split(""), edges, won: null };
    },
    prompt: () => "Click one edge to turn its cost negative. Dijkstra must now give a wrong distance.",
    view(s) {
      const nodes = s.pos.map(([x, y], i) => ({ id: i, x, y, label: s.names[i] }));
      const edges = s.edges.map(([a, b, w], i) => ({ a, b, label: w, directed: true, move: `neg:${i}`, cls: s.won && w < 0 ? "is-bad" : "" }));
      return graph({ nodes, edges, height: 270 }) + (s.won ? chips({ Dijkstra: `${s.names[s.won.at]} ${s.won.dj}`, Truth: `${s.names[s.won.at]} ${s.won.truth}` }) : "");
    },
    play(s, move) {
      const i = Number(move.split(":")[1]);
      const hit = breaks(s.pos.length, s.edges, i);
      const [a, b, w] = s.edges[i];
      if (!hit) return { ok: false, say: "Dijkstra still gets every distance right with that edge negative. Does it ever settle a node before the negative edge arrives?" };
      s.edges[i] = [a, b, -w];
      s.won = hit;
      return { ok: true, say: `Dijkstra says ${s.names[hit.at]} costs ${hit.dj}. The cheapest route really costs ${hit.truth}.` };
    },
    best(s) {
      const i = s.edges.findIndex((_, k) => breaks(s.pos.length, s.edges, k));
      return `neg:${i}`;
    },
    hint: () => "Think of a node Dijkstra settles early, with a cheaper route arriving through a negative edge later.",
    done: (s) => !!s.won,
  };

  // ---- 3. At most k stops: read from last round's copy ---------------------
  const HT = {
    pos: [[6, 50], [28, 16], [50, 84], [72, 16], [94, 50]],
    names: "SABCT",
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 2], [1, 3], [2, 4], [0, 4]],
  };
  const flights = (n, edges, target, price) => {
    for (let r = 1; r < n; r++) if (rounds(n, edges, 0, r)[target] === price) return r;
    return n - 1;
  };
  const hops = {
    id: "hops",
    intro: {
      problem: "Flights have prices. A stop is a city you land in between S and T. You may use at most the number of stops asked.",
      job: "Type the cheapest price from S to T within the stop limit.",
      why: "The cheapest route is not always allowed. A limit on stops can change the best answer.",
    },
    title: "Stop limit",
    goal: "Name the cheapest trip with a limit on stops.",
    takeaway: "A limit of k stops means k + 1 flights. Each round may add exactly one flight, so it reads last round's prices from a copy.",
    code: `prev = prices[:]              # last round's copy
for u, v, w in flights:
    if prev[u] + w < prices[v]:
        prices[v] = prev[u] + w`,
    rounds: 3,
    setup(rng, round) {
      const k = [0, 1, 2][round];
      const n = HT.pos.length;
      let edges;
      let ans;
      for (let tries = 0; tries < 600; tries++) {
        edges = HT.edges.map(([a, b], i) => [a, b, i < 4 ? int(rng, 1, 3) : int(rng, 3, 9)]); // the long chain is the cheap one
        ans = {
          good: rounds(n, edges, 0, k + 1)[n - 1],
          free: rounds(n, edges, 0, n - 1)[n - 1],
          loose: rounds(n, edges, 0, k + 1, false)[n - 1],
          off: k ? rounds(n, edges, 0, k)[n - 1] : INF,
        };
        if (ans.good < INF && ans.good > ans.free && (!k || ans.loose !== ans.good) && ans.off !== ans.good) break;
      }
      const fix = (v) => (v === INF ? null : v);
      return { pos: HT.pos, names: HT.names.split(""), edges, k, good: ans.good, free: fix(ans.free), loose: fix(ans.loose), off: fix(ans.off), freeFlights: flights(n, edges, n - 1, ans.free), solved: false };
    },
    prompt: (s) => `Cheapest price from **S** to **T** with at most **${s.k}** ${s.k === 1 ? "stop" : "stops"}?`,
    view: (s) =>
      graph({ nodes: s.pos.map(([x, y], i) => ({ id: i, x, y, label: s.names[i] })), edges: s.edges.map(([a, b, w]) => ({ a, b, label: w, directed: true })), height: 250 }) + ask("price", "Price:"),
    play(s, move) {
      const v = Number(move.split("=")[1]);
      if (!Number.isFinite(v) || move.split("=")[1].trim() === "") return { ok: false, say: "Enter a whole number." };
      if (v === s.good) {
        s.solved = true;
        return { ok: true, say: `${v}. Every route within ${s.k + 1} ${s.k ? "flights" : "flight"} was compared.` };
      }
      if (v === s.free) return { ok: false, say: `${v} is a real route, but it takes ${s.freeFlights} flights. ${s.k} ${s.k === 1 ? "stop allows" : "stops allow"} only ${s.k + 1}.` };
      if (v === s.loose) return { ok: false, say: "That chains extra flights in one round, because it reads prices already updated this round. Read from last round's copy." };
      if (v === s.off) return { ok: false, say: `${s.k} stops means ${s.k + 1} flights, not ${s.k}.` };
      return { ok: false, say: `No route with at most ${s.k + 1} ${s.k ? "flights" : "flight"} costs ${v}. List them and add up.` };
    },
    best: (s) => `price=${s.good}`,
    hint: () => "A stop is a city in between. Count flights, then list every route that short.",
    done: (s) => s.solved,
  };

  // ---- 4. Bellman-Ford rounds: when to stop, when to cry cycle -------------
  function bfSetup(rng, round) {
    const w = (lo, hi) => int(rng, lo, hi);
    const t = [
      { pos: [[6, 50], [36, 16], [36, 84], [80, 50]], names: "SABC", edges: [[0, 1, w(3, 6)], [0, 2, w(3, 6)], [2, 1, -w(1, 2)], [1, 3, w(1, 4)], [2, 3, w(5, 9)]] },
      { pos: [[4, 50], [28, 20], [50, 70], [72, 20], [96, 50]], names: "SABCD", edges: [[3, 4, w(1, 3)], [2, 3, -w(1, 2)], [1, 2, w(2, 4)], [0, 1, w(2, 5)]] },
      { pos: [[6, 50], [34, 18], [66, 18], [50, 84], [94, 50]], names: "SABCD", edges: [[0, 1, w(1, 3)], [1, 2, w(2, 4)], [2, 3, w(1, 3)], [3, 1, 0], [0, 4, w(2, 5)]] },
    ][round];
    if (round === 2) t.edges[3][2] = -(t.edges[1][2] + t.edges[2][2] + w(1, 2)); // the loop sums below zero
    const n = t.pos.length;
    return { pos: t.pos, names: t.names.split(""), edges: t.edges, n, dist: [0, ...Array(n - 1).fill(null)], rounds: 0, changed: [], over: false };
  }
  const bellman = {
    id: "rounds",
    intro: {
      problem: "Bellman-Ford finds cheapest routes even with negative costs. Each round tries every road once and may lower some totals.",
      job: "Run rounds. When you can prove it, call the totals final, or call a negative cycle.",
      why: "Knowing when to stop, or that no answer exists, keeps a program from running forever.",
    },
    title: "Rounds",
    goal: "Run edge rounds until you can prove the answer.",
    takeaway: "Each round locks in routes one edge longer. A round that changes nothing means done. Still improving in round n means a negative cycle.",
    code: `for _ in range(n - 1):
    for a, b, w in edges:
        if dist[a] + w < dist[b]:
            dist[b] = dist[a] + w
for a, b, w in edges:
    if dist[a] + w < dist[b]:
        return None     # negative cycle`,
    rounds: 3,
    setup: bfSetup,
    prompt: (s) => (s.rounds ? `After round ${s.rounds}. Run another, or give a verdict.` : "No rounds yet. Each round relaxes every edge once."),
    view(s) {
      const nodes = s.pos.map(([x, y], i) => ({ id: i, x, y, label: s.names[i], note: num(s.dist[i]), cls: s.changed.includes(i) ? "is-new is-mark" : "" }));
      return (
        graph({ nodes, edges: s.edges.map(([a, b, w]) => ({ a, b, label: w, directed: true })), height: 250 }) +
        chips({ Round: `${s.rounds} of ${s.n}`, "Last round": s.rounds ? (s.changed.length ? `improved ${s.changed.map((i) => s.names[i]).join(" ")}` : "no change") : "–" }) +
        picks([{ label: "Run a round", move: "round" }, { label: "Distances are final", move: "final" }, { label: "Negative cycle!", move: "cycle" }])
      );
    },
    play(s, move) {
      if (move === "round") {
        if (s.rounds >= s.n) return { ok: false, say: `${s.n} rounds are enough to decide. Look at the last one.` };
        const read = [...s.dist];
        const next = [...s.dist];
        s.changed = [];
        for (const [a, b, w] of s.edges) {
          if (read[a] !== null && (next[b] === null || read[a] + w < next[b])) {
            next[b] = read[a] + w;
            if (!s.changed.includes(b)) s.changed.push(b);
          }
        }
        s.dist = next;
        s.rounds++;
        return { ok: true };
      }
      if (move === "final") {
        if (!s.rounds) return { ok: false, say: "Nothing has run yet." };
        if (s.changed.length) return { ok: false, say: `The last round still improved ${s.changed.map((i) => s.names[i]).join(" and ")}. A longer route may improve more.` };
        s.over = true;
        return { ok: true, say: "A full round changed nothing, so nothing ever will." };
      }
      if (s.rounds < s.n) return { ok: false, say: `A shortest route needs at most ${s.n - 1} edges, so improving after round ${s.rounds} can still be normal. Round ${s.n} is the proof.` };
      if (!s.changed.length) return { ok: false, say: "The last round changed nothing. That is the opposite of a cycle." };
      s.over = true;
      return { ok: true, say: `Still improving in round ${s.n}: some loop gets cheaper every lap.` };
    },
    best(s) {
      if (s.rounds && !s.changed.length) return "final";
      return s.rounds >= s.n ? "cycle" : "round";
    },
    hint: () => "No change means final. Improving past n - 1 rounds is not normal.",
    done: (s) => s.over,
  };

  // ---- 5 and 6. Spanning trees: Kruskal and Prim ---------------------------
  function mstSetup(rng, round) {
    const ring = [5, 6, 6][round];
    const spokes = [[0, 2], [0, 2, 4], [0, 1, 2, 3, 4, 5]][round];
    const n = ring + 1;
    const pos = Array.from({ length: ring }, (_, i) => [50 + 42 * Math.cos((i / ring) * 2 * Math.PI - Math.PI / 2), 50 + 40 * Math.sin((i / ring) * 2 * Math.PI - Math.PI / 2)].map(Math.round));
    pos.push([50, 50]);
    const pairs = [...Array.from({ length: ring }, (_, i) => [i, (i + 1) % ring]), ...spokes.map((i) => [i, ring])];
    const cost = distinct(rng, pairs.length, 1, 24);
    return { n, pos, names: labelsFor(rng, n), edges: pairs.map(([a, b], i) => [a, b, cost[i]]) };
  }
  const via = (s, take, a, b) => {
    // The chosen edges that already link a and b, as a path of names.
    const prev = { [a]: -1 };
    const queue = [a];
    while (queue.length) {
      const u = queue.shift();
      for (const i of take) {
        const [x, y] = s.edges[i];
        const v = x === u ? y : y === u ? x : -1;
        if (v >= 0 && !(v in prev)) { prev[v] = u; queue.push(v); }
      }
    }
    if (!(b in prev)) return null;
    const path = [];
    for (let v = b; v !== -1; v = prev[v]) path.unshift(s.names[v]);
    return path.join(" – ");
  };
  const mstGraph = (s, nodeCls, edgeCls, move) =>
    graph({
      nodes: s.pos.map(([x, y], i) => ({ id: i, x, y, label: s.names[i], cls: nodeCls(i) })),
      edges: s.edges.map(([a, b, w], i) => ({ a, b, label: w, cls: edgeCls(i), move: move ? move(i) : "" })),
      height: 290,
    });

  const kruskal = {
    id: "kruskal",
    intro: {
      problem: "Connect every node with roads as cheaply as possible, with no spare roads. The edges come in order, cheapest first.",
      job: "For each edge in turn, take it or skip it, until every node is connected.",
      why: "This is the cheapest way to wire networks: cables, pipes and roads.",
    },
    title: "Kruskal",
    goal: "Connect every node as cheaply as possible, cheapest edges first.",
    takeaway: "Take an edge only if it joins two separate groups. An edge inside a group closes a loop and costs money for nothing.",
    code: `for cost, a, b in sorted(edges):
    ra, rb = find(a), find(b)
    if ra != rb:
        parent[ra] = rb
        total += cost`,
    rounds: 3,
    setup(rng, round) {
      const s = mstSetup(rng, round);
      s.order = s.edges.map((_, i) => i).sort((x, y) => s.edges[x][2] - s.edges[y][2]);
      s.at = 0;
      s.take = [];
      s.skip = [];
      return s;
    },
    prompt(s) {
      const e = s.edges[s.order[s.at]];
      return `Next cheapest: **${s.names[e[0]]} – ${s.names[e[1]]}**, cost ${e[2]}. Take it or skip it?`;
    },
    view(s) {
      const cur = s.order[s.at];
      const total = s.take.reduce((n, i) => n + s.edges[i][2], 0);
      return (
        mstGraph(s, () => "", (i) => (s.take.includes(i) ? "is-good" : s.skip.includes(i) ? "is-dim" : i === cur ? "is-on" : "")) +
        chips({ Cost: total, Edges: `${s.take.length} of ${s.n - 1}` }) +
        (s.take.length < s.n - 1 ? picks([{ label: "Take it", move: "take" }, { label: "Skip it", move: "skip" }]) : "")
      );
    },
    play(s, move) {
      const i = s.order[s.at];
      const [a, b, w] = s.edges[i];
      const link = via(s, s.take, a, b);
      if (move === "take") {
        if (link) return { ok: false, say: `${s.names[a]} and ${s.names[b]} are already linked: ${link}. Taking it closes a loop and wastes ${w}.` };
        s.take.push(i);
      } else {
        if (!link) return { ok: false, say: `${s.names[a]} and ${s.names[b]} are not linked yet. This is the cheapest edge joining their groups. Skip it and you pay more later.` };
        s.skip.push(i);
      }
      s.at++;
      return { ok: true, say: move === "take" ? "Two groups became one." : "Skipped: already connected." };
    },
    best(s) {
      const [a, b] = s.edges[s.order[s.at]];
      return via(s, s.take, a, b) ? "skip" : "take";
    },
    hint: () => "Are the two ends already connected by edges you took?",
    done: (s) => s.take.length === s.n - 1,
  };

  const crossing = (s) => s.edges.map((e, i) => i).filter((i) => s.tree.includes(s.edges[i][0]) !== s.tree.includes(s.edges[i][1]));
  const prim = {
    id: "prim",
    intro: {
      problem: "Same goal: connect every node as cheaply as possible. This time you grow one connected tree outward from the middle node.",
      job: "Click one edge at a time to add to the tree, until it touches every node.",
      why: "Growing from one spot suits networks where sorting every road first is awkward.",
    },
    title: "Prim",
    goal: "Grow one tree from a node until it touches everything.",
    takeaway: "Always take the cheapest edge leaving the tree. Its key is one edge's cost, not the distance from the start.",
    code: `heap = [(0, 0)]
while heap:
    cost, node = heappop(heap)
    if node in in_tree: continue
    in_tree.add(node)
    total += cost
    for nxt, c in graph[node]:
        if nxt not in in_tree:
            heappush(heap, (c, nxt))`,
    rounds: 3,
    setup(rng, round) {
      const s = mstSetup(rng, round);
      s.tree = [s.n - 1];
      s.take = [];
      return s;
    },
    prompt: () => "Grow the tree one edge at a time. Click the edge to add.",
    view(s) {
      const total = s.take.reduce((n, i) => n + s.edges[i][2], 0);
      return mstGraph(s, (i) => (s.tree.includes(i) ? "is-good" : ""), (i) => (s.take.includes(i) ? "is-good" : ""), (i) => `edge:${i}`) + chips({ Cost: total, Nodes: `${s.tree.length} of ${s.n}` });
    },
    play(s, move) {
      const i = Number(move.split(":")[1]);
      const [a, b, w] = s.edges[i];
      const [ia, ib] = [s.tree.includes(a), s.tree.includes(b)];
      if (s.take.includes(i)) return { ok: false, say: "That edge is already in the tree." };
      if (ia && ib) return { ok: false, say: `${s.names[a]} and ${s.names[b]} are both in the tree already. This edge would close a loop.` };
      if (!ia && !ib) return { ok: false, say: `Neither end is in the tree yet. Grow from what you have.` };
      const best = crossing(s).reduce((m, k) => (s.edges[k][2] < s.edges[m][2] ? k : m));
      if (w > s.edges[best][2]) return { ok: false, say: `${s.names[a]} – ${s.names[b]} costs ${w}, but an edge leaving the tree costs only ${s.edges[best][2]}. Compare single edges, not distances from the start.` };
      s.take.push(i);
      s.tree.push(ia ? b : a);
      return { ok: true, say: `${s.names[ia ? b : a]} joins at cost ${w}.` };
    },
    best: (s) => `edge:${crossing(s).reduce((m, k) => (s.edges[k][2] < s.edges[m][2] ? k : m))}`,
    hint: () => "List the edges with one end inside the tree. Which costs least?",
    done: (s) => s.tree.length === s.n,
  };

  // ---- 7. Hierholzer: use every flight once --------------------------------
  function eulerSetup(rng, round) {
    const n = [4, 5, 5][round];
    const want = [5, 7, 8][round];
    const pos = Array.from({ length: n }, (_, i) => [50 + 42 * Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), 50 + 38 * Math.sin((i / n) * 2 * Math.PI - Math.PI / 2)].map(Math.round));
    let best = null;
    for (let tries = 0; tries < 200; tries++) {
      // A random trail never reuses a flight, so an Eulerian path exists by construction.
      const start = int(rng, 0, n - 1);
      const edges = [];
      let at = start;
      for (let step = 0; step < want; step++) {
        const opts = Array.from({ length: n }, (_, v) => v).filter((v) => v !== at && !edges.some(([a, b]) => (a === at && b === v) || (a === v && b === at)));
        if (!opts.length) break;
        const to = opts[int(rng, 0, opts.length - 1)];
        edges.push([at, to]);
        at = to;
      }
      // Keep trails where walking the first listed flight each time gets stuck early.
      const used = edges.map(() => false);
      let cur = start;
      let left = edges.length;
      for (;;) {
        const k = edges.findIndex(([a], i) => a === cur && !used[i]);
        if (k < 0) break;
        used[k] = true;
        left--;
        cur = edges[k][1];
      }
      best = { start, edges: shuffle(rng, edges) };
      if (edges.length >= want - 1 && left > 0) break;
    }
    return { n, pos, names: labelsFor(rng, n), edges: best.edges, used: best.edges.map(() => false), start: best.start, stack: [best.start], out: [] };
  }
  const nextEdges = (s, v) => s.edges.map((e, i) => i).filter((i) => s.edges[i][0] === v && !s.used[i]);
  const euler = {
    id: "euler",
    intro: {
      problem: "Arrows are one-way flights. Fly every flight exactly once, starting at the marked city. The path shows where you have flown.",
      job: "Click a city to fly there. Press Record to move the current city onto the finished route. Read the record backwards.",
      why: "Routes that use every road once are how delivery and mail routes are planned.",
    },
    title: "Every flight once",
    goal: "Fly every route exactly once.",
    takeaway: "Consume flights as you go. Record a city only when it has none left; the recorded list, reversed, is the route.",
    code: `stack, route = [start], []
while stack:
    city = stack[-1]
    if tickets[city]:
        stack.append(tickets[city].pop())
    else:
        route.append(stack.pop())
return route[::-1]`,
    rounds: 3,
    setup: eulerSetup,
    prompt: (s) => `Start at **${s.names[s.start]}** and use each arrow once. Click a city to fly there.`,
    view(s) {
      const top = s.stack[s.stack.length - 1];
      const nodes = s.pos.map(([x, y], i) => ({ id: i, x, y, label: s.names[i], move: `go:${i}`, cls: i === top ? "is-on" : s.stack.includes(i) ? "is-mark" : "" }));
      const edges = s.edges.map(([a, b], i) => ({ a, b, directed: true, cls: s.used[i] ? "is-good" : "" }));
      return (
        graph({ nodes, edges, height: 270 }) +
        cells(s.stack.map((v) => s.names[v]), { label: "path" }) +
        (s.out.length ? cells(s.out.map((v) => s.names[v]), { label: "recorded", cls: () => "is-good" }) : "") +
        (s.stack.length ? picks([{ label: "Record this city", move: "record" }]) : "")
      );
    },
    play(s, move) {
      const top = s.stack[s.stack.length - 1];
      if (move === "record") {
        const left = nextEdges(s, top);
        if (left.length) return { ok: false, say: `${s.names[top]} still has a flight to ${s.names[s.edges[left[0]][1]]}. Record it now and a dead end could land in the middle of the route.` };
        s.out.push(s.stack.pop());
        if (!s.stack.length) return { ok: true, say: `Route: ${[...s.out].reverse().map((v) => s.names[v]).join(" → ")}.` };
        return { ok: true, say: "" };
      }
      const v = Number(move.split(":")[1]);
      const k = nextEdges(s, top).find((i) => s.edges[i][1] === v);
      if (k === undefined) return { ok: false, say: `No unused flight from ${s.names[top]} to ${s.names[v]}.` };
      s.used[k] = true;
      s.stack.push(v);
      return { ok: true, say: "" };
    },
    best(s) {
      const top = s.stack[s.stack.length - 1];
      const left = nextEdges(s, top);
      return left.length ? `go:${s.edges[left[0]][1]}` : "record";
    },
    hint: () => "Keep flying while this city has unused flights. At a dead end, record it.",
    done: (s) => !s.stack.length,
  };

  LessonGames.add(14, {
    levels: [dijkstraLevel, liar, hops, bellman, kruskal, prim, euler],
    forge: [
      {
        completion: 0,
        brief: "Bellman-Ford: relax every edge in rounds, and report a negative cycle.",
        decoys: ["n - 2", "dist[b] + w < dist[a]", "dist[a] < dist[b] + w", "[]"],
        takeaway: "n - 1 rounds cover every simple route. One more improving round proves a negative cycle.",
      },
      {
        completion: 1,
        brief: "Kruskal: sort the edges by cost, keep one only if it joins two groups.",
        decoys: ["parent[x]", "root_a == root_b", "(a, b, cost) for a, b, cost in edges", "find(x)"],
        takeaway: "Sort by cost, and union only when the roots differ. `find` compresses its path as it goes.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "Entry fees from 1 to 9 per grid cell. Cheapest path from corner to corner?",
        picks: ["BFS, because it finds shortest paths in grids", "Dijkstra, since moves cost different amounts", "Backtracking over every possible path to the corner", "A minimum spanning tree of the whole grid"], answer: 1,
        why: "BFS counts moves, not fees. A longer path through cheap cells can win.",
        miss: { 0: "BFS minimises moves, not total cost.", 3: "An MST connects everything. It does not give one route." },
      },
      {
        check: 1,
        q: "Edges 0→1 (2), 0→2 (3), 2→1 (-2). Why does Dijkstra get node 1 wrong?",
        picks: ["It settles 1 at cost 2, then 2 offers 1 too late", "It cannot handle two different edges into one node", "It always keeps the largest distance it has seen", "Its heap refuses to store negative numbers at all"], answer: 0,
        why: "A settled node is final only if later edges never reduce a route. A negative edge breaks that.",
        miss: { 1: "Several edges into one node are fine.", 3: "The heap stores negatives happily." },
      },
      {
        check: 2,
        q: "Dijkstra from A on A→B 1, A→C 4, B→C 2, C→D 1. Settling order with distances?",
        picks: ["A 0, B 1, C 4, D 5", "A 0, B 1, C 3, D 4", "A 0, C 4, B 1, D 5"], answer: 1,
        why: "B at 1 offers C a cheaper 3, and C offers D 4. Settling C at 4 as soon as it was offered is the mistake.",
        miss: { 0: "C was offered 4 first, but B then offered 3.", 2: "B at 1 comes before C at 4." },
      },
      {
        check: 3,
        q: "Why does BFS give shortest paths in an unweighted graph?",
        picks: ["It explores each node's neighbours in sorted order", "The queue reaches nodes ring by ring, nearest first", "Marking visited deletes every longer path ahead of time"], answer: 1,
        why: "Every edge weighs 1, so a FIFO queue is already Dijkstra's nearest-first order.",
        miss: { 0: "Neighbour order is irrelevant.", 2: "Marking only prevents repeats." },
      },
      {
        check: 4,
        q: "A heap holds `(distance, node)` tuples. What does `heappop` return, and at what cost?",
        picks: ["The newest tuple, O(1)", "The smallest distance, O(log n)", "The largest distance, O(log n)"], answer: 1,
        why: "`heapq` is a min-heap, and tuples compare field by field.",
        miss: { 0: "That would be a stack.", 2: "Python's heap is a min-heap." },
      },
      {
        check: 5,
        q: "Is a minimum spanning tree the same as the shortest-path tree from node 0?",
        picks: ["Yes: both connect every node as cheaply as possible", "No: one minimises total cost, the other each distance from 0", "Yes, but only when all the weights are positive", "No: a minimum spanning tree may contain a cycle"], answer: 1,
        why: "A triangle with edges 2, 2 and 1 shows it: the MST uses the 1 edge, the shortest-path tree does not.",
        miss: { 0: "Both span the nodes, but they optimise different things.", 3: "A tree never has a cycle." },
      },
      {
        check: 6,
        q: "At most k stops: why must each Bellman-Ford round read from a copy of last round's prices?",
        picks: ["Otherwise one round could chain flights past the limit", "To save memory compared with updating in place", "So the prices stay sorted from cheapest to dearest", "To detect a negative cycle in the same pass"], answer: 0,
        why: "Round i should allow exactly one more flight than round i - 1. Updating in place breaks that.",
        miss: { 1: "A copy uses more memory, not less.", 3: "Cycle detection is a separate extra round." },
      },
    ],
  });
})();
