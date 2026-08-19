/* ============ sync.js — sincronización con Google Sheets ============ */
/* Se comunica con el Web App de Google Apps Script (backend/Code.gs). */
/* Estrategia: offline-first. Los datos viven en IndexedDB y se        */
/* empujan/traen del Sheet cuando hay conexión y config cargada.       */

import { DB } from './db.js';
import { dataUrlToBase64 } from './image.js';

export const Sync = {
  cfg: { apiUrl: '', token: '' },
  online: navigator.onLine,

  async loadConfig() {
    this.cfg = (await DB.getMeta('syncCfg')) || { apiUrl: '', token: '' };
    return this.cfg;
  },
  async saveConfig(cfg) {
    this.cfg = cfg;
    await DB.setMeta('syncCfg', cfg);
  },
  configured() {
    return !!(this.cfg.apiUrl && this.cfg.token);
  },

  async _call(action, payload = {}) {
    if (!this.configured()) throw new Error('Sincronización no configurada');
    const url = this.cfg.apiUrl;
    const body = JSON.stringify({ action, token: this.cfg.token, ...payload });
    // text/plain evita el preflight CORS con Apps Script
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Error del servidor');
    return json;
  },

  async test() {
    const r = await this._call('ping');
    return r.message || 'OK';
  },

  // Sube un comprobante (base64) a Drive y devuelve su URL
  async uploadReceipt(dataUrl, name) {
    if (!dataUrl || !this.configured()) return '';
    const r = await this._call('uploadImage', {
      base64: dataUrlToBase64(dataUrl),
      name: name || 'comprobante.jpg',
      mime: 'image/jpeg',
    });
    return r.url || '';
  },

  /* ---- PUSH: envía cambios pendientes al Sheet ---- */
  async push() {
    const [txs, dues, lists] = await Promise.all([
      DB.getAll('transactions'), DB.getAll('dues'), DB.getAll('lists'),
    ]);
    // Subir comprobantes que todavía sean dataURL (locales)
    for (const t of txs) {
      if (t.receipt && t.receipt.startsWith('data:') && this.configured()) {
        try {
          const url = await this.uploadReceipt(t.receipt, `ticket_${t.id}.jpg`);
          if (url) { t.receiptUrl = url; t.receipt = ''; await DB.put('transactions', t); }
        } catch (_) { /* se reintenta luego */ }
      }
    }
    await this._call('push', {
      transactions: txs.map(this._txRow),
      dues: dues.map(this._dueRow),
      lists: lists.map((l) => ({ ...l, items: JSON.stringify(l.items || []) })),
    });
    await DB.setMeta('lastSync', new Date().toISOString());
  },

  /* ---- PULL: trae datos del Sheet y hace merge por id/updatedAt ---- */
  async pull() {
    const r = await this._call('pull');
    const merge = async (store, incoming, parse) => {
      const local = await DB.getAll(store);
      const map = new Map(local.map((o) => [o.id, o]));
      (incoming || []).forEach((row) => {
        const obj = parse ? parse(row) : row;
        const cur = map.get(obj.id);
        if (!cur || (obj.updatedAt || '') >= (cur.updatedAt || '')) map.set(obj.id, obj);
      });
      await DB.bulkPut(store, [...map.values()]);
    };
    await merge('transactions', r.transactions);
    await merge('dues', r.dues);
    await merge('lists', r.lists, (row) => ({
      ...row, items: typeof row.items === 'string' ? JSON.parse(row.items || '[]') : (row.items || []),
    }));
  },

  async fullSync() {
    await this.push();
    await this.pull();
    return await DB.getMeta('lastSync');
  },

  _txRow(t) {
    return {
      id: t.id, date: t.date, type: t.type, category: t.category,
      detail: t.detail || '', amount: t.amount,
      receiptUrl: t.receiptUrl || '', updatedAt: t.updatedAt || '',
    };
  },
  _dueRow(d) {
    return {
      id: d.id, name: d.name, amount: d.amount, dueDate: d.dueDate,
      closeDate: d.closeDate || '', alert: d.alert ? 1 : 0,
      paid: d.paid ? 1 : 0, updatedAt: d.updatedAt || '',
    };
  },
};
