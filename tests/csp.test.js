const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const raiz = __dirname + '/../';
const paginas = fs.readdirSync(raiz).filter((f) => f.endsWith('.html'));

test('la CSP no permite scripts escritos dentro de las páginas', () => {
  const csp = fs.readFileSync(raiz + 'vercel.json', 'utf8').match(/script-src [^;]*/)[0];
  assert.doesNotMatch(csp, /unsafe-inline|'unsafe-eval'/);
});

test('ninguna página ni botón generado lleva código en línea', () => {
  for (const f of paginas) {
    const html = fs.readFileSync(raiz + f, 'utf8');
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, f);
    assert.doesNotMatch(html, /\son[a-z]+\s*=\s*["']/, f);
  }
  for (const f of fs.readdirSync(raiz + 'js')) {
    assert.doesNotMatch(fs.readFileSync(raiz + 'js/' + f, 'utf8'), /<(button|a|div|span|input|select|textarea|img|form|svg)\b[^<>\n]*\son(click|change|input|key\w+|load|error)=\\?["']/, f);
  }
});

test('cada data-click nombra una función permitida y la página carga el despachador', () => {
  const lista = fs.readFileSync(raiz + 'js/ub-acciones.js', 'utf8').split('var PERMITIDAS')[1].split(".split(' ')")[0];
  const permitidas = new Set(lista.match(/'[^']*'/g).join('').replace(/'/g, ' ').split(/\s+/).filter(Boolean));
  const fuentes = paginas.concat(fs.readdirSync(raiz + 'js').map((f) => 'js/' + f));
  for (const f of fuentes) {
    if (f === 'js/ub-acciones.js') continue;
    const texto = fs.readFileSync(raiz + f, 'utf8');
    const usos = [...texto.matchAll(/data-(?:click|input|change|keypress)="(\w+)"/g)];
    for (const m of usos) assert.ok(permitidas.has(m[1]), `${f}: ${m[1]}`);
    if (usos.length && f.endsWith('.html')) assert.match(texto, /js\/ub-acciones\.js/, f);
  }
});
