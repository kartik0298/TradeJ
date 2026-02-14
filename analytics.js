const charts = {};

const safe = (n) => (Number.isFinite(n) ? n : 0);

export function calculateMetrics(trades) {
  const total = trades.length;
  const wins = trades.filter((t) => +t.netPnL > 0).length;
  const losses = trades.filter((t) => +t.netPnL < 0).length;
  const breakEven = trades.filter((t) => +t.netPnL === 0).length;
  const winRate = total ? (wins / total) * 100 : 0;
  const avgRisk = avg(trades.map((t) => +t.riskPercent));
  const avgRR = avg(trades.map((t) => +t.riskReward));
  const pnl = trades.map((t) => +t.netPnL);
  const avgWin = avg(pnl.filter((x) => x > 0));
  const avgLoss = avg(pnl.filter((x) => x < 0));
  const grossProfit = pnl.filter((x) => x > 0).reduce((a, b) => a + b, 0);
  const grossLossAbs = Math.abs(pnl.filter((x) => x < 0).reduce((a, b) => a + b, 0));
  const profitFactor = grossLossAbs ? grossProfit / grossLossAbs : 0;
  const expectancy = total ? pnl.reduce((a, b) => a + b, 0) / total : 0;
  const netProfit = pnl.reduce((a, b) => a + b, 0);

  let peak = 0, equity = 0, maxDrawdown = 0;
  trades.forEach((t) => {
    equity += +t.netPnL || 0;
    peak = Math.max(peak, equity);
    maxDrawdown = Math.min(maxDrawdown, equity - peak);
  });

  const { maxConWins, maxConLoss } = streaks(pnl);

  return {
    total, wins, losses, breakEven, winRate, avgRisk, avgRR, avgWin, avgLoss,
    profitFactor, expectancy, netProfit, maxDrawdown: Math.abs(maxDrawdown),
    maxConWins, maxConLoss
  };
}

function avg(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + safe(+b), 0) / arr.length;
}
function streaks(pnl) {
  let cw = 0, cl = 0, maxConWins = 0, maxConLoss = 0;
  pnl.forEach((v) => {
    if (v > 0) { cw++; cl = 0; } else if (v < 0) { cl++; cw = 0; } else { cw = 0; cl = 0; }
    maxConWins = Math.max(maxConWins, cw);
    maxConLoss = Math.max(maxConLoss, cl);
  });
  return { maxConWins, maxConLoss };
}

export function renderMetrics(el, trades) {
  const m = calculateMetrics(trades);
  const items = {
    'Total Trades': m.total, Wins: m.wins, Losses: m.losses, 'Break Even': m.breakEven,
    'Win Rate': `${m.winRate.toFixed(2)}%`, 'Average Risk %': m.avgRisk.toFixed(2),
    'Average R:R': m.avgRR.toFixed(2), 'Average Win': m.avgWin.toFixed(2), 'Average Loss': m.avgLoss.toFixed(2),
    'Profit Factor': m.profitFactor.toFixed(2), Expectancy: m.expectancy.toFixed(2), 'Net Profit': m.netProfit.toFixed(2),
    'Max Drawdown': m.maxDrawdown.toFixed(2), 'Max Consecutive Wins': m.maxConWins, 'Max Consecutive Losses': m.maxConLoss
  };

  const sessionBreakdown = breakdown(trades, 'session');
  const pairBreakdown = breakdown(trades, 'pair');
  const strategyBreakdown = breakdown(trades, 'dailyBias');

  el.innerHTML = Object.entries(items).map(([k, v]) => `<div class="metric"><strong>${k}</strong><div>${v}</div></div>`).join('') +
    `<div class="metric"><strong>Session-wise</strong><div>${sessionBreakdown}</div></div>` +
    `<div class="metric"><strong>Pair-wise</strong><div>${pairBreakdown}</div></div>` +
    `<div class="metric"><strong>Strategy-wise</strong><div>${strategyBreakdown}</div></div>`;
}

function breakdown(trades, field) {
  const map = {};
  trades.forEach((t) => {
    const key = t[field] || 'N/A';
    map[key] = (map[key] || 0) + (+t.netPnL || 0);
  });
  return Object.entries(map).map(([k, v]) => `${k}: ${v.toFixed(2)}`).join('<br/>') || 'N/A';
}

export function renderCharts(trades, theme) {
  const textColor = theme === 'dark' ? '#f3f4f6' : '#111827';
  const borderColor = theme === 'dark' ? '#374151' : '#d1d5db';
  const labels = trades.map((t) => t.date || t.id);
  const equity = [];
  const drawdown = [];
  const monthly = {};
  const emotional = {};
  let sum = 0, peak = 0;
  trades.forEach((t) => {
    sum += +t.netPnL || 0;
    equity.push(sum);
    peak = Math.max(peak, sum);
    drawdown.push(sum - peak);
    const ym = (t.date || '').slice(0, 7) || 'Unknown';
    monthly[ym] = (monthly[ym] || 0) + (+t.netPnL || 0);
    emotional[t.psychologyTracker || 'Unspecified'] = (emotional[t.psychologyTracker || 'Unspecified'] || 0) + 1;
  });

  renderChart('equityChart', 'line', labels, equity, 'Equity Curve', textColor, borderColor);
  renderChart('drawdownChart', 'line', labels, drawdown, 'Drawdown', textColor, borderColor);
  renderChart('monthlyChart', 'bar', Object.keys(monthly), Object.values(monthly), 'Monthly Performance', textColor, borderColor);
  renderChart('emotionChart', 'bar', Object.keys(emotional), Object.values(emotional), 'Emotional Pattern', textColor, borderColor);
}

function renderChart(id, type, labels, data, label, textColor, borderColor) {
  const ctx = document.getElementById(id);
  if (!ctx || !window.Chart) return;
  charts[id]?.destroy();
  charts[id] = new Chart(ctx, {
    type,
    data: { labels, datasets: [{ label, data, borderColor: '#3b82f6', backgroundColor: '#3b82f699' }] },
    options: { responsive: true, plugins: { legend: { labels: { color: textColor } } }, scales: { x: { ticks: { color: textColor }, grid: { color: borderColor } }, y: { ticks: { color: textColor }, grid: { color: borderColor } } } }
  });
}
