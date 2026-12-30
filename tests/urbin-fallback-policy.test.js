'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { decidirRespaldoWeb } = require('../lib/ub-fallback-policy');

test('activa búsqueda si se pide fundamento y el RAG solo da una explicación genérica', () => {
  const r = decidirRespaldoWeb({
    pregunta: '¿Qué documentos o instrumentos de planeación urbana consulta URBIN y qué fundamento específico puede citar?',
    respuesta: 'La zonificación define los usos y el COS y CUS regulan la construcción.',
    status: 'con_fundamento'
  });
  assert.equal(r.debeConsultarWeb, true);
});

test('activa búsqueda para preguntas de actualidad aunque el RAG devuelva texto', () => {
  const r = decidirRespaldoWeb({
    pregunta: '¿Cuál es la actualización oficial más reciente y dónde se publicó?',
    respuesta: 'El programa se actualizó recientemente.',
    status: 'con_fundamento'
  });
  assert.equal(r.debeConsultarWeb, true);
});

test('no activa búsqueda cuando la respuesta ya cita un artículo concreto', () => {
  const r = decidirRespaldoWeb({
    pregunta: '¿Qué fundamento establece la norma para rampas?',
    respuesta: 'El Reglamento, Art. 248 establece el ancho mínimo.',
    status: 'con_fundamento'
  });
  assert.equal(r.debeConsultarWeb, false);
});

test('activa búsqueda cuando el RAG declara que no tiene fundamento', () => {
  const r = decidirRespaldoWeb({
    pregunta: '¿Qué dice la norma?',
    respuesta: 'No tengo eso cargado.',
    status: 'sin_fundamento'
  });
  assert.equal(r.debeConsultarWeb, true);
});
