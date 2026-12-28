// ===== ub-engine.test.js =====
{
const test = require('node:test');
const assert = require('node:assert');
const E = require('../lib/ub-normativa');

test('catálogo de claves del Reglamento (Art. 23-25)', () => {
  const c = E.cargarCorpus();
  assert.strictEqual(c.buscarClave('CV').nombre, 'Comercio vecinal');
  assert.ok(c.buscarClave('H3-U'));
  assert.strictEqual(c.buscarClave('CS'), null); // clave municipal: no está en el catálogo estatal
});

test('chat de predio lee la zonificación y no inventa la clave', async () => {
  const gis = { 'Guadalajara E3 Zonificación primaria': { status: 'consultado', features: [{ properties: { OBJECTID: 1, Nombre_Dis: 'D-1 Centro Metropolitano', area: 16459509.17, uso: 'CS', zoni_prim: 'CS' } }] } };
  const r = await E.responderChat(E.cargarCorpus(), { pregunta: 'zonificación y uso de suelo de este predio', lat: 20.67, lon: -103.34, gis });
  assert.match(r.respuesta_texto, /La clave de zona CS no figura en el catálogo estatal/);
  assert.doesNotMatch(r.respuesta_texto, /1,645\.95 ha/); // el dato crudo del mapa solo sale con "más detalle"
  const d = await E.responderChat(E.cargarCorpus(), { pregunta: 'zonificación y uso de suelo de este predio', lat: 20.67, lon: -103.34, gis, memoria: { nivel: 'tecnico' } });
  assert.match(d.respuesta_texto, /1,645\.95 ha/);
  assert.doesNotMatch(d.respuesta_texto, /OBJECTID/);
});

test('fragmentos no arrancan a media palabra', () => {
  const f = E.fragmento('rvados para sillas de ruedas será de cinco por cada cien personas.', new Set(['silla']));
  assert.ok(!/^rvados/.test(f));
});

test('texto de aforo con muchos vehículos', () => {
  const r = E.textoAforo(E.cargarCorpus(), { conteo: { vehiculos: 38 }, tipo: 'imagen', nombre: 'x.png' });
  assert.strictEqual(r.total, 38);
  assert.match(r.texto, /densidad alta/);
  assert.ok(r.sugerencias.length > 0);
});

// ------------------------------------------------------------------ conversación

const hablar = async (preguntas, extra = {}) => {
  const c = E.cargarCorpus(); let memoria = null; const out = [];
  for (const pregunta of preguntas) { const r = await E.responderChat(c, { pregunta, memoria, ...extra }); memoria = r.memoria; out.push(r); }
  return out;
};

test('la primera respuesta es corta, sin encabezados en mayúsculas y con pregunta de seguimiento', async () => {
  const [r] = await hablar(['¿Cómo deben ser las banquetas?']);
  assert.match(r.respuesta_texto, /En pocas palabras:/);
  assert.ok(r.respuesta_texto.length < 1400, `muy larga: ${r.respuesta_texto.length}`);
  assert.doesNotMatch(r.respuesta_texto, /^[A-ZÁÉÍÓÚÑ ]{8,}$/m);
  assert.match(r.respuesta_texto, /\?\s*$/); // termina preguntando si falta algo
  assert.ok(r.sugerencias.length >= 2 && r.sugerencias.length <= 4);
  assert.strictEqual(r.memoria.ultimo.tema, 'peatonal');
});

test('"no entendí", "un ejemplo" y "más detalle" siguen el tema anterior', async () => {
  const [, facil, ejemplo, detalle] = await hablar(['¿Cómo deben ser las banquetas?', 'no entendí', 'dame un ejemplo', 'más detalle']);
  assert.match(facil.respuesta_texto, /más sencillo/);
  assert.match(ejemplo.respuesta_texto, /Un ejemplo:/);
  assert.match(detalle.respuesta_texto, /Criterios técnicos de banquetas/);
  assert.match(detalle.respuesta_texto, /Fundamento normativo/);
});

test('recuerda lo que la persona cuenta y lo usa en la respuesta', async () => {
  const r = await hablar(['¿Qué puedo construir en mi terreno?', 'tengo una casa de 120 m2 en Zapopan', '¿Cuántos cajones de estacionamiento necesito?']);
  assert.strictEqual(r[1].memoria.municipio, 'Zapopan');
  assert.strictEqual(r[1].memoria.m2, 120);
  assert.match(r[1].respuesta_texto, /Listo, lo anoto/);
  assert.match(r[2].respuesta_texto, /Para tu proyecto \(casa o vivienda, unos 120 m2 en Zapopan\)/);
  assert.doesNotMatch(r[2].respuesta_texto, /metros cuadrados tiene/); // ya lo dijo: no se vuelve a preguntar
});

test('una pregunta sin signos no se toma como un dato para anotar', async () => {
  for (const q of ['quiero saber si puedo poner una tienda en mi casa', 'necesito saber que puedo construir en mi casa']) {
    const [r] = await hablar([q]);
    assert.doesNotMatch(r.respuesta_texto, /Listo, lo anoto/, q);
  }
});

test('negocio en casa: distingue giros de barrio que caben y que no, con fundamento', async () => {
  const si = (await hablar(['quiero saber si puedo poner una tienda en mi casa']))[0].respuesta_texto;
  assert.match(si, /Puede que sí/); assert.match(si, /50 m2/); assert.match(si, /Art\. 28 y 54/);
  const no = (await hablar(['¿puedo poner un taller mecánico en mi casa?']))[0].respuesta_texto;
  assert.match(no, /en principio no/);
  assert.match((await hablar(['puedo poner un taller de costura en mi casa']))[0].respuesta_texto, /Puede que sí/);
  assert.doesNotMatch((await hablar(['¿cuántos cajones necesito para una tienda en mi casa?']))[0].respuesta_texto, /Puede que sí/);
});

test('esquinas, costo de licencia y preguntas fuera de tema se contestan directo', async () => {
  const [, esquina] = await hablar(['¿qué pendiente debe tener una rampa?', 'y en esquinas?']);
  assert.match(esquina.respuesta_texto, /10 % como máximo/); assert.match(esquina.respuesta_texto, /Art\. 249/);
  assert.match((await hablar(['cuanto cuesta la licencia de construccion']))[0].respuesta_texto, /Ley de Ingresos/);
  assert.match((await hablar(['dame la receta de un pastel']))[0].respuesta_texto, /no lo puedo contestar/);
  assert.doesNotMatch((await hablar(['¿cuánto cuesta la licencia de conducir?']))[0].respuesta_texto, /construcción se pagan/);
});

test('contesta completo sin pedir datos que haya que investigar', async () => {
  const [a, b] = await hablar(['¿Cuántos cajones de estacionamiento necesito?', 'un local comercial de 80 m2']);
  assert.match(a.respuesta_texto, /Restaurante, bar, cine o salón de baile: 1 cajón por cada 7\.5 m2/);
  assert.match(a.respuesta_texto, /4 cajones en densidad mínima \(H1\)/);
  assert.doesNotMatch(a.respuesta_texto, /Para afinar|Qué quieres hacer|metros cuadrados tiene/);
  assert.strictEqual(b.memoria.tipo, 'local comercial');
  assert.match(b.respuesta_texto, /Tu local de 80 m2: si es restaurante, unos 11 cajones; si es ferretería, unos 2/); // contesta de nuevo con sus datos
});

test('sin ubicación, "qué puedo construir" da los valores por tipo de zona en vez de pedir el mapa', async () => {
  const [r] = await hablar(['¿Qué puedo construir en mi terreno?']);
  assert.match(r.respuesta_texto, /H3, densidad media: lote desde 140 m2, COS 0\.7 y CUS 1\.4/);
  assert.doesNotMatch(r.respuesta_texto, /Para afinar/);
});

test('cada tema trae sus propias cifras y no repite el mismo esqueleto', async () => {
  const r = await hablar(['¿Cómo deben ser las banquetas?', '¿Cuánto debo ceder en un fraccionamiento?']);
  assert.match(r[0].respuesta_texto, /0\.90 m de ancho y 2\.10 m de alto/);
  assert.match(r[1].respuesta_texto, /15 % de la superficie bruta/);
});

test('"¿qué es el COS?" se contesta con la definición y las siglas no se repiten', async () => {
  const [a, b] = await hablar(['¿Qué es el COS y el CUS?', '¿Qué puedo construir en mi terreno?']);
  assert.match(a.respuesta_texto, /COS \(Coeficiente de Ocupación del Suelo\)/);
  assert.ok(a.memoria.glos.includes('COS') && a.memoria.glos.includes('CUS'));
  assert.doesNotMatch(b.respuesta_texto, /Plan Parcial \(PPDU \(/); // sin paréntesis anidados
});

test('saludo, gracias y olvidar', async () => {
  const [h, , o] = await hablar(['hola', 'gracias', 'olvida todo']);
  assert.match(h.respuesta_texto, /Soy URBIN/);
  assert.strictEqual(h.sugerencias.length, 4);
  assert.strictEqual(o.memoria.turnos, 0);
  assert.deepStrictEqual(o.memoria.temas, []);
});

test('"sí" a la pregunta de cierre da más detalle', async () => {
  const [, si] = await hablar(['¿Cómo deben ser las rampas?', 'sí']);
  assert.match(si.respuesta_texto, /Fundamento normativo/);
});

test('la memoria que llega del navegador se sanea', () => {
  const C = require('../lib/ub-normativa').conversacion;
  const m = C.limpiarMemoria({ turnos: 'x', temas: ['peatonal', '<script>'], municipio: 'Narnia', tipo: '<b>casa</b>', m2: -5, nivel: 'root', glos: ['COS', 'XSS'], ultimo: { tema: 'zzz' }, pendiente: { campo: 'rm -rf' } });
  assert.deepStrictEqual(m.temas, ['peatonal']);
  assert.strictEqual(m.municipio, undefined);
  assert.strictEqual(m.tipo, 'bcasab');
  assert.strictEqual(m.m2, undefined);
  assert.strictEqual(m.nivel, 'casual');
  assert.deepStrictEqual(m.glos, ['COS']);
  assert.strictEqual(m.ultimo, undefined);
  assert.strictEqual(m.pendiente, undefined);
});

test('sin coincidencias ofrece temas en vez de un error', async () => {
  const [r] = await hablar(['asdf qwerty']);
  assert.match(r.respuesta_texto, /No tengo eso cargado/);
  assert.strictEqual(r.sugerencias.length, 4);
});

test('rampas: no da un solo número, distingue edificios (6 %) y esquinas (10 %)', async () => {
  const [r] = await hablar(['¿Cómo deben ser las rampas?']);
  assert.match(r.respuesta_texto, /6 % en las rampas de acceso a un edificio y hasta 10 % en las rampas de las esquinas/);
  assert.match(r.respuesta_texto, /Reglamento de Zonificación, Art\. 248/);
});

test('pregunta vacía no inventa una respuesta y una imagen sin detecciones no cita normas ajenas', async () => {
  const c = E.cargarCorpus();
  const v = await E.responderChat(c, { pregunta: '   ' });
  assert.match(v.respuesta_texto, /Escribe tu duda/);
  assert.ok(v.sugerencias.length >= 3);
  const r = E.textoAforo(c, { tipo: 'imagen', conteo: {} });
  assert.match(r.texto, /No detecté/);
  assert.doesNotMatch(r.texto, /Art\. \d+/);
});

test('"analiza esto" sobre una imagen no se toma como pregunta normativa', () => {
  const c = E.cargarCorpus();
  const gen = E.textoAforo(c, { tipo: 'imagen', conteo: {}, consulta: 'analiza esto' });
  assert.doesNotMatch(gen.texto, /Art\. \d+/);
  const real = E.textoAforo(c, { tipo: 'imagen', conteo: { peatones: 3 }, consulta: '¿cómo deben ser las banquetas para estos peatones?' });
  assert.match(real.texto, /Sobre tu pregunta, esto dice la norma/);
});
}

// ===== ub-llm.test.js =====
{
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const llm = require('../lib/ub-servidor').llm;
const { permitir, ipDe, reiniciarLimites } = require('../lib/ub-servidor').http;
const { revisarCifras, parejas } = llm;

const BASE = 'Qué dice la norma:\n- Reglamento de Zonificación, Art. 42 (pág. 12): "El COS máximo es 0.70 y el CUS 2.10 para MC-3." Cajones: 4.';
const OUT = () => ({ respuesta_texto: BASE, datos_normativos: { status: 'con_fundamento' }, contexto_gis: { sources: {} }, sugerencias: ['a'], memoria: { turnos: 1 } });
const SALUDO = () => ({ respuesta_texto: '¡Hola! Soy URBIN. Te ayudo con dudas de construcción y movilidad en Guadalajara.', datos_normativos: { status: 'conversacion' }, contexto_gis: { sources: {} } });
const BUENA = 'En tu zona el **COS máximo es 0.70** y el CUS 2.10 (Reglamento de Zonificación, Art. 42, pág. 12). ¿Cuánto mide tu predio?';

const ENV_BASE = { URBIN_LLM_URL: 'https://motor.example', URBIN_API_BASE_URL: '', URBIN_CUDA_MODO: '', URBIN_LLM: '' };

function conFetch(fn, env = {}) {
  const e = { ...ENV_BASE, ...env };
  const prevFetch = global.fetch, prevEnv = {};
  for (const k of Object.keys(e)) { prevEnv[k] = process.env[k]; process.env[k] = e[k]; }
  global.fetch = fn;
  return async (cuerpo) => {
    try { return await cuerpo(); }
    finally {
      global.fetch = prevFetch;
      for (const k of Object.keys(e)) { if (prevEnv[k] === undefined) delete process.env[k]; else process.env[k] = prevEnv[k]; }
    }
  };
}
const respuesta = (texto, { status = 200, gpu = true } = {}) =>
  ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => ({ texto, gpu, gpu_pct: gpu ? 100 : 0 }) });

test('cifrasRespaldadas acepta cifras de la evidencia y rechaza inventadas', () => {
  assert.equal(llm.cifrasRespaldadas('El COS es 0,70 y el CUS 2.10.', BASE, ''), true);
  assert.equal(llm.cifrasRespaldadas('El COS es 0.85.', BASE, ''), false);
  assert.equal(llm.cifrasRespaldadas('1. Revisa.\n2. Confirma el Art. 42.', BASE, ''), true);
});

test('critico: la respuesta normativa se redacta con CUDA y se limpia el formato', async () => {
  await conFetch(async (url, init) => {
    assert.equal(url, 'https://motor.example/api/v1/llm');
    assert.ok(JSON.parse(init.body).messages[1].content.includes('RESPUESTA BASE'));
    return respuesta('<think>x</think>' + BUENA);
  })(async () => {
    const out = await llm.mejorarRespuesta(OUT(), '¿cuál es el cos?');
    assert.equal(out.generado_por, 'llm');
    assert.equal(out.motor, 'cuda');
    assert.ok(!out.respuesta_texto.includes('*') && !out.respuesta_texto.includes('think'));
    assert.deepEqual(out.sugerencias, ['a']);
  });
});

test('critico: un saludo no usa el LLM', async () => {
  let llamado = false;
  await conFetch(async () => { llamado = true; return respuesta(BUENA); })(async () => {
    const s = SALUDO();
    assert.strictEqual(await llm.mejorarRespuesta(s, 'hola'), s);
  });
  assert.equal(llamado, false);
});

test('critico: sin CUDA (motor caído, CPU o sin configurar) entrega el motor de reglas con aviso', async () => {
  for (const fn of [async () => respuesta('', { status: 503 }), async () => { throw new Error('red'); }, async () => respuesta(BUENA, { gpu: false })]) {
    await conFetch(fn)(async () => {
      const out = await llm.mejorarRespuesta(OUT(), 'cos');
      assert.equal(out.generado_por, 'reglas');
      assert.ok(out.respuesta_texto.startsWith(BASE) && out.respuesta_texto.includes('motor CUDA no estuvo disponible'));
    });
  }
});

test('critico: sin motor configurado no se muestra ningún aviso al visitante', async () => {
  await conFetch(async () => respuesta(BUENA), { URBIN_LLM_URL: '' })(async () => {
    const out = OUT();
    assert.strictEqual(await llm.mejorarRespuesta(out, 'cos'), out);
  });
});

test('critico: descarta el LLM si inventa una cifra', async () => {
  await conFetch(async () => respuesta('El COS máximo es 0.90 según el Reglamento de Zonificación, Art. 42, pág. 12. ¿Algo más?'))(async () => {
    const out = await llm.mejorarRespuesta(OUT(), 'cos');
    assert.equal(out.generado_por, 'reglas');
    assert.ok(out.respuesta_texto.startsWith(BASE));
  });
});

test('estricto: todo pasa por CUDA, también el saludo', async () => {
  await conFetch(async () => respuesta('¡Hola! Soy URBIN y te ayudo con dudas de construcción y movilidad en Guadalajara. ¿Qué quieres saber?'), { URBIN_CUDA_MODO: 'estricto' })(async () => {
    const out = await llm.mejorarRespuesta(SALUDO(), 'hola');
    assert.equal(out.motor, 'cuda');
  });
});

test('estricto: sin CUDA responde 503 y no cae al motor de reglas', async () => {
  for (const fn of [async () => { throw new Error('red'); }, async () => respuesta(BUENA, { gpu: false })]) {
    await conFetch(fn, { URBIN_CUDA_MODO: 'estricto' })(async () => {
      await assert.rejects(() => llm.mejorarRespuesta(OUT(), 'cos'), (e) => e.statusCode === 503 && /modo estricto/.test(e.message));
    });
  }
  await conFetch(async () => respuesta(BUENA), { URBIN_CUDA_MODO: 'estricto', URBIN_LLM_URL: '' })(async () => {
    await assert.rejects(() => llm.mejorarRespuesta(OUT(), 'cos'), (e) => e.statusCode === 503);
  });
});

test('estricto: reintenta una vez si el modelo inventa una cifra', async () => {
  let n = 0;
  await conFetch(async () => (++n === 1 ? respuesta('El COS es 0.99, Art. 42, pág. 12. ¿Más dudas sobre tu predio hoy?') : respuesta(BUENA)), { URBIN_CUDA_MODO: 'estricto' })(async () => {
    const out = await llm.mejorarRespuesta(OUT(), 'cos');
    assert.equal(out.motor, 'cuda');
    assert.equal(n, 2);
  });
});

test('opcional: sin CUDA conserva la respuesta original sin aviso; off no llama', async () => {
  await conFetch(async () => { throw new Error('red'); }, { URBIN_CUDA_MODO: 'opcional' })(async () => {
    const original = OUT();
    assert.strictEqual(await llm.mejorarRespuesta(original, 'cos'), original);
  });
  let llamado = false;
  await conFetch(async () => { llamado = true; return respuesta(BUENA); }, { URBIN_CUDA_MODO: 'off' })(async () => {
    const original = OUT();
    assert.strictEqual(await llm.mejorarRespuesta(original, 'cos'), original);
  });
  assert.equal(llamado, false);
});

// ---- límite de uso ----
const BASE_LIM = 'Qué dice la norma:\n- Reglamento de Zonificación, Art. 42 (pág. 12): "El COS máximo es 0.70 y el CUS 2.10 para MC-3." Cajones: 4.';
const OUT_LIM = () => ({ respuesta_texto: BASE_LIM, datos_normativos: { status: 'con_fundamento' }, contexto_gis: { sources: {} } });
const BUENA_LIM = 'En tu zona el COS máximo es 0.70 y el CUS 2.10 (Reglamento de Zonificación, Art. 42, pág. 12). ¿Cuánto mide tu predio?';

test('permitir: bloquea al pasar el máximo y libera al terminar la ventana', () => {
  reiniciarLimites();
  const t0 = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(permitir('x', 3, 60000, t0 + i).ok, true);
  const r = permitir('x', 3, 60000, t0 + 10);
  assert.equal(r.ok, false);
  assert.ok(r.reintentarEn >= 1 && r.reintentarEn <= 60);
  assert.equal(permitir('otra', 3, 60000, t0 + 10).ok, true, 'otra clave no se ve afectada');
  assert.equal(permitir('x', 3, 60000, t0 + 60001).ok, true, 'la ventana se liberó');
});

test('ipDe usa el primer valor de x-forwarded-for', () => {
  assert.equal(ipDe({ headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' } }), '1.2.3.4');
  assert.equal(ipDe({ headers: {}, socket: { remoteAddress: '9.9.9.9' } }), '9.9.9.9');
});

test('tope por minuto del LLM: la 3.ª consulta cae al motor de reglas con aviso y sin llamar al modelo', async () => {
  reiniciarLimites();
  const prev = { f: global.fetch, u: process.env.URBIN_LLM_URL, m: process.env.URBIN_CUDA_MODO, l: process.env.URBIN_LIMITE_LLM_MIN };
  process.env.URBIN_LLM_URL = 'https://motor.example'; process.env.URBIN_CUDA_MODO = 'critico'; process.env.URBIN_LIMITE_LLM_MIN = '2';
  let llamadas = 0;
  global.fetch = async () => { llamadas++; return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ texto: BUENA_LIM, gpu: true }) }; };
  try {
    const a = await llm.mejorarRespuesta(OUT_LIM(), '¿cos?', { ip: '1.1.1.1' });
    const b = await llm.mejorarRespuesta(OUT_LIM(), '¿cos?', { ip: '1.1.1.1' });
    const c = await llm.mejorarRespuesta(OUT_LIM(), '¿cos?', { ip: '1.1.1.1' });
    assert.equal(a.generado_por, 'llm'); assert.equal(b.generado_por, 'llm');
    assert.equal(c.generado_por, 'reglas');
    assert.equal(llamadas, 2);
    const otra = await llm.mejorarRespuesta(OUT_LIM(), '¿cos?', { ip: '2.2.2.2' });
    assert.equal(otra.generado_por, 'llm', 'otra IP conserva su cupo');
  } finally {
    global.fetch = prev.f;
    for (const [k, v] of [['URBIN_LLM_URL', prev.u], ['URBIN_CUDA_MODO', prev.m], ['URBIN_LIMITE_LLM_MIN', prev.l]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    reiniciarLimites();
  }
});

test('modo estricto: al agotar el cupo responde 503 en lugar de usar el motor de reglas', async () => {
  reiniciarLimites();
  const prev = { f: global.fetch, u: process.env.URBIN_LLM_URL, m: process.env.URBIN_CUDA_MODO, l: process.env.URBIN_LIMITE_LLM_DIA };
  process.env.URBIN_LLM_URL = 'https://motor.example'; process.env.URBIN_CUDA_MODO = 'estricto'; process.env.URBIN_LIMITE_LLM_DIA = '1';
  global.fetch = async () => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ texto: BUENA_LIM, gpu: true }) });
  try {
    await llm.mejorarRespuesta(OUT_LIM(), '¿cos?', { ip: '3.3.3.3' });
    await assert.rejects(() => llm.mejorarRespuesta(OUT_LIM(), '¿cos?', { ip: '3.3.3.3' }), (e) => e.statusCode === 503);
  } finally {
    global.fetch = prev.f;
    for (const [k, v] of [['URBIN_LLM_URL', prev.u], ['URBIN_CUDA_MODO', prev.m], ['URBIN_LIMITE_LLM_DIA', prev.l]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    reiniciarLimites();
  }
});

// ---- validación de cifras con unidad ----
const RAMPAS = 'Qué dice la norma:\n- Art. 248: las rampas de acceso a edificios tendrán una pendiente máxima de 6 %.\n- Art. 249: las rampas de esquina en banquetas tendrán una pendiente máxima de 10 %. La banqueta mide 1.50 m de ancho.';

test('parejas reconoce cifra y unidad, incluso con palabras y m²', () => {
  const p = parejas('Pendiente de seis por ciento, 120 m² y 1,5 metros, 4 cajones.');
  assert.deepEqual(p.map((x) => `${x.valor}/${x.unidad}`), ['6/pct', '120/m2', '1.5/m', '4/cajon']);
});

test('acepta una paráfrasis fiel', () => {
  assert.equal(revisarCifras('Una rampa de esquina puede llegar a 10 % de pendiente y la banqueta debe medir 1,5 m.', RAMPAS, ''), null);
  assert.equal(revisarCifras('Para entrar a un edificio la rampa no pasa de seis por ciento.', RAMPAS, ''), null);
});

test('rechaza una cifra con otra unidad', () => {
  assert.match(revisarCifras('La banqueta debe medir 1.5 %.', RAMPAS, ''), /unidad/);
});

test('rechaza una cifra en palabras que no está en la norma', () => {
  assert.match(revisarCifras('La pendiente máxima es de ocho por ciento.', RAMPAS, ''), /no aparece/);
});

test('rechaza el cambio de lugar de dos cifras de la misma unidad (6 % contra 10 %)', () => {
  assert.match(revisarCifras('Las rampas de acceso a edificios pueden tener hasta 10 % de pendiente.', RAMPAS, ''), /otro concepto/);
});

test('cifras sin unidad no se evalúan aquí y la pregunta también respalda', () => {
  assert.equal(revisarCifras('Revisa el Art. 248 y la pág. 3.', RAMPAS, ''), null);
  assert.equal(revisarCifras('Para tus 120 m² aplica lo mismo.', RAMPAS, 'Tengo un terreno de 120 m²'), null);
});


// ---- conexión del motor desde el panel ----
const atlasMod = require('../lib/ub-servidor').atlas;
const motorApi = (req, res) => require('../api/[ruta]')(Object.assign(req, { url: '/api/ub-motor' }), res);
const { reiniciarLimites: reiniciarLim } = require('../lib/ub-servidor').http;

function conEntorno(vars, cuerpo) {
  const prev = {}; for (const k of Object.keys(vars)) { prev[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; }
  return Promise.resolve().then(cuerpo).finally(() => { for (const k of Object.keys(prev)) { if (prev[k] === undefined) delete process.env[k]; else process.env[k] = prev[k]; } });
}
async function llamarMotor(cuerpo, clave = 'clave-de-prueba-larga-123', ip = '8.8.8.8') {
  const req = { method: 'POST', headers: { 'x-admin-key': clave, 'x-forwarded-for': ip }, body: cuerpo };
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.cuerpo = JSON.parse(b); } };
  await motorApi(req, res);
  return res;
}
const SALUD_OK = { status: 'online', device: 'RTX 5050', llm_model: 'qwen3.5:9b-q4_K_M' };
const fetchMotor = async (url) => (String(url).endsWith('/api/v1/ub-health')
  ? { ok: true, status: 200, json: async () => SALUD_OK }
  : { ok: true, status: 200, json: async () => ({ texto: 'listo', gpu: true, gpu_pct: 100, modelo: 'qwen3.5' }) });

