import { getState, setState, subscribe } from './state.js';
import { initTheme, applyTheme } from './theme.js';
import { renderMetrics, renderCharts } from './analytics.js';
import { initAuth, syncToCloud } from './auth.js';

const $ = (id) => document.getElementById(id);
const el = {
  tradeForm: $('tradeForm'), pairList: $('pairList'), newPair: $('newPair'), addPairBtn: $('addPairBtn'),
  saveTradeBtn: $('saveTradeBtn'), updateTradeBtn: $('updateTradeBtn'), clearTradeBtn: $('clearTradeBtn'),
  tradesTable: $('tradesTable'), noTradeTable: $('noTradeTable'), noTradeForm: $('noTradeForm'),
  noTradeDate: $('noTradeDate'), noTradeReason: $('noTradeReason'), disciplineScore: $('disciplineScore'),
  journalName: $('journalName'), weeklyReviewText: $('weeklyReviewText'), monthlyReviewText: $('monthlyReviewText'),
  ruleBookText: $('ruleBookText'), entryLogic: $('entryLogic'), tradeManagement: $('tradeManagement'),
  psychologyTracker: $('psychologyTracker'), mistakeTracker: $('mistakeTracker'), metricsGrid: $('metricsGrid'),
  calendarTitle: $('calendarTitle'), calendarGrid: $('calendarGrid'), calendarSummary: $('calendarSummary'), selectedDayTrades: $('selectedDayTrades'),
  prevMonth: $('prevMonth'), nextMonth: $('nextMonth'), tabsNav: $('tabsNav'), syncNowBtn: $('syncNowBtn'),
  installBtn: $('installBtn'), lastSynced: $('lastSynced')
};

const coreFields = [
  ['id', 'Auto Trade ID', 'readonly'], ['date', 'Trade Date', 'date'], ['session', 'Session', 'select:Asia|London|NY'], ['pair', 'Trading Pair', 'pair'],
  ['marketType', 'Market Type', 'text'], ['direction', 'Direction', 'select:Buy|Sell'], ['timeframe', 'Timeframe', 'text'], ['entryPrice', 'Entry Price', 'number'],
  ['stopLoss', 'Stop Loss', 'number'], ['target', 'Target', 'number'], ['positionSize', 'Position Size (LOTS only)', 'number'], ['riskPercent', 'Risk %', 'readonly'],
  ['capitalUsed', 'Capital Used', 'number'], ['riskReward', 'Risk:Reward', 'readonly'], ['exitPrice', 'Exit Price', 'number'], ['netPnL', 'Net P&L (manual)', 'number'],
  ['result', 'Result', 'readonly'], ['dailyBias', 'Daily Bias', 'text'], ['higherTrend', 'Higher Timeframe Trend', 'text'], ['marketCondition', 'Market Condition', 'text'],
  ['asiaRangeMarked', 'Asia Range Marked', 'checkbox'], ['btcCorrelation', 'BTC Correlation Checked', 'checkbox'], ['newsImpact', 'News Impact Present', 'checkbox'],
  ['demandSupply', 'Demand/Supply', 'checkbox'], ['orderBlock', 'Order Block', 'checkbox'], ['bos', 'Break of Structure', 'checkbox'], ['choch', 'Change of Character', 'checkbox'],
  ['pdhL', 'Previous Day High/Low', 'checkbox'], ['londonClose', 'London Close Level', 'checkbox'], ['fvg', 'Fair Value Gap', 'checkbox'], ['trendline', 'Trendline', 'checkbox'], ['liquiditySweep', 'Liquidity Sweep', 'checkbox'],
  ['confluenceCount', 'Confluence Count', 'readonly'], ['checklistCompletion', 'Checklist Completion %', 'readonly'], ['ruleAdherence', 'Rule Adherence %', 'readonly']
];

let editId = null;
let calendarCursor = new Date();
let deferredPrompt;
const uid = () => `T-${Date.now().toString(36)}-${Math.floor(Math.random() * 999)}`;

