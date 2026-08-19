/* ============ expenses.js — render de movimientos ============ */
import { Store } from './store.js';
import { money, catIcon, shortDateTime } from './helpers.js';

let onEdit = () => {};
let filter = { text: '', type: '', category: '' };

export function initExpenses({ onEditTx }) { onEdit = onEditTx; }

export function setFilter(part) { Object.assign(filter, part); renderTxList(); }
export function getFilter() { return filter; }

function apply(txs) {
  return txs.filter((t) => {
    if (filter.type && t.type !== filter.type) return false;
    if (filter.category && t.category !== filter.category) return false;
    if (filter.text) {
      const q = filter.text.toLowerCase();
      if (!(`${t.detail || ''} ${t.category}`.toLowerCase().includes(q))) return false;
    }
    return true;
  });
}

export function txItemHTML(t) {
  const sign = t.type === 'income' ? '+' : '−';
  const cls = t.type === 'income' ? 'in' : 'out';
  const clip = (t.receipt || t.receiptUrl) ? '<span class="tx-clip">📎</span>' : '';
  return `
    <li class="tx-item" data-id="${t.id}">
      <div class="tx-icon">${catIcon(t.category)}</div>
      <div class="tx-body">
        <div class="tx-cat">${escapeHtml(t.category)}</div>
        <div class="tx-detail">${escapeHtml(t.detail || '—')}</div>
      </div>
      <div class="tx-right">
        <div class="tx-amount ${cls}">${sign} ${money(t.amount)}</div>
        <div class="tx-date">${shortDateTime(t.date)} ${clip}</div>
      </div>
    </li>`;
}

export function renderTxList() {
  const ul = document.getElementById('txList');
  const empty = document.getElementById('txEmpty');
  const txs = apply(Store.transactions);
  empty.classList.toggle('hidden', txs.length > 0);
  ul.innerHTML = txs.map(txItemHTML).join('');
  ul.querySelectorAll('.tx-item').forEach((li) =>
    li.addEventListener('click', () => onEdit(li.dataset.id)));
}

export function renderCatChips() {
  const box = document.getElementById('catChips');
  const cats = ['', ...Store.categories];
  box.innerHTML = cats.map((c) =>
    `<div class="chip ${filter.category === c ? 'active' : ''}" data-cat="${c}">${c || 'Todas'}</div>`
  ).join('');
  box.querySelectorAll('.chip').forEach((ch) =>
    ch.addEventListener('click', () => setFilter({ category: ch.dataset.cat })));
}

export function renderRecent(limit = 6) {
  const ul = document.getElementById('dashRecent');
  const txs = Store.transactions.slice(0, limit);
  ul.innerHTML = txs.length ? txs.map(txItemHTML).join('')
    : '<li class="empty-hint">Sin movimientos aún.</li>';
  ul.querySelectorAll('.tx-item').forEach((li) =>
    li.addEventListener('click', () => onEdit(li.dataset.id)));
}

function escapeHtml(s = '') {
  return s.replace(/[&<>"]/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
}
