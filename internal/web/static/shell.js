// Page shell: theme toggle and the home page's shortcuts.
// The shortcuts click the existing sidebar controls so app.js stays the
// only place that knows how modes switch.

(function () {
  'use strict';

  const root = document.documentElement;
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  function currentTheme() {
    return root.dataset.theme || (darkQuery.matches ? 'dark' : 'light');
  }

  function syncThemeToggle() {
    const theme = currentTheme();
    // Pin the resolved theme so the icon rules in styles.css can match it.
    root.dataset.theme = theme;
    const label = document.getElementById('theme-toggle-label');
    if (label) label.textContent = theme === 'dark' ? 'Light theme' : 'Dark theme';
  }

  function toggleTheme() {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('dsa-theme', next); } catch (e) { /* private mode */ }
    syncThemeToggle();
  }

  function clickById(id) {
    const target = document.getElementById(id);
    if (target) target.click();
  }

  function startFirstChapter() {
    const first = document.querySelector('#chapters .chapter-item');
    if (first) first.click();
  }

  // Loading the page reopens the last view, so going home has to clear it.
  document.querySelector('.wordmark').addEventListener('click', (event) => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey) saveLastView(null);
  });

  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

  // Follow the OS while the reader hasn't picked a theme themselves.
  darkQuery.addEventListener('change', () => {
    let stored = null;
    try { stored = localStorage.getItem('dsa-theme'); } catch (e) { /* private mode */ }
    if (!stored) {
      delete root.dataset.theme;
      syncThemeToggle();
    }
  });

  const sidebar = document.getElementById('sidebar');
  const menu = document.getElementById('course-menu');
  const detail = document.getElementById('detail');
  const narrow = window.matchMedia('(max-width: 900px)');

  function setMenu(open) {
    sidebar.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    if (open) sidebar.querySelector('.chapter-item.active')?.scrollIntoView({ block: 'nearest' });
  }

  menu.onclick = () => setMenu(!sidebar.classList.contains('open'));
  narrow.addEventListener('change', () => setMenu(false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sidebar.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!sidebar.classList.contains('open')) return;
    if (!sidebar.contains(event.target) || event.target.closest('.chapter-item, .sidebar-btn')) {
      setMenu(false);
    }
  }, true);
  sidebar.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !sidebar.contains(event.relatedTarget)) setMenu(false);
  });

  // Mode switches keep the lesson mounted. Restore its current marker on return.
  function syncChapter() {
    const reading = !detail.classList.contains('hidden');
    document.querySelectorAll('#chapters .chapter-item').forEach((item, index) => {
      const current = reading && state.chapters[index]?.number === state.current?.number;
      item.classList.toggle('active', current);
      if (current) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
  }
  const observer = new MutationObserver(syncChapter);
  observer.observe(detail, { attributes: true, attributeFilter: ['class'] });
  observer.observe(document.getElementById('chapters'), { childList: true });

  const handlers = {
    'home-start': startFirstChapter,
    'home-practice': () => clickById('practice-toggle'),
    'home-sandbox': () => clickById('sandbox-toggle'),
  };
  Object.entries(handlers).forEach(([id, fn]) => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', fn);
  });

  syncThemeToggle();
})();