function makeField([key, label, type]) {
  if (type === 'readonly') return `<div class="field-group"><label>${label}</label><input id="${key}" readonly/></div>`;
  if (type.startsWith('select:')) return `<div class="field-group"><label>${label}</label><select id="${key}">${type.split(':')[1].split('|').map((v) => `<option>${v}</option>`).join('')}</select></div>`;
  if (type === 'pair') return `<div class="field-group full"><label>${label}</label><input id="pair" list="pairList" placeholder="Type 2-3 letters"/><datalist id="pairList"></datalist><div class="actions-row"><input id="newPair" placeholder="Add pair"/><button id="addPairBtn" class="btn" type="button">Add Pair</button></div></div>`;
  if (type === 'checkbox') return `<div class="field-group"><label>${label}</label><input id="${key}" type="checkbox"/></div>`;
  return `<div class="field-group"><label>${label}</label><input id="${key}" type="${type}"/></div>`;
}

function initForm() {
  el.tradeForm.innerHTML = coreFields.map(makeField).join('');
  el.pairList = $('pairList'); el.newPair = $('newPair'); el.addPairBtn = $('addPairBtn');
  el.addPairBtn.onclick = () => {
    const val = el.newPair.value.trim().toUpperCase();
    if (!val) return;
    setState((s) => (s.tradingPairs.includes(val) ? s : { ...s, tradingPairs: [...s.tradingPairs, val] }));
    el.newPair.value = '';
    syncToCloud().catch(() => {});
  };
  ['entryPrice', 'stopLoss', 'target', 'direction', 'netPnL', 'demandSupply', 'orderBlock', 'bos', 'choch', 'pdhL', 'londonClose', 'fvg', 'trendline', 'liquiditySweep'].forEach((id) => {
    $(id).addEventListener('input', calculateDerived);
    $(id).addEventListener('change', calculateDerived);
  });
  resetTradeForm();
}

function calculateDerived() {
  const dir = $('direction').value;
  const entry = +$('entryPrice').value || 0;
  const sl = +$('stopLoss').value || 0;
  const tp = +$('target').value || 0;
  const riskPercent = entry ? (dir === 'Sell' ? ((sl - entry) / entry) * 100 : ((entry - sl) / entry) * 100) : 0;
  const risk = Math.abs(entry - sl);
  const rr = risk ? Math.abs(tp - entry) / risk : 0;
  const pnl = +$('netPnL').value || 0;
  const checks = ['demandSupply', 'orderBlock', 'bos', 'choch', 'pdhL', 'londonClose', 'fvg', 'trendline', 'liquiditySweep'];
  const checked = checks.filter((c) => $(c).checked).length;

  $('riskPercent').value = riskPercent.toFixed(2);
  $('riskReward').value = rr.toFixed(2);
  $('result').value = pnl > 0 ? 'Win' : pnl < 0 ? 'Loss' : 'Break Even';
  $('confluenceCount').value = checked;
  $('checklistCompletion').value = `${((checked / checks.length) * 100).toFixed(1)}%`;
  $('ruleAdherence').value = `${((checked / checks.length) * 100).toFixed(1)}%`;
}

function collectTrade() {
  const trade = {};
  coreFields.forEach(([key, , type]) => { const node = $(key); if (node) trade[key] = type === 'checkbox' ? node.checked : node.value; });
  return { ...trade, id: trade.id || uid(), entryLogic: el.entryLogic.value, tradeManagement: el.tradeManagement.value, psychologyTracker: el.psychologyTracker.value, mistakeTracker: el.mistakeTracker.value };
}

function resetTradeForm() {
  coreFields.forEach(([key, , type]) => { const node = $(key); if (node) type === 'checkbox' ? (node.checked = false) : (node.value = ''); });
  $('id').value = uid();
  ['entryLogic', 'tradeManagement', 'psychologyTracker', 'mistakeTracker'].forEach((k) => (el[k].value = ''));
  editId = null; el.updateTradeBtn.disabled = true; calculateDerived();
}

