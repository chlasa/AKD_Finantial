/* ============ helpers.js — utilidades comunes ============ */

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Formato de moneda es-AR
const fmt = new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2,
});
export const money = (n) => fmt.format(Number(n) || 0);

// Fechas ------------------------------------------------------
export const todayISO = () => new Date().toISOString().slice(0, 10);
export const nowLocalInput = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};
export const dateFromInput = (v) => new Date(v);
export const ymd = (d) => new Date(d).toISOString().slice(0, 10);

export const MONTHS = ['Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
export const DOW = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];

export const monthLabel = (y, m) => `${MONTHS[m]} ${y}`;

export const daysUntil = (dateStr) => {
  const t = new Date(); t.setHours(0,0,0,0);
  const d = new Date(dateStr); d.setHours(0,0,0,0);
  return Math.round((d - t) / 86400000);
};

export const shortDate = (dateStr) => {
  const d = new Date(dateStr);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0,3)}`;
};
export const shortDateTime = (dateStr) => {
  const d = new Date(dateStr);
  return `${d.getDate()}/${d.getMonth()+1} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
};

// Rango temporal para reportes -------------------------------
export function rangeStart(range, ref = new Date()) {
  const d = new Date(ref);
  switch (range) {
    case 'month':    return new Date(d.getFullYear(), d.getMonth(), 1);
    case 'bimonth':  return new Date(d.getFullYear(), d.getMonth() - 1, 1);
    case 'semester': return new Date(d.getFullYear(), d.getMonth() - 5, 1);
    case 'year':     return new Date(d.getFullYear(), 0, 1);
    case 'all':      return new Date(2000, 0, 1);
    default:         return new Date(d.getFullYear(), d.getMonth(), 1);
  }
}

// Iconos por categoría ---------------------------------------
export const CAT_ICON = {
  'Servicios':'💡','Supermercado':'🛒','Compras':'🛍️','Viajes':'✈️','Ropa':'👕',
  'Ocio':'🎬','Comida':'🍔','Préstamos':'🏦','Salud':'💊','Transporte':'🚕',
  'Educación':'📚','Hogar':'🏠','Sueldo':'💰','Ingreso':'💵','Otros':'📦',
};
export const catIcon = (c) => CAT_ICON[c] || '📦';

// Toast -------------------------------------------------------
let toastTimer;
export function toast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
}

export const debounce = (fn, ms = 300) => {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};
