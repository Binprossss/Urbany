// Todas las rutas /api/ub-* en una sola función (Vercel la resuelve por el nombre [ruta]).
const crypto = require('node:crypto');
const bloqueo = require('../js/ub-bloqueo');
const { http, atlas, llm } = require('../lib/ub-servidor');
const { cargarCorpus, responderChat, textoAforo, textoDocumento, preguntaDePredio, FUENTES_GIS, ETIQUETAS, CLAVES_CONTEO } = require('../lib/ub-normativa');
const { json, readJson, readRaw, parseMultipart, numeroOpcional, coordsValidas, ipDe, permitir, agotado, configLimites, mismoOrigen, bloquear, MAX_BODY } = http;
const { mejorarRespuesta } = llm;
const rutas = Object.create(null);

// ===================== /api/ub-health =====================
{
// Respuesta mínima a propósito: no se publica nada de la configuración del servidor.
rutas['ub-health'] = (req, res) => json(res, 200, { status: 'online' });
}

// ===================== /api/ub-mapa =====================
{
// Token público de Mapbox (pk.) para dibujar el mapa. Se guarda en Vercel y no en el repositorio; nunca se entrega uno secreto.
rutas['ub-mapa'] = (req, res) => {
  const token = String(process.env.MAPBOX_TOKEN || '').trim();
  return json(res, 200, { token: token.startsWith('pk.') ? token : null });
};
}

// ===================== /api/ub-buscar =====================
{
// Buscador de la lupa. El índice (rag/) no se publica: se consulta aquí.
rutas['ub-buscar'] = (req, res) => {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return json(res, 405, { detail: 'Método no permitido.' }); }
  if (bloquear(req, res, 'buscar', 60)) return;
  try {
    const q = String(new URL(req.url, 'http://x').searchParams.get('q') || '').trim().slice(0, 200);
    if (q.length < 3) return json(res, 200, { resultados: [] });
    if (bloqueo.peligroso(q)) return json(res, 400, { detail: 'La búsqueda contiene código no permitido.' });
    const corpus = cargarCorpus();
    const resultados = corpus.buscar(q, { topK: 5 }).map((h) => {
      const d = corpus.docs.find((x) => x.title === h.documento);
      return { doc: { title: h.documento, file: d ? d.file : '' }, chunk: { p: h.pagina, ref: h.ref, t: h.fragmento } };
    });
    return json(res, 200, { resultados });
  } catch (e) {
    return json(res, 500, { detail: 'No se pudo buscar en los documentos.' });
  }
};
}

