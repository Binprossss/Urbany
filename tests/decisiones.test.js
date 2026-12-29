const test = require('node:test');
const assert = require('node:assert');
const { puntos, validar, ordenar, leerLista } = require('../js/pag-toma-de-decisiones.js');
const p = (nombre, seguridad, beneficiados, costo, facilidad) => ({ nombre, seguridad, beneficiados, costo, facilidad });

test('un costo menor vale más', () => {
  assert.strictEqual(puntos(p('Cruce', 5, 4, 1, 3)), 17);
  assert.strictEqual(puntos(p('Puente', 5, 4, 5, 3)), 13);
});
test('valida nombre, criterios y límite', () => {
  assert.strictEqual(validar(p('Cruce', 5, 4, 1, 3), 0), '');
  assert.strictEqual(validar(p('   ', 5, 4, 1, 3), 0), 'Escribe el nombre del proyecto.');
  assert.strictEqual(validar(p('x'.repeat(81), 5, 4, 1, 3), 0), 'El nombre admite hasta 80 caracteres.');
  for (const mal of [0, 6, 2.5, NaN]) assert.strictEqual(validar(p('a', mal, 4, 1, 3), 0), 'Elige un valor del 1 al 5 en cada criterio.');
  assert.strictEqual(validar(p('a', 5, 4, 1, 3), 20), 'Puedes comparar hasta 20 proyectos.');
});
test('ordena por puntos y desempata por seguridad', () => {
  const lista = [p('A', 2, 4, 3, 3), p('B', 4, 2, 3, 3), p('C', 5, 5, 1, 5)];
  assert.deepStrictEqual(ordenar(lista).map(x => x.nombre), ['C', 'B', 'A']);
  assert.strictEqual(lista[0].nombre, 'A');
});
test('una lista guardada dañada no rompe la página', () => {
  for (const mal of [null, '', '{', '{}', '[null, 3, {"nombre":"x"}]']) assert.deepStrictEqual(leerLista(mal), []);
  assert.strictEqual(leerLista(JSON.stringify(Array(30).fill(p('a', 1, 1, 1, 1)))).length, 20);
});

const fs = require('node:fs');
const leer = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
test('la página tiene el priorizador y un CSS corto y hecho a mano', () => {
  const html = leer('toma-de-decisiones.html'), css = leer('css/pag-toma-de-decisiones.css');
  for (const id of ['prioridad-form', 'prioridad-filas', 'prioridad-urbin', 'decision-form']) assert.match(html, new RegExp(`id="${id}"`));
  assert.doesNotMatch(html, /class="pg-|\sstyle=/);
  assert.doesNotMatch(css, /tailwind|--tw|\\:|:not\(\[hidden\]\)/i);
  assert.ok(css.split('\n').length <= 200);
});
