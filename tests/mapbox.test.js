const test = require('node:test');
const assert = require('node:assert');
const api = require('../api/[ruta]');

function pedir() {
  let cuerpo = '';
  const res = { setHeader() {}, writeHead() {}, end(b) { cuerpo = String(b); } };
  api({ method: 'GET', url: '/api/ub-mapa', headers: {}, query: {} }, res);
  return JSON.parse(cuerpo);
}

test('el mapa solo recibe un token público de Mapbox', () => {
  const antes = process.env.MAPBOX_TOKEN;
  process.env.MAPBOX_TOKEN = 'sk.secreto';
  assert.strictEqual(pedir().token, null);
  process.env.MAPBOX_TOKEN = 'pk.prueba';
  assert.strictEqual(pedir().token, 'pk.prueba');
  if (antes === undefined) delete process.env.MAPBOX_TOKEN; else process.env.MAPBOX_TOKEN = antes;
});