// ===================== /api/ub-sesion =====================
// Acceso administrativo y conexión a TU motor CUDA. La conexión vive solo en una cookie cifrada de este navegador:
// al cerrar sesión se borra y el CUDA deja de contestar. No se guarda nada en el servidor ni hace falta base de datos.
//   GET  /api/ub-sesion                                  -> { activa, motor }
//   POST /api/ub-sesion { accion:'entrar', usuario, clave }
//   POST /api/ub-sesion { accion:'conectar', codigo }    codigo: el que muestra http://127.0.0.1:8000/conexion
//   POST /api/ub-sesion { accion:'salir' }
const COOKIE = 'ub_sesion', DURACION_MS = 2 * 60 * 60 * 1000;
const claveAdmin = () => (process.env.URBIN_ADMIN_CLAVE || '').trim();
function leerSesion(req) {
  if (claveAdmin().length < 16) return null;
  const par = String((req.headers || {}).cookie || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(COOKIE + '='));
  if (!par) return null;
  try {
    const s = JSON.parse(atlas.descifrar(par.slice(COOKIE.length + 1)));
    return s && s.exp > Date.now() ? s : null;
  } catch (_) { return null; }
}
{
  const ponerCookie = (res, valor, extra = '') => res.setHeader('Set-Cookie', `${COOKIE}=${valor}; Path=/api; HttpOnly; Secure; SameSite=Strict${extra}`);
  const igual = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());
  const vista = (s) => ({ activa: !!s, motor: s && s.motor ? new URL(s.motor.origen).host : null });
  function leerCodigo(codigo) {
    const m = String(codigo || '').trim().match(/^urbin1\.([A-Za-z0-9_-]{10,1500})$/);
    if (!m) return null;
    try { const d = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8')); return typeof d.u === 'string' && typeof d.k === 'string' && d.k.length <= 200 ? d : null; } catch (_) { return null; }
  }

  rutas['ub-sesion'] = async (req, res) => {
    if (!mismoOrigen(req)) return json(res, 403, { detail: 'Origen no permitido.' });
    if (req.method === 'GET') return json(res, 200, vista(leerSesion(req)));
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return json(res, 405, { detail: 'Método no permitido.' }); }
    try {
      const d = await readJson(req);
      if (d.accion === 'salir') { ponerCookie(res, '', '; Max-Age=0'); return json(res, 200, vista(null)); }
      if (claveAdmin().length < 16) return json(res, 503, { detail: 'El acceso está apagado: define URBIN_ADMIN_CLAVE (la contraseña, 16 caracteres o más) en Vercel y vuelve a desplegar.' });
      const ip = ipDe(req);
      if (d.accion === 'entrar') {
        if (agotado('admin-fallo:' + ip, 5, 15 * 60 * 1000)) return json(res, 429, { detail: 'Demasiados intentos fallidos. Espera 15 minutos.' });
        const usuario = (process.env.URBIN_ADMIN_USUARIO || 'admin').trim();
        const bien = igual(d.usuario || '', usuario) & igual(d.clave || '', claveAdmin());
        if (!bien) { permitir('admin-fallo:' + ip, 5, 15 * 60 * 1000); return json(res, 401, { detail: 'Usuario o contraseña incorrectos.' }); }
        const s = { exp: Date.now() + DURACION_MS };
        ponerCookie(res, atlas.cifrar(JSON.stringify(s)));
        return json(res, 200, vista(s));
      }
      const s = leerSesion(req);
      if (!s) return json(res, 401, { detail: 'Tu sesión terminó. Entra de nuevo.' });
      if (d.accion === 'conectar') {
        const cupo = permitir('admin:' + ip, 30, 60 * 1000);
        if (!cupo.ok) return json(res, 429, { detail: 'Demasiados intentos seguidos.' });
        const c = leerCodigo(d.codigo);
        if (!c) return json(res, 400, { detail: 'El código no es válido. Cópialo completo desde http://127.0.0.1:8000/conexion.' });
        const origen = await llm.normalizarOrigen(c.u);
        const prueba = await llm.probarMotor(origen, c.k);
        if (!prueba.ok) return json(res, 400, { detail: prueba.error || 'No se pudo conectar con el motor.' });
        s.motor = { origen, clave: c.k };
        ponerCookie(res, atlas.cifrar(JSON.stringify(s)));
        return json(res, 200, { ...vista(s), avisos: prueba.avisos || [] });
      }
      return json(res, 400, { detail: 'Acción no válida.' });
    } catch (e) {
      return json(res, e.statusCode || 500, { detail: e.statusCode ? e.message : 'No se pudo completar la operación.' });
    }
  };
}

