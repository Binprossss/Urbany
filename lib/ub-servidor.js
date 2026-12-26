'use strict';
// Infraestructura del servidor: HTTP y límites, memoria en MongoDB Atlas y conexión con el LLM.

// ===================== HTTP y límites de uso =====================
const http = (() => {
// Utilidades compartidas por las funciones de api/ (Vercel). Sin dependencias.
const MAX_BODY = 4_400_000;

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readRaw(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    if (Buffer.isBuffer(req.body)) return resolve(req.body);
    if (typeof req.body === 'string') return resolve(Buffer.from(req.body));
    if (req.body && typeof req.body === 'object') return resolve(Buffer.from(JSON.stringify(req.body)));
    const chunks = []; let size = 0; let grande = false;
    req.on('data', (c) => { size += c.length; if (size > limit) { grande = true; chunks.length = 0; } else if (!grande) chunks.push(c); });
    req.on('end', () => {
      if (grande) { const e = new Error('El archivo supera el límite de 4 MB de este sitio.'); e.statusCode = 413; return reject(e); }
      resolve(Buffer.concat(chunks));
    });
    req.on('error', reject);
  });
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  const raw = await readRaw(req);
  if (!raw.length) return {};
  try { return JSON.parse(raw.toString('utf8')); } catch (_) { const e = new Error('JSON no válido.'); e.statusCode = 400; throw e; }
}

/** Parser multipart/form-data mínimo: devuelve { campos, archivos: [{campo, nombre, tipo, datos}] }. */
function parseMultipart(buf, contentType) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!m) return { campos: {}, archivos: [] };
  const sep = Buffer.from('--' + (m[1] || m[2]));
  const campos = {}; const archivos = [];
  let pos = buf.indexOf(sep);
  while (pos !== -1) {
    const ini = pos + sep.length;
    if (buf.slice(ini, ini + 2).toString() === '--') break;
    const sig = buf.indexOf(sep, ini);
    if (sig === -1) break;
    const parte = buf.slice(ini + 2, sig - 2); // quita CRLF inicial y final
    const corte = parte.indexOf('\r\n\r\n');
    if (corte !== -1) {
      const cab = parte.slice(0, corte).toString('utf8'); const cuerpo = parte.slice(corte + 4);
      const nombre = /name="([^"]*)"/i.exec(cab); const archivo = /filename="([^"]*)"/i.exec(cab);
      const tipo = /content-type:\s*([^\r\n]+)/i.exec(cab);
      if (nombre && archivo) archivos.push({ campo: nombre[1], nombre: archivo[1], tipo: tipo ? tipo[1].trim() : '', datos: cuerpo });
      else if (nombre) campos[nombre[1]] = cuerpo.toString('utf8');
    }
    pos = sig;
  }
  return { campos, archivos };
}

function numeroOpcional(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v); return Number.isFinite(n) ? n : null;
}
function coordsValidas(lat, lon) {
  return lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}


// ---- Límite de uso en memoria (ventana deslizante) ----
// En Vercel cada instancia tiene su propio contador: defensa de mejor esfuerzo contra bucles y abuso casual.
// Para un tope global estricto, añade una regla de Vercel Firewall (rate limit) sobre /api/ub-chat.
const cubos = new Map(); // clave -> [timestamps]
const MAX_CLAVES = 5000;

function ipDe(req) {
  const h = (req && req.headers) || {};
  const xff = String(h['x-forwarded-for'] || '').split(',')[0].trim();
  return xff || String(h['x-real-ip'] || '') || (req && req.socket && req.socket.remoteAddress) || 'desconocida';
}

/**
 * Registra un uso. Devuelve { ok, reintentarEn } (segundos). `max` usos por `ventanaMs`.
 */