test('normalizarOrigen: solo https público, sin IP, ruta ni puertos raros', async () => {
  llm._ponerResolutor(async (h) => [{ address: h === 'interno.example' ? '10.0.0.5' : '104.16.1.1' }]);
  assert.equal(await llm.normalizarOrigen('https://algo.trycloudflare.com/'), 'https://algo.trycloudflare.com');
  assert.equal(await llm.normalizarOrigen(' https://algo.trycloudflare.com/api/v1 '), 'https://algo.trycloudflare.com');
  for (const mala of ['http://algo.trycloudflare.com', 'https://localhost', 'https://127.0.0.1', 'https://[::1]', 'https://algo.example:8443', 'https://u:p@algo.example', 'https://algo.example/otra/ruta', 'https://interno.example', 'algo', '']) {
    await assert.rejects(() => llm.normalizarOrigen(mala), (e) => e.statusCode === 400, mala);
  }
});

test('esPrivada reconoce rangos privados IPv4 e IPv6', () => {
  for (const ip of ['10.1.1.1', '127.0.0.1', '169.254.169.254', '172.16.0.1', '192.168.1.1', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']) assert.equal(llm.esPrivada(ip), true, ip);
  for (const ip of ['8.8.8.8', '104.16.1.1', '172.32.0.1']) assert.equal(llm.esPrivada(ip), false, ip);
});

test('la clave del motor se cifra y se descifra, y no se guarda en claro', () => conEntorno({ URBIN_ADMIN_CLAVE: 'clave-de-prueba-larga-123' }, () => {
  const c = atlasMod.cifrar('clave-del-motor-123');
  assert.ok(!c.includes('clave-del-motor'));
  assert.equal(atlasMod.descifrar(c), 'clave-del-motor-123');
  process.env.URBIN_ADMIN_CLAVE = 'otra';
  assert.throws(() => atlasMod.descifrar(c));
}));

test('panel: sin URBIN_ADMIN_CLAVE el endpoint está apagado (503)', () => conEntorno({ URBIN_ADMIN_CLAVE: undefined }, async () => {
  reiniciarLim();
  const r = await llamarMotor({ accion: 'estado' });
  assert.equal(r.statusCode, 503);
}));

test('panel: clave incorrecta da 401 y tras 5 fallos se bloquea (429) incluso con la clave buena', () => conEntorno({ URBIN_ADMIN_CLAVE: 'clave-de-prueba-larga-123' }, async () => {
  reiniciarLim();
  for (let i = 0; i < 5; i++) assert.equal((await llamarMotor({ accion: 'estado' }, 'mala', '9.9.9.9')).statusCode, 401);
  assert.equal((await llamarMotor({ accion: 'estado' }, 'clave-de-prueba-larga-123', '9.9.9.9')).statusCode, 429);
  assert.equal((await llamarMotor({ accion: 'estado' }, 'clave-de-prueba-larga-123', '5.5.5.5')).statusCode, 200, 'otra IP no se ve afectada');
  reiniciarLim();
}));

test('panel: probar valida la URL y reporta salud y GPU sin guardar nada', () => conEntorno({ URBIN_ADMIN_CLAVE: 'clave-de-prueba-larga-123', MONGODB_URI: undefined }, async () => {
  reiniciarLim(); llm._ponerResolutor(async () => [{ address: '104.16.1.1' }]);
  const prevFetch = global.fetch; global.fetch = fetchMotor;
  try {
    const mala = await llamarMotor({ accion: 'probar', origen: 'http://algo.example' });
    assert.equal(mala.statusCode, 400);
    const ok = await llamarMotor({ accion: 'probar', origen: 'https://algo.trycloudflare.com', clave: 'k' });
    assert.equal(ok.statusCode, 200);
    assert.equal(ok.cuerpo.ok, true); assert.equal(ok.cuerpo.llm.gpu, true); assert.equal(ok.cuerpo.host, 'algo.trycloudflare.com');
    const sinAtlas = await llamarMotor({ accion: 'guardar', origen: 'https://algo.trycloudflare.com', clave: 'k' });
    assert.equal(sinAtlas.statusCode, 503); assert.match(sinAtlas.cuerpo.detail, /MONGODB_URI/);
    global.fetch = async () => ({ ok: false, status: 401, json: async () => ({}) });
    const sinClave = await llamarMotor({ accion: 'guardar', origen: 'https://algo.trycloudflare.com', clave: 'mala' });
    assert.equal(sinClave.statusCode, 400); assert.match(sinClave.cuerpo.detail, /clave del motor/);
  } finally { global.fetch = prevFetch; reiniciarLim(); }
}));

test('motorActual: sin Atlas usa las variables de entorno', () => conEntorno({ URBIN_LLM_URL: 'https://motor.example/api/v1', URBIN_API_BASE_URL: '', PIMUS_API_KEY: 'k1', MONGODB_URI: undefined }, async () => {
  const m = await llm.motorActual();
  assert.deepEqual({ ...m }, { origen: 'https://motor.example', clave: 'k1', modo: null, fuente: 'entorno' });
}));

test('el motor guardado en el panel manda sobre las variables (URL, clave y modo)', () => conEntorno({ URBIN_LLM_URL: 'https://viejo.example', PIMUS_API_KEY: 'vieja', URBIN_CUDA_MODO: 'opcional', URBIN_LLM: '' }, async () => {
  const prevLeer = atlasMod.leerMotor, prevFetch = global.fetch;
  atlasMod.leerMotor = async () => ({ origen: 'https://nuevo.example', clave: 'nueva', modo: 'estricto' });
  let visto = null;
  global.fetch = async (url, init) => { visto = { url, clave: init.headers['X-API-Key'] }; throw new Error('red'); };
  try {
    await assert.rejects(() => llm.mejorarRespuesta(OUT(), '¿cos?'), (e) => e.statusCode === 503, 'modo estricto del panel: sin CUDA responde 503');
    assert.equal(visto.url, 'https://nuevo.example/api/v1/llm');
    assert.equal(visto.clave, 'nueva');
  } finally { atlasMod.leerMotor = prevLeer; global.fetch = prevFetch; }
}));
}

// ===== ub-hero-carousel.test.js =====
{
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const fuente = fs.existsSync(path.join(root, 'js', 'ub-app1.js')) ? 'ub-app1.js' : 'ub-app.js'; // el sitio puede venir partido (app1..app4) o en un solo app.js
const carousel = fs.readFileSync(path.join(root, 'js', fuente), 'utf8');

test('el carrusel ofrece un control accesible para pausar y reanudar', () => {
  assert.ok(/id="hero-carousel-toggle"/.test(html), 'falta el control del carrusel');
  assert.ok(/aria-label="Pausar carrusel"/.test(html), 'el control necesita una etiqueta accesible');
  assert.ok(/hero-carousel-toggle/.test(carousel), 'el script debe conectar el control');
  assert.ok(/Reanudar carrusel/.test(carousel), 'el control debe permitir reanudar');
});

test('el carrusel respeta la preferencia de movimiento reducido', () => {
  assert.match(carousel, /prefers-reduced-motion:\s*reduce/);
  assert.match(carousel, /clearInterval\(timer\)/);
});

// ===== parallax de la portada (sección parallax.js dentro de js/ub-comun.js) =====
const vm = require('node:vm');
const sitioJs = fs.readFileSync(path.join(root, 'js', 'ub-comun.js'), 'utf8');
const marca = '/* ===== parallax.js ===== */';
const bloqueParallax = sitioJs.slice(sitioJs.indexOf(marca));
const cssSitio = fs.readFileSync(path.join(root, 'css', 'ub.css'), 'utf8');

test('la portada marca las capas con parallax y ub-comun.js trae la sección', () => {
  assert.ok(sitioJs.includes(marca), 'falta la sección parallax.js en ub-comun.js');
  assert.match(html, /<script[^>]+src="js\/ub-comun\.js"/);
  assert.doesNotMatch(html, /ub-parallax\.js/);
  assert.match(html, /id="hero-bg"[^>]*data-parallax="/);
  assert.match(html, /id="modulos" class="apl-historia"/);
  assert.equal((html.match(/class="apl-paso"/g) || []).length, 4);
});

test('el texto del hero se mueve en su contenedor: el carrusel controla la opacidad de #hero-text', () => {
  assert.doesNotMatch(html, /id="hero-text"[^>]*data-parallax/);
  assert.match(html, /data-parallax-fade/);
});

test('el CSS extiende el fondo del hero y apaga el parallax con movimiento reducido', () => {
  assert.match(cssSitio, /#hero-bg\[data-parallax\]/);
  assert.match(cssSitio, /prefers-reduced-motion:reduce\)\{#hero-bg\[data-parallax\]/);
});

test('las funciones del parallax calculan desplazamiento y opacidad', () => {
  const mod = { exports: {} };
  vm.runInNewContext(bloqueParallax, { module: mod });
  const { desplazamiento, opacidad } = mod.exports;
  assert.equal(desplazamiento(100, 0.35), 35);
  assert.equal(desplazamiento(-80, 0.1), -8);
  assert.equal(desplazamiento(0, 0.5), 0);
  assert.equal(opacidad(0, 500), 1);
  assert.ok(opacidad(250, 500) < 1 && opacidad(250, 500) > 0);
  assert.equal(opacidad(5000, 500), 0);
  assert.equal(opacidad(-50, 500), 1);
});

test('el parallax respeta movimiento reducido y usa translate (no choca con el hover)', () => {
  assert.match(bloqueParallax, /prefers-reduced-motion:\s*reduce/);
  assert.match(bloqueParallax, /style\.translate/);
  assert.doesNotMatch(bloqueParallax, /style\.transform\s*=/);
});
}

// ===== seguridad del API =====
{
const test = require('node:test');
const assert = require('node:assert');
const { reiniciarLimites } = require('../lib/ub-servidor').http;

async function llamar(api, { method = 'POST', headers = {}, body = {}, url } = {}) {
  const res = { statusCode: 200, h: {}, setHeader(k, v) { this.h[k] = v; }, end(b) { this.body = b; } };
  await require('../api/[ruta]')({ method, url: url || '/api/' + api, headers: { host: 'sitio.test', 'x-forwarded-for': '1.1.1.1', ...headers }, body }, res);
  return res;
}

test('otro sitio web no puede usar el API (403)', async () => {
  reiniciarLimites();
  for (const api of ['ub-chat', 'ub-analizar', 'ub-analyze', 'ub-exportar_excel', 'ub-memoria', 'ub-motor']) {
    const r = await llamar(api, { headers: { origin: 'https://malo.example' } });
    assert.equal(r.statusCode, 403, api);
  }
});

test('demasiadas peticiones seguidas se frenan (429)', async () => {
  for (const [api, max] of [['ub-analizar', 15], ['ub-exportar_excel', 10], ['ub-chat', 20]]) {
    reiniciarLimites();
    let r;
    for (let i = 0; i <= max; i++) r = await llamar(api, { body: api === 'ub-chat' ? { pregunta: 'hola' } : {} });
    assert.equal(r.statusCode, 429, api);
  }
});

test('un archivo disfrazado se rechaza (415)', async () => {
  reiniciarLimites();
  const cuerpo = Buffer.from('--x\r\nContent-Disposition: form-data; name="f"; filename="a.pdf"\r\n\r\nMZ no es un pdf\r\n--x--\r\n');
  const r = await llamar('ub-analizar', { headers: { 'content-type': 'multipart/form-data; boundary=x' }, body: cuerpo });
  assert.equal(r.statusCode, 415);
});

test('una clave de administración corta deja el panel apagado (503)', async () => {
  process.env.URBIN_ADMIN_CLAVE = 'corta';
  const r = await llamar('ub-motor', { headers: { 'x-admin-key': 'corta' } });
  delete process.env.URBIN_ADMIN_CLAVE;
  assert.equal(r.statusCode, 503);
});
}

{
const test = require('node:test');
const assert = require('node:assert');
test('el chat de URBIN solo llama a rutas del API que existen', () => {
  const app = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'js', 'ub-app.js'), 'utf8');
  const api = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'api', '[ruta].js'), 'utf8');
  const usadas = [...app.matchAll(/\$\{API_BASE\}\/([a-z_-]+)/g)].map((m) => m[1]);
  assert.ok(usadas.length >= 5);
  for (const r of usadas) assert.ok(api.includes(`rutas['${r}']`), `ruta inexistente: ${r}`);
});
}