// ===================== /api/ub-chat =====================
{
rutas['ub-chat'] = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { detail: 'Método no permitido.' }); }
  if (!mismoOrigen(req)) return json(res, 403, { detail: 'Origen no permitido.' });
  const ip = ipDe(req);
  const cupo = permitir('chat:' + ip, configLimites().chatPorMin, 60 * 1000);
  if (!cupo.ok) {
    res.setHeader('Retry-After', String(cupo.reintentarEn));
    return json(res, 429, { detail: `Demasiadas consultas seguidas. Intenta de nuevo en ${cupo.reintentarEn} s.` });
  }
  try {
    const d = await readJson(req);
    const pregunta = String(d.pregunta || d.prompt || '').slice(0, 2000);
    const previa = String(d.previa || '').slice(0, 600);
    if (bloqueo.peligroso(pregunta) || bloqueo.peligroso(previa)) return json(res, 400, { detail: 'Tu mensaje contiene código no permitido. Escríbelo sin etiquetas HTML ni scripts.' });
    let lat = numeroOpcional(d.lat), lon = numeroOpcional(d.lon);
    if (!coordsValidas(lat, lon)) { lat = null; lon = null; }
    // La memoria de la conversación la guarda el navegador y viaja en cada consulta (el servidor no guarda nada).
    const memoria = d.memoria && typeof d.memoria === 'object' && JSON.stringify(d.memoria).length < 4000 ? d.memoria : null;
    const base = await responderChat(cargarCorpus(), { pregunta, lat, lon, previa, memoria });
    // Dictamen, PPDU y el análisis de un punto del mapa exigen CUDA: sin él no se contestan.
    const texto = pregunta.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const esDictamen = /\b(dictamen|ppdu|plan parcial)\b/.test(texto) && !/\b(que (es|son|significa\w*)|cuesta|costo)\b/.test(texto);
    const esMapa = esDictamen || (lat !== null && lon !== null && preguntaDePredio(pregunta));
    // Si hay un motor local con LLM (Ollama/Qwen3 con CUDA) se redacta mejor; si no, se entrega la respuesta del motor de reglas.
    let out;
    try {
      const sesion = leerSesion(req);
      const motor = sesion && sesion.motor ? { ...sesion.motor, modo: null } : undefined;
      out = await mejorarRespuesta(base, pregunta, { ip, exigirCuda: esMapa, motor });
    } catch (e) {
      if (!esMapa || !e.cuda) throw e;
      out = { respuesta_texto: 'CUDA no está conectado, así que no contesto sobre dictámenes, PPDU ni puntos del mapa. Conecta el motor CUDA y vuelve a preguntar.', memoria, sin_cuda: true };
    }
    return json(res, 200, out);
  } catch (e) {
    return json(res, e.statusCode || 500, { detail: e.statusCode ? e.message : 'No se pudo generar la respuesta de la consulta.' });
  }
};
}

// ===================== /api/ub-memoria =====================
{
// Memoria de URBIN por modo (simple / técnico) guardada en MongoDB Atlas.
// El visitante se identifica con un id aleatorio que genera su navegador (no hay cuentas).
//   GET  /api/ub-memoria                -> { disponible }
//   GET  /api/ub-memoria?uid=..&modo=.. -> { mem, msgs }
//   POST /api/ub-memoria  { uid, modo, mem, msgs }        guarda
//   POST /api/ub-memoria  { uid, borrar: true }           borra los dos modos
const UID = /^[A-Za-z0-9_-]{16,64}$/;
const MODOS = ['casual', 'tecnico'];
const MAX_MSGS = 40, MAX_TXT = 6000;

function limpiarMsgs(msgs) {
  if (!Array.isArray(msgs)) return [];
  return msgs.slice(-MAX_MSGS)
    .filter((m) => m && (m.r === 'user' || m.r === 'assistant') && typeof m.t === 'string' && m.t.trim())
    .map((m) => ({ r: m.r, t: m.t.slice(0, MAX_TXT) }));
}
function limpiarMem(mem, modo) {
  if (!mem || typeof mem !== 'object' || JSON.stringify(mem).length > 4000) return null;
  return Object.assign({}, mem, { nivel: modo });
}

rutas['ub-memoria'] = async (req, res) => {
  if (!mismoOrigen(req)) return json(res, 403, { detail: 'Origen no permitido.' });
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && !url.searchParams.get('uid')) return json(res, 200, { disponible: atlas.configurado() });
    if (!atlas.configurado()) return json(res, 503, { disponible: false, detail: 'La memoria en la nube no está configurada.' });
    const cupo = permitir('memoria:' + ipDe(req), configLimites().memoriaPorMin, 60 * 1000);
    if (!cupo.ok) {
      res.setHeader('Retry-After', String(cupo.reintentarEn));
      return json(res, 429, { detail: 'Demasiadas operaciones de memoria seguidas.' });
    }
    const col = await atlas.coleccion();

    if (req.method === 'GET') {
      const uid = url.searchParams.get('uid'), modo = url.searchParams.get('modo');
      if (!UID.test(uid || '') || !MODOS.includes(modo)) return json(res, 400, { detail: 'Datos no válidos.' });
      const d = await col.findOne({ uid, modo }, { projection: { _id: 0, mem: 1, msgs: 1 } });
      return json(res, 200, { mem: (d && d.mem) || null, msgs: (d && d.msgs) || [] });
    }
    if (req.method === 'POST') {
      const b = await readJson(req);
      b.uid = String(b.uid || ''); // siempre texto antes de llegar a la base de datos
      if (!UID.test(String(b.uid || ''))) return json(res, 400, { detail: 'Datos no válidos.' });
      if (b.borrar === true) { const r = await col.deleteMany({ uid: b.uid }); return json(res, 200, { borrados: r.deletedCount }); }
      if (!MODOS.includes(b.modo)) return json(res, 400, { detail: 'Datos no válidos.' });
      const msgs = limpiarMsgs(b.msgs), mem = limpiarMem(b.mem, b.modo);
      await col.updateOne({ uid: b.uid, modo: b.modo }, { $set: { mem, msgs, actualizado: new Date() } }, { upsert: true });
      return json(res, 200, { guardado: true, mensajes: msgs.length });
    }
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { detail: 'Método no permitido.' });
  } catch (e) {
    return json(res, e.statusCode || 500, { detail: e.statusCode ? e.message : 'No se pudo usar la memoria en la nube.' });
  }
};
}