function permitir(clave, max, ventanaMs, ahora = Date.now()) {
  if (cubos.size > MAX_CLAVES) { // limpieza simple para no crecer sin límite
    for (const [k, v] of cubos) if (!v.length || ahora - v[v.length - 1] > ventanaMs) cubos.delete(k);
    if (cubos.size > MAX_CLAVES) cubos.clear();
  }
  const lista = (cubos.get(clave) || []).filter((t) => ahora - t < ventanaMs);
  if (lista.length >= max) {
    cubos.set(clave, lista);
    return { ok: false, reintentarEn: Math.max(1, Math.ceil((ventanaMs - (ahora - lista[0])) / 1000)) };
  }
  lista.push(ahora);
  cubos.set(clave, lista);
  return { ok: true, reintentarEn: 0 };
}

/** true si ya se agotó el cupo de `clave`, sin registrar un uso nuevo. */
function agotado(clave, max, ventanaMs, ahora = Date.now()) {
  return (cubos.get(clave) || []).filter((t) => ahora - t < ventanaMs).length >= max;
}

function entero(v, defecto) { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : defecto; }

/** Límites configurables por entorno. */
function configLimites() {
  return {
    chatPorMin: entero(process.env.URBIN_LIMITE_CHAT_MIN, 20),       // consultas de chat por IP y minuto
    llmPorMin: entero(process.env.URBIN_LIMITE_LLM_MIN, 8),          // redacciones con el LLM por IP y minuto
    llmPorDia: entero(process.env.URBIN_LIMITE_LLM_DIA, 300),        // redacciones con el LLM por instancia y día
    memoriaPorMin: entero(process.env.URBIN_LIMITE_MEMORIA_MIN, 60), // guardados de memoria por IP y minuto
  };
}

/** Permiso para usar el LLM: por IP/minuto y tope diario global de la instancia. */
function permitirLlm(ip, ahora = Date.now()) {
  const c = configLimites();
  const diario = permitir('llm:dia', c.llmPorDia, 24 * 3600 * 1000, ahora);
  if (!diario.ok) return { ok: false, motivo: 'Se alcanzó el tope diario de uso del motor CUDA.' };
  const minuto = permitir('llm:' + ip, c.llmPorMin, 60 * 1000, ahora);
  if (!minuto.ok) return { ok: false, motivo: 'Demasiadas consultas seguidas al motor CUDA desde esta conexión.' };
  return { ok: true };
}

function reiniciarLimites() { cubos.clear(); }


/** false si un navegador manda la petición desde otro sitio (protección CSRF). */
function mismoOrigen(req) {
  const h = (req && req.headers) || {};
  if (h['sec-fetch-site'] === 'cross-site') return false;
  if (!h.origin) return true;
  try { return new URL(h.origin).host === String(h.host || ''); } catch (_) { return false; }
}
/** Rechaza otros orígenes y el exceso de peticiones. Devuelve true si ya respondió. */
function bloquear(req, res, nombre, max, ventanaMs = 60 * 1000) {
  if (!mismoOrigen(req)) { json(res, 403, { detail: 'Origen no permitido.' }); return true; }
  const cupo = permitir(nombre + ':' + ipDe(req), max, ventanaMs);
  if (cupo.ok) return false;
  res.setHeader('Retry-After', String(cupo.reintentarEn));
  json(res, 429, { detail: `Demasiadas solicitudes. Intenta de nuevo en ${cupo.reintentarEn} s.` });
  return true;
}

return { mismoOrigen, bloquear, ipDe, permitir, agotado, permitirLlm, configLimites, reiniciarLimites, json, readRaw, readJson, parseMultipart, numeroOpcional, coordsValidas, MAX_BODY };
})();

// ===================== MongoDB Atlas =====================
const atlas = (() => {
// Conexión opcional a MongoDB Atlas: memoria de URBIN por modo y configuración del motor CUDA.
// Sin MONGODB_URI el sitio funciona igual: la memoria queda solo en el navegador y el motor se configura por variables de entorno.
const crypto = require('node:crypto');
let _cliente = null;

function configurado() { return !!process.env.MONGODB_URI; }

async function db() {
  if (!configurado()) return null;
  if (!_cliente) {
    const { MongoClient } = require('mongodb');
    // El cliente se reutiliza entre invocaciones de la misma función de Vercel.
    _cliente = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 5, serverSelectionTimeoutMS: 6000 });
    await _cliente.connect();
  }
  return _cliente.db(process.env.MONGODB_DB || 'urbanbuild');
}

