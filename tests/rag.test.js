const test = require('node:test');
const assert = require('node:assert');
const { cargarCorpus } = require('../lib/ub-normativa');

const corpus = cargarCorpus();
const citas = (q) => corpus.buscar(q, { topK: 4 }).map((h) => `${h.documento} ${h.ref}`);
const esperado = (q, cita) => assert.ok(citas(q).includes(cita), `"${q}" no encontró ${cita}: ${citas(q).join(' | ')}`);

test('el buscador encuentra el artículo correcto', () => {
  esperado('pendiente de rampa de acceso', 'Reglamento de Zonificación Art. 248');
  esperado('qué es el dictamen de usos y destinos', 'Código Urbano Art. 284');
  esperado('artículo 248 del reglamento de zonificación', 'Reglamento de Zonificación Art. 248');
});

test('el buscador tolera faltas de dedo', () => {
  esperado('estacionamento para discapasitados', 'Accesibilidad para personas con discapacidad Art. 36');
  assert.ok(corpus.buscar('vanqueta ancho minimo').some((h) => /banqueta|acera/i.test(h.texto)));
});

test('cada fragmento citado trae solo el texto de su artículo', () => {
  const mezclados = corpus.chunks.filter((c) => {
    const inicio = c.t.match(/^Art[ií]culo\s+(\d+)\s*\./);
    return inicio && c.ref !== 'Art. ' + inicio[1];
  });
  assert.strictEqual(mezclados.length, 0);
  const primero = corpus.chunks.find((c) => c.ref === 'Art. 248' && corpus.titulo(c.d) === 'Reglamento de Zonificación');
  assert.match(primero.t, /^Art[ií]culo 248\./);
});

const { responderChat } = require('../lib/ub-normativa');
const dice = async (pregunta, ...patrones) => {
  const r = (await responderChat(corpus, { pregunta })).respuesta_texto;
  for (const p of patrones) assert.match(r, p, pregunta);
};

test('preguntas puntuales contestan con el artículo y el dato correctos', async () => {
  await dice('¿qué dice el artículo 249 del reglamento de zonificación?', /^Texto del artículo 249/, /rampas especiales/);
  await dice('¿qué es el dictamen de usos y destinos?', /Art\. 284/);
  await dice('ancho minimo de una ciclovia', /2\.10 a 2\.40/, /Art\. 309/);
  await dice('quiero poner una taquería de 120 m2, cuántos cajones necesito', /16 cajones/);
  await dice('multa por estacionarse en la banqueta', /10 a 15 veces/, /Art\. 362/);
  await dice('prioridad de peatones en la ley de movilidad', /preferencia de paso/, /Art\. 27/);
  await dice('que dice el programa municipal 2026 sobre movilidad', /Programa Municipal de Desarrollo Urbano 2026/, /Pág\. \d+/);
  await dice('¿puedo abrir un bar junto a una escuela?', /no encontré una distancia mínima/);
  await dice('¿cuál es la pendiente máxima de una rampa?', /0\.90 m/);
  await dice('¿Qué dice la norma sobre tráfico?', /seguridad|vayan despacio/, /Cruces elevados/);
});
