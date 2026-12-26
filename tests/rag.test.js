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