async function coleccion() {
  const d = await db();
  if (!d) return null;
  if (!_cliente._col) {
    const c = d.collection('memoria_modos');
    // Un documento por (visitante, modo). Se borra solo a los 30 días sin uso.
    await c.createIndex({ uid: 1, modo: 1 }, { unique: true });
    await c.createIndex({ actualizado: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });
    _cliente._col = c;
  }
  return _cliente._col;
}

// ---- Configuración del motor CUDA (la edita el panel de administración) ----
// La clave del motor se guarda cifrada (AES-256-GCM) con una llave derivada de URBIN_ADMIN_CLAVE.
let _llave = null;
function llave() {
  const k = (process.env.URBIN_ADMIN_CLAVE || '').trim();
  if (!k) return null;
  if (!_llave || _llave.k !== k) _llave = { k, v: crypto.scryptSync(k, 'urbin-motor-v1', 32) };
  return _llave.v;
}
function cifrar(texto) {
  const key = llave();
  if (!key) throw new Error('Falta URBIN_ADMIN_CLAVE.');
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
}
function descifrar(b64) {
  const key = llave();
  if (!key) throw new Error('Falta URBIN_ADMIN_CLAVE.');
  const buf = Buffer.from(String(b64), 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
}

async function colConfig() { const d = await db(); return d ? d.collection('config') : null; }

let _cacheMotor = null; // { t, v }
/** Motor guardado desde el panel: { origen, clave, modo } o null. Se cachea 20 s; si Atlas falla se usa lo último conocido. */
async function leerMotor() {
  if (!configurado() || !llave()) return null;
  const ahora = Date.now();
  if (_cacheMotor && ahora - _cacheMotor.t < 20000) return _cacheMotor.v;
  let v = null;
  try {
    const d = await (await colConfig()).findOne({ _id: 'motor' });
    if (d && d.origen) v = { origen: d.origen, clave: d.clave ? descifrar(d.clave) : '', modo: d.modo || null };
  } catch (e) {
    console.warn('[urbin-atlas] no se pudo leer el motor guardado:', e && e.message);
    v = _cacheMotor ? _cacheMotor.v : null;
  }
  _cacheMotor = { t: ahora, v };
  return v;
}
async function guardarMotor({ origen, clave, modo }) {
  const c = await colConfig();
  if (!c) throw new Error('MongoDB Atlas no está configurado (MONGODB_URI).');
  await c.updateOne({ _id: 'motor' }, { $set: { origen, clave: clave ? cifrar(clave) : '', modo: modo || null, actualizado: new Date() } }, { upsert: true });
  _cacheMotor = null;
}
async function borrarMotor() {
  const c = await colConfig();
  if (!c) throw new Error('MongoDB Atlas no está configurado (MONGODB_URI).');
  await c.deleteOne({ _id: 'motor' });
  _cacheMotor = null;
}
/** Estado para el panel, sin la clave. */
async function estadoMotor() {
  const c = await colConfig();
  if (!c) return null;
  const d = await c.findOne({ _id: 'motor' });
  return d ? { origen: d.origen, modo: d.modo || null, tieneClave: !!d.clave, actualizado: d.actualizado } : null;
}

return { configurado, coleccion, cifrar, descifrar, leerMotor, guardarMotor, borrarMotor, estadoMotor };
})();