// ===================== /api/ub-motor =====================
{
// Conexión del motor CUDA (Ollama + Qwen en tu computadora) desde el panel de administración, sin tocar variables de Vercel.
//   POST /api/ub-motor   Cabecera X-Admin-Key: <URBIN_ADMIN_CLAVE>
//     { accion: 'estado' }
//     { accion: 'probar',  origen, clave? }          prueba sin guardar
//     { accion: 'guardar', origen, clave?, modo? }   prueba y, si el motor responde, guarda (la clave queda cifrada en Atlas)
//     { accion: 'desconectar' }                      borra lo guardado (vuelven las variables de entorno, si existen)
// Requiere URBIN_ADMIN_CLAVE (una sola vez, en Vercel) y MONGODB_URI para guardar. Sin URBIN_ADMIN_CLAVE el endpoint queda apagado.
const CLAVE_MINIMA = 16;
const MODOS = ['critico', 'estricto', 'opcional', 'off'];
const hash = (t) => crypto.createHash('sha256').update(String(t || '')).digest();

function claveValida(recibida) {
  const esperada = (process.env.URBIN_ADMIN_CLAVE || '').trim();
  return esperada.length > 0 && crypto.timingSafeEqual(hash(recibida), hash(esperada));
}
function origenHost(o) { try { return new URL(o).host; } catch (_) { return null; } }

rutas['ub-motor'] = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { detail: 'Método no permitido.' }); }
  if (!mismoOrigen(req)) return json(res, 403, { detail: 'Origen no permitido.' });
  if ((process.env.URBIN_ADMIN_CLAVE || '').trim().length < CLAVE_MINIMA) {
    return json(res, 503, { adminHabilitado: false, detail: 'El panel está apagado: define URBIN_ADMIN_CLAVE (16 caracteres o más) en Vercel (Settings → Environment Variables, entornos Production) y vuelve a desplegar.' });
  }
  const ip = ipDe(req);
  if (agotado('admin-fallo:' + ip, 5, 15 * 60 * 1000)) return json(res, 429, { detail: 'Demasiados intentos fallidos. Espera 15 minutos.' });
  if (!claveValida(req.headers['x-admin-key'])) {
    permitir('admin-fallo:' + ip, 5, 15 * 60 * 1000);
    return json(res, 401, { detail: 'Clave de administración incorrecta.' });
  }
  const cupo = permitir('admin:' + ip, 30, 60 * 1000);
  if (!cupo.ok) { res.setHeader('Retry-After', String(cupo.reintentarEn)); return json(res, 429, { detail: 'Demasiadas operaciones seguidas.' }); }

  try {
    const d = await readJson(req);
    const accion = String(d.accion || '');

    if (accion === 'estado') {
      const guardado = atlas.configurado() ? await atlas.estadoMotor() : null;
      const motor = await llm.motorActual();
      return json(res, 200, {
        adminHabilitado: true, atlas: atlas.configurado(),
        activo: motor.fuente ? { fuente: motor.fuente, host: origenHost(motor.origen), modo: motor.modo || llm.modo() } : null,
        guardado: guardado ? { host: origenHost(guardado.origen), modo: guardado.modo, tieneClave: guardado.tieneClave, actualizado: guardado.actualizado } : null,
      });
    }

    if (accion === 'probar' || accion === 'guardar') {
      const origen = await llm.normalizarOrigen(d.origen);
      let clave = String(d.clave || '').trim();
      if (!clave) { // sin clave nueva se reutiliza la ya guardada (o la de las variables)
        const actual = await llm.motorActual();
        clave = actual.clave || '';
      }
      const modo = d.modo ? String(d.modo) : null;
      if (modo && !MODOS.includes(modo)) return json(res, 400, { detail: 'Modo no válido.' });
      const prueba = await llm.probarMotor(origen, clave);
      if (accion === 'probar') return json(res, 200, { ...prueba, host: origenHost(origen) });
      if (!prueba.ok) return json(res, 400, { detail: prueba.error || 'No se pudo conectar con el motor.', ...prueba });
      if (!atlas.configurado()) return json(res, 503, { detail: 'No se puede guardar: falta MONGODB_URI en Vercel. El motor sí respondió.', ...prueba });
      await atlas.guardarMotor({ origen, clave, modo });
      return json(res, 200, { ...prueba, guardado: true, host: origenHost(origen) });
    }

    if (accion === 'desconectar') {
      if (!atlas.configurado()) return json(res, 503, { detail: 'Atlas no está configurado; no hay nada guardado.' });
      await atlas.borrarMotor();
      return json(res, 200, { desconectado: true });
    }
    return json(res, 400, { detail: 'Acción no válida.' });
  } catch (e) {
    return json(res, e.statusCode || 500, { detail: e.statusCode ? e.message : 'No se pudo completar la operación del panel.' });
  }
};
}