{
const test = require('node:test');
const assert = require('node:assert');
test('ub-health no publica la configuración del servidor', () => {
  let cuerpo = '';
  require('../api/[ruta].js')({ method: 'GET', url: '/api/ub-health', query: { ruta: 'ub-health' }, headers: {} },
    { statusCode: 200, setHeader() {}, end(t) { cuerpo = String(t); } });
  assert.deepStrictEqual(JSON.parse(cuerpo), { status: 'online' });
});
}

{
  const test = require('node:test');
  const assert = require('node:assert');
  const { responderChat, cargarCorpus } = require('../lib/ub-normativa');
  const preguntar = (pregunta, memoria) => responderChat(cargarCorpus(), { pregunta, memoria });
  const CRUCE = 'Cruces peatonales seguros: avenida de 4 carriles junto a una primaria, sin semáforo';

  test('un cruce descrito se contesta sobre ese cruce, con artículos', async () => {
    const r = await preguntar(CRUCE);
    const t = r.respuesta_texto;
    assert.match(t, /4 carriles/);
    assert.match(t, /Art\. 28\b/);
    assert.match(t, /Art\. 124\b/);
    assert.match(t, /10 km\/h/);
    assert.match(t, /Art\. 256\b/);
    assert.match(t, /Art\. 330\b/);
    assert.doesNotMatch(t, /Una buena banqueta/);
  });

  test('sin escuela ni semáforo mencionados no se inventan', async () => {
    const t = (await preguntar('¿Cómo hago seguro un cruce en una calle de 2 carriles?')).respuesta_texto;
    assert.match(t, /2 carriles/);
    assert.doesNotMatch(t, /Art\. 28\b|10 km\/h|Art\. 256\b/);
  });

  test('"más detalle" conserva el cruce, y preguntar por banquetas sigue igual', async () => {
    const r = await preguntar(CRUCE);
    assert.match((await preguntar('más detalle', r.memoria)).respuesta_texto, /Art\. 154\b/);
    assert.match((await preguntar('¿Cómo deben ser las banquetas?')).respuesta_texto, /Una buena banqueta/);
  });
}

