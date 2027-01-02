const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { buscarMapas, bloqueMapas } = require('../lib/ub-mapas');
const { responderChat, cargarCorpus } = require('../lib/ub-normativa');
const mapas = require('../rag/mapas.json');
const preguntar = (pregunta, memoria) => responderChat(cargarCorpus(), { pregunta, memoria });

test('cada mapa apunta a la página donde está su título en el programa', () => {
  const paginas = fs.readFileSync('textos/programa-municipal-2026.txt', 'utf8').split('\f');
  for (const m of mapas) assert.ok(paginas[m.pagina - 1].includes(`Mapa ${m.mapa}`), m.mapa);
});

test('URBIN dice dónde está el mapa y qué capa activar', async () => {
  for (const [q, num, capa] of [['¿Dónde veo el mapa de zonificación primaria?', '10.8', 'E3'],
    ['¿Qué mapa muestra la clasificación de áreas?', '10.7', 'E2'], ['enséñame el plano del sistema vial', '10.3', 'E1-A']]) {
    const r = await preguntar(q);
    assert.match(r.respuesta_texto, new RegExp(`Mapa ${num.replace('.', '\\.')}`), q);
    assert.ok(r.respuesta_texto.includes(`capa ${capa}`), q);
    assert.match(r.respuesta_texto, /\.pdf#page=\d+/);
  }
});

test('no añade mapas a preguntas de otro tema ni de otro municipio', () => {
  assert.strictEqual(buscarMapas('¿qué ancho debe tener una banqueta?').length, 0);
  assert.strictEqual(buscarMapas('zonificación en Zapopan').length, 0);
});

test('una descripción de CUDA solo se muestra si alguien la marcó como revisada', () => {
  const m = { mapa: '10.8', titulo: 'x', pagina: 1, descripcion: 'colores por zona', revisado: false };
  assert.doesNotMatch(bloqueMapas([m], 'u'), /colores por zona/);
  assert.match(bloqueMapas([m], 'u'), /aún no está revisada/);
  const revisado = bloqueMapas([{ ...m, revisado: true }], 'u');
  assert.match(revisado, /colores por zona/);
  assert.doesNotMatch(revisado, /revisada/);
});

test('si piden el mapa sin decir cuál, URBIN lista todos con su capítulo', async () => {
  for (const q of ['muestrame el mapa', 'Muéstrame los mapas', '¿Qué mapas hay?']) {
    const r = await preguntar(q);
    for (const m of mapas) assert.ok(r.respuesta_texto.includes(`Mapa ${m.mapa},`), `${q} ${m.mapa}`);
    assert.match(r.respuesta_texto, /Capítulo 5, participación social/);
    assert.doesNotMatch(r.respuesta_texto, /#page=/);
  }
  assert.doesNotMatch((await preguntar('Muéstrame el mapa 5.1')).respuesta_texto, /Toca la flecha/);
});

test('los planes parciales no responden por otros municipios ni por preguntas sueltas', () => {
  const { buscarPlanes } = require('../lib/ub-mapas');
  assert.equal(buscarPlanes('mapa de Zapopan centro').length, 0);
  assert.equal(buscarPlanes('hola').length, 0);
  assert.ok(buscarPlanes('mapa del distrito 2').every((p) => Number(p.distrito) === 2));
});

test('en modo técnico el motor base no agrega los mapas pedidos', async () => {
  const r = await preguntar('Muéstrame el mapa 10.2', { nivel: 'tecnico' });
  assert.doesNotMatch(r.respuesta_texto, /Mapas del Programa/);
});

test('un mapa de otro municipio se aclara en lugar de anotarlo', async () => {
  for (const memoria of [undefined, { nivel: 'tecnico' }]) {
    const r = await preguntar('mapa de Zapopan centro', memoria);
    assert.match(r.respuesta_texto, /Solo tengo mapas y planes del municipio de Guadalajara/);
  }
});

test('un plan parcial solo muestra página y enlace si fue verificado', () => {
  const { bloquePlanes } = require('../lib/ub-mapas');
  const plan = [{ distrito: 1, sub: 2, nombre: 'Colinas de La Normal' }];
  assert.match(bloquePlanes(plan, []), /pendientes de verificación/);
  const texto = bloquePlanes(plan, [{ distrito: 1, sub: 2, url: 'https://ejemplo.mx/a.pdf', zonificacion: 240, laminas: [313] }]);
  assert.match(texto, /a\.pdf#page=240/);
  assert.match(texto, /a\.pdf#page=313/);
});

test('un plan parcial verificado incluye la matriz de usos cuando existe', () => {
  const { bloquePlanes } = require('../lib/ub-mapas');
  const plan = [{ distrito: 1, sub: 2, nombre: 'Colinas de La Normal' }];
  const base = { distrito: 1, sub: 2, url: 'https://ejemplo.mx/a.pdf', zonificacion: 240, laminas: [] };
  assert.match(bloquePlanes(plan, [{ ...base, matriz_usos: 301 }]), /Matriz de usos, pág\. 301: \S+a\.pdf#page=301/);
  assert.doesNotMatch(bloquePlanes(plan, [{ ...base, matriz_usos: null }]), /Matriz de usos/);
});
