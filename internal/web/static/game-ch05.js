// Chapter 5, Stacks and Monotonic Stacks. See docs/lesson-games.md.
(() => {
  "use strict";
  const { int, pick, shuffle, distinct, cells, picks, chips, box, bin, ask, code } = LessonGames.kit;

  const PAIRS = ["()", "[]", "{}"];
  const OPENER = { ")": "(", "]": "[", "}": "{" };
  const isCloser = (c) => c in OPENER;

  function balanced(chars) {
    const st = [];
    for (const c of chars) {
      if (!isCloser(c)) st.push(c);
      else if (st.pop() !== OPENER[c]) return false;
    }
    return !st.length;
  }

  // A random balanced string of the given length (even), nested at least twice.
  function validString(rng, pairs, len) {
    for (let tries = 0; ; tries++) {
      const out = [];
      const st = [];
      let depth = 0;
      while (out.length < len) {
        const left = len - out.length;
        const open = st.length === 0 || (st.length < left && rng() < 0.55);
        if (open) {
          const p = pick(rng, pairs);
          out.push(p[0]);
          st.push(p[1]);
        } else out.push(st.pop());
        depth = Math.max(depth, st.length);
      }
      if (depth >= 2 || tries > 40) return out;
    }
  }

  // ---- 1. Push, pop or reject ----------------------------------------------
  function bracketNext(s) {
    if (s.i >= s.chars.length) return s.stack.length ? "reject" : "accept";
    const c = s.chars[s.i];
    if (!isCloser(c)) return "push";
    return s.stack.length && s.stack[s.stack.length - 1] === OPENER[c] ? "pop" : "reject";
  }
  const brackets = {
    id: "brackets",
    intro: {
      problem: "A string of brackets is balanced when every opener has a closer, closed in the right order. A stack is a pile where you only touch the top.",
      job: "Read left to right. Push openers, pop when a closer matches the top, or call the whole string invalid or balanced.",
      why: "Editors and compilers check nesting like this in a single pass, on every keystroke.",
    },
    title: "Open and close",
    goal: "Check whether every bracket gets closed in the right order.",
    takeaway: "A closer must meet the most recent opener still open. Strays, crossings and leftovers all fail.",
    code: `stack = []
for ch in s:
    if ch in closer_to_opener:
        if not stack or stack[-1] != closer_to_opener[ch]:
            return False
        stack.pop()
    else:
        stack.append(ch)
return not stack`,
    rounds: 3,
    setup(rng, round) {
      const pairs = shuffle(rng, PAIRS).slice(0, 2);
      let chars = validString(rng, pairs, 6);
      if (round === 1) {
        // Swap two neighbours of the same kind but different types: counts still match.
        const spots = chars.map((c, i) => i).filter((i) => i < 5 && isCloser(chars[i]) === isCloser(chars[i + 1]) && chars[i] !== chars[i + 1]);
        if (spots.length) {
          const i = pick(rng, spots);
          [chars[i], chars[i + 1]] = [chars[i + 1], chars[i]];
        }
        if (balanced(chars)) chars = [pairs[0][0], pairs[1][0], pairs[0][1], pairs[1][1]];
      } else if (round === 2) {
        chars.splice(int(rng, 0, 5), 1);
        if (balanced(chars)) chars.push(pairs[0][1]);
      }
      return { chars, i: 0, stack: [], over: false };
    },
    prompt: (s) => (s.i < s.chars.length ? `Read the next bracket. What happens to the stack?` : "The string is finished. Is it balanced?"),
    view(s) {
      return (
        cells(s.chars, { cls: (i) => (i < s.i ? "is-dim" : i === s.i ? "is-on" : ""), tag: (i) => (i === s.i ? "next" : "") }) +
        cells(s.stack.length ? s.stack : [""], { label: "stack", cls: (i) => (s.stack.length ? "" : "is-dim"), tag: (i) => (i === s.stack.length - 1 ? "top" : "") }) +
        picks([
          { label: "Push it", move: "push" },
          { label: "Pop the top", move: "pop" },
          { label: "Invalid", move: "reject" },
          { label: "Balanced", move: "accept" },
        ])
      );
    },
    play(s, move) {
      const want = bracketNext(s);
      const c = s.chars[s.i];
      const top = s.stack[s.stack.length - 1];
      if (move !== want) {
        if (s.i >= s.chars.length) {
          if (move === "accept") return { ok: false, say: `\`${top}\` is still open. Nothing ever closed it.` };
          return { ok: false, say: "Nothing is left open and nothing crossed. That is balanced." };
        }
        if (move === "accept") return { ok: false, say: "There are still brackets to read." };
        if (want === "push") {
          if (move === "pop") return { ok: false, say: `\`${c}\` opens something new. It has nothing to close yet.` };
          return { ok: false, say: "So far every bracket fits. Keep reading." };
        }
        if (want === "pop") {
          if (move === "push") return { ok: false, say: `\`${c}\` is a closer. It must close the \`${top}\` on top, not wait.` };
          return { ok: false, say: `\`${c}\` closes the \`${top}\` on top. Nothing is wrong yet.` };
        }
        if (move === "pop") return { ok: false, say: top ? `\`${c}\` needs \`${OPENER[c]}\`, but the top is \`${top}\`. Popping crosses two pairs.` : `\`${c}\` has nothing to close: the stack is empty.` };
        return { ok: false, say: `\`${c}\` can't wait on the stack. It must close the top right now.` };
      }
      if (move === "push") {
        s.stack.push(c);
        s.i++;
        return { ok: true, say: `\`${c}\` waits for its closer.` };
      }
      if (move === "pop") {
        s.stack.pop();
        s.i++;
        return { ok: true, say: `\`${c}\` closes \`${OPENER[c]}\`.` };
      }
      s.over = true;
      if (move === "accept") return { ok: true, say: "Balanced. Every opener found its closer." };
      if (s.i >= s.chars.length) return { ok: true, say: `Invalid. \`${top}\` was never closed.` };
      return { ok: true, say: top ? `Invalid. \`${c}\` met \`${top}\` on top: the pairs cross.` : `Invalid. \`${c}\` had nothing to close.` };
    },
    best: bracketNext,
    hint: () => "A closer can only close the opener on top of the stack.",
    done: (s) => s.over,
  };

  // ---- 2. Break the counter ------------------------------------------------
  // Each round's checker is cleverer than the last, and still wrong.
  const counters = [
    { say: "counts openers and closers", test: (c) => c.filter(isCloser).length === c.filter((x) => !isCloser(x)).length },
    {
      say: "counts each type, never below zero",
      test(c, pairs) {
        return pairs.every(([a, b]) => {
          let n = 0;
          for (const x of c) {
            if (x === a) n++;
            if (x === b) n--;
            if (n < 0) return false;
          }
          return n === 0;
        });
      },
    },
    {
      say: "counts all brackets together, never below zero",
      test(c) {
        let n = 0;
        for (const x of c) {
          n += isCloser(x) ? -1 : 1;
          if (n < 0) return false;
        }
        return n === 0;
      },
    },
  ];
  const fool = {
    id: "fool",
    intro: {
      problem: "A counting checker calls a string balanced when openers and closers match in number. It ignores order and bracket type.",
      job: "Build a string from the tiles that the checker accepts but a real stack rejects, then test it.",
      why: "Knowing exactly why a shortcut fails tells you when you need the real tool.",
    },
    title: "Fool the counter",
    goal: "Write a string the counter accepts but a stack rejects.",
    takeaway: "Counting ignores order and type. Only the stack knows which opener is waiting.",
    rounds: 3,
    setup(rng, round) {
      const pairs = round ? shuffle(rng, PAIRS).slice(0, 2) : [pick(rng, PAIRS)];
      const [a, b] = pairs;
      const sol = round === 0 ? [a[1], a[0]] : round === 1 ? [a[0], b[0], a[1], b[1]] : [a[0], b[1]];
      return { pairs, tiles: pairs.flatMap((p) => [p[0], p[1]]), str: [], max: round === 0 ? 4 : 6, sol, round, won: false };
    },
    prompt: () => "Build a string. The checker's verdict shows live. Then test it against a real stack.",
    view(s) {
      const counter = counters[s.round];
      const says = counter.test(s.str, s.pairs) && s.str.length;
      return (
        `<p>This checker ${counter.say}.</p>` +
        cells(s.str.length ? s.str : [""], { cls: () => (s.str.length ? "is-on" : "is-dim") }) +
        chips({ Checker: s.str.length ? (says ? "accepts" : "rejects") : "–" }) +
        picks(s.tiles.map((t) => ({ label: t, move: `add:${t}`, code: true }))) +
        picks([
          { label: "Undo", move: "undo" },
          { label: "Test it", move: "test" },
        ])
      );
    },
    play(s, move) {
      if (move === "undo") {
        s.str.pop();
        return { ok: true };
      }
      if (move.startsWith("add:")) {
        if (s.str.length >= s.max) return { ok: false, say: "The string is full. Undo something." };
        s.str.push(move.slice(4));
        return { ok: true };
      }
      if (move !== "test") return { ok: false, say: "Pick a bracket to add." };
      if (!s.str.length) return { ok: false, say: "An empty string is balanced. Build something." };
      const counted = counters[s.round].test(s.str, s.pairs);
      const real = balanced(s.str);
      if (!counted) return { ok: false, say: "The checker already rejects it, so nothing is fooled." };
      if (real) return { ok: false, say: "That one really is balanced. The checker was right." };
      s.won = true;
      return { ok: true, say: "The checker says yes. The stack finds a closer meeting the wrong opener." };
    },
    best(s) {
      const k = s.str.length;
      if (k <= s.sol.length && s.str.every((c, i) => c === s.sol[i])) return k === s.sol.length ? "test" : `add:${s.sol[k]}`;
      return "undo";
    },
    hint: () => "Match the counts, but break the order or the types.",
    done: (s) => s.won,
  };

  // ---- 3 and 4. Who does the arrival answer? --------------------------------
  function waiters({ id, intro, title, goal, takeaway, greater, rounds, sizes, noun }) {
    const hit = (v, x) => (greater ? v < x : v > x);
    function simulate(nums) {
      const st = [];
      let most = 0;
      let tie = false;
      for (const x of nums) {
        let p = 0;
        while (st.length && hit(st[st.length - 1], x)) {
          st.pop();
          p++;
        }
        if (st.length && st[st.length - 1] === x) tie = true;
        most = Math.max(most, p);
        st.push(x);
      }
      return { most, tie };
    }
    const top = (s) => s.stack[s.stack.length - 1];
    return {
      id,
      intro,
      title,
      goal,
      takeaway,
      code: greater
        ? `for i, x in enumerate(nums):
    while stack and nums[stack[-1]] < x:
        answer[stack.pop()] = x
    stack.append(i)`
        : `for i, x in enumerate(nums):
    while stack and nums[stack[-1]] > x:
        answer[stack.pop()] = x
    stack.append(i)`,
      rounds,
      setup(rng, round) {
        const n = sizes[round];
        let nums;
        for (let t = 0; t < 300; t++) {
          nums = round === rounds - 1 && greater ? Array.from({ length: n }, () => int(rng, 1, 6)) : distinct(rng, n, 1, 9);
          const sim = simulate(nums);
          if (sim.most >= 2 && (!(round === rounds - 1 && greater) || sim.tie)) break;
        }
        return { nums, i: 0, stack: [], ans: nums.map(() => null) };
      },
      prompt(s) {
        if (s.i >= s.nums.length) return "Nobody is left to arrive. Clear the stack.";
        return `**${s.nums[s.i]}** arrives. Waiters want the next ${greater ? "bigger" : "smaller"} number. Pop those it answers, then push it.`;
      },
      view(s) {
        const live = s.i < s.nums.length;
        return (
          cells(s.nums, { index: true, cls: (i) => (i < s.i ? "is-dim" : i === s.i ? "is-on" : ""), tag: (i) => (i === s.i ? "arriving" : "") }) +
          cells(s.stack.length ? s.stack.map((k) => s.nums[k]) : [""], {
            label: "waiting",
            cls: () => (s.stack.length ? "" : "is-dim"),
            move: (j) => s.stack.length && `pop:${s.stack[j]}`,
            tag: (j) => (j === s.stack.length - 1 ? "top" : ""),
            key: (j) => s.stack.length && `w${s.stack[j]}`,
          }) +
          cells(s.ans.map((a) => (a === null ? "?" : a)), { label: noun, index: true, cls: (i) => (s.ans[i] === null ? "is-dim" : "is-good") }) +
          (live ? picks([{ label: `Push ${s.nums[s.i]}`, move: "push" }]) : "")
        );
      },
      play(s, move) {
        const live = s.i < s.nums.length;
        const x = s.nums[s.i];
        const t = top(s);
        if (move === "push") {
          if (!live) return { ok: false, say: "Everyone has arrived already." };
          if (t !== undefined && hit(s.nums[t], x))
            return { ok: false, say: `\`${s.nums[t]}\` is answered by ${x}. Push now and it waits for nothing: the stack is out of order.` };
          s.stack.push(s.i++);
          const tie = t !== undefined && s.nums[t] === x;
          return { ok: true, say: tie ? "Equal doesn't answer it. Both keep waiting." : "Pushed." };
        }
        const k = Number(move.split(":")[1]);
        if (k !== t) return { ok: false, say: `Only the top can leave. \`${s.nums[t]}\` is above it.` };
        if (live && !hit(s.nums[k], x)) {
          if (s.nums[k] === x) return { ok: false, say: `${x} is not ${greater ? "greater" : "smaller"} than ${x}. Equal doesn't answer it.` };
          return { ok: false, say: `\`${s.nums[k]}\` is ${greater ? "bigger" : "smaller"} than ${x}, so ${x} doesn't answer it.` };
        }
        s.ans[k] = live ? x : -1;
        s.stack.pop();
        return { ok: true, say: live ? `\`${s.nums[k]}\` gets its answer: ${x}.` : "Nothing came after it: -1." };
      },
      best(s) {
        const t = top(s);
        if (s.i >= s.nums.length) return `pop:${t}`;
        return t !== undefined && hit(s.nums[t], s.nums[s.i]) ? `pop:${t}` : "push";
      },
      hint: () => "Compare the arriving number with the top of the waiting stack.",
      done: (s) => s.i >= s.nums.length && !s.stack.length,
    };
  }
  const greaterLevel = waiters({
    id: "waiters",
    intro: {"problem": "Each number wants the first bigger number somewhere to its right. Numbers still waiting for theirs sit on a stack, newest on top.", "job": "When a number arrives, pop every waiting number it answers, then push it. Numbers never answered get -1.", "why": "Searching right from every number is slow for 100,000 numbers. One pass with a stack takes about 200,000 steps."},
    title: "Who gets answered",
    goal: "Give every number the first bigger number to its right.",
    takeaway: "An arrival answers every smaller waiter at once, from the top down. Waiters stay in decreasing order.",
    greater: true,
    rounds: 3,
    sizes: [6, 7, 8],
    noun: "answer",
  });
  // ---- 4. Mirror: pick the comparison, then watch it run -----------------------
  const OPS = ["<", ">", "<=", ">="];
  const popsOn = (op, top, x) => ({ "<": top < x, ">": top > x, "<=": top <= x, ">=": top >= x })[op];
  const answers = (nums, op) => {
    const ans = nums.map(() => -1);
    const st = [];
    nums.forEach((x, i) => {
      while (st.length && popsOn(op, nums[st[st.length - 1]], x)) ans[st.pop()] = x;
      st.push(i);
    });
    return ans;
  };
  const ASKS = [
    { text: "the first number to its right that is **smaller**", op: ">" },
    { text: "the first number to its right that is **bigger or equal**", op: "<=" },
    { text: "the first number to its right that is **smaller or equal**", op: ">=" },
  ];
  const smallerLevel = {
    id: "mirror",
    intro: {
      problem: "Same stack, but you set the rule. A waiting number pops when the arrival answers it. Only the comparison in the code changes between questions.",
      job: "Pick the comparison that matches the question, then watch the loop run. Equal numbers need care.",
      why: "Next bigger, next smaller and the equal versions are one loop with one operator changed.",
    },
    title: "Mirror image",
    goal: "Pick the comparison that answers the question.",
    takeaway: "Pop when the arrival answers the waiter. Flip the sign for the opposite question, and add `=` when equal numbers count.",
    rounds: 3,
    tickMs: 600,
    setup(rng, round) {
      const n = [6, 7, 8][round];
      const want = ASKS[round].op;
      for (let t = 0; ; t++) {
        const nums = Array.from({ length: n }, () => int(rng, 1, 5));
        const exp = answers(nums, want).join();
        // Every wrong comparison must give a different result, so guessing fails.
        if (OPS.filter((o) => o !== want).every((o) => answers(nums, o).join() !== exp) || t > 400)
          return { nums, round, op: null, i: 0, stack: [], ans: nums.map(() => null), status: "idle" };
      }
    },
    prompt: (s) => `For each number, find ${ASKS[s.round].text}. Choose the comparison.`,
    view(s) {
      const op = s.op === null ? "____" : OPS[s.op];
      const src = `for i, x in enumerate(nums):\n    while stack and nums[stack[-1]] ${op} x:\n        answer[stack.pop()] = x\n    stack.append(i)`;
      return (
        code(src, { hi: [2] }) +
        cells(s.nums, { index: true, cls: (i) => (s.status === "idle" ? "" : i < s.i ? "is-dim" : i === s.i ? "is-on" : "") }) +
        cells(s.stack.length ? s.stack.map((k) => s.nums[k]) : [""], { label: "waiting", cls: () => (s.stack.length ? "" : "is-dim") }) +
        cells(s.ans.map((a) => (a === null ? "?" : a)), { label: "answer", index: true, cls: (i) => (s.ans[i] === null ? "is-dim" : "is-good") }) +
        (s.status === "idle" ? picks(OPS.map((o, k) => ({ label: `pop when top ${o} x`, move: `op:${k}`, code: true }))) : "")
      );
    },
    play(s, move) {
      if (s.status !== "idle") return { ok: false, say: "It is already running." };
      s.op = Number(move.split(":")[1]);
      s.status = "running";
      s.i = 0;
      return { ok: true, run: true };
    },
    tick(s) {
      const op = OPS[s.op];
      if (s.i < s.nums.length) {
        const x = s.nums[s.i];
        while (s.stack.length && popsOn(op, s.nums[s.stack[s.stack.length - 1]], x)) s.ans[s.stack.pop()] = x;
        s.stack.push(s.i++);
        return true;
      }
      s.ans = s.ans.map((a) => (a === null ? -1 : a));
      s.status = s.ans.join() === answers(s.nums, ASKS[s.round].op).join() ? "right" : "wrong";
      return false;
    },
    lost: (s) => s.status === "wrong",
    after(s) {
      if (s.status === "right") return "Every number got the right answer.";
      const exp = answers(s.nums, ASKS[s.round].op);
      const k = s.ans.findIndex((a, i) => a !== exp[i]);
      const tail = exp[k] === s.nums[k] ? " An equal number should answer it here." : s.ans[k] === s.nums[k] ? " An equal number must not answer it here." : " That comparison asks the wrong way round.";
      return `For ${s.nums[k]} at index ${k} it should be ${exp[k]}, but the loop gave ${s.ans[k]}.${tail}`;
    },
    best: (s) => `op:${OPS.indexOf(ASKS[s.round].op)}`,
    hint: () => "A waiter pops when the arrival is the answer it wants. Does that include equal?",
    done: (s) => s.status === "right",
  };

  // ---- 5. Count the pops ---------------------------------------------------
  function popCount(nums) {
    const st = [];
    let pops = 0;
    for (const x of nums) {
      while (st.length && st[st.length - 1] < x) {
        st.pop();
        pops++;
      }
      st.push(x);
    }
    return pops;
  }
  const tally = {
    id: "tally",
    intro: {
      problem: "A while loop inside a for loop usually means n times n steps. Here the inner loop pops waiting numbers off a stack.",
      job: "Trace the scan on the numbers shown, then type how many pops happen in total.",
      why: "Judging cost means counting operations, not loops. This one is far cheaper than it looks.",
    },
    title: "Count the pops",
    goal: "Predict the total work of a loop inside a loop.",
    takeaway: "Nested loops don't mean n squared. Each number is pushed once and popped at most once.",
    rounds: 3,
    setup(rng, round) {
      const n = [8, 10, 12][round];
      for (;;) {
        const nums = Array.from({ length: n }, () => int(rng, 1, 9));
        const p = popCount(nums);
        if (p >= Math.floor(n / 2) - 1 && p <= n - 3) return { nums, pops: p, solved: false };
      }
    },
    prompt: () => "Scan left to right with a decreasing stack. How many pops happen in total?",
    view: (s) => cells(s.nums, { index: true }) + chips({ Numbers: s.nums.length }) + ask("pops", "Total pops"),
    play(s, move) {
      const v = Number(move.split("=")[1]);
      if (!Number.isInteger(v)) return { ok: false, say: "Type a whole number." };
      if (v > s.nums.length) return { ok: false, say: `Each number is popped at most once, so ${s.nums.length} numbers give at most ${s.nums.length} pops.` };
      if (v !== s.pops) return { ok: false, say: "Not quite. Walk left to right: each arrival pops every smaller number waiting on the stack." };
      s.solved = true;
      return { ok: true, say: `${v} pops for ${s.nums.length} numbers: far below n times n.` };
    },
    best: (s) => `pops=${s.pops}`,
    hint: () => "Each number is popped once at most, or never.",
    done: (s) => !!s.solved,
  };

  // ---- 6. Min stack --------------------------------------------------------
  function makeOps(rng, n, stack) {
    const mins = stack.map((p) => p[1]);
    const ops = [];
    let size = stack.length;
    let sawMinPop = false;
    let queryAfter = false;
    const vals = stack.map((p) => p[0]);
    for (let k = 0; k < n; k++) {
      const r = rng();
      if (k === n - 1 || (r < 0.2 && ops.length)) {
        ops.push({ k: "min" });
        if (sawMinPop) queryAfter = true;
      } else if (r < 0.5 && size > 1) {
        const v = vals.pop();
        const m = mins.pop();
        if (v === m) sawMinPop = true;
        size--;
        ops.push({ k: "pop" });
      } else {
        const v = int(rng, 1, 9);
        const low = mins[mins.length - 1];
        const right = Math.min(v, low);
        // A wrong choice that is not also the smallest, so picking the smallest fails.
        const fresh = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d < right);
        ops.push({ k: "push", v, d: fresh.length ? fresh[int(rng, 0, fresh.length - 1)] : null });
        vals.push(v);
        mins.push(right);
        size++;
      }
    }
    return { ops, good: sawMinPop && queryAfter && ops.filter((o) => o.k === "push").length >= 3 };
  }
  const minstack = {
    id: "minstack",
    intro: {
      problem: "A min stack must report its smallest value instantly while you push and pop. Each entry stores its value, and the smallest value at or below it.",
      job: "Follow each command. For a push, pick the second slot. For a pop, click the top entry. For getMin, type the answer.",
      why: "Scanning the whole stack for its minimum costs O(n) every time. Stored minimums make it one look.",
    },
    title: "Min stack",
    goal: "Run the commands so the minimum is always one look away.",
    takeaway: "Store the minimum with each entry. Popping then restores the old minimum for free.",
    code: `def push(self, val):
    smallest = min(val, self.stack[-1][1]) if self.stack else val
    self.stack.append((val, smallest))

def getMin(self):
    return self.stack[-1][1]`,
    rounds: 3,
    setup(rng, round) {
      const a = int(rng, 3, 8);
      const b = int(rng, 1, 9);
      const stack = [[a, a], [b, Math.min(a, b)]];
      for (let t = 0; t < 200; t++) {
        const { ops, good } = makeOps(rng, [5, 7, 9][round], stack);
        if (good || t === 199) return { stack, ops, i: 0 };
      }
    },
    prompt(s) {
      const op = s.ops[s.i];
      if (!op) return "All commands done.";
      if (op.k === "push") return `Command: **push ${op.v}**. What goes in the second slot?`;
      if (op.k === "pop") return "Command: **pop**. Click the entry that leaves.";
      return "Command: **getMin**. Read it from the stack.";
    },
    view(s) {
      const op = s.ops[s.i] || { k: "end" };
      const t = s.stack[s.stack.length - 1];
      const cand = op.k === "push" ? [...new Set([op.v, t[1], t[0], ...(op.d ? [op.d] : [])])] : [];
      if (op.k === "push" && cand.length < 2) cand.push(op.v + 2);
      return (
        cells(s.stack.map((p) => `${p[0]}\u00a0|\u00a0${p[1]}`), {
          label: "value | min",
          move: (i) => op.k === "pop" && `pop:${i}`,
          tag: (i) => (i === s.stack.length - 1 ? "top" : ""),
          key: (i) => `p${i}`,
        }) +
        (op.k === "push" ? picks(cand.sort((a, b) => a - b).map((v) => ({ label: `store ${v}`, move: `store:${v}` }))) : "") +
        (op.k === "min" ? ask("min", "getMin returns") : "") +
        chips({ Left: s.ops.length - s.i })
      );
    },
    play(s, move) {
      const op = s.ops[s.i];
      const t = s.stack[s.stack.length - 1];
      if (move.startsWith("store:")) {
        if (op.k !== "push") return { ok: false, say: "Nothing is being pushed right now." };
        const m = Number(move.slice(6));
        const right = Math.min(op.v, t[1]);
        if (m !== right) {
          if (m === op.v && op.v > t[1]) return { ok: false, say: `${t[1]} sits below ${op.v}. getMin would claim ${op.v} and be wrong.` };
          if (m === t[1] && op.v < t[1]) return { ok: false, say: `${op.v} is smaller than ${t[1]}. It is the minimum at or below this entry.` };
          return { ok: false, say: "That is not the smallest value at or below this entry." };
        }
        s.stack.push([op.v, m]);
        s.i++;
        return { ok: true, say: `Stored (${op.v}, ${m}).` };
      }
      if (move.startsWith("pop:")) {
        if (op.k !== "pop") return { ok: false, say: "No pop was asked for." };
        if (Number(move.slice(4)) !== s.stack.length - 1) return { ok: false, say: "Only the top entry can leave." };
        s.stack.pop();
        s.i++;
        return { ok: true, say: `Gone. The entry below already knows its minimum: ${s.stack[s.stack.length - 1][1]}.` };
      }
      if (move.startsWith("min=")) {
        if (op.k !== "min") return { ok: false, say: "Not asked yet." };
        const v = Number(move.slice(4));
        if (!Number.isInteger(v)) return { ok: false, say: "Type a number." };
        if (v !== t[1]) return { ok: false, say: v === t[0] && t[0] !== t[1] ? `${v} is just the top value. The second slot holds the minimum.` : "Read the second slot of the top entry." };
        s.i++;
        return { ok: true, say: "One look at the top. No scanning." };
      }
      return { ok: false, say: "Not a move here." };
    },
    best(s) {
      const op = s.ops[s.i];
      const t = s.stack[s.stack.length - 1];
      if (op.k === "push") return `store:${Math.min(op.v, t[1])}`;
      return op.k === "pop" ? `pop:${s.stack.length - 1}` : `min=${t[1]}`;
    },
    hint: () => "What is the smallest value at or below this entry?",
    done: (s) => s.i >= s.ops.length,
  };

  // ---- 7. Car fleet --------------------------------------------------------
  const fleet = {
    id: "fleet",
    intro: {
      problem: "Cars drive one lane to a finish line, and none can pass. A car that catches the one ahead must slow down, so they arrive together as one fleet.",
      job: "Go from the car nearest the finish backwards. Say whether each car joins the fleet ahead or leads a new one, then count fleets.",
      why: "Fleets reduce to a stack of arrival times, a shape that appears in many scheduling problems.",
    },
    title: "Car fleet",
    goal: "Count the fleets that reach the finish. A faster car can't pass.",
    takeaway: "Closest car first. A car that is no slower than the fleet ahead joins it. Slower, and it leads a new fleet.",
    rounds: 3,
    setup(rng, round) {
      const target = 24;
      const n = [4, 5, 6][round];
      for (let t = 0; ; t++) {
        const pos = distinct(rng, n, 0, target - 2).sort((a, b) => b - a);
        const cars = pos.map((p) => {
          const d = target - p;
          const times = Array.from({ length: 9 }, (_, i) => i + 1).filter((k) => d % k === 0);
          const time = pick(rng, times);
          return { pos: p, speed: d / time, time };
        });
        const fleets = [];
        let joins = 0;
        let tie = false;
        for (const c of cars) {
          if (fleets.length && c.time <= fleets[fleets.length - 1]) {
            joins++;
            if (c.time === fleets[fleets.length - 1]) tie = true;
          } else fleets.push(c.time);
        }
        if ((joins >= 1 && fleets.length >= 2 && (round < 2 || tie)) || t > 300) return { cars, target, i: 0, fleets: [], members: [], counted: false };
      }
    },
    prompt(s) {
      if (s.i >= s.cars.length) return "Every car has been placed. How many fleets arrive?";
      const c = s.cars[s.i];
      return `Car at **${c.pos}**, speed **${c.speed}**. The finish is at ${s.target}. Join a fleet or lead one?`;
    },
    view(s) {
      const live = s.i < s.cars.length;
      return (
        `<div class="g-bins">${s.fleets.map((t, k) => bin(`Arrives in ${t}h`, s.members[k].map((p) => box(`car ${p}`, { cls: k === s.fleets.length - 1 ? "is-on" : "is-good" })).join(""))).join("")}</div>` +
        (live
          ? picks([
              { label: "Join the fleet ahead", move: "join" },
              { label: "Lead a new fleet", move: "new" },
            ])
          : ask("count", "Fleets"))
      );
    },
    play(s, move) {
      if (s.i >= s.cars.length) {
        const v = Number(move.split("=")[1]);
        if (v !== s.fleets.length) return { ok: false, say: "Count the groups on the board." };
        s.counted = true;
        return { ok: true, say: `${v} fleets: one stack entry each.` };
      }
      const c = s.cars[s.i];
      const ahead = s.fleets[s.fleets.length - 1];
      const joins = ahead !== undefined && c.time <= ahead;
      if (move === "join" && !joins) {
        if (ahead === undefined) return { ok: false, say: "No fleet ahead to join." };
        return { ok: false, say: `This car needs ${c.time}h and the fleet ahead only ${ahead}h. It never catches up.` };
      }
      if (move === "new" && joins) return { ok: false, say: `This car needs ${c.time}h, no more than ${ahead}h. It catches the fleet at the finish.` };
      if (move === "join") s.members[s.members.length - 1].push(c.pos);
      else {
        s.fleets.push(c.time);
        s.members.push([c.pos]);
      }
      s.i++;
      return { ok: true, say: move === "join" ? `Joined: it arrives with the ${ahead}h fleet.` : `A new fleet, arriving in ${c.time}h.` };
    },
    best(s) {
      if (s.i >= s.cars.length) return `count=${s.fleets.length}`;
      const c = s.cars[s.i];
      return s.fleets.length && c.time <= s.fleets[s.fleets.length - 1] ? "join" : "new";
    },
    hint: () => "Time to finish is (finish - position) / speed.",
    done: (s) => s.counted,
  };

  // ---- 8. Which tool? ------------------------------------------------------
  const JOBS = [
    ["Next warmer day for each day", "stack", "A warmer day answers every colder one waiting."],
    ["Evaluate `3 4 + 2 *`", "stack", "Operators act on the most recent operands."],
    ["Undo the last edit", "stack", "Last in, first out."],
    ["Is `{[()]}` balanced?", "stack", "The newest opener must close first."],
    ["Widest box under each histogram bar", "stack", "Nearest lower bar on each side: a monotonic stack."],
    ["Sorted prices: two sum to 90", "ends", "Sorted plus a pair: squeeze from both ends."],
    ["Is this word a palindrome?", "ends", "Compare mirror positions, moving inward."],
    ["Longest text with no repeated letter", "window", "A contiguous range with a validity rule."],
    ["Best total of any 3 days in a row", "window", "A fixed-size range that slides."],
    ["Unsorted list: positions of two that sum to 90", "map", "No order to use. Remember what you saw."],
    ["How often does each word appear?", "map", "Counting by value is a map's job."],
    ["Smallest value after every push or pop", "stack", "Each entry carries its own minimum."],
  ];
  const BINS = [["stack", "Stack"], ["ends", "Two ends"], ["window", "Window"], ["map", "Hash map"]];
  const dispatch = {
    id: "dispatch",
    intro: {
      problem: "Each card is a small job. Each box is a tool: a stack, two ends moving in, a sliding window, or a hash map (a lookup table).",
      job: "Put every card in the box that solves it with the least work.",
      why: "Real problems never name the tool. Spotting the clue is half of solving them.",
    },
    title: "Which tool?",
    goal: "Send each job to the tool that fits.",
    takeaway: "Waiting items resolved by a later arrival: stack. Sorted or mirrored: two ends. A moving range: window. Exact lookups: map.",
    rounds: 2,
    setup(rng, round) {
      const jobs = BINS.flatMap(([kind]) => shuffle(rng, JOBS.map((_, i) => i).filter((i) => JOBS[i][1] === kind)).slice(0, round + 1));
      return { todo: shuffle(rng, jobs), placed: [] };
    },
    prompt: () => "Drag each job to a tool, or tap the job and then the tool.",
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
          stack: "Nothing here is waiting to be resolved by a later arrival.",
          ends: "Two ends needs sorted data or mirror positions.",
          window: "There is no contiguous range to grow and shrink.",
          map: "A map finds exact values. Order or recency matters here.",
        };
        return { ok: false, say: why[kind] };
      }
      s.todo = s.todo.filter((x) => x !== i);
      s.placed.push(i);
      return { ok: true, say: JOBS[i][2] };
    },
    best: (s) => `job:${s.todo[0]}>${JOBS[s.todo[0]][1]}`,
    hint: () => "Is something waiting for a later item to resolve it?",
    done: (s) => !s.todo.length,
  };

  LessonGames.add(5, {
    levels: [brackets, fool, greaterLevel, smallerLevel, tally, minstack, fleet, dispatch],
    forge: [
      {
        completion: 0,
        brief: "A `#` deletes the last character still on screen. Do nothing if there is none.",
        decoys: ["stack[-1] == ch", "stack.pop(0)", "stack.append('#')"],
        takeaway: "Guard the pop with `if stack`: an empty stack has nothing to delete.",
      },
      {
        completion: 1,
        brief: "Find the next smaller number. Mirror the next-greater loop.",
        decoys: ["nums[stack[-1]] < x", "stack[-1] > x", "stack.pop(0)"],
        takeaway: "Flip the comparison and the stack flips with it: increasing for next smaller.",
      },
    ],
    boss: [
      { check: 0, q: "For each number, find the nearest larger one to its right. Which tool?", picks: ["Two pointers from both ends", "A sliding window", "A hash map of value to index", "A monotonic decreasing stack"], answer: 3, why: "Waiting numbers resolved by a later bigger arrival: that is the stack's job.", miss: { 0: "Two ends needs sorted data.", 1: "No window rule here.", 2: "A map finds exact values, not nearest larger." } },
      { check: 1, q: "What does `next_greater([2, 1, 2, 4, 3])` return?", code: "while stack and nums[stack[-1]] < x:\n    answer[stack.pop()] = x", picks: ["[2, 2, 4, -1, -1]", "[4, 4, 4, -1, -1]", "[4, 2, 4, -1, -1]", "[4, 2, 4, 3, -1]"], answer: 2, why: "The second 2 pops the 1, but equal isn't smaller, so the first 2 waits for the 4.", miss: { 0: "That pops on equal values.", 1: "That is the largest to the right, not the next." } },
      { check: 2, q: "What does `ch in closer_to_opener` test, and how fast?", picks: ["Values, in O(1) average", "Keys, by scanning in O(n)", "Keys, in O(1) average", "Keys or values, in O(log n)"], answer: 2, why: "A dict's `in` hashes the key. Here keys are the closers.", miss: { 1: "Dicts hash. They don't scan." } },
      { check: 3, q: "A mins list only takes strictly smaller values. Push 2, push 2, pop, getMin: what happens?", picks: ["Returns 2", "IndexError: mins is empty", "Returns 0"], answer: 1, why: "The second 2 never entered mins. The pop empties it while a 2 remains. Push on `<=`.", miss: { 0: "The pop removed the only 2 in mins." } },
      { check: 4, q: "Why is a while inside a for still O(n) for Daily Temperatures?", picks: ["The inner loop runs at most twice", "Each index is pushed once and popped at most once", "The stack never holds more than two items", "Python optimizes nested loops"], answer: 1, why: "Count pushes and pops, not nesting: at most 2n operations in total." },
      { check: 5, q: "Why does Sliding Window Maximum need a deque, not a stack?", picks: ["Old entries must also expire from the other end", "A deque is faster than a list", "A stack can't hold indices", "Window sizes need two stacks"], answer: 0, why: "Entries leave the newest end when beaten and the oldest end when they fall out of the window." },
      { check: 6, q: "Car Fleet: why sort by position, and what is one stack entry?", picks: ["Slowest first; an entry is a car's speed", "To find ties; an entry is a gap", "Closest first; an entry is one fleet's arrival time", "To make it O(n); an entry is a position"], answer: 2, why: "A car can only be blocked by cars ahead. The stack holds one arrival time per fleet." },
    ],
  });
})();
