const test = require('node:test');
const assert = require('node:assert');
const { conversacion, cargarCorpus, ...motor } = require('../lib/ub-normativa');

const corpus = cargarCorpus();
const responder = async (pregunta) => (await motor.responderChat(corpus, { pregunta })).respuesta_texto;

test('planes vigentes de Guadalajara', async () => {
  for (const q of ['¿Cuáles son los planes parciales vigentes?', '¿Cuándo se actualizó el Programa Municipal de Desarrollo Urbano?']) {
    const r = await responder(q);
    assert.match(r, /30 de septiembre de 2026/);
    assert.match(r, /5 de enero de 2018/);
  }
  assert.match(await responder('¿El plan parcial de Zapopan está vigente?'), /Solo tengo cargado/);
});

test('tipos y claves de uso de suelo', async () => {
  const lista = await responder('¿Qué tipos de uso de suelo hay?');
  assert.strictEqual((lista.match(/^- /gm) || []).length, 28);
  assert.match(await responder('¿Qué significa CS3?'), /Comercio y Servicios de Impacto Medio/);
  assert.match(await responder('¿Qué es PRH?'), /Protección de Recursos Hídricos/);
});

test('no se mete en otras preguntas', async () => {
  for (const q of ['¿Qué es un plan parcial?', '¿Qué es el COS en H1?', '¿Qué puedo construir en H3?']) {
    assert.doesNotMatch(await responder(q), /decreto D 53|28 tipos|es la clave de uso/);
  }
});
