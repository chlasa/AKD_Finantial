/* ============ shopping.js — listas de compras dinámicas ============ */
import { Store } from './store.js';
import { money, uid, toast } from './helpers.js';

let onConvertToExpense = () => {};

export function initShopping({ onConvert }) {
  onConvertToExpense = onConvert;
}

export function renderLists() {
  const cont = document.getElementById('listsContainer');
  const empty = document.getElementById('listEmpty');
  cont.innerHTML = '';
  const lists = Store.lists.filter((l) => !l.completed);
  empty.classList.toggle('hidden', lists.length > 0);

  lists.forEach((list) => cont.appendChild(buildList(list)));
}

function buildList(list) {
  const wrap = document.createElement('div');
  wrap.className = 'shop-list';
  const bought = list.items.filter((i) => i.done).length;
  const total = list.items.reduce((s, i) => s + (i.done ? (+i.price || 0) : 0), 0);

  wrap.innerHTML = `
    <div class="shop-head">
      <div><h3>${escapeHtml(list.name)}</h3>
        <span class="prog">${bought}/${list.items.length} comprados</span></div>
      <button class="icon-btn del-list" title="Eliminar lista" style="background:var(--surface);color:var(--red)">🗑️</button>
    </div>
    <ul class="shop-items"></ul>
    <div class="shop-add">
      <input class="input add-name" placeholder="Artículo" />
      <input class="input add-qty compact" style="width:60px" placeholder="Cant." type="number" min="1" value="1" />
      <button class="btn small add-btn">+</button>
    </div>
    <div class="shop-foot">
      <div>Gastado: <span class="shop-total">${money(total)}</span></div>
      <button class="btn primary small check-general">✓ Check General</button>
    </div>`;

  const ul = wrap.querySelector('.shop-items');
  list.items.forEach((item) => ul.appendChild(buildItem(list, item, wrap)));

  // Eliminar lista
  wrap.querySelector('.del-list').addEventListener('click', async () => {
    if (confirm(`¿Eliminar la lista "${list.name}"?`)) {
      await Store.deleteList(list.id); renderLists();
    }
  });

  // Agregar artículo
  const addBtn = wrap.querySelector('.add-btn');
  const nameI = wrap.querySelector('.add-name');
  const qtyI = wrap.querySelector('.add-qty');
  const add = async () => {
    const name = nameI.value.trim();
    if (!name) return;
    list.items.push({ id: uid(), name, qty: +qtyI.value || 1, price: null, done: false });
    await Store.persistList(list);
    renderLists();
  };
  addBtn.addEventListener('click', add);
  nameI.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });

  // Check general
  wrap.querySelector('.check-general').addEventListener('click', () => checkGeneral(list));

  return wrap;
}

function buildItem(list, item, wrap) {
  const li = document.createElement('li');
  li.className = 'shop-item' + (item.done ? ' done' : '');
  li.innerHTML = `
    <input type="checkbox" class="si-check" ${item.done ? 'checked' : ''} />
    <div class="si-body">
      <div class="si-name">${escapeHtml(item.name)}</div>
      <div class="si-qty">Cant: ${item.qty}</div>
    </div>
    <div class="si-price"><input class="input" type="number" inputmode="decimal" placeholder="$" value="${item.price ?? ''}" /></div>
    <button class="si-del" title="Quitar">✕</button>`;

  const check = li.querySelector('.si-check');
  const priceI = li.querySelector('.si-price input');

  check.addEventListener('change', async () => {
    item.done = check.checked;
    await Store.persistList(list);
    renderLists();
  });
  priceI.addEventListener('change', async () => {
    item.price = priceI.value === '' ? null : +priceI.value;
    await Store.persistList(list);
    // actualiza total sin re-render completo
    const total = list.items.reduce((s, i) => s + (i.done ? (+i.price || 0) : 0), 0);
    wrap.querySelector('.shop-total').textContent = money(total);
  });
  li.querySelector('.si-del').addEventListener('click', async () => {
    list.items = list.items.filter((i) => i.id !== item.id);
    await Store.persistList(list);
    renderLists();
  });
  return li;
}

/* ---- Check General: marca todo y convierte en gasto ---- */
async function checkGeneral(list) {
  const sum = list.items.reduce((s, i) => s + (+i.price || 0), 0);
  const suggested = sum > 0 ? sum : '';
  const input = prompt(
    `Check General de "${list.name}".\nIngresá el importe TOTAL gastado:`,
    suggested
  );
  if (input === null) return;
  const total = parseFloat(input);
  if (isNaN(total) || total < 0) { toast('Importe inválido', 'error'); return; }

  // Marca todos como comprados
  list.items.forEach((i) => (i.done = true));
  list.completed = true;
  await Store.persistList(list);

  // Convierte en gasto (categoría Supermercado)
  await onConvertToExpense({
    type: 'expense',
    category: 'Supermercado',
    amount: total,
    detail: `Lista: ${list.name} (${list.items.length} art.)`,
    date: new Date().toISOString(),
  });

  toast('Lista convertida en gasto ✅', 'success');
  renderLists();
}

function escapeHtml(s = '') {
  return s.replace(/[&<>"]/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
}
