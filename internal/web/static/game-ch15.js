// Chapter 15, Dynamic Programming in One Dimension. Levels follow the
// chapter's ideas: repeated calls and the memo, filling a table in order,
// choosing the last move, greedy that breaks, rolling variables, the recipe
// (as a bug hunt) and probability DP.
(() => {
  "use strict";
  const { int, pick, cells, picks, chips, code } = LessonGames.kit;

  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const frac = (num, den) => {
    const g = gcd(num, den) || 1;
    return den / g === 1 ? `${num / g}` : `${num / g}/${den / g}`;
  };
  const whole = (text) => (/^-?\d+$/.test(String(text).trim()) ? Number(text) : NaN);

  // ---- 1. Repeated calls and the memo -------------------------------------
  // The plain recursion tree of climb(n) in call order, laid out for drawing.
  function callTree(n, swap) {
    const nodes = [];
    let leaf = 0;
    const walk = (v, parent, depth) => {
      const id = nodes.length;
      const node = { n: v, depth, kids: [], x: 0, y: 0, end: 0 };
      nodes.push(node);
      if (v > 1) {
        for (const c of swap ? [v - 2, v - 1] : [v - 1, v - 2]) node.kids.push(walk(c, id, depth + 1));
        node.x = (nodes[node.kids[0]].x + nodes[node.kids[1]].x) / 2;
      } else node.x = leaf++;
      node.end = nodes.length;
      return id;
    };
    walk(n, -1, 0);
    const deep = Math.max(...nodes.map((c) => c.depth));
    for (const c of nodes) {
      c.x = Math.round((c.x / Math.max(1, leaf - 1)) * 100);
      c.y = Math.round((c.depth / deep) * 100);
    }
    return { nodes, h: 70 + deep * 56 };
  }
  // Drawn here rather than with the kit's graph, which scrolls sideways on a phone and would hide half the tree.
  function callSvg(nodes, edges, h) {
    const px = (n) => 30 + (n.x / 100) * 500;
    const py = (n) => 28 + (n.y / 100) * (h - 56);
    const lines = edges
      .map((e) => {
        const [a, b] = [nodes[e.a], nodes[e.b]];
        return `<g class="g-edge"${e.cls ? ' style="opacity:.3"' : ""}><line x1="${px(a)}" y1="${py(a)}" x2="${px(b)}" y2="${py(b)}"/></g>`;
      })
      .join("");
    const dots = nodes
      .map((n) => `<g class="g-node ${n.cls}"${n.cls === "is-dim" ? ' style="opacity:.35"' : ""}><circle cx="${px(n)}" cy="${py(n)}" r="17"/><text x="${px(n)}" y="${py(n)}" style="font:500 16px var(--mono);fill:var(--text);text-anchor:middle;dominant-baseline:central">${n.label}</text></g>`)
      .join("");
    return `<svg viewBox="0 0 560 ${h}" style="display:block;width:100%;max-width:620px;margin:0 auto" role="img" aria-label="Call tree">${lines}${dots}</svg>`;
  }

  // What the memo holds: answers of calls that have returned.
  const stored = (s) => new Set(s.nodes.filter((c, j) => s.st[j] === "calc" && c.end <= s.cur).map((c) => c.n));

  const calltree = {
    id: "calltree",
    intro: {
      problem: "`climb(n)` counts the ways to climb n stairs with steps of 1 or 2. It calls itself on n-1 and n-2. Each circle is one call, labelled with its n.",
      job: "Go through the calls in order. Work a call out the first time. If its answer is already in the memo, look it up.",
      why: "Climbing 45 stairs this way makes 3.7 billion calls but only 46 different ones. Remembering answers cuts it to 89.",
    },
    title: "Repeat calls",
    goal: "Cache each answer so no call is worked out twice.",
    takeaway: "Only a few different questions exist. Store each answer once and every repeat becomes a lookup, so the tree collapses.",
    code: `def climb(n, memo={}):
    if n in memo:
        return memo[n]
    memo[n] = 1 if n <= 1 else climb(n - 1) + climb(n - 2)
    return memo[n]`,
    rounds: 3,
    setup(rng, round) {
      const n = [int(rng, 3, 4), int(rng, 4, 5), 5][round];
      const { nodes, h } = callTree(n, rng() < 0.5);
      return { n, nodes, h, st: nodes.map(() => ""), cur: 0 };
    },
    prompt: (s) => (s.cur < s.nodes.length ? `Next call: **climb(${s.nodes[s.cur].n})**. Work it out, or is it already stored?` : "Done."),
    view(s) {
      const memo = [...stored(s)].sort((a, b) => a - b);
      const cls = (j) => (j === s.cur ? "is-on" : { calc: "is-good", hit: "is-mark", cut: "is-dim" }[s.st[j]] || "");
      const nodes = s.nodes.map((c, j) => ({ id: j, label: c.n, x: c.x, y: c.y, cls: cls(j) }));
      const edges = s.nodes.flatMap((c, j) => c.kids.map((k) => ({ a: j, b: k, cls: s.st[k] === "cut" ? "is-dim" : "" })));
      const calls = s.st.filter((x) => x === "calc" || x === "hit").length;
      return (
        callSvg(nodes, edges, s.h) +
        chips({ Memo: memo.join(" ") || "empty", "Calls made": calls, "Plain recursion": s.nodes.length }) +
        (s.cur < s.nodes.length ? picks([{ label: "Work it out", move: "calc" }, { label: "Look it up", move: "look" }]) : "")
      );
    },
    play(s, move) {
      const c = s.nodes[s.cur];
      const known = stored(s).has(c.n);
      if (move === "calc") {
        if (known) return { ok: false, say: `climb(${c.n}) is already stored. Working it out again repeats ${c.end - s.cur} calls for nothing.` };
        s.st[s.cur] = "calc";
        s.cur++;
        return { ok: true, say: c.kids.length ? "" : `Base case. Store ${c.n} for later.` };
      }
      if (!known) return { ok: false, say: `Nothing is stored for ${c.n} yet. Work it out the first time.` };
      s.st[s.cur] = "hit";
      for (let j = s.cur + 1; j < c.end; j++) s.st[j] = "cut";
      s.cur = c.end;
      return { ok: true, say: c.kids.length ? "Found in the memo. Everything below it is skipped." : "Found in the memo." };
    },
    best: (s) => (stored(s).has(s.nodes[s.cur].n) ? "look" : "calc"),
    hint: () => "Has this exact call finished before?",
    done: (s) => s.cur >= s.nodes.length,
  };

  // ---- 2. Fill a table in order -------------------------------------------
  const reads = (s) => s.steps.filter((d) => d <= s.f).map((d) => s.f - d);

  const table = {
    id: "table",
    intro: {
      problem: "You count the ways to climb stairs using only certain step sizes. Cell `ways[i]` holds the number of ways to reach step i.",
      job: "For the cell marked ?, click each earlier cell a last move could have come from. Then type the total.",
      why: "Filling left to right means every cell you read is already final. There is no recursion and no repeated work.",
    },
    title: "Fill the table",
    goal: "Fill each cell from the earlier cells it adds.",
    takeaway: "A cell adds the cells one allowed move before it. Filling left to right means every cell you read is already final.",
    code: `ways = [1] + [0] * n
for i in range(1, n + 1):
    for step in steps:
        if step <= i:
            ways[i] += ways[i - step]`,
    rounds: 3,
    setup(rng, round) {
      const steps = pick(rng, [[[1, 2], [1, 3], [2, 3]], [[1, 3], [2, 3], [1, 4]], [[1, 2, 3], [1, 2, 4], [1, 3, 4]]][round]);
      const n = 5 + round;
      const vals = [1];
      for (let i = 1; i <= n; i++) vals[i] = steps.filter((d) => d <= i).reduce((t, d) => t + vals[i - d], 0);
      return { steps, n, vals, f: n + 1 - [2, 2, 3][round], got: [] };
    },
    prompt(s) {
      const ready = reads(s).every((i) => s.got.includes(i));
      return ready ? `Add them up: **ways[${s.f}]** = ?` : `A move climbs ${s.steps.join(", ")}. Click the cells **ways[${s.f}]** is built from.`;
    },
    view(s) {
      const ready = reads(s).every((i) => s.got.includes(i));
      return (
        cells(s.vals.map((v, i) => (i < s.f ? v : i === s.f ? "?" : "")), {
          index: true,
          label: "ways",
          move: (i) => `read:${i}`,
          cls: (i) => (s.got.includes(i) ? "is-mark" : i === s.f ? "is-on" : i > s.f ? "is-dim" : ""),
        }) + (ready ? LessonGames.kit.ask("val", `ways[${s.f}] =`) : "")
      );
    },
    play(s, move) {
      const need = reads(s);
      if (move.startsWith("val=")) {
        const v = whole(move.slice(4));
        if (!need.every((i) => s.got.includes(i))) return { ok: false, say: "Pick the cells it reads first." };
        if (Number.isNaN(v)) return { ok: false, say: "Type a whole number." };
        const parts = need.map((i) => s.vals[i]);
        if (v !== s.vals[s.f]) return { ok: false, say: `Those cells hold ${parts.join(" and ")}. Add them.` };
        s.f++;
        s.got = [];
        return { ok: true, say: `Yes: ${parts.join(" + ")}. Next cell.` };
      }
      const i = Number(move.split(":")[1]);
      if (s.got.includes(i)) return { ok: true };
      if (i === s.f) return { ok: false, say: "That is the cell you are filling." };
      if (i > s.f) return { ok: false, say: `ways[${i}] is still empty. Cells fill left to right.` };
      const d = s.f - i;
      if (!s.steps.includes(d)) return { ok: false, say: `No move climbs ${d}, so nothing reaches step ${s.f} from step ${i}.` };
      s.got.push(i);
      return { ok: true, say: `A ${d}-step move starts at step ${i}.` };
    },
    best(s) {
      const next = reads(s).find((i) => !s.got.includes(i));
      return next !== undefined ? `read:${next}` : `val=${s.vals[s.f]}`;
    },
    hint: (s) => `Where did the last move start? ways[${s.f}] minus an allowed step.`,
    done: (s) => s.f > s.n,
  };

  // ---- 3. Choose the last coin --------------------------------------------
  const greedyCoins = (coins, a) => {
    const out = [];
    for (const c of [...coins].sort((x, y) => y - x)) while (a >= c) { out.push(c); a -= c; }
    return out;
  };
  const fewestTable = (coins, top) => {
    const d = [0];
    for (let a = 1; a <= top; a++) d[a] = 1 + Math.min(...coins.filter((c) => c <= a).map((c) => d[a - c]));
    return d;
  };
  const SLIPPERY = [[1, 3, 4], [1, 4, 5], [1, 4, 6], [1, 5, 6]];
  // The smallest amount where largest-coin-first uses too many coins.
  const firstFail = (coins) => {
    const d = fewestTable(coins, 30);
    return d.findIndex((v, a) => greedyCoins(coins, a).length > v);
  };

  const lastcoin = {
    id: "lastcoin",
    intro: {
      problem: "You must make an amount of money with the fewest coins. The row shows the fewest coins already found for each smaller amount.",
      job: "For the ? amount, click the coin to place last. Your pick should give the true minimum, not just a fast answer.",
      why: "Always taking the biggest coin can be wrong. Checking every possible last coin always finds the true minimum.",
    },
    title: "Last coin",
    goal: "Fewest coins: choose the last coin by checking every one.",
    takeaway: "Try each coin as the last one: its price is 1 plus the best for what remains. Keep the cheapest.",
    code: `fewest = [0] + [inf] * amount
for a in range(1, amount + 1):
    for coin in coins:
        if coin <= a:
            fewest[a] = min(fewest[a], 1 + fewest[a - coin])`,
    rounds: 3,
    setup(rng, round) {
      const coins = pick(rng, [SLIPPERY.slice(0, 2), SLIPPERY.slice(2), SLIPPERY][round]);
      const f = firstFail(coins) - int(rng, 0, 2);
      return { coins, fewest: fewestTable(coins, f + 2), f, end: f + 2 };
    },
    prompt: (s) => `Coins ${s.coins.join(", ")}. Which coin should come **last** when making ${s.f}?`,
    view: (s) =>
      cells(s.fewest.map((v, i) => (i < s.f ? v : i === s.f ? "?" : "")), { index: true, label: "fewest", cls: (i) => (i === s.f ? "is-on" : i > s.f ? "is-dim" : "") }) +
      picks(s.coins.map((c) => ({ label: `Coin ${c}`, move: `coin:${c}` }))),
    play(s, move) {
      const c = Number(move.split(":")[1]);
      if (c > s.f) return { ok: false, say: `A ${c} coin does not fit in ${s.f}.` };
      const price = (x) => 1 + s.fewest[s.f - x];
      const cheapest = Math.min(...s.coins.filter((x) => x <= s.f).map(price));
      if (price(c) > cheapest)
        return { ok: false, say: `Coin ${c} leaves ${s.f - c}, which needs ${s.fewest[s.f - c]}: ${price(c)} coins in all. Another last coin is cheaper.` };
      s.f++;
      return { ok: true, say: `${price(c)} coins: last coin ${c} plus the best for ${s.f - 1 - c}.` };
    },
    best: (s) => `coin:${s.coins.filter((c) => c <= s.f).sort((a, b) => 1 + s.fewest[s.f - a] - (1 + s.fewest[s.f - b]))[0]}`,
    hint: () => "Compare the price of each coin as the last one: 1 plus the table cell it leaves.",
    done: (s) => s.f > s.end,
  };

  // ---- 4. Break greedy -----------------------------------------------------
  const bestCoins = (coins, a) => {
    const d = [[]];
    for (let x = 1; x <= a; x++) {
      let b = null;
      for (const c of coins) if (c <= x && (!b || d[x - c].length + 1 < b.length)) b = [...d[x - c], c];
      d[x] = b;
    }
    return d[a].sort((p, q) => q - p);
  };
  const KEEPS = [[1, 2, 5], [1, 5, 10], [1, 2, 5, 10]];
  const TOP = 15;
  const breaksAt = (coins) => Array.from({ length: TOP }, (_, i) => i + 1).filter((a) => greedyCoins(coins, a).length > bestCoins(coins, a).length);

  const breaker = {
    id: "breaker",
    intro: {
      problem: "Greedy pays an amount by taking the biggest coin that fits, again and again. Each box is an amount to test. Greedy may use more coins than needed.",
      job: "Click amounts to test them. Find one where greedy loses, or say it never does for these coins.",
      why: "Greedy is short to write but often wrong. One counterexample tells you to switch to dynamic programming.",
    },
    title: "Break greedy",
    goal: "Find an amount where biggest-coin-first wastes coins.",
    takeaway: "One counterexample kills a greedy rule. Real coins often hide it. Odd coin sets show it fast.",
    code: `def greedy(coins, amount):
    count = 0
    for coin in sorted(coins, reverse=True):
        count += amount // coin
        amount %= coin
    return count`,
    rounds: 3,
    setup(rng, round) {
      const coins = round === 1 ? pick(rng, KEEPS) : pick(rng, round === 0 ? SLIPPERY.slice(0, 3) : [...SLIPPERY, [1, 6, 10], [1, 7, 10]]);
      return { coins, fails: breaksAt(coins), tried: [], last: null, hit: 0, won: false };
    },
    prompt: () => "Greedy takes the biggest coin that fits. Find an amount where it loses, or say it never does.",
    view(s) {
      const amounts = Array.from({ length: TOP }, (_, i) => i + 1);
      const last = s.last ? chips({ Greedy: `${s.last.g.join("+")} = ${s.last.g.length}`, Best: `${s.last.o.join("+")} = ${s.last.o.length}` }) : "";
      return (
        chips({ Coins: s.coins.join(", ") }) +
        cells(amounts, { move: (a) => `amt:${a}`, cls: (a) => (s.hit === a ? "is-bad" : s.tried.includes(a) ? "is-dim" : "") }) +
        last +
        (s.won ? "" : picks([{ label: "Greedy never loses here", move: "never" }]))
      );
    },
    play(s, move) {
      if (move === "never") {
        if (s.fails.length) return { ok: false, say: "Greedy does lose somewhere in this range. Keep testing amounts." };
        s.won = true;
        return { ok: true, say: "Right. For these coins greedy holds up." };
      }
      const a = Number(move.split(":")[1]);
      const [g, o] = [greedyCoins(s.coins, a), bestCoins(s.coins, a)];
      s.last = { a, g, o };
      if (g.length <= o.length) {
        if (!s.tried.includes(a)) s.tried.push(a);
        return { ok: true, say: `At ${a} greedy matches the best: ${g.length} coins. Look elsewhere.` };
      }
      s.won = true;
      s.hit = a;
      return { ok: true, say: `At ${a} greedy uses ${g.length} coins, but ${o.length} is enough.` };
    },
    best: (s) => (s.fails.length ? `amt:${s.fails[0]}` : "never"),
    hint: (s) => `Try amounts just past a coin: ${s.coins[s.coins.length - 1]}, plus a little more.`,
    done: (s) => s.won,
  };

  // ---- 5. Rolling variables -----------------------------------------------
  const rolling = {
    id: "rolling",
    intro: {
      problem: "A table `dp` has one entry per step, but each new entry reads only a few entries just before it. The boxes are the few values you keep.",
      job: "Each turn a new value arrives. Click the box that is safe to overwrite with it.",
      why: "Keeping two or three numbers instead of a huge table uses almost no memory.",
    },
    title: "Two slots",
    goal: "Keep only the cells still to be read.",
    takeaway: "Keep exactly as many cells as the furthest look-back. The oldest one is the only one nobody reads again.",
    code: `a, b = 1, 1
for _ in range(2, n + 1):
    a, b = b, a + b`,
    rounds: 3,
    setup(rng, round) {
      const offs = pick(rng, [[[1, 2]], [[1, 3], [2, 3]], [[1, 2, 3], [1, 2, 4]]][round]);
      const K = Math.max(...offs);
      const vals = Array.from({ length: K }, () => int(rng, 1, 3));
      const N = K + 4;
      for (let i = K; i <= N; i++) vals[i] = offs.reduce((t, o) => t + vals[i - o], 0);
      return { offs, K, N, vals, slots: Array.from({ length: K }, (_, i) => i), i: K };
    },
    prompt(s) {
      if (s.i > s.N) return `Done. dp[${s.N}] = ${s.vals[s.N]}.`;
      const terms = s.offs.map((o) => `dp[${s.i - o}]`).join(" + ");
      const nums = s.offs.map((o) => s.vals[s.i - o]).join(" + ");
      return `dp[${s.i}] = ${terms} = ${nums} = **${s.vals[s.i]}**. Which slot may it overwrite?`;
    },
    view: (s) =>
      cells(s.slots.map((idx) => `dp[${idx}] = ${s.vals[idx]}`), { move: (k) => s.i <= s.N && `slot:${k}`, tag: (k) => `slot ${k + 1}` }) +
      chips({ Slots: s.K, "Table would need": s.N + 1 }),
    play(s, move) {
      const k = Number(move.split(":")[1]);
      const idx = s.slots[k];
      if (idx !== s.i - s.K) {
        const t = idx + Math.min(...s.offs.filter((o) => idx + o > s.i));
        return { ok: false, say: `dp[${idx}] is still read when computing dp[${t}]. Overwrite it and that step breaks.` };
      }
      s.slots[k] = s.i;
      s.i++;
      return { ok: true, say: `dp[${idx}] is never read again. Free to reuse.` };
    },
    best: (s) => `slot:${s.slots.indexOf(s.i - s.K)}`,
    hint: () => "Which stored cell is the furthest back? Check whether any later step still reads it.",
    done: (s) => s.i > s.N,
  };

  // ---- 6. The recipe, as a bug hunt ----------------------------------------
  const TABLE = [
    ["def climb(n):", "names the function"],
    ["    ways = [0] * (n + 1)", "defines the state: a slot per step"],
    ["    ways[0] = ways[1] = 1", "sets the base cases"],
    ["    for i in range(2, n + 1):", "sets the order, small steps first"],
    ["        ways[i] = ways[i - 1] + ways[i - 2]", "is the recurrence"],
    ["    return ways[n]", "picks the answer cell"],
  ];
  const ROLL = [
    ["def climb(n):", "names the function"],
    ["    a, b = 1, 1", "sets the base cases"],
    ["    for _ in range(n - 1):", "sets how many times to slide"],
    ["        a, b = b, a + b", "slides both variables at once"],
    ["    return b", "picks the answer"],
  ];
  const BUGS = [
    { base: TABLE, at: 2, src: "    ways = [0] * n", got: "IndexError", why: "Only n slots exist, so ways[n] is missing. The state needs n + 1." },
    { base: TABLE, at: 3, src: "    ways[0] = ways[1] = 0", got: "0", why: "Zeros add to zeros. The base cases must seed the table with real counts." },
    { base: TABLE, at: 4, src: "    for i in range(n, 1, -1):", got: "0", why: "Counting down reads cells that are still empty. Fill small steps first." },
    { base: TABLE, at: 5, src: "        ways[i] = ways[i - 1]", got: "1", why: "The last move could also have been a 2-step. That case is missing." },
    { base: TABLE, at: 6, src: "    return ways[n - 1]", got: "5", why: "ways[n] is the top. n - 1 is one step short." },
    { base: ROLL, at: 3, src: "    for _ in range(n):", got: "13", why: "One slide too many. The starting pair already covers step 1." },
    { base: ROLL, at: 4, src: "        a = b\n        b = a + b", got: "16", why: "The second line reads the new a. Update both together.", two: true },
    { base: ROLL, at: 5, src: "    return a", got: "5", why: "b holds the newest value. a is one step behind." },
  ];

  const recipe = {
    id: "recipe",
    intro: {
      problem: "This code counts the ways to climb 5 stairs with steps of 1 or 2. It should return 8, but one line is wrong.",
      job: "Read the code and click the broken line. A wrong click tells you what that line does.",
      why: "Every dynamic programming solution has the same parts: state, base cases, order, recurrence, answer. Bugs hide in exactly those parts.",
    },
    title: "Find the bug",
    goal: "Find the line that breaks the DP recipe.",
    takeaway: "Every DP line has a job: state, base cases, order, recurrence, answer. A bug is one job done wrong.",
    rounds: 3,
    setup(rng) {
      const b = pick(rng, BUGS);
      const lines = b.base.map((l) => l[0]);
      const roles = b.base.map((l) => l[1]);
      lines.splice(b.at - 1, 1, ...b.src.split("\n"));
      if (b.two) roles.splice(b.at - 1, 1, roles[b.at - 1], roles[b.at - 1]);
      return { lines, roles, bad: b.two ? [b.at, b.at + 1] : [b.at], got: b.got, why: b.why, tried: [], found: false };
    },
    prompt: () => "`climb(5)` should return 8. Click the broken line.",
    view: (s) =>
      chips({ "climb(5) gives": s.got, Expected: 8 }) +
      code(s.lines.join("\n"), { move: (n) => `line:${n}`, cls: (n) => (s.found && s.bad.includes(n) ? "is-bad" : s.tried.includes(n) ? "is-dim" : "") }),
    play(s, move) {
      const n = Number(move.split(":")[1]);
      if (!s.bad.includes(n)) {
        if (!s.tried.includes(n)) s.tried.push(n);
        return { ok: false, say: `That line ${s.roles[n - 1]}, and it is fine. Trace n = 5 through the rest.` };
      }
      s.found = true;
      return { ok: true, say: s.why };
    },
    best: (s) => `line:${s.bad[0]}`,
    hint: () => "Match each line to its job, then ask which job went wrong.",
    done: (s) => s.found,
  };

  // ---- 7. Probability DP ---------------------------------------------------
  const parseChance = (text) => {
    const t = String(text).trim();
    const m = t.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
    let v = m ? Number(m[1]) / Number(m[2]) : Number(t.replace(/%$/, ""));
    if (/%$/.test(t)) v /= 100;
    return Number.isFinite(v) && t !== "" ? v : NaN;
  };

  const dice = {
    id: "dice",
    intro: {
      problem: "A token starts on square 0 and moves forward 1 or more squares at random each turn, all moves equally likely. The game ends at any square tagged ends.",
      job: "For each ? square, type the chance the token ever lands on it, as a fraction or a decimal.",
      why: "Later chances are built from earlier ones. That solves problems like the New 21 Game without simulating millions of games.",
    },
    title: "Dice odds",
    goal: "Work out the chance of ever landing on each square.",
    takeaway: "Each square collects an equal share from the squares one move behind it. A square where play ends passes on nothing.",
    code: `reach = [0.0] * (n + 1)
reach[0] = 1.0
for x in range(1, n + 1):
    for y in range(max(0, x - W), x):
        if y < K:
            reach[x] += reach[y] / W`,
    rounds: 3,
    setup(rng, round) {
      const W = round === 2 ? 3 : 2;
      const K = round === 0 ? int(rng, 3, 4) : round === 1 ? int(rng, 4, 5) : int(rng, 2, 3);
      const M = K + W - 1;
      const D = W ** M;
      const num = [D];
      for (let x = 1; x <= M; x++) {
        let sum = 0;
        for (let y = Math.max(0, x - W); y < x; y++) if (y < K) sum += num[y];
        num[x] = sum / W;
      }
      return { W, K, M, D, num, f: round === 0 ? Math.max(1, K - 2) : K - 1 };
    },
    prompt: (s) => `Each turn moves 1 to ${s.W}. The game ends at square ${s.K} or beyond. Chance of ever landing on square **${s.f}**?`,
    view: (s) =>
      cells(Array.from({ length: s.M + 1 }, (_, x) => (x < s.f ? frac(s.num[x], s.D) : x === s.f ? "?" : "")), {
        index: true,
        tag: (x) => (x >= s.K ? "ends" : ""),
        cls: (x) => (x === s.f ? "is-on" : x > s.f ? "is-dim" : ""),
      }) + LessonGames.kit.ask("p", `Chance for square ${s.f}`),
    play(s, move) {
      const v = parseChance(move.slice(2));
      if (Number.isNaN(v)) return { ok: false, say: "Type a fraction like 3/8, or a decimal." };
      const truth = s.num[s.f] / s.D;
      if (Math.abs(v - truth) > 0.0015) {
        const window = Array.from({ length: s.W }, (_, i) => s.f - s.W + i).filter((y) => y >= 0);
        const naive = window.reduce((t, y) => t + s.num[y], 0) / s.W / s.D;
        const dead = window.find((y) => y >= s.K);
        if (dead !== undefined && Math.abs(v - naive) <= 0.0015) return { ok: false, say: `The game ends at square ${dead}, so it passes nothing on. Leave it out.` };
        return { ok: false, say: `Each earlier square passes on 1/${s.W} of its chance. Add the shares that can still move.` };
      }
      s.f++;
      return { ok: true, say: `Yes, ${frac(s.num[s.f - 1], s.D)}.` };
    },
    best: (s) => `p=${frac(s.num[s.f], s.D)}`,
    hint: (s) => `Which of the ${s.W} squares behind it still let the game go on?`,
    done: (s) => s.f > s.M,
  };

  LessonGames.add(15, {
    levels: [calltree, table, lastcoin, breaker, rolling, recipe, dice],
    forge: [
      {
        completion: 0,
        brief: "Cheapest way up the stairs. Starting is free.",
        decoys: ["cost[0]", "min(pay[i - 1], pay[i - 2]) + cost[i]", "pay[n - 1]"],
        also: [
          { blanks: [1, 2], tile: "pay[n]", say: "That is 0 only because nothing is filled in yet. Say the free start plainly." },
          { blanks: [1, 2], tile: "pay[n - 1]", say: "That is 0 only because nothing is filled in yet. Say the free start plainly." },
          { blanks: [4], tile: "min(pay[i - 1] + cost[i - 1], pay[i - 2] + cost[i - 2])", say: "That works by luck: `i` still holds `n` after the loop. Read the answer from the table instead." },
        ],
        takeaway: "Same shape as counting, but each move costs what you pay to leave the step, and you keep the cheaper.",
      },
      {
        completion: 1,
        brief: "Keep three rolling values. Update all of them at once.",
        decoys: ["b, c, a + b", "c, a, b + c", "a"],
        takeaway: "One tuple assignment slides the window, so every right-hand value is still the old one.",
      },
      {
        completion: 2,
        brief: "Chance that k dice total T. One round per die.",
        decoys: ["0.0", "dp[t - f]", "dp[T - 1]"],
        takeaway: "Each die is a round: the new table averages the old one over the faces. Rounds never mix.",
      },
    ],
    boss: [
      { check: 0, q: "Plain `climb(45)` makes about how many calls, with how many different arguments?", picks: ["About 3.7 billion calls, 46 arguments", "About 45 calls, 45 arguments", "About 2,000 calls, 46 arguments", "It never ends"], answer: 0, why: "Billions of calls, yet only 0 to 45 ever appear. That gap is overlap.", miss: { 1: "A call makes two more, so the count explodes.", 3: "It stops at the base case." } },
      { check: 1, q: "Coins 1, 3, 4 and amount 6. Greedy gives what, and the best?", picks: ["Greedy 3 (4+1+1), best 2 (3+3)", "Greedy 2, best 2", "Greedy 3, best 3", "Greedy 2 (3+3), best 3"], answer: 0, why: "Greedy commits to 4 and cannot undo it. Trying every last coin finds 3 + 3.", miss: { 1: "Greedy takes 4 first, not 3.", 2: "3 + 3 beats 4 + 1 + 1." } },
      { check: 2, q: "Count the ways to split a string into dictionary words. Best fit?", picks: ["1-D DP over prefixes", "Sliding window", "Two pointers from the ends", "Backtracking, counting each split"], answer: 0, why: "Only a count is asked, and a prefix's count uses shorter prefixes. Backtracking is exponential.", miss: { 3: "Correct but far too slow: splits can be exponential." } },
      { check: 3, q: "Longest substring without repeats, and longest increasing subsequence. Which tools?", picks: ["Window, then DP", "Both window", "DP, then window", "Both DP"], answer: 0, why: "A contiguous range that repairs from the left is a window. A subsequence that skips needs a state per end.", miss: { 1: "A subsequence can skip elements, so a window cannot hold it." } },
      { check: 4, q: "`climb(n) = climb(n-1) + climb(n-2)`. Which base case is right?", picks: ["`if n <= 1: return 1`", "`if n == 1: return 1`", "`if n == 2: return 2`", "`if n <= 0: return 0`"], answer: 0, why: "climb(2) calls climb(1) and climb(0). Both must stop, with 1.", miss: { 1: "climb(0) would run on into negatives.", 3: "That makes climb(2) = 0." } },
      { check: 5, q: "What does this return?", code: "dp = [0] * 6\ndp[0] = 1\nfor i in range(1, 6):\n    dp[i] = dp[i - 1] + (dp[i - 3] if i >= 3 else 0)\nreturn dp[5]", picks: ["3", "4", "5", "8"], answer: 1, why: "The table is 1, 1, 1, 2, 3, 4: steps of 1 or 3.", miss: { 3: "That would need steps of 1 and 2." } },
      { check: 6, q: "Which is the DP recipe, in order?", picks: ["State, recurrence, base cases, order, answer, space", "Base cases, state, order, recurrence, space, answer", "Recurrence, state, answer, base cases, order, space", "State, base cases, recurrence, space, order, answer"], answer: 0, why: "Say what a cell means, find its rule from the last choice, seed it, order it, read the answer, then shrink.", miss: { 1: "You cannot seed cells before saying what they mean." } },
      { check: 7, q: "When is the answer `max(dp)` and not `dp[n]`?", picks: ["When dp[i] means 'ending exactly at i'", "When dp[i] means 'using the first i items'", "Whenever you maximise", "When the table has two indices"], answer: 0, why: "A best answer can end anywhere. LIS and max product subarray are examples.", miss: { 1: "A prefix state already covers every item, so dp[n] is final." } },
      { check: 8, q: "`dp[i] = max(dp[i-1], dp[i-3] + x)`. How many rolling variables?", picks: ["Three", "Two", "One", "None, max cannot roll"], answer: 0, why: "dp[i-2] is unused now but becomes dp[i-3] next round.", miss: { 1: "dp[i-3] is read, so the window must reach back three." } },
      { check: 9, q: "In New 21 Game, why must totals of K or more stay out of the window?", picks: ["Play stops there, so nothing moves on from them", "They are always bigger than n", "It keeps the window at W terms", "It limits rounding error"], answer: 0, why: "A stopped total passes on probability 0, not 1/W. Counting it invents draws that never happen.", miss: { 2: "Near the start the window has fewer than W terms anyway." } },
      { check: 10, q: "With K = 2, W = 2, what is dp[3]?", code: "K, W = 2, 2\ndp = [0.0] * 4\ndp[0] = 1.0\nfor x in range(1, 4):\n    dp[x] = sum(dp[y] for y in range(max(0, x - W), x) if y < K) / W", picks: ["0.25", "0.625", "0.375", "0.5"], answer: 0, why: "dp[1] = 0.5, dp[2] = 0.75. Square 2 is stopped, so dp[3] = 0.5 / 2.", miss: { 1: "That lets the stopped square 2 keep playing." } },
    ],
  });
})();
