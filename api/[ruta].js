// Todas las rutas /api/ub-* en una sola función (Vercel la resuelve por el nombre [ruta]).
const crypto = require('node:crypto');
const bloqueo = require('../js/ub-bloqueo');
const { http, atlas, llm } = require('../lib/ub-servidor');
const { cargarCorpus, responderChat, textoAforo, textoDocumento, preguntaDePredio, FUENTES_GIS, ETIQUETAS, CLAVES_CONTEO } = require('../lib/ub-normativa');
const { json, readJson, readRaw, parseMultipart, numeroOpcional, coordsValidas, ipDe, permitir, agotado, configLimites, mismoOrigen, bloquear, MAX_BODY } = http;
const { mejorarRespuesta } = llm;
const openaiWeb = require('../lib/ub-openai');
const { decidirRespaldoWeb } = require('../lib/ub-fallback-policy');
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
    const esDictamen = /\b(dictamen|ppdu|plan(es)? parcial(es)?)\b/.test(texto) && !/\b(que (es|son|significa\w*)|cuesta|costo)\b/.test(texto);
    const esMapa = esDictamen || (lat !== null && lon !== null && preguntaDePredio(pregunta));
    // Modo simple: contesta el RAG, sin modelo. Modo técnico: solo se contesta redactado con CUDA.
    const tecnico = !!memoria && memoria.nivel === 'tecnico';
    let out = base;
    if (tecnico || esMapa) {
      try {
        const sesion = leerSesion(req);
        const motor = sesion && sesion.motor ? { ...sesion.motor, modo: null } : undefined;
        out = await mejorarRespuesta(base, pregunta, { ip, exigirCuda: true, motor });
      } catch (e) {
        if (!e.cuda) throw e;
        out = { respuesta_texto: esMapa
          ? 'CUDA no está conectado, así que no contesto sobre dictámenes, PPDU ni puntos del mapa. Conecta el motor CUDA y vuelve a preguntar.'
          : 'El modo técnico necesita el motor CUDA y no pude obtener su respuesta. Conéctalo o cambia a modo simple.', memoria, sin_cuda: true };
      }
    }

    // Respaldo web cuando falta evidencia o la consulta exige verificar actualidad/fundamento.
    // Dictámenes y análisis de predios quedan excluidos: requieren evidencia GIS específica.
    const estadoRag = base.datos_normativos && base.datos_normativos.status;
    const respuestaRag = String(base.respuesta_texto || '');
    const politicaWeb = decidirRespaldoWeb({ pregunta, respuesta: respuestaRag, status: estadoRag });
    if (!tecnico && !esMapa && politicaWeb.debeConsultarWeb && politicaWeb.informativa) {
      const sinVerificar = politicaWeb.requiereVerificacion
        ? 'No puedo confirmar esta actualización o fundamento con la documentación local. Necesito una fuente institucional verificable antes de darte fechas, decretos o artículos como hechos.'
        : 'La documentación local no contiene evidencia suficiente para responder con fundamento. No voy a inventar una cita normativa.';
      if (!process.env.OPENAI_API_KEY) {
        out = { ...base, respuesta_texto: sinVerificar, generado_por: 'sin_respaldo', procedencia: 'sin_verificar', fuentes_web: [], respaldo_web: 'no_configurada' };
      } else {
        try {
          const respaldo = await openaiWeb.responderConWeb(pregunta, politicaWeb.sinEvidencia ? respuestaRag : '');
          if (respaldo) {
            out = { ...base, ...respaldo, memoria: base.memoria, datos_normativos: base.datos_normativos };
          } else {
            out = { ...base, respuesta_texto: 'No encontré fuentes institucionales suficientes para verificar esta respuesta. No puedo confirmar fechas, decretos ni artículos sin una referencia oficial.', generado_por: 'sin_respaldo', procedencia: 'sin_verificar', fuentes_web: [], respaldo_web: 'sin_fuentes' };
          }
        } catch (e) {
          console.warn('[urbin-openai-web] respaldo no disponible:', e.message);
          out = { ...base, respuesta_texto: 'No pude completar la verificación con fuentes institucionales. La respuesta queda sin confirmar; inténtalo más tarde.', generado_por: 'sin_respaldo', procedencia: 'sin_verificar', fuentes_web: [], respaldo_web: 'no_disponible' };
        }
      }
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
// Última semana publicada: IIEG (siniestros), MiBici (viajes) y CAMS/Open-Meteo (aire).
// No se generan cifras sintéticas. Si una fuente falla, se informa como no disponible.
{
let cacheEstadisticas = null;
let cacheEstadisticasHasta = 0;

const IIEG_PAGINA = 'https://iieg.jalisco.gob.mx/datos-abiertos/es/dataset/sinestralimap-2015-2025';
const IIEG_CSV = 'https://iieg.jalisco.gob.mx/datos-abiertos/dataset/f8d6ac8d-b97a-4a38-9867-98a58b5c90d6/resource/1e55c212-d849-402a-847c-0bc1d388fb9c/download/siniestralimap_2015-2025.csv';

async function descargar(url, ms = 12000) {
  const r = await fetch(url, { headers: { 'User-Agent': 'UrbanBuild/1.0 (panel estadistico; fuentes publicas)' }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error('Fuente respondió ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}
// El CSV puede venir en UTF-8 o en Latin-1.
function decodificar(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch (_) { return buf.toString('latin1'); }
}
function* filasCsv(texto) {
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c !== '"') campo += c;
      else if (texto[i + 1] === '"') { campo += '"'; i++; }
      else comillas = false;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo); yield fila; fila = []; campo = ''; }
    else if (c !== '\r') campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); yield fila; }
}
// Días como número entero, para recortar semanas. Acepta aaaa-mm-dd y dd/mm/aaaa.
function numeroDia(texto) {
  const t = String(texto || '').trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return Date.UTC(m[1], m[2] - 1, m[3]) / 864e5;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? Date.UTC(m[3], m[2] - 1, m[1]) / 864e5 : null;
}
const fechaIso = (dia) => new Date(dia * 864e5).toISOString().slice(0, 10);
const semanaVacia = (hasta) => Array.from({ length: 7 }, (_, i) => ({ fecha: fechaIso(hasta - 6 + i), total: 0 }));
function contar(mapa, nombre, muertes = 0) {
  const x = mapa.get(nombre) || { nombre, total: 0, fallecidos: 0 };
  x.total++; x.fallecidos += muertes;
  mapa.set(nombre, x);
}
// Cada fila es una persona involucrada; el siniestro se identifica con la columna `id`.
// Solo se cuentan los últimos 7 días que trae el archivo.
function resumirSiniestros(texto) {
  const filas = filasCsv(texto.replace(/^\uFEFF/, ''));
  const cab = (filas.next().value || []).map(c => c.trim().toLowerCase());
  // Nombres del CSV publicado; el diccionario del IIEG usa los segundos.
  const col = {};
  for (const [n, nombres] of Object.entries({ id: ['id'], fecha: ['fecha'], mun: ['mun', 'mun_xyint'], les: ['dherido', 'lesionado'], mue: ['dmuerto', 'muerto'] })) {
    col[n] = nombres.map(x => cab.indexOf(x)).find(x => x >= 0);
    if (col[n] === undefined) throw new Error('Falta la columna ' + nombres[0]);
  }
  let hasta = null;
  const recientes = [];
  for (const f of filas) {
    const dia = numeroDia(f[col.fecha]);
    if (dia === null || !(f[col.id] || '').trim()) continue;
    if (hasta === null || dia > hasta) hasta = dia;
    if (dia >= hasta - 13) recientes.push([dia, f]);
  }
  if (hasta === null) return { disponible: false, url: IIEG_PAGINA };
  // Desgloses opcionales: si el archivo no trae la columna, ese desglose se omite.
  const porSiniestro = { porMunicipio: col.mun, porHora: cab.indexOf('rango_hora'), porTipo: cab.indexOf('tipo_siniestro') };
  const porPersona = { porUsuario: cab.indexOf('tipo_usuario'), porEdad: cab.indexOf('rango_edad'), porSexo: cab.indexOf('sexo') };
  const grupos = {};
  const sumar = (columnas, f, muertes) => {
    for (const [clave, i] of Object.entries(columnas)) if (i >= 0) contar((grupos[clave] = grupos[clave] || new Map()), (f[i] || '').trim() || 'Sin datos', muertes);
  };
  const vistos = new Set(), anteriores = new Set(), porFecha = semanaVacia(hasta);
  let personas = 0, lesionados = 0, fallecidos = 0;
  for (const [dia, f] of recientes) {
    const id = f[col.id].trim();
    if (dia < hasta - 6) { if (dia >= hasta - 13) anteriores.add(id); continue; }
    personas++;
    const mue = Number(f[col.mue]) === 1 ? 1 : 0;
    lesionados += Number(f[col.les]) === 1 ? 1 : 0; fallecidos += mue;
    sumar(porPersona, f, mue);
    if (vistos.has(id)) continue;
    vistos.add(id);
    porFecha[dia - hasta + 6].total++;
    sumar(porSiniestro, f, 0);
  }
  return {
    disponible: true,
    desde: fechaIso(hasta - 6), hasta: fechaIso(hasta),
    siniestros: vistos.size, semanaAnterior: anteriores.size,
    personas, lesionados, fallecidos, porFecha,
    ...Object.fromEntries(Object.entries(grupos).map(([k, g]) => [k, [...g.values()]])),
    fuente: 'Instituto de Información Estadística y Geográfica de Jalisco (IIEG), CC BY 4.0',
    url: IIEG_PAGINA
  };
}
const MIBICI = 'https://mibici.net';
// Viajes de los últimos 7 días del archivo mensual más reciente.
function resumirViajes(texto, estaciones) {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/);
  const cab = lineas[0].split(',').map(c => c.replace(/"/g, '').trim().toLowerCase());
  const iInicio = cab.findIndex(c => c.startsWith('inicio')), iOrigen = cab.findIndex(c => c.startsWith('origen'));
  if (iInicio < 0 || iOrigen < 0) throw new Error('Columnas de MiBici no reconocidas: ' + cab.join('|'));
  let hasta = null;
  const recientes = [];
  for (let n = 1; n < lineas.length; n++) {
    const f = lineas[n].replace(/"/g, '').split(',');
    const dia = numeroDia(f[iInicio]);
    if (dia === null) continue;
    if (hasta === null || dia > hasta) hasta = dia;
    if (dia >= hasta - 13) recientes.push([dia, f]);
  }
  if (hasta === null) throw new Error('MiBici sin fechas reconocibles');
  const porFecha = semanaVacia(hasta), origenes = new Map(), horas = new Map();
  let viajes = 0, semanaAnterior = 0;
  for (const [dia, f] of recientes) {
    if (dia < hasta - 6) { if (dia >= hasta - 13) semanaAnterior++; continue; }
    viajes++;
    porFecha[dia - hasta + 6].total++;
    const hora = f[iInicio].match(/[ T](\d{1,2}):/);
    if (hora) contar(horas, hora[1].padStart(2, '0') + ':00');
    const id = (f[iOrigen] || '').trim();
    contar(origenes, estaciones.get(id) || 'Estación ' + id);
  }
  return {
    disponible: true,
    desde: fechaIso(hasta - 6), hasta: fechaIso(hasta),
    viajes, semanaAnterior, porFecha,
    porHora: [...horas.values()],
    estaciones: [...origenes.values()].sort((a, b) => b.total - a.total).slice(0, 10),
    url: MIBICI + '/es/datos-abiertos/'
  };
}
async function consultarMibici() {
  const html = decodificar(await descargar(MIBICI + '/es/datos-abiertos/'));
  const enlaces = (patron) => (html.match(patron) || []).sort((a, b) => a.slice(a.lastIndexOf('/')).localeCompare(b.slice(b.lastIndexOf('/'))));
  const viajes = enlaces(/\/site\/assets\/files\/\d+\/datos_abiertos_\d{4}_\d{2}[^"']*?\.csv/g).pop();
  const nombres = enlaces(/\/site\/assets\/files\/\d+\/nomenclatura_[^"']*?\.csv/g).pop();
  if (!viajes) throw new Error('No se encontró el archivo mensual de MiBici');
  const estaciones = new Map();
  if (nombres) {
    try {
      let primera = true;
      for (const f of filasCsv(decodificar(await descargar(MIBICI + nombres)))) {
        if (primera) { primera = false; continue; }
        if (f[0] && f[1]) estaciones.set(f[0].trim(), f[1].trim());
      }
    } catch (e) { console.warn('estadisticas MiBici nombres:', e.message); }
  }
  return resumirViajes(decodificar(await descargar(MIBICI + viajes, 40000)), estaciones);
}
// Calidad del aire: estimación de modelo (CAMS vía Open-Meteo), no estaciones de medición.
const AIRE = 'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=20.6736&longitude=-103.344&hourly=pm2_5,pm10,ozone,nitrogen_dioxide&past_days=6&forecast_days=1&timezone=America%2FMexico_City';
// Fecha y hora de Guadalajara, como 'aaaa-mm-dd hh:mm'.
const ahoraLocal = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Mexico_City' });
function resumirAire(datos) {
  const h = datos.hourly, claves = ['pm2_5', 'pm10', 'ozone', 'nitrogen_dioxide'];
  // Hoy y los 6 días anteriores. Las horas que aún no llegan son pronóstico y no se cuentan.
  const limite = ahoraLocal().slice(0, 13).replace(' ', 'T');
  const pasadas = h.time.map(t => t.slice(0, 13) <= limite);
  const dias = [...new Set(h.time.filter((t, i) => pasadas[i]).map(t => t.slice(0, 10)))].slice(-7);
  const media = (clave, filtro) => {
    const v = h[clave].filter((x, i) => x !== null && pasadas[i] && filtro(h.time[i].slice(0, 10)));
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
  };
  if (!dias.length) return { disponible: false };
  return {
    disponible: true, desde: dias[0], hasta: dias[dias.length - 1],
    promedio: Object.fromEntries(claves.map(c => [c, media(c, d => dias.includes(d))])),
    porFecha: dias.map(fecha => ({ fecha, total: media('pm2_5', d => d === fecha) }))
  };
}
// Camiones troncales, alimentadores y tren: INEGI publica cifras mensuales en boletín PDF.
// Se copian aquí a mano; al salir un boletín nuevo hay que actualizar mes y valores.
const TRANSPORTE = {
  disponible: true,
  mes: 'octubre 2026', mesAnterior: 'octubre 2025', publicado: '21 de diciembre de 2026',
  total: 31.4, totalAnterior: 31.6,
  sistemas: [
    ['Tren Eléctrico', 15.9, 15.9],
    ['Mi Macro Periférico (troncal)', 8.1, 9.1],
    ['Macrobús (troncal)', 3.1, 3.2],
    ['Mi Macro Periférico (alimentadores)', 1.7, 1.9],
    ['SITREN (desde 2026 incluye trolebús y eléctricos)', 1.6, 0.2],
    ['Macrobús (alimentadores)', 0.9, 1.0],
    ['Mi Transporte Eléctrico', null, 0.2],
    ['Trolebús', null, 0.1]
  ].map(([nombre, total, anterior]) => ({ nombre, total, anterior })),
  url: 'https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/transporteurbano/trans_urb2026_12.pdf'
};
rutas['ub-estadisticas'] = async (req, res) => {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return json(res, 405, { detail: 'Método no permitido.' }); }
  if (cacheEstadisticas && Date.now() < cacheEstadisticasHasta) return json(res, 200, cacheEstadisticas);
  const fuentes = {
    siniestros: descargar(IIEG_CSV, 30000).then(b => resumirSiniestros(decodificar(b))),
    mibici: consultarMibici(),
    aire: descargar(AIRE).then(b => resumirAire(JSON.parse(decodificar(b))))
  };
  const resultados = await Promise.allSettled(Object.values(fuentes));
  const salida = { actualizado: new Date().toISOString(), hoy: ahoraLocal().slice(0, 10), transporte: TRANSPORTE };
  Object.keys(fuentes).forEach((nombre, i) => {
    const r = resultados[i];
    if (r.status === 'fulfilled') salida[nombre] = r.value;
    else { console.warn('estadisticas ' + nombre + ':', r.reason.message); salida[nombre] = { disponible: false }; }
  });
  // Solo se guarda una respuesta completa, para reintentar pronto si una fuente falló.
  if (Object.keys(fuentes).every(n => salida[n].disponible)) {
    cacheEstadisticas = salida;
    cacheEstadisticasHasta = Date.now() + 60 * 60 * 1000;
  }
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
