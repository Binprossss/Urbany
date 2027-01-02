'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buscarPlanes, deOtroMunicipio } = require('../lib/ub-mapas');

test('reconoce distrito y subdistrito con y sin acentos', () => {
  const catalogo = [
    { distrito: 2, sub: 1, nombre: 'Minerva' },
    { distrito: 2, sub: 2, nombre: 'Colinas de San Javier' }
  ];
  assert.deepEqual(buscarPlanes('Plan parcial del distrito 2 subdistrito 1', catalogo), [catalogo[0]]);
  assert.deepEqual(buscarPlanes('Plan parcial de Minerva', catalogo), [catalogo[0]]);
  assert.deepEqual(buscarPlanes('Plan parcial de Colínas de San Jávier', catalogo), [catalogo[1]]);
});

test('no asigna planes de Guadalajara a otros municipios', () => {
  assert.equal(deOtroMunicipio('Plan parcial de Tonalá'), true);
  assert.deepEqual(buscarPlanes('Plan parcial de Zapopan', [{ distrito: 2, sub: 1, nombre: 'Minerva' }]), []);
});

test('no activa una consulta de subdistrito sin distrito identificable', () => {
  assert.deepEqual(buscarPlanes('subdistrito 3', [{ distrito: 2, sub: 3, nombre: 'Ejemplo' }]), []);
});
