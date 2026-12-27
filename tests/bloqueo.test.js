const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const B = require('../js/ub-bloqueo');

const ATAQUES = ['<script>alert(1)</script>', '<ScRiPt src=//x.example>', '<img src=x onerror=alert(1)>', '<svg/onload=alert(1)>',
  '<a href="javascript:alert(1)">ver</a>', '<div onclick="x()">', '<iframe src="data:text/html,hola">', '<scr<script>ipt>alert(1)', '<p/onmouseover=alert(1)>'];
const NORMALES = ['¿Puedo construir en H3-U?', 'lotes < 90 m2 y > 60 m2', 'El COS es <= 0.8', 'zona on = comercio', 'Javascript: ¿lo usan?',
  'correo <usuario@ejemplo.mx>', 'banquetas de 1.5 m & rampas', 'CV2 -> vivienda'];

test('bloquea código y deja el texto normal', () => {
  for (const a of ATAQUES) { assert.ok(B.peligroso(a), a); assert.ok(!B.peligroso(B.limpiar(a)), 'tras limpiar: ' + a); }
  for (const n of NORMALES) { assert.ok(!B.peligroso(n), n); assert.strictEqual(B.limpiar(n), n); }
});

test('todas las páginas cargan la lista de bloqueo', () => {
  for (const f of fs.readdirSync(__dirname + '/..').filter((x) => x.endsWith('.html'))) {
    assert.match(fs.readFileSync(__dirname + '/../' + f, 'utf8'), /js\/ub-bloqueo\.js/, f);
  }
});

test('el servidor rechaza código en el chat y en el buscador', async () => {
  const api = require('../api/[ruta].js');
  const pedir = async (method, url, body) => {
    const res = { statusCode: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(t) { this.cuerpo = t; } };
    res.status = (c) => { res.statusCode = c; return res; };
    await api({ method, url, query: { ruta: url.split('?')[0].replace('/api/', ''), q: decodeURIComponent((url.split('q=')[1]) || '') }, headers: { host: 'localhost' }, body, socket: {} }, res);
    return res;
  };
  const chat = await pedir('POST', '/api/ub-chat', { pregunta: '<img src=x onerror=alert(1)>' });
  assert.strictEqual(chat.statusCode, 400);
  assert.match(chat.cuerpo, /código no permitido/);
  const buscar = await pedir('GET', '/api/ub-buscar?q=' + encodeURIComponent('<script>alert(1)</script>'));
  assert.strictEqual(buscar.statusCode, 400);
});