// ===================== LLM (Ollama/Qwen) =====================
const llm = (() => {
// Redacción con un modelo de lenguaje local (Ollama + Qwen3 con CUDA) sobre la evidencia del motor BM25.
// El motor de reglas sigue buscando y citando la norma; el modelo solo la explica con palabras sencillas.
//
// Modo (variable URBIN_CUDA_MODO en Vercel):
//   critico  (por defecto) Las respuestas críticas (con fundamento normativo o con datos GIS del predio) se redactan con
//                          CUDA. Si el motor CUDA no está disponible, se entrega la respuesta del motor de reglas con un aviso.
//                          Saludos, menús y respuestas sin fundamento se quedan en el motor de reglas.
//   estricto               TODA respuesta del chat exige CUDA. Si no está disponible responde 503 y no inventa nada.
//   opcional               Usa CUDA si está disponible y, si no, el motor de reglas sin aviso.
//   off                    Nunca usa el LLM.
//
// "Con CUDA" se verifica: el motor local pregunta a Ollama cuánto del modelo está en VRAM y solo cuenta si es >= 90 %.
// El motor y el modo también se pueden conectar desde panel-admin.html (se guardan en Atlas y mandan sobre las variables).
// Otras variables: URBIN_LLM_URL o URBIN_API_BASE_URL (túnel al motor local), PIMUS_API_KEY, URBIN_LLM_TIMEOUT_MS (25000).

const dns = require('node:dns').promises;
const net = require('node:net');
const { permitirLlm } = http;

const EMOJI_RE = /[ \t]*(?:(?![©®™])[\p{Extended_Pictographic}\p{Emoji_Presentation}\u{1F1E6}-\u{1F1FF}\u{E0020}-\u{E007F}︎️‍⃣])+/gu;

const SISTEMA = [
  'Eres URBIN, asistente de urbanismo y movilidad de la Zona Metropolitana de Guadalajara.',
  'Reescribe la RESPUESTA BASE como una respuesta clara y amable en español, para alguien sin conocimientos técnicos.',
  'Reglas:',
  '1. Usa SOLO datos de la RESPUESTA BASE. No inventes cifras, artículos, documentos, páginas ni coeficientes.',
  '2. Conserva tal cual las cifras y las citas (documento, artículo, página).',
  '3. Si la base no alcanza para contestar, dilo con honestidad y sugiere validar en la autoridad municipal.',
  '4. Máximo 180 palabras. Sin emojis, sin asteriscos y sin Markdown. Usa guiones simples si necesitas una lista.',
  '5. Termina con una sola pregunta corta para afinar la consulta.',
].join('\n');

const AVISO_SIN_CUDA = '\n\n(Aviso: esta respuesta salió del motor de reglas porque el motor CUDA no estuvo disponible. Las citas son las mismas de la norma.)';

function modo() {
  const m = String(process.env.URBIN_CUDA_MODO || '').trim().toLowerCase();
  if (String(process.env.URBIN_LLM || '').toLowerCase() === 'off') return 'off';
  return ['critico', 'estricto', 'opcional', 'off'].includes(m) ? m : 'critico';
}

function origenMotor() {
  const crudo = (process.env.URBIN_LLM_URL || process.env.URBIN_API_BASE_URL || '').trim();
  if (!crudo) return '';
  return crudo.replace(/\/+$/, '').replace(/\/api(\/v1)?$/, '');
}

function habilitado() { return modo() !== 'off' && !!origenMotor(); }

// ---- Motor configurable desde el panel (Atlas) o por variables de entorno ----
// Lo guardado en el panel tiene prioridad sobre las variables; URBIN_LLM=off siempre apaga el LLM.
async function motorActual() {
  let g = null;
  try { g = await atlas.leerMotor(); } catch (_) { /* sin Atlas se usan las variables */ }
  if (g) return { origen: g.origen, clave: g.clave, modo: g.modo, fuente: 'panel' };
  const origen = origenMotor();
  return { origen, clave: (process.env.PIMUS_API_KEY || '').trim(), modo: null, fuente: origen ? 'entorno' : null };
}

function cabecerasMotor(clave) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (clave) headers['X-API-Key'] = clave;
  const id = (process.env.CF_ACCESS_CLIENT_ID || '').trim(), sec = (process.env.CF_ACCESS_CLIENT_SECRET || '').trim();
  if (id && sec) { headers['CF-Access-Client-Id'] = id; headers['CF-Access-Client-Secret'] = sec; }
  return headers;
}

function esPrivada(ip) {
  const v = String(ip).toLowerCase();
  if (net.isIPv6(v)) {
    const m = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v);
    if (m) return esPrivada(m[1]);
    return v === '::1' || v === '::' || /^f[cd]/.test(v) || /^fe[89ab]/.test(v);
  }
  const [a, b] = v.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}
