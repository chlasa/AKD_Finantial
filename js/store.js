/* ============ store.js — estado central y CRUD de negocio ============ */
import { DB } from './db.js';
import { uid } from './helpers.js';

const DEFAULT_CATS = ['Servicios','Supermercado','Compras','Viajes','Ropa','Ocio',
  'Comida','Préstamos','Salud','Transporte','Educación','Hogar','Sueldo','Otros'];

export const Store = {
  transactions: [],
  dues: [],
  lists: [],
  categories: [...DEFAULT_CATS],

  async init() {
    [this.transactions, this.dues, this.lists] = await Promise.all([
      DB.getAll('transactions'), DB.getAll('dues'), DB.getAll('lists'),
    ]);
    this.categories = (await DB.getMeta('categories')) || [...DEFAULT_CATS];
    this._sort();
  },

  _sort() {
    this.transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
    this.dues.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  },

  /* ---------- Transacciones ---------- */
  async saveTx(data) {
    const now = new Date().toISOString();
    let tx;
    if (data.id) {
      tx = this.transactions.find((t) => t.id === data.id);
      Object.assign(tx, data, { updatedAt: now });
    } else {
      tx = { id: uid(), createdAt: now, updatedAt: now, ...data };
      this.transactions.push(tx);
    }
    await DB.put('transactions', tx);
    this._sort();
    return tx;
  },
  async deleteTx(id) {
    this.transactions = this.transactions.filter((t) => t.id !== id);
    await DB.delete('transactions', id);
  },

  /* ---------- Vencimientos ---------- */
  async saveDue(data) {
    const now = new Date().toISOString();
    let d;
    if (data.id) {
      d = this.dues.find((x) => x.id === data.id);
      Object.assign(d, data, { updatedAt: now });
    } else {
      d = { id: uid(), paid: false, createdAt: now, updatedAt: now, ...data };
      this.dues.push(d);
    }
    await DB.put('dues', d);
    this._sort();
    return d;
  },
  async deleteDue(id) {
    this.dues = this.dues.filter((d) => d.id !== id);
    await DB.delete('dues', id);
  },
  async toggleDuePaid(id) {
    const d = this.dues.find((x) => x.id === id);
    if (d) { d.paid = !d.paid; d.updatedAt = new Date().toISOString(); await DB.put('dues', d); }
    return d;
  },

  /* ---------- Listas de compras ---------- */
  async saveList(data) {
    const now = new Date().toISOString();
    let l;
    if (data.id) {
      l = this.lists.find((x) => x.id === data.id);
      Object.assign(l, data, { updatedAt: now });
    } else {
      l = { id: uid(), items: [], completed: false, createdAt: now, updatedAt: now, ...data };
      this.lists.push(l);
    }
    await DB.put('lists', l);
    return l;
  },
  async deleteList(id) {
    this.lists = this.lists.filter((l) => l.id !== id);
    await DB.delete('lists', id);
  },
  async persistList(l) {
    l.updatedAt = new Date().toISOString();
    await DB.put('lists', l);
  },

  /* ---------- Categorías ---------- */
  async addCategory(name) {
    if (!name || this.categories.includes(name)) return;
    this.categories.push(name);
    await DB.setMeta('categories', this.categories);
  },
  async removeCategory(name) {
    this.categories = this.categories.filter((c) => c !== name);
    await DB.setMeta('categories', this.categories);
  },
};
