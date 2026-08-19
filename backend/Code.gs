/*************************************************************************
 * FINANTIA — Backend Google Apps Script (Web App)
 * -----------------------------------------------------------------------
 * Actúa como API entre la PWA y una Hoja de Google Sheets.
 * Guarda transacciones, vencimientos y listas; sube comprobantes a Drive.
 *
 * CÓMO PUBLICAR:
 *  1. Creá una Hoja de Google nueva y anotá su ID (de la URL).
 *  2. Extensiones → Apps Script. Pegá este código en Code.gs.
 *  3. Ajustá CONFIG (SHEET_ID, TOKEN y DRIVE_FOLDER_ID).
 *  4. Implementar → Nueva implementación → tipo "Aplicación web".
 *       - Ejecutar como: Yo
 *       - Quién tiene acceso: Cualquier usuario
 *  5. Copiá la URL /exec y pegала en Finantia → Configuración.
 *************************************************************************/

// ============ CONFIGURACIÓN ============
const CONFIG = {
  SHEET_ID: 'PEGAR_AQUI_EL_ID_DE_TU_HOJA',   // ID de la Google Sheet
  TOKEN: 'cambia-esta-clave-secreta-123',    // debe coincidir con la app
  DRIVE_FOLDER_ID: '',                        // (opcional) carpeta de Drive para comprobantes
};

const SHEETS = {
  transactions: ['id','date','type','category','detail','amount','receiptUrl','updatedAt'],
  dues:         ['id','name','amount','dueDate','closeDate','alert','paid','updatedAt'],
  lists:        ['id','name','items','completed','updatedAt'],
};

// ============ ENTRADA HTTP ============
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (body.token !== CONFIG.TOKEN) return json({ ok: false, error: 'Token inválido' });

    switch (body.action) {
      case 'ping':        return json({ ok: true, message: 'Finantia backend activo' });
      case 'push':        return json(handlePush(body));
      case 'pull':        return json(handlePull());
      case 'uploadImage': return json(handleUpload(body));
      default:            return json({ ok: false, error: 'Acción desconocida: ' + body.action });
    }
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

// Permite un chequeo rápido desde el navegador
function doGet() {
  return json({ ok: true, message: 'Finantia backend. Usá POST.' });
}

// ============ PUSH (guarda todo, reemplaza por id) ============
function handlePush(body) {
  writeStore('transactions', body.transactions || []);
  writeStore('dues', body.dues || []);
  writeStore('lists', body.lists || []);
  return { ok: true, message: 'Datos actualizados' };
}

function writeStore(name, rows) {
  const sheet = getSheet(name);
  const headers = SHEETS[name];
  // Leemos lo existente y hacemos merge por id (upsert)
  const existing = readStore(name);
  const map = {};
  existing.forEach((r) => (map[r.id] = r));
  rows.forEach((r) => { if (r && r.id) map[r.id] = mergeRow(map[r.id], r); });

  const all = Object.values(map);
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  if (all.length) {
    const data = all.map((obj) => headers.map((h) => obj[h] !== undefined ? obj[h] : ''));
    sheet.getRange(2, 1, data.length, headers.length).setValues(data);
  }
}

// El registro más reciente (por updatedAt) gana
function mergeRow(cur, incoming) {
  if (!cur) return incoming;
  return (String(incoming.updatedAt || '') >= String(cur.updatedAt || '')) ? incoming : cur;
}

// ============ PULL (devuelve todo) ============
function handlePull() {
  return {
    ok: true,
    transactions: readStore('transactions'),
    dues: readStore('dues'),
    lists: readStore('lists'),
  };
}

function readStore(name) {
  const sheet = getSheet(name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0];
  return values.slice(1).map((row) => {
    const obj = {};
    headers.forEach((h, i) => (obj[h] = row[i]));
    return obj;
  }).filter((o) => o.id);
}

// ============ UPLOAD IMAGEN A DRIVE ============
function handleUpload(body) {
  const bytes = Utilities.base64Decode(body.base64);
  const blob = Utilities.newBlob(bytes, body.mime || 'image/jpeg', body.name || 'comprobante.jpg');
  const folder = CONFIG.DRIVE_FOLDER_ID
    ? DriveApp.getFolderById(CONFIG.DRIVE_FOLDER_ID)
    : getOrCreateFolder('Finantia Comprobantes');
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { ok: true, url: 'https://drive.google.com/uc?id=' + file.getId() };
}

function getOrCreateFolder(name) {
  const it = DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : DriveApp.createFolder(name);
}

// ============ HELPERS ============
function getSheet(name) {
  const ss = SpreadsheetApp.openById(CONFIG.SHEET_ID);
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]);
  }
  return sheet;
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/*************************************************************************
 * (Opcional) Ejecutá esta función UNA vez desde el editor para crear
 * las hojas con encabezados sin depender de la primera sincronización.
 *************************************************************************/
function setup() {
  Object.keys(SHEETS).forEach((name) => getSheet(name));
  Logger.log('Hojas creadas: ' + Object.keys(SHEETS).join(', '));
}
