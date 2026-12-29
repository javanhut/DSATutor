// Chapter 18, Intervals. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, shuffle, cells, picks, chips, box, bin, ask, esc } = LessonGames.kit;

  const fmt = (iv) => `[${iv[0]},${iv[1]}]`;

  // ---- drawing: bars on a shared number line, one lane per interval --------
  const TONE = { on: "var(--accent)", good: "var(--accent-2)", bad: "var(--error)", mark: "var(--accent-3)", plain: "var(--border-light)" };
  function bar(iv, max, tone = "plain", dim = false) {
    const left = (iv[0] / max) * 100;
    const width = Math.max(((iv[1] - iv[0]) / max) * 100, 1.4);
    return `<span style="position:absolute;left:${left}%;width:${width}%;top:3px;bottom:3px;border-radius:5px;background:${TONE[tone]};opacity:${dim ? 0.3 : 0.9}"></span>`;
  }
  function lane(label, bars) {
    return `<div style="display:flex;align-items:center;gap:8px;width:100%"><span style="flex:0 0 58px;font:500 12px var(--mono);color:var(--muted);text-align:right">${esc(label)}</span><div style="position:relative;flex:1;height:24px;background:var(--panel-alt);border-radius:6px">${bars}</div></div>`;
  }
  const stack = (rows) => `<div style="display:flex;flex-direction:column;gap:5px;width:min(560px,100%)">${rows.join("")}</div>`;

  // ---- 1. The overlap test ---------------------------------------------------
  const clashes = (a, b, closed) => (closed ? a[0] <= b[1] && b[0] <= a[1] : a[0] < b[1] && b[0] < a[1]);
  function makePair(rng, kind) {
    const s = int(rng, 1, 7);
    const len = int(rng, 3, 6);
    const a = [s, s + len];
    let b;
    if (kind === "partial") b = [s + int(rng, 1, len - 1), s + len + int(rng, 1, 3)];
    else if (kind === "inside") {
      const d = int(rng, 1, len - 2);
      b = [s + d, s + len - int(rng, 1, len - d - 1)];
    } else if (kind === "gap") b = [s + len + int(rng, 1, 3), s + len + int(rng, 4, 7)];
    else b = [s + len, s + len + int(rng, 2, 4)]; // touch
    return rng() < 0.5 ? { a, b, kind } : { a: b, b: a, kind };
  }
  const pairCard = (p, i) => {
    const tag = p.closed ? "range" : "meeting";
    return `<button type="button" class="g-box" data-drag="pair:${i}" draggable="true" data-key="pair${i}" style="flex-direction:column;align-items:stretch;gap:4px;width:min(250px,100%);padding:8px 10px"><span style="font:500 12px var(--sans);color:var(--muted);text-align:left">${esc(tag)}</span>${lane(fmt(p.a), bar(p.a, 21, "on"))}${lane(fmt(p.b), bar(p.b, 21, "mark"))}</button>`;
  };
  const clash = {
    id: "clash",
    intro: {
      problem: "An interval is a start and an end, like a meeting from 1 to 5. Two intervals clash if some moment belongs to both. Each card shows a pair on a number line.",
      job: "Drag each pair to Clash or Clear. The card says whether it is a meeting (may touch end to start) or a range (ends included).",
      why: "Calendars and bookings all start with this one test. Get it wrong and reservations double up.",
    },
    title: "Clash or clear",
    goal: "Sort each pair of intervals into Clash or Clear.",
    takeaway: "Two intervals clash unless one is over before the other starts. Only touching depends on the rules: meetings may touch, ranges share the point.",
    code: `def overlaps(a, b):          # meetings
    return a[0] < b[1] and b[0] < a[1]

# ranges that include both ends: use <=`,
    rounds: 3,
    setup(rng, round) {
      const plan = [
        [["touch", 0], ["partial", 0], ["inside", 0], ["gap", 0]],
        [["touch", 1], ["partial", 1], ["inside", 1], ["gap", 1], ["touch", 1]],
        [["touch", 0], ["touch", 1], ["partial", int(rng, 0, 1)], ["inside", int(rng, 0, 1)], ["gap", int(rng, 0, 1)], ["partial", int(rng, 0, 1)]],
      ][round];
      const cards = shuffle(rng, plan).map(([kind, closed]) => ({ ...makePair(rng, kind), closed: !!closed }));
      return { cards, todo: cards.map((_, i) => i), placed: {} };
    },
    prompt: () => "Drag each pair to Clash or Clear. Meetings can run back to back. Ranges include both ends.",
    view(s) {
      const placed = (kind) =>
        Object.keys(s.placed)
          .filter((i) => s.placed[i] === kind)
          .map((i) => box(`${fmt(s.cards[i].a)} ${fmt(s.cards[i].b)}`, { cls: "is-good", key: `pair${i}` }))
          .join("");
      return (
        `<div class="g-row">${s.todo.map((i) => pairCard(s.cards[i], i)).join("")}</div>` +
        `<div class="g-bins">${bin("Clash", placed("clash"), { drop: "clash" })}${bin("Clear", placed("clear"), { drop: "clear" })}</div>`
      );
    },
    play(s, move) {
      const [from, to] = move.split(">");
      const i = Number(from.split(":")[1]);
      const p = s.cards[i];
      const truth = clashes(p.a, p.b, p.closed) ? "clash" : "clear";
      if (to !== truth) {
        const [first, second] = p.a[0] <= p.b[0] ? [p.a, p.b] : [p.b, p.a];
        const outer = p.a[1] - p.a[0] >= p.b[1] - p.b[0] ? p.a : p.b;
        const inner = outer === p.a ? p.b : p.a;
        let why;
        if (p.kind === "touch") why = to === "clash" ? `${fmt(first)} is over at ${first[1]} just as ${fmt(second)} begins. Back to back is fine.` : `Both ranges include ${first[1]}. They share that point.`;
        else if (p.kind === "inside") why = `${fmt(inner)} sits inside ${fmt(outer)}. Neither is over before the other starts.`;
        else if (p.kind === "partial") why = `${fmt(first)} runs on past ${second[0]}, where ${fmt(second)} begins.`;
        else why = `${fmt(first)} is over at ${first[1]}. ${fmt(second)} starts at ${second[0]}. Nothing shared.`;
        return { ok: false, say: why };
      }
      s.todo = s.todo.filter((x) => x !== i);
      s.placed[i] = to;
      return { ok: true, say: p.kind === "inside" ? "One inside the other is still a clash." : "" };
    },
    best(s) {
      const i = s.todo[0];
      const p = s.cards[i];
      return `pair:${i}>${clashes(p.a, p.b, p.closed) ? "clash" : "clear"}`;
    },
    hint: () => "Is one of them over before the other starts?",
    done: (s) => !s.todo.length,
  };

  // ---- 2. Merge with a running end ------------------------------------------
  function mergeKinds(ivs) {
    const kinds = [];
    let end = ivs[0][1];
    for (const [s0, e0] of ivs.slice(1)) {
      if (s0 > end) { kinds.push("gap"); end = e0; }
      else { kinds.push(e0 <= end ? "inside" : s0 === end ? "touch" : "reach"); end = Math.max(end, e0); }
    }
    return kinds;
  }
  const merge = {
    id: "merge",
    intro: {
      problem: "Busy slots are intervals on a timeline. Merging joins overlapping slots into blocks. The slots arrive sorted by start, and the green bar shows the blocks so far.",
      job: "For each new slot, start a new block or merge it in, and say where the block now ends.",
      why: "10,000 slots need about 50 million pair checks. One pass over sorted slots needs 10,000 steps.",
    },
    title: "Merge builder",
    goal: "Fold sorted intervals into blocks, one at a time.",
    takeaway: "Compare with the last block only, and give it the larger end. A smaller end would shrink it.",
    code: `for start, end in sorted(intervals):
    if merged and start <= merged[-1][1]:
        merged[-1][1] = max(merged[-1][1], end)
    else:
        merged.append([start, end])`,
    rounds: 3,
    setup(rng, round) {
      const n = [4, 5, 6][round];
      let ivs = [[1, 4], [2, 3], [4, 6], [8, 9]];
      for (let t = 0; t < 400; t++) {
        const starts = Array.from({ length: n }, () => int(rng, 1, 15)).sort((a, b) => a - b);
        const cand = starts.map((s) => [s, s + int(rng, 1, 6)]);
        const kinds = mergeKinds(cand);
        if (kinds.includes("gap") && kinds.includes("inside") && (round === 0 || kinds.includes("touch"))) { ivs = cand; break; }
      }
      return { ivs, i: 1, blocks: [[...ivs[0]]] };
    },
    prompt: (s) => (s.i < s.ivs.length ? `Fold in **${fmt(s.ivs[s.i])}**. Sorted by start. Touching ends join.` : "All folded."),
    view(s) {
      const rest = s.ivs.slice(s.i);
      const rows = [lane("blocks", s.blocks.map((b) => bar(b, 21, "good")).join(""))];
      rest.forEach((iv, k) => rows.push(lane(fmt(iv), bar(iv, 21, k === 0 ? "on" : "plain", k > 0))));
      const live = s.i < s.ivs.length;
      const X = s.blocks[s.blocks.length - 1][1];
      const e0 = live ? s.ivs[s.i][1] : 0;
      const opts = [{ label: "New block", move: "new" }, { label: `Merge, block ends at ${X}`, move: `merge:${X}` }];
      if (live && e0 !== X) opts.push({ label: `Merge, block ends at ${e0}`, move: `merge:${e0}` });
      return stack(rows) + (live ? picks(opts) : "");
    },
    play(s, move) {
      const [s0, e0] = s.ivs[s.i];
      const last = s.blocks[s.blocks.length - 1];
      const X = last[1];
      if (move === "new") {
        if (s0 <= X) return { ok: false, say: s0 === X ? `The block reaches ${X} and ${s0} touches it. Touching joins.` : `The block still covers ${s0}, since it runs to ${X}.` };
        s.blocks.push([s0, e0]);
      } else {
        const v = Number(move.split(":")[1]);
        if (s0 > X) return { ok: false, say: `Nothing joins ${X} to ${s0}. Merging would invent busy time between them.` };
        const need = Math.max(X, e0);
        if (v < need) return { ok: false, say: v === X ? `${fmt([s0, e0])} runs to ${e0}. A block ending at ${X} leaves part of it uncovered.` : `The block already ran to ${X}. Ending it at ${v} frees ${v} to ${X} that is still busy.` };
        last[1] = need;
      }
      s.i++;
      return { ok: true, say: "" };
    },
    best(s) {
      const [s0, e0] = s.ivs[s.i];
      const X = s.blocks[s.blocks.length - 1][1];
      return s0 > X ? "new" : `merge:${Math.max(X, e0)}`;
    },
    hint: () => "Does it start inside the block? Then how far does the block now reach?",
    done: (s) => s.i >= s.ivs.length,
  };

  // ---- 3. Which sort key? ----------------------------------------------------
  const KEYS = {
    start: (a, b) => a[0] - b[0] || a[1] - b[1],
    end: (a, b) => a[1] - b[1] || a[0] - b[0],
    len: (a, b) => a[1] - a[0] - (b[1] - b[0]) || a[0] - b[0],
  };
  function runKeep(order) {
    let end = -Infinity;
    return order.map((iv) => (iv[0] >= end ? ((end = iv[1]), true) : false));
  }
  function runMerge(order) {
    const blocks = [];
    const snaps = [];
    for (const [s0, e0] of order) {
      const last = blocks[blocks.length - 1];
      if (last && s0 <= last[1]) last[1] = Math.max(last[1], e0);
      else blocks.push([s0, e0]);
      snaps.push(blocks.map((b) => [...b]));
    }
    return snaps;
  }
  function outcome(task, ivs, key) {
    const order = [...ivs].sort(KEYS[key]);
    if (task === "select") {
      const flags = runKeep(order);
      return { order, flags, score: flags.filter(Boolean).length };
    }
    const snaps = runMerge(order);
    return { order, snaps, score: JSON.stringify(snaps[snaps.length - 1]) };
  }
  const truthKey = (task) => (task === "select" ? "end" : "start");
  const FALLBACK = {
    select: [[1, 20], [1, 3], [3, 6], [6, 9], [9, 12], [12, 15]],
    merge: [[2, 3], [1, 10], [12, 14], [13, 15], [4, 5]],
  };
  const sortkey = {
    id: "sortkey",
    intro: {
      problem: "Each bar is a meeting or booking. Two tasks look alike but need different sweep orders. You choose the order, then watch one pass run.",
      job: "Pick the sort that makes the sweep give the right answer for the task.",
      why: "One sort plus one pass beats comparing every pair. The wrong order quietly gives a wrong answer.",
    },
    title: "Pick the order",
    goal: "Choose how to sort so a single sweep gives the right answer.",
    takeaway: "Sort by start to build blocks. Sort by end to choose which to keep: the one that frees the room first leaves the most time.",
    rounds: 3,
    setup(rng, round) {
      const task = ["select", "merge", "select"][round];
      const n = [5, 5, 7][round];
      let ivs = FALLBACK[task];
      for (let t = 0; t < 400; t++) {
        const cand = Array.from({ length: n }, () => {
          const s = int(rng, 0, 14);
          return [s, s + int(rng, 1, task === "select" ? 9 : 6)];
        });
        const good = outcome(task, cand, truthKey(task)).score;
        const bad = ["start", "end", "len"].filter((k) => k !== truthKey(task)).every((k) => outcome(task, cand, k).score !== good);
        if (bad && (task === "merge" ? JSON.parse(good).length >= 2 : good >= 3)) { ivs = cand; break; }
      }
      return { task, ivs, key: null, order: ivs, trace: null, step: 0, ok: false, score: null };
    },
    prompt: (s) =>
      ({
        select: ["Book as many meetings as you can into one room.", "Cancel as few meetings as possible so none clash."],
        merge: ["Merge the overlapping bookings into blocks."],
      })[s.task][s.task === "select" ? (s.ivs.length > 5 ? 1 : 0) : 0] + " Pick the order to sweep in.",
    view(s) {
      const n = s.ivs.length;
      const M = Math.max(...s.ivs.map((iv) => iv[1])) + 1;
      const rows = [];
      if (s.task === "merge" && s.key) rows.push(lane("blocks", (s.step ? s.trace.snaps[Math.min(s.step, n) - 1] : []).map((b) => bar(b, M, "good")).join("")));
      s.order.forEach((iv, k) => {
        let tone = "plain";
        let dim = false;
        if (s.key) {
          if (k < s.step) {
            if (s.task === "select") { tone = s.trace.flags[k] ? "good" : "bad"; dim = !s.trace.flags[k]; }
            else dim = true;
          } else if (k === s.step) tone = "on";
        }
        rows.push(lane(fmt(iv), bar(iv, M, tone, dim)));
      });
      const keys = s.key
        ? chips(s.task === "select" ? { Kept: s.trace.flags.slice(0, s.step).filter(Boolean).length } : { Blocks: s.step ? s.trace.snaps[Math.min(s.step, n) - 1].length : 0 })
        : picks([{ label: "Start time", move: "key:start" }, { label: "End time", move: "key:end" }, { label: "Length", move: "key:len" }]);
      return stack(rows) + keys;
    },
    play(s, move) {
      if (s.key) return { ok: false, say: "It is already running." };
      const key = move.split(":")[1];
      s.key = key;
      s.trace = outcome(s.task, s.ivs, key);
      s.order = s.trace.order;
      s.ok = s.trace.score === outcome(s.task, s.ivs, truthKey(s.task)).score;
      return { ok: true, run: true };
    },
    tick(s) {
      if (s.step < s.ivs.length) s.step++;
      return s.step < s.ivs.length;
    },
    after(s) {
      const best = outcome(s.task, s.ivs, truthKey(s.task));
      if (s.ok) return s.task === "select" ? `Kept ${best.score}. No order does better.` : "Clean blocks, nothing missed.";
      if (s.task === "select") {
        const why = { start: "An early starter can run long and block the rest.", len: "A short meeting can sit across two good ones." }[s.key];
        return `Kept ${s.trace.score}, but ${best.score} fit. ${why}`;
      }
      return `Wrong blocks: ${JSON.parse(s.trace.score).map(fmt).join(" ")}. Out of start order, an interval can reach back to the left.`;
    },
    lost: (s) => !!s.key && s.step >= s.ivs.length && !s.ok,
    best: (s) => `key:${truthKey(s.task)}`,
    hint: (s) => (s.task === "select" ? "Which meeting frees the room soonest?" : "Each new interval must only stick out to the right."),
    done: (s) => !!s.key && s.step >= s.ivs.length && s.ok,
  };

  // ---- 4. Sweep line: peak overlap ---------------------------------------------
  function peakOf(meetings, startsFirst) {
    const ev = meetings.flatMap(([a, b]) => [[a, 1], [b, -1]]);
    ev.sort((x, y) => x[0] - y[0] || (startsFirst ? y[1] - x[1] : x[1] - y[1]));
    let cur = 0;
    let peak = 0;
    for (const [, d] of ev) { cur += d; peak = Math.max(peak, cur); }
    return peak;
  }
  const nextEvents = (s) => {
    const left = s.ev.map((_, i) => i).filter((i) => !s.taken.includes(i));
    const t = Math.min(...left.map((i) => s.ev[i][0]));
    const now = left.filter((i) => s.ev[i][0] === t);
    const ends = now.filter((i) => s.ev[i][1] === -1);
    return { left, t, ok: ends.length ? ends : now };
  };
  const sweep = {
    id: "sweep",
    intro: {
      problem: "Each meeting needs a room while it runs. A start event adds a room in use and an end event frees one. The tags show the count after each event.",
      job: "Click the events in time order, then say how many rooms were needed at once.",
      why: "Booking systems size rooms, servers and seats by their busiest moment, not their average.",
    },
    title: "Peak rooms",
    goal: "Walk the timeline and find how many rooms are needed.",
    takeaway: "Add one at each start, subtract one at each end, and keep the highest reading. At the same time, process ends first.",
    code: `events.sort()          # (time, -1) sorts before (time, +1)
active = best = 0
for _, change in events:
    active += change
    best = max(best, active)`,
    rounds: 3,
    setup(rng, round) {
      const m = [3, 4, 5][round];
      for (let t = 0; t < 500; t++) {
        const ms = Array.from({ length: m }, () => {
          const s = int(rng, 0, 9);
          return [s, s + int(rng, 1, 5)];
        });
        ms[1][0] = ms[0][1]; // one meeting starts as another ends
        ms[1][1] = ms[1][0] + int(rng, 1, 4);
        const peak = peakOf(ms, false);
        if (peak >= 2 && peakOf(ms, true) > peak) {
          const ev = shuffle(rng, ms.flatMap(([a, b]) => [[a, 1], [b, -1]])).sort((x, y) => x[0] - y[0]);
          return { ev, taken: [], cur: 0, hist: [], peak };
        }
      }
      return { ev: [[0, 1], [4, -1], [4, 1], [6, -1], [2, 1], [5, -1]].sort((x, y) => x[0] - y[0]), taken: [], cur: 0, hist: [], peak: 2 };
    },
    prompt: (s) => (s.taken.length < s.ev.length ? "Process the events in time order." : "The sweep is over. How many rooms did you need?"),
    view(s) {
      const left = s.ev.map((_, i) => i).filter((i) => !s.taken.includes(i));
      const hist = cells(s.hist.map((h) => h[0]), { tag: (i) => `${s.hist[i][1]} ${s.hist[i][2] > 0 ? "in" : "out"}` });
      return (
        chips({ "In use now": s.cur }) +
        (left.length
          ? `<div class="g-row">${left.map((i) => box(`${s.ev[i][0]} ${s.ev[i][1] > 0 ? "start" : "end"}`, { move: `ev:${i}`, key: `ev${i}` })).join("")}</div>`
          : ask("rooms", "Rooms needed:")) +
        (s.hist.length ? hist : "")
      );
    },
    play(s, move) {
      if (move.startsWith("rooms=")) {
        if (s.taken.length < s.ev.length) return { ok: false, say: "Walk through every event first." };
        const v = Number(move.split("=")[1]);
        if (v === s.peak) { s.answered = true; return { ok: true, say: `${v}. Back-to-back meetings shared a room.` }; }
        if (v === s.cur) return { ok: false, say: `${v} is where the count ended. You need the busiest moment.` };
        return { ok: false, say: "Not that. Which moment had the most meetings running?" };
      }
      const i = Number(move.split(":")[1]);
      const nx = nextEvents(s);
      if (!nx.ok.includes(i)) {
        if (s.ev[i][0] > nx.t) return { ok: false, say: `Time runs forward. ${nx.t} comes before ${s.ev[i][0]}.` };
        return { ok: false, say: `At ${nx.t} one meeting ends as another starts. Start first and you count ${s.cur + 1} rooms that were never needed at once.` };
      }
      s.taken.push(i);
      s.cur += s.ev[i][1];
      s.hist.push([s.cur, s.ev[i][0], s.ev[i][1]]);
      return { ok: true, say: "" };
    },
    best(s) {
      if (s.taken.length < s.ev.length) return `ev:${nextEvents(s).ok[0]}`;
      return `rooms=${s.peak}`;
    },
    hint: () => "Take the earliest time. If an end and a start share it, which first?",
    done: (s) => !!s.answered,
  };

  // ---- 5. Insert interval -------------------------------------------------------
  function insertSim(ivs, nw) {
    let cur = [...nw];
    const out = [];
    let cascade = false;
    ivs.forEach((iv) => {
      if (iv[1] < cur[0]) out.push("left");
      else if (iv[0] > cur[1]) out.push("right");
      else {
        out.push("hit");
        if (iv[0] > nw[1] || iv[1] < nw[0]) cascade = true;
        cur = [Math.min(cur[0], iv[0]), Math.max(cur[1], iv[1])];
      }
    });
    return { out, cascade };
  }
  const insert = {
    id: "insert",
    intro: {
      problem: "A tidy list of busy slots is sorted and none overlap. One new slot arrives, shown at the top. Slots that touch it must become one.",
      job: "For each existing slot, say whether it ends before the new one, touches it, or starts after it.",
      why: "The list is already sorted, so one pass beats re-sorting and re-merging everything.",
    },
    title: "Squeeze one in",
    goal: "Place one new interval into a sorted, tidy list.",
    takeaway: "Three phases in one pass: copy those that end before it, merge those that touch it, copy the rest. Each merge grows the new interval.",
    code: `while i < n and iv[i][1] < new[0]: out.append(iv[i]); i += 1
while i < n and iv[i][0] <= new[1]:
    new = [min(new[0], iv[i][0]), max(new[1], iv[i][1])]; i += 1
out.append(new); out += iv[i:]`,
    rounds: 3,
    setup(rng, round) {
      const n = [4, 5, 6][round];
      let best = { ivs: [[1, 2], [4, 6], [8, 9], [12, 14]], nw: [5, 8] };
      for (let t = 0; t < 400; t++) {
        let x = int(rng, 0, 2);
        const ivs = [];
        for (let k = 0; k < n; k++) {
          const s0 = x + int(rng, 1, 3);
          const e0 = s0 + int(rng, 0, 3);
          ivs.push([s0, e0]);
          x = e0 + 1;
        }
        const a = int(rng, 1, n - 2);
        const nw = [ivs[a][0] + int(rng, 0, 1) - (rng() < 0.5 ? 1 : 0), ivs[a][1] + int(rng, 0, 1)];
        nw[0] = Math.max(0, nw[0]);
        if (nw[0] > nw[1]) continue;
        const { out, cascade } = insertSim(ivs, nw);
        if (out.includes("left") && out.includes("right") && out.filter((o) => o === "hit").length >= (round ? 2 : 1) && (round === 0 || cascade) && ivs[n - 1][1] <= 30) { best = { ivs, nw }; break; }
      }
      return { ivs: best.ivs, nw: best.nw, i: 0, marks: [] };
    },
    prompt: (s) => (s.i < s.ivs.length ? `Where does **${fmt(s.ivs[s.i])}** sit against the new interval? Touching counts.` : "Placed."),
    view(s) {
      const M = Math.max(s.nw[1], ...s.ivs.map((iv) => iv[1])) + 1;
      const rows = [lane("new", bar(s.nw, M, "mark"))];
      s.ivs.forEach((iv, k) => rows.push(lane(fmt(iv), bar(iv, M, k === s.i ? "on" : s.marks[k] === "hit" ? "good" : "plain", k < s.i && s.marks[k] !== "hit"))));
      return (
        stack(rows) +
        (s.i < s.ivs.length
          ? picks([{ label: "Ends before the new one starts", move: "left" }, { label: "Touches the new one", move: "hit" }, { label: "Starts after the new one ends", move: "right" }])
          : "")
      );
    },
    play(s, move) {
      const iv = s.ivs[s.i];
      const truth = iv[1] < s.nw[0] ? "left" : iv[0] > s.nw[1] ? "right" : "hit";
      if (move !== truth) {
        const where = fmt(s.nw);
        if (truth === "hit") return { ok: false, say: `${fmt(iv)} still reaches into ${where}. Leave it and they overlap.` };
        if (move === "hit") return { ok: false, say: truth === "left" ? `${fmt(iv)} is over at ${iv[1]}, before ${where} starts. Merging would swallow free time.` : `${fmt(iv)} starts at ${iv[0]}, after ${where} ends. Merging would swallow free time.` };
        return { ok: false, say: truth === "left" ? `${fmt(iv)} ends at ${iv[1]}, before ${s.nw[0]}. It comes first.` : `${fmt(iv)} starts at ${iv[0]}, after ${s.nw[1]}. It comes later.` };
      }
      s.marks[s.i] = truth;
      if (truth === "hit") s.nw = [Math.min(s.nw[0], iv[0]), Math.max(s.nw[1], iv[1])];
      s.i++;
      return { ok: true, say: truth === "hit" ? `The new interval grows to ${fmt(s.nw)}.` : "" };
    },
    best(s) {
      const iv = s.ivs[s.i];
      return iv[1] < s.nw[0] ? "left" : iv[0] > s.nw[1] ? "right" : "hit";
    },
    hint: () => "Compare with the new interval as it is right now, not as it started.",
    done: (s) => s.i >= s.ivs.length,
  };

  // ---- 6. Intersections of two lists ---------------------------------------------
  function twoLists(rng, n, m) {
    const list = (count) => {
      let x = int(rng, 0, 2);
      return Array.from({ length: count }, () => {
        const s0 = x + int(rng, 0, 3);
        const e0 = s0 + int(rng, 1, 5);
        x = e0 + int(rng, 1, 2);
        return [s0, e0];
      });
    };
    return [list(n), list(m)];
  }
  const meet = (a, b) => [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
  const intersect = {
    id: "intersect",
    intro: {
      problem: "Two people each have a sorted list of busy slots, with no overlaps inside a list. The bottom lane marks the time when both are busy.",
      job: "Record each overlap, then move past the slot that ends first, until a list runs out.",
      why: "Checking every top slot against every bottom slot is slow. Two markers walking along do it in one pass.",
    },
    title: "Two lanes",
    goal: "Collect where the two lists overlap.",
    takeaway: "The overlap is [larger start, smaller end]. Move past whichever interval ends first: it can't meet anything else.",
    code: `lo, hi = max(a[0], b[0]), min(a[1], b[1])
if lo <= hi: out.append([lo, hi])
if a[1] < b[1]: i += 1
else: j += 1`,
    rounds: 3,
    setup(rng, round) {
      for (let t = 0; t < 300; t++) {
        const [A, B] = twoLists(rng, [3, 3, 4][round], [3, 4, 4][round]);
        let i = 0;
        let j = 0;
        let hits = 0;
        while (i < A.length && j < B.length) {
          const [lo, hi] = meet(A[i], B[j]);
          if (lo <= hi) hits++;
          if (A[i][1] < B[j][1]) i++;
          else j++;
        }
        if (hits >= 2 && Math.max(A[A.length - 1][1], B[B.length - 1][1]) <= 31) return { A, B, i: 0, j: 0, rec: false, out: [] };
      }
      return { A: [[0, 2], [5, 10], [13, 23]], B: [[1, 5], [8, 12], [15, 24]], i: 0, j: 0, rec: false, out: [] };
    },
    prompt: (s) => (s.i < s.A.length && s.j < s.B.length ? `Compare **${fmt(s.A[s.i])}** with **${fmt(s.B[s.j])}**. Closed ends: touching counts.` : "One list ran out. Nothing else can meet."),
    view(s) {
      const M = Math.max(...s.A.map((iv) => iv[1]), ...s.B.map((iv) => iv[1])) + 1;
      const laneOf = (L, cur, label, tone) => lane(label, L.map((iv, k) => bar(iv, M, k === cur ? tone : "plain", k < cur)).join(""));
      return (
        stack([laneOf(s.A, s.i, "top", "on"), laneOf(s.B, s.j, "bottom", "mark"), lane("shared", s.out.map((iv) => bar(iv, M, "good")).join(""))]) +
        picks([{ label: "Record the overlap", move: "record" }, { label: "Move top on", move: "adv:a" }, { label: "Move bottom on", move: "adv:b" }])
      );
    },
    play(s, move) {
      const a = s.A[s.i];
      const b = s.B[s.j];
      const [lo, hi] = meet(a, b);
      if (move === "record") {
        if (lo > hi) return { ok: false, say: `The larger start is ${lo} but the smaller end is ${hi}. Nothing is shared.` };
        if (s.rec) return { ok: false, say: "Already recorded." };
        s.rec = true;
        s.out.push([lo, hi]);
        return { ok: true, say: `Recorded ${fmt([lo, hi])}.` };
      }
      if (lo <= hi && !s.rec) return { ok: false, say: `${fmt([lo, hi])} is shared. Record it first, or it is lost for good.` };
      const first = a[1] <= b[1] ? "a" : "b";
      const which = move.split(":")[1];
      if (a[1] !== b[1] && which !== first) {
        const [keep, other] = which === "a" ? [a, b] : [b, a];
        return { ok: false, say: `${fmt(keep)} ends at ${keep[1]}, past ${other[1]}. It may still meet the next one. Move the one that ends first.` };
      }
      if (which === "a") s.i++;
      else s.j++;
      s.rec = false;
      return { ok: true, say: "" };
    },
    best(s) {
      const [lo, hi] = meet(s.A[s.i], s.B[s.j]);
      if (lo <= hi && !s.rec) return "record";
      return `adv:${s.A[s.i][1] <= s.B[s.j][1] ? "a" : "b"}`;
    },
    hint: () => "Record any overlap, then retire the interval that ends first.",
    done: (s) => s.i >= s.A.length || s.j >= s.B.length,
  };

  // ---- 7. Covered intervals --------------------------------------------------------
  function isCovered(ivs, k) {
    return ivs.some((o, j) => j !== k && o[0] <= ivs[k][0] && ivs[k][1] <= o[1]);
  }
  const covered = {
    id: "covered",
    intro: {
      problem: "An interval is covered when another interval contains it completely. Covered ones add nothing. The list is sorted by start.",
      job: "Mark each interval Keep or Covered. The chip shows the furthest end among those you kept.",
      why: "Dropping redundant ranges shrinks schedules, coverage maps and reports before more work.",
    },
    title: "Covered",
    goal: "Mark which intervals are kept and which are covered.",
    takeaway: "Sort by start, and longer first on a tie. Then an interval is covered exactly when an earlier one already reaches its end.",
    code: `intervals.sort(key=lambda iv: (iv[0], -iv[1]))
for start, end in intervals:
    if end <= max_end: continue   # covered
    kept += 1
    max_end = end`,
    rounds: 3,
    setup(rng, round) {
      const n = [5, 6, 7][round];
      for (let t = 0; t < 500; t++) {
        const ivs = [];
        const seen = new Set();
        while (ivs.length < n) {
          const s0 = int(rng, 0, 8);
          const iv = [s0, s0 + int(rng, 1, 7)];
          if (!seen.has(fmt(iv))) { seen.add(fmt(iv)); ivs.push(iv); }
        }
        // Ties list the shorter one first on the last round: the trap.
        ivs.sort((a, b) => a[0] - b[0] || (round === 2 ? a[1] - b[1] : b[1] - a[1]));
        const tie = ivs.some((iv, k) => k && iv[0] === ivs[k - 1][0] && isCovered(ivs, round === 2 ? k - 1 : k));
        const cov = ivs.filter((_, k) => isCovered(ivs, k)).length;
        if (cov >= 2 && cov <= n - 2 && (round === 0 || tie)) return { ivs, i: 0, max: null, kept: 0, res: [] };
      }
      return { ivs: [[1, 4], [1, 2], [2, 8], [3, 6], [5, 7], [9, 10]], i: 0, max: null, kept: 0, res: [] };
    },
    prompt: (s) => (s.i < s.ivs.length ? `Is **${fmt(s.ivs[s.i])}** inside another interval?` : "Every interval is sorted into kept or covered."),
    view(s) {
      const rows = s.ivs.map((iv, k) => lane(fmt(iv), bar(iv, 18, k === s.i ? "on" : k < s.i ? (s.res[k] ? "plain" : "good") : "plain", k < s.i && s.res[k])));
      return stack(rows) + chips({ "Furthest end kept": s.max ?? "none", Kept: s.kept }) + picks([{ label: "Keep it", move: "keep" }, { label: "It's covered", move: "cover" }]);
    },
    play(s, move) {
      s.res = s.res || [];
      const iv = s.ivs[s.i];
      const cov = isCovered(s.ivs, s.i);
      if (move === "keep" && cov) {
        const o = s.ivs.find((x, j) => j !== s.i && x[0] <= iv[0] && iv[1] <= x[1]);
        return { ok: false, say: `${fmt(iv)} fits inside ${fmt(o)}.${o[0] === iv[0] ? " Same start: the longer one is the keeper." : ""}` };
      }
      if (move === "cover" && !cov) return { ok: false, say: `Nothing else holds ${fmt(iv)}. Dropping it loses ground from ${iv[0]} to ${iv[1]}.` };
      s.res[s.i] = cov;
      if (!cov) {
        s.kept++;
        s.max = Math.max(s.max ?? -Infinity, iv[1]);
      }
      s.i++;
      return { ok: true, say: "" };
    },
    best: (s) => (isCovered(s.ivs, s.i) ? "cover" : "keep"),
    hint: () => "Look at the other intervals, including later ones with the same start.",
    done: (s) => s.i >= s.ivs.length,
  };

  LessonGames.add(18, {
    levels: [clash, merge, sortkey, sweep, insert, intersect, covered],
    forge: [
      {
        completion: 0,
        brief: "Fewest arrows to burst closed balloon ranges. Shoot each arrow as far right as it can go.",
        decoys: ["lambda p: p[0]", "start >= arrow_at", "start"],
        takeaway: "Sort by end, and shoot at the end. An arrow only needs replacing when a balloon starts past it.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "Meetings `[1,5]` and `[5,10]` may share a room. Which test says a and b clash?",
        picks: ["`a.start < b.end and b.start < a.end`", "`a.start <= b.start and b.end <= a.end`", "`a.start < b.end or b.start < a.end`", "`a.end == b.start`"],
        answer: 0,
        why: "They clash unless one is over before the other starts. Touching alone isn't a clash.",
        miss: { 1: "That only spots b inside a.", 2: "With `or`, almost every pair passes.", 3: "That is the touching case, which is fine." },
      },
      {
        check: 1,
        q: "Fewest rooms for a list of meetings. Which approach?",
        picks: ["Sort by end, keep each meeting that starts after the last kept", "Sort by start, min-heap of room end times, reuse the earliest-free room", "Merge the overlaps and count the blocks", "Sliding window over meetings sorted by length"],
        answer: 1,
        why: "Rooms needed is the peak overlap. Reuse the room that frees first.",
        miss: { 0: "That answers most meetings in one room.", 2: "A block of 3 overlapping meetings still needs 3 rooms." },
      },
      {
        check: 2,
        q: "Merge `[[1,4],[2,3],[5,6],[6,8]]`. Touching joins. Result?",
        picks: ["`[[1,4],[5,8]]`", "`[[1,3],[5,8]]`", "`[[1,4],[5,6],[6,8]]`", "`[[1,8]]`"],
        answer: 0,
        why: "`[2,3]` sits inside. `[5,6]` and `[6,8]` touch at 6, so they join.",
        miss: { 1: "Without `max`, `[2,3]` shrinks the first block.", 2: "6 touches 6, and closed ranges join.", 3: "There is a gap between 4 and 5." },
        code: "for start, end in sorted(intervals):\n    if merged and start <= merged[-1][1]:\n        merged[-1][1] = max(merged[-1][1], end)\n    else:\n        merged.append([start, end])",
      },
      {
        check: 3,
        q: "Why is keeping the interval that ends first safe, when removing the fewest?",
        picks: ["Swapping it into any best answer keeps it valid and as large", "It is always the shortest interval", "It starts first, so it can't clash", "Sorting by end is just faster than sorting by start"],
        answer: 0,
        why: "Everything else in a best answer starts after the earliest end, so the swap clashes with none of them.",
        miss: { 1: "An early end can still belong to a long interval.", 2: "The first to end need not be the first to start." },
      },
      {
        check: 4,
        q: "Which job sorts by **end** time?",
        picks: ["Merge Intervals", "Meeting Rooms II", "Remove the fewest so none overlap", "Insert Interval"],
        answer: 2,
        why: "Choosing what to keep sorts by end. Building blocks or counting overlap sorts by start.",
        miss: { 0: "Merging sorts by start.", 1: "Counting rooms sorts by start.", 3: "That list is already sorted." },
      },
      {
        check: 5,
        q: "A room is reused only if `heap[0] < start`. What happens on `[[1,5],[5,10]]`?",
        picks: ["Opens 2 rooms. It should be `<=`", "Opens 1 room, as it should", "Opens 0 rooms", "Crashes"],
        answer: 0,
        why: "5 < 5 is false, so a second room opens. The room freed at 5 is free at 5.",
        miss: { 1: "Strict `<` would not reuse the room.", 2: "Two meetings always need at least one room." },
      },
    ],
  });
})();
