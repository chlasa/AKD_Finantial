/* ================= app.js — orquestador principal ================= */
import { DB } from './db.js';
import { Store } from './store.js';
import { Sync } from './sync.js';
import { compressImage } from './image.js';
import {
  money, nowLocalInput, todayISO, daysUntil, catIcon, shortDate,
  toast, debounce,
} from './helpers.js';
import {
  initExpenses, renderTxList, renderCatChips, renderRecent, setFilter,
} from './expenses.js';
import {
  initCalendar, renderCalendar, shiftMonth, monthDueTotal, upcomingDues,
} from './calendar.js';
import { initShopping, renderLists } from './shopping.js';
import { computeTotals, renderReports } from './reports.js';

const $ = (id) => document.getElementById(id);
let currentReceipt = null; // dataURL temporal en el modal

/* ---------------- Navegación ---------------- */
function switchView(name) {
  document.querySelectorAll('.view').forEach((v) => v.classList.add('hidden'));
  $(`view-${name}`).classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach((n) =>
    n.classList.toggle('active', n.dataset.nav === name));
  window.scrollTo(0, 0);
  if (name === 'dashboard') renderDashboard();
  if (name === 'expenses') { renderCatChips(); renderTxList(); }
  if (name === 'calendar') renderCalendar();
  if (name === 'shopping') renderLists();
  if (name === 'reports') renderReports();
}

