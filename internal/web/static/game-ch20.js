// Chapter 20, Bit Manipulation. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, box, bin, esc } = LessonGames.kit;

  const pop = (x) => x.toString(2).split("").filter((b) => b === "1").length;
  // The lowest `w` bits of x, most significant first.
  const bitsOf = (x, w) => Array.from({ length: w }, (_, i) => (x >> (w - 1 - i)) & 1);
  const lamps = (x, w, opts = {}) =>
    cells(bitsOf(x, w), { ...opts, cls: (i) => (bitsOf(x, w)[i] ? "is-on" : "") + (opts.cls ? ` ${opts.cls(i)}` : "") });
  const weight = (w) => (i) => String(2 ** (w - 1 - i));

  // ---- 1. Flip lamps to reach a number --------------------------------------------
  const flip = {
    id: "flip",
    intro: {
      problem: "A row of lamps shows a number in binary. Each lamp is worth a power of two, written below it. The lit lamps add up.",
      job: "Flip lamps until the row shows the goal number, using no more flips than needed.",
      why: "Computers store every number this way. Seeing which bits differ is how they compare and edit values.",
    },
    title: "Lamp flipper",
    goal: "Reach the goal number by flipping lamps, using the fewest flips.",
    takeaway: "Each lamp is worth a power of two. The bits where two numbers differ are exactly the flips you need.",
    rounds: 3,
    setup(rng, round) {
      const w = 6;
      for (;;) {
        const x = int(rng, 0, 2 ** w - 1);
        const t = int(rng, 0, 2 ** w - 1);
        const d = pop(x ^ t);
        if (d === round + 2) return { w, x, t, budget: d, used: 0 };
      }
    },
    prompt: (s) => `Make the lamps show **${s.t}**. You have ${s.budget - s.used} flips.`,
    view(s) {
      return lamps(s.x, s.w, { index: false, tag: weight(s.w), move: (i) => `lamp:${i}` }) + chips({ Showing: s.x, Goal: s.t });
    },
    play(s, move) {
      const i = Number(move.split(":")[1]);
      const bit = 1 << (s.w - 1 - i);
      s.x ^= bit;
      s.used++;
      if (s.x === s.t) return { ok: true, say: "Exactly that number." };
      const left = s.budget - s.used;
      if (pop(s.x ^ s.t) > left) return { ok: false, reset: true, say: `Lamp ${bit} already matched the goal. Now ${pop(s.x ^ s.t)} flips are needed and ${left} are left.` };
      return { ok: true, say: "" };
    },
    best(s) {
      const d = s.x ^ s.t;
      for (let i = 0; i < s.w; i++) if (d & (1 << (s.w - 1 - i))) return `lamp:${i}`;
    },
    hint: () => "Write the goal in powers of two. Which lamps disagree?",
    done: (s) => s.x === s.t,
  };

  // ---- 2. & | ^ and shifts on lamp rows ----------------------------------------------
  const OPS = {
    "&": { f: (a, b) => a & b, why: (x, y) => `A has ${x}, B has ${y}. AND needs both.` },
    "|": { f: (a, b) => a | b, why: (x, y) => `A has ${x}, B has ${y}. OR needs just one.` },
    "^": { f: (a, b) => a ^ b, why: (x, y) => `A has ${x}, B has ${y}. XOR is on only when they differ.` },
  };
  const gates = {
    id: "gates",
    intro: {
      problem: "Bit operators combine two numbers column by column. A, B and the result are rows of lamps, and a lit lamp is a 1.",
      job: "Click result lamps to show what the operator gives, then press Check.",
      why: "Flags, permissions and masks are packed into bits and edited with these operators.",
    },
    title: "Gate rows",
    goal: "Light the result row the operator would produce.",
    takeaway: "Operators work one column at a time: & needs both, | needs either, ^ needs exactly one. Shifts slide the whole row.",
    rounds: 4,
    setup(rng, round) {
      const w = 6;
      const op = ["&", "|", "^", pick(rng, ["<<", ">>"])][round];
      let a = int(rng, 1, 63);
      const b = int(rng, 1, 63);
      if (op === "<<") a = int(rng, 1, 15);
      const k = int(rng, 1, 2);
      const want = op === "<<" ? a << k : op === ">>" ? a >> k : OPS[op].f(a, b);
      return { w, op, a, b, k, want, res: 0 };
    },
    prompt: (s) => (s.op === "<<" || s.op === ">>" ? `Light the lamps of **A ${s.op} ${s.k}**. Click lamps, then check.` : `Light the lamps of **A ${s.op} B**. Click lamps, then check.`),
    view(s) {
      const sh = s.op === "<<" || s.op === ">>";
      return (
        lamps(s.a, s.w, { label: "A", tag: weight(s.w) }) +
        (sh ? "" : lamps(s.b, s.w, { label: "B" })) +
        lamps(s.res, s.w, { label: "Result", move: (i) => `lamp:${i}` }) +
        picks([{ label: "Check", move: "check" }])
      );
    },
    play(s, move) {
      if (move.startsWith("lamp:")) {
        s.res ^= 1 << (s.w - 1 - Number(move.split(":")[1]));
        return { ok: true, say: "" };
      }
      if (s.res === s.want) return { ok: true, say: `${s.a} ${s.op} ${s.op === "<<" || s.op === ">>" ? s.k : s.b} = ${s.want}.` };
      const d = s.res ^ s.want;
      const i = bitsOf(d, s.w).indexOf(1);
      const bit = 1 << (s.w - 1 - i);
      if (s.op === "<<" || s.op === ">>") return { ok: false, say: `Everything slides ${s.k} ${s.op === "<<" ? "left" : "right"}. Lamp ${bit} should be ${s.want & bit ? "on" : "off"}.` };
      return { ok: false, say: `Lamp ${bit}: ${OPS[s.op].why((s.a & bit) > 0 ? "on" : "off", (s.b & bit) > 0 ? "on" : "off")}` };
    },
    best(s) {
      const d = s.res ^ s.want;
      if (!d) return "check";
      return `lamp:${bitsOf(d, s.w).indexOf(1)}`;
    },
    hint: () => "Go column by column. Look at one lamp pair at a time.",
    done: (s) => s.res === s.want && s.checked === true,
  };
  // The check press marks the round finished.
  const gatesPlay = gates.play;
  gates.play = (s, move) => {
    const r = gatesPlay(s, move);
    if (move === "check" && r.ok) s.checked = true;
    return r;
  };

  // ---- 3. x & (x - 1) -----------------------------------------------------------------
  const clear = {
    id: "clear",
    intro: {
      problem: "A number shows as lit lamps. Pressing x & (x - 1) or x >> 1 changes the row. The dim row shows x - 1.",
      job: "Switch every lamp off, or say whether the number is a power of two, within the press budget.",
      why: "Counting bits and testing powers of two in one step is a classic speed-up.",
    },
    title: "Switch off the lowest",
    goal: "Turn every lamp off, or decide fast, in few presses.",
    takeaway: "`x & (x - 1)` switches off exactly the lowest lit lamp. Zero afterwards means there was only one: a power of two.",
    code: `while x:
    x &= x - 1
    count += 1`,
    rounds: 3,
    setup(rng, round) {
      if (round === 2) {
        const p = int(rng, 5, 11);
        const x = rng() < 0.5 ? 2 ** p : 2 ** p + 2 ** int(rng, 1, p - 2);
        return { mode: "pow", x, pressed: false, used: 0, budget: 1, answered: false };
      }
      const w = 6;
      const k = round === 0 ? 2 : 3;
      const ps = distinct(rng, k, round === 0 ? 1 : 0, w - 1);
      const x = ps.reduce((a, p) => a | (1 << p), 0);
      return { mode: "clear", w, x, used: 0, budget: k, answered: false };
    },
    prompt: (s) => (s.mode === "pow" ? `Is **${s.x}** a power of two? You may press once.` : `Switch all lamps off. You have ${s.budget - s.used} presses.`),
    view(s) {
      if (s.mode === "pow")
        return chips({ x: s.x, "x & (x - 1)": s.pressed ? s.x & (s.x - 1) : "?" }) + picks([{ label: "Press: x & (x - 1)", move: "and" }, { label: "Yes", move: "yes" }, { label: "No", move: "no" }]);
      return (
        lamps(s.x, s.w, { label: "x", tag: weight(s.w) }) +
        lamps(Math.max(s.x - 1, 0), s.w, { label: "x - 1", cls: () => "is-dim" }) +
        picks([{ label: "x = x & (x - 1)", move: "and" }, { label: "x = x >> 1", move: "shift" }])
      );
    },
    play(s, move) {
      if (s.mode === "pow") {
        if (move === "and") { s.pressed = true; return { ok: true, say: "" }; }
        const isPow = (s.x & (s.x - 1)) === 0;
        if ((move === "yes") !== isPow) return { ok: false, say: s.pressed ? `${s.x} & ${s.x - 1} = ${s.x & (s.x - 1)}.` : "Press first. What does the result tell you?" };
        s.answered = true;
        return { ok: true, say: isPow ? "Zero left: one lamp only." : "Something is left: more than one lamp." };
      }
      s.x = move === "and" ? s.x & (s.x - 1) : s.x >> 1;
      s.used++;
      if (!s.x) return { ok: true, say: "All off." };
      const left = s.budget - s.used;
      if (pop(s.x) > left) return { ok: false, reset: true, say: `${pop(s.x)} lamps are still lit and ${left} presses are left. That press switched nothing off.` };
      return { ok: true, say: "" };
    },
    best: (s) => (s.mode === "pow" ? (s.pressed ? ((s.x & (s.x - 1)) === 0 ? "yes" : "no") : "and") : "and"),
    hint: () => "Compare x with x - 1. Which lamps change?",
    done: (s) => (s.mode === "pow" ? s.answered : s.x === 0),
  };

  // ---- 4. XOR cancels twins ---------------------------------------------------------------
  const FOLDS = { "+": "Add them up: +", "|": "OR them together: |", "^": "XOR them together: ^" };
  const twins = {
    id: "twins",
    intro: {
      problem: "Every number appears twice, except one with no twin. You have one register (a number) and may fold numbers into it with one operator.",
      job: "Choose the operator and where the register starts. Fold every number in, then claim the register as the loner.",
      why: "Finding the odd one out in a huge list with no extra memory is a common interview question.",
    },
    title: "Find the loner",
    goal: "Every number has a twin except one. Find it with one register.",
    takeaway: "x ^ x is 0 and x ^ 0 is x, in any order. Fold everything into one register starting at 0: twins vanish.",
    code: `loner = 0
for x in nums:
    loner ^= x`,
    rounds: 3,
    setup(rng, round) {
      const pairs = [2, 3, 4][round];
      const vals = distinct(rng, pairs + 1, 1, 63);
      const nums = shuffle(rng, [...vals, ...vals.slice(1)]);
      return { nums, loner: vals[0], ops: shuffle(rng, Object.keys(FOLDS)), op: null, start: null, reg: 0, folded: [], claimed: false };
    },
    prompt: (s) => (s.op === null ? "Pick how numbers fold into the register." : "Tap numbers to fold them into the register. Only one register is allowed."),
    view(s) {
      if (s.op === null) return picks(s.ops.map((o) => ({ label: FOLDS[o], move: `op:${o}` })));
      return (
        (s.start === null ? picks([{ label: "Start the register at 0", move: "start:zero" }, { label: "Start it at the first number", move: "start:first" }]) : lamps(s.reg, 6, { label: "register" })) +
        chips({ Register: s.reg }) +
        `<div class="g-row">${s.nums.map((v, i) => box(v, { move: `fold:${i}`, cls: s.folded.includes(i) || (s.start === "first" && i === 0) ? "is-dim" : "", key: `n${i}` })).join("")}</div>` +
        picks([{ label: "Write them in a list instead", move: "list" }, { label: "The register is the loner", move: "claim" }])
      );
    },
    play(s, move) {
      if (move.startsWith("op:")) {
        s.op = move.split(":")[1];
        return { ok: true, say: "" };
      }
      if (move === "list") return { ok: false, say: "A list grows with the input. You get one register." };
      if (move.startsWith("start:")) {
        if (s.start !== null) return { ok: false, say: "Already started." };
        s.start = move.split(":")[1];
        s.reg = s.start === "zero" ? 0 : s.nums[0];
        return { ok: true, say: s.start === "zero" ? "" : "Started at the first number. Don't fold it in again." };
      }
      if (move === "claim") {
        const all = s.nums.every((_, i) => s.folded.includes(i) || (s.start === "first" && i === 0));
        if (!all) return { ok: false, say: "Some numbers aren't in the register yet." };
        if (s.op !== "^") return { ok: false, reset: true, say: s.reg === s.loner ? `That matched by luck. \`${s.op}\` does not cancel twins.` : `The register is ${s.reg}, but the loner is ${s.loner}. With \`${s.op}\` the twins did not cancel.` };
        s.claimed = true;
        return { ok: true, say: `${s.reg}. Every twin cancelled.` };
      }
      const i = Number(move.split(":")[1]);
      if (s.start === null) return { ok: false, say: "Choose where the register starts first." };
      if (s.folded.includes(i)) return { ok: false, say: "Already folded in." };
      if (s.start === "first" && i === 0) return { ok: false, say: `${s.nums[0]} is already in the register. Folding it again cancels it.` };
      s.reg = s.op === "+" ? s.reg + s.nums[i] : s.op === "|" ? s.reg | s.nums[i] : s.reg ^ s.nums[i];
      s.folded.push(i);
      return { ok: true, say: "" };
    },
    best(s) {
      if (s.op === null) return "op:^";
      if (s.start === null) return "start:zero";
      const i = s.nums.findIndex((_, k) => !s.folded.includes(k) && !(s.start === "first" && k === 0));
      return i < 0 ? "claim" : `fold:${i}`;
    },
    hint: () => "What is a number XOR itself?",
    done: (s) => s.claimed,
  };

  // ---- 5. Build bit by bit: make room, drop in ------------------------------------------------
  const build = {
    id: "build",
    intro: {
      problem: "You want a number's bits in reverse order. n holds the bits still to move. res is built up one bit at a time.",
      job: "Move every bit of n into res, reversed, using Make room and Drop in.",
      why: "Bit reversal appears in signal processing, and building results bit by bit is a core skill.",
    },
    title: "Reverse the bits",
    goal: "Reverse the lamps, one bit at a time.",
    takeaway: "Make room first (`res << 1`), then drop the bit in (`| bit`). Loop the full width: leading zeros count.",
    code: `for _ in range(32):
    res = (res << 1) | (n & 1)
    n >>= 1`,
    rounds: 3,
    setup(rng, round) {
      const w = [4, 5, 6][round];
      return { w, n: int(rng, 1, 2 ** (w - 1) - 1), res: 0, k: 0, phase: 0 };
    },
    prompt: (s) => `Move the bits of n into res, reversed. Round ${Math.min(s.k + 1, s.w)} of ${s.w}.`,
    view(s) {
      return lamps(s.n, s.w, { label: "n", tag: weight(s.w) }) + lamps(s.res, s.w, { label: "res" }) + picks([{ label: "Make room: res << 1", move: "room" }, { label: "Drop in n's lowest bit, n >> 1", move: "drop" }, { label: "Stop, n is 0", move: "stop" }]);
    },
    play(s, move) {
      if (move === "stop") return { ok: false, say: s.n ? `n still holds bits.` : `n is 0, but ${s.w - s.k} rounds remain. Leading zeros become trailing zeros of res.` };
      if (move === "room") {
        if (s.phase) return { ok: false, say: "Two shifts in a row leave a gap. Drop the bit in." };
        s.res <<= 1;
        s.phase = 1;
        return { ok: true, say: "" };
      }
      if (!s.phase) return { ok: false, say: "The bit would land, then the next shift pushes everything one place too high. Make room first." };
      s.res |= s.n & 1;
      s.n >>= 1;
      s.k++;
      s.phase = 0;
      return { ok: true, say: "" };
    },
    best: (s) => (s.phase ? "drop" : "room"),
    hint: () => "Shift res left first, then place the bit.",
    done: (s) => s.k >= s.w,
  };

  // ---- 6. Two's complement and the mask ------------------------------------------------------------
  const signed = (u) => (u > 31 ? u - 64 : u);
  const reach = (x, t, depth) => {
    if (x === t) return 0;
    let fr = [x];
    for (let d = 1; d <= depth; d++) {
      const next = [];
      for (const v of fr) for (const y of [-v - 1, v + 1, v - 1]) { if (y === t) return d; next.push(y); }
      fr = next;
    }
    return Infinity;
  };
  const signs = {
    id: "signs",
    intro: {
      problem: "Negative numbers need a place in the lamps, and the top lamp is special. Python also never runs out of leading bits, so negatives behave differently there.",
      job: "Each round is a small task: build, negate, escape a loop, or read a pattern. Read the prompt.",
      why: "Mixing up signed and unsigned values causes real overflow bugs, and bit loops can hang forever in Python.",
    },
    title: "Negative lamps",
    goal: "Work with negative numbers in lamps and in Python.",
    takeaway: "The top lamp is worth a big negative. Negate with flip then add 1. Python negatives never run out of 1s, so mask before you loop.",
    code: `MASK = 0xFFFFFFFF
x &= MASK
return x if x <= 0x7FFFFFFF else ~(x ^ MASK)`,
    rounds: 4,
    setup(rng, round) {
      if (round === 0) return { mode: "build", t: -int(rng, 3, 20), x: 0, checked: false };
      if (round === 1) {
        const v = int(rng, 3, 15);
        return { mode: "negate", x: v, t: -v, used: 0, budget: 2 };
      }
      if (round === 2) return { mode: "stuck", x: pick(rng, [-8, -12, -20, -6, -4]), used: 0, budget: 9 };
      const u = pick(rng, [36, 41, 50, 45, 55, 60, 38]);
      const right = u - 64;
      const opts = shuffle(rng, [right, u, 64 - u, u - 32]);
      return { mode: "back", u, opts, right, done: false };
    },
    prompt: (s) =>
      ({
        build: `Light lamps so they add up to **${s.t}**. The top lamp is special.`,
        negate: `Turn **${s.x}** into **${s.t}** in ${s.budget - s.used} moves.`,
        stuck: `Python integer. Bring n to 0 in ${s.budget - s.used} presses.`,
        back: `A masked result, read as unsigned: **${s.u}**. What is the signed value?`,
      })[s.mode],
    view(s) {
      if (s.mode === "build") return cells(bitsOf(s.x & 63, 6), { tag: (i) => (i ? String(2 ** (5 - i)) : "-32"), cls: (i) => (bitsOf(s.x & 63, 6)[i] ? "is-on" : ""), move: (i) => `lamp:${i}` }) + chips({ Value: signed(s.x & 63), Goal: s.t }) + picks([{ label: "Check", move: "check" }]);
      if (s.mode === "negate") return lamps(s.x & 63, 6, { tag: (i) => (i ? String(2 ** (5 - i)) : "-32") }) + chips({ Value: s.x }) + picks([{ label: "Flip every lamp", move: "flip" }, { label: "Add 1", move: "inc" }, { label: "Subtract 1", move: "dec" }]);
      if (s.mode === "stuck") return cells(["…", ...bitsOf(s.x & 63, 6)], { cls: (i) => (i && bitsOf(s.x & 63, 6)[i - 1] ? "is-on" : i === 0 && s.x < 0 ? "is-on" : "") }) + chips({ n: s.x }) + picks([{ label: "n >>= 1", move: "shift" }, { label: "n &= 0x3F", move: "mask" }]);
      return cells(bitsOf(s.u, 6), { tag: (i) => (i ? String(2 ** (5 - i)) : "32"), cls: (i) => (bitsOf(s.u, 6)[i] ? "is-on" : "") }) + picks(s.opts.map((v) => ({ label: String(v), move: `v:${v}` })));
    },
    play(s, move) {
      if (s.mode === "build") {
        if (move.startsWith("lamp:")) {
          const i = Number(move.split(":")[1]);
          s.x ^= 1 << (5 - i);
          return { ok: true, say: "" };
        }
        const v = signed(s.x & 63);
        if (v === s.t) { s.checked = true; return { ok: true, say: "Done." }; }
        return { ok: false, say: `Those lamps add up to ${v}, not ${s.t}.` };
      }
      if (s.mode === "negate") {
        s.x = move === "flip" ? -s.x - 1 : move === "inc" ? s.x + 1 : s.x - 1;
        s.used++;
        if (s.x === s.t) return { ok: true, say: "Negated." };
        const left = s.budget - s.used;
        if (reach(s.x, s.t, Math.max(left, 0)) === Infinity) return { ok: false, reset: true, say: `Now ${s.x}. The target ${s.t} can't be reached in ${Math.max(left, 0)} moves.` };
        return { ok: true, say: "" };
      }
      if (s.mode === "stuck") {
        s.used++;
        if (move === "mask") s.x &= 63;
        else if (s.x === -1) {
          if (s.used >= s.budget) return { ok: false, reset: true, say: "Still -1. Python keeps feeding 1s in from the left." };
          return { ok: false, say: "-1 >> 1 is -1. Python keeps feeding 1s in from the left." };
        } else s.x >>= 1;
        if (s.x !== 0 && s.used >= s.budget) return { ok: false, reset: true, say: "Out of presses with n stuck above or below 0." };
        return { ok: true, say: "" };
      }
      const v = Number(move.split(":")[1]);
      if (v !== s.right) return { ok: false, say: v === s.u ? `${s.u} is the pattern with no sign. Bit 5 is set, and its weight is -32.` : "Not that. Bit 5 is set: subtract 64 from the unsigned value." };
      s.done = true;
      return { ok: true, say: `${s.u} - 64 = ${s.right}.` };
    },
    best(s) {
      if (s.mode === "build") {
        if (signed(s.x & 63) === s.t) return "check";
        const need = s.t & 63;
        const i = bitsOf(need ^ (s.x & 63), 6).indexOf(1);
        return i < 0 ? "check" : `lamp:${i}`;
      }
      if (s.mode === "negate") return reach(-s.x - 1, s.t, s.budget - s.used - 1) !== Infinity ? "flip" : reach(s.x + 1, s.t, s.budget - s.used - 1) !== Infinity ? "inc" : "dec";
      if (s.mode === "stuck") return s.x < 0 ? "mask" : "shift";
      return `v:${s.right}`;
    },
    hint: (s) => ({ build: "Start with the top lamp. It counts against you.", negate: "Negating means flip and one more thing.", stuck: "What does this loop need before it can end?", back: "Is the top lamp set?" })[s.mode],
    done: (s) => (s.mode === "build" ? s.checked : s.mode === "negate" ? s.x === s.t : s.mode === "stuck" ? s.x === 0 : s.done),
  };

  // ---- 7. Which trick? ---------------------------------------------------------------------------------
  const JOBS = [
    ["Is n odd?", "low", "`n & 1` reads the lowest bit."],
    ["What is the last bit of n?", "low", "`n & 1` isolates it."],
    ["Is n a power of two?", "clear", "Clearing the lowest 1 leaves 0 only for one-bit numbers."],
    ["Count the 1 bits in n", "clear", "Each `x & (x - 1)` removes one 1."],
    ["Remove the lowest set bit", "clear", "That is exactly what it does."],
    ["Every value appears twice except one. Find it.", "xor", "Twins cancel, the loner stays."],
    ["Find the missing number in 0..n", "xor", "XOR the indices and the values: all pairs cancel."],
    ["Add two ints with ^ and &, negatives too, in Python", "mask", "Python negatives never run out of 1s. Mask to 32 bits."],
    ["Make -5 + -7 print -12 using only bit ops", "mask", "Mask while looping, then restore the sign."],
  ];
  const BINS = [["low", "`n & 1`"], ["clear", "`n & (n - 1)`"], ["xor", "XOR everything"], ["mask", "Mask to 32 bits"]];
  const which = {
    id: "which",
    intro: {
      problem: "Four bit tricks: read the lowest bit, clear the lowest 1 bit, XOR everything, and mask to 32 bits. Each story needs one.",
      job: "Drag each story to the trick that solves it.",
      why: "Spotting which trick fits is the interview skill. The code is short once you know.",
    },
    title: "Which trick?",
    goal: "Send each job to the bit trick that solves it.",
    takeaway: "Lowest bit: `& 1`. Lowest set bit or one-bit test: `& (x - 1)`. Pairs to cancel: XOR. Negatives in Python: mask.",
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
          low: "That only reads the lowest bit. This job needs more.",
          clear: "Clearing the lowest 1 doesn't solve this one.",
          xor: "XOR cancels equal values. Is there anything to cancel here?",
          mask: "No 32-bit overflow here. A plain trick works.",
        };
        return { ok: false, say: why[kind] };
      }
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: JOBS[i][2] };
    },
    best: (s) => `job:${s.todo[0]}>${JOBS[s.todo[0]][1]}`,
    hint: () => "Ask: one bit, the lowest 1, cancelling pairs, or negatives?",
    done: (s) => !s.todo.length,
  };

  LessonGames.add(20, {
    levels: [flip, gates, clear, twins, build, signs, which],
    forge: [
      {
        completion: 0,
        brief: "Power of two: positive, and clearing its lowest 1 bit leaves nothing.",
        decoys: ["n & 1 == 0", "n ^ (n - 1) == 0", "n | (n - 1) == 0"],
        takeaway: "A power of two has a single 1 bit. Clear it and zero is left.",
      },
      {
        completion: 1,
        brief: "Read, set and clear bit i, using `1 << i` and `>> i`.",
        decoys: ["(x << i) & 1", "x ^ (1 << i)", "x >> i"],
        takeaway: "Shift to read, OR to set, AND with the inverse mask to clear.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "What is `13 & (13 - 1)`?",
        picks: ["12", "1", "8", "0"],
        answer: 0,
        why: "1101 & 1100 = 1100. The lowest 1 is gone.",
        miss: { 1: "That would be the bit that was cleared.", 2: "That is 12 & 11.", 3: "Only powers of two give 0." },
      },
      {
        check: 1,
        q: "30,000 integers, each twice except one. Find it with O(1) extra memory.",
        picks: ["Hash map of counts", "Sort, then compare neighbours", "XOR all the values", "Sliding window"],
        answer: 2,
        why: "XOR folds the list into one variable and the pairs cancel.",
        miss: { 0: "Correct, but O(n) memory.", 1: "Sorting costs O(n log n).", 3: "There is no contiguous range." },
      },
      {
        check: 2,
        q: "In Python, `-1 >> 1` is what, and what does `while n: n >>= 1` do for n = -8?",
        picks: ["0, so the loop ends soon", "-1, so it never ends", "2147483647, ends after 31 rounds", "An error"],
        answer: 1,
        why: "The sign bits shift in from the left. n goes -4, -2, -1 and sticks. Mask first.",
        miss: { 0: "That is a fixed-width language.", 2: "Python has no 32-bit wall.", 3: "Shifting negatives is fine." },
      },
      {
        check: 3,
        q: "Why does `x & (x - 1)` clear only the lowest 1 bit of 40 (`101000`)?",
        picks: ["x - 1 borrows from the lowest 1: it flips to 0 and the zeros below flip to 1", "It shifts every bit right by one", "It clears the highest 1 bit", "It flips every bit"],
        answer: 0,
        why: "40 - 1 = `100111`. The high bits agree, the borrowed bit and everything below disagree, so AND zeroes them.",
        miss: { 1: "That is `>>`.", 2: "The borrow happens at the bottom.", 3: "That is `~`." },
      },
      {
        check: 4,
        q: "Sum of Two Integers loops on `a ^ b` and `(a & b) << 1`. Why mask in Python?",
        picks: ["Python negatives have endless 1s, so the carry never falls off. Mask, then restore the sign", "Python is slower with big numbers", "`^` doesn't work on negatives", "To make the sum positive"],
        answer: 0,
        why: "A 32-bit register drops the carry past bit 31. Python needs `& 0xFFFFFFFF`, then `~(x ^ MASK)` if bit 31 is set.",
        miss: { 1: "Speed isn't the problem.", 2: "It works fine.", 3: "The answer may be negative." },
      },
      {
        check: 5,
        q: "`while n: n >>= 1` for n = 1,000,000. About how many rounds?",
        picks: ["1,000,000: O(n)", "About 20: O(log n)", "About 1,000: O(sqrt n)", "1: O(1)"],
        answer: 1,
        why: "Each shift halves n, and a million has 20 binary digits.",
        miss: { 0: "Halving isn't counting.", 2: "That is a different loop." },
      },
    ],
  });
})();