let resolverDns = (host) => dns.lookup(host, { all: true });
function errorEntrada(mensaje) { const e = new Error(mensaje); e.statusCode = 400; return e; }

/** Valida la URL del motor (solo https, sin IP ni direcciones privadas) y devuelve su origen. Lanza con statusCode 400. */
async function normalizarOrigen(crudo) {
  const limpio = String(crudo || '').trim().replace(/\/+$/, '').replace(/\/api(\/v1)?$/, '');
  let u;
  try { u = new URL(limpio); } catch (_) { throw errorEntrada('La URL del motor no es válida.'); }
  if (u.protocol !== 'https:') throw errorEntrada('La URL debe empezar con https:// (el túnel de Cloudflare ya lo usa).');
  if (u.username || u.password) throw errorEntrada('La URL no debe incluir usuario ni contraseña.');
  if (u.port && u.port !== '443') throw errorEntrada('Solo se permite el puerto 443.');
  if (u.pathname !== '/' && u.pathname !== '') throw errorEntrada('Escribe solo el dominio, por ejemplo https://algo.trycloudflare.com');
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw errorEntrada('Esa dirección no es pública.');
  if (net.isIP(host.replace(/^\[|\]$/g, ''))) throw errorEntrada('Usa el nombre de dominio del túnel, no una dirección IP.');
  let dirs;
  try { dirs = await resolverDns(host); } catch (_) { throw errorEntrada('No se pudo resolver ese dominio. Revisa que el túnel esté abierto.'); }
  if (!dirs || !dirs.length || dirs.some((d) => esPrivada(d.address))) throw errorEntrada('Ese dominio apunta a una dirección privada.');
  return u.origin;
}

/** Prueba el motor: salud, y una redacción mínima para saber si Qwen corre en GPU. Nunca lanza. */
async function probarMotor(origen, clave) {
  const res = { ok: false, salud: null, llm: null, avisos: [] };
  const headers = cabecerasMotor(clave);
  const pedir = async (ruta, init, ms) => {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try { return await fetch(origen + ruta, { ...init, headers, signal: ctl.signal, redirect: 'manual' }); } finally { clearTimeout(t); }
  };
  try {
    const t0 = Date.now();
    const r = await pedir('/api/v1/ub-health', { method: 'GET' }, 8000);
    if (r.status === 401) { res.error = 'La clave del motor no coincide con la de tu computadora (archivo .urbin_key o PIMUS_API_KEY).'; return res; }
    if (r.status === 503) { res.error = 'El motor tiene el túnel deshabilitado porque no tiene clave (.urbin_key). Ejecútalo una vez para que la genere.'; return res; }
    if (!r.ok) { res.error = `El motor respondió ${r.status}.`; return res; }
    let d; try { d = await r.json(); } catch (_) { res.error = 'La respuesta no viene del motor de URBIN. Revisa la dirección del túnel.'; return res; }
    res.salud = { estado: d.status, equipo: d.device || null, modelo: d.llm_model || null, session_id: typeof d.session_id === 'string' ? d.session_id.slice(0, 64) : null, ms: Date.now() - t0 };
  } catch (e) {
    res.error = e && e.name === 'AbortError' ? 'El motor tardó más de 8 s en responder.' : 'No hay conexión con el motor. ¿Está corriendo y el túnel abierto?';
    return res;
  }
  res.ok = true;
  try {
    const t1 = Date.now();
    const r = await pedir('/api/v1/llm', { method: 'POST', body: JSON.stringify({ messages: [{ role: 'system', content: 'Responde solo con la palabra: listo' }, { role: 'user', content: 'Estado' }], max_tokens: 50 }) }, 30000);
    if (!r.ok) res.avisos.push(`El motor está en línea, pero el modelo respondió ${r.status}. ¿Ollama está corriendo?`);
    else {
      const d = await r.json();
      res.llm = { gpu: d.gpu === true, gpu_pct: Number(d.gpu_pct) || 0, modelo: d.modelo || null, ms: Date.now() - t1 };
      if (!res.llm.gpu) res.avisos.push('El modelo no está corriendo en la GPU (menos de 90 % en VRAM). En modo estricto se rechazarían las respuestas.');
    }
  } catch (e) {
    res.avisos.push(e && e.name === 'AbortError' ? 'El modelo tardó más de 30 s en responder (la primera vez carga en memoria; prueba de nuevo).' : 'No se pudo probar el modelo.');
  }
  return res;
}

