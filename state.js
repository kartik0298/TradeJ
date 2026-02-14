export const defaultState = {
  user: null,
  theme: localStorage.getItem('tj_theme') || 'dark',
  journalName: localStorage.getItem('tj_journalName') || 'My Trading Journal',
  trades: JSON.parse(localStorage.getItem('tj_trades') || '[]'),
  tradingPairs: JSON.parse(localStorage.getItem('tj_pairs') || '["BTC/USDT","ETH/USDT","EUR/USD","XAU/USD"]'),
  reviews: {
    weekly: localStorage.getItem('tj_weekly') || '',
    monthly: localStorage.getItem('tj_monthly') || ''
  },
  logs: JSON.parse(localStorage.getItem('tj_logs') || '[]'),
  ruleBook: localStorage.getItem('tj_ruleBook') || '',
  lastSynced: localStorage.getItem('tj_lastSynced') || null,
  updatedAt: Date.now()
};

let state = { ...defaultState };
const listeners = new Set();

export const getState = () => state;

export function setState(updater) {
  const next = typeof updater === 'function' ? updater(state) : updater;
  state = { ...next, updatedAt: Date.now() };
  persistLocal(state);
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function persistLocal(s) {
  localStorage.setItem('tj_theme', s.theme);
  localStorage.setItem('tj_journalName', s.journalName);
  localStorage.setItem('tj_trades', JSON.stringify(s.trades));
  localStorage.setItem('tj_pairs', JSON.stringify(s.tradingPairs));
  localStorage.setItem('tj_weekly', s.reviews.weekly);
  localStorage.setItem('tj_monthly', s.reviews.monthly);
  localStorage.setItem('tj_logs', JSON.stringify(s.logs));
  localStorage.setItem('tj_ruleBook', s.ruleBook);
  localStorage.setItem('tj_lastSynced', s.lastSynced || '');
}