function fillTrade(trade) {
  coreFields.forEach(([key, , type]) => { const node = $(key); if (node) type === 'checkbox' ? (node.checked = !!trade[key]) : (node.value = trade[key] ?? ''); });
  el.entryLogic.value = trade.entryLogic || ''; el.tradeManagement.value = trade.tradeManagement || '';
  el.psychologyTracker.value = trade.psychologyTracker || ''; el.mistakeTracker.value = trade.mistakeTracker || '';
  editId = trade.id; el.updateTradeBtn.disabled = false; calculateDerived();
}

function renderPairs() { if (el.pairList) el.pairList.innerHTML = getState().tradingPairs.map((p) => `<option value="${p}"></option>`).join(''); }
function renderTrades() {
  const rows = getState().trades.map((t) => `<tr><td>${t.id}</td><td>${t.date || ''}</td><td>${t.pair || ''}</td><td>${t.direction || ''}</td><td>${t.netPnL || 0}</td><td>${t.result || ''}</td><td><button class="btn" data-edit="${t.id}">Edit</button></td><td><button class="btn" data-del="${t.id}">Delete</button></td></tr>`).join('');
  el.tradesTable.innerHTML = `<tr><th>ID</th><th>Date</th><th>Pair</th><th>Direction</th><th>Net P&L</th><th>Result</th><th></th><th></th></tr>${rows || '<tr><td colspan="8">No trades yet</td></tr>'}`;
  el.tradesTable.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => fillTrade(getState().trades.find((t) => t.id === b.dataset.edit))));
  el.tradesTable.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { setState((s) => ({ ...s, trades: s.trades.filter((t) => t.id !== b.dataset.del) })); syncToCloud().catch(() => {}); }));
}

function renderNoTradeLogs() {
  const rows = getState().logs.map((l, i) => `<tr><td>${l.date}</td><td>${l.reason}</td><td>${l.score}</td><td><button class="btn" data-log-del="${i}">Delete</button></td></tr>`).join('');
  el.noTradeTable.innerHTML = `<tr><th>Date</th><th>Reason</th><th>Discipline Score</th><th></th></tr>${rows || '<tr><td colspan="4">No logs</td></tr>'}`;
  el.noTradeTable.querySelectorAll('[data-log-del]').forEach((b) => (b.onclick = () => { setState((s) => ({ ...s, logs: s.logs.filter((_, i) => i !== +b.dataset.logDel) })); syncToCloud().catch(() => {}); }));
}

function showDayTrades(date) {
  const trades = getState().trades.filter((t) => t.date === date);
  el.selectedDayTrades.innerHTML = `<h4>${date}</h4>${trades.length ? trades.map((t) => `<div>${t.id} ${t.pair} ${t.netPnL}</div>`).join('') : '<div>No trades</div>'}`;
}

function renderCalendar() {
  const dt = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth(), 1);
  const trades = getState().trades;
  el.calendarTitle.textContent = dt.toLocaleString(undefined, { month: 'long', year: 'numeric' });
  const startDay = dt.getDay(); const days = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
  el.calendarGrid.innerHTML = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d) => `<div class="day-cell day-empty"><strong>${d}</strong></div>`).join('');
  for (let i = 0; i < startDay; i++) el.calendarGrid.innerHTML += '<div class="day-cell day-empty"></div>';
  for (let d = 1; d <= days; d++) {
    const date = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dayTrades = trades.filter((t) => t.date === date); const pnl = dayTrades.reduce((a, b) => a + (+b.netPnL || 0), 0);
    const cls = dayTrades.length ? (pnl > 0 ? 'day-profit' : pnl < 0 ? 'day-loss' : 'day-even') : '';
    el.calendarGrid.innerHTML += `<div class="day-cell ${cls}" data-date="${date}"><strong>${d}</strong><div>${dayTrades.length} trades</div><div>${pnl.toFixed(2)}</div></div>`;
  }
  el.calendarGrid.querySelectorAll('[data-date]').forEach((node) => (node.onclick = () => showDayTrades(node.dataset.date)));

  const monthKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
  const monthTrades = trades.filter((t) => (t.date || '').startsWith(monthKey));
  const monthProfit = monthTrades.reduce((a, b) => a + (+b.netPnL || 0), 0);
  const winRate = monthTrades.length ? (monthTrades.filter((t) => +t.netPnL > 0).length / monthTrades.length) * 100 : 0;
  const byDay = {}; monthTrades.forEach((t) => (byDay[t.date] = (byDay[t.date] || 0) + (+t.netPnL || 0)));
  const vals = Object.entries(byDay).sort((a, b) => b[1] - a[1]);
  el.calendarSummary.innerHTML = `<h4>Monthly Summary</h4><div>Monthly Profit: ${monthProfit.toFixed(2)}</div><div>Monthly Win Rate: ${winRate.toFixed(2)}%</div><div>Best Day: ${vals[0]?.[0] || '-'} (${(vals[0]?.[1] || 0).toFixed(2)})</div><div>Worst Day: ${vals.at(-1)?.[0] || '-'} (${(vals.at(-1)?.[1] || 0).toFixed(2)})</div><div>No Trade Days: ${days - Object.keys(byDay).length}</div>`;
}

