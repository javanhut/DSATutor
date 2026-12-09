// Checks the spaced-review schedule in internal/web/static/learn.js.
// Run: node scripts/check-review-schedule.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DAY = 24 * 60 * 60 * 1000;
let now = new Date(2026, 0, 5, 20, 0).getTime(); // a Monday, 8pm local
class FakeDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}

const progress = {};
const ctx = vm.createContext({
  Date: FakeDate, Math,
  window: { addEventListener() {} },
  practiceState: { progress, problems: [{ id: 'p' }], drills: [] },
  updateProblemProgress(id, update) { progress[id] = { ...(progress[id] || {}), ...update }; },
});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../internal/web/static/learn.js'), 'utf8'), ctx);

// Solve the way renderAfterSolve does: base is what the wait earned.
const solve = rating => ctx.scheduleReview('p', rating, ctx.earnedInterval(progress.p?.review));
const wait = days => { now += days * DAY; };
const reset = () => { delete progress.p; };

// Good after every full wait climbs the ladder, then holds at the top.
const seen = [];
for (let i = 0; i < 8; i++) {
  const days = solve('good');
  seen.push(days);
  wait(days);
}
assert.deepStrictEqual(seen, [1, 3, 7, 14, 30, 60, 120, 120], 'good climbs one step per review');

// "1 day" means tomorrow: due at midnight, not 24 hours later.
reset();
solve('good');
wait(0.5); // 8am the next morning
assert.ok(progress.p.review.due <= now, 'a 1-day review is due the next morning');

// Cramming the same evening earns nothing.
reset();
solve('good');
assert.strictEqual(solve('good'), 1, 'second solve the same day');
assert.strictEqual(solve('easy'), 3, 'easy the same day only skips the first step');

// Review early earns only the days actually waited.
reset();
solve('good'); wait(1);
solve('good'); wait(3);
assert.strictEqual(solve('good'), 7);
wait(2); // reviewed 2 days into a 7-day gap
assert.strictEqual(solve('good'), 3, 'early review: 2 days earned, so the next step is 3');

// Hard repeats the gap survived; again restarts.
reset();
solve('good'); wait(1);
solve('good'); wait(3);
assert.strictEqual(solve('hard'), 3, 'hard repeats the 3-day gap');
wait(3);
assert.strictEqual(solve('again'), 1, 'again restarts');

// Old saved progress (no "at", multiplier intervals) still loads.
reset();
progress.p = { review: { interval: 8, due: now, reps: 2 } };
assert.strictEqual(solve('good'), 14, 'legacy 8-day interval, fully waited, moves past 7');
progress.p = { review: { interval: 180, due: now, reps: 6 } };
assert.strictEqual(solve('good'), 120, 'legacy 180 clamps to the top step');

console.log('review schedule: ok');
