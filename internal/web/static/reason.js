// Reason it out: choosing an approach for a problem you don't recognise.
//
// Each case (internal/practice/reasoning.go) is a ladder problem retold as a
// new story. The learner writes the slow way, names the question it keeps
// asking, picks a tool and defends it, then predicts what one changed fact
// does. Every step is attempted before its model answer is shown. Finished
// cases come back on the review schedule, where the whole chain is rebuilt
// from a blank page.
//
// Records live in practiceState.progress under "reason:<problem id>", so
// Export, Import and Reset include them.
//
// Loaded after learn.js and app.js.

(function () {
  'use strict';

  const root = document.getElementById('reason-mode');
  const toggle = document.getElementById('reason-toggle');
  if (!root || !toggle) return;

  const STEPS = [['slow', 'Slow way'], ['question', 'Question'], ['choose', 'Choose'], ['twist', 'Twist'], ['clue', 'Clue']];
  const SKILLS = [
    ['slow', 'Finding a slow way'],
    ['question', 'Seeing the repeated question'],
    ['choose', 'Choosing the tool'],
    ['twist', 'Knowing when it breaks'],
  ];
  const MIN_CHARS = 15; // enough to be an attempt
  // General on purpose: these work on any problem.
  const NUDGES = {
    slow: 'Do the example by hand and notice what you physically check. Then describe doing that for every possible answer. How many checks is that when the input is as large as the limits allow?',
    question: 'Look at the innermost part of your slow way and finish this sentence: "for each ___, I search ___ to find out ___". The last blank is the question.',
  };

  const view = { active: false, data: null, error: '', id: null, rebuild: false, nudged: false };

  const esc = (s) => escapeHtml(String(s ?? ''));
  const key = (id) => `reason:${id}`;
  const record = (id) => practiceState.progress[key(id)] || {};
  const update = (id, data) => updateProblemProgress(key(id), data);
  const tool = (id) => view.data.tools.find((t) => t.id === id);
  const current = () => view.data.cases.find((c) => c.problemId === view.id);
  const number = (id) => view.data.cases.findIndex((c) => c.problemId === id) + 1;
  const isDone = (id) => !!record(id).reasonedAt;
  const isDue = (id) => isDone(id) && record(id).review?.due <= Date.now();
  const longEnough = (s) => String(s || '').trim().length >= MIN_CHARS;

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
    if (!view.active) return;
    if (!view.data) {
      root.innerHTML = `<div class="tm-page">${view.error
        ? `<p class="tm-notice tm-error">Couldn't load the cases: ${esc(view.error)}. Close this page and open it again to retry.</p>`
        : '<p class="tm-muted">Loading…</p>'}</div>`;
      return;
    }
    if (!view.id) renderHome();
    else if (view.rebuild) renderRebuild();
    else renderCase();
  }

  function open(id, rebuild = false) {
    view.id = id;
    view.rebuild = rebuild;
    view.nudged = false;
    render();
    placeView('reason-case');
  }

  function goHome() {
    view.id = null;
    render();
    placeView('reason', true);
  }

  const toolsHtml = () => `<details class="rs-tools"><summary>The facts worth memorising: what each tool answers</summary>
      <p class="tm-muted">Try a case before you read this. Match a tool to a question, never to a type of problem.</p>
      <dl>${view.data.tools.map((t) => `<div><dt>${esc(t.name)}</dt><dd>${esc(t.answers)}<span>${esc(t.cost)}</span></dd></div>`).join('')}</dl>
    </details>`;

  // How each move went the first time through, over all finished cases.
  function skillsHtml() {
    const done = view.data.cases.filter((c) => isDone(c.problemId)).map((c) => record(c.problemId).marks || {});
    if (!done.length) return '';
    const rows = SKILLS.map(([id, label]) => ({ label, n: done.filter((m) => m[id] === 'had').length }));
    const low = Math.min(...rows.map((r) => r.n));
    const weakest = rows.filter((r) => r.n === low);
    return `<section class="rs-skills"><h2>Where you get stuck</h2>
      <ul>${rows.map((r) => `<li><span>${r.label}</span><progress max="${done.length}" value="${r.n}" aria-label="${r.label}"></progress><span class="rs-count">${r.n}/${done.length}</span></li>`).join('')}</ul>
      <p class="tm-muted">Counts the cases where you had it on the first try.${done.length >= 3 && weakest.length === 1 && low < done.length ? ` Slow down most at: ${weakest[0].label.toLowerCase()}.` : ''}</p>
    </section>`;
  }

  function renderHome() {
    const cases = view.data.cases;
    const due = cases.filter((c) => isDue(c.problemId));
    const next = cases.find((c) => !isDone(c.problemId));
    root.innerHTML = `<div class="tm-page">
      <header class="tm-head">
        <p class="eyebrow">Reason it out</p>
        <h1>Work out which approach fits, and why</h1>
        <p class="tm-lede">You won't be told the topic. Write the slow way, find the question it keeps asking, and choose whatever answers that question cheaply. Then one fact changes, and you decide whether your approach survives. Your own attempt always comes before the answer. That is the part that teaches you.</p>
      </header>
      ${due.length ? `<div class="tm-panel tm-review-panel"><div><h2>${due.length} to rebuild</h2><p>Work the reasoning out again from a blank page.</p></div><button class="btn-small primary" id="rs-due">Rebuild one</button></div>` : ''}
      ${next ? `<div class="iv-actions rs-start"><button class="btn-small${due.length ? '' : ' primary'}" id="rs-next">${record(next.problemId).run ? 'Continue' : 'Start'} case ${number(next.problemId)}</button></div>` : ''}
      <ol class="rs-list">${cases.map((c) => {
        const r = record(c.problemId);
        const status = isDue(c.problemId) ? 'Rebuild now' : isDone(c.problemId) ? `Back on ${new Date(r.review.due).toLocaleDateString()}` : r.run ? 'In progress' : '';
        return `<li><button class="rs-case" data-id="${esc(c.problemId)}"><span class="rs-case-n">Case ${number(c.problemId)}</span><span class="rs-case-story">${esc(c.story)}</span><span class="rs-case-status">${esc(status)}</span></button></li>`;
      }).join('')}</ol>
      ${skillsHtml()}
      ${toolsHtml()}
    </div>`;
    root.querySelector('#rs-due')?.addEventListener('click', () => open(due[0].problemId, true));
    root.querySelector('#rs-next')?.addEventListener('click', () => open(next.problemId));
    root.querySelectorAll('.rs-case').forEach((b) => {
      b.onclick = () => open(b.dataset.id, isDue(b.dataset.id));
    });
  }

  const storyHtml = (c) => `<section class="rs-story">
      <p class="tm-prose">${esc(c.story)}</p>
      <p><strong>Example:</strong> ${esc(c.example)}</p>
      <ul>${c.limits.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    </section>`;

  const barHtml = () => '<div class="tm-bar"><button class="tm-link" id="rs-home">← All cases</button></div>';
  const mineHtml = (text) => `<p class="rs-mine"><span>You wrote</span>${text ? esc(text) : 'Nothing: you asked to see it.'}</p>`;
  const modelHtml = (label, text) => `<div class="tm-bigidea"><span>${label}</span><p>${esc(text)}</p></div>`;
  const boxHtml = (id, label, value, rows = 3) => `<label class="tm-label" for="${id}">${label}</label><textarea class="tm-input" id="${id}" rows="${rows}">${esc(value || '')}</textarea>`;

  // run is the attempt in progress: { step, text, shown, marks, tried, guess }.
  const newRun = () => ({ step: 'slow', text: {}, shown: {}, marks: {}, tried: [], guess: null });

  function renderCase() {
    const c = current();
    const done = isDone(view.id);
    const run = record(view.id).run || (done ? null : newRun());
    if (!run) { renderDone(c); return; }
    const at = STEPS.findIndex(([id]) => id === run.step);
    const save = (repaint = true) => { update(view.id, { run }); if (repaint) render(); };
    const go = (step) => {
      run.step = step;
      view.nudged = false;
      save();
      root.querySelector('.rs-step:last-of-type')?.scrollIntoView({ block: 'start' });
    };

    root.innerHTML = `<div class="tm-page">${barHtml()}
      <header class="tm-head"><p class="eyebrow">Case ${number(view.id)}</p>
        <ol class="rs-steps" aria-label="Steps">${STEPS.map(([, label], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"${i === at ? ' aria-current="step"' : ''}>${label}</li>`).join('')}</ol>
      </header>
      ${storyHtml(c)}
      ${STEPS.slice(0, at + 1).map(([id]) => `<section class="tm-stage rs-step">${stepHtml(c, run, id, id === run.step)}</section>`).join('')}
    </div>`;
    root.querySelector('#rs-home').onclick = goHome;

    // Keep unfinished writing, and open the button once there is an attempt.
    const boxes = [...root.querySelectorAll('.tm-input')];
    const main = root.querySelector('[data-needs-text]');
    const sync = () => { if (main) main.disabled = !ready(); };
    const ready = () => boxes.every((b) => longEnough(b.value)) && (run.step !== 'choose' || !!root.querySelector('input[name="rs-tool"]:checked'));
    boxes.forEach((b) => {
      b.oninput = () => { run.text[run.step] = b.value; sync(); };
      b.onchange = () => { if (view.active && view.id) save(false); };
    });
    root.querySelectorAll('input[name="rs-tool"]').forEach((r) => { r.onchange = sync; });
    sync();
    const on = (sel, fn) => root.querySelectorAll(sel).forEach((b) => { b.onclick = () => fn(b); });

    on('#rs-compare', () => { run.shown[run.step] = true; save(); });
    on('#rs-stuck', () => { view.nudged = true; render(); root.querySelector('.tm-input')?.focus(); });
    on('#rs-reveal', () => {
      if (!longEnough(run.text[run.step])) run.text[run.step] = '';
      run.shown[run.step] = true;
      run.marks[run.step] = 'missed';
      save();
    });
    on('[data-mark]', (b) => {
      run.marks[run.step] = b.dataset.mark;
      go(run.step === 'slow' ? 'question' : 'choose');
    });
    on('#rs-after-reveal', () => go(run.step === 'slow' ? 'question' : 'choose'));
    on('#rs-check', () => {
      const id = root.querySelector('input[name="rs-tool"]:checked').value;
      run.tried.push(id);
      if (c.options.find((o) => o.tool === id).verdict === 'best') {
        run.marks.choose = run.tried.length === 1 ? 'had' : 'missed';
        run.shown.choose = true;
      }
      save();
    });
    on('#rs-to-twist', () => go('twist'));
    on('[data-guess]', (b) => {
      run.guess = b.dataset.guess === 'survives';
      run.marks.twist = run.guess === c.twist.survives ? 'had' : 'missed';
      run.shown.twist = true;
      save();
    });
    on('#rs-to-clue', () => go('clue'));
    on('#rs-finish', () => {
      update(view.id, { reasonedAt: Date.now(), marks: run.marks, clue: run.text.clue.trim(), run: null });
      scheduleReview(key(view.id), Object.values(run.marks).every((m) => m === 'had') ? 'good' : 'again');
      render();
      placeView('reason-case');
    });
    // Two answer buttons share one rule: write a reason first.
    if (run.step === 'twist' && !run.shown.twist) {
      const guesses = [...root.querySelectorAll('[data-guess]')];
      const syncGuess = () => guesses.forEach((g) => { g.disabled = !boxes.every((b) => longEnough(b.value)); });
      boxes.forEach((b) => b.addEventListener('input', syncGuess));
      syncGuess();
    }
  }

  function stepHtml(c, run, id, active) {
    if (id === 'slow' || id === 'question') return writeHtml(c, run, id, active);
    if (id === 'choose') return chooseHtml(c, run, active);
    if (id === 'twist') return twistHtml(c, run, active);
    return `<h2>What gave it away?</h2>
      <p class="tm-prompt">Leave yourself one sentence: what in this problem told you which approach fits? Write it so that it would help on a different problem.</p>
      ${boxHtml('rs-text', 'The clue', run.text.clue, 2)}
      <div class="tm-actions"><button class="btn-small primary" id="rs-finish" data-needs-text>Finish</button></div>`;
  }

  function writeHtml(c, run, id, active) {
    const slow = id === 'slow';
    const head = slow
      ? '<h2>The slow way</h2><p class="tm-prompt">Describe the most obvious method that is certainly correct. Roughly how many steps does it take, and is that too many for these limits?</p>'
      : '<h2>The question it keeps asking</h2><p class="tm-prompt">What does the slow way have to find out over and over? Write it as a question.</p>';
    if (!run.shown[id]) {
      return `${head}${boxHtml('rs-text', slow ? 'Your slow way, and its cost' : 'The repeated question', run.text[id])}
        ${view.nudged ? `<p class="tm-notice" role="status">${esc(NUDGES[id])}</p>` : ''}
        <div class="tm-actions">
          ${view.nudged ? '<button class="btn-small ghost" id="rs-reveal">Show me the answer</button>' : '<button class="btn-small ghost" id="rs-stuck">I\'m stuck</button>'}
          <button class="btn-small primary" id="rs-compare" data-needs-text>Compare</button>
        </div>`;
    }
    const revealed = !run.text[id] || run.marks[id] === 'missed';
    return `${head}${mineHtml(run.text[id])}${modelHtml(slow ? 'One good answer' : 'The question', slow ? c.slowWay : c.question)}
      ${!active ? '' : revealed
        ? '<div class="tm-actions"><button class="btn-small primary" id="rs-after-reveal">Continue</button></div>'
        : `<div class="tm-actions"><span class="tm-muted">Same idea as yours? The wording doesn't matter.</span>
          <button class="btn-small" data-mark="missed">No</button><button class="btn-small" data-mark="partly">Partly</button><button class="btn-small" data-mark="had">Yes</button></div>`}`;
  }

  // By name, so the order is stable between redraws and says nothing about
  // which answer is best (the data lists the best one first).
  const ordered = (options) => options.slice().sort((a, b) => tool(a.tool).name.localeCompare(tool(b.tool).name));
  const VERDICTS = { best: 'Best fit', works: 'Works, with wasted effort', fails: "Doesn't fit" };

  function chooseHtml(c, run, active) {
    const head = '<h2>Choose, and defend it</h2><p class="tm-prompt">Which of these answers that question cheaply? Say why, and why the most tempting other one is worse.</p>';
    const reason = (o) => `<p class="rs-why"><strong>${VERDICTS[o.verdict]}.</strong> ${esc(o.why)}</p>`;
    if (run.shown.choose) {
      return `${head}${mineHtml(run.text.choose)}
        <div class="rs-options">${ordered(c.options).map((o) => `<div class="rs-option is-${o.verdict}"><div><strong>${esc(tool(o.tool).name)}</strong>${reason(o)}</div></div>`).join('')}</div>
        ${active ? '<div class="tm-actions"><button class="btn-small primary" id="rs-to-twist">Now change one fact</button></div>' : ''}`;
    }
    return `${head}
      <fieldset class="rs-options"><legend class="tm-label">Tools</legend>${ordered(c.options).map((o) => {
        const tried = run.tried.includes(o.tool);
        const t = tool(o.tool);
        return `<label class="rs-option${tried ? ` is-${o.verdict}` : ''}"><input type="radio" name="rs-tool" value="${esc(o.tool)}"${tried ? ' disabled' : ''}>
          <div><strong>${esc(t.name)}</strong><span class="tm-muted">${esc(t.answers)}</span>${tried ? reason(o) : ''}</div></label>`;
      }).join('')}</fieldset>
      ${run.tried.length ? '<p class="tm-muted" role="status">Read why that one is not the best fit, then rethink your reason and choose again.</p>' : ''}
      ${boxHtml('rs-text', 'Your reason', run.text.choose)}
      <div class="tm-actions"><button class="btn-small primary" id="rs-check" data-needs-text>Check</button></div>`;
  }

  function twistHtml(c, run, active) {
    const head = `<h2>Change one fact</h2>${modelHtml('What changed', c.twist.change)}
      <p class="tm-prompt rs-ask">Does the same idea still work, with at most a small edit? Find the fact your approach relied on, and check whether it's still true.</p>`;
    if (!run.shown.twist) {
      return `${head}${boxHtml('rs-text', 'What it relied on, and whether that still holds', run.text.twist)}
        <div class="tm-actions"><button class="btn-small" data-guess="survives">It still works</button><button class="btn-small" data-guess="breaks">It breaks</button></div>`;
    }
    const right = run.guess === c.twist.survives;
    return `${head}${mineHtml(run.text.twist)}
      <div class="tm-grade ${right ? 'tm-solid' : 'tm-missing'}" role="status"><p><strong>${right ? 'Right' : 'Not this time'}: it ${c.twist.survives ? 'still works' : 'breaks'}.</strong> ${esc(c.twist.why)}</p></div>
      ${modelHtml(c.twist.survives ? 'What would break it' : 'What to do instead', c.twist.instead)}
      ${active ? '<div class="tm-actions"><button class="btn-small primary" id="rs-to-clue">Continue</button></div>' : ''}`;
  }

  // The full chain, shown after finishing or rebuilding a case.
  function chainHtml(c) {
    const best = c.options.find((o) => o.verdict === 'best');
    return `<ol class="rs-chain">
      <li><strong>Slow way.</strong> ${esc(c.slowWay)}</li>
      <li><strong>It keeps asking.</strong> ${esc(c.question)}</li>
      <li><strong>${esc(tool(best.tool).name)}.</strong> ${esc(best.why)}</li>
      <li><strong>If the fact changes:</strong> ${esc(c.twist.change)} <strong>It ${c.twist.survives ? 'still works' : 'breaks'}.</strong> ${esc(c.twist.why)}</li>
    </ol>`;
  }

  const clueHtml = (c, r) => `${r.clue ? `<p class="rs-mine"><span>Your clue</span>${esc(r.clue)}</p>` : ''}${modelHtml('The clue', c.clue)}`;

  function renderDone(c) {
    const r = record(view.id);
    const p = practiceState.problems.find((x) => x.id === view.id);
    const next = view.data.cases.find((x) => !isDone(x.problemId));
    root.innerHTML = `<div class="tm-page">${barHtml()}
      <header class="tm-head"><p class="eyebrow">Case ${number(view.id)}: finished</p><h1>The whole chain</h1>
        <p class="tm-lede">It comes back on ${esc(new Date(r.review.due).toLocaleDateString())}, for you to rebuild from a blank page.</p></header>
      ${storyHtml(c)}${chainHtml(c)}${clueHtml(c, r)}
      <p class="rs-real">In disguise, this was <strong>${esc(p ? p.title : 'a practice problem')}</strong>. The practice version may have slightly different limits.</p>
      <div class="tm-actions">
        <button class="btn-small ghost" id="rs-again">Start this case over</button>
        <button class="btn-small" id="rs-code">Code it</button>
        ${next ? `<button class="btn-small primary" id="rs-next">Next case</button>` : ''}
      </div></div>`;
    root.querySelector('#rs-home').onclick = goHome;
    root.querySelector('#rs-again').onclick = () => { update(view.id, { run: newRun() }); open(view.id); };
    root.querySelector('#rs-code').onclick = () => { const id = view.id; hide(false); goToProblem(id); };
    root.querySelector('#rs-next')?.addEventListener('click', () => open(next.problemId));
    // The title needs the problem list, which loads on first use.
    if (!practiceState.problems.length && !view.triedProblems) {
      view.triedProblems = true;
      const id = view.id;
      ensureProblemsLoaded().then(() => { if (view.active && view.id === id && !view.rebuild) render(); });
    }
  }

  function renderRebuild() {
    const c = current();
    const r = record(view.id);
    const text = r.rebuild?.text || '';
    const shown = !!r.rebuild?.shown;
    root.innerHTML = `<div class="tm-page">${barHtml()}
      <header class="tm-head"><p class="eyebrow">Case ${number(view.id)}: rebuild</p><h1>From a blank page</h1>
        <p class="tm-lede">Don't try to remember the answer. Work it out: the slow way, the question it keeps asking, what answers that cheaply, and one change that would break it.</p></header>
      ${storyHtml(c)}
      ${shown
        ? `${mineHtml(text)}${chainHtml(c)}${clueHtml(c, r)}
          <div class="tm-actions"><span class="tm-muted">How much could you work out yourself?</span>
            <button class="btn-small" data-rate="again">Not much</button><button class="btn-small" data-rate="hard">Most of it</button><button class="btn-small" data-rate="good">All of it</button></div>`
        : `${boxHtml('rs-text', 'Your reasoning', text, 8)}
          <div class="tm-actions"><button class="btn-small ghost" id="rs-reveal">I can't get further</button><button class="btn-small primary" id="rs-compare" data-needs-text>Compare</button></div>`}
    </div>`;
    root.querySelector('#rs-home').onclick = goHome;
    const box = root.querySelector('#rs-text');
    const compare = root.querySelector('#rs-compare');
    const save = (isShown) => update(view.id, { rebuild: { text: box.value.trim(), shown: isShown } });
    if (box) {
      const sync = () => { compare.disabled = !longEnough(box.value); };
      box.oninput = sync;
      box.onchange = () => { if (view.active && view.id) save(false); };
      sync();
      const reveal = () => { save(true); render(); placeView('reason-case'); };
      compare.onclick = reveal;
      root.querySelector('#rs-reveal').onclick = reveal;
    }
    root.querySelectorAll('[data-rate]').forEach((b) => {
      b.onclick = () => {
        update(view.id, { rebuild: null });
        scheduleReview(key(view.id), b.dataset.rate);
        goHome();
      };
    });
  }
})();
