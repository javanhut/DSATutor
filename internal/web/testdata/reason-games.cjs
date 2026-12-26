// Plays every "Reason it out" game many times: the fast way must agree with the
// brute force, and every question must be answerable and explained.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const page = {};
new Function('window', fs.readFileSync(path.join(__dirname, '../static/reason-games.js'), 'utf8'))(page);
const { reasonGames } = page;

const words = (s) => s.split(/\s+/).length;
const clean = (s, where) => {
  assert(typeof s === 'string' && s && !/undefined|NaN|Infinity|null/.test(s), `${where}: ${s}`);
  assert(words(s) <= 40, `${where} is too long to read mid-game: ${s}`);
};

const ids = process.argv.slice(2);
assert.deepStrictEqual(Object.keys(reasonGames).sort(), ids.length ? ids.sort() : Object.keys(reasonGames).sort());

for (const [id, game] of Object.entries(reasonGames)) {
  clean(game.how, `${id} how`);
  for (let n = 0; n < 300; n++) {
    const i = JSON.parse(JSON.stringify(game.gen()));
    const at = `${id} ${JSON.stringify(i)}`;
    let looks = 0;
    const slow = game.slow(i, (tile) => { assert(tile >= 0, at); looks++; });
    const { moves, answer } = game.play(i);
    assert.deepStrictEqual(answer, slow, at);
    assert(looks > 0 && moves.length >= 2 && moves.length <= 12, `${at}: ${moves.length} moves`);
    clean(game.ask(i), at);
    for (const m of moves) {
      clean(m.ask, at);
      clean(m.why, at);
      assert(m.opts.length >= 2 && new Set(m.opts).size === m.opts.length, `${at}: options ${m.opts}`);
      assert(m.right.length && m.right.every((r) => r >= 0 && r < m.opts.length), `${at}: right ${m.right} of ${m.opts}`);
      assert(!/undefined|NaN|Infinity/.test(JSON.stringify([m.board, m.side])), at);
    }
    // Every wrong answer gets its own explanation.
    if (game.tap) {
      i.v.forEach((_, a) => i.v.forEach((_, b) => { if (a < b && (a !== slow[0] || b !== slow[1])) clean(game.wrong(i, [a, b]), at); }));
    } else {
      for (let g = 0; g <= 40; g++) if (g !== slow) clean(game.wrong(i, g), `${at} guess ${g}`);
    }
  }
}