{
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const fs = require('node:fs');
  const path = require('node:path');
  const raiz = path.join(__dirname, '..');

  test('ninguna página pública anuncia el estado del API ni enlaza al panel', () => {
    const archivos = fs.readdirSync(raiz).filter((f) => f.endsWith('.html') && f !== 'panel-admin.html')
      .concat(fs.readdirSync(path.join(raiz, 'js')).map((f) => 'js/' + f));
    for (const f of archivos) {
      const s = fs.readFileSync(path.join(raiz, f), 'utf8');
      assert.doesNotMatch(s, /Comprobando configuración/, f);
      assert.doesNotMatch(s, /estado (público )?del (API|servicio)|href="panel-admin\.html"|url: "panel-admin\.html"/i, f);
    }
  });
}

// ===== buscador de la lupa =====
{
const test = require('node:test');
const assert = require('node:assert');

test('/api/ub-buscar devuelve pasajes con documento, página y archivo PDF', async () => {
  const api = require('../api/[ruta]');
  const pedir = async (url) => {
    let cuerpo = '';
    const res = { statusCode: 200, setHeader() {}, end(t) { cuerpo = t; } };
    await api({ method: 'GET', url, headers: { host: 'x' }, query: {}, socket: {} }, res);
    return { status: res.statusCode, ...JSON.parse(cuerpo) };
  };
  const r = await pedir('/api/ub-buscar?q=rampas');
  assert.equal(r.status, 200);
  assert.ok(r.resultados.length > 0);
  for (const x of r.resultados) { assert.match(x.doc.file, /^pdf\/.+\.pdf$/); assert.ok(x.chunk.p >= 1 && x.chunk.t); }
  assert.deepEqual((await pedir('/api/ub-buscar?q=a')).resultados, []);
});
}

