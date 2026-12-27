const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');

test('cada panel de fase es un enlace completo al mismo destino que "Ver módulo"', () => {
  const pasos = html.split('<article class="apl-paso">').slice(1).map(s => s.split('</article>')[0]);
  assert.strictEqual(pasos.length, 4);
  for (const p of pasos) {
    const todo = p.match(/<a class="apl-todo" href="([^"]+)" tabindex="-1" aria-hidden="true"><\/a>/);
    assert.ok(todo, 'falta el enlace que cubre el panel');
    assert.strictEqual(todo[1], p.match(/<a href="([^"]+)">Ver módulo/)[1]);
  }
});
