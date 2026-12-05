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
