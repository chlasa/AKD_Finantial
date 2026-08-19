/* ============ calendar.js — almanaque y vencimientos ============ */
import { Store } from './store.js';
import { money, MONTHS, DOW, monthLabel, daysUntil, shortDate } from './helpers.js';

let viewYear, viewMonth;
let onDayClick = () => {};

export function initCalendar({ onEditDue }) {
  const now = new Date();
  viewYear = now.getFullYear();
  viewMonth = now.getMonth();
  onDayClick = onEditDue;
}

export function shiftMonth(delta) {
  viewMonth += delta;
  if (viewMonth < 0) { viewMonth = 11; viewYear--; }
  if (viewMonth > 11) { viewMonth = 0; viewYear++; }
  renderCalendar();
}

// Vencimientos del mes visible
function duesOfMonth() {
  return Store.dues.filter((d) => {
    const dt = new Date(d.dueDate);
    return dt.getFullYear() === viewYear && dt.getMonth() === viewMonth;
  });
}

export function monthDueTotal() {
  return duesOfMonth().filter((d) => !d.paid).reduce((s, d) => s + +d.amount, 0);
}

export function renderCalendar() {
  document.getElementById('calTitle').textContent = monthLabel(viewYear, viewMonth);
  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = '';

  DOW.forEach((d) => {
    const el = document.createElement('div');
    el.className = 'cal-dow'; el.textContent = d;
    grid.appendChild(el);
  });

  const first = new Date(viewYear, viewMonth, 1).getDay();
  const days = new Date(viewYear, viewMonth + 1, 0).getDate();
  const today = new Date();

  for (let i = 0; i < first; i++) {
    const e = document.createElement('div'); e.className = 'cal-day empty'; grid.appendChild(e);
  }

  const monthDues = duesOfMonth();
  for (let day = 1; day <= days; day++) {
    const cell = document.createElement('div');
    cell.className = 'cal-day';
    const isToday = today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === day;
    if (isToday) cell.classList.add('today');

    const dayDues = monthDues.filter((d) => new Date(d.dueDate).getDate() === day && !d.paid);
    const num = document.createElement('span'); num.textContent = day; cell.appendChild(num);

    if (dayDues.length) {
      cell.classList.add('has-due');
      const soon = dayDues.some((d) => daysUntil(d.dueDate) <= 3 && daysUntil(d.dueDate) >= 0);
      if (soon) cell.classList.add('due-soon');
      const dot = document.createElement('span'); dot.className = 'due-dot'; cell.appendChild(dot);
      const total = dayDues.reduce((s, d) => s + +d.amount, 0);
      cell.title = dayDues.map((d) => `${d.name}: ${money(d.amount)}`).join('\n') + `\nTotal: ${money(total)}`;
      cell.addEventListener('click', () => onDayClick(dayDues[0]));
    }
    grid.appendChild(cell);
  }

  document.getElementById('calMonthTotal').textContent = money(monthDueTotal());
  renderDueList();
}

export function renderDueList() {
  const ul = document.getElementById('dueList');
  const dues = duesOfMonth();
  ul.innerHTML = '';
  if (!dues.length) {
    ul.innerHTML = '<li class="empty-hint">Sin vencimientos este mes.</li>';
    return;
  }
  dues.forEach((d) => {
    const days = daysUntil(d.dueDate);
    const li = document.createElement('li');
    li.className = 'due-item' + (days >= 0 && days <= 3 && !d.paid ? ' soon' : '') + (d.paid ? ' paid' : '');
    const dt = new Date(d.dueDate);
    li.innerHTML = `
      <div class="due-date-badge"><div class="d">${dt.getDate()}</div><div class="m">${MONTHS[dt.getMonth()].slice(0,3)}</div></div>
      <div class="due-body">
        <div class="due-name">${escapeHtml(d.name)}
          ${d.alert ? '<span class="badge alert">🔔 alerta</span>' : ''}
          ${d.closeDate ? `<span class="badge">cierre ${shortDate(d.closeDate)}</span>` : ''}
        </div>
        <div class="due-meta">${d.paid ? '✅ Pagado' : (days < 0 ? `Venció hace ${-days}d` : days === 0 ? 'Vence hoy' : `En ${days} día(s)`)}</div>
      </div>
      <div class="due-amount">${money(d.amount)}</div>`;
    li.addEventListener('click', () => onDayClick(d));
    ul.appendChild(li);
  });
}

// Próximos vencimientos globales (para dashboard)
export function upcomingDues(limit = 4) {
  return Store.dues
    .filter((d) => !d.paid && daysUntil(d.dueDate) >= -2)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, limit);
}

function escapeHtml(s = '') {
  return s.replace(/[&<>"]/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
}
