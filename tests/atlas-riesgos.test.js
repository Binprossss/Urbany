const test = require('node:test');
const assert = require('node:assert/strict');
const { cargarCorpus, responderChat } = require('../lib/ub-normativa');

test('URBIN responde preguntas sobre el Atlas de Riesgos con fuentes oficiales', async () => {
  const r = await responderChat(cargarCorpus(), { pregunta: '¿Qué riesgos contempla el Atlas de Riesgos de Guadalajara?' });
  assert.match(r.respuesta_texto, /Atlas Metropolitano de Riesgos/);
  assert.match(r.respuesta_texto, /inundaciones/);
  assert.match(r.respuesta_texto, /incendios forestales/);
  assert.match(r.respuesta_texto, /geomatica\.guadalajara\.gob\.mx/);
  assert.match(r.respuesta_texto, /sigmetro\.imeplan\.mx/);
});

test('URBIN no presenta el atlas como una evaluación parcelaria ni como alerta en tiempo real', async () => {
  const r = await responderChat(cargarCorpus(), { pregunta: '¿Mi terreno está en zona de riesgo?' });
  assert.match(r.respuesta_texto, /no verifica una parcela/);
  assert.match(r.respuesta_texto, /dictamen oficial/);
  assert.match(r.respuesta_texto, /no es un sistema de alertas en tiempo real/);
});

test('URBIN prioriza el Mapa Único de Inundaciones para consultas de zonas inundables', async () => {
  const r = await responderChat(cargarCorpus(), { pregunta: '¿Cómo consulto las zonas de inundación?' });
  assert.match(r.respuesta_texto, /Mapa Único de Inundaciones/);
  assert.match(r.respuesta_texto, /sigmetro\.imeplan\.mx\/mapa\/mui/);
  assert.match(r.respuesta_texto, /Sitios Recurrentes de Inundación/);
  assert.match(r.respuesta_texto, /prioridad alta, media o baja/);
  assert.match(r.respuesta_texto, /no es un sistema de alertas en tiempo real/);
});

test('URBIN no afirma haber verificado un domicilio en el MUI sin consultar la capa', async () => {
  const r = await responderChat(cargarCorpus(), { pregunta: '¿Mi casa está en zona de inundación?' });
  assert.match(r.respuesta_texto, /no debo afirmar que el predio está dentro o fuera/);
  assert.match(r.respuesta_texto, /marca el punto en el mapa de URBIN/);
});
