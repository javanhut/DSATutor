// The playable boards for "Reason it out" (reason.js), one per case.
//
// A game makes a small random instance and works out its answers by running the
// real algorithms, so every tap can be checked and no two plays are alike.
//
//   gen()            a fresh instance, plain JSON so an unfinished game can be saved
//   ask(i)           what to work out by hand
//   board(i)         what the learner sees
//   slow(i, look)    the brute force; look(tile) counts one look. Returns the answer
//   wrong(i, guess)  why this particular wrong answer is wrong
//   play(i)          { moves, answer }: the fast way, one decision per move
//   how              how the tool works and why that is safe, shown while running it
//   scale            [slow, fast] at the size in the case's limits
//
// A move is { board, side, ask, opts, right, why }. right lists every option
// that is correct. Boards are { rows }, { bars } or { graph }.
// Checked by testdata/reason-games.cjs.

(function (exports) {
  'use strict';

  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const list = (a) => (a.length ? a.join(', ') : 'none');
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Draw instances until one is worth playing.
  function until(make, ok) {
    for (;;) { const x = make(); if (ok(x)) return x; }
  }
  const run = (game, i) => game.slow(i, () => {});
  const row = (values, mark = () => '', label = '') => ({ label, tiles: values.map((v, j) => ({ t: String(v), k: mark(j) })) });
  const numbers = (values) => [...new Set(values)].sort((a, b) => a - b);
  const move = (board, side, ask, opts, right, why) => ({ board, side, ask, opts: opts.map(String), right: [].concat(right), why });

  const games = {};

  games['longest-consecutive-sequence'] = {
    how: 'The set holds every number once and can tell you instantly if one is in it. Go through the numbers, and count a run only from its first number, so nothing is counted twice.',
    scale: ['hundreds of trillions of looks', 'about 300,000'],
    gen() {
      const a = rnd(10, 20), b = rnd(40, 50), n = rnd(3, 4);
      const run1 = range(n).map((j) => a + j);
      return { v: shuffle([...run1, run1[rnd(0, n - 1)], b, b + 1, rnd(80, 90)]) };
    },
    ask: () => 'How long is the longest run of numbers with none missing?',
    board: (i) => ({ rows: [row(i.v)] }),
    slow(i, look) {
      let best = 0;
      for (const x of i.v) {
        let end = x;
        for (;;) {
          let found = false;
          for (let j = 0; j < i.v.length && !found; j++) { look(j); found = i.v[j] === end + 1; }
          if (!found) break;
          end++;
        }
        best = Math.max(best, end - x + 1);
      }
      return best;
    },
    wrong(i, g) {
      const n = run(this, i);
      if (g === n + 1) return 'Did you count the repeated number twice? A run needs each number once.';
      return g > n ? 'Too long: one of the numbers in that run is missing from the box.' : 'There is a longer run. Put the numbers in order in your head and look for neighbours.';
    },
    play(i) {
      const set = [...new Set(i.v)];
      let best = 0;
      const moves = set.map((x) => {
        const starts = !set.includes(x - 1);
        let end = x;
        if (starts) { while (set.includes(end + 1)) end++; }
        const m = move({ rows: [row(set, (j) => (set[j] === x ? 'on' : ''), 'Set')] }, [['Longest so far', best || '-']],
          `You're at ${x}. What now?`, ['Count a run from here', 'Skip it'], starts ? 0 : 1,
          starts ? `${x - 1} isn't in the set, so a run starts here. Its length is ${end - x + 1}.` : `${x - 1} is in the set, so ${x} is inside a run that gets counted from its start.`);
        if (starts) best = Math.max(best, end - x + 1);
        return m;
      });
      return { moves, answer: best };
    },
  };

  games['two-sum-ii'] = {
    how: 'Add the smallest and largest numbers still in play. The list is in order, so one sum tells you which of the two can never be in the answer.',
    scale: ['450 million pairs', 'at most 30,000 moves'],
    tap: 2,
    gen() {
      return until(() => {
        const v = shuffle(range(26).map((j) => j - 7)).slice(0, 7).sort((a, b) => a - b);
        const [a, b] = shuffle(range(7)).slice(0, 2);
        return { v, target: v[a] + v[b] };
      }, (i) => {
        let pairs = 0;
        i.v.forEach((x, a) => i.v.forEach((y, b) => { if (a < b && x + y === i.target) pairs++; }));
        return pairs === 1 && this.play(i).moves.length >= 3;
      });
    },
    ask: (i) => `Tap the two entries that add up to ${i.target}.`,
    board: (i) => ({ rows: [row(i.v)] }),
    slow(i, look) {
      for (let a = 0; a < i.v.length; a++) {
        for (let b = a + 1; b < i.v.length; b++) { look(b); if (i.v[a] + i.v[b] === i.target) return [a, b]; }
      }
      return null;
    },
    wrong(i, [a, b]) {
      const s = i.v[a] + i.v[b];
      return `${i.v[a]} + ${i.v[b]} = ${s}, which is too ${s < i.target ? 'small' : 'big'}. You need ${i.target}.`;
    },
    play(i) {
      const moves = [];
      let l = 0, r = i.v.length - 1;
      for (;;) {
        const lo = i.v[l], hi = i.v[r], s = lo + hi;
        const right = s < i.target ? 0 : s > i.target ? 1 : 2;
        const [a, b] = [l, r];
        moves.push(move({ rows: [row(i.v, (j) => (j < a || j > b ? 'dim' : j === a || j === b ? 'on' : ''))] }, [['Target', i.target]],
          `${lo} + ${hi} = ${s}. What now?`, [`Drop ${lo} (smallest)`, `Drop ${hi} (largest)`, "That's the pair"], right,
          [`Too small. ${hi} was the biggest partner ${lo} could get, so ${lo} can't work with anyone.`,
            `Too big. ${lo} was the smallest partner ${hi} could get, so ${hi} can't work with anyone.`,
            `${lo} + ${hi} is exactly ${i.target}.`][right]));
        if (right === 2) return { moves, answer: [l, r] };
        if (right === 0) l++; else r--;
      }
    },
  };

  games['longest-substring-without-repeating'] = {
    how: "Keep one unbroken stretch with no repeats. Each new song joins on the right. If it's already in the stretch, songs leave from the left until it isn't.",
    scale: ['over a billion looks', 'at most 100,000 moves'],
    gen() {
      return until(() => ({ v: range(8).map(() => 'ABCDE'[rnd(0, 4)]) }), (i) => {
        const n = run(this, i);
        return n >= 3 && n <= 4 && new Set(i.v).size > n;
      });
    },
    ask: () => 'How long is the longest unbroken stretch with no song played twice?',
    board: (i) => ({ rows: [row(i.v)] }),
    slow(i, look) {
      let best = 0;
      for (let a = 0; a < i.v.length; a++) {
        const seen = new Set();
        for (let b = a; b < i.v.length; b++) {
          look(b);
          if (seen.has(i.v[b])) break;
          seen.add(i.v[b]);
        }
        best = Math.max(best, seen.size);
      }
      return best;
    },
    wrong(i, g) {
      if (g === new Set(i.v).size) return "That's how many different songs are in the whole log. The stretch has to be unbroken.";
      return g > run(this, i) ? 'Every stretch that long has a song in it twice.' : "There's a longer one. Start from each song and go right until something repeats.";
    },
    play(i) {
      const moves = [];
      let l = 0, best = 1;
      for (let r = 1; r < i.v.length; r++) {
        const win = i.v.slice(l, r), at = win.indexOf(i.v[r]), out = at + 1, left = l;
        l += out;
        const now = r - l + 1;
        moves.push(move({ rows: [row(i.v, (j) => (j === r ? 'on' : j >= left && j < r ? 'in' : j < left ? 'dim' : ''))] }, [['Current stretch', win.join(' ')], ['Longest so far', best]],
          `Next song: ${i.v[r]}. How many songs must leave from the left first?`, range(win.length + 1), out,
          out ? `${i.v[r]} is already in the stretch, so drop everything up to and including the old ${i.v[r]}.` : `${i.v[r]} isn't in the stretch, so it just joins. Length is now ${now}.`));
        best = Math.max(best, now);
      }
      return { moves, answer: best };
    },
  };

  games['daily-temperatures'] = {
    how: "The stack holds nights still waiting for a higher price, newest on top. Each new price settles waiting nights from the top, and stops at the first one it doesn't beat.",
    scale: ['about 5 billion looks', 'at most 200,000 moves'],
    gen() {
      return until(() => ({ v: range(7).map(() => 40 + 5 * rnd(0, 9)), q: rnd(0, 3) }), (i) => {
        const settled = this.play(i).moves.map((m) => m.right[0]);
        return run(this, i) >= 2 && Math.max(...settled) >= 2;
      });
    },
    ask: (i) => `For the marked night (${i.v[i.q]}), how many nights later is the price first higher?`,
    board: (i) => ({ rows: [row(i.v, (j) => (j === i.q ? 'on' : ''))] }),
    all(i, look) {
      return i.v.map((p, a) => {
        for (let b = a + 1; b < i.v.length; b++) { look(b); if (i.v[b] > p) return b - a; }
        return 0;
      });
    },
    slow(i, look) { return this.all(i, look)[i.q]; },
    wrong(i, g) {
      const p = i.v[i.q], later = i.v[i.q + g];
      if (g <= 0) return `It does get higher than ${p} later on.`;
      if (later === undefined) return "That's past the last night.";
      if (later === p) return `That night costs ${later} too. It has to be strictly higher.`;
      return later < p ? `That night costs ${later}, which isn't higher than ${p}.` : `That night is higher, but an earlier one already beat ${p}.`;
    },
    play(i) {
      const moves = [], ans = i.v.map(() => 0), wait = [0];
      for (let n = 1; n < i.v.length; n++) {
        const before = wait.slice(), p = i.v[n];
        let k = 0;
        while (wait.length && i.v[wait[wait.length - 1]] < p) { const w = wait.pop(); ans[w] = n - w; k++; }
        const top = before.length ? i.v[before[before.length - 1]] : 0;
        moves.push(move({ rows: [row(i.v, (j) => (j === n ? 'on' : before.includes(j) ? 'in' : j < n ? 'dim' : ''))] }, [['Waiting, newest last', list(before.map((w) => i.v[w]))]],
          `Tonight is ${p}. How many waiting nights does it settle?`, range(before.length + 1), k,
          !k ? `The newest waiting night is ${top}, and ${p} isn't higher. The ones underneath cost at least as much, so stop.`
            : k === before.length ? `${p} beats every waiting night. Take them off from the newest.`
              : `Work back from the newest. ${p} beats ${k === 1 ? 'one' : k}, then meets ${i.v[wait[wait.length - 1]]}, so stop.`));
        wait.push(n);
      }
      return { moves, answer: ans[i.q] };
    },
  };

  const minutes = (jobs, k) => jobs.map((p) => Math.ceil(p / k));
  games['koko-eating-bananas'] = {
    how: "Test the speed in the middle. If it's fast enough, so is every faster one. If it's too slow, so is every slower one. Either way, about half the speeds are gone.",
    scale: ['up to 10 trillion steps', 'about 300,000'],
    gen() {
      return until(() => { const jobs = range(4).map(() => rnd(2, 12)); return { jobs, h: rnd(5, 9) }; }, (i) => {
        const k = run(this, i);
        return Math.max(...i.jobs) >= 8 && k >= 3 && k !== Math.ceil(sum(i.jobs) / i.h) && this.play(i).moves.length >= 3;
      });
    },
    ask: (i) => `Each job rounds up to whole minutes. What's the lowest speed (pages per minute) that finishes in ${i.h} minutes?`,
    board: (i) => ({ rows: [row(i.jobs, undefined, 'Pages per job')] }),
    slow(i, look) {
      for (let k = 1; ; k++) {
        let t = 0;
        i.jobs.forEach((p, j) => { look(j); t += Math.ceil(p / k); });
        if (t <= i.h) return k;
      }
    },
    wrong(i, g) {
      if (!(g >= 1) || g % 1) return 'The speed has to be a whole number, 1 or more.';
      const m = minutes(i.jobs, g), t = sum(m);
      if (t <= i.h) return `Speed ${g} works (${m.join(' + ')} = ${t}), but a lower speed works too.`;
      const avg = g === Math.ceil(sum(i.jobs) / i.h) ? ' Dividing the total pages by the minutes ignores the rounding up.' : '';
      return `At speed ${g} it takes ${m.join(' + ')} = ${t} minutes. You only have ${i.h}.${avg}`;
    },
    play(i) {
      const top = Math.max(...i.jobs), moves = [];
      let lo = 1, hi = top;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2), m = minutes(i.jobs, mid), t = sum(m), ok = t <= i.h, [a, b] = [lo, hi];
        moves.push(move({ rows: [row(i.jobs, undefined, 'Pages per job'), row(range(top).map((j) => j + 1), (j) => (j + 1 < a || j + 1 > b ? 'dim' : j + 1 === mid ? 'on' : ''), 'Speeds still possible')] }, [['Minutes allowed', i.h]],
          `Speed ${mid} takes ${m.join(' + ')} = ${t} minutes. Which speeds can you throw away?`, [`Everything faster than ${mid}`, `${mid} and everything slower`], ok ? 0 : 1,
          ok ? `${mid} is fast enough, so faster ones are too. You want the lowest, so ${mid} beats them all.` : `${mid} is too slow, so anything slower is too.`));
        if (ok) hi = mid; else lo = mid + 1;
      }
      return { moves, answer: lo };
    },
  };

  games['find-median-from-data-stream'] = {
    how: 'Split the values into a lower half and an upper half of nearly equal size. The middle is then always at the split, so the rest never needs sorting.',
    scale: ['billions of steps', 'a few million'],
    gen() {
      return until(() => ({ v: shuffle(range(20).map((j) => j + 1)).slice(0, 7) }), (i) => i.v[3] !== run(this, i) && this.play(i).moves.length >= 7);
    },
    ask: () => 'These times arrived in this order. What is the middle value by size?',
    board: (i) => ({ rows: [row(i.v)] }),
    slow(i, look) {
      let mid = 0;
      i.v.forEach((_, n) => {
        for (let j = 0; j <= n; j++) look(j);
        mid = i.v.slice(0, n + 1).sort((a, b) => a - b)[Math.floor(n / 2)];
      });
      return mid;
    },
    wrong(i, g) {
      if (g === i.v[3]) return `${g} is in the middle of the arrival order. You want the middle by size.`;
      if (!i.v.includes(g)) return "With an odd count, the middle is one of the values on the board.";
      const less = i.v.filter((x) => x < g).length;
      return `${plural(less, 'value')} below ${g} and ${6 - less} above. The middle has 3 on each side.`;
    },
    play(i) {
      const asc = (a) => a.sort((x, y) => x - y), moves = [];
      const low = [i.v[0]], high = [];
      const board = (n) => ({ rows: [row(i.v, (j) => (j === n ? 'on' : j < n ? 'dim' : ''), 'Arriving'), row(low.length ? low : ['-'], (j) => (j === low.length - 1 ? 'top' : ''), 'Lower half (largest on top)'), row(high.length ? high : ['-'], (j) => (high.length && j === 0 ? 'top' : ''), 'Upper half (smallest on top)')] });
      for (let n = 1; n < i.v.length; n++) {
        const x = i.v[n], a = low[low.length - 1], b = high[0];
        const right = [];
        if (b === undefined || x < b) right.push(0);
        if (x > a) right.push(1);
        const up = right.includes(1);
        moves.push(move(board(n), [], `${x} arrives. Which half does it go in?`, ['Lower half', 'Upper half'], right,
          right.length === 2 ? `Nothing in the upper half is below ${x}, and nothing in the lower half is above it. Either works; put it in the upper half.`
            : up ? `${x} is above ${a}, the top of the lower half${b === undefined ? '' : `, and above ${b} too`}.` : `${x} is below ${a}, so it belongs with the lower values.`));
        (up ? high : low).push(x);
        asc(low); asc(high);
        if (Math.abs(low.length - high.length) > 1) {
          const big = low.length > high.length, from = big ? low : high;
          const near = big ? from[from.length - 1] : from[0], far = big ? from[0] : from[from.length - 1];
          moves.push(move(board(n), [], `The halves have ${low.length} and ${high.length}. Which value moves across?`, numbers([near, far]), near < far ? 0 : 1,
            `${near} is on top, next to the split. Moving ${far} would put it on the wrong side of the others.`));
          from.splice(from.indexOf(near), 1);
          (big ? high : low).push(near);
          asc(low); asc(high);
        }
      }
      const answer = low.length > high.length ? low[low.length - 1] : high[0];
      const other = low.length > high.length ? high[0] : low[low.length - 1];
      moves.push(move(board(i.v.length), [], 'All in. Where is the middle value?', numbers([answer, other]), answer < other ? 0 : 1, `The bigger half holds the middle value on top: ${answer}. No sorting needed.`));
      return { moves, answer };
    },
  };

  const parked = (cars, t) => cars.filter(([s, e]) => s <= t && t < e);
  games['meeting-rooms-ii'] = {
    how: "The heap keeps each space's free time, soonest first. When a car arrives, look only at the soonest one: if it isn't free yet, no space is.",
    scale: ['10 billion checks', 'a few million'],
    gen() {
      return until(() => ({ cars: range(6).map(() => { const s = rnd(0, 20); return [s, s + rnd(3, 12)]; }).sort((a, b) => a[0] - b[0]) }), (i) => {
        const n = run(this, i), opts = this.play(i).moves.map((m) => m.right[0]);
        return new Set(i.cars.map((c) => c[0])).size === 6 && n >= 2 && n <= 4 && opts.filter((o) => o === 0).length >= 2;
      });
    },
    ask: () => 'Each bar is one car, from arriving to leaving. What is the fewest spaces that fits them all?',
    board: (i) => ({ bars: i.cars.map(([s, e]) => ({ s, e, k: '' })) }),
    slow(i, look) {
      let best = 0;
      for (const [t] of i.cars) {
        let n = 0;
        i.cars.forEach(([s, e], j) => { look(j); if (s <= t && t < e) n++; });
        best = Math.max(best, n);
      }
      return best;
    },
    wrong(i, g) {
      const n = run(this, i), busy = i.cars.map(([t]) => t).find((t) => parked(i.cars, t).length === n);
      return g > n ? `There are never ${g} cars there at the same moment.` : `Look at time ${busy}. How many bars cross it?`;
    },
    play(i) {
      const spaces = [i.cars[0][1]], moves = [];
      for (let n = 1; n < i.cars.length; n++) {
        const [s, e] = i.cars[n], first = spaces[0], reuse = first <= s;
        moves.push(move({ bars: i.cars.map(([a, b], j) => ({ s: a, e: b, k: j === n ? 'on' : j > n ? 'dim' : '' })), at: s }, [['Spaces, by when each is free', list(spaces)]],
          `A car arrives at ${s}. What do you do?`, ['Reuse a space', 'Add a space'], reuse ? 0 : 1,
          reuse ? `The soonest space is free at ${first}, so it's empty by ${s}.` : `The soonest space is free at ${first}. If that one is still taken, they all are.`));
        if (reuse) spaces.shift();
        spaces.push(e);
        spaces.sort((a, b) => a - b);
      }
      return { moves, answer: spaces.length };
    },
  };

  const W = 4;
  const around = (c) => [c >= W ? c - W : -1, c < W * W - W ? c + W : -1, c % W ? c - 1 : -1, c % W < W - 1 ? c + 1 : -1].filter((x) => x >= 0);
  const grid = (tile) => ({ grid: true, rows: range(W).map((r) => ({ label: '', tiles: range(W).map((c) => tile(r * W + c)) })) });
  games['rotting-oranges'] = {
    how: 'Go minute by minute. Only people who heard the news in the last minute can tell someone new, so you never need to re-check the others.',
    scale: ['about 2 billion looks', 'about 250,000'],
    // cells: 0 empty, 1 hasn't heard, 2 knows
    gen() {
      return until(() => { const c = range(W * W).map(() => (rnd(0, 9) < 3 ? 0 : 1)); c[rnd(0, 15)] = 2; if (rnd(0, 1)) c[rnd(0, 15)] = 2; return { c }; },
        (i) => { const n = run(this, i); return n >= 3 && n <= 5; });
    },
    ask: () => 'Dark cells know the news. Each minute it spreads up, down, left and right. After how many minutes does everyone know?',
    board: (i) => grid((c) => ({ t: i.c[c] === 1 ? '?' : '', k: ['gap', '', 'knows'][i.c[c]] })),
    slow(i, look) {
      let now = i.c.slice(), t = 0;
      while (now.includes(1)) {
        const next = now.slice();
        now.forEach((v, c) => { look(c); if (v === 2) around(c).forEach((n) => { if (next[n] === 1) next[n] = 2; }); });
        if (next.every((v, c) => v === now[c])) return -1;
        now = next;
        t++;
      }
      return t;
    },
    wrong(i, g) { return g > run(this, i) ? 'Everyone already knows before then.' : `After ${plural(Math.max(0, g), 'minute')}, someone still hasn't heard. Count steps to the farthest person.`; },
    play(i) {
      const at = i.c.map((v) => (v === 2 ? 0 : -1)), moves = [];
      let last = range(W * W).filter((c) => at[c] === 0), t = 0;
      for (;;) {
        const next = [...new Set(last.flatMap(around))].filter((c) => i.c[c] === 1 && at[c] < 0);
        if (!next.length) return { moves, answer: t };
        t++;
        const seen = at.slice(), front = last;
        const touching = front.flatMap(around).length;
        moves.push(move(grid((c) => ({ t: seen[c] >= 0 ? String(seen[c]) : i.c[c] ? '?' : '', k: !i.c[c] ? 'gap' : front.includes(c) ? 'on' : seen[c] >= 0 ? 'knows' : '' })), [['Heard it last minute', plural(front.length, 'person', 'people')]],
          `Minute ${t}. How many new people hear it?`, numbers([next.length, next.length + 1, Math.max(0, next.length - 1), Math.min(touching, next.length + 3)]), 0,
          `Only the marked people can tell someone new. Their neighbours who hadn't heard: ${next.length}.`));
        const m = moves[moves.length - 1];
        m.right = [m.opts.indexOf(String(next.length))];
        next.forEach((c) => { at[c] = t; });
        last = next;
      }
    },
  };

  const NODES = 'ABCD', EDGES = [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]];
  games['network-delay-time'] = {
    how: 'Keep the best time found so far for each server. The soonest waiting one is certain, so lock it in, then see if going through it gets its neighbours there sooner.',
    scale: ['more routes than you could ever try', 'under 100,000 steps'],
    gen() {
      return until(() => ({ w: EDGES.map(() => rnd(1, 9)) }), (i) => i.w[1] > i.w[0] + i.w[2] && run(this, i) > i.w[0] + i.w[2]);
    },
    ask: () => 'The update starts at A. When does the last server get it?',
    board: (i) => ({ graph: { w: i.w, node: [], edge: -1 } }),
    slow(i, look) {
      const best = [0, Infinity, Infinity, Infinity];
      const walk = (n, t) => {
        best[n] = Math.min(best[n], t);
        EDGES.forEach(([a, b], e) => { if (a === n) { look(e); walk(b, t + i.w[e]); } });
      };
      walk(0, 0);
      return Math.max(...best);
    },
    wrong(i, g) {
      if (g === sum(i.w)) return 'Links copy at the same time, so you only add up the links on one route.';
      return g > run(this, i) ? 'It gets there sooner. Check the routes that go through B.' : 'One server is still waiting then. Find the quickest route to each one, then take the slowest.';
    },
    play(i) {
      const best = [0, i.w[0], i.w[1], Infinity], done = [0], moves = [];
      const show = (n) => (best[n] === Infinity ? '?' : best[n]);
      const board = (edge) => ({ graph: { w: i.w, node: range(4).map((n) => ({ t: show(n), k: done.includes(n) ? 'knows' : '' })), edge } });
      while (done.length < 4) {
        const wait = range(4).filter((n) => !done.includes(n) && best[n] < Infinity);
        const low = Math.min(...wait.map((n) => best[n])), next = wait.find((n) => best[n] === low);
        if (wait.length > 1) {
          moves.push(move(board(-1), [['Best known times', wait.map((n) => `${NODES[n]} ${best[n]}`).join(', ')]], 'Which waiting server\'s time is certain now?', wait.map((n) => NODES[n]),
            range(wait.length).filter((x) => best[wait[x]] === low), `${NODES[next]} at ${low} is the soonest. Any other route to it would first pass through a server that's reached no earlier.`));
        }
        done.push(next);
        EDGES.forEach(([a, b], e) => {
          if (a !== next || done.includes(b)) return;
          const old = best[b], via = best[a] + i.w[e], now = Math.min(old, via);
          const opts = numbers([via, i.w[e], ...(old < Infinity ? [old] : [])]);
          moves.push(move(board(e), [[`${NODES[a]} is certain`, `time ${best[a]}`]], `${NODES[a]} to ${NODES[b]} takes ${i.w[e]}. What is ${NODES[b]}'s best time now?`, opts, opts.indexOf(now),
            `Through ${NODES[a]}: ${best[a]} + ${i.w[e]} = ${via}. ${old === Infinity ? "It's the first route found." : via < old ? `That beats ${old}.` : `That doesn't beat ${old}.`}`));
          best[b] = now;
        });
      }
      return { moves, answer: Math.max(...best) };
    },
  };

  games['number-of-islands-ii'] = {
    how: 'A new platform starts as its own dock. Each different dock it touches joins with it, so the count goes up by one, then down by one per dock touched.',
    scale: ['about 900 million looks', 'about 120,000'],
    gen() {
      return until(() => ({ put: shuffle(range(W * W)).slice(0, 8) }), (i) => {
        const touch = this.play(i).moves.map((m) => m.right[0]);
        const n = run(this, i);
        return touch.some((t) => t >= 2) && touch.includes(0) && n >= 2 && n <= 4;
      });
    },
    ask: () => 'Platforms that share a side form one dock. How many separate docks are there?',
    board: (i) => grid((c) => ({ t: '', k: i.put.includes(c) ? 'knows' : 'gap' })),
    slow(i, look) {
      let docks = 0;
      i.put.forEach((_, n) => {
        const on = new Set(i.put.slice(0, n + 1)), seen = new Set();
        docks = 0;
        range(W * W).forEach((c) => {
          look(c);
          if (!on.has(c) || seen.has(c)) return;
          docks++;
          const todo = [c];
          seen.add(c);
          while (todo.length) around(todo.pop()).forEach((x) => { if (on.has(x) && !seen.has(x)) { seen.add(x); todo.push(x); } });
        });
      });
      return docks;
    },
    wrong(i, g) {
      if (g === i.put.length) return "That's the number of platforms. Ones that share a side count as one dock.";
      return g > run(this, i) ? 'Two of the docks you counted touch along a side, so they are one.' : 'Platforms that only touch at a corner are separate docks.';
    },
    play(i) {
      const dock = {}, moves = [];
      let count = 1, made = 1;
      dock[i.put[0]] = 1;
      for (const p of i.put.slice(1)) {
        const beside = around(p).filter((c) => dock[c]), touch = [...new Set(beside.map((c) => dock[c]))], was = { ...dock };
        const after = count + 1 - touch.length;
        moves.push(move(grid((c) => ({ t: was[c] ? NAMES[was[c]] : c === p ? '+' : '', k: c === p ? 'on' : was[c] ? 'knows' : 'gap' })), [['Docks so far', count]],
          'A platform lands on +. How many different docks does it touch?', range(Math.max(4, touch.length + 1)), touch.length,
          (beside.length > touch.length ? `It has ${beside.length} neighbours, but some already share a dock. ` : touch.length ? '' : 'It touches nothing, so it is a new dock. ')
            + `Docks: ${count} + 1${touch.length ? ` - ${touch.length}` : ''} = ${after}.`));
        made++;
        dock[p] = touch.length ? Math.min(...touch) : made;
        Object.keys(dock).forEach((c) => { if (touch.includes(dock[c])) dock[c] = dock[p]; });
        count = after;
      }
      return { moves, answer: count };
    },
  };
  const NAMES = '-ABCDEFGH';

  const POSTAGE = [[[1, 3, 4], 6], [[1, 4, 5], 8], [[1, 3, 4], 10], [[1, 5, 7], 10], [[1, 4, 6], 8], [[2, 3, 7], 9], [[1, 5, 8], 10]];
  games['coin-change'] = {
    how: 'Fill in the amounts from small to large. Each box holds the fewest stamps for that amount (the small number below it), so later boxes can reuse earlier ones.',
    scale: ['more tries than you could ever finish', 'about 120,000 steps'],
    gen() { const [s, amount] = POSTAGE[rnd(0, POSTAGE.length - 1)]; return { s, amount }; },
    ask: (i) => `What is the fewest stamps that add up to exactly ${i.amount}?`,
    board: (i) => ({ rows: [row(i.s, undefined, 'Stamps, as many as you like')] }),
    slow(i, look) {
      const fewest = (left) => {
        if (!left) return 0;
        let best = Infinity;
        i.s.forEach((s, j) => { if (s <= left) { look(j); best = Math.min(best, 1 + fewest(left - s)); } });
        return best;
      };
      return fewest(i.amount);
    },
    greedy(i) {
      let left = i.amount;
      const used = [];
      for (const s of i.s.slice().reverse()) while (s <= left) { used.push(s); left -= s; }
      return left ? null : used;
    },
    wrong(i, g) {
      const used = this.greedy(i);
      if (used && g === used.length) return `That's ${used.join(' + ')}: always taking the biggest stamp that fits. Try starting with a smaller one.`;
      return g < run(this, i) ? `No ${plural(g, 'stamp')} can add up to exactly ${i.amount}.` : 'You can do it with fewer.';
    },
    play(i) {
      const best = [0], moves = [], from = Math.max(2, i.amount - 5);
      for (let a = 1; a <= i.amount; a++) {
        const fits = i.s.filter((s) => s <= a), ways = fits.map((s) => best[a - s] + 1);
        const now = Math.min(...ways, Infinity), show = (x) => (x === undefined ? '' : x === Infinity ? 'no' : x);
        if (a >= from) {
          const known = best.slice();
          const opts = numbers([...ways.filter((x) => x < Infinity), now, now + 1, Math.max(1, now - 1)]).slice(0, 5);
          moves.push(move({ rows: [{ label: 'Fewest stamps for each amount', tiles: range(i.amount + 1).map((n) => ({ t: String(show(known[n])), sub: String(n), k: n === a ? 'on' : fits.some((s) => a - s === n) ? 'in' : '' })) }] }, [['Stamps', i.s.join(', ')]],
            `Amount ${a}. Use one stamp, then read what's left from a marked box. What's the fewest?`, opts, opts.indexOf(now),
            `${fits.map((s, x) => `Stamp ${s} leaves ${a - s}: ${ways[x] === Infinity ? "can't be done" : ways[x]}`).join('. ')}. The smallest is ${now}.`));
        }
        best.push(now);
      }
      return { moves, answer: best[i.amount] };
    },
  };

  games['product-of-array-except-self'] = {
    how: "Everything except one filter is two pieces: what's before it and what's after it. Build both rows by reusing the box next door, then multiply the two pieces.",
    scale: ['10 billion multiplications', 'about 300,000'],
    gen() {
      const v = range(5).map(() => rnd(2, 4)), odd = rnd(0, 2);
      if (odd) v[rnd(0, 4)] = odd === 1 ? 0 : -1;
      return { v, q: rnd(1, 3) };
    },
    ask: (i) => `Take out the marked filter (${i.v[i.q]}). What do the others multiply to?`,
    board: (i) => ({ rows: [row(i.v, (j) => (j === i.q ? 'on' : ''))] }),
    slow(i, look) {
      return i.v.map((_, a) => i.v.reduce((p, x, b) => { if (a === b) return p; look(b); return p * x; }, 1))[i.q];
    },
    wrong(i, g) {
      if (g === i.v.reduce((a, b) => a * b, 1)) return "That's the whole chain, with the marked filter still in it.";
      if (g === -run(this, i)) return 'Right size, wrong sign. Count the negative numbers that are left.';
      if (g === sum(i.v) - i.v[i.q]) return 'You added them. Filters multiply.';
      return 'Leave out the marked one and multiply the other four.';
    },
    play(i) {
      const n = i.v.length, before = [1], after = Array(n).fill(1);
      for (let j = 1; j < n; j++) before[j] = before[j - 1] * i.v[j - 1];
      for (let j = n - 2; j >= 0; j--) after[j] = after[j + 1] * i.v[j + 1];
      const moves = [];
      const board = (at, left, right) => ({ rows: [row(i.v, (j) => (j === at ? 'on' : ''), 'Filters'), row(left, (j) => (j === at ? 'in' : ''), 'Product of everything before'), row(right, (j) => (j === at ? 'in' : ''), 'Product of everything after')] });
      const ask = (b, text, right, others, why) => { const opts = numbers([right, ...others]); moves.push(move(b, [], text, opts, opts.indexOf(right), why)); };
      const blank = Array(n).fill('?');
      for (const j of [2, 3]) {
        ask(board(j, before.map((x, k) => (k < j ? x : '?')), blank), "Going left to right. What's before the marked filter?", before[j], [before[j] * i.v[j], before[j - 1], before[j] + 1],
          `Reuse the last box: ${before[j - 1]} × ${i.v[j - 1]} = ${before[j]}. The marked filter itself stays out.`);
      }
      ask(board(1, before, after.map((x, k) => (k > 1 ? x : '?'))), "Now right to left. What's after the marked filter?", after[1], [after[1] * i.v[1], after[2], after[1] + 1],
        `Reuse the box to its right: ${after[2]} × ${i.v[2]} = ${after[1]}.`);
      for (const j of new Set([0, i.q, n - 1])) {
        const r = before[j] * after[j];
        ask(board(j, before, after), 'Take out the marked filter. What do the others multiply to?', r, [r * i.v[j], before[j] + after[j], r + 1],
          `Before × after: ${before[j]} × ${after[j]} = ${r}. No dividing.`);
      }
      return { moves, answer: before[i.q] * after[i.q] };
    },
  };

  exports.reasonGames = games;
  exports.reasonGraph = { nodes: NODES, edges: EDGES };
})(window);