function initTabs() {
  el.tabsNav.querySelectorAll('.tab').forEach((btn) => (btn.onclick = () => {
    el.tabsNav.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active'); $(btn.dataset.tab).classList.add('active');
  }));
}

function initEvents() {
  el.saveTradeBtn.onclick = () => { setState((s) => ({ ...s, trades: [...s.trades, collectTrade()] })); resetTradeForm(); syncToCloud().catch(() => {}); };
  el.updateTradeBtn.onclick = () => { if (!editId) return; const trade = collectTrade(); setState((s) => ({ ...s, trades: s.trades.map((t) => (t.id === editId ? trade : t)) })); resetTradeForm(); syncToCloud().catch(() => {}); };
  el.clearTradeBtn.onclick = resetTradeForm;
  el.journalName.value = getState().journalName;
  el.journalName.oninput = () => setState((s) => ({ ...s, journalName: el.journalName.value }));
  el.weeklyReviewText.value = getState().reviews.weekly; el.monthlyReviewText.value = getState().reviews.monthly; el.ruleBookText.value = getState().ruleBook;
  el.weeklyReviewText.oninput = () => { setState((s) => ({ ...s, reviews: { ...s.reviews, weekly: el.weeklyReviewText.value } })); syncToCloud().catch(() => {}); };
  el.monthlyReviewText.oninput = () => { setState((s) => ({ ...s, reviews: { ...s.reviews, monthly: el.monthlyReviewText.value } })); syncToCloud().catch(() => {}); };
  el.ruleBookText.oninput = () => { setState((s) => ({ ...s, ruleBook: el.ruleBookText.value })); syncToCloud().catch(() => {}); };
  el.noTradeForm.onsubmit = (e) => { e.preventDefault(); setState((s) => ({ ...s, logs: [...s.logs, { date: el.noTradeDate.value, reason: el.noTradeReason.value, score: el.disciplineScore.value }] })); el.noTradeForm.reset(); syncToCloud().catch(() => {}); };
  el.syncNowBtn.onclick = () => syncToCloud(true).catch(() => {});
  el.prevMonth.onclick = () => { calendarCursor.setMonth(calendarCursor.getMonth() - 1); renderCalendar(); };
  el.nextMonth.onclick = () => { calendarCursor.setMonth(calendarCursor.getMonth() + 1); renderCalendar(); };
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; el.installBtn.hidden = false; });
  el.installBtn.onclick = async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; el.installBtn.hidden = true; };
  window.addEventListener('online', () => syncToCloud().catch(() => {}));
}

function renderAll() {
  renderPairs(); renderTrades(); renderNoTradeLogs(); renderCalendar();
  renderMetrics(el.metricsGrid, getState().trades); renderCharts(getState().trades, getState().theme); applyTheme(getState().theme);
  el.lastSynced.textContent = `Last synced: ${getState().lastSynced || 'Never'}`;
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js');
initTabs(); initForm(); initTheme(); initEvents(); initAuth(renderAll); subscribe(renderAll); renderAll();
