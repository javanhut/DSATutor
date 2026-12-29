// Googleyness & Leadership (G&L) prep: the behavioural interview in a Google
// SWE loop. Three parts:
//
// - Story bank: STAR stories (situation, task, action, result) kept in
//   localStorage, checked by the server's deterministic rules (ownership
//   words, a number in the result, length) and optionally critiqued by the
//   tutor model, with a coverage grid of the themes Google probes.
// - Question plan: the question bank by theme; for each question, pick up
//   to three stories you'd tell. Unplanned questions are counted.
// - Mock interview: the tutor panel plays a G&L interviewer over a few
//   questions (internal/tutor/behavioral.go); ending it returns a scorecard
//   on leadership, ambiguity, collaboration, growth and communication.
//
// Loaded after tutor.js and teachme.js.

(function () {
  'use strict';

  const STORIES_KEY = 'dsatutor_gl_stories';
  const PLAN_KEY = 'dsatutor_gl_plan';       // question id -> [story id]
  const HISTORY_KEY = 'dsatutor_gl_interviews';
  const MAX_HISTORY = 25;
  const MAX_PER_QUESTION = 3;
  const CRITERIA = [
    ['leadership', 'Leadership', 'stepping up, mobilising others, owning decisions'],
    ['ambiguity', 'Ambiguity', 'progress when things are unclear'],
    ['collaboration', 'Collaboration', 'disagreement, helping others, users first'],
    ['growth', 'Growth', 'feedback, mistakes, leaving the comfort zone'],
    ['communication', 'Communication', 'STAR structure, "I" not "we", numbers'],
  ];
  const SCORE_WORDS = ['', 'Poor', 'Mixed', 'Good', 'Excellent'];

  const root = document.getElementById('behavioral-mode');
  const toggle = document.getElementById('behavioral-toggle');
  if (!root || !toggle) return;

  const view = {
    active: false,
    tab: 'stories',
    bank: null,       // { themes, questions }
    tutor: null,      // /api/tutor/status
    editing: null,    // story being edited (copy), or null
    checks: {},       // story id -> { flags, feedback, busy, error }
    interview: null,  // { questions, level, duration, startedAt, key }
    timer: null,
    ending: false,
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => (typeof escapeHtml === 'function' ? escapeHtml(String(s ?? '')) : String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`));

  function load(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* full or private */ }
  }
  const stories = () => load(STORIES_KEY, []);
  const plan = () => load(PLAN_KEY, {});

  async function postJSON(url, body) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error((await res.text()).trim() || `Request failed (${res.status})`);
    return res.json();
  }

  // ---- showing and hiding ---------------------------------------------------

  async function show() {
    if (document.getElementById('teachme-toggle')?.classList.contains('active')) document.getElementById('teachme-toggle').click();
    if (typeof leaveModes === 'function') leaveModes();
    $('detail')?.classList.add('hidden');
    $('detail-empty')?.classList.add('hidden');
    document.querySelectorAll('.chapter-item').forEach(i => i.classList.remove('active'));
    root.classList.remove('hidden');
    toggle.classList.add('active');
    view.active = true;
    render();
    placeView('leadership');
    if (!view.bank) {
      try { view.bank = await (await fetch('/api/tutor/behavioral/questions')).json(); } catch (e) { view.bank = { themes: [], questions: [], error: e.message }; }
      if (view.active) render();
    }
    if (!view.tutor) {
      view.tutor = (await window.dsaTutor?.status()) || { available: false };
      if (view.active) render();
    }
  }

  function hide(restore) {
    if (!view.active) return;
    view.active = false;
    root.classList.add('hidden');
    toggle.classList.remove('active');
    if (restore) {
      const current = typeof state !== 'undefined' && state.current;
      $(current ? 'detail' : 'detail-empty')?.classList.remove('hidden');
      placeView('lesson', true);
    }
  }

  toggle.addEventListener('click', () => (view.active ? leave(true) : show()));
  // Any other way of changing the page takes over.
  document.addEventListener('click', (e) => {
    if (!view.active || !e.target.closest('#chapters .chapter-item, #practice-toggle, #reason-toggle, #sandbox-toggle, #teachme-toggle, .wordmark')) return;
    if (view.interview && !view.ending) {
      if (!confirm('Abandon the interview? It will not be scored.')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      abandon();
    }
    hide(false);
  }, true);

  function leave(restore) {
    if (view.interview && !view.ending) {
      if (!confirm('Abandon the interview? It will not be scored.')) return;
      abandon();
    }
    hide(restore);
  }

  // ---- rendering ------------------------------------------------------------

  function render() {
    if (!view.active) return;
    if (view.interview) { root.innerHTML = interviewHtml(); bindInterview(); return; }
    const tabs = [['stories', 'Story bank'], ['plan', 'Question plan'], ['mock', 'Mock interview']];
    root.innerHTML = `<div class="tm-page bh-page">
      <header class="tm-head">
        <p class="eyebrow">Googleyness &amp; Leadership</p>
        <h1>The interview you can predict</h1>
        <p class="tm-lede">One of your four interviews is behavioural. Most of its questions are predictable, so prepare stories: write eight or so in STAR form, each with your own actions and a number in the result, then make sure every common question has a story you'd tell.</p>
      </header>
      <nav class="bh-tabs" role="tablist">${tabs.map(([id, label]) =>
        `<button type="button" role="tab" class="bh-tab${view.tab === id ? ' active' : ''}" data-tab="${id}" aria-selected="${view.tab === id}">${label}</button>`).join('')}</nav>
      <section class="bh-body">${view.tab === 'stories' ? storiesHtml() : view.tab === 'plan' ? planHtml() : mockHtml()}</section>
    </div>`;
    root.querySelectorAll('.bh-tab').forEach(b => { b.onclick = () => { view.tab = b.dataset.tab; view.editing = null; render(); }; });
    if (view.tab === 'stories') bindStories();
    else if (view.tab === 'plan') bindPlan();
    else bindMock();
  }

  const themes = () => view.bank?.themes || [];
  const questions = () => view.bank?.questions || [];

  // ---- story bank -----------------------------------------------------------

  function coverageHtml(list) {
    if (!themes().length) return '';
    const count = (t) => list.filter(s => (s.themes || []).includes(t)).length;
    const missing = themes().filter(t => !count(t));
    return `<div class="bh-coverage">
      <h3>Theme coverage</h3>
      <div class="bh-chips">${themes().map(t => `<span class="bh-chip${count(t) ? ' on' : ''}" title="${count(t)} stor${count(t) === 1 ? 'y' : 'ies'}">${esc(t)} · ${count(t)}</span>`).join('')}</div>
      ${missing.length ? `<p class="tm-muted">No story yet for: ${missing.map(esc).join(', ')}. One story can cover two or three themes.</p>` : '<p class="tm-muted">Every theme has a story.</p>'}
    </div>`;
  }

  function storiesHtml() {
    if (view.editing) return editorHtml(view.editing);
    const list = stories();
    const cards = list.map(s => {
      const c = view.checks[s.id] || {};
      const flags = c.flags ?? s.flags ?? null;
      return `<article class="bh-story" data-id="${esc(s.id)}">
        <header><h3>${esc(s.title || 'Untitled story')}</h3>
          <span class="bh-chips">${(s.themes || []).map(t => `<span class="bh-chip on">${esc(t)}</span>`).join('')}</span></header>
        <p class="bh-result"><strong>Result:</strong> ${esc(s.result || '(none yet)')}</p>
        ${flags ? (flags.length ? `<ul class="bh-flags">${flags.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : '<p class="bh-ok">Passes the checks: your own actions, a number in the result, a sensible length.</p>') : ''}
        ${c.busy ? '<p class="tm-muted">The tutor is reading your story…</p>' : ''}
        ${c.error ? `<p class="tm-notice tm-error">${esc(c.error)}</p>` : ''}
        ${c.feedback ? feedbackHtml(c.feedback) : ''}
        <div class="iv-actions">
          <button class="btn-small ghost" data-act="delete">Delete</button>
          <button class="btn-small ghost" data-act="edit">Edit</button>
          ${view.tutor?.available ? '<button class="btn-small" data-act="critique">Tutor feedback</button>' : ''}
        </div>
      </article>`;
    }).join('');
    return `${coverageHtml(list)}
      <div class="iv-actions bh-new"><button class="btn-small primary" id="bh-new">New story</button></div>
      ${cards || '<p class="tm-muted">No stories yet. Start with the project you\'re proudest of, a conflict, a mistake, and a time you led without the title.</p>'}`;
  }

  function feedbackHtml(fb) {
    const list = (xs) => (xs || []).map(x => `<li>${esc(x)}</li>`).join('');
    return `<div class="bh-feedback">
      <p>${esc(fb.assessment)}</p>
      ${fb.gaps?.length ? `<h4>Fix</h4><ul>${list(fb.gaps)}</ul>` : ''}
      ${fb.follow_ups?.length ? `<h4>Be ready for these follow-ups</h4><ul>${list(fb.follow_ups)}</ul>` : ''}
    </div>`;
  }

  const FIELDS = [
    ['situation', 'Situation', 'Where and when, in two sentences. Just enough context.'],
    ['task', 'Task', 'What you were responsible for, or what needed to happen.'],
    ['action', 'Action', 'What YOU did and why, step by step. This should be most of the story. Say "I".'],
    ['result', 'Result', 'What changed, with a number: time saved, % change, users, incidents. Then what you learned.'],
  ];

  function editorHtml(s) {
    return `<form class="bh-editor" id="bh-editor">
      <label class="tm-label" for="bh-title">Title (for you)</label>
      <input class="bh-input" id="bh-title" value="${esc(s.title || '')}" placeholder="e.g. Migrated billing off the legacy queue">
      ${FIELDS.map(([k, label, help]) => `
        <label class="tm-label" for="bh-${k}">${label} <span class="tm-muted">${help}</span></label>
        <textarea class="bh-input" id="bh-${k}" rows="${k === 'action' ? 6 : 3}">${esc(s[k] || '')}</textarea>`).join('')}
      <fieldset class="bh-themes"><legend class="tm-label">Themes it can answer</legend>
        ${themes().map(t => `<label><input type="checkbox" value="${esc(t)}" ${(s.themes || []).includes(t) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}
      </fieldset>
      <div class="iv-actions">
        <button type="button" class="btn-small ghost" id="bh-cancel">Cancel</button>
        <button type="submit" class="btn-small primary">Save and check</button>
      </div>
    </form>`;
  }

  function bindStories() {
    const form = $('bh-editor');
    if (form) {
      $('bh-cancel').onclick = () => { view.editing = null; render(); };
      form.onsubmit = async (e) => {
        e.preventDefault();
        const s = { ...view.editing, title: $('bh-title').value.trim() };
        FIELDS.forEach(([k]) => { s[k] = $(`bh-${k}`).value.trim(); });
        s.themes = [...form.querySelectorAll('.bh-themes input:checked')].map(i => i.value);
        const list = stories();
        const i = list.findIndex(x => x.id === s.id);
        if (i >= 0) list[i] = s; else list.push(s);
        save(STORIES_KEY, list);
        view.editing = null;
        delete view.checks[s.id];
        render();
        await check(s, false);
      };
      return;
    }
    $('bh-new').onclick = () => { view.editing = { id: `s${Date.now().toString(36)}`, themes: [] }; render(); };
    root.querySelectorAll('.bh-story').forEach(card => {
      const s = stories().find(x => x.id === card.dataset.id);
      if (!s) return;
      card.querySelector('[data-act="edit"]').onclick = () => { view.editing = { ...s }; render(); };
      card.querySelector('[data-act="delete"]').onclick = () => {
        if (!confirm(`Delete "${s.title || 'this story'}"?`)) return;
        save(STORIES_KEY, stories().filter(x => x.id !== s.id));
        const p = plan();
        for (const q in p) p[q] = p[q].filter(id => id !== s.id);
        save(PLAN_KEY, p);
        render();
      };
      const crit = card.querySelector('[data-act="critique"]');
      if (crit) crit.onclick = () => check(s, true);
    });
  }

  // check runs the server's rules on a story (and the model's critique when
  // asked); the flags are kept with the story so they survive a reload.
  async function check(s, critique) {
    view.checks[s.id] = { ...(view.checks[s.id] || {}), busy: critique, error: '' };
    render();
    try {
      const out = await postJSON('/api/tutor/behavioral/story', { model: window.dsaTutor?.model?.() || '', story: s, critique });
      const flags = out.checks?.flags || [];
      const list = stories();
      const i = list.findIndex(x => x.id === s.id);
      if (i >= 0) { list[i].flags = flags; save(STORIES_KEY, list); }
      view.checks[s.id] = { flags, feedback: out.feedback || view.checks[s.id]?.feedback, error: out.error || '' };
      if (out.feedback?.themes?.length && i >= 0 && !(list[i].themes || []).length) {
        list[i].themes = out.feedback.themes; // suggest themes for an untagged story
        save(STORIES_KEY, list);
      }
    } catch (e) {
      view.checks[s.id] = { ...(view.checks[s.id] || {}), busy: false, error: e.message };
    }
    render();
  }

  // ---- question plan --------------------------------------------------------

  function planHtml() {
    if (!questions().length) return `<p class="tm-muted">${view.bank?.error ? esc(view.bank.error) : 'Loading questions…'}</p>`;
    const list = stories();
    const p = plan();
    const planned = questions().filter(q => (p[q.id] || []).length).length;
    const byId = Object.fromEntries(list.map(s => [s.id, s]));
    return `<p class="bh-progress"><strong>${planned} of ${questions().length}</strong> questions have a story. Aim for every one, with two or three options for the common ones.</p>
      ${!list.length ? '<p class="tm-notice">Write a few stories in the Story bank first; then pick which one you\'d tell for each question here.</p>' : ''}
      ${themes().map(t => `<section class="bh-theme"><h3>${esc(t)}</h3>
        ${questions().filter(q => q.theme === t).map(q => {
          const chosen = (p[q.id] || []).filter(id => byId[id]);
          return `<div class="bh-q${chosen.length ? ' planned' : ''}" data-q="${esc(q.id)}">
            <p class="bh-q-text">${q.kind === 'hypothetical' ? '<span class="bh-kind">Hypothetical</span> ' : ''}${esc(q.text)}</p>
            <div class="bh-chips">${chosen.map(id => `<button type="button" class="bh-chip on" data-remove="${esc(id)}" title="Remove">${esc(byId[id].title || 'Untitled')} ✕</button>`).join('')}
              ${list.length && chosen.length < MAX_PER_QUESTION ? `<select class="bh-pick" aria-label="Add a story"><option value="">+ story</option>${list.filter(s => !chosen.includes(s.id)).map(s => `<option value="${esc(s.id)}">${esc(s.title || 'Untitled')}</option>`).join('')}</select>` : ''}
            </div>
            <details><summary>What a strong answer shows</summary><p>${esc(q.signals)}</p></details>
          </div>`;
        }).join('')}</section>`).join('')}`;
  }

  function bindPlan() {
    const update = (qid, fn) => { const p = plan(); p[qid] = fn(p[qid] || []); save(PLAN_KEY, p); render(); };
    root.querySelectorAll('.bh-q').forEach(row => {
      const qid = row.dataset.q;
      row.querySelector('.bh-pick')?.addEventListener('change', (e) => { if (e.target.value) update(qid, ids => [...ids, e.target.value].slice(0, MAX_PER_QUESTION)); });
      row.querySelectorAll('[data-remove]').forEach(b => { b.onclick = () => update(qid, ids => ids.filter(id => id !== b.dataset.remove)); });
    });
  }

  // ---- mock interview: setup --------------------------------------------------

  function mockHtml() {
    if (!view.tutor) return '<p class="tm-muted">Checking the tutor…</p>';
    if (!view.tutor.available) return `<p class="tm-notice">The mock interview needs the AI tutor (an Ollama chat model). ${esc(view.tutor.reason || '')} The story bank and question plan work without it.</p>`;
    const past = load(HISTORY_KEY, []);
    return `<div class="iv-fields">
        <label class="iv-field"><span>Level</span><select id="bh-level">${['L3', 'L4', 'L5'].map(l => `<option${l === 'L4' ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="iv-field"><span>Length</span><select id="bh-length"><option value="30">30 minutes</option><option value="45" selected>45 minutes</option></select></label>
        <label class="iv-field"><span>Questions</span><select id="bh-count"><option>3</option><option selected>4</option><option>5</option></select></label>
      </div>
      <ul class="iv-rules">
        <li>The tutor is your interviewer. It asks one question at a time and follows up on what's missing, usually "what did <em>you</em> do?" and "how did you know it worked?".</li>
        <li>Answer out loud with the microphone if you can; the real interview is spoken. Aim for two to three minutes per answer.</li>
        <li>Questions come from different themes, at least one hypothetical, favouring ones you haven't been asked recently.</li>
        <li>At the end you get a scorecard on leadership, ambiguity, collaboration, growth and communication, with feedback per answer.</li>
      </ul>
      <div class="iv-actions"><button class="btn-small primary" id="bh-start">Start interview</button></div>
      ${past.length ? `<div class="iv-history"><h3>Past interviews</h3><ul>${past.slice(0, 8).map((h, i) => `
        <li><button type="button" class="iv-history-item" data-i="${i}">
          <span class="iv-verdict-chip ${verdictClass(h.scorecard?.verdict)}">${esc(h.scorecard?.verdict || 'No scorecard')}</span>
          <span>${h.questions.length} questions · ${h.level}</span>
          <span class="iv-date">${new Date(h.startedAt).toLocaleDateString()}</span>
        </button></li>`).join('')}</ul></div>` : ''}`;
  }

  function bindMock() {
    $('bh-start')?.addEventListener('click', () => start($('bh-level').value, +$('bh-length').value * 60, +$('bh-count').value));
    root.querySelectorAll('.iv-history-item').forEach(b => { b.onclick = () => showScorecard(load(HISTORY_KEY, [])[+b.dataset.i]); });
  }

  // pickQuestions takes n questions from different themes, at least one
  // hypothetical, preferring ones not asked in recent interviews.
  function pickQuestions(n) {
    const recent = new Set(load(HISTORY_KEY, []).slice(0, 3).flatMap(h => h.questions));
    const shuffle = (xs) => xs.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const pool = shuffle(questions()).sort((a, b) => recent.has(a.id) - recent.has(b.id));
    const out = [];
    const usedThemes = new Set();
    const hypo = pool.find(q => q.kind === 'hypothetical');
    if (hypo) usedThemes.add(hypo.theme);
    for (const q of pool) {
      if (out.length >= n - 1) break;
      if (q === hypo || usedThemes.has(q.theme)) continue;
      out.push(q);
      usedThemes.add(q.theme);
    }
    if (hypo) out.splice(Math.floor(Math.random() * (out.length + 1)), 0, hypo);
    return out.slice(0, n).map(q => q.id);
  }

  // ---- mock interview: running ------------------------------------------------

  const elapsed = () => (view.interview ? Math.floor((Date.now() - view.interview.startedAt) / 1000) : 0);
  const clock = (sec) => { const s = Math.max(0, sec); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  window.tutorModes = window.tutorModes || [];
  window.tutorModes.unshift({
    context() {
      const a = view.interview;
      if (!a || !view.active) return null;
      return {
        key: a.key,
        label: 'G&L interview',
        kind: 'behavioral',
        noClear: true,
        contextLine: `Googleyness & Leadership interview · ${a.level}`,
        placeholder: 'Answer like you would out loud: situation, task, what you did, the result…',
        emptyHtml: '<p>Your interviewer is joining…</p>',
        quick: [
          ['Let me think', 'Give me a moment to think of a good example.', false],
          ['Repeat the question', 'Could you repeat the question?', false],
          ['Done', "That's my answer.", false],
        ],
        ctx: {
          view: 'behavioral',
          behavioral: { elapsedSeconds: elapsed(), durationSeconds: a.duration, level: a.level, questions: a.questions },
        },
      };
    },
  });

  async function start(level, duration, count) {
    const qs = pickQuestions(count);
    if (!qs.length) { alert('The question bank did not load.'); return; }
    const startedAt = Date.now();
    view.interview = { questions: qs, level, duration, startedAt, key: `behavioral:${startedAt}` };
    view.ending = false;
    if (typeof stopLessonAudio === 'function') stopLessonAudio();
    render();
    view.timer = setInterval(tick, 1000);
    tick();
    await window.dsaTutor.open();
    window.dsaTutor.sync();
    window.dsaTutor.send('(The candidate has joined the interview. Introduce yourself in one sentence and ask the first question.)', { hidden: true });
  }

  function interviewHtml() {
    const a = view.interview;
    const titles = stories().map(s => s.title || 'Untitled');
    return `<div class="tm-page bh-page">
      <div class="bh-live">
        <span class="iv-live" aria-hidden="true"></span>
        <span>Googleyness &amp; Leadership · ${a.level} · ${a.questions.length} questions</span>
        <span class="iv-clock" id="bh-clock">--:--</span>
        <button class="btn-small ghost" id="bh-talk">Interviewer</button>
        <button class="btn-small primary" id="bh-end">End interview</button>
      </div>
      <p class="tm-lede">The interview runs in the tutor panel. Talk through each answer: the situation in a sentence or two, what you were responsible for, what <em>you</em> did and why, and a measurable result.</p>
      ${titles.length ? `<details class="bh-cheat"><summary>Your story titles (glance only, like notes on a desk)</summary><ul>${titles.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}
    </div>`;
  }

  function bindInterview() {
    $('bh-end').onclick = () => end(false);
    $('bh-talk').onclick = () => window.dsaTutor.open();
    tick();
  }

  function tick() {
    if (!view.interview) return;
    const left = view.interview.duration - elapsed();
    const c = $('bh-clock');
    if (c) {
      c.textContent = clock(left);
      c.classList.toggle('warn', left <= 10 * 60 && left > 5 * 60);
      c.classList.toggle('urgent', left <= 5 * 60);
    }
    if (left <= 0 && !view.ending) end(true);
  }

  function teardown() {
    clearInterval(view.timer);
    view.timer = null;
    const a = view.interview;
    view.interview = null;
    return a;
  }

  function abandon() {
    teardown();
    window.dsaTutor?.stop();
    window.dsaTutor?.sync();
  }

  async function end(timeUp) {
    if (!view.interview || view.ending) return;
    if (!timeUp && !confirm('End the interview and get your scorecard?')) return;
    view.ending = true;
    window.dsaTutor.stop();
    const used = Math.min(elapsed(), view.interview.duration);
    const key = view.interview.key;
    const transcript = window.dsaTutor.conversation(key).filter(m => !m.hidden).map(m => ({ role: m.role, content: m.content }));
    const a = teardown();
    window.dsaTutor.sync();
    view.tab = 'mock';
    render();
    const box = modal(`<h2>${timeUp ? "Time's up" : 'Interview finished'}</h2><p class="iv-lede">Writing your feedback…</p><div class="iv-spinner" aria-hidden="true"></div>`);
    box.parentElement.dataset.locked = '1';
    let result;
    try {
      result = await postJSON('/api/tutor/behavioral/score', {
        model: window.dsaTutor.model(), questions: a.questions, messages: transcript,
        elapsedSeconds: used, durationSeconds: a.duration, level: a.level,
      });
    } catch (e) {
      result = { error: e.message };
    }
    const record = {
      questions: a.questions, level: a.level, startedAt: a.startedAt, elapsed: used, duration: a.duration,
      scorecard: result.scorecard || null, stats: result.stats || null, error: result.error || '',
      model: result.model || '', transcript: transcript.slice(-80),
    };
    const past = load(HISTORY_KEY, []);
    past.unshift(record);
    save(HISTORY_KEY, past.slice(0, MAX_HISTORY));
    view.ending = false;
    render();
    showScorecard(record);
  }

  // ---- scorecard -------------------------------------------------------------

  function modal(html, wide = false) {
    $('dsa-modal')?.remove();
    const back = document.createElement('div');
    back.className = 'dsa-modal-backdrop';
    back.id = 'dsa-modal';
    back.innerHTML = `<div class="dsa-modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(back);
    back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-close]')) back.remove(); });
    return back.firstElementChild;
  }

  function verdictClass(v) {
    if (!v) return 'none';
    if (/Strong Hire/.test(v)) return 'strong-hire';
    if (/Lean Hire/.test(v)) return 'lean-hire';
    if (/^Hire/.test(v)) return 'hire';
    if (/Lean No/.test(v)) return 'lean-no';
    return 'no-hire';
  }

  function showScorecard(rec) {
    if (!rec) return;
    const card = rec.scorecard;
    const qText = (id) => questions().find(q => q.id === id)?.text || id;
    const list = (xs) => (xs || []).map(x => `<li>${esc(x)}</li>`).join('');
    const stats = rec.stats || card?.stats;
    const ratings = card ? CRITERIA.map(([k, name, what]) => {
      const r = card.ratings?.[k] || { score: 1, evidence: '' };
      return `<div class="iv-rating"><div class="iv-rating-head">
          <span class="iv-rating-name">${name}</span>
          <span class="iv-meter" aria-label="${r.score} of 4">${[1, 2, 3, 4].map(n => `<i class="${n <= r.score ? 'on' : ''}"></i>`).join('')}</span>
          <span class="iv-score-word">${SCORE_WORDS[r.score] || ''}</span></div>
        <div class="iv-rating-what">${what}</div><p>${esc(r.evidence)}</p></div>`;
    }).join('') : '';
    const answers = (card?.answers || []).map(x => `<div class="bh-answer">
        <div class="iv-rating-head"><span class="iv-meter" aria-label="${x.score} of 4">${[1, 2, 3, 4].map(n => `<i class="${n <= x.score ? 'on' : ''}"></i>`).join('')}</span>
        <strong>${esc(x.question)}</strong></div>
        ${x.missing && !/^none$/i.test(x.missing.trim()) ? `<p class="tm-muted">Weak or missing: ${esc(x.missing)}</p>` : ''}
        <p>${esc(x.feedback)}</p></div>`).join('');
    const transcript = (rec.transcript || []).map(m => `<div class="iv-line ${m.role}"><strong>${m.role === 'assistant' ? 'Interviewer' : 'You'}:</strong> ${esc(m.content)}</div>`).join('');
    modal(`
      <div class="iv-card-head">
        <span class="iv-verdict ${verdictClass(card?.verdict)}">${esc(card?.verdict || 'No scorecard')}</span>
        <div class="iv-meta">Googleyness &amp; Leadership · ${rec.level} · ${clock(rec.elapsed)} of ${Math.round(rec.duration / 60)} min</div>
      </div>
      ${card ? `<p class="iv-summary">${esc(card.summary)}</p>` : `<p class="iv-summary error">The scorecard couldn't be written: ${esc(rec.error || 'unknown error')}.</p>`}
      ${stats && stats.words ? `<div class="iv-section bh-stats"><h3>Your words, counted</h3>
        <p>${stats.words} words · "I/me/my" ${stats.i}× · "we/us/our" ${stats.we}× · ${stats.numbers ? 'gave numbers' : 'no numbers'}</p>
        ${stats.flags?.length ? `<ul class="bh-flags">${list(stats.flags)}</ul>` : ''}</div>` : ''}
      ${ratings ? `<div class="iv-ratings">${ratings}</div>` : ''}
      ${answers ? `<div class="iv-section"><h3>Answer by answer</h3>${answers}</div>` : ''}
      ${card ? `<div class="iv-columns">
        <div class="iv-section"><h3>Strengths</h3><ul>${list(card.strengths)}</ul></div>
        <div class="iv-section"><h3>Do differently next time</h3><ul>${list(card.improvements)}</ul></div></div>` : ''}
      <details class="iv-section"><summary>Questions and what a strong answer shows</summary><ol>${rec.questions.map(id => {
        const q = questions().find(x => x.id === id);
        return `<li>${esc(qText(id))}${q ? `<br><span class="tm-muted">${esc(q.signals)}</span>` : ''}</li>`;
      }).join('')}</ol></details>
      <details class="iv-section"><summary>Transcript (${(rec.transcript || []).length} messages)</summary><div class="iv-transcript">${transcript || '<p>(empty)</p>'}</div></details>
      <p class="iv-note">Scored by ${esc(rec.model || 'the tutor model')}. The word counts are exact; the ratings are a practice signal, not a hiring decision.</p>
      <div class="iv-actions"><button class="btn-small primary" data-close>Done</button></div>`, true);
  }

  window.addEventListener('beforeunload', (e) => { if (view.interview) { e.preventDefault(); e.returnValue = ''; } });
  window.dsaBehavioral = { show, isActive: () => !!view.interview };
})();
