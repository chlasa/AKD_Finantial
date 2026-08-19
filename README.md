# 💰 Finantia — PWA de Gestión Financiera Personal

Aplicación Web Progresiva **Mobile-First**, **offline-first** e instalable, para registrar gastos e ingresos, agendar vencimientos, gestionar listas de compras y ver reportes. Sincroniza opcionalmente con **Google Sheets**.

---

## 📁 Estructura del proyecto

```
finantia/
├── index.html              # Shell de la app (todas las vistas)
├── manifest.json           # Web App Manifest (instalación)
├── service-worker.js       # Cache offline + notificaciones
├── css/
│   └── styles.css          # Estilos (claro/oscuro, mobile-first)
├── js/
│   ├── app.js              # Orquestador (navegación, modales, eventos)
│   ├── db.js               # Persistencia local (IndexedDB)
│   ├── store.js            # Estado central + CRUD de negocio
│   ├── sync.js             # Sincronización con Google Sheets
│   ├── image.js            # Compresión local de comprobantes
│   ├── helpers.js          # Utilidades (moneda, fechas, toast)
│   ├── expenses.js         # Render de movimientos
│   ├── calendar.js         # Almanaque + vencimientos
│   ├── shopping.js         # Listas de compras dinámicas
│   └── reports.js          # Cálculos + gráficos (Chart.js)
├── icons/                  # Íconos PWA (192, 512, maskable, apple)
└── backend/
    └── Code.gs             # Google Apps Script (backend en la nube)
```

---

## 🚀 Cómo ejecutarla

Una PWA necesita **HTTPS o localhost** (por el Service Worker). No abras el `index.html` con doble clic (`file://`), no funcionará el SW.

### Opción rápida (local)
```bash
cd finantia
python -m http.server 8080
# Abrí http://localhost:8080 en el navegador
```

### Publicación (para instalarla en el celular)
Subí la carpeta a cualquier hosting estático con HTTPS:
- **GitHub Pages**, **Netlify**, **Vercel**, **Cloudflare Pages**, o
- **SharePoint / IIS interno** (ideal para tu entorno Banco Provincia).

Luego, en el navegador del celular: menú → **"Agregar a pantalla de inicio" / "Instalar app"**.

---

## ☁️ Configurar el backend Google Sheets (opcional)

La app funciona 100% offline sin backend. Si querés respaldo y multi-dispositivo:

1. Creá una **Google Sheet** nueva y copiá su **ID** (parte de la URL entre `/d/` y `/edit`).
2. En la hoja: **Extensiones → Apps Script**.
3. Pegá el contenido de `backend/Code.gs`.
4. Editá el bloque `CONFIG`:
   ```js
   const CONFIG = {
     SHEET_ID: 'TU_ID_DE_HOJA',
     TOKEN: 'una-clave-secreta-que-elijas',
     DRIVE_FOLDER_ID: '',   // opcional: carpeta de Drive para tickets
   };
   ```
5. (Opcional) Ejecutá una vez la función `setup()` para crear las hojas.
6. **Implementar → Nueva implementación → Aplicación web**:
   - *Ejecutar como*: **Yo**
   - *Quién tiene acceso*: **Cualquier usuario**
7. Copiá la **URL** que termina en `/exec`.
8. En Finantia → ⚙️ **Configuración → Sincronización**:
   - Pegá la **URL** y el **Token** (el mismo del script).
   - Tocá **Probar conexión** → debe decir *"Conexión OK"*.
   - Usá **🔄 Sincronizar ahora** para el primer volcado.

### 📷 Comprobantes
Las fotos se **comprimen localmente** (máx. 1280 px, JPEG ~0.7) antes de subirse. Al sincronizar, se envían a **Google Drive** y en la hoja se guarda solo la **URL** del archivo, no la imagen.

---

## 🧩 Módulos

| Módulo | Qué hace |
|---|---|
| **Movimientos** | Alta rápida de ingresos/egresos con categoría, importe, detalle y comprobante. Signo automático. |
| **Agenda/Calendario** | Almanaque mensual que resalta vencimientos, total a vencer del mes, cierre de tarjetas y alertas. |
| **Listas de compras** | Ítems con cantidad y precio; check individual; **"Check General"** convierte la lista en un gasto de *Supermercado*. |
| **Reportes** | Filtros Mensual/Bimestral/Semestral/Anual/Histórico. Rosca por categoría + barras Ingresos vs Egresos. |

---

## 🎨 UI/UX
- Modo **claro / oscuro / automático** (según el sistema).
- Navegación por **menú inferior** estilo app nativa.
- **FAB** central para carga exprés de gastos.
- **Toasts** de confirmación al guardar.
- Notificaciones locales para vencimientos a ≤ 3 días.

---

## 🔐 Notas de arquitectura
- **Offline-first**: los datos viven en IndexedDB; la nube es respaldo/merge por `updatedAt`.
- La comunicación con Apps Script usa `text/plain` para **evitar el preflight CORS**.
- El **token** viaja en el cuerpo; para producción usá HTTPS (lo da Apps Script) y no compartas la URL/token.
- Backup manual: **Exportar JSON / CSV** e **Importar JSON** desde Configuración.

---

*Finantia v1.0 · Construida con HTML5, CSS3 y JavaScript ES6 (módulos). Gráficos con Chart.js.*
