/* ============ reports.js — cálculos y gráficos ============ */
import { Store } from './store.js';
import { money, rangeStart, MONTHS } from './helpers.js';

let catChart = null;
let evoChart = null;
let currentRange = 'month';

const PALETTE = ['#0d9488','#4f46e5','#f59e0b','#ef4444','#10b981','#8b5cf6',
  '#ec4899','#06b6d4','#84cc16','#f97316','#6366f1','#14b8a6','#e11d48','#64748b'];

function filterByRange(range) {
  const start = rangeStart(range);
  return Store.transactions.filter((t) => new Date(t.date) >= start);
}

export function computeTotals(txs) {
  let income = 0, expense = 0;
  txs.forEach((t) => { t.type === 'income' ? (income += +t.amount) : (expense += +t.amount); });
  return { income, expense, net: income - expense };
}

function byCategory(txs) {
  const map = {};
  txs.filter((t) => t.type === 'expense').forEach((t) => {
    map[t.category] = (map[t.category] || 0) + +t.amount;
  });
  return Object.entries(map).sort((a, b) => b[1] - a[1]);
}

function byMonth(txs) {
  const map = {}; // 'YYYY-MM' -> {in,out}
  txs.forEach((t) => {
    const d = new Date(t.date);
    const k = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, '0')}`;
    if (!map[k]) map[k] = { in: 0, out: 0, y: d.getFullYear(), m: d.getMonth() };
    t.type === 'income' ? (map[k].in += +t.amount) : (map[k].out += +t.amount);
  });
  return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0])).map(([, v]) => v);
}

export function renderReports(range = currentRange) {
  currentRange = range;
  const txs = filterByRange(range);
  const { income, expense, net } = computeTotals(txs);
  document.getElementById('repIncome').textContent = money(income);
  document.getElementById('repExpense').textContent = money(expense);
  document.getElementById('repNet').textContent = money(net);

  const isDark = matchMedia('(prefers-color-scheme:dark)').matches &&
                 document.body.dataset.theme === 'auto' ||
                 document.body.dataset.theme === 'dark';
  const gridColor = isDark ? 'rgba(148,163,184,.15)' : 'rgba(100,116,139,.15)';
  const textColor = isDark ? '#94a3b8' : '#64748b';

  // --- Rosca por categoría ---
  const cats = byCategory(txs);
  if (catChart) catChart.destroy();
  const cctx = document.getElementById('catChart');
  if (cats.length) {
    catChart = new Chart(cctx, {
      type: 'doughnut',
      data: {
        labels: cats.map((c) => c[0]),
        datasets: [{ data: cats.map((c) => c[1]), backgroundColor: PALETTE, borderWidth: 0 }],
      },
      options: {
        responsive: true, cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { color: textColor, font: { size: 11 }, padding: 10 } },
          tooltip: { callbacks: { label: (c) => `${c.label}: ${money(c.raw)}` } },
        },
      },
    });
  } else {
    cctx.getContext('2d').clearRect(0, 0, cctx.width, cctx.height);
  }

  // --- Barras evolución ---
  const months = byMonth(txs);
  if (evoChart) evoChart.destroy();
  const ectx = document.getElementById('evoChart');
  evoChart = new Chart(ectx, {
    type: 'bar',
    data: {
      labels: months.map((v) => `${MONTHS[v.m].slice(0, 3)} ${String(v.y).slice(2)}`),
      datasets: [
        { label: 'Ingresos', data: months.map((v) => v.in), backgroundColor: '#16a34a', borderRadius: 5 },
        { label: 'Egresos', data: months.map((v) => v.out), backgroundColor: '#dc2626', borderRadius: 5 },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: textColor, font: { size: 11 } } },
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${money(c.raw)}` } } },
      scales: {
        x: { ticks: { color: textColor }, grid: { display: false } },
        y: { ticks: { color: textColor, callback: (v) => money(v) }, grid: { color: gridColor } },
      },
    },
  });
}
