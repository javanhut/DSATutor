// Chapter 7, Linked Lists. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, esc, code } = LessonGames.kit;
  const { box, bin } = LessonGames.kit;

  const NIL = -1;
  const W = 440;
  const R = 17;
  const get = (o, id) => (typeof o === "function" ? o(id) : o[id]);

  // ---- Drawing: nodes in a row with curved arrows -----------------------------
  // next arrows run above the row when they point right and below when they
  // point left; prev arrows are dashed. A pointer to nothing ends in a stub.
  function chain({ order, label, next, prev, tags = {}, cls = {}, edgeCls = {}, move, top = 52, bottom = 0, lines = 2 }) {
    const n = order.length;
    const sp = Math.min(80, (W - 84) / Math.max(1, n));
    const x0 = W / 2 - (sp * (n - 1)) / 2;
    const y = top + R;
    const xs = {};
    order.forEach((id, i) => (xs[id] = x0 + i * sp));
    const colour = (c) => (c === "is-bad" ? "var(--error)" : c === "is-new" ? "var(--accent)" : c === "is-good" ? "var(--accent-2)" : "var(--text-dim)");
    const f = (v) => Math.round(v * 10) / 10;
    function arc(from, to, kind, c) {
      const above = xs[to] >= xs[from];
      const sign = above ? -1 : 1;
      const yy = y + sign * 15;
      const dir = kind === "prev" ? -1 : 1;
      const [xa, xb] = from === to ? [xs[from] - 8, xs[from] + 8] : [xs[from] + 5 * dir, xs[to] - 5 * dir];
      const hops = Math.abs(xs[to] - xs[from]) / sp;
      const room = above ? top - 10 : bottom - 8;
      const h = from === to ? 30 : Math.max(10, Math.min(room, 14 + 9 * hops)) - (kind === "prev" ? 6 : 0);
      const cx = (xa + xb) / 2;
      const cy = yy + sign * h * 2;
      const [tx, ty] = [xb - cx, yy - cy];
      const len = Math.hypot(tx, ty) || 1;
      const [ux, uy] = [tx / len, ty / len];
      const head = `${f(xb)},${f(yy)} ${f(xb - ux * 9 - uy * 4.5)},${f(yy - uy * 9 + ux * 4.5)} ${f(xb - ux * 9 + uy * 4.5)},${f(yy - uy * 9 - ux * 4.5)}`;
      const dash = kind === "prev" ? "stroke-dasharray:6 4;" : "";
      return `<path d="M${f(xa)} ${f(yy)} Q${f(cx)} ${f(cy)} ${f(xb)} ${f(yy)}" style="fill:none;stroke:${colour(c)};stroke-width:${c ? 3.5 : 2.5};${dash}"/><polygon points="${head}" style="fill:${colour(c)}"/>`;
    }
    let svg = "";
    for (const id of order) {
      const t = get(next, id);
      if (t === NIL) svg += `<line x1="${f(xs[id] + R)}" y1="${y}" x2="${f(xs[id] + R + 12)}" y2="${y}" style="stroke:${colour(edgeCls[`${id}n`])};stroke-width:2.5"/><text x="${f(xs[id] + R + 21)}" y="${y}" style="fill:var(--text-dim)">∅</text>`;
      else if (t !== undefined && xs[t] !== undefined) svg += arc(id, t, "next", edgeCls[`${id}n`]);
      if (prev) {
        const p = get(prev, id);
        if (p !== NIL && p !== undefined && xs[p] !== undefined) svg += arc(id, p, "prev", edgeCls[`${id}p`]);
      }
    }
    for (const id of order) {
      const live = move && move(id);
      const note = tags[id] || [];
      svg += `<g class="g-node ${esc(cls[id] || "")}"${live ? ` data-move="${esc(live)}" tabindex="0" role="button" aria-label="node ${esc(get(label, id))}"` : ""}><circle cx="${f(xs[id])}" cy="${y}" r="${R}"/><text x="${f(xs[id])}" y="${y}">${esc(get(label, id))}</text>${note.map((t, k) => `<text class="g-note" x="${f(xs[id])}" y="${y + R + bottom + 16 + k * 15}">${esc(t)}</text>`).join("")}</g>`;
    }
    const H = y + R + bottom + 14 + lines * 15 + 4;
    return `<div class="g-scroll"><svg class="g-graph" style="min-width:0" viewBox="0 0 ${W} ${H}">${svg}</svg></div>`;
  }

  // ---- A tiny pointer machine -----------------------------------------------
  // pm: {next: [], prev: [], vars: {name: id}, label: []}. A statement assigns
  // a variable or a pointer. Statements that would lose nodes, make a loop or
  // crash are refused, and the damage is drawn as a ghost.
  const clone = (x) => JSON.parse(JSON.stringify(x));
  function walk(pm, from) {
    const seen = [];
    let cur = from;
    while (cur !== NIL && seen.length <= pm.next.length) {
      seen.push(cur);
      cur = pm.next[cur];
    }
    return { seen, cyc: cur !== NIL };
  }
  function reach(pm, roots) {
    const set = new Set();
    let cyc = false;
    for (const r of roots) {
      if (r === NIL) continue;
      const w = walk(pm, r);
      w.seen.forEach((i) => set.add(i));
      cyc = cyc || w.cyc;
    }
    return { set, cyc };
  }
  function resolve(pm, path) {
    let cur = pm.vars[path[0]];
    for (let k = 1; k < path.length; k++) {
      if (cur === NIL) return { err: `\`${path.slice(0, k).join(".")}\` is None` };
      cur = pm[path[k]][cur];
    }
    return { id: cur };
  }
  function exec(pm, stmt) {
    const out = clone(pm);
    out.changed = null;
    let val = NIL;
    if (stmt.rhs) {
      const r = resolve(out, stmt.rhs);
      if (r.err) return r;
      val = r.id;
    }
    if (stmt.lhs.length === 1) out.vars[stmt.lhs[0]] = val;
    else {
      const o = resolve(out, stmt.lhs.slice(0, -1));
      if (o.err) return o;
      if (o.id === NIL) return { err: `\`${stmt.lhs.slice(0, -1).join(".")}\` is None` };
      const field = stmt.lhs[stmt.lhs.length - 1];
      out[field][o.id] = val;
      out.changed = { id: o.id, field: field === "next" ? "n" : "p" };
    }
    return { pm: out };
  }
  function damage(before, after, rules) {
    const b = reach(before, rules.roots.map((r) => before.vars[r]));
    const a = reach(after, rules.roots.map((r) => after.vars[r]));
    const skip = rules.ignore ? after.vars[rules.ignore] : NIL;
    const lost = [...b.set].filter((i) => !a.set.has(i) && i !== skip);
    const self = after.next.findIndex((t, i) => t === i && before.next[i] !== i);
    const selfPrev = after.prev.findIndex((t, i) => t === i && before.prev[i] !== i);
    return { lost, self: self >= 0 ? self : selfPrev, cyc: a.cyc && !b.cyc };
  }
  const names = (pm, ids) => ids.map((i) => `\`${pm.label[i]}\``).join(", ");
  function damageText(after, d) {
    if (d.lost.length) return `${names(after, d.lost)} would be lost: nothing leads to ${d.lost.length > 1 ? "them" : "it"} any more.`;
    if (d.self >= 0) return `\`${after.label[d.self]}\` would point at itself.`;
    if (d.cyc) return "That makes a loop. The walk would never end.";
    return "";
  }
  // One attempted statement. Returns {ok, say}; refused ones leave a ghost.
  function attempt(s, k, rules, guard) {
    s.ghost = null;
    s.lost = [];
    const stmt = s.palette[k];
    if (!stmt) return { ok: false, say: "Pick a statement." };
    const r = exec(s.pm, stmt);
    if (r.err) return { ok: false, say: `${r.err}. That would crash.` };
    const d = damage(s.pm, r.pm, rules);
    const text = damageText(r.pm, d);
    const refuse = (say) => {
      s.ghost = r.pm;
      s.lost = d.lost;
      return { ok: false, say };
    };
    if (text) return refuse(text);
    const pre = guard && guard(s, stmt);
    if (pre) return { ok: false, say: pre };
    if (stmt.decoy) return refuse(stmt.decoy);
    s.pm = r.pm;
    return { ok: true, say: stmt.did || "" };
  }
  const show = (s) => s.ghost || s.pm;
  const pmTags = (pm, mapping) => {
    const tags = {};
    for (const [v, text] of Object.entries(mapping)) {
      const id = pm.vars[v];
      if (id !== undefined && id !== NIL) (tags[id] = tags[id] || []).push(text);
    }
    return tags;
  };
  const stmtPicks = (s) => picks(s.palette.map((p, k) => ({ label: p.text, move: `stmt:${k}`, code: true })));
  const edgeMarks = (s) => {
    const st = show(s);
    return st.changed ? { [`${st.changed.id}${st.changed.field}`]: s.ghost ? "is-bad" : "is-new" } : {};
  };
  const paletteIndex = (s, id) => s.palette.findIndex((p) => p.id === id);

  // ---- 1. Reverse: save, rewire, advance -------------------------------------
  const REVERSE = [
    { id: "save", text: "nxt = curr.next", lhs: ["nxt"], rhs: ["curr", "next"], did: "Saved. The rest of the list is safe." },
    { id: "flip", text: "curr.next = prev", lhs: ["curr", "next"], rhs: ["prev"], did: "Flipped: it points back now." },
    { id: "prev", text: "prev = curr", lhs: ["prev"], rhs: ["curr"], did: "`prev` now heads the reversed part." },
    { id: "curr", text: "curr = nxt", lhs: ["curr"], rhs: ["nxt"], did: "On to the next node." },
    { id: "cut", text: "curr.next = None", lhs: ["curr", "next"], rhs: null, did: "It points nowhere now." },
    { id: "walk", text: "curr = curr.next", lhs: ["curr"], rhs: ["curr", "next"], decoy: "Once flipped, `curr.next` points backwards. Walking it re-enters the reversed part." },
  ];
  const reverseRules = { roots: ["prev", "curr", "nxt"] };
  function reverseNeed(s) {
    const { vars, next } = s.pm;
    const c = vars.curr;
    if (c === NIL) return null;
    const original = c + 1 < next.length ? c + 1 : NIL;
    if (vars.nxt !== original) return "save";
    if (vars.prev === c) return "curr";
    return next[c] !== vars.prev ? "flip" : "prev";
  }
  const reverse = {
    id: "reverse",
    intro: {
      problem: "A linked list is a chain of nodes, each with a pointer to the next. Three variables, `prev`, `curr` and `nxt`, point at nodes as you turn the pointers around.",
      job: "Pick one statement at a time. Overwrite a pointer before saving what it pointed to and nodes get lost.",
      why: "Rewiring reverses a list of any length with no extra memory.",
    },
    title: "Reverse the line",
    goal: "Turn the list around one pointer at a time without losing a node.",
    takeaway: "Save what you are about to overwrite, then rewire, then advance. Every node always stays reachable.",
    code: `prev, curr = None, head
while curr:
    nxt = curr.next      # save
    curr.next = prev     # rewire
    prev, curr = curr, nxt   # advance
return prev`,
    rounds: 3,
    setup(rng, round) {
      const n = [3, 4, 5][round];
      const k = round; // nodes already flipped
      const next = Array.from({ length: n }, (_, i) => (i < k ? i - 1 : i + 1 < n ? i + 1 : NIL));
      const label = distinct(rng, n, 1, 9).map(String);
      return {
        pm: { next, prev: Array(n).fill(NIL), label, vars: { prev: k ? k - 1 : NIL, curr: k, nxt: k ? k : NIL }, changed: null },
        palette: shuffle(rng, REVERSE),
        ghost: null,
        lost: [],
      };
    },
    prompt: (s) => (s.pm.vars.curr === NIL ? "Every node is flipped. `prev` is the new head." : "Reverse the list. Pick the next statement. Nothing may be lost."),
    view(s) {
      const st = show(s);
      const n = st.next.length;
      const name = (id) => (id === NIL ? "None" : st.label[id]);
      return (
        chain({
          order: Array.from({ length: n }, (_, i) => i),
          label: st.label,
          next: st.next,
          tags: pmTags(st, { prev: "prev", curr: "curr", nxt: "nxt" }),
          cls: Object.fromEntries(s.lost.map((i) => [i, "is-bad"]).concat([[st.vars.curr, "is-on"]].filter(([i]) => i !== NIL && !s.lost.includes(i)))),
          edgeCls: edgeMarks(s),
          bottom: 40,
          lines: 3,
        }) +
        chips({ prev: name(st.vars.prev), curr: name(st.vars.curr), nxt: name(st.vars.nxt) }) +
        stmtPicks(s)
      );
    },
    play(s, move) {
      return attempt(s, Number(move.split(":")[1]), reverseRules, (st, stmt) => {
        const { vars, next } = st.pm;
        if (stmt.id === "save" && vars.curr !== NIL && next[vars.curr] !== (vars.curr + 1 < next.length ? vars.curr + 1 : NIL))
          return "`curr.next` already points back. Saving it now would lose the way forward.";
        if (stmt.id === "cut" && vars.prev !== NIL) return "That cuts the reversed part off. This node must point back at `prev`.";
        if ((stmt.id === "flip" || stmt.id === "cut") && vars.curr !== NIL && next[vars.curr] !== vars.prev && vars.nxt !== next[vars.curr])
          return "Save `curr.next` into `nxt` first. After the flip nothing leads on, even from the last node.";
        if (stmt.id === "prev" && vars.curr !== NIL && next[vars.curr] !== vars.prev)
          return `\`${st.pm.label[vars.curr]}\` still points forward. \`prev\` must only lead through flipped nodes.`;
        return "";
      });
    },
    best: (s) => `stmt:${paletteIndex(s, reverseNeed(s))}`,
    hint: () => "Never overwrite a pointer before you hold what it points to.",
    done(s) {
      const { vars } = s.pm;
      return vars.curr === NIL && walk(s.pm, vars.prev).seen.length === s.pm.next.length;
    },
  };

  // ---- 2. Dummy head: delete every match --------------------------------------
  const DUMMY = 99;
  const dummyDel = {
    id: "dummy",
    intro: {
      problem: "Delete every target node from a linked list, even when it sits first. Nothing points at the first node, so `prev.next` has no `prev` to rewire.",
      job: "Step along with `prev` and `curr`. Delete targets, skip keepers, then return the start. A dummy is a spare node you may add before the head.",
      why: "Front deletions are where list code usually breaks. One clean pattern removes that bug.",
    },
    title: "Dummy head",
    goal: "Delete every node holding the target, even at the front.",
    takeaway: "The dummy gives the head a predecessor. Then one move deletes anywhere, and you return `dummy.next`.",
    code: `dummy = ListNode(0, head)
prev, curr = dummy, head
while curr:
    if curr.val == val:
        prev.next = curr.next
    else:
        prev = curr
    curr = curr.next
return dummy.next`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 5, 6][round];
      const target = int(rng, 1, 9);
      const marks = round === 0 ? [int(rng, 1, 3)] : round === 1 ? [0, int(rng, 2, 4)] : [0, 1, 4];
      const others = distinct(rng, 9, 1, 9).filter((v) => v !== target);
      let k = 0;
      const list = Array.from({ length: n }, (_, i) => ({ id: i, v: marks.includes(i) ? target : others[k++] }));
      return { list, target, c: 0, p: NIL, dummy: false, steps: 0, headGone: false, ret: false };
    },
    prompt: (s) => (s.c < s.list.length ? `Delete every **${s.target}**. Move \`curr\` along the list.` : "The walk is over. What do you return?"),
    view(s) {
      const ids = (s.dummy ? [DUMMY] : []).concat(s.list.map((x) => x.id));
      const nextOf = (id) => {
        const i = ids.indexOf(id);
        return i + 1 < ids.length ? ids[i + 1] : NIL;
      };
      const val = (id) => (id === DUMMY ? "D" : s.list.find((x) => x.id === id).v);
      const tags = {};
      const put = (id, t) => id !== undefined && (tags[id] = [...(tags[id] || []), t]);
      if (s.p !== NIL) put(s.list[s.p].id, "prev");
      else if (s.dummy) put(DUMMY, "prev");
      if (s.c < s.list.length) put(s.list[s.c].id, "curr");
      if (!s.dummy && s.list.length) put(s.list[0].id, "head");
      const end = s.c >= s.list.length;
      return (
        chain({
          order: ids,
          label: val,
          next: nextOf,
          tags,
          cls: Object.fromEntries(ids.map((id) => [id, id === DUMMY ? "is-mark" : s.list[s.c] && id === s.list[s.c].id ? "is-on" : ""])),
          lines: 2,
        }) +
        (end
          ? picks([
              { label: "return head", move: "ret:head", code: true },
              { label: "return dummy.next", move: "ret:dummy", code: true },
            ])
          : picks([
              { label: "Add a dummy before the head", move: "dummy" },
              { label: "prev.next = curr.next", move: "skip", code: true },
              { label: "head = head.next", move: "head", code: true },
              { label: "prev = curr, move on", move: "advance", code: true },
            ]))
      );
    },
    play(s, move) {
      const hit = s.c < s.list.length && s.list[s.c].v === s.target;
      const hasPrev = s.p !== NIL || s.dummy;
      if (move === "dummy") {
        if (s.dummy) return { ok: false, say: "The dummy is already there." };
        if (s.steps) return { ok: false, say: "Too late: the walk has started. Add it before the first step." };
        s.dummy = true;
        return { ok: true, say: "Now even the first node has a node before it." };
      }
      if (move.startsWith("ret:")) {
        const dummyOk = move === "ret:dummy" && s.dummy;
        const headOk = move === "ret:head" && (!s.dummy || !s.headGone);
        if (move === "ret:dummy" && !s.dummy) return { ok: false, say: "There is no dummy node to return from." };
        if (!dummyOk && !headOk) return { ok: false, say: "`head` still points at a deleted node. The dummy always leads to the real head." };
        s.ret = true;
        return { ok: true, say: dummyOk ? "`dummy.next` is right even if the head was deleted." : "Done. The head was never deleted, so `head` is right." };
      }
      if (s.c >= s.list.length) return { ok: false, say: "The walk is over." };
      if (move === "skip") {
        if (!hit) return { ok: false, say: `\`${s.list[s.c].v}\` is a keeper. Deleting it loses data.` };
        if (!hasPrev) return { ok: false, say: "`prev` is None: there is no node to rewire." };
        if (s.p === NIL && s.dummy && s.list[s.c].id === 0) s.headGone = true;
        s.list.splice(s.c, 1);
        s.steps++;
        return { ok: true, say: "Deleted. `prev` stays: the next node may be junk too." };
      }
      if (move === "head") {
        if (!hit) return { ok: false, say: `\`${s.list[s.c].v}\` is a keeper.` };
        if (hasPrev) return { ok: false, say: "That would drop the first node, not this one. Use `prev.next`." };
        s.list.splice(0, 1);
        s.steps++;
        return { ok: true, say: "That worked, but it is a special case. A dummy makes it the same move as any other." };
      }
      if (hit) return { ok: false, say: `\`${s.target}\` stays in the list if you walk past it. Delete it.` };
      s.p = s.c;
      s.c++;
      s.steps++;
      return { ok: true };
    },
    best(s) {
      if (s.c >= s.list.length) return s.dummy ? "ret:dummy" : "ret:head";
      if (!s.steps && !s.dummy) return "dummy";
      if (s.list[s.c].v !== s.target) return "advance";
      return s.p !== NIL || s.dummy ? "skip" : "head";
    },
    hint: () => "A dummy before the head makes every delete look the same.",
    done: (s) => s.ret,
  };

  // ---- 3. Merge behind a dummy --------------------------------------------------
  const merge = {
    id: "merge",
    intro: {
      problem: "Two sorted linked lists, A and B, must become one sorted list. You build it behind a spare node called D, with `tail` marking the last node built.",
      job: "Attach the smaller front node each time. When everything is attached, choose what to return.",
      why: "Merging is the heart of merge sort, and the spare node means no special first case.",
    },
    title: "Merge behind a dummy",
    goal: "Build one sorted list from two, starting from a dummy.",
    takeaway: "A dummy and a `tail` pointer start the new list with no special case. Return `dummy.next`.",
    code: `dummy = tail = ListNode(0)
while a and b:
    if a.val <= b.val: tail.next, a = a, a.next
    else: tail.next, b = b, b.next
    tail = tail.next
tail.next = a or b
return dummy.next`,
    rounds: 3,
    setup(rng, round) {
      const [na, nb] = [[3, 3], [4, 3], [4, 4]][round];
      const sortedPick = (n) => distinct(rng, n, 1, 9).sort((x, y) => x - y);
      for (;;) {
        const a = sortedPick(na);
        const b = sortedPick(nb);
        const ties = a.filter((v) => b.includes(v)).length;
        if (a[0] !== b[0] && (round < 2 || ties)) return { a, b, out: [], ret: false };
      }
    },
    prompt: (s) => (s.a.length || s.b.length ? "Attach one front node at a time. Which goes next?" : "Everything is attached. What do you return?"),
    view(s) {
      const ids = [0, ...s.out.map((_, i) => i + 1)];
      const end = !s.a.length && !s.b.length;
      return (
        cells(s.a.length ? s.a : [""], { label: "A", cls: (i) => (s.a.length ? (i === 0 ? "is-on" : "") : "is-dim"), move: (i) => s.a.length && i === 0 && "take:A" }) +
        cells(s.b.length ? s.b : [""], { label: "B", cls: (i) => (s.b.length ? (i === 0 ? "is-on" : "") : "is-dim"), move: (i) => s.b.length && i === 0 && "take:B" }) +
        chain({
          order: ids,
          label: (id) => (id ? s.out[id - 1] : "D"),
          next: (id) => (id < s.out.length ? id + 1 : NIL),
          tags: { [s.out.length]: ["tail"], 0: s.out.length ? [] : ["tail"] },
          cls: { 0: "is-mark" },
          lines: 1,
          top: 34,
        }) +
        (end
          ? picks([
              { label: "return dummy.next", move: "ret:next", code: true },
              { label: "return dummy", move: "ret:dummy", code: true },
              { label: "return tail", move: "ret:tail", code: true },
            ])
          : "")
      );
    },
    play(s, move) {
      if (move.startsWith("ret:")) {
        if (s.a.length || s.b.length) return { ok: false, say: "Attach everything first." };
        if (move === "ret:dummy") return { ok: false, say: "That includes the dummy node, with its junk value, at the front." };
        if (move === "ret:tail") return { ok: false, say: "`tail` is only the last node. The list starts after the dummy." };
        s.ret = true;
        return { ok: true, say: "`dummy.next` is the real head, whatever came first." };
      }
      const from = move.split(":")[1] === "A" ? s.a : s.b;
      const other = from === s.a ? s.b : s.a;
      if (!from.length) return { ok: false, say: `That list is empty.` };
      if (other.length && other[0] < from[0]) return { ok: false, say: `\`${from[0]}\` is bigger than \`${other[0]}\`. The result would go out of order.` };
      s.out.push(from.shift());
      return { ok: true, say: "Attached. `tail` moves onto it." };
    },
    best(s) {
      if (!s.a.length && !s.b.length) return "ret:next";
      return s.a.length && (!s.b.length || s.a[0] <= s.b[0]) ? "take:A" : "take:B";
    },
    hint: () => "Compare the two front nodes. The smaller one goes next.",
    done: (s) => s.ret,
  };

  // ---- 4. Slow and fast: the middle ----------------------------------------------
  const GUARDS = [
    { text: "while fast and fast.next:", fast: true, next: true },
    { text: "while fast.next:", fast: false, next: true },
    { text: "while fast:", fast: true, next: false },
  ];
  // What the loop test does where `fast` stands: crash, go on, or stop.
  function guardTest(s) {
    const total = s.n + s.off;
    const g = GUARDS[s.guard];
    if (s.fast >= total) return g.fast ? "stop" : "crash-none";
    const hasNext = s.fast + 1 < total;
    if (g.next && !hasNext) return "stop";
    return hasNext ? "go" : "crash-next";
  }
  const CRASH = {
    "crash-none": "`fast` is None, so the test `fast.next` crashes.",
    "crash-next": "`fast.next` is None, so `fast.next.next` crashes.",
  };
  const runners = {
    id: "middle",
    intro: {
      problem: "You can't tell how long a linked list is without walking it. Two runners start at the front: `slow` steps one node at a time, `fast` steps two.",
      job: "Pick the loop test that never crashes. Step the runners until the test fails, then act. The last round deletes the middle.",
      why: "You find the middle in one pass with two variables and no counting.",
    },
    title: "Fast and slow",
    goal: "Find the middle of a list without counting it.",
    takeaway: "Fast covers twice the ground. When it can't hop, slow stands on the middle. Test `fast` and `fast.next`, or the hop can crash.",
    code: `slow = fast = head
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
return slow`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 6, 7][round];
      const off = round === 2 ? 1 : 0;
      return { n, off, vals: distinct(rng, n, 1, 9), slow: 0, fast: off, done: false, guard: null, gone: undefined };
    },
    prompt: (s) => (s.guard === null ? "Pick the loop test. A wrong one can crash." : s.off ? "Delete the middle node. You can only rewire from the node before it." : "Step both runners. Stop when the loop test fails."),
    view(s) {
      const total = s.n + s.off;
      const ids = Array.from({ length: total + 1 }, (_, i) => i).filter((i) => i !== s.gone);
      const tags = {};
      const put = (i, t) => (tags[i] = [...(tags[i] || []), t]);
      put(s.slow, "slow");
      put(s.fast, "fast");
      const test = s.guard === null ? "____" : GUARDS[s.guard].text.slice(0, -1);
      return (
        code(`slow = ${s.off ? "dummy" : "head"}\nfast = head\n${test}:\n    slow = slow.next\n    fast = fast.next.next`, { hi: [3] }) +
        chain({
          order: ids,
          label: (i) => (i === total ? "∅" : s.off && i === 0 ? "D" : s.vals[i - s.off]),
          next: (i) => (i === total ? NIL : i + 1 === s.gone ? i + 2 : i + 1),
          tags,
          cls: Object.fromEntries(ids.map((i) => [i, i === total ? "is-dim" : s.off && i === 0 ? "is-mark" : i === s.slow ? "is-on" : ""])),
        }) +
        (s.guard === null
          ? picks(GUARDS.map((g, k) => ({ label: g.text, move: `guard:${k}`, code: true })))
          : picks([
              { label: "Run one more loop", move: "step" },
              s.off ? { label: "slow.next = slow.next.next", move: "cut", code: true } : { label: "The loop ended: slow is the middle", move: "stop" },
            ]))
      );
    },
    play(s, move) {
      if (move.startsWith("guard:")) {
        s.guard = Number(move.slice(6));
        return { ok: true, say: "Now step the runners." };
      }
      if (s.guard === null) return { ok: false, say: "Pick the loop test first." };
      const test = guardTest(s);
      if (CRASH[test]) return { ok: false, reset: true, say: CRASH[test] };
      if (move === "step") {
        if (test === "stop") return { ok: false, say: "The loop test is false, so the loop is over. Act now." };
        s.slow += 1;
        s.fast += 2;
        return { ok: true };
      }
      if (test === "go") return { ok: false, say: "The loop test is still true. `fast` can hop, so the middle is further on." };
      if (move === "stop") {
        s.done = true;
        return { ok: true, say: s.n % 2 ? "Odd length: the exact middle." : "Even length: the second of the two middles." };
      }
      s.gone = s.slow + 1;
      s.done = true;
      return { ok: true, say: "`slow` stopped on the node before the middle, so the middle is unlinked." };
    },
    best(s) {
      if (s.guard === null) return "guard:0";
      const test = guardTest(s);
      return test === "go" ? "step" : s.off ? "cut" : "stop";
    },
    hint: (s) => (s.guard === null ? "What if `fast` lands on None, or on the last node?" : "Can `fast` still hop twice from where it stands?"),
    done: (s) => s.done,
  };

  // ---- 5. A loop? ------------------------------------------------------------------
  const cycleLevel = {
    id: "cycle",
    intro: {
      problem: "A linked list might loop back on itself, so walking it never ends. You see a node's pointer only after a runner has stood on it or hopped over it.",
      job: "Step `slow` one node and `fast` two. Say the same node when they meet, or no loop when `fast` falls off the end.",
      why: "Detecting a loop in O(n) time and O(1) memory prevents endless loops in real programs.",
    },
    title: "Lap the runner",
    goal: "Tell whether the list loops back on itself.",
    takeaway: "On a loop `fast` gains one node per step, so it must land on `slow`. Compare nodes, not values.",
    code: `slow = fast = head
while fast and fast.next:
    slow = slow.next
    fast = fast.next.next
    if slow is fast: return True
return False`,
    rounds: 3,
    setup(rng, round) {
      const n = [6, 6, 7][round];
      const back = round === 1 ? NIL : int(rng, 1, 3);
      const vals = round === 2 ? Array.from({ length: n }, () => int(rng, 1, 2)) : distinct(rng, n, 1, 9);
      return { n, vals, back, slow: 0, fast: 0, steps: 0, verdict: false, seen: [0] };
    },
    prompt: () => "Move the runners. Decide: does this list loop, or does it end?",
    view(s) {
      const real = (i) => (i === s.n ? NIL : i === s.n - 1 ? (s.back === NIL ? s.n : s.back) : i + 1);
      // Runners only learn about the nodes they have stood on or hopped over.
      const nxt = (i) => (s.seen.includes(i) ? real(i) : undefined);
      const ids = Array.from({ length: s.n }, (_, i) => i).concat(s.back === NIL && s.seen.includes(s.n) ? [s.n] : []);
      const tags = {};
      const put = (i, t) => (tags[i] = [...(tags[i] || []), t]);
      put(s.slow, "slow");
      put(s.fast, "fast");
      return (
        chain({
          order: ids,
          label: (i) => (i === s.n ? "∅" : s.vals[i]),
          next: nxt,
          tags,
          cls: { [s.n]: "is-dim" },
          bottom: 60,
        }) +
        picks([
          { label: "Step: slow 1, fast 2", move: "step" },
          { label: "They are the same node: a loop", move: "meet" },
          { label: "`fast` fell off the end: no loop", move: "end" },
        ])
      );
    },
    play(s, move) {
      const nxt = (i) => (i === s.n ? s.n : i === s.n - 1 ? (s.back === NIL ? s.n : s.back) : i + 1);
      const can = s.fast !== s.n && nxt(s.fast) !== s.n;
      if (move === "step") {
        if (!can) return { ok: false, say: "`fast` can't hop: `fast.next` is None. Stop and decide." };
        const hop = nxt(s.fast);
        s.slow = nxt(s.slow);
        s.fast = nxt(hop);
        s.seen.push(hop, s.slow, s.fast);
        s.steps++;
        return { ok: true };
      }
      if (move === "meet") {
        if (!s.steps) return { ok: false, say: "They start on the same node. Move first." };
        if (s.slow !== s.fast) {
          const same = s.vals[s.slow] === s.vals[s.fast];
          return { ok: false, say: same ? "Same number, different nodes. Compare nodes, not values." : "They stand on different nodes." };
        }
        s.verdict = true;
        return { ok: true, say: "Same node: `fast` lapped `slow`. It must be a loop." };
      }
      if (can) return { ok: false, say: "`fast` can still hop. Keep stepping." };
      s.verdict = true;
      return { ok: true, say: "`fast` reached the end, so the list is finite." };
    },
    best(s) {
      const nxt = (i) => (i === s.n ? s.n : i === s.n - 1 ? (s.back === NIL ? s.n : s.back) : i + 1);
      if (s.steps && s.slow === s.fast) return "meet";
      return s.fast !== s.n && nxt(s.fast) !== s.n ? "step" : "end";
    },
    hint: () => "Meeting means the same node. Falling off the end means no loop.",
    done: (s) => s.verdict,
  };

  // ---- 6. The gap: n-th from the end -------------------------------------------------
  const ord = (k) => ["", "last", "2nd from the end", "3rd from the end"][k] || `${k}th from the end`;
  const gap = {
    id: "gap",
    intro: {
      problem: "Delete a node counted from the end of a linked list, without counting the list. `lead` and `trail` both start on the spare node D.",
      job: "Move `lead` alone, or both together. Cut only once `lead` has fallen off the end.",
      why: "A fixed gap finds the n-th from the end in one pass, with no length.",
    },
    title: "Keep a gap",
    goal: "Delete the n-th node from the end in a single pass.",
    takeaway: "Start `lead` ahead and walk both together. When `lead` falls off, `trail` is just before the target.",
    code: `dummy = ListNode(0, head)
lead = trail = dummy
for _ in range(n + 1): lead = lead.next
while lead:
    lead, trail = lead.next, trail.next
trail.next = trail.next.next`,
    rounds: 3,
    setup(rng, round) {
      const N = [5, 6, 5][round];
      const nth = [2, 3, 1][round];
      return { N, nth, vals: distinct(rng, N, 1, 9), lead: 0, trail: 0, gone: NIL, cut: false };
    },
    prompt: (s) => `Delete the **${ord(s.nth)}** node. Never count the list: cut only after \`lead\` falls off the end.`,
    view(s) {
      const end = s.N + 1;
      const ids = Array.from({ length: s.N + 2 }, (_, i) => i).filter((i) => i !== s.gone);
      const tags = {};
      const put = (i, t) => (tags[i] = [...(tags[i] || []), t]);
      put(s.lead, "lead");
      put(s.trail, "trail");
      return (
        chain({
          order: ids,
          label: (i) => (i === end ? "∅" : i === 0 ? "D" : s.vals[i - 1]),
          next: (i) => (i === end ? NIL : i + 1 === s.gone ? i + 2 : i + 1),
          tags,
          cls: Object.fromEntries(ids.map((i) => [i, i === end ? "is-dim" : i === 0 ? "is-mark" : ""])),
        }) +
        picks([
          { label: "lead moves", move: "lead", code: true },
          { label: "both move", move: "both", code: true },
          { label: "trail.next = trail.next.next", move: "cut", code: true },
        ])
      );
    },
    play(s, move) {
      const end = s.N + 1;
      if (move === "cut") {
        if (s.lead !== end) return { ok: false, say: "`lead` hasn't fallen off the end. You'd be guessing the length." };
        const t = s.trail + 1;
        if (t === end) return { ok: false, say: "`trail.next` is None: there is nothing to delete." };
        if (t !== s.N - s.nth + 1) return { ok: false, say: `That deletes \`${s.vals[t - 1]}\`, the ${ord(s.N - t + 1)}.` };
        s.gone = t;
        s.cut = true;
        return { ok: true, say: "Gone. The gap kept `trail` exactly one node before it." };
      }
      if (s.lead === end) return { ok: false, say: "`lead` is None already. It can't move." };
      if (move === "lead" && s.lead - s.trail >= s.nth + 1) return { ok: false, say: "Too far ahead. `trail` only follows `lead`, so it would stop before the wrong node." };
      if (move === "both" && s.nth + 1 - (s.lead - s.trail) > end - (s.lead + 1)) return { ok: false, say: "Open the gap first. Moving both now, `trail` would pass the node you need to stop before." };
      s.lead++;
      if (move === "both") s.trail++;
      return { ok: true };
    },
    best(s) {
      if (s.lead === s.N + 1) return "cut";
      return s.lead - s.trail < s.nth + 1 ? "lead" : "both";
    },
    hint: () => "How far ahead of `trail` must `lead` be?",
    done: (s) => s.cut,
  };

  // ---- 7. Doubly linked list, as an LRU cache ----------------------------------------
  const P = {
    u1: { id: "u1", text: "node.prev.next = node.next", lhs: ["node", "prev", "next"], rhs: ["node", "next"], did: "The one before skips over it." },
    u2: { id: "u2", text: "node.next.prev = node.prev", lhs: ["node", "next", "prev"], rhs: ["node", "prev"], did: "The one after points back past it." },
    p1: { id: "p1", text: "node.next = head.next", lhs: ["node", "next"], rhs: ["head", "next"], did: "It points at the old first." },
    p2: { id: "p2", text: "node.prev = head", lhs: ["node", "prev"], rhs: ["head"], did: "It points back at the head." },
    p3: { id: "p3", text: "head.next.prev = node", lhs: ["head", "next", "prev"], rhs: ["node"], did: "The old first points back at it." },
    p3b: { id: "p3b", text: "node.next.prev = node", lhs: ["node", "next", "prev"], rhs: ["node"], did: "The one after points back at it." },
    p4: { id: "p4", text: "head.next = node", lhs: ["head", "next"], rhs: ["node"], did: "The head leads to it now." },
    d1: { id: "d1", text: "head.next = node.next", lhs: ["head", "next"], rhs: ["node", "next"], decoy: "That skips everything between the head and the node." },
    d2: { id: "d2", text: "node.prev = node.next", lhs: ["node", "prev"], rhs: ["node", "next"], decoy: "That scrambles the node's own back link. Unlinking needs it intact." },
    d3: { id: "d3", text: "head.next.next = node", lhs: ["head", "next", "next"], rhs: ["node"], decoy: "That overwrites the first node's forward link, not the head's." },
    d4: { id: "d4", text: "node.next = head", lhs: ["node", "next"], rhs: ["head"], decoy: "The node would lead back to the head: a loop." },
    d5: { id: "d5", text: "tail.prev = node", lhs: ["tail", "prev"], rhs: ["node"], decoy: "The tail's back link belongs to the last node." },
  };
  const lruRules = { roots: ["head"], ignore: "node" };
  const lruOk = (pm, want) => {
    const w = walk(pm, pm.vars.head).seen;
    return !walk(pm, pm.vars.head).cyc && w.join() === want.join() && w.every((id, i) => !i || pm.prev[id] === w[i - 1]);
  };
  const lruRounds = [
    { ids: ["u1", "u2", "d1", "d2"], word: "unlink" },
    { ids: ["p1", "p2", "p3", "p3b", "p4", "d3", "d4"], word: "push" },
    { ids: ["u1", "u2", "p1", "p2", "p3", "p3b", "p4", "d1", "d5"], word: "get" },
  ];
  const lru = {
    id: "lru",
    intro: {
      problem: "A cache keeps recent items in a doubly linked list: each node points forward and back (dashed). H and T are fixed end nodes. `node` is the one to move.",
      job: "Pick statements one at a time. A move that loses a node or breaks a link is refused, and you see the damage.",
      why: "A cache moves an item to the front in a few pointer writes, however big it is.",
    },
    title: "Cache links",
    goal: "Move nodes in a doubly linked list without breaking a link.",
    takeaway: "Unlink with two writes, then insert: set the new node's own pointers first, then the neighbours'. Sentinels remove every edge case.",
    code: `def unlink(node):
    node.prev.next = node.next
    node.next.prev = node.prev

def push_front(head, node):
    node.prev = head
    node.next = head.next
    head.next.prev = node
    head.next = node`,
    rounds: 3,
    setup(rng, round) {
      const letters = shuffle(rng, ["A", "B", "C", "D", "E", "F", "G"]).slice(0, 4);
      const label = ["H", letters[0], letters[1], letters[2], "T", letters[3]];
      const fresh = round === 1;
      const next = [1, 2, 3, 4, NIL, NIL];
      const prev = [NIL, 0, 1, 2, 3, NIL];
      const node = fresh ? 5 : int(rng, 2, 3);
      const pm = { next, prev, label, vars: { head: 0, tail: 4, node }, changed: null };
      const flip = round === 1 ? {} : { prev0: prev[node], next0: next[node] };
      return {
        pm, round, palette: shuffle(rng, lruRounds[round].ids.map((id) => P[id])), ghost: null, lost: [],
        ...flip,
        want: round === 0 ? [0, ...[1, 2, 3].filter((i) => i !== node), 4] : round === 1 ? [0, 5, 1, 2, 3, 4] : [0, node, ...[1, 2, 3].filter((i) => i !== node), 4],
      };
    },
    prompt(s) {
      const l = s.pm.label[s.pm.vars.node];
      return s.round === 0 ? `Unlink **${l}**. Pick one statement at a time.` : s.round === 1 ? `Insert **${l}** right after the head.` : `get(**${l}**): move it to the front.`;
    },
    view(s) {
      const st = show(s);
      const chainIds = walk(st, st.vars.head).seen.slice(0, st.next.length);
      const rest = st.next.map((_, i) => i).filter((i) => !chainIds.includes(i) && (i !== 5 || s.round === 1));
      const order = [...chainIds, ...rest];
      return (
        chain({
          order,
          label: st.label,
          next: st.next,
          prev: st.prev,
          tags: pmTags(st, { node: "node" }),
          cls: Object.fromEntries(order.map((i) => [i, s.lost.includes(i) ? "is-bad" : i === 0 || i === 4 ? "is-mark" : i === st.vars.node ? "is-on" : chainIds.includes(i) ? "" : "is-dim"])),
          edgeCls: edgeMarks(s),
          top: 56,
          bottom: 40,
          lines: 1,
        }) + stmtPicks(s)
      );
    },
    play(s, move) {
      return attempt(s, Number(move.split(":")[1]), lruRules, (st, stmt) => {
        if (st.round === 2 && (stmt.id === "p1" || stmt.id === "p2") && !(st.pm.next[st.prev0] === st.next0 && st.pm.prev[st.next0] === st.prev0))
          return "`node.next` and `node.prev` are still needed to unlink it. Finish that first.";
        if (st.round === 2 && (stmt.id === "u1" || stmt.id === "u2") && (st.pm.prev[st.pm.vars.node] !== st.prev0 || st.pm.next[st.pm.vars.node] !== st.next0))
          return "The node's own links were already changed, so they can't unlink its old neighbours.";
        if (stmt.id === "p3b" && st.pm.next[st.pm.vars.node] !== 1)
          return "`node.next` is not the old first node yet. Set it first.";
        return "";
      });
    },
    best(s) {
      const { pm } = s;
      const node = pm.vars.node;
      const first = s.round === 1 ? 1 : 1 === node ? 2 : 1;
      const pushed = pm.next[0] === node;
      const need = [];
      if (s.round !== 1) {
        if (pm.next[s.prev0] !== s.next0) need.push("u1");
        if (pm.prev[s.next0] !== s.prev0) need.push("u2");
      }
      if (s.round !== 0 && !need.length) {
        if (pm.next[node] !== first) need.push("p1");
        else if (pm.prev[node] !== 0) need.push("p2");
        else if (pm.prev[first] !== node) need.push(pushed ? "p3b" : "p3");
        else if (!pushed) need.push("p4");
      }
      return `stmt:${paletteIndex(s, need[0])}`;
    },
    hint: () => "Never overwrite a pointer you still need to read.",
    done: (s) => lruOk(s.pm, s.want),
  };

  // ---- 8. Which pointer trick? ----------------------------------------------------------
  const JOBS = [
    ["Remove all nodes equal to 6", "dummy", "The head may go too. A dummy removes the special case."],
    ["Merge two sorted lists", "dummy", "A dummy and a tail start the new list."],
    ["Build a result list node by node", "dummy", "The first attach looks like every other."],
    ["Find the middle in one pass", "fast", "Fast covers twice the ground."],
    ["Does the list loop back?", "fast", "A loop always lets fast catch slow."],
    ["Delete the 2nd node from the end", "fast", "A fixed gap parks trail before it."],
    ["Reverse the whole list", "rewire", "Save, rewire, advance."],
    ["Reverse half the list for a palindrome check", "rewire", "Flip pointers in place, then walk both ways."],
    ["Evict the least recently used key in O(1)", "dll", "The node before the tail is the oldest."],
    ["Move a touched key to the front in O(1)", "dll", "Unlink, then push front."],
    ["Delete a node you already hold in O(1)", "dll", "A prev link finds the predecessor."],
  ];
  const BINS = [["dummy", "Dummy head"], ["fast", "Fast and slow"], ["rewire", "Save, rewire, advance"], ["dll", "Doubly linked"]];
  const dispatch = {
    id: "dispatch",
    intro: {
      problem: "Each card is a linked-list job. Each box is a trick: a dummy head, fast and slow pointers, save-rewire-advance, or a doubly linked list.",
      job: "Put every card in the box that solves it.",
      why: "Seeing which pointer trick fits is most of solving a linked-list problem.",
    },
    title: "Which trick?",
    goal: "Send each job to the pointer trick that solves it.",
    takeaway: "Front edits: a dummy. Middles, loops and gaps: two speeds. Turning a list: save, rewire, advance. O(1) moves anywhere: a doubly linked list.",
    rounds: 2,
    setup(rng, round) {
      const jobs = BINS.flatMap(([kind]) => shuffle(rng, JOBS.map((_, i) => i).filter((i) => JOBS[i][1] === kind)).slice(0, round + 1));
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Drag each job to a trick, or tap the job and then the trick.",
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
        const why = {
          dummy: "Is the first node at risk, or is a new list being started?",
          fast: "Two runners at different speeds find middles, loops and gaps.",
          rewire: "Is this about turning the pointers around in place?",
          dll: "Needs O(1) removal anywhere: that takes a prev pointer.",
        };
        return { ok: false, say: why[kind] };
      }
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: JOBS[i][2] };
    },
    best: (s) => `job:${s.todo[0]}>${JOBS[s.todo[0]][1]}`,
    hint: () => "What does the job need: a safe front, two speeds, a turn, or O(1) removal?",
    done: (s) => !s.todo.length,
  };

  LessonGames.add(7, {
    levels: [reverse, dummyDel, merge, runners, cycleLevel, gap, lru, dispatch],
    forge: [
      {
        completion: 0,
        brief: "Delete every node holding `val`. The head may be one of them.",
        decoys: ["None", "curr.next.next", "prev", "dummy"],
        takeaway: "`prev` only advances over keepers. After a delete it already precedes the next candidate.",
      },
      {
        completion: 1,
        brief: "Delete the middle node. `slow` must stop one node early.",
        decoys: ["head", "slow.next", "fast.next", "None"],
        takeaway: "Starting `slow` on the dummy keeps it one node behind, exactly where a delete needs it.",
      },
    ],
    boss: [
      { check: 0, q: "Reverse `[1,2,3]` with save, rewire, advance. After exactly two iterations?", picks: ["`prev` = 1, `curr` = 2", "`prev` = 3, `curr` = None", "`prev` = 2 with 2 → 3 → None, `curr` = 3", "`prev` = 2 with 2 → 1, `curr` = 3"], answer: 3, why: "Round one flips 1, round two flips 2. Node 3 is untouched and next.", miss: { 0: "That is after one iteration.", 1: "That is after three." } },
      { check: 1, q: "Middle node of a singly linked list, one pass, O(1) memory. Which tool?", picks: ["Pointers from both ends", "Fast and slow pointers", "A hash map of index to node", "A sliding window"], answer: 1, why: "No prev pointers means no walking back from the end. Two speeds meet the middle.", miss: { 0: "You can't step an end pointer backwards.", 2: "That costs O(n) memory." } },
      { check: 2, q: "Why start with `dummy = ListNode(0, head)`?", picks: ["It makes the list longer to avoid off-by-ones", "Python requires it", "It gives the head a predecessor, so edits need no special case", "It makes the algorithm O(1)"], answer: 2, why: "Edits need the node before. `dummy.next` always tracks the real head." },
      { check: 3, q: "What does `mystery([1,2,3,4])` return?", code: "slow = fast = head\nwhile fast and fast.next:\n    slow = slow.next\n    fast = fast.next.next\nreturn slow.val", picks: ["2", "4", "AttributeError", "3"], answer: 3, why: "slow takes 1, 2, 3 while fast goes 1, 3, None. Even length: the second middle.", miss: { 0: "That is the first middle.", 2: "The loop guard prevents it." } },
      { check: 4, q: "Why must `fast` land on `slow` inside a loop?", picks: ["It is twice as fast, so it passes slow", "The gap shrinks by exactly 1 each step, so it hits 0", "They compare equal values", "Both visit every node once"], answer: 1, why: "A gap that drops by one can't skip zero. Passing would need a drop of two.", miss: { 0: "Passing without landing would need the gap to skip 0." } },
      { check: 5, q: "Why can't two pointers close in from both ends of a singly linked list?", picks: ["Lists can't be sorted", "The right end can't step left: there is no prev pointer", "Two pointers only work on arrays of ints", "The right pointer would loop forever"], answer: 1, why: "Linked-list pointers move forward: at different speeds, with a gap, or after reversing half." },
      { check: 6, q: "In an LRU cache, what does the hash map add to the doubly linked list?", picks: ["It orders keys by recency", "It removes nodes in O(1)", "It finds a key's node in O(1) instead of a walk", "It stores values in order"], answer: 2, why: "The list can move a node in O(1) once you hold it. The map hands you the node.", miss: { 1: "The list does that, using prev and next." } },
      { check: 7, q: "You hold a node mid-list. Deleting it costs?", picks: ["O(1) in both kinds of list", "O(n) singly, O(1) doubly", "O(n) in both: nodes must shift", "O(log n) in both"], answer: 1, why: "Singly: walk from the head to find the predecessor. Doubly: `node.prev` is the predecessor.", miss: { 2: "Linked lists never shift nodes. Arrays do." } },
    ],
  });
})();