function limpiarTexto(t) {
  return String(t || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(EMOJI_RE, '')
    .replace(/^([ \t]*)\*[ \t]+/gm, '$1- ')
    .replace(/\*+/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/[ \t]+$/gm, '')
    .trim();
}

function numeros(texto) {
  const sinMarcas = String(texto).replace(/^\s*\d+[.)]\s+/gm, ''); // "1. " de una lista no cuenta
  return (sinMarcas.match(/\d+(?:[.,]\d+)?/g) || []).map((n) => n.replace(',', '.').replace(/\.0+$/, ''));
}

/** true si todas las cifras de `texto` aparecen en la evidencia o en la pregunta. */
function cifrasRespaldadas(texto, ...fuentes) {
  const permitido = new Set(fuentes.flatMap((f) => numeros(f)));
  return numeros(texto).every((n) => permitido.has(n));
}

// ---- Validación de cifras con unidad (complementa a cifrasRespaldadas, que solo compara dígitos) ----
// Detecta: (1) cifras escritas con palabras que no están en la evidencia, (2) una cifra con otra unidad (6 % -> 6 m),
// (3) una cifra cambiada de lugar ("10 % en rampas de acceso" cuando la evidencia dice 6 % para acceso y 10 % para esquina).
// El punto 3 es heurístico: solo rechaza si las palabras vecinas encajan mejor con OTRA cifra de la misma unidad.
const PALABRAS = {
  dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13,
  catorce: 14, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80,
  noventa: 90, cien: 100, ciento: 100,
};
const UNIDADES = [
  ['m2', 'm2|metros? cuadrados?|mts2|mt2'],
  ['pct', '%|por ciento|porciento'],
  ['cm', 'cm|centimetros?'],
  ['ha', 'ha|hectareas?'],
  ['m', 'm|mts?|metros?'],
  ['cajon', 'cajon(?:es)?'],
  ['nivel', 'niveles?|pisos?'],
  ['anio', 'anos?'],
  ['dia', 'dias?'],
];
const STOP = new Set('para como esta este esos esas pero cuando donde sobre entre desde hasta segun debe deben puede pueden tiene tienen mide miden minimo maxima maximo minima ser son una uno unos unas los las del con por que'.split(' '));

const RE_UNIDAD = UNIDADES.map(([k, p]) => [k, p]).map(([k, p]) => `(?<${k}>${p})`).join('|');
const RE_NUM = `(\\d+(?:[.,]\\d+)?|${Object.keys(PALABRAS).join('|')})`;

function normalizarCifras(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/²/g, '2');
}
function valor(v) {
  if (PALABRAS[v] !== undefined) return String(PALABRAS[v]);
  return String(parseFloat(v.replace(',', '.')));
}
function raices(texto) {
  return new Set((texto.match(/[a-z]{4,}/g) || []).filter((w) => !STOP.has(w)).map((w) => w.slice(0, 5)));
}

/** Parejas { valor, unidad, ctx:Set } de un texto. Solo cuenta cifras seguidas de una unidad conocida. */
function parejas(texto) {
  const t = normalizarCifras(texto);
  const re = new RegExp(`(?<![\\w.])${RE_NUM}\\s*(?:${RE_UNIDAD})(?![a-z0-9])`, 'g');
  const out = [];
  let m;
  while ((m = re.exec(t))) {
    const unidad = UNIDADES.find(([k]) => m.groups && m.groups[k] !== undefined)[0];
    const ctx = raices(t.slice(Math.max(0, m.index - 70), m.index) + ' ' + t.slice(m.index + m[0].length, m.index + m[0].length + 70));
    out.push({ valor: valor(m[1]), unidad, ctx, esPalabra: PALABRAS[m[1]] !== undefined });
  }
  return out;
}
function traslape(a, b) { let n = 0; for (const x of a) if (b.has(x)) n++; return n; }

