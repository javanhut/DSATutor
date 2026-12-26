// Reason it out: a puzzle per case for choosing an approach to a problem you
// don't recognise.
//
// Each case (internal/practice/reasoning.go) is a ladder problem retold as a
// new story and played on a small random board (reason-games.js): solve it by
// hand, spot the question the slow way keeps asking, pick a tool, run it, decide
// what one changed fact does, and tap the clue. Every tap is checked, and a
// wrong one says what was wrong with that thought. Nothing has to be typed; the
// box under each step takes questions and ideas, answered by the local AI.
//
// Finished cases come back on the review schedule with a new board. Records
// live in practiceState.progress under "reason:<problem id>", so Export, Import
// and Reset include them.
//
// Loaded after learn.js, app.js and reason-games.js.

(function () {
  'use strict';

  const root = document.getElementById('reason-mode');
  const toggle = document.getElementById('reason-toggle');
  if (!root || !toggle) return;

  // help is always there, with or without the AI.
  const STEPS = [
    { id: 'slow', goal: 'Find the right answer for this small board.', why: "You can't speed up a problem until you know exactly what it's asking.", label: 'Solve', skill: 'Solving a small one by hand', title: 'Solve this one by hand',
      help: "Just look at the board and work it out, any way you like. No method needed yet. If you can't see it, make a guess: you'll be told what's off about it." },
    { id: 'question', goal: 'Pick the thing the slow way has to find out again and again.', why: 'That repeated question is the wasted work. Answer it faster and the whole program gets faster.', label: 'Spot', skill: 'Seeing the repeated question', title: 'What did the slow way keep asking?',
      help: "Think of losing your keys and checking every room. The question you repeat is \"are they here?\". The slow way has one like that: something it has to find out again and again. Which one is it?" },
    { id: 'choose', goal: "Pick the tool that's built to answer this question.", why: 'You choose a tool by the question it answers, not by what the problem looks like.', label: 'Pick', skill: 'Choosing the tool', title: 'Which tool answers that cheaply?',
      help: 'Each tool is good at one question, written under its name. Find the one closest to the question at the top. You don\'t need to know how the tool works inside.' },
    { id: 'play', goal: 'Make each decision the tool would make, until it reaches the answer.', why: 'Doing it yourself shows where the time is saved: each move skips work the slow way repeats.', label: 'Run', skill: 'Running the tool', title: 'Now you run it',
      help: 'You are the program. Each turn shows what the tool remembers so far, and you make its next decision. Use only what is on the board.' },
    { id: 'twist', goal: 'Decide whether your tool still works after the change, and why.', why: 'Knowing what a tool depends on tells you when not to use it.', label: 'Twist', skill: 'Knowing when it breaks', title: 'One fact changes',
      help: "Your approach relied on something being true. Ask whether it's still true after the change. If it is, the approach still works, even if the details look different." },
    { id: 'clue', goal: 'Tap the part of the story that points to this tool.', why: "It's the signal to look for when a new problem doesn't name its topic.", label: 'Clue', skill: 'Finding the clue', title: 'Tap the words that gave it away',
      help: 'Which part of the story would make you think of this tool next time? The other parts are true too, but they fit many different tools.' },
  ];
  const stepAt = (id) => STEPS.findIndex((s) => s.id === id);

  const view = { active: false, data: null, error: '', id: null, ai: null, chat: [], pending: false, chatError: '', draft: '', timer: 0 };

  const esc = (s) => escapeHtml(String(s ?? ''));
  const key = (id) => `reason:${id}`;
  const record = (id) => practiceState.progress[key(id)] || {};
  const update = (id, data) => updateProblemProgress(key(id), data);
  const tool = (id) => view.data.tools.find((t) => t.id === id);
  const current = () => view.data.cases.find((c) => c.problemId === view.id);
  const number = (id) => view.data.cases.findIndex((c) => c.problemId === id) + 1;
  const isDone = (id) => !!record(id).reasonedAt;
  const isDue = (id) => isDone(id) && record(id).review?.due <= Date.now();
  // An attempt in progress. Ones from before the boards existed start again.
  const saved = (id) => (record(id).run?.board ? record(id).run : null);

  // ---- showing and hiding ---------------------------------------------------

  async function show() {
    leaveModes();
    ['detail', 'detail-empty'].forEach((id) => document.getElementById(id)?.classList.add('hidden'));
    root.classList.remove('hidden');
    toggle.classList.add('active');
    view.active = true;
    view.id = null;
    render();
    placeView('reason');
    checkAI();
    if (view.data) return;
    try {
      const res = await fetch('/api/practice/reasoning');
      if (!res.ok) throw new Error(`the server answered ${res.status}`);
      view.data = await res.json();
      view.error = '';
    } catch (e) {
      view.error = e.message;
    }
    render();
  }

  function hide(restore) {
    if (!view.active) return;
    view.active = false;
    clearInterval(view.timer);
    root.classList.add('hidden');
    toggle.classList.remove('active');
    if (restore) {
      document.getElementById(state.current ? 'detail' : 'detail-empty')?.classList.remove('hidden');
      placeView('lesson', true);
    }
  }

  toggle.addEventListener('click', () => (view.active ? hide(true) : show()));
  // Any other way of changing the page takes over.
  document.addEventListener('click', (e) => {
    if (view.active && e.target.closest('#chapters .chapter-item, #practice-toggle, #sandbox-toggle, #teachme-toggle, #behavioral-toggle, .wordmark')) hide(false);
  }, true);
  // Import and Reset replace the records under an open page.
  document.addEventListener('dsatutor:practice-reset', () => { view.id = null; render(); });

  // ---- pages ----------------------------------------------------------------

  function render() {
    clearInterval(view.timer);
    if (!view.active) return;
    if (!view.data) {
      root.innerHTML = `<div class="tm-page">${view.error
        ? `<p class="tm-notice tm-error">Couldn't load the cases: ${esc(view.error)}. Close this page and open it again to retry.</p>`
        : '<p class="tm-muted">Loading…</p>'}</div>`;
      return;
    }
    if (!view.id) renderHome();
    else if (saved(view.id)) renderCase();
    else renderDone(current());
  }

  function open(id, fresh = false) {
    view.id = id;
    resetChat();
    if (fresh || (!saved(id) && !isDone(id))) update(id, { run: newRun(id) });
    render();
    placeView('reason-case');
  }

  function goHome() {
    view.id = null;
    render();
    placeView('reason', true);
  }

  const toolsHtml = () => `<details class="rs-tools"><summary>What each tool answers</summary>
      <dl>${view.data.tools.map((t) => `<div><dt>${esc(t.name)}</dt><dd>${esc(t.answers)}<span>${esc(t.cost)}</span></dd></div>`).join('')}</dl>
    </details>`;

  // How often each move was right first time, over all finished cases.
  function skillsHtml() {
    const marks = view.data.cases.filter((c) => isDone(c.problemId)).map((c) => record(c.problemId).marks || {});
    const rows = STEPS.map((s) => ({ label: s.skill, of: marks.filter((m) => m[s.id]).length, n: marks.filter((m) => m[s.id] === 'had').length })).filter((r) => r.of);
    if (!rows.length) return '';
    return `<section class="rs-skills"><h2>Right first time</h2>
      <ul>${rows.map((r) => `<li><span>${r.label}</span><progress max="${r.of}" value="${r.n}" aria-label="${r.label}"></progress><span class="rs-count">${r.n}/${r.of}</span></li>`).join('')}</ul>
    </section>`;
  }

  function renderHome() {
    const cases = view.data.cases;
    const due = cases.filter((c) => isDue(c.problemId));
    const next = cases.find((c) => saved(c.problemId)) || cases.find((c) => !isDone(c.problemId));
    root.innerHTML = `<div class="tm-page">
      <header class="tm-head">
        <p class="eyebrow">Reason it out</p>
        <h1>Which tool fits, and why?</h1>
        <p class="tm-lede">Six quick moves per puzzle. Every tap is checked, and you can ask about anything.</p>
      </header>
      ${due.length ? `<div class="tm-panel tm-review-panel"><div><h2>${due.length} to replay</h2><p>Same idea, new board.</p></div><button class="btn-small primary" id="rs-due">Replay one</button></div>` : ''}
      ${next ? `<div class="iv-actions rs-start"><button class="btn-small${due.length ? '' : ' primary'}" id="rs-next">${saved(next.problemId) ? 'Continue' : 'Play'} case ${number(next.problemId)}</button></div>` : ''}
      <ol class="rs-list">${cases.map((c) => {
        const r = record(c.problemId);
        const status = saved(c.problemId) ? 'In progress' : isDue(c.problemId) ? 'Replay now' : isDone(c.problemId) ? `Back on ${new Date(r.review.due).toLocaleDateString()}` : '';
        return `<li><button class="rs-case" data-id="${esc(c.problemId)}"><span class="rs-case-n">Case ${number(c.problemId)}</span><span class="rs-case-story">${esc(c.story)}</span><span class="rs-case-status">${esc(status)}</span></button></li>`;
      }).join('')}</ol>
      ${skillsHtml()}
      ${toolsHtml()}
    </div>`;
    root.querySelector('#rs-due')?.addEventListener('click', () => open(due[0].problemId, !saved(due[0].problemId)));
    root.querySelector('#rs-next')?.addEventListener('click', () => open(next.problemId));
    root.querySelectorAll('.rs-case').forEach((b) => {
      const id = b.dataset.id;
      b.onclick = () => open(id, isDue(id) && !saved(id));
    });
  }

  // ---- boards ---------------------------------------------------------------

  // data-i numbers the tiles in the order slow() looks at them.
  function boardHtml(b, tappable, picked = []) {
    if (b.bars) return barsHtml(b);
    if (b.graph) return graphHtml(b.graph);
    let n = 0;
    return `<div class="rs-board${b.grid ? ' is-grid' : ''}">${b.rows.map((r) => `<div class="rs-row">${r.label ? `<span class="rs-row-label">${esc(r.label)}</span>` : ''}<div class="rs-tiles">${r.tiles.map((t) => {
      const i = n++;
      const cls = `rs-tile${t.k ? ` is-${t.k}` : ''}${picked.includes(i) ? ' is-on' : ''}`;
      const inner = `${esc(t.t)}${t.sub ? `<small>${esc(t.sub)}</small>` : ''}`;
      return tappable ? `<button class="${cls}" data-i="${i}" data-tile="${i}" aria-pressed="${picked.includes(i)}">${inner}</button>` : `<span class="${cls}" data-i="${i}">${inner}</span>`;
    }).join('')}</div></div>`).join('')}</div>`;
  }

  function barsHtml(b) {
    const end = Math.max(...b.bars.map((x) => x.e));
    const pct = (t) => (100 * t) / end;
    return `<div class="rs-board rs-bars">${b.at === undefined ? '' : `<i class="rs-now" style="left:${pct(b.at)}%"></i>`}${b.bars.map((x, i) => `<div class="rs-lane"><span class="rs-bar${x.k ? ` is-${x.k}` : ''}" data-i="${i}" style="left:${pct(x.s)}%;width:${pct(x.e - x.s)}%">${x.s} to ${x.e}</span></div>`).join('')}</div>`;
  }

  const SPOTS = [[40, 90], [170, 30], [170, 150], [300, 90]];
  function graphHtml(g) {
    const { nodes, edges } = window.reasonGraph;
    const lines = edges.map(([a, b], e) => {
      const [x1, y1] = SPOTS[a], [x2, y2] = SPOTS[b], d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d;
      return `<g class="rs-edge${g.edge === e ? ' is-on' : ''}" data-i="${e}"><line x1="${x1 + 22 * ux}" y1="${y1 + 22 * uy}" x2="${x2 - 28 * ux}" y2="${y2 - 28 * uy}" marker-end="url(#rs-arrow)"/><text x="${(x1 + x2) / 2 - 14 * uy}" y="${(y1 + y2) / 2 + 14 * ux + 5}">${g.w[e]}</text></g>`;
    }).join('');
    const label = edges.map(([a, b], e) => `${nodes[a]} to ${nodes[b]} takes ${g.w[e]}`).join(', ');
    return `<div class="rs-board"><svg class="rs-graph" viewBox="0 0 340 180" role="img" aria-label="${label}">
      <defs><marker id="rs-arrow" viewBox="0 0 8 8" refX="4" refY="4" markerUnits="userSpaceOnUse" markerWidth="13" markerHeight="13" orient="auto"><path d="M0 0L8 4L0 8z"/></marker></defs>
      ${lines}${SPOTS.map(([x, y], n) => `<g class="rs-node${g.node[n]?.k ? ' is-knows' : ''}"><circle cx="${x}" cy="${y}" r="20"/><text x="${x}" y="${y + (g.node[n] ? -1 : 5)}">${nodes[n]}</text>${g.node[n] ? `<text class="rs-time" x="${x}" y="${y + 13}">${esc(g.node[n].t)}</text>` : ''}</g>`).join('')}
    </svg></div>`;
  }

  // Replay the slow way over the board: each look lights a tile and counts up.
  // Long runs skip frames so it never lasts more than a few seconds.
  function replay(looks) {
    const count = root.querySelector('#rs-looks');
    if (!count) return;
    const finish = () => { count.textContent = looks.length; root.querySelectorAll('.is-look').forEach((t) => t.classList.remove('is-look')); };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { finish(); return; }
    const jump = Math.max(1, Math.ceil(looks.length / 60));
    let at = 0;
    clearInterval(view.timer);
    view.timer = setInterval(() => {
      root.querySelector('.is-look')?.classList.remove('is-look');
      at += jump;
      if (at >= looks.length) { clearInterval(view.timer); finish(); return; }
      count.textContent = at;
      root.querySelector(`.rs-board [data-i="${looks[at]}"]`)?.classList.add('is-look');
    }, 70);
  }

  // ---- playing a case -------------------------------------------------------

  // miss: why the last tap was wrong. tried: wrong picks so far on this step or
  // move. ok: this step or move is solved, waiting for Next. slips: steps that
  // had a wrong tap.
  function newRun(id) {
    return { board: window.reasonGames[id].gen(), seed: Math.floor(Math.random() * 1e6), step: 'slow', move: 0, tried: [], miss: '', ok: false, slips: {}, typed: '', picked: [] };
  }

  // Mixed up, but the same way every time this attempt is drawn.
  function mixed(items, seed) {
    const rank = (i) => { const x = Math.sin(seed + (i + 1) * 78.233) * 43758.5453; return x - Math.floor(x); };
    return items.map((item, i) => ({ item, i })).sort((a, b) => rank(a.i) - rank(b.i));
  }

  const brief = (why) => {
    // The first sentence, or two when the first is short; the rest is optional.
    const parts = why.match(/[^.?!]+(?:[.?!](?!\s|$)[^.?!]*)*[.?!]*["”]?\s*/g) || [why];
    const n = parts[0].trim().split(/\s+/).length < 12 && parts.length > 1 ? 2 : 1;
    return [parts.slice(0, n).join('').trim(), parts.slice(n).join('').trim()];
  };
  const VERDICTS = { best: 'Best fit', works: 'Works, but wastes effort', fails: "Doesn't fit" };
  const whyTool = (o) => {
    const [short, more] = brief(o.why);
    return { lead: VERDICTS[o.verdict], text: short, more };
  };

  const resultHtml = (good, lead, text, more = '') => `<div class="tm-grade ${good ? 'tm-solid' : 'tm-missing'}" role="status"><p><strong>${esc(lead)}.</strong> ${esc(text)}</p>${more ? `<details><summary>More detail</summary><p>${esc(more)}</p></details>` : ''}</div>`;

  function picksHtml(entries, run) {
    return `<div class="rs-picks${entries.every((e) => e.text.length < 6) ? ' is-short' : ''}">${entries.map(({ i, text, sub, right }) => {
      const cls = run.tried.includes(i) ? ' is-wrong' : run.ok && right ? ' is-right' : '';
      return `<button class="rs-pick${cls}" data-pick="${i}"${run.ok || run.tried.includes(i) ? ' disabled' : ''}><strong>${esc(text)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}</button>`;
    }).join('')}</div>`;
  }

  // What this step shows, and how to check a tap: check(i) returns
  // { right, lead, text, more }.
  function stepOf(c, run) {
    const game = window.reasonGames[view.id];
    const best = c.options.find((o) => o.verdict === 'best');
    if (run.step === 'slow') {
      const looks = [];
      const answer = game.slow(run.board, (t) => looks.push(t));
      const input = game.tap
        ? `<div class="tm-actions rs-answer"><button class="btn-small primary" id="rs-check"${run.picked.length === game.tap ? '' : ' disabled'}>Check</button></div>`
        : `<form class="rs-answer" id="rs-form"><label for="rs-number">Your answer</label><input id="rs-number" inputmode="text" autocomplete="off" value="${esc(run.typed)}"><button class="btn-small primary">Check</button></form>`;
      return {
        body: `<p class="rs-ask">${esc(game.ask(run.board))}</p>${boardHtml(game.board(run.board), game.tap && !run.ok, run.picked)}${run.ok
          ? resultHtml(true, 'Right', `Now watch a slow program do it: ${looks.length} looks.`) + `<p class="rs-scale"><span><b id="rs-looks">${looks.length}</b> looks on this board</span><span><b>${esc(game.scale[0])}</b> at full size</span></p>`
          : input}`,
        looks,
        answer,
        check: (guess) => {
          const right = JSON.stringify(guess) === JSON.stringify(answer);
          return { right, text: right ? '' : game.wrong(run.board, guess) };
        },
        note: () => `Question: ${game.ask(run.board)} Board: ${JSON.stringify(run.board)}. Correct answer: ${JSON.stringify(answer)}.`,
      };
    }
    if (run.step === 'play') {
      const { moves, answer } = game.play(run.board);
      const m = moves[run.move];
      const last = run.move === moves.length - 1;
      return {
        moves,
        body: `<div class="tm-progress" role="progressbar" aria-label="Moves" aria-valuemin="0" aria-valuemax="${moves.length}" aria-valuenow="${run.move + (run.ok ? 1 : 0)}"><span style="width:${(100 * (run.move + (run.ok ? 1 : 0))) / moves.length}%"></span></div>
          ${boardHtml(m.board)}
          ${m.side.length ? `<p class="rs-side">${m.side.map(([k, v]) => `<span>${esc(k)}: <b>${esc(v)}</b></span>`).join('')}</p>` : ''}
          <p class="rs-ask">${esc(m.ask)}</p>
          ${picksHtml(m.opts.map((text, i) => ({ i, text, right: m.right.includes(i) })), run)}
          ${run.ok ? resultHtml(true, 'Right', m.why) : ''}
          ${run.ok && last ? `<p class="rs-scale"><span>Slow way at full size: <b>${esc(game.scale[0])}</b></span><span>Your way: <b>${esc(game.scale[1])}</b></span></p>` : ''}`,
        check: (i) => ({ right: m.right.includes(i), text: m.why }),
        note: () => `They are running this tool by hand: ${tool(best.tool).name}. Move ${run.move + 1} of ${moves.length}: ${m.ask} Options: ${m.opts.join(' / ')}. State: ${JSON.stringify([m.board, m.side])}. Right: ${m.right.map((r) => m.opts[r]).join(' or ')}, because: ${m.why} Final answer: ${JSON.stringify(answer)}.`,
      };
    }
    if (run.step === 'choose') {
      const asked = c.asks.find((a) => a.right).text;
      return {
        body: `<p class="rs-quote">${esc(asked)}</p>${picksHtml(mixed(c.options, run.seed).map(({ item: o, i }) => ({ i, text: tool(o.tool).name, sub: tool(o.tool).answers, right: o.verdict === 'best' })), run)}`,
        check: (i) => ({ right: c.options[i].verdict === 'best', ...whyTool(c.options[i]) }),
        won: whyTool(best),
        note: () => `The repeated question: ${asked} Which tool fits?\n${truth(c.options.map((o) => ({ text: tool(o.tool).name, right: o.verdict === 'best', why: `${VERDICTS[o.verdict]}. ${o.why}` })))}`,
      };
    }
    if (run.step === 'clue') {
      return {
        body: `<p class="rs-story-text">${storyButtons(c, run)}</p>`,
        check: (i) => c.clues[i] && ({ right: c.clues[i].right, text: c.clues[i].why }),
        won: { lead: 'That is the clue', text: c.clues[run.won ?? c.clues.findIndex((x) => x.right)].why },
        note: () => `They tap the phrase that points to ${tool(best.tool).name}. ${truth(c.clues)}\n${c.clue}`,
      };
    }
    const asks = run.step === 'question';
    const picks = asks ? c.asks : c.twist.picks;
    return {
      body: `${asks ? '' : `<p class="rs-quote">${esc(c.twist.change)}</p><p class="rs-ask">Does ${esc(tool(best.tool).name.toLowerCase())} still do the job?</p>`}
        ${picksHtml(mixed(picks, run.seed + (asks ? 1 : 2)).map(({ item, i }) => ({ i, text: item.text, right: item.right })), run)}`,
      check: (i) => ({ right: picks[i].right, text: picks[i].why }),
      won: { lead: 'Right', text: picks.find((x) => x.right).why, more: asks ? '' : `${c.twist.why} ${c.twist.survives ? '' : 'What to do instead: '}${c.twist.instead}` },
      note: () => (asks
        ? `The slow way: ${c.slowWay} Which question does it keep asking? \n${truth(picks.filter((x) => x.right))}\nOther facts: ${picks.filter((x) => !x.right).map((x) => x.why).join(' ')}`
        : `The tool was ${tool(best.tool).name}. One fact changes: ${c.twist.change} Does it still work? ${c.twist.survives ? 'YES, IT STILL WORKS. It does not break.' : 'NO, IT BREAKS. It does not still work.'} ${c.twist.why}\n${truth(picks)}`),
    };
  }

  // For the AI: the truth first and in capitals, since small models mix up a
  // plain list of right and wrong choices.
  const truth = (entries) => `THE CORRECT ANSWER IS ${entries.filter((x) => x.right).map((x) => `"${x.text}" BECAUSE: ${x.why}`).join(' ALSO ')}\n${entries.filter((x) => !x.right).map((x) => `THIS IS A MISTAKE: "${x.text}" What is wrong with it: ${x.why}`).join('\n')}`;

  // The story with its tappable phrases, which contentcheck keeps unique.
  function storyButtons(c, run) {
    let html = esc(`${c.story} ${c.limits.join('. ')}.`);
    c.clues.forEach((clue, i) => {
      const cls = run.tried.includes(i) ? ' is-wrong' : run.ok && clue.right ? ' is-right' : '';
      html = html.replace(esc(clue.text), () => `<button class="rs-phrase${cls}" data-pick="${i}"${run.ok || run.tried.includes(i) ? ' disabled' : ''}>${esc(clue.text)}</button>`);
    });
    return html;
  }

  function renderCase() {
    const c = current();
    const run = saved(view.id);
    const at = stepAt(run.step), meta = STEPS[at];
    const step = stepOf(c, run);
    const moreMoves = run.step === 'play' && run.move < step.moves.length - 1;
    const save = () => { update(view.id, { run }); render(); };

    root.innerHTML = `<div class="tm-page rs-page">
      <div class="tm-bar"><button class="tm-link" id="rs-home">← All cases</button><span class="tm-muted">Case ${number(view.id)}</span></div>
      <ol class="rs-steps" aria-label="Steps">${STEPS.map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}>${s.label}</li>`).join('')}</ol>
      ${run.step === 'clue' ? '' : `<details class="rs-story"${at < 1 ? ' open' : ''}><summary>The problem</summary><p>${esc(c.story)}</p><p class="tm-muted">${c.limits.map(esc).join(' · ')}</p></details>`}
      <section class="rs-step"><h1>${esc(meta.title)}</h1>
        ${run.step === 'play' && run.move ? '' : `<dl class="rs-brief"><div><dt>Goal</dt><dd>${esc(meta.goal)}</dd></div><div><dt>Why</dt><dd>${esc(meta.why)}</dd></div></dl>`}
        ${run.step === 'play' ? `<p class="rs-how"><strong>${esc(tool(c.options.find((o) => o.verdict === 'best').tool).name)}.</strong> ${esc(window.reasonGames[view.id].how)}</p>` : ''}
        ${step.body}
        ${run.miss ? resultHtml(false, run.miss.lead || 'Not quite', run.miss.text, run.miss.more) : ''}
        ${run.ok && step.won ? resultHtml(true, step.won.lead, step.won.text, step.won.more) : ''}
        ${run.ok ? `<div class="tm-actions"><button class="btn-small primary" id="rs-go">${moreMoves ? 'Next move' : at === STEPS.length - 1 ? 'Finish' : 'Next'}</button></div>` : ''}
      </section>
      ${askHtml(meta)}
    </div>`;
    root.querySelector('#rs-home').onclick = goHome;
    wireAsk();

    const judge = (guess, pick) => {
      const r = step.check(guess);
      if (!r) return;
      if (r.right) {
        run.ok = true;
        run.miss = '';
        run.won = pick;
      } else {
        run.slips[run.step] = true;
        run.miss = { lead: r.lead || '', text: r.text, more: r.more || '' };
        if (pick !== undefined) run.tried.push(pick);
      }
      save();
      if (r.right && run.step === 'slow') replay(step.looks);
      root.querySelector('#rs-go')?.focus({ preventScroll: true });
      root.querySelector('.tm-grade:last-of-type')?.scrollIntoView({ block: 'nearest' });
    };
    root.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => judge(Number(b.dataset.pick), Number(b.dataset.pick)); });
    root.querySelectorAll('[data-tile]').forEach((b) => {
      b.onclick = () => {
        const i = Number(b.dataset.tile), size = window.reasonGames[view.id].tap;
        run.picked = run.picked.includes(i) ? run.picked.filter((x) => x !== i) : [...run.picked, i].slice(-size);
        run.miss = '';
        save();
        root.querySelector(`[data-tile="${i}"]`)?.focus();
      };
    });
    root.querySelector('#rs-check')?.addEventListener('click', () => judge(run.picked.slice().sort((a, b) => a - b)));
    root.querySelector('#rs-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      run.typed = root.querySelector('#rs-number').value.trim();
      const guess = Number(run.typed.replace('−', '-'));
      if (!run.typed || !Number.isFinite(guess)) { run.miss = { lead: 'Type a number', text: 'The answer is a single number, like 3.' }; save(); } else judge(guess);
      if (!run.ok) root.querySelector('#rs-number')?.select();
    });
    root.querySelector('#rs-go')?.addEventListener('click', () => {
      Object.assign(run, { ok: false, miss: '', tried: [], won: undefined });
      if (moreMoves) { run.move++; save(); return; }
      if (at === STEPS.length - 1) { finish(run); return; }
      run.step = STEPS[at + 1].id;
      resetChat();
      save();
      placeView('reason-case');
    });
  }

  function finish(run) {
    const first = !isDone(view.id), due = isDue(view.id);
    const marks = Object.fromEntries(STEPS.map((s) => [s.id, run.slips[s.id] ? 'missed' : 'had']));
    const had = Object.values(marks).filter((m) => m === 'had').length;
    update(view.id, { reasonedAt: Date.now(), marks, run: null });
    // Replaying early is practice; it doesn't push the next review away.
    if (first || due) scheduleReview(key(view.id), had === STEPS.length ? 'good' : had >= 4 ? 'hard' : 'again');
    resetChat();
    render();
    placeView('reason-case');
  }

  function renderDone(c) {
    const r = record(view.id);
    const p = practiceState.problems.find((x) => x.id === view.id);
    const next = view.data.cases.find((x) => !isDone(x.problemId));
    const best = c.options.find((o) => o.verdict === 'best');
    const marks = STEPS.filter((s) => r.marks?.[s.id]);
    const had = marks.filter((s) => r.marks[s.id] === 'had').length;
    root.innerHTML = `<div class="tm-page rs-page">
      <div class="tm-bar"><button class="tm-link" id="rs-home">← All cases</button><span class="tm-muted">Case ${number(view.id)}</span></div>
      <h1>${had} of ${marks.length} right first time</h1>
      <ul class="rs-marks">${marks.map((s) => `<li class="${r.marks[s.id] === 'had' ? 'is-right' : 'is-wrong'}"><span aria-hidden="true">${r.marks[s.id] === 'had' ? '✓' : '✗'}</span> ${s.label}<span class="sr-only">${r.marks[s.id] === 'had' ? ', right first time' : ', missed first time'}</span></li>`).join('')}</ul>
      <ol class="rs-chain">
        <li><span>The question</span>${esc(c.asks.find((a) => a.right).text)}</li>
        <li><span>The tool</span>${esc(tool(best.tool).name)}</li>
        <li><span>The clue</span>${c.clues.filter((x) => x.right).map((x) => `“${esc(x.text)}”`).join(' and ')}</li>
      </ol>
      <p>This was <strong>${esc(p ? p.title : 'a practice problem')}</strong> in disguise. It comes back on ${esc(new Date(r.review.due).toLocaleDateString())} with a new board.</p>
      <div class="tm-actions">
        <button class="btn-small ghost" id="rs-again">Play again</button>
        <button class="btn-small" id="rs-code">Code it</button>
        ${next ? '<button class="btn-small primary" id="rs-next">Next case</button>' : ''}
      </div>
      ${askHtml(null)}</div>`;
    root.querySelector('#rs-home').onclick = goHome;
    root.querySelector('#rs-again').onclick = () => open(view.id, true);
    root.querySelector('#rs-code').onclick = () => { const id = view.id; hide(false); goToProblem(id); };
    root.querySelector('#rs-next')?.addEventListener('click', () => open(next.problemId));
    wireAsk();
    // The title needs the problem list, which loads on first use.
    if (!practiceState.problems.length && !view.triedProblems) {
      view.triedProblems = true;
      const id = view.id;
      ensureProblemsLoaded().then(() => { if (view.active && view.id === id) render(); });
    }
  }

  // ---- asking ---------------------------------------------------------------

  // Bumping the turn drops any reply still on its way to an earlier step.
  function resetChat() {
    view.turn = (view.turn || 0) + 1;
    Object.assign(view, { chat: [], pending: false, chatError: '', draft: '' });
  }

  async function checkAI() {
    try { view.ai = await (await fetch('/api/tutor/status')).json(); } catch (e) { view.ai = { available: false }; }
    if (view.active && view.id && !root.contains(document.activeElement)) render();
  }

  // The model chosen in the tutor panel, if it's still installed.
  function model() {
    let chosen = '';
    try { chosen = JSON.parse(localStorage.getItem('dsatutor_tutor_model') || '""'); } catch (e) { /* use the default */ }
    return (view.ai?.models || []).some((m) => m.name === chosen) ? chosen : '';
  }

  function askHtml(meta) {
    const off = view.ai && !view.ai.available;
    const turns = view.chat.map((t) => `<div class="tm-exchange"><div class="tm-you"><span>You</span>${esc(t.text)}</div>
      <div class="tm-grade" role="status"><p><strong>AI:</strong> ${esc(t.reply)}</p></div></div>`).join('');
    return `<section class="rs-help">
      ${meta ? `<details><summary>What is this step asking?</summary><p>${esc(meta.help)}</p></details>` : ''}
      ${turns}
      ${view.chatError ? `<p class="tm-notice tm-error">${esc(view.chatError)}</p>` : ''}
      ${off ? '<p class="tm-muted">Start Ollama to ask questions here in your own words.</p>' : `<form id="rs-ask-form" class="rs-ask-form">
        <label class="tm-label" for="rs-ask">${meta ? 'Confused, or have your own idea? Ask, or say what you think' : 'Explain why this tool fits, or ask anything'}. <span class="tm-muted">The AI can be wrong; the puzzle\'s own checks aren\'t guesses.</span></label>
        <div><textarea class="tm-input" id="rs-ask" rows="1"${view.pending ? ' disabled' : ''}>${esc(view.draft)}</textarea><button class="btn-small"${view.pending ? ' disabled' : ''}>${view.pending ? 'Thinking…' : 'Ask'}</button></div>
      </form>`}
    </section>`;
  }

  function wireAsk() {
    const form = root.querySelector('#rs-ask-form');
    if (!form) return;
    const box = form.querySelector('#rs-ask');
    box.oninput = () => { view.draft = box.value; };
    box.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
    form.onsubmit = (e) => { e.preventDefault(); if (box.value.trim() && !view.pending) ask(box.value.trim()); };
  }

  async function ask(text) {
    const c = current(), run = saved(view.id), turn = view.turn;
    const step = run && stepOf(c, run);
    const best = c.options.find((o) => o.verdict === 'best');
    const context = [
      `Puzzle: ${c.story} Limits: ${c.limits.join('; ')}.`,
      run ? `Step: ${STEPS[stepAt(run.step)].title}. ${run.ok ? 'They have solved this step.' : 'They have NOT solved this step yet: do not reveal the right choice.'}` : `They finished. The tool was ${tool(best.tool).name}: ${best.why}`,
      step ? `For you only: ${step.note()}` : `${c.question} ${c.clue}`,
      run?.miss ? `Their last try was wrong and they were told: ${run.miss.text}` : '',
      ...view.chat.slice(-2).map((t) => `Earlier they wrote: ${t.text} You replied: ${t.reply}`),
    ].filter(Boolean).join('\n');
    view.pending = true;
    view.chatError = '';
    render();
    let reply, error = '';
    try {
      const res = await fetch('/api/teachme/respond', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: model(), kind: 'puzzle', topic: 'Choosing an approach for a problem', context, prompt: '', reference: '', answer: text, attempt: 1 }),
      });
      const data = await res.json();
      if (!res.ok || !data.feedback) throw new Error(data.error || `The server answered ${res.status}.`);
      reply = data.feedback.reply;
    } catch (e) {
      error = `No answer: ${e.message}`;
    }
    if (view.turn !== turn) return;
    view.pending = false;
    if (reply) { view.chat.push({ text, reply }); view.draft = ''; } else view.chatError = error;
    render();
    root.querySelector('.tm-exchange:last-of-type')?.scrollIntoView({ block: 'nearest' });
  }
})();