// ===== Tailwind compilado =====
{
const test = require('node:test');
const assert = require('node:assert');
test('la compilación puede leer la configuración de Tailwind de cada página que usa el CDN', () => {
  const fs = require('fs'), path = require('path'), raiz = path.join(__dirname, '..');
  const paginas = fs.readdirSync(raiz).filter((f) => f.endsWith('.html')).map((f) => fs.readFileSync(path.join(raiz, f), 'utf8')).filter((h) => h.includes('cdn.tailwindcss.com"></script>'));
  assert.ok(paginas.length > 0);
  for (const h of paginas) {
    const caja = { tailwind: {} };
    const archivo = h.match(/<script src="(js\/tw-[\w-]+\.js)"><\/script>/);
    assert.ok(archivo); require('vm').runInNewContext(fs.readFileSync(path.join(raiz, archivo[1]), 'utf8'), caja); assert.ok(caja.tailwind.config.theme);
  }
});
}

{
  const test = require('node:test'); const assert = require('node:assert/strict');
  const { cargarCorpus, responderChat } = require('../lib/ub-normativa');
  const { llm } = require('../lib/ub-servidor');
  const decir = async (pregunta) => (await responderChat(cargarCorpus(), { pregunta })).respuesta_texto;

  test('preguntas vagas o ajenas no se contestan con "lo más cercano"', async () => {
    for (const q of ['háblame de eso', 'que opinas de la ciudad', '¿Quién gobierna Jalisco?', 'necesito ayuda']) {
      assert.match(await decir(q), /No tengo eso cargado/, q);
    }
  });
  test('SARE, CUS, mapa y video tienen respuesta concreta', async () => {
    assert.match(await decir('Consulta el Atlas de Riesgo.'), /No tengo cargado el Atlas/);
    assert.match(await decir('¿Qué es SARE?'), /Apertura Rápida/);
    assert.match(await decir('cuál es el CUS'), /CUS \(Coeficiente/);
    assert.match(await decir('¿Cómo funciona el mapa?'), /CUDA/);
    assert.match(await decir('¿Cómo procesas el video?'), /CUDA/);
  });
  test('un punto del mapa sin CUDA no se analiza', async () => {
    const prev = [process.env.URBIN_API_BASE_URL, process.env.URBIN_LLM_URL];
    delete process.env.URBIN_API_BASE_URL; delete process.env.URBIN_LLM_URL;
    try {
      await assert.rejects(llm.mejorarRespuesta({ respuesta_texto: 'x'.repeat(80) }, 'q', { exigirCuda: true }), (e) => e.cuda === true);
    } finally {
      if (prev[0]) process.env.URBIN_API_BASE_URL = prev[0];
      if (prev[1]) process.env.URBIN_LLM_URL = prev[1];
    }
  });
}

{
  const test = require('node:test'); const assert = require('node:assert/strict');
  const api = require('../api/[ruta]');
  const { llm, http } = require('../lib/ub-servidor');
  const pedir = async (url, body, cookie, ip = '9.9.9.9') => {
    const req = { method: body ? 'POST' : 'GET', url, headers: { 'x-forwarded-for': ip, ...(cookie ? { cookie } : {}) }, body };
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.cuerpo = JSON.parse(b); } };
    await api(req, res);
    return res;
  };
  test('sesión: usuario y contraseña, código de CUDA y cierre', async () => {
    const prev = { c: process.env.URBIN_ADMIN_CLAVE, f: global.fetch };
    process.env.URBIN_ADMIN_CLAVE = 'contrasena-larga-de-prueba';
    http.reiniciarLimites(); llm._ponerResolutor(async () => [{ address: '104.16.1.1' }]);
    const llamadas = [];
    global.fetch = async (u) => { llamadas.push(String(u)); return String(u).endsWith('/ub-health')
      ? { ok: true, status: 200, json: async () => ({ status: 'online' }) }
      : { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ texto: 'listo', gpu: true, gpu_pct: 100 }) }; };
    try {
      assert.equal((await pedir('/api/ub-sesion', { accion: 'entrar', usuario: 'admin', clave: 'mala' })).statusCode, 401);
      const ent = await pedir('/api/ub-sesion', { accion: 'entrar', usuario: 'admin', clave: 'contrasena-larga-de-prueba' });
      assert.equal(ent.statusCode, 200);
      assert.match(ent.headers['Set-Cookie'], /HttpOnly; Secure; SameSite=Strict/);
      const cookie = ent.headers['Set-Cookie'].split(';')[0];
      const codigo = 'urbin1.' + Buffer.from(JSON.stringify({ u: 'https://algo.trycloudflare.com', k: 'clave-del-motor' })).toString('base64url');
      assert.equal((await pedir('/api/ub-sesion', { accion: 'conectar', codigo })).statusCode, 401, 'sin sesión no conecta');
      assert.equal((await pedir('/api/ub-sesion', { accion: 'conectar', codigo: 'x' }, cookie)).statusCode, 400);
      const con = await pedir('/api/ub-sesion', { accion: 'conectar', codigo }, cookie);
      assert.equal(con.cuerpo.motor, 'algo.trycloudflare.com');
      assert.doesNotMatch(con.headers['Set-Cookie'], /clave-del-motor/, 'la clave viaja cifrada');
      llamadas.length = 0;
      await pedir('/api/ub-chat', { pregunta: 'Genera el dictamen de mi predio' }, con.headers['Set-Cookie'].split(';')[0]);
      assert.ok(llamadas.some((u) => u.startsWith('https://algo.trycloudflare.com')), 'con sesión se usa el CUDA');
      const fin = await pedir('/api/ub-sesion', { accion: 'salir' }, cookie);
      assert.match(fin.headers['Set-Cookie'], /Max-Age=0/);
      llamadas.length = 0;
      const sin = await pedir('/api/ub-chat', { pregunta: 'Genera el dictamen de mi predio' });
      assert.match(sin.cuerpo.respuesta_texto, /CUDA no está conectado/);
      assert.equal(llamadas.length, 0);
    } finally {
      global.fetch = prev.f;
      if (prev.c === undefined) delete process.env.URBIN_ADMIN_CLAVE; else process.env.URBIN_ADMIN_CLAVE = prev.c;
    }
  });
}