/** Devuelve null si todo cuadra, o un texto con el motivo del rechazo. */
function revisarCifras(texto, ...fuentes) {
  const salida = parejas(texto);
  if (!salida.length) return null;
  const base = fuentes.flatMap((f) => parejas(f));
  for (const p of salida) {
    const propias = base.filter((b) => b.valor === p.valor && b.unidad === p.unidad);
    if (!propias.length) return `La cifra "${p.valor} ${p.unidad}" no aparece con esa unidad en la norma.`;
    const otras = base.filter((b) => b.unidad === p.unidad && b.valor !== p.valor);
    if (otras.length) {
      const propio = Math.max(...propias.map((b) => traslape(p.ctx, b.ctx)));
      const ajeno = Math.max(...otras.map((b) => traslape(p.ctx, b.ctx)));
      if (ajeno >= 1 && ajeno > propio) return `La cifra "${p.valor} ${p.unidad}" parece estar asociada a otro concepto de la norma.`;
    }
  }
  return null;
}


/** Respuesta crítica: lleva fundamento normativo o datos GIS del predio. */
function esCritica(out) {
  const datos = out.datos_normativos || {};
  const gis = (out.contexto_gis && out.contexto_gis.sources) || {};
  return datos.status === 'con_fundamento' || Object.keys(gis).length > 0;
}

/** Párrafos con cifras, datos del mapa o citas: se muestran tal cual para que el modelo no los resuma ni los borre. */
function parrafosDeDatos(base) {
  return String(base).split('\n\n').filter((p) => /\d|IMEPLAN|Art\./.test(p) && !/\?\s*$/.test(p));
}

const APARTE = 'Las cifras, los datos del mapa y las citas se muestran completos debajo de tu texto: no los repitas. Escribe solo una explicación de máximo 70 palabras, sin pregunta final.';

function errorCuda(mensaje, status = 503) { const e = new Error(mensaje); e.statusCode = status; e.cuda = true; return e; }

async function reescribir({ pregunta, base, signal, motor }) {
  const sistema = parrafosDeDatos(base).length ? `${SISTEMA}\n${APARTE}` : SISTEMA;
  const headers = cabecerasMotor(motor.clave);
  const r = await fetch(`${motor.origen}/api/v1/llm`, {
    method: 'POST', headers, signal,
    body: JSON.stringify({
      messages: [
        { role: 'system', content: sistema },
        { role: 'user', content: `PREGUNTA: ${pregunta}\n\nRESPUESTA BASE:\n${base}` },
      ],
      max_tokens: 450,
    }),
  });
  const tipo = r.headers.get('content-type') || '';
  if (!r.ok || !/json/i.test(tipo)) throw errorCuda(`El motor CUDA respondió ${r.status}.`);
  const data = await r.json();
  if (data.gpu !== true) throw errorCuda('El modelo no está corriendo en la GPU NVIDIA (CUDA).');
  return limpiarTexto(data.texto);
}