// ===================== /api/ub-analizar =====================
{
// Imagen y video se detectan en el navegador (onnxruntime-web); aquí llega el conteo en JSON
// para redactar el análisis. Los documentos (pdf, docx, txt) llegan como multipart.
function contenidoValido(nombre, datos) {
  if (/\.pdf$/i.test(nombre)) return datos.subarray(0, 5).toString() === '%PDF-';
  if (/\.docx$/i.test(nombre)) return datos.subarray(0, 4).toString('hex') === '504b0304';
  return !datos.includes(0);
}

rutas['ub-analizar'] = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { detail: 'Método no permitido.' }); }
  if (bloquear(req, res, 'analizar', 15)) return;
  try {
    const tipoContenido = String(req.headers['content-type'] || '');
    const raw = await readRaw(req, MAX_BODY);
    const corpus = cargarCorpus();

    if (/multipart\/form-data/i.test(tipoContenido)) {
      const { campos, archivos } = parseMultipart(raw, tipoContenido);
      const f = archivos[0];
      if (!f) return json(res, 400, { detail: 'No se recibió ningún archivo para analizar.' });
      if (!/\.(pdf|txt|docx)$/i.test(f.nombre)) {
        return json(res, 415, { detail: 'Formato no compatible en el servidor. Las imágenes y videos se analizan en el navegador; los documentos pueden ser .pdf, .docx o .txt.' });
      }
      if (!contenidoValido(f.nombre, f.datos)) return json(res, 415, { detail: 'El contenido del archivo no corresponde a su extensión.' });
      return json(res, 200, await textoDocumento(corpus, f.nombre, f.datos, campos.prompt || campos.pregunta || ''));
    }

    let d = {};
    try { d = JSON.parse(raw.toString('utf8') || '{}'); } catch (_) { return json(res, 400, { detail: 'JSON no válido.' }); }
    const r = textoAforo(corpus, {
      conteo: d.conteo, tipo: d.tipo === 'video' ? 'video' : 'imagen',
      nombre: String(d.nombre || '').slice(0, 120), duracion: Number(d.duracion) || 0,
      muestras: Number(d.muestras) || 0, promedio: d.promedio && typeof d.promedio === 'object' ? d.promedio : null,
      dispositivo: String(d.dispositivo || 'el navegador').slice(0, 80), consulta: String(d.pregunta || '').slice(0, 1000),
    });
    return json(res, 200, { respuesta_texto: r.texto, conteo: r.conteo, total: r.total, densidad: r.densidad,
      media_type: 'image', sugerencias: r.sugerencias, datos_normativos: { status: 'aforo_local' } });
  } catch (e) {
    return json(res, e.statusCode || 500, { detail: e.statusCode ? e.message : 'No se pudo procesar el archivo.' });
  }
};
}

