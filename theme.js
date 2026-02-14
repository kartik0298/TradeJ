import { getState, setState } from './state.js';

export function initTheme() {
  applyTheme(getState().theme);
  document.getElementById('themeToggle').addEventListener('click', () => {
    const next = getState().theme === 'dark' ? 'light' : 'dark';
    setState((s) => ({ ...s, theme: next }));
    applyTheme(next);
  });
}

export function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeToggle');
  if (btn) btn.textContent = theme === 'dark' ? '🌙 Dark Mode' : '☀ Light Mode';
}