/** Un intento de redacción con CUDA: valida GPU, longitud y cifras. Lanza si algo falla. */
async function intentar(out, pregunta, motor) {
  const ctl = new AbortController();
  const ms = Number(process.env.URBIN_LLM_TIMEOUT_MS) || 25000;
  const timer = setTimeout(() => ctl.abort(), ms);
  let texto;
  try { texto = await reescribir({ pregunta, base: out.respuesta_texto, signal: ctl.signal, motor }); }
  catch (e) { throw e.cuda ? e : errorCuda(e && e.name === 'AbortError' ? 'El motor CUDA tardó demasiado en responder.' : 'No hay conexión con el motor CUDA.'); }
  finally { clearTimeout(timer); }
  if (!texto || texto.length < 40) throw errorCuda('El motor CUDA devolvió una respuesta vacía.');
  if (!cifrasRespaldadas(texto, out.respuesta_texto, pregunta)) throw errorCuda('El modelo escribió cifras que no están en la norma.', 502);
  const motivo = revisarCifras(texto, out.respuesta_texto, pregunta);
  if (motivo) throw errorCuda(`El modelo alteró una cifra. ${motivo}`, 502);
  const datos = parrafosDeDatos(out.respuesta_texto);
  if (!datos.length) return texto;
  const cierre = out.respuesta_texto.split('\n\n').pop();
  return [texto, ...datos, ...(/\?\s*$/.test(cierre) ? [cierre] : [])].join('\n\n');
}

/**
 * Mejora `out.respuesta_texto` con el LLM en CUDA según el modo.
 * Solo lanza (con statusCode 503) en modo estricto; en los demás devuelve siempre una respuesta.
 */
async function mejorarRespuesta(out, pregunta, opciones = {}) {
  const mEnv = modo();
  if (!out || typeof out.respuesta_texto !== 'string') return out;
  if (mEnv === 'off') { if (opciones.exigirCuda) throw errorCuda('El motor CUDA está apagado.'); return out; }
  const motor = opciones.motor || await motorActual(); // opciones.motor: el de la sesión iniciada
  const m = opciones.exigirCuda ? 'estricto' : (motor.modo || mEnv); // el modo elegido en el panel manda sobre URBIN_CUDA_MODO
  const estricto = m === 'estricto';
  const aplica = estricto ? out.respuesta_texto.length > 0 : (esCritica(out) && out.respuesta_texto.length >= 60);
  if (!aplica) return out;

  const sinCuda = (motivo) => {
    console.warn('[urbin-llm] sin CUDA:', motivo);
    if (estricto) throw errorCuda(`URBIN está en modo estricto y necesita el motor CUDA. ${motivo}`);
    if (m === 'critico') return { ...out, respuesta_texto: out.respuesta_texto + AVISO_SIN_CUDA, generado_por: 'reglas' };
    return out;
  };
  // Sin motor conectado el sitio funciona con las reglas y no hay nada que avisar al visitante (salvo en estricto).
  if (!motor.origen) return estricto ? sinCuda('No hay motor configurado (conéctalo en el panel de administración o define URBIN_API_BASE_URL).') : out;

  // Con `opciones.ip` (llamado desde api/ub-chat.js) se aplica el límite de uso del LLM por IP y por día.
  if (opciones.ip) {
    const cupo = permitirLlm(opciones.ip);
    if (!cupo.ok) return sinCuda(cupo.motivo);
  }

  const inicio = Date.now();
  const timeoutMs = Number(process.env.URBIN_LLM_TIMEOUT_MS) || 25000;
  const PRESUPUESTO_MS = 50000; // Vercel Hobby corta a los 60 s; se deja margen para responder el 503 controlado.
  let ultimo;
  for (let i = 0; i < (estricto ? 2 : 1); i++) { // en estricto se reintenta una vez
    if (i > 0 && Date.now() - inicio + timeoutMs > PRESUPUESTO_MS) break; // no queda tiempo para un segundo intento
    try { return { ...out, respuesta_texto: await intentar(out, pregunta, motor), generado_por: 'llm', motor: 'cuda' }; }
    catch (e) { ultimo = e; if (!(e.statusCode === 502)) break; } // solo se reintenta si inventó cifras
  }
  return sinCuda(ultimo ? ultimo.message : 'Motor no disponible.');
}

return { revisarCifras, parejas, mejorarRespuesta, motorActual, normalizarOrigen, probarMotor, esPrivada, _ponerResolutor: (f) => { resolverDns = f; }, habilitado, modo, esCritica, cifrasRespaldadas, limpiarTexto, origenMotor, AVISO_SIN_CUDA };
})();

module.exports = { http, atlas, llm };
