// Chapter 19, Math and Matrix Manipulation. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, cells, grid, picks, chips } = LessonGames.kit;

  const clone = (g) => g.map((r) => [...r]);
  const key = (g) => JSON.stringify(g);

  // ---- 1. Rotate with transpose and reverse -----------------------------------
  const OPS = {
    T: (g) => g[0].map((_, c) => g.map((r) => r[c])),
    R: (g) => g.map((r) => [...r].reverse()),
    U: (g) => [...g].reverse().map((r) => [...r]),
  };
  function dist(g, target, limit) {
    const goal = key(target);
    if (key(g) === goal) return 0;
    let frontier = [g];
    const seen = new Set([key(g)]);
    for (let d = 1; d <= limit; d++) {
      const next = [];
      for (const x of frontier)
        for (const f of Object.values(OPS)) {
          const y = f(x);
          const k = key(y);
          if (k === goal) return d;
          if (!seen.has(k)) { seen.add(k); next.push(y); }
        }
      frontier = next;
    }
    return Infinity;
  }
  const TURNS = { cw: ["T", "R"], ccw: ["T", "U"], half: ["R", "U"], anti: ["T", "R", "U"] };
  const rotate = {
    id: "rotate",
    intro: {
      problem: "A grid of numbers must be turned to match the target. You may only transpose (swap across the diagonal), reverse every row, or reverse the order of the rows.",
      job: "Pick moves so your grid becomes the target within the move budget.",
      why: "Image and board code rotates in place with no second grid, which saves memory.",
    },
    title: "Turn the grid",
    goal: "Reach the target grid in as few moves as it takes.",
    takeaway: "A quarter turn is a transpose plus one reversal. Which reversal decides clockwise or counter-clockwise. Order matters.",
    code: `for r in range(n):
    for c in range(r + 1, n):
        m[r][c], m[c][r] = m[c][r], m[r][c]
for row in m:
    row.reverse()          # clockwise`,
    rounds: 3,
    setup(rng, round) {
      const n = round === 2 ? 4 : 3;
      const start = [];
      const flat = shuffle(rng, Array.from({ length: n * n }, (_, i) => i + 1));
      for (let r = 0; r < n; r++) start.push(flat.slice(r * n, r * n + n));
      const turn = round === 2 ? "anti" : pick(rng, round === 0 ? ["cw", "ccw"] : ["ccw", "half", "cw"]);
      let target = start;
      for (const m of TURNS[turn]) target = OPS[m](target);
      return { grid: start, target, budget: dist(start, target, 3), used: 0 };
    },
    prompt: (s) => `Make the left grid match the target. You have ${s.budget - s.used} moves.`,
    view(s) {
      return (
        `<div class="g-columns"><div><small>Yours</small>${grid(s.grid)}</div><div><small>Target</small>${grid(s.target, { cls: () => "is-mark" })}</div></div>` +
        picks([
          { label: "Transpose: swap across the diagonal", move: "T" },
          { label: "Reverse every row: mirror left-right", move: "R" },
          { label: "Reverse the row order: flip top-bottom", move: "U" },
        ])
      );
    },
    play(s, move) {
      s.grid = OPS[move](s.grid);
      s.used++;
      const left = s.budget - s.used;
      const need = dist(s.grid, s.target, Math.max(left, 0));
      if (need === 0) return { ok: true, say: "That is the target." };
      if (need > left) {
        const far = dist(s.grid, s.target, 4);
        return { ok: false, reset: true, say: `Now it needs ${far === Infinity ? "more" : far} moves and only ${Math.max(left, 0)} are left.` };
      }
      return { ok: true, say: "" };
    },
    best(s) {
      const left = s.budget - s.used;
      return Object.keys(OPS).find((m) => dist(OPS[m](s.grid), s.target, left - 1) <= left - 1);
    },
    hint: () => "Find where one number has to travel. Which flips take it there?",
    done: (s) => key(s.grid) === key(s.target),
  };

  // ---- 2. Spiral with four walls --------------------------------------------------
  const SIDES = ["top", "right", "bottom", "left"];
  const spiral = {
    id: "spiral",
    intro: {
      problem: "Visit every cell of a grid in spiral order: along the top, down the right, back along the bottom, up the left, then inward. The four numbers are the walls still open.",
      job: "Click the next side, clockwise. Click Done when nothing is left.",
      why: "Spiral and layer-by-layer walks power image processing and many grid interview questions.",
    },
    title: "Spiral walk",
    goal: "Walk every cell once, clockwise, and know when to stop.",
    takeaway: "Each side you walk moves its wall inward. When the walls cross, nothing is left: stop before the next side revisits cells.",
    code: `while top <= bottom and left <= right:
    ...walk the top row; top += 1
    ...walk the right column; right -= 1
    if top <= bottom: ...bottom row; bottom -= 1
    if left <= right: ...left column; left += 1`,
    rounds: 3,
    setup(rng, round) {
      const [rows, cols] = [[3, 3], pick(rng, [[3, 4], [4, 3]]), pick(rng, [[5, 3], [3, 5], [4, 5]])][round];
      return { rows, cols, top: 0, bottom: rows - 1, left: 0, right: cols - 1, order: Array.from({ length: rows }, () => Array(cols).fill(0)), count: 0, phase: 0 };
    },
    prompt: () => "Walk the spiral clockwise, one side at a time. Tell me when it is done.",
    view(s) {
      return (
        chips({ Top: s.top, Bottom: s.bottom, Left: s.left, Right: s.right }) +
        grid(s.order.map((r) => r.map((v) => (v ? v : "·"))), { cls: (r, c) => (s.order[r][c] ? "is-good" : "") }) +
        picks([
          { label: "Top row →", move: "side:top" },
          { label: "Right column ↓", move: "side:right" },
          { label: "Bottom row ←", move: "side:bottom" },
          { label: "Left column ↑", move: "side:left" },
          { label: "Done", move: "done" },
        ])
      );
    },
    play(s, move) {
      const empty = s.top > s.bottom || s.left > s.right;
      if (move === "done") {
        if (!empty) return { ok: false, say: `The walls haven't crossed yet. ${s.rows * s.cols - s.count} cells are unvisited.` };
        s.finished = true;
        return { ok: true, say: "Every cell visited once." };
      }
      const side = move.split(":")[1];
      if (empty) return { ok: false, say: s.top > s.bottom ? `Top is ${s.top} and bottom is ${s.bottom}. That row was already walked.` : `Left is ${s.left} and right is ${s.right}. That column was already walked.` };
      if (SIDES.indexOf(side) !== s.phase) return { ok: false, say: `Clockwise: after the ${SIDES[(s.phase + 3) % 4]} comes the ${SIDES[s.phase]}.` };
      const put = (r, c) => { s.order[r][c] = ++s.count; };
      if (side === "top") { for (let c = s.left; c <= s.right; c++) put(s.top, c); s.top++; }
      else if (side === "right") { for (let r = s.top; r <= s.bottom; r++) put(r, s.right); s.right--; }
      else if (side === "bottom") { for (let c = s.right; c >= s.left; c--) put(s.bottom, c); s.bottom--; }
      else { for (let r = s.bottom; r >= s.top; r--) put(r, s.left); s.left++; }
      s.phase = (s.phase + 1) % 4;
      return { ok: true, say: "" };
    },
    best: (s) => (s.top > s.bottom || s.left > s.right ? "done" : `side:${SIDES[s.phase]}`),
    hint: () => "Compare the walls. Are there cells left between them?",
    done: (s) => !!s.finished,
  };

  // ---- 3. Set matrix zeroes with markers in row 0 and column 0 ------------------------
  const zeroed = (m) => {
    const rows = new Set();
    const cols = new Set();
    m.forEach((r, i) => r.forEach((v, j) => { if (!v) { rows.add(i); cols.add(j); } }));
    return m.map((r, i) => r.map((v, j) => (rows.has(i) || cols.has(j) ? 0 : v)));
  };
  const zeroes = {
    id: "zeroes",
    intro: {
      problem: "If a grid cell is 0, its whole row and column must become 0. You may not use a second grid, so row 0 and column 0 (purple) can hold notes.",
      job: "Press the five steps in a safe order. Each step changes the grid.",
      why: "Constant extra memory matters when the grid has millions of cells.",
    },
    title: "Markers in the margin",
    goal: "Zero every row and column that holds a 0, with no extra grid.",
    takeaway: "Row 0 and column 0 double as notes. Record what they held first, and clear them last or the notes wipe everything.",
    code: `first_row = 0 in m[0]; first_col = any(r[0] == 0 for r in m)
# mark with row 0 / column 0, zero the inner cells,
if first_row: clear row 0
if first_col: clear column 0`,
    rounds: 3,
    setup(rng, round) {
      const m = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => int(rng, 1, 9)));
      m[int(rng, 1, 3)][int(rng, 1, 3)] = 0;
      if (round >= 1) m[0][int(rng, 1, 3)] = 0;
      if (round >= 2) m[int(rng, 1, 3)][0] = 0;
      return { m, order: shuffle(rng, [0, 1, 2, 3, 4]), want: zeroed(m), rem: false, marked: false, filled: false, r0: false, c0: false, fr: false, fc: false };
    },
    prompt: () => "Zero every row and column that holds a 0. Do it in the right order.",
    view(s) {
      return (
        grid(s.m, { cls: (r, c) => (s.m[r][c] === 0 ? "is-bad" : r === 0 || c === 0 ? "is-mark" : "") }) +
        (s.rem ? chips({ "Row 0 had a 0": s.fr ? "yes" : "no", "Column 0 had a 0": s.fc ? "yes" : "no" }) : "") +
        picks(
          [
            { label: "Note row 0 and column 0", move: "note" },
            { label: "Mark using row 0 and column 0", move: "mark" },
            { label: "Zero inner cells by their markers", move: "fill" },
            { label: "Clear row 0", move: "row0" },
            { label: "Clear column 0", move: "col0" },
          ].map((_, i, all) => all[s.order[i]]),
        )
      );
    },
    play(s, move) {
      const m = s.m;
      if (move === "note") {
        if (s.marked) return { ok: false, say: "Too late. Marking already overwrote row 0 and column 0." };
        s.rem = true;
        s.fr = m[0].includes(0);
        s.fc = m.some((r) => r[0] === 0);
        return { ok: true, say: "Remembered, before anything is written there." };
      }
      if (move === "mark") {
        if (!s.rem) return { ok: false, say: "Marking writes 0s into row 0 and column 0. Whether they held a 0 of their own would be lost." };
        if (s.marked) return { ok: false, say: "Markers are already written." };
        for (let r = 1; r < 4; r++) for (let c = 1; c < 4; c++) if (m[r][c] === 0) { m[r][0] = 0; m[0][c] = 0; }
        s.marked = true;
        return { ok: true, say: "" };
      }
      if (move === "fill") {
        if (!s.marked) return { ok: false, say: "There are no markers yet to read." };
        if (s.filled) return { ok: false, say: "Already filled." };
        for (let r = 1; r < 4; r++) for (let c = 1; c < 4; c++) if (m[r][0] === 0 || m[0][c] === 0) m[r][c] = 0;
        s.filled = true;
        return { ok: true, say: "" };
      }
      if (!s.filled) {
        return { ok: false, say: "Row 0 and column 0 still hold the markers. Clear one now and the fill reads 0s that were never real." };
      }
      if (move === "row0") {
        if (!s.fr) return { ok: false, say: "Row 0 never had a 0 of its own. Its zeros are only markers, and those cells are fine." };
        if (s.r0) return { ok: false, say: "Already cleared." };
        m[0] = m[0].map(() => 0);
        s.r0 = true;
        return { ok: true, say: "" };
      }
      if (!s.fc) return { ok: false, say: "Column 0 never had a 0 of its own. Its zeros are only markers." };
      if (s.c0) return { ok: false, say: "Already cleared." };
      m.forEach((r) => { r[0] = 0; });
      s.c0 = true;
      return { ok: true, say: "" };
    },
    best(s) {
      if (!s.rem) return "note";
      if (!s.marked) return "mark";
      if (!s.filled) return "fill";
      return s.fr && !s.r0 ? "row0" : "col0";
    },
    hint: () => "What would you lose by writing into row 0 first? And what reads the markers?",
    done: (s) => s.filled && (!s.fr || s.r0) && (!s.fc || s.c0),
  };

  // ---- 4. Add digit by digit with a carry ----------------------------------------------
  const digitsOf = (n) => String(n).split("").map(Number);
  const carry = {
    id: "carry",
    intro: {
      problem: "Add two numbers digit by digit, like on paper. Each column adds two digits plus any carry from the column to its right.",
      job: "Click the column to start, then give each column's written digit and its carry.",
      why: "Computers do this for numbers too long for one machine word, such as huge ids or keys.",
    },
    title: "Carry the one",
    goal: "Add two numbers one column at a time.",
    takeaway: "Start at the lowest digit. Write total % 10, carry total // 10, and don't lose the last carry.",
    code: `carry = 0
while i >= 0 or j >= 0 or carry:
    total = digit_a + digit_b + carry
    out.append(total % 10)
    carry = total // 10`,
    rounds: 3,
    setup(rng, round) {
      // Round 0 carries inside the sum but never out of it, so a leading 1 is wrong.
      let [a0, b0] = [int(rng, 25, 49), int(rng, 25, 49)];
      while ((a0 % 10) + (b0 % 10) < 10) [a0, b0] = [int(rng, 25, 49), int(rng, 25, 49)];
      const [a, b] = [
        [a0, b0],
        [int(rng, 556, 989), int(rng, 445, 899)],
        [pick(rng, [99, 999]), int(rng, 1, 9)],
      ][round];
      const A = digitsOf(a);
      const B = digitsOf(b);
      const L = Math.max(A.length, B.length);
      const pad = (d) => [...Array(L - d.length).fill(0), ...d];
      return { a: pad(A), b: pad(B), la: A.length, lb: B.length, L, col: -1, carry: 0, stage: "start", out: [], total: 0, lead: false, fin: false };
    },
    prompt: (s) => ({ start: "Which column do you start with?", digit: "What digit do you write here?", carry: "What do you carry to the next column?", end: "All columns done." })[s.stage],
    view(s) {
      const L = s.L;
      const cur = (i) => s.col === i;
      const shown = (d, len, i) => (i === 0 || i - 1 < L - len ? "" : d[i - 1]);
      const row = (d, len, label, mv) => cells(Array.from({ length: L + 1 }, (_, i) => shown(d, len, i)), { label, cls: (i) => (cur(i) ? "is-on" : ""), move: mv });
      const out = Array.from({ length: L + 1 }, (_, i) => (i - 1 >= L - s.out.length && i ? s.out[L - 1 - (i - 1)] : i === 0 && s.lead ? 1 : ""));
      return (
        cells(Array.from({ length: L + 1 }, (_, i) => (i === s.col && s.carry ? s.carry : "")), { label: "carry", cls: (i) => (i === s.col ? "is-mark" : "") }) +
        row(s.a, s.la, "", s.stage === "start" ? (i) => i > 0 && `col:${i - 1}` : null) +
        row(s.b, s.lb, "+") +
        cells(out, { label: "sum", cls: (i) => (out[i] !== "" ? "is-good" : "") }) +
        (s.stage === "digit"
          ? picks(Array.from({ length: 10 }, (_, d) => ({ label: String(d), move: `d:${d}` })))
          : s.stage === "carry"
            ? picks([{ label: "Carry 0", move: "c:0" }, { label: "Carry 1", move: "c:1" }])
            : s.stage === "end"
              ? picks([{ label: "Write a leading 1", move: "lead" }, { label: "Finished", move: "fin" }])
              : "")
      );
    },
    play(s, move) {
      if (s.stage === "start") {
        const c = Number(move.split(":")[1]);
        if (c !== s.L - 1) return { ok: false, say: `Column ${c + 1} needs a carry from the columns to its right, and there is none yet.` };
        s.col = s.L; // column index in the L+1 wide display
        s.stage = "digit";
        s.total = s.a[s.L - 1] + s.b[s.L - 1];
        return { ok: true, say: "" };
      }
      if (s.stage === "digit") {
        const d = Number(move.split(":")[1]);
        const t = s.total;
        if (d !== t % 10) {
          const sum = `${s.a[s.col - 1]} + ${s.b[s.col - 1]}${s.carry ? ` + ${s.carry}` : ""} = ${t}`;
          return { ok: false, say: d === t ? `${sum}. Two digits can't sit in one place: write the last one.` : d === Math.floor(t / 10) && t >= 10 ? `${sum}. That ${d} is the carry. Write the other digit.` : `${sum}. Check the addition.` };
        }
        s.out.push(d);
        s.stage = "carry";
        return { ok: true, say: "" };
      }
      if (s.stage === "carry") {
        const c = Number(move.split(":")[1]);
        const want = Math.floor(s.total / 10);
        if (c !== want) return { ok: false, say: want ? `${s.total} holds a ten. It belongs in the next column.` : `${s.total} is under 10. Nothing to carry.` };
        s.carry = c;
        s.col--;
        if (s.col === 0) s.stage = "end";
        else { s.stage = "digit"; s.total = s.a[s.col - 1] + s.b[s.col - 1] + s.carry; }
        return { ok: true, say: "" };
      }
      if (move === "lead") {
        if (!s.carry) return { ok: false, say: "No carry is waiting. A leading 1 would be wrong." };
        s.lead = true;
        s.fin = true;
        return { ok: true, say: "The last carry became a new leading digit." };
      }
      if (s.carry) return { ok: false, say: `A carry of ${s.carry} is still waiting. Stopping now drops it.` };
      s.fin = true;
      return { ok: true, say: "" };
    },
    best(s) {
      if (s.stage === "start") return `col:${s.L - 1}`;
      if (s.stage === "digit") return `d:${s.total % 10}`;
      if (s.stage === "carry") return `c:${Math.floor(s.total / 10)}`;
      return s.carry ? "lead" : "fin";
    },
    hint: (s) => (s.stage === "start" ? "Which end of a number is the ones place?" : "Add the column, then split the total into a digit and a carry."),
    done: (s) => s.fin,
  };

  // ---- 5. Where a product lands --------------------------------------------------------------
  const place = {
    id: "place",
    intro: {
      problem: "Multiply two numbers digit by digit. Each product of two digits belongs in one slot of the result, and each slot holds one digit.",
      job: "Click the slot for each product. Then carry from any slot holding 10 or more.",
      why: "This is how very large numbers are multiplied without a built-in integer type.",
    },
    title: "Long multiplication",
    goal: "Drop each digit product into its slot, then carry.",
    takeaway: "Digit i of one number times digit j of the other lands in slot i + j + 1. Carry afterwards, ten units for one of the next place.",
    code: `res[i + j + 1] += a[i] * b[j]
...
res[k - 1] += res[k] // 10
res[k] %= 10`,
    rounds: 3,
    setup(rng, round) {
      const [m, n] = [[2, 2], [3, 2], [3, 3]][round];
      const x = Array.from({ length: m }, (_, k) => int(rng, 1, 9));
      const y = Array.from({ length: n }, (_, k) => int(rng, 1, 9));
      const pairs = [];
      for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) pairs.push([i, j]);
      return { x, y, res: Array(m + n).fill(0), pairs, k: 0 };
    },
    prompt: (s) => {
      if (s.k < s.pairs.length) {
        const [i, j] = s.pairs[s.k];
        return `Put **${s.x[i]} × ${s.y[j]} = ${s.x[i] * s.y[j]}** (top digit ${i}, bottom digit ${j}) into a slot.`;
      }
      return "All products are in. Carry from any slot of 10 or more.";
    },
    view(s) {
      const cur = s.k < s.pairs.length ? s.pairs[s.k] : [-1, -1];
      return (
        cells(s.x, { label: "top", index: true, cls: (i) => (i === cur[0] ? "is-on" : "") }) +
        cells(s.y, { label: "bottom", index: true, cls: (j) => (j === cur[1] ? "is-on" : "") }) +
        cells(s.res, { label: "slots", index: true, move: (k) => `slot:${k}`, cls: (k) => (s.res[k] >= 10 && s.k >= s.pairs.length ? "is-mark" : "") })
      );
    },
    play(s, move) {
      const k = Number(move.split(":")[1]);
      if (s.k < s.pairs.length) {
        const [i, j] = s.pairs[s.k];
        const want = i + j + 1;
        if (k !== want) {
          const m = s.x.length;
          const n = s.y.length;
          const w = 10 ** (m - 1 - i + (n - 1 - j));
          return { ok: false, say: `Digit ${i} is worth ${10 ** (m - 1 - i)}s and digit ${j} is worth ${10 ** (n - 1 - j)}s. The product is worth ${w}s. Slot ${k} holds ${10 ** (s.res.length - 1 - k)}s.` };
        }
        s.res[k] += s.x[i] * s.y[j];
        s.k++;
        return { ok: true, say: "" };
      }
      if (s.res[k] < 10) return { ok: false, say: `${s.res[k]} is under 10. Nothing to carry.` };
      s.res[k - 1] += Math.floor(s.res[k] / 10);
      s.res[k] %= 10;
      return { ok: true, say: "Ten of these make one of the next place." };
    },
    best(s) {
      if (s.k < s.pairs.length) {
        const [i, j] = s.pairs[s.k];
        return `slot:${i + j + 1}`;
      }
      return `slot:${s.res.map((v, k) => (v >= 10 ? k : -1)).filter((k) => k >= 0).pop()}`;
    },
    hint: () => "Work out what each digit is worth: ones, tens or hundreds.",
    done: (s) => s.k >= s.pairs.length && s.res.every((v) => v < 10),
  };

  // ---- 6. Fast power ---------------------------------------------------------------------------
  const bitsOf = (n) => n.toString(2).split("").map(Number);
  const power = {
    id: "power",
    intro: {
      problem: "You want x multiplied by itself N times. Each multiplication costs one. The base is x to some power, and exponents add when you multiply.",
      job: "Build x^N within the budget. The binary digits of N show which you have used.",
      why: "Doing 10^18 multiplications is impossible. About 60 rounds is not, which is what makes modular powers fast.",
    },
    title: "Fast power",
    goal: "Build x to the power N with few multiplications.",
    takeaway: "Read the exponent in binary. Multiply in the base on each 1 bit, then square it and shift. About log N rounds.",
    code: `while n > 0:
    if n % 2 == 1:
        result *= x
    x *= x
    n //= 2`,
    rounds: 3,
    setup(rng, round) {
      const N = pick(rng, [[11, 13, 14, 19], [25, 26, 37, 41], [64, 96, 80, 72]][round]);
      const ones = bitsOf(N).filter(Boolean).length;
      return { N, res: 0, base: 1, used: 0, mulDone: false, spent: 0, budget: ones + bitsOf(N).length - 1 + 1 };
    },
    prompt: (s) => `Reach x^${s.N}. Each multiplication costs one. You have ${Math.max(s.budget - s.spent, 0)}.`,
    view(s) {
      const bits = bitsOf(s.N);
      const low = bits.length - 1 - s.used;
      return (
        chips({ Result: `x^${s.res}`, Base: `x^${s.base}`, Target: `x^${s.N}` }) +
        cells(bits, { label: "N in binary", cls: (i) => (i > low ? "is-dim" : i === low ? "is-on" : "") }) +
        picks([
          { label: "Multiply the base into the result", move: "mul" },
          { label: "Square the base, drop the lowest bit", move: "sq" },
          { label: "Just multiply the result by x", move: "naive" },
        ])
      );
    },
    play(s, move) {
      const bits = bitsOf(s.N);
      const bit = s.used < bits.length ? bits[bits.length - 1 - s.used] : 0;
      s.spent++;
      const left = s.budget - s.spent;
      const fail = (say) => (left < 0 ? { ok: false, reset: true, say: `${say} That was the last multiplication you could afford.` } : { ok: false, say });
      if (move === "naive") return fail(`That adds only x^1. ${s.N - s.res - 1} more of those would still be needed.`);
      if (move === "mul") {
        if (!bit) return fail(`The lowest bit is 0, so x^${s.base} is not part of x^${s.N}. That product is wasted.`);
        if (s.mulDone) return fail("Already multiplied in for this bit.");
        s.res += s.base;
        s.mulDone = true;
        return left < 0 ? fail("") : { ok: true, say: "" };
      }
      if (bit && !s.mulDone) return fail(`The lowest bit is 1. Multiply x^${s.base} in before you square it, or it is lost.`);
      s.base *= 2;
      s.used++;
      s.mulDone = false;
      if (left < 0) return { ok: false, reset: true, say: "Out of multiplications." };
      return { ok: true, say: "" };
    },
    best(s) {
      const bits = bitsOf(s.N);
      const bit = bits[bits.length - 1 - s.used];
      return bit && !s.mulDone ? "mul" : "sq";
    },
    hint: () => "Look at the lowest bit of N. One means the current base belongs in the result.",
    done: (s) => s.res === s.N,
  };

  LessonGames.add(19, {
    levels: [rotate, spiral, zeroes, carry, place, power],
    forge: [
      {
        completion: 0,
        brief: "Fast modular power: read the lowest bit, multiply in, square, and keep every value below mod.",
        decoys: ["exp % 2 == 0", "result * result % mod", "base + base % mod"],
        takeaway: "Reduce after every multiplication. Numbers never grow, and about 60 rounds handle an exponent of 10^18.",
      },
      {
        completion: 1,
        brief: "Half turn: mirror the row index, then the column index.",
        decoys: ["sort()", "copy()"],
        takeaway: "Reverse the rows and reverse each row. No transpose needed for 180 degrees.",
      },
    ],
    boss: [
      {
        check: 0,
        q: "Walk a grid in diagonal zig-zag order. What pattern fits?",
        picks: ["Sliding window, since diagonals are contiguous", "Index mapping: cells on one diagonal share `r + c`", "Binary search, since the rows are in order", "A hash map from value to position"],
        answer: 1,
        why: "A traversal order over a grid is a formula on indices. Same `r + c` means the same diagonal.",
        miss: { 0: "A window needs a 1-D sequence.", 2: "Nothing here is monotonic.", 3: "A map gives no order." },
      },
      {
        check: 1,
        q: "Compute 7^(10^18) mod 1,000,000,007. What finishes fast?",
        picks: ["Loop 10^18 times, reducing mod each time", "Fast exponentiation: about 60 rounds, one per bit", "A DP table of size 10^18", "Exact big-integer power, then the remainder"],
        answer: 1,
        why: "10^18 has about 60 binary digits, so 60 squarings and at most 60 multiplications.",
        miss: { 0: "That is thousands of years.", 2: "It can't even be stored.", 3: "The number has hundreds of quadrillions of digits." },
      },
      {
        check: 2,
        q: "For x = 3, n = 5, how often does `result *= x` run, and what is returned?",
        picks: ["5 times, returns 243", "2 times, returns 243", "3 times, returns 243", "2 times, returns 729"],
        answer: 1,
        why: "5 is 101 in binary: two 1 bits, two multiplications, and 3^5 = 243.",
        miss: { 0: "It runs once per 1 bit, not per unit.", 2: "Count the 1s in 101." },
        code: "result = 1\nwhile n > 0:\n    if n % 2 == 1:\n        result *= x\n    x *= x\n    n //= 2",
      },
      {
        check: 3,
        q: "Set Matrix Zeroes in O(1) space. Why two booleans, and why clear row 0 and column 0 last?",
        picks: ["They keep row 0's and column 0's own zeros, and the inner cells still read the markers there", "They count the zeros in each row", "They make the loop run in O(1) time", "They stop the matrix from changing size"],
        answer: 0,
        why: "Markers overwrite row 0 and column 0. Clear them first and every marker reads as 0.",
        miss: { 1: "Counting needs more than two booleans.", 2: "Time isn't the issue.", 3: "Size never changes." },
      },
      {
        check: 4,
        q: "In Multiply Strings, where does `num1[i] * num2[j]` go, in a result of length m + n?",
        picks: ["`result[i + j + 1]`, with the carry into `result[i + j]`", "`result[i * j]`", "`result[i + j]`, with the carry into `result[i + j + 1]`", "`result[m - i]`"],
        answer: 0,
        why: "The place values add: 10^(m-1-i) times 10^(n-1-j) is slot i + j + 1 from the left.",
        miss: { 1: "Indices add, they don't multiply.", 2: "That puts the carry the wrong way, toward the ones.", 3: "That ignores j." },
      },
      {
        check: 5,
        q: "Rotating an n x n matrix with transpose plus reverse, n = 1000. How much work?",
        picks: ["About 1,000 operations: O(n)", "About 1,000,000: O(n^2), linear in the cells", "About 10,000: O(n log n)", "About 10^9: O(n^3)"],
        answer: 1,
        why: "There are n^2 cells and each moves a constant number of times.",
        miss: { 0: "That's only one row.", 3: "Nothing nests three deep." },
      },
    ],
  });
})();