// ===== estadísticas =====
{
const test = require('node:test');
const assert = require('node:assert');

test('estadísticas: última semana de cada fuente y aire hasta hoy', async () => {
  const api = require('../api/[ruta].js');
  const original = global.fetch;
  const iieg = 'consecutivo,Id,fecha,mun,dherido,dmuerto\n1,V,01/12/2025,Zapopan,1,0\n2,P,20/12/2025,Zapopan,1,0\n3,A,31/12/2025,Zapopan,1,0\n4,A,31/12/2025,Zapopan,0,1\n5,B,25/12/2025,Tonalá,1,0\n';
  const bici = 'Viaje_Id,Usuario_Id,Genero,Anio,Inicio_del_viaje,Fin_del_viaje,Origen_Id,Destino_Id\n1,1,M,1990,2026-10-01 08:00:00,x,5,6\n2,1,M,1990,2026-10-20 08:00:00,x,5,6\n3,1,M,1990,2026-10-31 09:00:00,x,5,6\n';
  const horas = [], pm = [];
  // Seis días atrás, hoy a las 00:00 y un día futuro que es pronóstico y no debe contarse.
  const hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Mexico_City' });
  const relativo = (n) => new Date(Date.parse(hoy) + n * 864e5).toISOString().slice(0, 10);
  for (let n = -6; n <= 1; n++) { horas.push(relativo(n) + 'T00:00'); pm.push(n > 0 ? 999 : 10); }
  global.fetch = async (u) => {
    const url = String(u);
    if (url.includes('iieg')) return new Response(iieg);
    if (url.includes('open-meteo')) return new Response(JSON.stringify({ hourly: { time: horas, pm2_5: pm, pm10: pm, ozone: pm, nitrogen_dioxide: pm } }));
    if (url.includes('nomenclatura')) return new Response('id,name,latitude\n5,Centro,0\n');
    if (url.includes('datos_abiertos_2026_10')) return new Response(bici);
    return new Response('<a href="/site/assets/files/9/datos_abiertos_2026_09.csv">s</a><a href="/site/assets/files/10/datos_abiertos_2026_10.csv">o</a><a href="/site/assets/files/1/nomenclatura_2026_10.csv">n</a>');
  };
  try {
    let c;
    const res = { setHeader() {}, end(t) { c = JSON.parse(t); } };
    await api({ method: 'GET', url: '/api/ub-estadisticas', query: { ruta: 'ub-estadisticas' }, headers: {}, socket: {} }, res);
    const t = c.transporte;
    assert.ok(Math.abs(t.sistemas.reduce((a, x) => a + (x.total || 0), 0) - t.total) < 0.2);
    const s = c.siniestros;
    assert.deepStrictEqual([s.desde, s.hasta, s.siniestros, s.personas, s.fallecidos, s.semanaAnterior], ['2025-12-25', '2025-12-31', 2, 3, 1, 1]);
    assert.deepStrictEqual([c.mibici.desde, c.mibici.viajes, c.mibici.semanaAnterior, c.mibici.estaciones[0].nombre], ['2026-10-25', 1, 1, 'Centro']);
    assert.deepStrictEqual([c.hoy, c.aire.desde, c.aire.hasta, c.aire.promedio.pm2_5], [hoy, relativo(-6), hoy, 10]);
  } finally { global.fetch = original; }
});
}
