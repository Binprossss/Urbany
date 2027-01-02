const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const ruta = require('../api/[ruta].js');

async function chat(pregunta) {
  const servidor = http.createServer((req, res) => { req.query = { ruta: 'ub-chat' }; ruta(req, res); });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  try {
    const r = await fetch(`http://127.0.0.1:${servidor.address().port}/api/ub-chat`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pregunta, memoria: { nivel: 'tecnico' } }),
    });
    return await r.json();
  } finally {
    servidor.close();
  }
}

test('en modo técnico un plan parcial se consulta sin CUDA', async () => {
  const r = await chat('Plan parcial distrito 1 subdistrito 1');
  assert.ok(!r.sin_cuda, r.respuesta_texto);
  assert.match(r.respuesta_texto, /#page=241/);
  assert.match(r.respuesta_texto, /#page=302/);
  assert.match(r.respuesta_texto, /#page=301/);
});

test('un dictamen sigue necesitando CUDA', async () => {
  const r = await chat('Dame un dictamen del plan parcial distrito 1 subdistrito 1');
  assert.strictEqual(r.sin_cuda, true);
});

test('preguntar por el contenido de un plan sigue necesitando CUDA', async () => {
  const r = await chat('Plan parcial distrito 1 subdistrito 1, ¿qué altura permite?');
  assert.strictEqual(r.sin_cuda, true);
});
