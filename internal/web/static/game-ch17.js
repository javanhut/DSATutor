// Chapter 17, Greedy Algorithms. Levels: choosing a rule by racing it on the
// same talks, building a counterexample, the exchange swap, the jump-game
// frontier, skipping a failed block (gas station), coin sets that break
// greedy, and greedy set cover as an approximation.
(() => {
  "use strict";
  const { int, pick, shuffle, cells, picks, chips, box, ask } = LessonGames.kit;

  const whole = (text) => (/^-?\d+$/.test(String(text).trim()) ? Number(text) : NaN);
  const clear = (a, b) => a.e <= b.s || b.e <= a.s;

  // ---- Talks on a timeline ------------------------------------------------
  const RULES = {
    start: { name: "Earliest start", key: (t) => t.s },
    short: { name: "Shortest first", key: (t) => t.e - t.s },
    long: { name: "Longest first", key: (t) => -(t.e - t.s) },
    late: { name: "Latest end", key: (t) => -t.e },
    end: { name: "Earliest end", key: (t) => t.e },
    value: { name: "Most valuable", key: (t) => -t.v },
  };
  // Sort by the rule's key, then keep every talk that clashes with none kept.
  function scan(items, key) {
    const order = items.map((_, i) => i).sort((p, q) => key(items[p]) - key(items[q]) || items[p].e - items[q].e || items[p].s - items[q].s || p - q);
    const kept = [];
    for (const i of order) if (kept.every((j) => clear(items[i], items[j]))) kept.push(i);
    return kept;
  }
  const score = (items, set, weighted) => (weighted ? set.reduce((t, i) => t + items[i].v, 0) : set.length);
  // Every best schedule, by brute force (at most 8 talks).
  function bestSets(items, weighted) {
    let top = 0;
    let sets = [];
    for (let m = 0; m < 1 << items.length; m++) {
      const set = items.map((_, i) => i).filter((i) => m >> i & 1);
      if (!set.every((x, a) => set.every((y, b) => a === b || clear(items[x], items[y])))) continue;
      const v = score(items, set, weighted);
      if (v > top) { top = v; sets = []; }
      if (v === top) sets.push(set);
    }
    return { top, sets };
  }
  const bestScore = (items, weighted) => bestSets(items, weighted).top;
  const tidy = (items) => items.sort((a, b) => a.s - b.s || a.e - b.e);

  // Talks as bars on a shared time axis. cls(i), move(i), tag(i).
  function lanes(items, { cls, move, weighted }) {
    const span = Math.max(...items.map((t) => t.e));
    return `<div style="display:flex;flex-direction:column;gap:6px;width:min(560px,100%)">${items
      .map((t, i) => {
        const style = `position:absolute;top:2px;left:${(t.s / span) * 100}%;width:${((t.e - t.s) / span) * 100}%;min-width:36px;min-height:30px;padding:0 2px;font-size:12px;white-space:nowrap`;
        return `<div style="position:relative;height:36px;background:var(--panel-alt);border-radius:6px">${box(`${t.s}–${t.e}${weighted ? ` · ${t.v}` : ""}`, { move: move ? move(i) : "", cls: cls ? cls(i) : "", style })}</div>`;
      })
      .join("")}</div>`;
  }

  // A row of cells that never wraps, so two rows stay aligned on a phone.
  function strip(labels, { label, index, move, cls }) {
    const cell = (v, i) =>
      `<span style="flex:1 1 0;min-width:0;max-width:52px;display:flex;flex-direction:column;align-items:center;gap:2px">${index ? `<small style="font:400 12px var(--mono);color:var(--muted)">${i}</small>` : ""}${box(v === "" ? "\u00a0" : v, { move: move ? move(i) : "", cls: cls ? cls(i) : "", style: "min-width:0;width:100%;padding:6px 0;font-size:15px" })}</span>`;
    return `<div style="display:flex;align-items:flex-end;justify-content:center;gap:4px;width:min(560px,100%)">${label ? `<span class="g-row-label" style="min-width:0;padding-right:4px">${label}</span>` : ""}${labels.map(cell).join("")}</div>`;
  }

  // ---- 1. Pick the rule ------------------------------------------------------
  // Both bad rules must lose; the trap talks block two good ones each.
  function planted(rng) {
    const L = () => int(rng, 4, 5);
    const a = int(rng, 1, 2);
    const A = { s: a, e: a + L() };
    const B = { s: A.e + int(rng, 0, 1), e: 0 };
    B.e = B.s + L();
    const C = { s: B.e + int(rng, 0, 1), e: 0 };
    C.e = C.s + L();
    const items = [A, B, C, { s: 0, e: B.e }, { s: B.e - 1, e: B.e + 1 }];
    for (let k = int(rng, 0, 1); k > 0; k--) {
      const s = int(rng, 0, 12);
      items.push({ s, e: s + int(rng, 3, 6) });
    }
    return items.map((t) => ({ ...t, v: 1 }));
  }
  const FALLBACK = [[1, 5], [5, 9], [9, 13], [0, 9], [8, 10]].map(([s, e]) => ({ s, e, v: 1 }));
  const FALLBACK_W = [[0, 4, 6], [3, 7, 9], [6, 10, 5], [0, 10, 12], [4, 6, 2]].map(([s, e, v]) => ({ s, e, v }));

  const race = {
    id: "race",
    intro: {
      problem: "Talks share one room, and each bar is a talk with a start and end time. Two talks clash if their times overlap.",
      job: "Try a rule for picking talks and see how many fit. Find a rule that always wins, or say none is safe.",
      why: "Trying every combination of 40 talks takes about a trillion checks. A good rule needs only one sort.",
    },
    title: "Pick the rule",
    goal: "Try each rule on the same talks. Find the one that always wins.",
    takeaway: "A rule that sounds sensible can lose. Earliest end wins by an exchange argument. With values attached, no single rule is safe.",
    code: `def schedule(talks):
    chosen, free_at = [], 0
    for start, end in sorted(talks, key=lambda t: t[1]):
        if start >= free_at:
            chosen.append((start, end))
            free_at = end
    return chosen`,
    rounds: 3,
    setup(rng, round) {
      const weighted = round === 2;
      const wrong = weighted ? ["start", "short", "end", "value"] : ["start", "short"];
      for (let tries = 0; tries < 3000; tries++) {
        const items = weighted
          ? Array.from({ length: int(rng, 5, 6) }, () => { const s = int(rng, 0, 10); return { s, e: s + int(rng, 1, 6), v: int(rng, 1, 9) }; })
          : planted(rng);
        tidy(items);
        const top = bestScore(items, weighted);
        const got = (k) => score(items, scan(items, RULES[k].key), weighted);
        if (wrong.every((k) => got(k) < top) && (weighted || got("end") === top)) return { items, weighted, top, last: null, won: false };
      }
      const items = tidy(weighted ? FALLBACK_W : FALLBACK);
      return { items, weighted, top: bestScore(items, weighted), last: null, won: false };
    },
    prompt: (s) => (s.weighted ? "Each talk now has a value. Get the most total value. Try a rule." : "Fit as many talks as you can. Try a rule on these talks."),
    view(s) {
      const rules = s.weighted ? ["start", "short", "end", "value"] : ["start", "short", "end"];
      return (
        lanes(s.items, { weighted: s.weighted, cls: (i) => (s.last?.picks.includes(i) ? (s.won ? "is-good" : "is-mark") : "") }) +
        (s.last ? chips({ [s.last.name]: s.last.got, Best: s.top }) : "") +
        (s.won ? "" : picks([...rules.map((k) => ({ label: RULES[k].name, move: `rule:${k}` })), { label: "None is safe", move: "none" }]))
      );
    },
    play(s, move) {
      if (move === "none") {
        if (!s.weighted) return { ok: false, say: "One of these rules is safe here. Test them on the talks." };
        s.won = true;
        return { ok: true, say: "Right. No fixed rule wins once values differ. That needs DP." };
      }
      const k = move.split(":")[1];
      const picksNow = scan(s.items, RULES[k].key);
      const got = score(s.items, picksNow, s.weighted);
      s.last = { name: RULES[k].name, picks: picksNow, got };
      if (got < s.top) return { ok: false, say: `${RULES[k].name} gets ${got}. A better plan reaches ${s.top}. Look at what its first pick blocks.` };
      if (s.weighted) return { ok: false, say: "That matches here, by luck. Test it against the others." };
      s.won = true;
      return { ok: true, say: `${RULES[k].name} fits ${got}, the most possible.` };
    },
    best: (s) => (s.weighted ? "none" : "rule:end"),
    hint: (s) => (s.weighted ? "Try every rule. Does any one reach the best total?" : "Which rule leaves the most room after its first pick?"),
    done: (s) => s.won,
  };

  // ---- 2. Build a counterexample ----------------------------------------------
  const BAD = ["start", "short", "long", "late"];
  const FIXED_POOL = [[0, 10], [1, 3], [4, 6], [7, 9], [2, 5], [6, 8]].map(([s, e]) => ({ s, e, v: 1 }));
  // A small set of talks the rule gets wrong, if the pool has one.
  function breaking(pool, key) {
    for (let m = 1; m < 1 << pool.length; m++) {
      const set = pool.map((_, i) => i).filter((i) => m >> i & 1);
      if (set.length < 2 || set.length > 3) continue;
      const talks = set.map((i) => pool[i]);
      if (scan(talks, key).length < bestScore(talks, false)) return set;
    }
    return null;
  }

  const counter = {
    id: "counter",
    intro: {
      problem: "A greedy rule picks talks in a fixed order and skips any that clash. Some rules sound fine but fail on certain talks. Each bar is a talk.",
      job: "Click up to three talks to build a small case, then test the rule. Win by making it fit fewer than the best.",
      why: "One failing case proves a rule wrong. Testing tiny inputs before you code saves hours.",
    },
    title: "Break the rule",
    goal: "Pick talks that make the rule lose.",
    takeaway: "One counterexample is enough to reject a rule. Look for a pick that blocks two others.",
    rounds: 3,
    setup(rng) {
      const rule = pick(rng, BAD);
      for (let tries = 0; tries < 300; tries++) {
        const pool = tidy(Array.from({ length: 6 }, () => { const s = int(rng, 0, 10); return { s, e: s + int(rng, 1, 6), v: 1 }; }));
        const target = breaking(pool, RULES[rule].key);
        if (target) return { rule, pool, target, sel: [], last: null, won: false };
      }
      const pool = tidy([...FIXED_POOL]);
      return { rule: "start", pool, target: breaking(pool, RULES.start.key), sel: [], last: null, won: false };
    },
    prompt: (s) => `Choose up to three talks so that **${RULES[s.rule].name}** fits fewer than the best.`,
    view: (s) =>
      lanes(s.pool, { cls: (i) => (s.last?.picks.includes(i) ? "is-mark" : s.sel.includes(i) ? "is-on" : ""), move: (i) => !s.won && `toggle:${i}` }) +
      (s.last ? chips({ "Rule fits": s.last.got, Best: s.last.top }) : "") +
      (s.won ? "" : picks([{ label: "Test the rule", move: "test" }])),
    play(s, move) {
      if (move.startsWith("toggle:")) {
        const i = Number(move.split(":")[1]);
        if (s.sel.includes(i)) s.sel = s.sel.filter((x) => x !== i);
        else if (s.sel.length >= 3) return { ok: false, say: "Three talks are enough. Remove one first." };
        else s.sel.push(i);
        s.last = null;
        return { ok: true };
      }
      if (s.sel.length < 2) return { ok: false, say: "Pick at least two talks to compare." };
      const talks = s.sel.map((i) => s.pool[i]);
      const got = scan(talks, RULES[s.rule].key);
      const top = bestScore(talks, false);
      s.last = { picks: got.map((j) => s.sel[j]), got: got.length, top };
      if (got.length >= top) return { ok: false, say: `The rule still fits ${got.length}, the most possible. Find a first pick that blocks two others.` };
      s.won = true;
      return { ok: true, say: `${RULES[s.rule].name} fits ${got.length}, but ${top} fit. Rule broken.` };
    },
    best(s) {
      const stray = s.sel.find((i) => !s.target.includes(i));
      if (stray !== undefined) return `toggle:${stray}`;
      const missing = s.target.find((i) => !s.sel.includes(i));
      return missing !== undefined ? `toggle:${missing}` : "test";
    },
    hint: (s) => `Think about what ${RULES[s.rule].name.toLowerCase()} grabs first, and what that blocks.`,
    done: (s) => s.won,
  };

  // ---- 3. The exchange swap -----------------------------------------------------
  const fits = (s, t, slot) => {
    const prev = s.sched[slot - 1];
    const next = s.sched[slot + 1];
    return !s.sched.includes(t) && (prev === undefined || s.pool[t].s >= s.pool[prev].e) && (next === undefined || s.pool[t].e <= s.pool[next].s);
  };

  const swap = {
    id: "swap",
    intro: {
      problem: "The green bars are a best schedule of talks, with no clashes. The highlighted talk is one of its members.",
      job: "Click another talk to put in its place. The schedule must stay clash-free and keep the same number of talks.",
      why: "Showing a swap never hurts is how you prove a greedy choice is safe. It is called the exchange argument.",
    },
    title: "Swap it in",
    goal: "Replace one talk in the best schedule and keep it valid.",
    takeaway: "A talk can replace another if it ends before the next one starts. The earliest-ending talk always qualifies, so swapping it in loses nothing.",
    rounds: 3,
    setup(rng, round) {
      for (let tries = 0; tries < 500; tries++) {
        const pool = tidy(Array.from({ length: 7 }, () => { const s = int(rng, 0, 13); return { s, e: s + int(rng, 2, 5), v: 1 }; }));
        const { sets } = bestSets(pool, false);
        const threes = sets.filter((x) => x.length === 3);
        if (!threes.length) continue;
        const sched = pick(rng, threes);
        const s = { pool, sched, slot: round, done: false };
        const ok = pool.map((_, t) => t).filter((t) => fits(s, t, round));
        const no = pool.map((_, t) => t).filter((t) => !sched.includes(t) && !ok.includes(t));
        if (ok.length >= 1 && no.length >= 2) return s;
      }
      const pool = tidy([[0, 3], [1, 3], [2, 5], [3, 5], [3, 6], [4, 7], [5, 8], [6, 9], [7, 9]].map(([s, e]) => ({ s, e, v: 1 })));
      return { pool, sched: [0, 4, 7], slot: round, done: false };
    },
    prompt: () => "Swap the highlighted talk for another. The schedule must stay valid and the same size.",
    view: (s) =>
      lanes(s.pool, {
        cls: (i) => (i === s.sched[s.slot] && !s.done ? "is-on" : s.sched.includes(i) ? "is-good" : ""),
        move: (i) => !s.done && `swap:${i}`,
      }),
    play(s, move) {
      const t = Number(move.split(":")[1]);
      const out = s.pool[s.sched[s.slot]];
      const tt = s.pool[t];
      const prev = s.pool[s.sched[s.slot - 1]];
      const next = s.pool[s.sched[s.slot + 1]];
      if (s.sched.includes(t)) return { ok: false, say: "That talk is already in the schedule." };
      if (prev && tt.s < prev.e) return { ok: false, say: `It starts at ${tt.s}, before the talk ahead ends at ${prev.e}.` };
      if (next && tt.e > next.s) return { ok: false, say: `It ends at ${tt.e}, but the next talk starts at ${next.s}. They clash.` };
      s.sched[s.slot] = t;
      s.done = true;
      return { ok: true, say: tt.e <= out.e ? "Valid, same size, and it ends no later." : "Valid and same size. It ends later, but before the next one starts." };
    },
    best: (s) => `swap:${s.pool.map((_, t) => t).find((t) => fits(s, t, s.slot))}`,
    hint: () => "A swap fits if it ends before the next talk starts and starts after the previous one ends.",
    done: (s) => s.done,
  };

  // ---- 4. The jump-game frontier --------------------------------------------------
  // Furthest index reachable after 0, 1, 2... jumps.
  function frontiers(nums) {
    const out = [0];
    while (out.length < nums.length) {
      let far = out[out.length - 1];
      for (let i = 0; i <= out[out.length - 1]; i++) far = Math.max(far, i + nums[i]);
      if (far === out[out.length - 1]) break;
      out.push(Math.min(far, nums.length - 1));
      if (far >= nums.length - 1) break;
    }
    return out;
  }
  const farthest = (nums) => {
    let far = 0;
    for (let i = 0; i < nums.length && i <= far; i++) far = Math.max(far, i + nums[i]);
    return Math.min(far, nums.length - 1);
  };
  // What you reach by always taking the full jump.
  const stubborn = (nums) => {
    let i = 0;
    while (nums[i] > 0 && i + nums[i] <= nums.length - 1) i += nums[i];
    return i;
  };

  const reach = {
    id: "reach",
    intro: {
      problem: "Each box holds a number. Standing on a box, you can jump forward by up to that many boxes. You start on box 0.",
      job: "Click a box to see where it can land. Then type the answer the question asks for.",
      why: "Checking every path takes exponential time. One scan that tracks the farthest reach answers it in a single pass.",
    },
    title: "The frontier",
    goal: "Work out how far you can get. One path is not enough.",
    takeaway: "Everything up to your farthest reach is reachable. Scan it, push the frontier out, and stop only when you pass it.",
    code: `farthest = 0
for i, jump in enumerate(nums):
    if i > farthest:
        return False
    farthest = max(farthest, i + jump)
return True`,
    rounds: 3,
    setup(rng, round) {
      const n = [7, 8, 8][round];
      for (let tries = 0; tries < 2000; tries++) {
        const nums = Array.from({ length: n }, () => int(rng, 0, 4));
        const far = farthest(nums);
        const F = frontiers(nums);
        const ok = round === 0 ? far < n - 1 && far !== stubborn(nums) && far >= 2 : round === 1 ? far === n - 1 && stubborn(nums) < n - 1 : far === n - 1 && F.length - 1 >= 3;
        if (ok) return { nums, kind: round === 2 ? "jumps" : "reach", look: -1, solved: false };
      }
      return { nums: [2, 3, 1, 0, 0, 1, 2, 0], kind: "reach", look: -1, solved: false };
    },
    prompt: (s) =>
      s.kind === "reach"
        ? "From index 0, each cell lets you jump up to its number. Farthest index you can reach?"
        : "Same jumps. What is the fewest jumps to land on the last index?",
    view: (s) =>
      strip(s.nums, {
        index: true,
        move: (i) => `look:${i}`,
        cls: (i) => (i === s.look ? "is-on" : s.look >= 0 && i > s.look && i <= s.look + s.nums[s.look] ? "is-mark" : ""),
      }) + ask(s.kind, s.kind === "reach" ? "Farthest index" : "Fewest jumps"),
    play(s, move) {
      if (move.startsWith("look:")) {
        s.look = s.look === Number(move.split(":")[1]) ? -1 : Number(move.split(":")[1]);
        return { ok: true };
      }
      const v = whole(move.split("=")[1]);
      if (Number.isNaN(v)) return { ok: false, say: "Type a whole number." };
      const n = s.nums.length;
      const far = farthest(s.nums);
      if (s.kind === "reach") {
        if (v === far) { s.solved = true; return { ok: true, say: far === n - 1 ? `Yes, the last index. The frontier never stalled.` : `Yes. Every cell up to ${far} jumps no further.` }; }
        if (v < 0 || v >= n) return { ok: false, say: `Indices run 0 to ${n - 1}.` };
        if (v < far) {
          const i = s.nums.findIndex((x, k) => k <= v && k + x > v);
          return { ok: false, say: `You can go further. From index ${i} you can jump to ${i + s.nums[i]}.` };
        }
        return { ok: false, say: `Every cell up to ${far} jumps no further than ${far}. Index ${far + 1} is out of reach.` };
      }
      const F = frontiers(s.nums);
      if (v === F.length - 1) { s.solved = true; return { ok: true, say: `Yes. After each jump you reach ${F.slice(1).join(", ")}.` }; }
      return { ok: false, say: `Furthest index after each jump: ${F.slice(1).join(", ")}. Count the jumps to reach ${n - 1}.` };
    },
    best: (s) => (s.kind === "reach" ? `reach=${farthest(s.nums)}` : `jumps=${frontiers(s.nums).length - 1}`),
    hint: () => "Click a cell to see where it can land. The reachable cells form one block.",
    done: (s) => !!s.solved,
  };

  // ---- 5. Gas station: skip the failed block ---------------------------------
  // Fuel left at each station when starting at s, up to the first failure.
  function drive(gain, s) {
    const trace = [];
    let tank = 0;
    for (let i = s; i < gain.length; i++) {
      tank += gain[i];
      trace.push(tank);
      if (tank < 0) return { fail: i, trace };
    }
    return { fail: -1, trace };
  }

  const gas = {
    id: "gas",
    intro: {
      problem: "Gas stations sit along a road. Each number is fuel gained there minus the cost to reach the next. The tank row is your fuel as you drive from the start.",
      job: "You begin at the highlighted station. When the tank goes negative, click the station to start from next. Win by finding a start that works.",
      why: "Trying every start repeats work. Knowing which starts are hopeless solves it in one pass.",
    },
    title: "Skip the block",
    goal: "When the tank runs dry, choose the next station to start from.",
    takeaway: "Every start inside a failed stretch arrives with no more fuel than the first one did, so it fails too. Jump past the whole block.",
    code: `start = tank = 0
for i in range(n):
    tank += gain[i]
    if tank < 0:
        start, tank = i + 1, 0`,
    rounds: 3,
    setup(rng, round) {
      const n = [6, 7, 8][round];
      for (let tries = 0; tries < 3000; tries++) {
        const gain = Array.from({ length: n }, () => int(rng, -3, 4));
        if (gain.reduce((t, x) => t + x, 0) < 0) continue;
        let s = 0;
        let fails = 0;
        let long = false;
        for (;;) {
          const d = drive(gain, s);
          if (d.fail < 0) break;
          fails++;
          if (d.fail - s >= 2) long = true;
          s = d.fail + 1;
        }
        if (fails >= (round === 2 ? 2 : 1) && long && s < n) return { gain, s: 0 };
      }
      return { gain: [2, -1, -2, 3, -1, 2], s: 0 };
    },
    prompt(s) {
      const d = drive(s.gain, s.s);
      return d.fail < 0 ? "No stall. This start works." : `Start at **${s.s}**. The tank goes negative at station ${d.fail}. Where do you start next?`;
    },
    view(s) {
      const d = drive(s.gain, s.s);
      return (
        strip(s.gain.map((g) => (g > 0 ? `+${g}` : `${g}`)), {
          index: true, label: "gas",
          move: (i) => `start:${i}`,
          cls: (i) => (i < s.s ? "is-dim" : i === s.s ? "is-on" : ""),
        }) +
        strip(s.gain.map((_, i) => (i >= s.s && i - s.s < d.trace.length ? d.trace[i - s.s] : "")), {
          label: "tank",
          cls: (i) => (i === d.fail ? "is-bad" : ""),
        })
      );
    },
    play(s, move) {
      const p = Number(move.split(":")[1]);
      const d = drive(s.gain, s.s);
      if (p === s.s) return { ok: false, say: "That is the start that just failed." };
      if (p < s.s) return { ok: false, say: `Station ${p} was ruled out already.` };
      if (p <= d.fail) return { ok: false, say: `From ${p} the tank dies by station ${drive(s.gain, p).fail}. You reached ${p} with fuel to spare and still failed at ${d.fail}.` };
      if (p > d.fail + 1 && drive(s.gain, p).fail >= 0) return { ok: false, say: `You skipped station ${d.fail + 1}. Nothing has ruled it out yet.` };
      const from = s.s;
      s.s = p;
      return { ok: true, say: `Stations ${from} to ${d.fail} are out.` };
    },
    best: (s) => `start:${drive(s.gain, s.s).fail + 1}`,
    hint: () => "You arrived at every station in the failed stretch with fuel to spare. What does that say about starting there?",
    done: (s) => drive(s.gain, s.s).fail < 0,
  };

  // ---- 6. Coin sets that break greedy --------------------------------------------
  const LIMIT = 20;
  const greedyList = (coins, a) => {
    const out = [];
    for (const c of [...coins].sort((x, y) => y - x)) while (a >= c) { out.push(c); a -= c; }
    return out;
  };
  const optimalList = (coins, a) => {
    const d = [[]];
    for (let x = 1; x <= a; x++) {
      let b = null;
      for (const c of coins) if (c <= x && (!b || d[x - c].length + 1 < b.length)) b = [...d[x - c], c];
      d[x] = b;
    }
    return d[a];
  };
  const firstLoss = (coins) => {
    for (let a = 1; a <= LIMIT; a++) if (greedyList(coins, a).length > optimalList(coins, a).length) return a;
    return 0;
  };
  const wins = (s, extra) => (s.goal === "break") === !!firstLoss([...s.base, ...extra]);
  // Some choice of k extra coins that meets the goal.
  function solution(s) {
    const spare = s.pool;
    const go = (from, chosen) => {
      if (chosen.length === s.k) return wins(s, chosen) ? chosen : null;
      for (let i = from; i < spare.length; i++) {
        const r = go(i + 1, [...chosen, spare[i]]);
        if (r) return r;
      }
      return null;
    };
    return go(0, []);
  }

  const VARIANTS = [
    [{ base: [1], k: 2, goal: "break" }, { base: [1, 2], k: 2, goal: "break" }],
    [{ base: [1], k: 2, goal: "hold" }, { base: [1, 2], k: 1, goal: "hold" }, { base: [1, 5], k: 1, goal: "hold" }],
    [{ base: [1, 5, 10], k: 1, goal: "break" }, { base: [1, 3, 4], k: 1, goal: "hold" }, { base: [1, 5, 10], k: 1, goal: "hold" }],
  ];

  const coinset = {
    id: "coinset",
    intro: {
      problem: "Greedy pays an amount by taking the biggest coin that fits. With some coin sets it uses more coins than needed. You hold some coins and may add more.",
      job: "Click coins to add, then test them. The prompt says whether greedy must fail or must always be right.",
      why: "Real money is built so greedy works. Knowing why helps you spot when it will not.",
    },
    title: "Design coins",
    goal: "Choose coins so greedy breaks, or so it is safe.",
    takeaway: "Greedy is only safe for special coin sets, like each coin a multiple of the one below. Odd sets break it fast.",
    code: `def greedy(coins, amount):
    count = 0
    for coin in sorted(coins, reverse=True):
        count += amount // coin
        amount %= coin
    return count`,
    rounds: 3,
    setup(rng, round) {
      const v = pick(rng, VARIANTS[round]);
      const pool = Array.from({ length: 9 }, (_, i) => i + 2).filter((c) => !v.base.includes(c));
      return { ...v, pool, sel: [], last: null, won: false };
    },
    prompt: (s) =>
      s.goal === "break"
        ? `You hold ${s.base.join(", ")}. Add ${s.k} coin${s.k > 1 ? "s" : ""} so greedy loses at some amount up to ${LIMIT}.`
        : `You hold ${s.base.join(", ")}. Add ${s.k} coin${s.k > 1 ? "s" : ""} so greedy never loses up to ${LIMIT}.`,
    view: (s) =>
      chips({ Coins: [...s.base, ...s.sel].sort((a, b) => a - b).join(", ") }) +
      cells(s.pool, { move: (c) => !s.won && `coin:${c}`, cls: (c) => (s.sel.includes(c) ? "is-on" : "") }) +
      (s.last ? chips({ Amount: s.last.a, Greedy: s.last.g.join("+"), Best: s.last.o.join("+") }) : "") +
      (s.won ? "" : picks([{ label: "Test the coins", move: "test" }])),
    play(s, move) {
      if (move.startsWith("coin:")) {
        const c = Number(move.split(":")[1]);
        if (s.sel.includes(c)) s.sel = s.sel.filter((x) => x !== c);
        else if (s.sel.length >= s.k) return { ok: false, say: `You may add only ${s.k}. Remove one first.` };
        else s.sel.push(c);
        s.last = null;
        return { ok: true };
      }
      if (s.sel.length !== s.k) return { ok: false, say: `Choose ${s.k} coin${s.k > 1 ? "s" : ""} first.` };
      const coins = [...s.base, ...s.sel];
      const a = firstLoss(coins);
      if (a) s.last = { a, g: greedyList(coins, a), o: optimalList(coins, a) };
      if (s.goal === "break") {
        if (!a) return { ok: false, say: `Greedy is right at every amount to ${LIMIT} with those coins. Try a less tidy set.` };
        s.won = true;
        return { ok: true, say: `At ${a} greedy uses ${s.last.g.length} coins, but ${s.last.o.length} is enough.` };
      }
      if (a) return { ok: false, say: `Greedy loses at ${a}: ${s.last.g.length} coins when ${s.last.o.length} would do.` };
      s.won = true;
      return { ok: true, say: `Greedy never loses to ${LIMIT} with these coins.` };
    },
    best(s) {
      const want = solution(s);
      const stray = s.sel.find((c) => !want.includes(c));
      if (stray !== undefined) return `coin:${stray}`;
      const missing = want.find((c) => !s.sel.includes(c));
      return missing !== undefined ? `coin:${missing}` : "test";
    },
    hint: (s) => (s.goal === "break" ? "Try a coin just above a half of another, like 3 beside 4." : "Safe sets are tidy: each coin goes into the next one cleanly."),
    done: (s) => s.won,
  };

  // ---- 7. Set cover: greedy as an approximation ------------------------------------
  const gain = (sets, i, seen) => sets[i].filter((x) => !seen.has(x)).length;
  // Shortest and longest greedy run, over every way of breaking ties.
  function greedyRange(sets, universe) {
    const go = (seen) => {
      if (universe.every((x) => seen.has(x))) return [0, 0];
      const g = sets.map((_, i) => gain(sets, i, seen));
      const top = Math.max(...g);
      if (!top) return [Infinity, Infinity];
      let lo = Infinity;
      let hi = 0;
      g.forEach((v, i) => {
        if (v !== top) return;
        const [a, b] = go(new Set([...seen, ...sets[i]]));
        lo = Math.min(lo, a + 1);
        hi = Math.max(hi, b + 1);
      });
      return [lo, hi];
    };
    return go(new Set());
  }
  function fewestSets(sets, universe) {
    let best = sets.length;
    for (let m = 1; m < 1 << sets.length; m++) {
      const used = sets.filter((_, i) => m >> i & 1);
      if (used.length < best && universe.every((x) => used.some((st) => st.includes(x)))) best = used.length;
    }
    return best;
  }
  const NAMES = "ABCDEFG";
  const allIn = (s) => s.universe.every((x) => s.chosen.some((k) => s.sets[k].includes(x)));

  const cover = {
    id: "cover",
    intro: {
      problem: "A set of numbered items must be covered by choosing sets. Each button is one set. Covered items turn green.",
      job: "Keep clicking the set that covers the most items not yet green. Stop when everything is covered.",
      why: "Finding the fewest sets is very hard. Greedy gets close, fast, and is used in practice.",
    },
    title: "Cover it",
    goal: "Play greedy yourself: always take the set with the most new items.",
    takeaway: "Greedy set cover is fast and close, within a log factor, but not always exact. When no exact fast method exists, close is the goal.",
    code: `uncovered = set(universe)
chosen = []
while uncovered:
    best = max(sets, key=lambda s: len(uncovered & s))
    chosen.append(best)
    uncovered -= best`,
    rounds: 3,
    setup(rng, round) {
      const U = [8, 9, 10][round];
      const universe = Array.from({ length: U }, (_, i) => i + 1);
      for (let tries = 0; tries < 1500; tries++) {
        const sets = Array.from({ length: round === 2 ? 6 : 5 }, () => distinct(rng, int(rng, 2, 5), U)).map((x) => x.sort((p, q) => p - q));
        if (!universe.every((x) => sets.some((st) => st.includes(x)))) continue;
        const opt = fewestSets(sets, universe);
        const [lo, hi] = greedyRange(sets, universe);
        if (opt >= 2 && hi >= 3 && (round < 2 || lo > opt)) return { universe, sets, chosen: [], opt };
      }
      const sets = shuffle(rng, [[1, 2, 3], [4, 5, 6], [2, 3, 4, 5], [1, 6]]);
      return { universe: [1, 2, 3, 4, 5, 6], sets, chosen: [], opt: 2 };
    },
    prompt: () => "Take one set at a time: the one covering the most items not yet covered.",
    view(s) {
      const seen = new Set(s.chosen.flatMap((i) => s.sets[i]));
      return (
        cells(s.universe, { cls: (x) => (seen.has(x) ? "is-good" : "") }) +
        picks(s.sets.map((st, i) => ({ label: `${NAMES[i]}: ${st.join(" ")}`, move: `set:${i}`, cls: s.chosen.includes(i) ? "is-good" : "" })), { wide: true })
      );
    },
    play(s, move) {
      const i = Number(move.split(":")[1]);
      if (s.chosen.includes(i)) return { ok: true };
      const seen = new Set(s.chosen.flatMap((k) => s.sets[k]));
      const mine = gain(s.sets, i, seen);
      const top = Math.max(...s.sets.map((_, k) => gain(s.sets, k, seen)));
      if (mine < top) return { ok: false, say: `${NAMES[i]} adds ${mine} new item${mine === 1 ? "" : "s"}. Another set adds ${top}.` };
      s.chosen.push(i);
      if (allIn(s))
        return { ok: true, say: s.chosen.length > s.opt ? `Greedy used ${s.chosen.length} sets. The best possible is ${s.opt}. Close, not exact.` : `Greedy used ${s.chosen.length} sets, the best possible here.` };
      return { ok: true, say: `${NAMES[i]} adds ${mine} new.` };
    },
    best(s) {
      const seen = new Set(s.chosen.flatMap((k) => s.sets[k]));
      const g = s.sets.map((_, k) => gain(s.sets, k, seen));
      return `set:${g.indexOf(Math.max(...g))}`;
    },
    hint: () => "For each set, count only the items still unshaded.",
    done: allIn,
  };
  function distinct(rng, n, top) {
    return shuffle(rng, Array.from({ length: top }, (_, i) => i + 1)).slice(0, n);
  }

  LessonGames.add(17, {
    levels: [race, counter, swap, reach, gas, coinset, cover],
    forge: [
      {
        completion: 0,
        brief: "Match the fewest cookies to children. Smallest cookie first.",
        decoys: ["sorted(cookies, reverse=True)", "cookie > greed[child]", "child = cookie"],
        takeaway: "Serve the least greedy child the smallest cookie that works. A cookie too small for them is too small for everyone waiting.",
      },
    ],
    boss: [
      { check: 0, q: "To fit the most non-overlapping talks, which greedy rule is always optimal?", picks: ["Earliest end", "Shortest first", "Earliest start", "Fewest overlaps"], answer: 0, why: "Earliest end can replace the first talk of any best schedule. The others have counterexamples.", miss: { 1: "[1,5], [4,7], [6,10]: shortest takes [4,7] and gets 1, not 2.", 2: "[0,10], [1,2], [3,4]: earliest start takes the long one." } },
      { check: 1, q: "Fewest coins for any coin set and an amount. Best fit?", picks: ["DP over amounts", "Largest coin first", "A sliding window", "Binary search on the count"], answer: 0, why: "With 1, 3, 4 and amount 6 greedy gives 3 coins. 3+3 needs 2, and DP finds it.", miss: { 1: "That breaks on 1, 3, 4." } },
      { check: 2, q: "What does `canJump([3, 2, 1, 0, 4])` return?", code: "farthest = 0\nfor i, jump in enumerate(nums):\n    if i > farthest:\n        return False\n    farthest = max(farthest, i + jump)\nreturn True", picks: ["False: the frontier stalls at 3", "True: jump 3, then 1", "True: farthest reaches 4", "False: index 4 is 0"], answer: 0, why: "Every cell before the 0 reaches exactly index 3. At i = 4, 4 > 3, so it returns False.", miss: { 1: "Index 3 holds a 0, so you cannot move on from there." } },
      { check: 3, q: "When can you drop the DP table and use greedy?", picks: ["When you can prove one option is always among the best", "When the input is small", "When the answer is a count", "Never, DP is always safer"], answer: 0, why: "DP tries every option. If one is provably always best, the table always picks it.", miss: { 1: "Small inputs hide counterexamples. Proof matters." } },
      { check: 4, q: "Which is the exchange argument for earliest end?", picks: ["Swap the best schedule's first talk for the earliest-ending one: still valid, same size", "Swap in the shortest talk: size always grows", "Try every schedule and compare", "Show the earliest-ending talk is longest"], answer: 0, why: "It ends no later, so it clashes with nothing after. Some best schedule starts with it.", miss: { 1: "Size cannot grow past the optimum." } },
      { check: 5, q: "0/1 knapsack, capacity 50: (10, 60), (20, 100), (30, 120). Best ratio first gets?", picks: ["Greedy 160, optimal 220", "Greedy 220, optimal 220", "Greedy 240, optimal 240", "Greedy 180, optimal 220"], answer: 0, why: "Ratios 6, 5, 4: greedy takes 10 and 20, then 30 won't fit. 20 and 30 give 220.", miss: { 2: "240 needs splitting an item, the fractional version." } },
      { check: 6, q: "Gas Station: the tank dies at i. Why skip every start up to i?", picks: ["Each arrives at i with no more fuel than the failed start", "Those stations have no gas", "They are all behind the answer", "It saves a sort"], answer: 0, why: "Starting later inside the block means leaving behind fuel that was at least 0. So you fail at or before i.", miss: { 1: "Their gas is irrelevant to the argument." } },
    ],
  });
})();