// ===================== /api/ub-exportar_excel =====================
{
rutas['ub-exportar_excel'] = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return json(res, 405, { detail: 'Método no permitido.' }); }
  if (bloquear(req, res, 'excel', 10)) return;
  try {
    const d = await readJson(req);
    const ExcelJS = require('exceljs');
    const conteo = {};
    for (const k of CLAVES_CONTEO) conteo[k] = Math.min(1e9, Math.max(0, Math.round(Number((d.conteo || {})[k]) || 0)));
    const total = CLAVES_CONTEO.reduce((a, k) => a + conteo[k], 0);
    const lat = numeroOpcional(d.lat), lon = numeroOpcional(d.lon);
    const wb = new ExcelJS.Workbook(); wb.creator = 'UrbanBuild';
    const ws = wb.addWorksheet('Aforo URBIN');
    ws.getCell('A1').value = 'REPORTE TÉCNICO DE AFORO Y MOVILIDAD URBANA'; ws.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FF0F172A' } };
    const fecha = new Date().toLocaleString('es-MX', { timeZone: 'America/Mexico_City', hour12: false });
    ws.getCell('A2').value = `Generado por UrbanBuild (detección en el navegador con onnxruntime-web) el ${fecha}`;
    ws.getCell('A3').value = `Ubicación georreferenciada: latitud ${lat === null ? 'N/D' : lat}, longitud ${lon === null ? 'N/D' : lon}`;
    ws.addRow([]);
    const enc = ws.addRow(['Categoría de movilidad', 'Conteo registrado', 'Porcentaje del aforo']);
    enc.eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } }; c.alignment = { horizontal: 'center' }; });
    for (const k of CLAVES_CONTEO) { const r = ws.addRow([ETIQUETAS[k], conteo[k], total ? conteo[k] / total : 0]); r.getCell(3).numFmt = '0.0%'; }
    const t = ws.addRow(['TOTAL', total, total ? 1 : 0]); t.font = { bold: true }; t.getCell(3).numFmt = '0.0%';
    ws.addRow([]);
    ws.addRow(['Nota: conteo de la imagen o del fotograma con más elementos; es una estimación, no un aforo por periodo.']);
    ws.columns = [{ width: 32 }, { width: 20 }, { width: 22 }];
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=URBIN_Reporte_Estadistico.xlsx');
    res.setHeader('Cache-Control', 'no-store');
    res.end(buf);
  } catch (e) {
    return json(res, e.statusCode || 500, { detail: 'No se pudo generar el Excel.' });
  }
};
}


