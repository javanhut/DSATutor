// Chapter 10, Tries. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, cells, grid, picks, chips, box, bin, ask } = LessonGames.kit;

  // Phones show about three quarters of a board's width, so keep nodes inside it.
  const graph = (o) => LessonGames.kit.graph({ ...o, nodes: o.nodes.map((n) => ({ ...n, x: 4 + n.x * 0.72 })) });

  const bad = (say) => ({ ok: false, say });
  const num = (text) => (/^\s*\d+\s*$/.test(text) ? Number(text) : NaN);
  const SETS = [
    ["car", "card", "care", "cat", "dog"],
    ["to", "tea", "ten", "i", "in"],
    ["top", "tip", "tin", "tint", "ton"],
    ["bat", "bath", "bar", "bark", "bit"],
    ["pen", "pent", "pin", "pine", "pit"],
    ["sea", "seat", "sell", "see", "so"],
    ["net", "nest", "new", "nap", "nab"],
  ];

  // A trie as a flat list: node 0 is the root; every node knows its parent.
  function buildTrie(words) {
    const nodes = [{ ch: "", p: -1, end: false, n: 0 }];
    for (const w of words) {
      let cur = 0;
      for (const ch of w) {
        let c = kid(nodes, cur, ch);
        if (c < 0) {
          c = nodes.length;
          nodes.push({ ch, p: cur, end: false, n: 0 });
        }
        nodes[c].n++;
        cur = c;
      }
      nodes[cur].end = true;
    }
    return nodes;
  }
  const kid = (nodes, i, ch) => nodes.findIndex((n, k) => k > 0 && n.p === i && n.ch === ch);
  const kidsOf = (nodes, i) => nodes.map((n, k) => k).filter((k) => k > 0 && nodes[k].p === i).sort((a, b) => (nodes[a].ch < nodes[b].ch ? -1 : 1));
  const wordAt = (nodes, i) => (i <= 0 ? "" : wordAt(nodes, nodes[i].p) + nodes[i].ch);
  const under = (nodes, i) => [i, ...kidsOf(nodes, i).flatMap((k) => under(nodes, k))];
  const fn = (v, ...a) => (typeof v === "function" ? v(...a) : v) || "";

  // Draw a trie. opts: cls(i), move(i), note(i)
  function trieGraph(nodes, opts = {}) {
    let leaves = 0;
    let deep = 0;
    const at = {};
    (function go(i, d) {
      deep = Math.max(deep, d);
      const ks = kidsOf(nodes, i);
      if (!ks.length) at[i] = { s: leaves++, d };
      else {
        ks.forEach((k) => go(k, d + 1));
        at[i] = { s: (at[ks[0]].s + at[ks[ks.length - 1]].s) / 2, d };
      }
    })(0, 0);
    return graph({
      nodes: nodes.map((n, i) => ({
        id: i, label: i === 0 ? "\u2022" : n.ch, x: ((at[i].s + 0.5) / leaves) * 100, y: deep ? (at[i].d / deep) * 100 : 50,
        cls: fn(opts.cls, i), move: fn(opts.move, i), note: opts.note ? opts.note(i) : "",
      })),
      edges: nodes.slice(1).map((n, k) => ({ a: n.p, b: k + 1 })),
      height: 70 + deep * 56,
    });
  }

  // ---- 1. Build a trie, letter by letter ---------------------------------------
  const build = {
    id: "build",
    intro: {
      problem: "A trie stores words as paths of letters from a root. Each node is a letter. A node marked as a word end means a stored word stops there.",
      job: "Insert each word letter by letter: follow an edge if it exists, add a node if not, and mark the end.",
      why: "Words that share a start share nodes, which makes questions about prefixes fast.",
    },
    title: "Grow a trie",
    goal: "Insert each word. Reuse any edge that already exists.",
    takeaway: "Words that start alike share nodes. Mark the last node of every word, or the trie can't tell a word from a prefix.",
    code: `node = root
for ch in word:
    node = node.children.setdefault(ch, TrieNode())
node.is_end = True`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const words = shuffle(rng, pick(rng, SETS)).slice(0, [3, 4, 5][round]);
        const shared = words.some((w, i) => words.some((x, j) => i !== j && w[0] === x[0]));
        const prefixed = words.some((w, i) => words.some((x, j) => i !== j && x.startsWith(w)));
        if ((shared && (round < 2 || prefixed)) || tries > 200) return { words, wi: 0, pos: 0, cur: 0, nodes: buildTrie([]) };
      }
    },
    prompt: (s) => (s.wi < s.words.length ? `Insert **${s.words[s.wi]}** one letter at a time.` : "Every word is stored."),
    view(s) {
      const w = s.words[s.wi] || "";
      return (
        trieGraph(s.nodes, { cls: (i) => (i === s.cur ? "is-on" : s.nodes[i].end ? "is-mark" : "") }) +
        cells(w ? [...w] : [""], { cls: (k) => (k < s.pos ? "is-good" : k === s.pos ? "is-on" : "") }) +
        chips({ Nodes: s.nodes.length, Word: `${Math.min(s.wi + 1, s.words.length)} of ${s.words.length}` }) +
        picks([{ label: "Follow the edge", move: "follow" }, { label: "Add a node", move: "add" }, { label: "Mark word end", move: "end" }])
      );
    },
    play(s, move) {
      const w = s.words[s.wi];
      if (move === "end") {
        if (s.pos < w.length) return bad(`\`${w}\` isn't spelled yet. ${w.length - s.pos} letters to go.`);
        s.nodes[s.cur].end = true;
        s.wi++;
        s.pos = 0;
        s.cur = 0;
        return { ok: true, say: `Flag set. \`${w}\` is now a stored word.` };
      }
      if (s.pos >= w.length) return bad("All letters are placed. Flag this node as a word end.");
      const ch = w[s.pos];
      const c = kid(s.nodes, s.cur, ch);
      if (move === "add") {
        if (c >= 0) return bad(`An edge for '${ch}' already leaves this node. A second one would split the words that share it.`);
        s.nodes.push({ ch, p: s.cur, end: false, n: 0 });
        s.cur = s.nodes.length - 1;
        s.pos++;
        return { ok: true, say: `New node for '${ch}'.` };
      }
      if (c < 0) return bad(`No edge for '${ch}' leaves here yet. Add a node first.`);
      s.cur = c;
      s.pos++;
      return { ok: true, say: `Free: '${ch}' was already there.` };
    },
    best(s) {
      const w = s.words[s.wi];
      return s.pos === w.length ? "end" : kid(s.nodes, s.cur, w[s.pos]) >= 0 ? "follow" : "add";
    },
    hint: () => "Does an edge for this letter already leave the current node?",
    done: (s) => s.wi >= s.words.length,
  };

  // ---- 2. Predict the node count, then watch ------------------------------------
  const count = {
    id: "count",
    intro: {
      problem: "A trie stores each distinct start of a word once, as a node. The root, the empty start, is a node too.",
      job: "Predict how many nodes this trie will have, then watch it grow.",
      why: "Counting nodes shows how much memory sharing saves, and what each extra letter costs.",
    },
    title: "Count the nodes",
    goal: "Predict how many nodes the trie will have, root included.",
    takeaway: "Storage is the number of distinct prefixes, not the number of letters. Shared starts are stored once.",
    rounds: 3,
    setup(rng, round) {
      const set = pick(rng, SETS);
      for (let tries = 0; ; tries++) {
        const words = shuffle(rng, set).slice(0, [3, 4, 5][round]);
        // Some prefix must be shared, or counting letters gives the right answer.
        if (buildTrie(words).length < words.join("").length + 1 || tries > 20) return { words, asked: false, t: 0 };
      }
    },
    prompt: (s) => (s.asked ? "Here is how it grew." : "How many nodes will this trie have, counting the root?"),
    view(s) {
      return (
        `<div class="g-row">${s.words.map((w, i) => box(w, { cls: i < s.t ? "is-good" : "" })).join("")}</div>` +
        (s.asked ? trieGraph(buildTrie(s.words.slice(0, s.t))) + chips({ Letters: s.words.slice(0, s.t).join("").length, Nodes: buildTrie(s.words.slice(0, s.t)).length }) : ask("nodes", "Nodes"))
      );
    },
    play(s, move) {
      const v = num(move.split("=")[1]);
      if (Number.isNaN(v)) return bad("Type a whole number.");
      const letters = s.words.join("").length;
      const want = buildTrie(s.words).length;
      if (v !== want) {
        if (v === want - 1) return bad("One short. The root is a node too.");
        if (v === letters) return bad(`${v} counts every letter. Words that start alike share their nodes.`);
        return bad("List the distinct prefixes. Each one is a node.");
      }
      s.asked = true;
      return { ok: true, run: true, say: `${want}. Watch the sharing.` };
    },
    tick(s) {
      if (s.t < s.words.length) s.t++;
      return s.t < s.words.length;
    },
    after: (s) => `${buildTrie(s.words).length} nodes for ${s.words.join("").length} letters.`,
    best: (s) => `nodes=${buildTrie(s.words).length}`,
    hint: () => "Count distinct prefixes, plus the root.",
    done: (s) => s.asked && s.t >= s.words.length,
  };

  // ---- 3. Stored word, or only a prefix? ---------------------------------------------
  const KINDS = [["word", "Stored word"], ["prefix", "Only a prefix"], ["none", "No such path"]];
  const flag = {
    id: "flag",
    intro: {
      problem: "A trie can hold a whole word, or just the start of one. A purple node ends a stored word. Plain nodes are only on the way.",
      job: "Walk each query from the root and drag it to the bin that fits.",
      why: "Mixing up a stored word with a prefix is the most common trie bug.",
    },
    title: "Word or prefix",
    goal: "Sort each query by what the trie says about it.",
    takeaway: "A path can exist without a word ending there. `search` needs the path and the flag; `startsWith` needs only the path.",
    rounds: 2,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        const set = pick(rng, SETS);
        const nodes = buildTrie(set);
        const nonWord = new Set();
        for (const w of set) for (let k = 1; k < w.length; k++) if (!set.includes(w.slice(0, k))) nonWord.add(w.slice(0, k));
        const asPrefix = set.filter((w) => set.some((x) => x !== w && x.startsWith(w)));
        const queries = [];
        const add = (q, kind) => q && !queries.some((x) => x[0] === q) && queries.push([q, kind]);
        add(pick(rng, asPrefix.length ? asPrefix : set), "word");
        add(pick(rng, [...nonWord]), "prefix");
        const w = pick(rng, set.filter((x) => x.length > 1));
        add(w.slice(0, -1) + "z", "none");
        for (let k = 0; queries.length < 3 + round * 2 && k < 30; k++) {
          const r = int(rng, 0, 2);
          if (r === 0) add(pick(rng, set), "word");
          else if (r === 1) add(pick(rng, [...nonWord]), "prefix");
          else add(pick(rng, set) + pick(rng, ["x", "s", "z"]), "none");
        }
        const real = queries.every(([q, kind]) => kindOf(nodes, q) === kind);
        if (queries.length === 3 + round * 2 && (real || tries > 50)) return { set, todo: shuffle(rng, queries.map((_, i) => i)), queries, placed: [] };
      }
    },
    prompt: () => "Purple nodes end a word. Drag each query into a bin, or tap the query and then the bin.",
    view(s) {
      return (
        trieGraph(buildTrie(s.set), { cls: (i) => (buildTrie(s.set)[i].end ? "is-mark" : "") }) +
        `<div class="g-row">${s.todo.map((i) => box(s.queries[i][0], { drag: `q:${i}`, key: `q${i}` })).join("")}</div>` +
        `<div class="g-bins">${KINDS.map(([kind, label]) => bin(label, s.placed.filter((i) => s.queries[i][1] === kind).map((i) => box(s.queries[i][0], { key: `q${i}`, cls: "is-good" })).join(""), { drop: kind })).join("")}</div>`
      );
    },
    play(s, move) {
      const [q, kind] = move.split(">");
      const i = Number(q.split(":")[1]);
      const [text, truth] = s.queries[i];
      if (truth !== kind) {
        if (truth === "word") return bad(`\`${text}\` ends on a flagged node: it was stored as a word.`);
        if (truth === "prefix") return bad(`The path for \`${text}\` exists, but its last node has no flag. No word ends there.`);
        return bad(`Follow \`${text}\` from the root. An edge is missing, so no path exists.`);
      }
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: { word: "Path and flag: a stored word.", prefix: "Path, no flag: only a prefix.", none: "The walk falls off the trie." }[kind] };
    },
    best: (s) => `q:${s.todo[0]}>${s.queries[s.todo[0]][1]}`,
    hint: () => "Walk it from the root. Does the path exist? Is the last node flagged?",
    done: (s) => !s.todo.length,
  };
  const kindOf = (nodes, q) => {
    const at = trieNode(nodes, q);
    return at < 0 ? "none" : nodes[at].end ? "word" : "prefix";
  };

  // ---- 4. Walk a prefix, then collect or count ---------------------------------------
  const MODES = ["collect-end", "absent", "count", "collect"];
  function walkSetup(rng, round) {
    const mode = MODES[round];
    for (let tries = 0; ; tries++) {
      const set = pick(rng, SETS);
      const nodes = buildTrie(set);
      const inner = nodes.map((n, i) => i).filter((i) => i > 0 && kidsOf(nodes, i).length);
      const words = (i) => under(nodes, i).filter((k) => nodes[k].end);
      let prefix = "";
      if (mode === "collect-end") {
        const c = inner.filter((i) => nodes[i].end && words(i).length >= 2);
        if (c.length) prefix = wordAt(nodes, pick(rng, c));
      } else if (mode === "absent") {
        const w = pick(rng, set.filter((x) => x.length >= 3));
        const head = w.slice(0, 2);
        const free = [..."abcdefghijklmnopqrstuvwxyz"].filter((ch) => kid(nodes, kid(nodes, kid(nodes, 0, head[0]), head[1]), ch) < 0 && kid(nodes, kid(nodes, 0, head[0]), head[1]) > 0);
        if (free.length) prefix = head + pick(rng, free);
      } else {
        const c = inner.filter((i) => !nodes[i].end && words(i).length >= 2);
        if (c.length) prefix = wordAt(nodes, pick(rng, c));
      }
      if (prefix || tries > 200) return { set, mode, prefix: prefix || "ca", cur: 0, pos: 0, stage: 0, taken: [], over: false };
    }
  }
  const walk = {
    id: "walk",
    intro: {
      problem: "To find words that start with a prefix, walk down from the root, one edge per letter. Purple nodes end a stored word.",
      job: "Walk the prefix, then click the stored words below it, or type how many there are. If an edge is missing, say so.",
      why: "The cost depends on the prefix length, not on how many words are stored.",
    },
    title: "Walk the prefix",
    goal: "Follow the prefix down the trie, then answer from where you land.",
    takeaway: "A prefix costs one step per letter, however many words are stored. Everything below the node is a match.",
    code: `node = root
for ch in prefix:
    if ch not in node.children: return []
    node = node.children[ch]`,
    rounds: 4,
    setup: walkSetup,
    prompt(s) {
      if (s.stage === 0) return `Walk **${s.prefix}** from the root, one edge per letter. Purple nodes end a word.`;
      return s.mode === "count" ? "How many stored words start with it?" : "Click every stored word below this node.";
    },
    view(s) {
      const nodes = buildTrie(s.set);
      return (
        trieGraph(nodes, {
          cls: (i) => (s.taken.includes(i) ? "is-good" : i === s.cur ? "is-on" : nodes[i].end ? "is-mark" : ""),
          move: (i) => !s.over && i > 0 && (s.stage === 0 ? `go:${i}` : s.mode !== "count" && `take:${i}`),
          note: (i) => (s.mode === "count" && i > 0 ? String(nodes[i].n) : ""),
        }) +
        chips({ Steps: s.pos, "A set would check": `${s.set.length} words` }) +
        (s.stage === 0 && !s.over ? picks([{ label: "No word starts like that", move: "dead" }]) : "") +
        (s.stage && s.mode === "count" && !s.over ? ask("count", "Words") : "")
      );
    },
    play(s, move) {
      const nodes = buildTrie(s.set);
      if (move === "dead") {
        const next = kid(nodes, s.cur, s.prefix[s.pos]);
        if (s.mode !== "absent" || next >= 0) return bad(`There is still an edge for '${s.prefix[s.pos] ?? "..."}' here. Keep walking.`);
        s.over = true;
        return { ok: true, say: `No '${s.prefix[s.pos]}' edge after '${s.prefix.slice(0, s.pos)}'. Nothing starts that way, after ${s.pos} steps.` };
      }
      if (move.startsWith("go:")) {
        const i = Number(move.slice(3));
        if (s.stage) return bad("You are already at the prefix node.");
        if (s.pos >= s.prefix.length) return bad("The prefix is spelled. You are on its node.");
        if (nodes[i].p !== s.cur) return bad("Take one edge at a time from the current node.");
        if (nodes[i].ch !== s.prefix[s.pos]) return bad(`That edge is '${nodes[i].ch}'. The next letter is '${s.prefix[s.pos]}'.`);
        s.cur = i;
        s.pos++;
        if (s.pos === s.prefix.length) {
          s.stage = 1;
          return { ok: true, say: s.mode === "count" ? "You're on the prefix node. It already knows its count." : `On the node for '${s.prefix}'. Every match lives below.` };
        }
        return { ok: true };
      }
      if (move.startsWith("count=")) {
        const v = num(move.split("=")[1]);
        if (Number.isNaN(v) || s.stage !== 1 || s.mode !== "count") return bad("Walk to the prefix node first.");
        const want = nodes[s.cur].n;
        if (v !== want) return bad(v < want ? "Too low. Each node counts the words passing through it." : "Too high. Read the number on the prefix node.");
        s.over = true;
        return { ok: true, say: `${want}, read off one node. No subtree visit.` };
      }
      const i = Number(move.slice(5));
      if (s.stage !== 1) return bad("Walk the prefix first.");
      if (s.taken.includes(i)) return bad("Already taken.");
      if (!nodes[i].end) return bad(`No word ends at '${wordAt(nodes, i)}'. Only flagged nodes are words.`);
      if (!under(nodes, s.cur).includes(i)) return bad(`'${wordAt(nodes, i)}' doesn't start with '${s.prefix}'. It is outside this subtree.`);
      s.taken.push(i);
      const left = under(nodes, s.cur).filter((k) => nodes[k].end).length - s.taken.length;
      if (!left) s.over = true;
      return { ok: true, say: left ? "" : `All ${s.taken.length} found, without touching any other branch.` };
    },
    best(s) {
      const nodes = buildTrie(s.set);
      if (s.stage === 0) {
        const next = kid(nodes, s.cur, s.prefix[s.pos]);
        return next < 0 ? "dead" : `go:${next}`;
      }
      if (s.mode === "count") return `count=${nodes[s.cur].n}`;
      return `take:${under(nodes, s.cur).find((k) => nodes[k].end && !s.taken.includes(k))}`;
    },
    hint: (s) => (s.stage ? "The flag marks where a word ends. The node's own flag counts too." : "Match one letter per edge."),
    done: (s) => s.over,
  };

  // ---- 5. Wildcards: branch only where the query says '.' ------------------------------
  const wild = {
    id: "wild",
    intro: {
      problem: "A pattern letter must match exactly, but a dot matches any one letter. The highlighted pattern letter is the one to match next.",
      job: "For each letter, pick every node it can reach. At the end, pick the nodes where a stored word ends.",
      why: "Autocomplete and word games use patterns like this, and a trie skips whole branches that cannot match.",
    },
    title: "Wildcards",
    goal: "Match the pattern. A `.` can be any letter.",
    takeaway: "A letter follows one edge. A `.` fans out into every child, and each branch carries on alone.",
    code: `def go(node, i):
    if i == len(pat): return node.is_end
    if pat[i] == '.':
        return any(go(c, i + 1) for c in node.children.values())
    return pat[i] in node.children and go(node.children[pat[i]], i + 1)`,
    rounds: 3,
    setup(rng, round) {
      const set = pick(rng, SETS);
      const q = [...pick(rng, set.filter((x) => x.length >= 3))];
      const dots = round === 0 ? [int(rng, 0, q.length - 1)] : shuffle(rng, q.map((_, i) => i)).slice(0, 2);
      dots.forEach((k) => (q[k] = "."));
      if (round === 2 && rng() < 0.5) {
        const k = q.findIndex((c, i) => c !== "." && i > 0);
        if (k > 0) q[k] = pick(rng, ["z", "x"]);
      }
      return { set, pattern: q.join(""), pos: 0, frontier: [0], chosen: [], over: false };
    },
    prompt: (s) => (s.pos < s.pattern.length ? `Pattern **${s.pattern}**. Pick every node the next letter can reach.` : "Pick the nodes where a word ends."),
    view(s) {
      const nodes = buildTrie(s.set);
      const cand = wildCand(nodes, s);
      return (
        cells([...s.pattern], { cls: (k) => (k < s.pos ? "is-dim" : k === s.pos ? "is-on" : "") }) +
        trieGraph(nodes, {
          cls: (i) => (s.chosen.includes(i) ? "is-on" : s.frontier.includes(i) ? "is-mark" : ""),
          move: (i) => !s.over && cand.includes(i) && `tog:${i}`,
        }) +
        (s.over ? "" : picks([{ label: s.pos < s.pattern.length ? "Next letter" : "Confirm words", move: "go" }]))
      );
    },
    play(s, move) {
      const nodes = buildTrie(s.set);
      if (move.startsWith("tog:")) {
        const i = Number(move.slice(4));
        s.chosen = s.chosen.includes(i) ? s.chosen.filter((x) => x !== i) : [...s.chosen, i];
        return { ok: true };
      }
      const want = wildWant(nodes, s);
      const missing = want.filter((i) => !s.chosen.includes(i));
      const extra = s.chosen.filter((i) => !want.includes(i));
      const ch = s.pattern[s.pos];
      if (extra.length) {
        if (s.pos >= s.pattern.length) return bad(`No word ends at '${wordAt(nodes, extra[0])}'. Only flagged nodes count.`);
        return bad(`'${nodes[extra[0]].ch}' doesn't match '${ch}'.`);
      }
      if (missing.length) {
        if (s.pos >= s.pattern.length) return bad("A word ends at a flagged node you haven't picked.");
        return bad(ch === "." ? "A `.` matches any letter, so every child stays alive." : `An edge for '${ch}' is still unpicked.`);
      }
      if (s.pos >= s.pattern.length) {
        s.over = true;
        return { ok: true, say: want.length ? `Matches: ${want.map((i) => wordAt(nodes, i)).join(", ")}.` : "No stored word fits." };
      }
      s.frontier = [...s.chosen].sort((a, b) => a - b);
      s.chosen = [];
      s.pos++;
      if (!s.frontier.length) {
        s.over = true;
        return { ok: true, say: "Every branch died on that letter. No match, and nothing else needed checking." };
      }
      return { ok: true, say: ch === "." ? `The dot opened ${s.frontier.length} branches.` : "" };
    },
    best(s) {
      const want = wildWant(buildTrie(s.set), s);
      const extra = s.chosen.find((i) => !want.includes(i));
      if (extra !== undefined) return `tog:${extra}`;
      const miss = want.find((i) => !s.chosen.includes(i));
      return miss !== undefined ? `tog:${miss}` : "go";
    },
    hint: () => "A letter follows one edge. A dot follows all of them.",
    done: (s) => s.over,
  };
  function wildCand(nodes, s) {
    return s.pos < s.pattern.length ? s.frontier.flatMap((f) => kidsOf(nodes, f)) : s.frontier;
  }
  function wildWant(nodes, s) {
    if (s.pos >= s.pattern.length) return s.frontier.filter((i) => nodes[i].end);
    return wildCand(nodes, s).filter((k) => s.pattern[s.pos] === "." || nodes[k].ch === s.pattern[s.pos]);
  }

  // ---- 6. Prune the board search ---------------------------------------------------------
  function plant(rng, nodes) {
    const order = nodes.map((n, i) => i).filter((i) => i > 0);
    const cell = {};
    const used = new Set();
    const around = (r, c) => [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && a < 3 && b >= 0 && b < 3);
    const all = Array.from({ length: 9 }, (_, k) => [Math.floor(k / 3), k % 3]);
    const go = (k) => {
      if (k === order.length) return true;
      const id = order[k];
      const p = nodes[id].p;
      for (const [r, c] of shuffle(rng, p === 0 ? all : around(...cell[p]))) {
        if (used.has(r * 3 + c)) continue;
        used.add(r * 3 + c);
        cell[id] = [r, c];
        if (go(k + 1)) return true;
        used.delete(r * 3 + c);
      }
      return false;
    };
    return go(0) ? cell : null;
  }
  const PRUNE = [["cat", "car", "cow"], ["ten", "tea", "toe"], ["dog", "dot", "den"], ["pin", "pit", "pan"], ["cat", "car", "cow", "cot"], ["ten", "tea", "toe", "tin"]];
  const neighbours = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  const pathText = (s) => s.path.map(([r, c]) => s.board[r][c]).join("");
  function trieNode(nodes, text) {
    let cur = 0;
    for (const ch of text) {
      cur = kid(nodes, cur, ch);
      if (cur < 0) return -1;
    }
    return cur;
  }
  // A route for `word` that starts with the cells already on the path.
  function route(s, word) {
    const [ok, rest] = [pathText(s) === word.slice(0, s.path.length), word.slice(s.path.length)];
    if (!ok || !rest) return null;
    const walk = (path, k) => {
      if (k === word.length) return path;
      const last = path[path.length - 1];
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) {
          if (s.board[r][c] !== word[k] || path.some(([a, b]) => a === r && b === c)) continue;
          if (last && !neighbours(last, [r, c])) continue;
          const found = walk([...path, [r, c]], k + 1);
          if (found) return found;
        }
      return null;
    };
    return walk(s.path, s.path.length);
  }
  const prune = {
    id: "prune",
    intro: {
      problem: "Spell words by clicking touching letters on the board, using no letter twice. The small trie shows which letter sequences start a listed word.",
      job: "Find every listed word before the step budget runs out. Back up from any path that leads nowhere.",
      why: "Searching a grid blindly explodes in size. A trie tells you where a path is already hopeless.",
    },
    title: "Prune the board",
    goal: "Find every word on the board within the step budget.",
    takeaway: "Walk the board and the trie together. When no word starts that way, back up: the whole branch is dead.",
    code: `def dfs(r, c, node):
    node = node.children.get(board[r][c])
    if node is None: return
    ...`,
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; ; tries++) {
        let words = pick(rng, PRUNE.filter((w) => w.length === [3, 3, 4][round]));
        if (round === 0) words = shuffle(rng, words).slice(0, 2);
        const nodes = buildTrie(words);
        const cell = plant(rng, nodes);
        if (!cell && tries < 100) continue;
        const board = Array.from({ length: 3 }, () => Array(3).fill(""));
        if (cell) Object.entries(cell).forEach(([id, [r, c]]) => (board[r][c] = nodes[id].ch));
        const letters = [...new Set([...words.join(""), ..."etaoin"])];
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (!board[r][c]) board[r][c] = pick(rng, letters);
        return { board, words, path: [], found: [], steps: 0, budget: nodes.length - 1 + 3 };
      }
    },
    prompt: () => "Click cells to spell a path. Words found turn green. Back up when a path leads nowhere.",
    view(s) {
      const nodes = buildTrie(s.words);
      const node = trieNode(nodes, pathText(s));
      return (
        cells(s.words, { cls: (i) => (s.found.includes(s.words[i]) ? "is-good" : "") }) +
        trieGraph(nodes, { cls: (i) => (i === node && s.path.length ? "is-on" : "") }) +
        grid(s.board, {
          move: (r, c) => `cell:${r},${c}`,
          cls: (r, c) => {
            const k = s.path.findIndex(([a, b]) => a === r && b === c);
            return k < 0 ? "" : k === s.path.length - 1 ? (node < 0 ? "is-bad" : "is-on") : "is-good";
          },
        }) +
        chips({ Path: pathText(s) || "-", Steps: `${s.steps} of ${s.budget}` }) +
        picks([{ label: "Back up", move: "back" }])
      );
    },
    play(s, move) {
      const nodes = buildTrie(s.words);
      if (move === "back") {
        if (!s.path.length) return bad("Nothing to back out of.");
        s.path.pop();
        return { ok: true };
      }
      const [r, c] = move.slice(5).split(",").map(Number);
      const last = s.path[s.path.length - 1];
      if (last && trieNode(nodes, pathText(s)) < 0) return bad(`No word starts with '${pathText(s)}'. Back up before you go on.`);
      if (s.path.some(([a, b]) => a === r && b === c)) return bad("A cell can be used once in a path.");
      if (last && !neighbours(last, [r, c])) return bad("The next letter must be right beside the last one.");
      s.steps++;
      s.path.push([r, c]);
      if (s.steps > s.budget) return { ok: false, reset: true, say: "Out of steps. Dead prefixes ate the budget: back up as soon as no word starts that way." };
      const text = pathText(s);
      const at = trieNode(nodes, text);
      if (at < 0) return { ok: true, say: `No word starts with '${text}'. Every longer path through here is dead.` };
      if (nodes[at].end && !s.found.includes(text)) {
        s.found.push(text);
        return { ok: true, say: `Found ${text}.` };
      }
      return { ok: true };
    },
    best(s) {
      const nodes = buildTrie(s.words);
      if (s.path.length && trieNode(nodes, pathText(s)) < 0) return "back";
      for (const w of s.words) {
        if (s.found.includes(w)) continue;
        const r = route(s, w);
        if (r) return `cell:${r[s.path.length][0]},${r[s.path.length][1]}`;
      }
      return "back";
    },
    hint: () => "Which neighbouring letter continues a path the trie has?",
    done: (s) => s.found.length === s.words.length,
  };

  LessonGames.add(10, {
    levels: [build, count, flag, walk, wild, prune],
    forge: [
      {
        completion: 0,
        brief: "Each node counts how many inserted words pass through it.",
        decoys: ["{}", "2", "len(node.children)"],
        takeaway: "The count lives on every node of the path. The prefix node already holds the answer.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "Only \"apple\" is inserted. What do `search(\"app\")` and `startsWith(\"app\")` return?",
        picks: ["True, True", "False, True", "False, False", "True, False"],
        answer: 1,
        why: "The path a-p-p exists, so startsWith is true. No word ends on the second p, so search is false.",
        miss: { 0: "search needs the end flag too.", 3: "If search finds it, startsWith must too." },
      },
      {
        check: 1,
        q: "50,000 words. 10,000 queries: how many start with this prefix?",
        picks: ["A hash set, checking each word with startswith", "A trie with a passing count on each node", "Two pointers from both ends", "A sliding window over the words"],
        answer: 1,
        why: "Walk the prefix, read the count: O(L) per query, instead of 50,000 checks.",
        miss: { 0: "That is 50,000 checks per query.", 2: "Words aren't a sorted range to squeeze." },
      },
      {
        check: 2,
        q: "Insert \"to\", \"tea\", \"ten\", \"i\", \"in\". How many nodes, root included?",
        picks: ["7", "8", "11", "10"],
        answer: 1,
        why: "root, t, to, te, tea, ten, i, in. Eleven letters, eight nodes: shared prefixes are stored once.",
        miss: { 2: "That counts letters, not distinct prefixes.", 0: "Don't forget the root." },
      },
      {
        check: 3,
        q: "A trie node keeps children in a dict. Average cost of `ch in node.children`?",
        picks: ["O(1): the dict hashes the letter", "O(26): it scans the alphabet", "O(L): it walks the word", "O(n): it checks every child"],
        answer: 0,
        why: "One hash lookup per letter, so a walk over L letters costs O(L).",
        miss: { 2: "L is the whole word. One lookup is one step.", 3: "A dict never scans its keys." },
      },
      {
        check: 4,
        q: "Why is Word Search II with a trie faster than one search per word?",
        picks: ["The trie sorts the board so letters line up", "A single DFS walks board and trie together and prunes dead ends", "Each single-word search runs faster once its word sits inside a trie", "The trie removes the need for any DFS over the board"],
        answer: 1,
        why: "Shared prefixes are explored once, and a missing edge prunes the whole branch.",
        miss: { 3: "You still search the board. The trie decides where to stop." },
      },
      {
        check: 5,
        q: "Which traversal lists all stored words alphabetically?",
        picks: ["Level order, left to right on each row", "Preorder, visiting children in sorted order", "Postorder, visiting children in any order", "Inorder, which lists left, node, right"],
        answer: 1,
        why: "\"car\" must come before \"card\", so record a node before its children. Sorted children give the order.",
        miss: { 0: "Level order lists all short words first.", 3: "Inorder only exists for binary trees." },
      },
    ],
  });
})();
