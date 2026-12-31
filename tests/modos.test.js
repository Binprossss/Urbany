const test = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('stream');
const ruta = require('../api/[ruta].js');

async function chat(cuerpo) {
  const req = Readable.from([Buffer.from(JSON.stringify(cuerpo))]);
  Object.assign(req, { method: 'POST', url: '/api/ub-chat', query: { ruta: 'ub-chat' }, headers: { 'content-type': 'application/json' }, socket: { remoteAddress: '127.0.0.1' } });
  let salida = '';
  await new Promise((ok) => {
    const res = { statusCode: 200, setHeader() {}, getHeader() {}, writeHead() { return res; }, status(c) { res.statusCode = c; return res; },
      json(o) { salida = JSON.stringify(o); ok(); }, end(t) { salida = t; ok(); } };
    ruta(req, res);
  });
  return JSON.parse(salida);
}

test('modo simple contesta con el RAG, sin CUDA', async () => {
  const r = await chat({ pregunta: '¿Qué es el COS?', memoria: { nivel: 'casual' } });
  assert.match(r.respuesta_texto, /Coeficiente/);
  assert.ok(!r.sin_cuda && r.generado_por !== 'llm');
});
test('modo técnico sin CUDA no contesta con el RAG', async () => {
  const r = await chat({ pregunta: '¿Qué es el COS?', memoria: { nivel: 'tecnico' } });
  assert.equal(r.sin_cuda, true);
  assert.match(r.respuesta_texto, /modo técnico necesita/);
});
test('los planes parciales solo funcionan en modo técnico', async () => {
  for (const pregunta of ['¿Qué dice el plan parcial de Colomos?', '¿Cuáles son los planes parciales de Minerva?', 'uso de suelo en Santa Teresita', 'zonas de Lomas de Polanco']) {
    const simple = await chat({ pregunta, memoria: { nivel: 'casual' } });
    assert.equal(simple.solo_tecnico, true, pregunta);
    assert.match(simple.respuesta_texto, /modo técnico/, pregunta);
    assert.doesNotMatch(simple.respuesta_texto, /zonas con clave/, pregunta);
    const tecnico = await chat({ pregunta, memoria: { nivel: 'tecnico' } });
    assert.equal(tecnico.sin_cuda, true, pregunta);
  }
});
test('en modo simple se sigue explicando qué es un plan parcial', async () => {
  const r = await chat({ pregunta: '¿Qué es un plan parcial?', memoria: { nivel: 'casual' } });
  assert.ok(!r.solo_tecnico);
  assert.match(r.respuesta_texto, /plan parcial/i);
  assert.doesNotMatch(r.respuesta_texto, /modo técnico|^No tengo eso cargado/);
  const concreto = await chat({ pregunta: '¿Qué es el plan parcial de Colomos?', memoria: { nivel: 'casual' } });
  assert.equal(concreto.solo_tecnico, true);
});
test('el chat tolera faltas de ortografía', async () => {
  const r = await chat({ pregunta: 'estasionamiento para discapasitados', memoria: { nivel: 'casual' } });
  assert.doesNotMatch(r.respuesta_texto, /^No tengo eso cargado/);
});
test('lo que no está en la norma sigue sin contestarse', async () => {
  const r = await chat({ pregunta: '¿Quién gobierna Jalisco?', memoria: { nivel: 'casual' } });
  assert.match(r.respuesta_texto, /^No tengo eso cargado/);
});