// ===================== /api/ub-estadisticas =====================
// Indicadores públicos reales: IIEG (siniestros viales) y MiBici (viajes acumulados).
// No se generan cifras sintéticas. Si una fuente falla, se informa como no disponible.
{
let cacheEstadisticas = null;
let cacheEstadisticasHasta = 0;

async function obtenerTexto(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'UrbanBuild/1.0 (panel estadistico; fuentes publicas)' }, signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error('Fuente respondió ' + r.status);
  return r.text();
}
function buscarFilas(valor, profundidad = 0) {
  if (profundidad > 5 || valor == null) return [];
  if (Array.isArray(valor)) {
    if (!valor.length) return [];
    if (valor.every(x => x && typeof x === 'object' && !Array.isArray(x))) return valor;
    return valor.flatMap(x => buscarFilas(x, profundidad + 1));
  }
  if (typeof valor === 'object') {
    for (const k of ['data', 'datos', 'resultados', 'results', 'records', 'registros', 'items', 'siniestralidad']) {
      if (valor[k] != null) {
        const filas = buscarFilas(valor[k], profundidad + 1);
        if (filas.length) return filas;
      }
    }
    const arrays = Object.values(valor).filter(Array.isArray);
    for (const a of arrays) {
      const filas = buscarFilas(a, profundidad + 1);
      if (filas.length) return filas;
    }
  }
  return [];
}
function valorCampo(row, claves) {
  const entries = Object.entries(row || {});
  for (const clave of claves) {
    const hit = entries.find(([k, v]) => k.toLowerCase().replace(/[^a-z0-9]/g, '').includes(clave) && v != null && String(v).trim() !== '');
    if (hit) return hit[1];
  }
  return null;
}
function resumirSiniestros(payload) {
  const filas = buscarFilas(payload);
  const porAnio = {}, porMunicipio = {};
  let conFecha = 0, conMunicipio = 0;
  for (const row of filas) {
    const fecha = valorCampo(row, ['fecha', 'fechasin', 'fechaevento', 'fechaaccidente']);
    const anioMatch = String(fecha || '').match(/(?:19|20)\d{2}/);
    if (anioMatch) { porAnio[anioMatch[0]] = (porAnio[anioMatch[0]] || 0) + 1; conFecha++; }
    const municipio = valorCampo(row, ['municipio', 'nommun', 'municipioocurrencia']);
    if (municipio) { const m = String(municipio).trim(); porMunicipio[m] = (porMunicipio[m] || 0) + 1; conMunicipio++; }
  }
  return {
    disponible: filas.length > 0,
    totalRegistros: filas.length,
    registrosConFecha: conFecha,
    registrosConMunicipio: conMunicipio,
    municipiosUnicos: Object.keys(porMunicipio).length,
    porAnio: Object.entries(porAnio).sort((a,b) => a[0].localeCompare(b[0])).map(([anio,total]) => ({ anio, total })),
    porMunicipio: Object.entries(porMunicipio).sort((a,b) => b[1]-a[1]).slice(0, 10).map(([municipio,total]) => ({ municipio, total })),
    fuente: 'Instituto de Información Estadística y Geográfica de Jalisco (IIEG)',
    url: 'https://iieg.jalisco.gob.mx/datos-abiertos/es/dataset/sinestralimap-2015-2025'
  };
}
function extraerIndicador(html, etiqueta) {
  const plano = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ');
  const escaped = etiqueta.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = plano.match(new RegExp(escaped + '[\\s.:]*([0-9][0-9,.]*)', 'i'));
  if (!m) return null;
  const n = Number(m[1].replace(/[,.]/g, ''));
  return Number.isFinite(n) ? n : null;
}
rutas['ub-estadisticas'] = async (req, res) => {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return json(res, 405, { detail: 'Método no permitido.' }); }
  if (cacheEstadisticas && Date.now() < cacheEstadisticasHasta) {
    res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
    return json(res, 200, cacheEstadisticas);
  }
  const salida = { actualizado: new Date().toISOString(), siniestros: { disponible: false }, mibici: { disponible: false } };
  try {
    let payload;
    try {
      payload = JSON.parse(await obtenerTexto('https://apiiieg.jalisco.gob.mx/api/siniestralidad'));
    } catch (_) {}
    if (payload) salida.siniestros = resumirSiniestros(payload);
    else salida.siniestros = { disponible: false, error: 'La API del IIEG no respondió. Consulta el dataset oficial.', fuente: 'IIEG', url: 'https://iieg.jalisco.gob.mx/datos-abiertos/es/dataset/sinestralimap-2015-2025' };
  } catch (_) {}
  try {
    const html = await obtenerTexto('https://mibici.net/es/datos-abiertos/');
    const viajes = extraerIndicador(html, 'Total de viajes realizados');
    const registros = extraerIndicador(html, 'Registros totales');
    salida.mibici = {
      disponible: viajes !== null,
      viajesAcumulados: viajes,
      registros: registros,
      fuente: 'MiBici — Datos abiertos',
      url: 'https://mibici.net/es/datos-abiertos/',
      cobertura: 'Histórico de viajes descargable por mes y año; el total acumulado se actualiza en el portal de MiBici.'
    };
  } catch (_) {
    salida.mibici = { disponible: false, fuente: 'MiBici — Datos abiertos', url: 'https://mibici.net/es/datos-abiertos/' };
  }
  cacheEstadisticas = salida;
  cacheEstadisticasHasta = Date.now() + 15 * 60 * 1000;
  res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=1800');
  return json(res, 200, salida);
};
}

// ===================== /api/ub-live_reset =====================
{
// La cámara en vivo se procesa en el navegador; no hay sesión en el servidor que reiniciar.
rutas['ub-live_reset'] = (req, res) => json(res, 200, { status: 'reset_completado' });
}

rutas['ub-analyze'] = rutas['ub-analizar']; // alias en inglés

module.exports = (req, res) => {
  const ruta = (req.query && req.query.ruta) || new URL(req.url, 'http://x').pathname.split('/').pop();
  if (!rutas[ruta]) return json(res, 404, { detail: 'Ruta de API no disponible.' });
  return rutas[ruta](req, res);
};
module.exports.config = { api: { bodyParser: false } };
