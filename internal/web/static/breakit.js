// "Break it": the learner writes test cases, and each one is judged by how
// many buggy copies of the solution it catches. Its second mode, "Review
// code", shows one buggy copy as a teammate's solution: find an input it
// gets wrong, then fix it, as in a code-review interview question. Adds its own tab to the
// problem page (only for problems with mutants) so app.js needs no edits;
// it relies on practiceState.currentProblem and wraps openProblem to refresh.
(function () {
  const MAX_CASES = 15;
  const drafts = {}; // problemId -> [{ args: {param: text}, expected: text }]
  let result = null; // last answer for the open problem
  let busy = false;
  let mode = 'hunt'; // or 'review'
  // Review state for the open problem: the buggy solutions (by position),
  // which one is on screen, the learner's case and fix, and the answers.
  let review = null;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const current = () => (typeof practiceState !== 'undefined' ? practiceState.currentProblem : null);
  const hasBreakIt = p => p && p.mutantCount > 0;

  // Parameter names come from the starter code's signature; the first visible
  // test case supplies examples and tells us which values are plain strings.
  function paramNames(p) {
    const m = /def\s+\w+\s*\(([^)]*)\)/.exec(p.starterCode || '');
    const fromCode = m ? m[1].split(',').map(s => s.split(/[:=]/)[0].trim().replace(/^\*+/, '')).filter(s => s && s !== 'self') : [];
    if (fromCode.length) return fromCode;
    const sample = (p.testCases || []).find(tc => !tc.hidden && tc.input && typeof tc.input === 'object');
    return sample ? Object.keys(sample.input) : [];
  }
  function sampleCase(p) {
    return (p.testCases || []).find(tc => !tc.hidden && tc.input && typeof tc.input === 'object') || null;
  }

  // Text -> JSON value. Plain text is accepted for string parameters so the
  // learner need not type quotes.
  function parseValue(text, example) {
    const t = text.trim();
    if (t === '') throw new Error('empty');
    if (typeof example === 'string' && !t.startsWith('"')) return text;
    try {
      return JSON.parse(t);
    } catch (e) {
      throw new Error('not valid JSON');
    }
  }

  function draft(p) {
    if (!drafts[p.id]) drafts[p.id] = [blankCase(p)];
    return drafts[p.id];
  }
  function blankCase(p) {
    const args = {};
    paramNames(p).forEach(n => { args[n] = ''; });
    return { args, expected: '' };
  }

  function placeholder(v) {
    return v === undefined ? '' : (typeof v === 'string' ? v : JSON.stringify(v));
  }

  function modeSwitch() {
    return `<div class="breakit-modes" role="tablist">
      <button type="button" class="breakit-mode${mode === 'hunt' ? ' active' : ''}" data-mode="hunt" title="Write tests that catch hidden buggy versions">Hunt bugs</button>
      <button type="button" class="breakit-mode${mode === 'review' ? ' active' : ''}" data-mode="review" title="Find the bug in a teammate's solution and fix it">Review code</button>
    </div>`;
  }

  function wireModes(panel) {
    panel.querySelectorAll('.breakit-mode').forEach(b => {
      b.onclick = () => { mode = b.dataset.mode; render(); };
    });
  }

  function render() {
    const p = current();
    const panel = document.getElementById('problem-breakit');
    if (!panel || !hasBreakIt(p)) return;
    if (mode === 'review') { renderReview(panel, p); return; }
    const names = paramNames(p);
    const sample = sampleCase(p);
    const cases = draft(p);
    const caseHtml = cases.map((c, i) => {
      const verdict = result && result.cases && result.cases[i];
      const state = !verdict ? '' : verdict.valid ? ' breakit-case-ok' : ' breakit-case-bad';
      return `<div class="breakit-case${state}" data-i="${i}">
        <div class="breakit-case-head"><span>Case ${i + 1}</span>
          <button class="btn-small ghost breakit-remove" data-i="${i}" ${cases.length === 1 ? 'disabled' : ''} title="Remove this case">Remove</button></div>
        ${names.map(n => `<label class="breakit-field"><span>${esc(n)}</span>
          <input type="text" spellcheck="false" data-i="${i}" data-arg="${esc(n)}" value="${esc(c.args[n] || '')}"
            placeholder="${esc(placeholder(sample && sample.input[n]))}"></label>`).join('')}
        <label class="breakit-field"><span>expected</span>
          <input type="text" spellcheck="false" data-i="${i}" data-expected="1" value="${esc(c.expected)}"
            placeholder="${esc(placeholder(sample && sample.expected))}"></label>
        ${verdict && !verdict.valid ? `<div class="breakit-msg">${esc(verdict.message)}</div>` : ''}
        ${verdict && verdict.valid ? '<div class="breakit-msg breakit-msg-ok">Agrees with the reference solution.</div>' : ''}
      </div>`;
    }).join('');

    panel.innerHTML = `
      <div class="breakit">
        ${modeSwitch()}
        <p class="breakit-intro">Some buggy versions of this solution are hiding below. Write test cases that make them fail.
        Type each value as JSON (for example <code>[3, 2, 4]</code>), plus the output a correct solution returns.
        A case only counts if the reference solution agrees with your expected output.</p>
        <div class="breakit-cases">${caseHtml}</div>
        <div class="breakit-actions">
          <button class="btn-small" id="breakit-add" ${cases.length >= MAX_CASES ? 'disabled' : ''}>Add case</button>
          <button class="btn-small primary" id="breakit-hunt" ${busy ? 'disabled' : ''}>${busy ? 'Hunting...' : 'Hunt bugs'}</button>
          <button class="btn-small ghost" id="breakit-giveup" ${busy ? 'disabled' : ''} title="Show every bug, including the ones your cases missed">Give up and show survivors</button>
        </div>
        <div class="breakit-error hidden" id="breakit-error"></div>
        ${resultHtml()}
      </div>`;
    wire(panel, p, names, sample);
    wireModes(panel);
  }

  function resultHtml() {
    if (!result) return '';
    const alive = result.total - result.caught;
    const all = result.caught === result.total;
    const rows = result.mutants.map((m, i) => {
      if (m.killed) {
        return `<li class="breakit-mutant breakit-caught"><strong>Bug ${i + 1} caught</strong> by case ${m.killedBy + 1}.
          <span class="breakit-bug">${esc(m.bug)}</span></li>`;
      }
      return `<li class="breakit-mutant breakit-alive"><strong>Bug ${i + 1} still alive.</strong>
        ${m.bug ? `<span class="breakit-bug">${esc(m.bug)}</span>` : 'No case you wrote makes it fail. Think about what input it would get wrong.'}</li>`;
    }).join('');
    return `<div class="breakit-result">
      <h4 class="${all ? 'breakit-win' : ''}">${result.caught} of ${result.total} bugs caught${all ? '. Nothing survived.' : `: still alive: ${alive}`}</h4>
      <ul class="breakit-mutants">${rows}</ul></div>`;
  }

  function wire(panel, p, names, sample) {
    const cases = draft(p);
    panel.querySelectorAll('input[data-i]').forEach(inp => {
      inp.oninput = () => {
        const c = cases[+inp.dataset.i];
        if (inp.dataset.expected) c.expected = inp.value; else c.args[inp.dataset.arg] = inp.value;
      };
    });
    panel.querySelectorAll('.breakit-remove').forEach(b => {
      b.onclick = () => { cases.splice(+b.dataset.i, 1); result = null; render(); };
    });
    panel.querySelector('#breakit-add').onclick = () => { cases.push(blankCase(p)); render(); };
    panel.querySelector('#breakit-hunt').onclick = () => hunt(p, sample, false);
    panel.querySelector('#breakit-giveup').onclick = () => hunt(p, sample, true);
  }

  async function hunt(p, sample, giveUp) {
    const err = document.getElementById('breakit-error');
    const names = paramNames(p);
    const cases = draft(p);
    const payload = [];
    const problems = [];
    // Skip rows that are completely empty; flag half-filled or malformed ones.
    cases.forEach((c, i) => {
      const empty = !c.expected.trim() && names.every(n => !(c.args[n] || '').trim());
      if (empty) return;
      try {
        const input = {};
        names.forEach(n => { input[n] = parseValue(c.args[n] || '', sample && sample.input[n]); });
        payload.push({ input, expected: parseValue(c.expected, sample && sample.expected), index: i });
      } catch (e) {
        problems.push(`Case ${i + 1}: every field needs a value written as JSON (${e.message}). Strings need quotes unless the problem takes plain text.`);
      }
    });
    if (problems.length || (!payload.length && !giveUp)) {
      err.textContent = problems.length ? problems.join(' ') : 'Fill in at least one case first.';
      err.classList.remove('hidden');
      return;
    }
    busy = true; render();
    try {
      const resp = await fetch('/api/practice/breakit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problemId: p.id, giveUp, cases: payload.map(c => ({ input: c.input, expected: c.expected })) }),
      });
      if (!resp.ok) throw new Error((await resp.text()).trim() || resp.statusText);
      const data = await resp.json();
      // Map the answer back to the rows the learner sees (empty rows were skipped).
      const rowCases = cases.map(() => null);
      payload.forEach((c, k) => { rowCases[c.index] = data.cases[k]; });
      data.cases = rowCases;
      data.mutants.forEach(m => { if (m.killed) m.killedBy = payload[m.killedBy].index; });
      result = data;
    } catch (e) {
      result = null;
      busy = false; render();
      const box = document.getElementById('breakit-error');
      box.textContent = 'Could not run the hunt: ' + e.message;
      box.classList.remove('hidden');
      return;
    }
    busy = false; render();
  }

  // ---- Review code ---------------------------------------------------------

  function newReview(p, index = 0) {
    return { problemId: p.id, solutions: review?.problemId === p.id ? review.solutions : null, index,
      case: blankCase(p), caseResult: null, fix: null, fixResult: null, bug: '', bugShown: false, busy: '', error: '' };
  }

  async function loadSolutions(p) {
    review = newReview(p);
    try {
      const resp = await fetch(`/api/practice/review?problemId=${encodeURIComponent(p.id)}`);
      if (!resp.ok) throw new Error((await resp.text()).trim() || resp.statusText);
      review.solutions = (await resp.json()).solutions || [];
      review.fix = review.solutions[0] || '';
    } catch (e) {
      review.solutions = [];
      review.error = 'Could not load the code to review: ' + e.message;
    }
    render();
  }

  function numbered(code) {
    return code.replace(/\n+$/, '').split('\n').map((line, i) =>
      `<span class="breakit-ln">${String(i + 1).padStart(2, ' ')}</span>${esc(line)}`).join('\n');
  }

  function renderReview(panel, p) {
    if (!review || review.problemId !== p.id) { review = newReview(p); loadSolutions(p); }
    if (!review.solutions) {
      panel.innerHTML = `<div class="breakit">${modeSwitch()}<p class="breakit-intro">Loading…</p></div>`;
      wireModes(panel);
      return;
    }
    const names = paramNames(p);
    const sample = sampleCase(p);
    const n = review.solutions.length;
    const code = review.solutions[review.index] || '';
    const cr = review.caseResult;
    let verdict = '';
    if (cr && !cr.case.valid) verdict = `<div class="breakit-msg">${esc(cr.case.message)}</div>`;
    else if (cr && cr.breaks) verdict = `<div class="breakit-msg breakit-msg-ok">Found it: the code ${cr.error ? `fails with ${esc(cr.error)}` : `returns ${esc(JSON.stringify(cr.actual))}`} instead of the right answer. Now say out loud what the bug is, then fix it below.</div>`;
    else if (cr) verdict = '<div class="breakit-msg">The code gets this input right. Look for a case the code handles differently from what the problem asks: empty, one element, duplicates, the ends of the range.</div>';
    const fr = review.fixResult;
    const fixVerdict = !fr ? '' : fr.status === 'Accepted'
      ? `<div class="breakit-msg breakit-msg-ok">Fixed: all ${fr.total} tests pass.</div>`
      : `<div class="breakit-msg">${esc(fr.status)}: ${fr.passed} of ${fr.total} tests pass.${(fr.failures || []).length ? `<ul>${fr.failures.slice(0, 4).map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}</div>`;

    panel.innerHTML = `
      <div class="breakit">
        ${modeSwitch()}
        <p class="breakit-intro">A teammate wrote this solution. It looks reasonable and may pass the examples, but it has one bug.
        Review it like an interviewer would ask you to: find an input it gets wrong, explain the bug, then fix it.</p>
        <div class="breakit-review-nav">
          <button class="btn-small ghost" id="review-prev" ${review.index === 0 ? 'disabled' : ''}>Previous</button>
          <span>Solution ${review.index + 1} of ${n}</span>
          <button class="btn-small ghost" id="review-next" ${review.index >= n - 1 ? 'disabled' : ''}>Next</button>
        </div>
        <pre class="breakit-code"><code>${numbered(code)}</code></pre>
        <h4 class="breakit-step">1. An input it gets wrong</h4>
        <div class="breakit-case">
          ${names.map(nm => `<label class="breakit-field"><span>${esc(nm)}</span>
            <input type="text" spellcheck="false" data-review-arg="${esc(nm)}" value="${esc(review.case.args[nm] || '')}"
              placeholder="${esc(placeholder(sample && sample.input[nm]))}"></label>`).join('')}
          <label class="breakit-field"><span>correct output</span>
            <input type="text" spellcheck="false" data-review-expected="1" value="${esc(review.case.expected)}"
              placeholder="${esc(placeholder(sample && sample.expected))}"></label>
          ${verdict}
        </div>
        <div class="breakit-actions">
          <button class="btn-small primary" id="review-check" ${review.busy ? 'disabled' : ''}>${review.busy === 'case' ? 'Checking...' : 'Does this break it?'}</button>
        </div>
        <h4 class="breakit-step">2. Fix it</h4>
        <textarea class="breakit-fix" id="review-fix" spellcheck="false" rows="${Math.min(24, code.split('\n').length + 2)}">${esc(review.fix ?? code)}</textarea>
        ${fixVerdict}
        <div class="breakit-actions">
          <button class="btn-small primary" id="review-fix-run" ${review.busy ? 'disabled' : ''}>${review.busy === 'fix' ? 'Running tests...' : 'Run every test on my fix'}</button>
          <button class="btn-small ghost" id="review-reset">Reset the code</button>
          ${review.bugShown ? '' : review.bug
            ? '<button class="btn-small" id="review-show-bug">I\'ve explained it: show the bug</button>'
            : '<button class="btn-small ghost" id="review-giveup">Give up and show the bug</button>'}
        </div>
        ${review.bugShown ? `<div class="breakit-result"><h4>The bug</h4><p class="breakit-bug">${esc(review.bug)}</p></div>` : ''}
        <div class="breakit-error${review.error ? '' : ' hidden'}" id="breakit-error">${esc(review.error)}</div>
      </div>`;
    wireModes(panel);
    wireReview(panel, p, names, sample);
  }

  function wireReview(panel, p, names, sample) {
    panel.querySelectorAll('[data-review-arg]').forEach(inp => {
      inp.oninput = () => { review.case.args[inp.dataset.reviewArg] = inp.value; };
    });
    panel.querySelector('[data-review-expected]').oninput = (e) => { review.case.expected = e.target.value; };
    const fixBox = panel.querySelector('#review-fix');
    fixBox.oninput = () => { review.fix = fixBox.value; };
    fixBox.onkeydown = (e) => {
      // Tab indents instead of leaving the box: this is Python.
      if (e.key !== 'Tab') return;
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b, value } = fixBox;
      fixBox.value = value.slice(0, a) + '    ' + value.slice(b);
      fixBox.selectionStart = fixBox.selectionEnd = a + 4;
      review.fix = fixBox.value;
    };
    const go = (i) => { review = { ...newReview(p, i), fix: review.solutions[i] }; render(); };
    panel.querySelector('#review-prev').onclick = () => go(review.index - 1);
    panel.querySelector('#review-next').onclick = () => go(review.index + 1);
    panel.querySelector('#review-reset').onclick = () => { review.fix = review.solutions[review.index]; review.fixResult = null; render(); };
    panel.querySelector('#review-giveup')?.addEventListener('click', () => send(p, { reveal: true }));
    panel.querySelector('#review-show-bug')?.addEventListener('click', () => { review.bugShown = true; render(); });
    panel.querySelector('#review-check').onclick = () => {
      let c;
      try {
        const input = {};
        names.forEach(nm => { input[nm] = parseValue(review.case.args[nm] || '', sample && sample.input[nm]); });
        c = { input, expected: parseValue(review.case.expected, sample && sample.expected) };
      } catch (e) {
        review.error = `Every field needs a value written as JSON (${e.message}). Strings need quotes unless the problem takes plain text.`;
        render();
        return;
      }
      send(p, { case: c }, 'case');
    };
    panel.querySelector('#review-fix-run').onclick = () => {
      if (!(review.fix || '').trim()) return;
      send(p, { fix: review.fix }, 'fix');
    };
  }

  async function send(p, body, what = '') {
    review.busy = what;
    review.error = '';
    render();
    try {
      const resp = await fetch('/api/practice/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problemId: p.id, index: review.index, ...body }),
      });
      if (!resp.ok) throw new Error((await resp.text()).trim() || resp.statusText);
      const data = await resp.json();
      if (data.case) review.caseResult = data.case;
      if (data.fix) review.fixResult = data.fix;
      if (data.fix?.status === 'Accepted' && review.bug) review.bugShown = true;
      if (data.bug) review.bug = data.bug;
      // Breaking the code earns the bug's description, but it stays hidden
      // until the learner has explained it themselves; a passing fix or
      // giving up shows it straight away.
      if (data.bug && (body.reveal || data.fix?.status === 'Accepted')) review.bugShown = true;
    } catch (e) {
      review.error = 'Could not check that: ' + e.message;
    }
    review.busy = '';
    render();
  }

  // The tab sits after Visualize and is shown only when the problem has mutants.
  function ensureTab() {
    if (document.querySelector('#practice-mode .tab-btn[data-tab="breakit"]')) return;
    const tabs = document.querySelector('#practice-mode .panel-tabs');
    const body = document.querySelector('#practice-mode .problem-panel .panel-body');
    if (!tabs || !body) return;
    const btn = document.createElement('button');
    btn.className = 'tab-btn hidden';
    btn.dataset.tab = 'breakit';
    btn.title = 'Write test cases that catch buggy versions of the solution, or review and fix a buggy one';
    btn.textContent = 'Break it';
    tabs.appendChild(btn);
    const panel = document.createElement('div');
    panel.id = 'problem-breakit';
    panel.className = 'tab-content hidden';
    body.appendChild(panel);
    // app.js binds its own handlers to the tabs that exist at startup; ours
    // does the same job for this tab.
    btn.onclick = () => {
      tabs.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      body.querySelectorAll('.tab-content').forEach(c => {
        const on = c === panel;
        c.classList.toggle('hidden', !on);
        c.classList.toggle('active', on);
      });
      render();
    };
  }

  function refresh() {
    ensureTab();
    const btn = document.querySelector('#practice-mode .tab-btn[data-tab="breakit"]');
    if (!btn) return;
    result = null;
    busy = false;
    review = null;
    btn.classList.toggle('hidden', !hasBreakIt(current()));
    const panel = document.getElementById('problem-breakit');
    if (panel) panel.innerHTML = '';
  }

  ensureTab();
  if (typeof openProblem === 'function') {
    const original = openProblem;
    window.openProblem = async function (...args) {
      const out = await original.apply(this, args);
      refresh();
      return out;
    };
  }
  window.BreakIt = { refresh, render };
})();
// "Break it": the learner writes test cases, and each one is judged by how
// many buggy copies of the solution it catches. Adds its own tab to the
// problem page (only for problems with mutants) so app.js needs no edits;
// it relies on practiceState.currentProblem and wraps openProblem to refresh.
(function () {
  const MAX_CASES = 15;
  const drafts = {}; // problemId -> [{ args: {param: text}, expected: text }]
  let result = null; // last answer for the open problem
  let busy = false;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const current = () => (typeof practiceState !== 'undefined' ? practiceState.currentProblem : null);
  const hasBreakIt = p => p && p.mutantCount > 0;

  // Parameter names come from the starter code's signature; the first visible
  // test case supplies examples and tells us which values are plain strings.
  function paramNames(p) {
    const m = /def\s+\w+\s*\(([^)]*)\)/.exec(p.starterCode || '');
    const fromCode = m ? m[1].split(',').map(s => s.split(/[:=]/)[0].trim().replace(/^\*+/, '')).filter(s => s && s !== 'self') : [];
    if (fromCode.length) return fromCode;
    const sample = (p.testCases || []).find(tc => !tc.hidden && tc.input && typeof tc.input === 'object');
    return sample ? Object.keys(sample.input) : [];
  }
  function sampleCase(p) {
    return (p.testCases || []).find(tc => !tc.hidden && tc.input && typeof tc.input === 'object') || null;
  }

  // Text -> JSON value. Plain text is accepted for string parameters so the
  // learner need not type quotes.
  function parseValue(text, example) {
    const t = text.trim();
    if (t === '') throw new Error('empty');
    if (typeof example === 'string' && !t.startsWith('"')) return text;
    try {
      return JSON.parse(t);
    } catch (e) {
      throw new Error('not valid JSON');
    }
  }

  function draft(p) {
    if (!drafts[p.id]) drafts[p.id] = [blankCase(p)];
    return drafts[p.id];
  }
  function blankCase(p) {
    const args = {};
    paramNames(p).forEach(n => { args[n] = ''; });
    return { args, expected: '' };
  }

  function placeholder(v) {
    return v === undefined ? '' : (typeof v === 'string' ? v : JSON.stringify(v));
  }

  function render() {
    const p = current();
    const panel = document.getElementById('problem-breakit');
    if (!panel || !hasBreakIt(p)) return;
    const names = paramNames(p);
    const sample = sampleCase(p);
    const cases = draft(p);
    const caseHtml = cases.map((c, i) => {
      const verdict = result && result.cases && result.cases[i];
      const state = !verdict ? '' : verdict.valid ? ' breakit-case-ok' : ' breakit-case-bad';
      return `<div class="breakit-case${state}" data-i="${i}">
        <div class="breakit-case-head"><span>Case ${i + 1}</span>
          <button class="btn-small ghost breakit-remove" data-i="${i}" ${cases.length === 1 ? 'disabled' : ''} title="Remove this case">Remove</button></div>
        ${names.map(n => `<label class="breakit-field"><span>${esc(n)}</span>
          <input type="text" spellcheck="false" data-i="${i}" data-arg="${esc(n)}" value="${esc(c.args[n] || '')}"
            placeholder="${esc(placeholder(sample && sample.input[n]))}"></label>`).join('')}
        <label class="breakit-field"><span>expected</span>
          <input type="text" spellcheck="false" data-i="${i}" data-expected="1" value="${esc(c.expected)}"
            placeholder="${esc(placeholder(sample && sample.expected))}"></label>
        ${verdict && !verdict.valid ? `<div class="breakit-msg">${esc(verdict.message)}</div>` : ''}
        ${verdict && verdict.valid ? '<div class="breakit-msg breakit-msg-ok">Agrees with the reference solution.</div>' : ''}
      </div>`;
    }).join('');

    panel.innerHTML = `
      <div class="breakit">
        <p class="breakit-intro">Some buggy versions of this solution are hiding below. Write test cases that make them fail.
        Type each value as JSON (for example <code>[3, 2, 4]</code>), plus the output a correct solution returns.
        A case only counts if the reference solution agrees with your expected output.</p>
        <div class="breakit-cases">${caseHtml}</div>
        <div class="breakit-actions">
          <button class="btn-small" id="breakit-add" ${cases.length >= MAX_CASES ? 'disabled' : ''}>Add case</button>
          <button class="btn-small primary" id="breakit-hunt" ${busy ? 'disabled' : ''}>${busy ? 'Hunting...' : 'Hunt bugs'}</button>
          <button class="btn-small ghost" id="breakit-giveup" ${busy ? 'disabled' : ''} title="Show every bug, including the ones your cases missed">Give up and show survivors</button>
        </div>
        <div class="breakit-error hidden" id="breakit-error"></div>
        ${resultHtml()}
      </div>`;
    wire(panel, p, names, sample);
  }

  function resultHtml() {
    if (!result) return '';
    const alive = result.total - result.caught;
    const all = result.caught === result.total;
    const rows = result.mutants.map((m, i) => {
      if (m.killed) {
        return `<li class="breakit-mutant breakit-caught"><strong>Bug ${i + 1} caught</strong> by case ${m.killedBy + 1}.
          <span class="breakit-bug">${esc(m.bug)}</span></li>`;
      }
      return `<li class="breakit-mutant breakit-alive"><strong>Bug ${i + 1} still alive.</strong>
        ${m.bug ? `<span class="breakit-bug">${esc(m.bug)}</span>` : 'No case you wrote makes it fail. Think about what input it would get wrong.'}</li>`;
    }).join('');
    return `<div class="breakit-result">
      <h4 class="${all ? 'breakit-win' : ''}">${result.caught} of ${result.total} bugs caught${all ? '. Nothing survived.' : `: still alive: ${alive}`}</h4>
      <ul class="breakit-mutants">${rows}</ul></div>`;
  }

  function wire(panel, p, names, sample) {
    const cases = draft(p);
    panel.querySelectorAll('input[data-i]').forEach(inp => {
      inp.oninput = () => {
        const c = cases[+inp.dataset.i];
        if (inp.dataset.expected) c.expected = inp.value; else c.args[inp.dataset.arg] = inp.value;
      };
    });
    panel.querySelectorAll('.breakit-remove').forEach(b => {
      b.onclick = () => { cases.splice(+b.dataset.i, 1); result = null; render(); };
    });
    panel.querySelector('#breakit-add').onclick = () => { cases.push(blankCase(p)); render(); };
    panel.querySelector('#breakit-hunt').onclick = () => hunt(p, sample, false);
    panel.querySelector('#breakit-giveup').onclick = () => hunt(p, sample, true);
  }

  async function hunt(p, sample, giveUp) {
    const err = document.getElementById('breakit-error');
    const names = paramNames(p);
    const cases = draft(p);
    const payload = [];
    const problems = [];
    // Skip rows that are completely empty; flag half-filled or malformed ones.
    cases.forEach((c, i) => {
      const empty = !c.expected.trim() && names.every(n => !(c.args[n] || '').trim());
      if (empty) return;
      try {
        const input = {};
        names.forEach(n => { input[n] = parseValue(c.args[n] || '', sample && sample.input[n]); });
        payload.push({ input, expected: parseValue(c.expected, sample && sample.expected), index: i });
      } catch (e) {
        problems.push(`Case ${i + 1}: every field needs a value written as JSON (${e.message}). Strings need quotes unless the problem takes plain text.`);
      }
    });
    if (problems.length || (!payload.length && !giveUp)) {
      err.textContent = problems.length ? problems.join(' ') : 'Fill in at least one case first.';
      err.classList.remove('hidden');
      return;
    }
    busy = true; render();
    try {
      const resp = await fetch('/api/practice/breakit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problemId: p.id, giveUp, cases: payload.map(c => ({ input: c.input, expected: c.expected })) }),
      });
      if (!resp.ok) throw new Error((await resp.text()).trim() || resp.statusText);
      const data = await resp.json();
      // Map the answer back to the rows the learner sees (empty rows were skipped).
      const rowCases = cases.map(() => null);
      payload.forEach((c, k) => { rowCases[c.index] = data.cases[k]; });
      data.cases = rowCases;
      data.mutants.forEach(m => { if (m.killed) m.killedBy = payload[m.killedBy].index; });
      result = data;
    } catch (e) {
      result = null;
      busy = false; render();
      const box = document.getElementById('breakit-error');
      box.textContent = 'Could not run the hunt: ' + e.message;
      box.classList.remove('hidden');
      return;
    }
    busy = false; render();
  }

  // The tab sits after Visualize and is shown only when the problem has mutants.
  function ensureTab() {
    if (document.querySelector('#practice-mode .tab-btn[data-tab="breakit"]')) return;
    const tabs = document.querySelector('#practice-mode .panel-tabs');
    const body = document.querySelector('#practice-mode .problem-panel .panel-body');
    if (!tabs || !body) return;
    const btn = document.createElement('button');
    btn.className = 'tab-btn hidden';
    btn.dataset.tab = 'breakit';
    btn.title = 'Write test cases that catch buggy versions of the solution';
    btn.textContent = 'Break it';
    tabs.appendChild(btn);
    const panel = document.createElement('div');
    panel.id = 'problem-breakit';
    panel.className = 'tab-content hidden';
    body.appendChild(panel);
    // app.js binds its own handlers to the tabs that exist at startup; ours
    // does the same job for this tab.
    btn.onclick = () => {
      tabs.querySelectorAll('.tab-btn').forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      body.querySelectorAll('.tab-content').forEach(c => {
        const on = c === panel;
        c.classList.toggle('hidden', !on);
        c.classList.toggle('active', on);
      });
      render();
    };
  }

  function refresh() {
    ensureTab();
    const btn = document.querySelector('#practice-mode .tab-btn[data-tab="breakit"]');
    if (!btn) return;
    result = null;
    busy = false;
    btn.classList.toggle('hidden', !hasBreakIt(current()));
    const panel = document.getElementById('problem-breakit');
    if (panel) panel.innerHTML = '';
  }

  ensureTab();
  if (typeof openProblem === 'function') {
    const original = openProblem;
    window.openProblem = async function (...args) {
      const out = await original.apply(this, args);
      refresh();
      return out;
    };
  }
  window.BreakIt = { refresh, render };
})();
