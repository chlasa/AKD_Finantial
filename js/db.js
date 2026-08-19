/* ============ db.js — capa de persistencia (IndexedDB) ============ */
/* Almacena: transactions, dues, lists, meta. Offline-first.        */

const DB_NAME = 'finantia';
const DB_VERSION = 1;
const STORES = ['transactions', 'dues', 'lists', 'meta'];

let _db = null;

function open() {
  return new Promise((resolve, reject) => {
    if (_db) return resolve(_db);
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      STORES.forEach((s) => {
        if (!db.objectStoreNames.contains(s)) {
          db.createObjectStore(s, { keyPath: s === 'meta' ? 'key' : 'id' });
        }
      });
    };
    req.onsuccess = () => { _db = req.result; resolve(_db); };
    req.onerror = () => reject(req.error);
  });
}

function tx(store, mode = 'readonly') {
  return open().then((db) => db.transaction(store, mode).objectStore(store));
}

export const DB = {
  async getAll(store) {
    const s = await tx(store);
    return new Promise((res, rej) => {
      const r = s.getAll();
      r.onsuccess = () => res(r.result || []);
      r.onerror = () => rej(r.error);
    });
  },
  async put(store, obj) {
    const s = await tx(store, 'readwrite');
    return new Promise((res, rej) => {
      const r = s.put(obj);
      r.onsuccess = () => res(obj);
      r.onerror = () => rej(r.error);
    });
  },
  async bulkPut(store, arr) {
    const s = await tx(store, 'readwrite');
    return new Promise((res, rej) => {
      arr.forEach((o) => s.put(o));
      s.transaction.oncomplete = () => res(arr.length);
      s.transaction.onerror = () => rej(s.transaction.error);
    });
  },
  async delete(store, id) {
    const s = await tx(store, 'readwrite');
    return new Promise((res, rej) => {
      const r = s.delete(id);
      r.onsuccess = () => res(id);
      r.onerror = () => rej(r.error);
    });
  },
  async clear(store) {
    const s = await tx(store, 'readwrite');
    return new Promise((res, rej) => {
      const r = s.clear();
      r.onsuccess = () => res();
      r.onerror = () => rej(r.error);
    });
  },
  // Meta (key/value) --------------------------------------
  async getMeta(key, def = null) {
    const s = await tx('meta');
    return new Promise((res) => {
      const r = s.get(key);
      r.onsuccess = () => res(r.result ? r.result.value : def);
      r.onerror = () => res(def);
    });
  },
  async setMeta(key, value) {
    return this.put('meta', { key, value });
  },
  async wipe() {
    for (const s of STORES) await this.clear(s);
  },
};