/* ---------------- Dashboard ---------------- */
function renderDashboard() {
  const now = new Date();
  const monthTx = Store.transactions.filter((t) => {
    const d = new Date(t.date);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
  const { income, expense, net } = computeTotals(monthTx);
  $('dashBalance').textContent = money(net);
  $('dashIncome').textContent = money(income);
  $('dashExpense').textContent = money(expense);
  $('dashCount').textContent = monthTx.length;

  const due = monthDueTotal();
  const dueCount = Store.dues.filter((d) => {
    const dt = new Date(d.dueDate);
    return !d.paid && dt.getFullYear() === now.getFullYear() && dt.getMonth() === now.getMonth();
  }).length;
  $('dashDue').textContent = money(due);
  $('dashDueCount').textContent = `${dueCount} vencimiento(s)`;

  // Próximos vencimientos
  const up = upcomingDues(4);
  $('dashUpcoming').innerHTML = up.length ? up.map((d) => {
    const days = daysUntil(d.dueDate);
    return `<li class="due-item ${days <= 3 ? 'soon' : ''}" data-due="${d.id}">
      <div class="due-date-badge"><div class="d">${new Date(d.dueDate).getDate()}</div>
        <div class="m">${shortDate(d.dueDate).split(' ')[1]}</div></div>
      <div class="due-body"><div class="due-name">${d.name}</div>
        <div class="due-meta">${days < 0 ? 'Vencido' : days === 0 ? 'Hoy' : `En ${days}d`}</div></div>
      <div class="due-amount">${money(d.amount)}</div></li>`;
  }).join('') : '<li class="empty-hint">Sin vencimientos próximos 🎉</li>';
  $('dashUpcoming').querySelectorAll('[data-due]').forEach((li) =>
    li.addEventListener('click', () => openDueModal(li.dataset.due)));

  renderRecent(6);
}

/* ---------------- Modal Movimiento ---------------- */
function openTxModal(id = null) {
  const form = $('txForm');
  form.reset();
  currentReceipt = null;
  $('txReceiptPreview').classList.add('hidden');
  $('txReceiptPreview').innerHTML = '';
  fillCategorySelect();

  if (id) {
    const t = Store.transactions.find((x) => x.id === id);
    if (!t) return;
    $('txModalTitle').textContent = 'Editar movimiento';
    $('txId').value = t.id;
    setType(t.type);
    $('txDate').value = new Date(t.date).toISOString().slice(0, 16);
    $('txCategory').value = t.category;
    $('txAmount').value = t.amount;
    $('txDetail').value = t.detail || '';
    $('txDelete').classList.remove('hidden');
    if (t.receipt || t.receiptUrl) {
      currentReceipt = t.receipt || null;
      showReceiptPreview(t.receipt || t.receiptUrl);
    }
  } else {
    $('txModalTitle').textContent = 'Nuevo movimiento';
    $('txId').value = '';
    setType('expense');
    $('txDate').value = nowLocalInput();
    $('txDelete').classList.add('hidden');
  }
  showModal('txModal');
}

function setType(type) {
  document.querySelectorAll('.tt-btn').forEach((b) =>
    b.classList.toggle('active', b.dataset.type === type));
}
function currentType() {
  return document.querySelector('.tt-btn.active').dataset.type;
}

function fillCategorySelect() {
  $('txCategory').innerHTML = Store.categories
    .map((c) => `<option value="${c}">${catIcon(c)} ${c}</option>`).join('');
}

function showReceiptPreview(src) {
  const box = $('txReceiptPreview');
  box.innerHTML = `<img src="${src}" alt="comprobante" /><button type="button" class="rm">✕</button>`;
  box.classList.remove('hidden');
  box.querySelector('.rm').addEventListener('click', () => {
    currentReceipt = null; box.classList.add('hidden'); box.innerHTML = '';
  });
}

async function saveTxFromForm(e) {
  e.preventDefault();
  const amount = parseFloat($('txAmount').value);
  if (isNaN(amount) || amount <= 0) { toast('Ingresá un importe válido', 'error'); return; }
  const data = {
    type: currentType(),
    date: new Date($('txDate').value).toISOString(),
    category: $('txCategory').value,
    amount: amount,
    detail: $('txDetail').value.trim(),
    receipt: currentReceipt || '',
  };
  const id = $('txId').value;
  if (id) data.id = id;
  await Store.saveTx(data);
  closeModal();
  toast(id ? 'Movimiento actualizado ✅' : 'Movimiento guardado ✅', 'success');
  switchView('expenses');
  queueSync();
}

/* ---------------- Modal Vencimiento ---------------- */
function openDueModal(id = null) {
  $('dueForm').reset();
  if (id) {
    const d = Store.dues.find((x) => x.id === id);
    if (!d) return;
    $('dueModalTitle').textContent = 'Editar vencimiento';
    $('dueId').value = d.id;
    $('dueName').value = d.name;
    $('dueAmount').value = d.amount;
    $('dueDate').value = new Date(d.dueDate).toISOString().slice(0, 10);
    $('dueClose').value = d.closeDate ? new Date(d.closeDate).toISOString().slice(0, 10) : '';
    $('dueAlert').checked = !!d.alert;
    $('dueDelete').classList.remove('hidden');
  } else {
    $('dueModalTitle').textContent = 'Nuevo vencimiento';
    $('dueId').value = '';
    $('dueDate').value = todayISO();
    $('dueDelete').classList.add('hidden');
  }
  showModal('dueModal');
}

async function saveDueFromForm(e) {
  e.preventDefault();
  const data = {
    name: $('dueName').value.trim(),
    amount: parseFloat($('dueAmount').value) || 0,
    dueDate: new Date($('dueDate').value).toISOString(),
    closeDate: $('dueClose').value ? new Date($('dueClose').value).toISOString() : '',
    alert: $('dueAlert').checked,
  };
  const id = $('dueId').value;
  if (id) data.id = id;
  await Store.saveDue(data);
  closeModal();
  toast('Vencimiento guardado ✅', 'success');
  switchView('calendar');
  queueSync();
  scheduleNotifications();
}

/* ---------------- Modal Lista ---------------- */
async function saveListFromForm(e) {
  e.preventDefault();
  const name = $('listName').value.trim();
  if (!name) return;
  await Store.saveList({ name });
  closeModal();
  toast('Lista creada ✅', 'success');
  switchView('shopping');
}

/* ---------------- Modales genéricos ---------------- */
function showModal(id) {
  $('modalBackdrop').classList.remove('hidden');
  $(id).classList.remove('hidden');
}
function closeModal() {
  $('modalBackdrop').classList.add('hidden');
  document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'));
}

/* ---------------- Tema ---------------- */
async function initTheme() {
  const saved = await DB.getMeta('theme', 'auto');
  document.body.dataset.theme = saved;
}
async function toggleTheme() {
  const order = ['auto', 'light', 'dark'];
  const cur = document.body.dataset.theme;
  const next = order[(order.indexOf(cur) + 1) % order.length];
  document.body.dataset.theme = next;
  await DB.setMeta('theme', next);
  toast(`Tema: ${next === 'auto' ? 'automático' : next === 'light' ? 'claro' : 'oscuro'}`);
}

/* ---------------- Configuración / Sync ---------------- */
async function openSettings() {
  const cfg = await Sync.loadConfig();
  $('cfgApiUrl').value = cfg.apiUrl || '';
  $('cfgToken').value = cfg.token || '';
  renderCfgCats();
  updateSyncBadge();
  showModal('settingsModal');
}

function renderCfgCats() {
  $('cfgCats').innerHTML = Store.categories.map((c) =>
    `<div class="chip active" data-cat="${c}">${catIcon(c)} ${c} <span style="margin-left:6px">✕</span></div>`
  ).join('');
  $('cfgCats').querySelectorAll('.chip').forEach((ch) =>
    ch.addEventListener('click', async () => {
      await Store.removeCategory(ch.dataset.cat);
      renderCfgCats(); renderCatChips();
    }));
}

function updateSyncBadge() {
  const el = $('syncStatus');
  const txt = $('syncText');
  if (!Sync.configured()) { el.className = 'sync-status'; txt.textContent = 'Local'; return; }
  if (!navigator.onLine) { el.className = 'sync-status error'; txt.textContent = 'Sin conexión'; return; }
  el.className = 'sync-status online'; txt.textContent = 'Sync ON';
}

const queueSync = debounce(async () => {
  if (Sync.configured() && navigator.onLine) {
    try { await Sync.push(); updateSyncBadge(); } catch (_) { updateSyncBadge(); }
  }
}, 4000);

async function doFullSync() {
  if (!Sync.configured()) { toast('Configurá la URL y el token primero', 'error'); return; }
  toast('Sincronizando…');
  try {
    await Sync.fullSync();
    await Store.init();
    refreshAll();
    updateSyncBadge();
    toast('Sincronizado ✅', 'success');
  } catch (err) {
    updateSyncBadge();
    toast('Error de sync: ' + err.message, 'error');
  }
}

/* ---------------- Notificaciones de vencimientos ---------------- */
async function scheduleNotifications() {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch (_) {}
  }
  if (Notification.permission !== 'granted') return;
  const soon = Store.dues.filter((d) => d.alert && !d.paid && daysUntil(d.dueDate) >= 0 && daysUntil(d.dueDate) <= 3);
  const lastNotif = await DB.getMeta('lastNotifDate', '');
  const today = todayISO();
  if (soon.length && lastNotif !== today) {
    const total = soon.reduce((s, d) => s + +d.amount, 0);
    new Notification('Finantia · Vencimientos próximos', {
      body: `${soon.length} servicio(s) por ${money(total)} vencen en los próximos días.`,
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
    });
    await DB.setMeta('lastNotifDate', today);
  }
}

/* ---------------- Export / Import ---------------- */
async function exportJSON() {
  const data = {
    exportedAt: new Date().toISOString(),
    transactions: Store.transactions, dues: Store.dues,
    lists: Store.lists, categories: Store.categories,
  };
  download(`finantia_backup_${todayISO()}.json`, JSON.stringify(data, null, 2), 'application/json');
}
async function exportCSV() {
  const rows = [['id','fecha','tipo','categoria','detalle','importe','comprobante']];
  Store.transactions.forEach((t) => rows.push([
    t.id, t.date, t.type, t.category, (t.detail || '').replace(/"/g, "'"),
    t.type === 'income' ? t.amount : -t.amount, t.receiptUrl || '',
  ]));
  const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
  download(`finantia_movimientos_${todayISO()}.csv`, csv, 'text/csv');
}
function download(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  URL.revokeObjectURL(a.href);
  toast('Archivo descargado ✅', 'success');
}
async function importJSON(file) {
  const text = await file.text();
  try {
    const d = JSON.parse(text);
    if (d.transactions) await DB.bulkPut('transactions', d.transactions);
    if (d.dues) await DB.bulkPut('dues', d.dues);
    if (d.lists) await DB.bulkPut('lists', d.lists);
    if (d.categories) await DB.setMeta('categories', d.categories);
    await Store.init();
    refreshAll();
    toast('Datos importados ✅', 'success');
  } catch (e) { toast('Archivo inválido', 'error'); }
}

/* ---------------- Refresh global ---------------- */
function refreshAll() {
  renderDashboard(); renderCatChips(); renderTxList();
  renderCalendar(); renderLists();
}

/* ---------------- Eventos ---------------- */
function wireEvents() {
  // Nav
  document.querySelectorAll('.nav-item[data-nav]').forEach((n) =>
    n.addEventListener('click', () => switchView(n.dataset.nav)));
  document.querySelectorAll('[data-goto]').forEach((b) =>
    b.addEventListener('click', () => switchView(b.dataset.goto)));

  // FAB
  $('fab').addEventListener('click', () => openTxModal());

  // Header
  $('themeToggle').addEventListener('click', toggleTheme);
  $('openSettings').addEventListener('click', openSettings);

  // Modales cerrar
  $('modalBackdrop').addEventListener('click', closeModal);
  document.querySelectorAll('[data-close]').forEach((b) =>
    b.addEventListener('click', closeModal));

  // Tipo toggle
  document.querySelectorAll('.tt-btn').forEach((b) =>
    b.addEventListener('click', () => setType(b.dataset.type)));

  // Forms
  $('txForm').addEventListener('submit', saveTxFromForm);
  $('dueForm').addEventListener('submit', saveDueFromForm);
  $('listForm').addEventListener('submit', saveListFromForm);

  // Delete buttons
  $('txDelete').addEventListener('click', async () => {
    const id = $('txId').value;
    if (id && confirm('¿Eliminar este movimiento?')) {
      await Store.deleteTx(id); closeModal(); switchView('expenses'); toast('Eliminado', 'success'); queueSync();
    }
  });
  $('dueDelete').addEventListener('click', async () => {
    const id = $('dueId').value;
    if (id && confirm('¿Eliminar este vencimiento?')) {
      await Store.deleteDue(id); closeModal(); switchView('calendar'); toast('Eliminado', 'success'); queueSync();
    }
  });

  // Comprobante
  $('txReceiptBtn').addEventListener('click', () => $('txReceipt').click());
  $('txReceipt').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    toast('Optimizando imagen…');
    try {
      const { dataUrl, size } = await compressImage(file);
      currentReceipt = dataUrl;
      showReceiptPreview(dataUrl);
      toast(`Comprobante listo (${Math.round(size / 1024)} KB)`, 'success');
    } catch (_) { toast('No se pudo procesar la imagen', 'error'); }
  });

  // Filtros movimientos
  $('txSearch').addEventListener('input', debounce((e) => setFilter({ text: e.target.value }), 250));
  $('txTypeFilter').addEventListener('change', (e) => setFilter({ type: e.target.value }));

  // Calendario
  $('calPrev').addEventListener('click', () => shiftMonth(-1));
  $('calNext').addEventListener('click', () => shiftMonth(1));
  $('addDueBtn').addEventListener('click', () => openDueModal());

  // Listas
  $('addListBtn').addEventListener('click', () => { $('listForm').reset(); $('listId').value=''; showModal('listModal'); });

  // Reportes
  document.querySelectorAll('#rangeTabs button').forEach((b) =>
    b.addEventListener('click', () => {
      document.querySelectorAll('#rangeTabs button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      renderReports(b.dataset.range);
    }));

  // Settings acciones
  $('cfgSave').addEventListener('click', async () => {
    await Sync.saveConfig({ apiUrl: $('cfgApiUrl').value.trim(), token: $('cfgToken').value.trim() });
    updateSyncBadge(); toast('Configuración guardada ✅', 'success');
  });
  $('cfgTest').addEventListener('click', async () => {
    await Sync.saveConfig({ apiUrl: $('cfgApiUrl').value.trim(), token: $('cfgToken').value.trim() });
    toast('Probando…');
    try { const m = await Sync.test(); toast('Conexión OK: ' + m, 'success'); updateSyncBadge(); }
    catch (e) { toast('Falló: ' + e.message, 'error'); }
  });
  $('btnSyncNow').addEventListener('click', doFullSync);
  $('cfgAddCat').addEventListener('click', async () => {
    const v = $('cfgNewCat').value.trim();
    if (v) { await Store.addCategory(v); $('cfgNewCat').value = ''; renderCfgCats(); renderCatChips(); }
  });
  $('btnExportJson').addEventListener('click', exportJSON);
  $('btnExportCsv').addEventListener('click', exportCSV);
  $('importFile').addEventListener('change', (e) => e.target.files[0] && importJSON(e.target.files[0]));
  $('btnWipe').addEventListener('click', async () => {
    if (confirm('⚠️ Esto borra TODOS los datos locales. ¿Continuar?')) {
      await DB.wipe(); await Store.init(); refreshAll(); closeModal(); toast('Datos borrados', 'success');
    }
  });

  // Online/offline
  window.addEventListener('online', () => { updateSyncBadge(); queueSync(); });
  window.addEventListener('offline', updateSyncBadge);

  // Deep-link (shortcuts del manifest)
  const params = new URLSearchParams(location.search);
  if (params.get('action') === 'quick-expense') setTimeout(() => openTxModal(), 300);
  if (params.get('tab')) setTimeout(() => switchView(params.get('tab')), 100);
}

/* ---------------- Init ---------------- */
async function init() {
  await initTheme();
  await Store.init();
  await Sync.loadConfig();

  initExpenses({ onEditTx: openTxModal });
  initCalendar({ onEditDue: (d) => openDueModal(d.id) });
  initShopping({ onConvert: async (tx) => { await Store.saveTx(tx); renderDashboard(); queueSync(); } });

  wireEvents();
  switchView('dashboard');
  updateSyncBadge();
  scheduleNotifications();

  // Sync inicial en background
  if (Sync.configured() && navigator.onLine) {
    Sync.pull().then(() => { Store.init().then(refreshAll); }).catch(() => {});
  }

  // Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('service-worker.js').catch(() => {});
  }
}

// Exponer para debugging opcional
window.Finantia = { Store, Sync, DB };

document.addEventListener('DOMContentLoaded', init);
