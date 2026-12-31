const test = require('node:test');
const assert = require('node:assert');
const { conversacion, cargarCorpus, ...motor } = require('../lib/ub-normativa');

const corpus = cargarCorpus();
const responder = async (pregunta) => (await motor.responderChat(corpus, { pregunta })).respuesta_texto;

test('planes vigentes de Guadalajara', async () => {
  for (const q of ['¿Cuáles son los planes parciales vigentes?', '¿Cuándo se actualizó el Programa Municipal de Desarrollo Urbano?']) {
    const r = await responder(q);
    assert.match(r, /30 de septiembre de 2026/);
    assert.match(r, /5 de enero de 2018/);
  }
  assert.match(await responder('¿El plan parcial de Zapopan está vigente?'), /Solo tengo cargado/);
});

test('tipos y claves de uso de suelo', async () => {
  const lista = await responder('¿Qué tipos de uso de suelo hay?');
  assert.strictEqual((lista.match(/^- /gm) || []).length, 28);
  assert.match(await responder('¿Qué significa CS3?'), /Comercio y Servicios de Impacto Medio/);
  assert.match(await responder('¿Qué es PRH?'), /Protección de Recursos Hídricos/);
});

test('no se mete en otras preguntas', async () => {
  for (const q of ['¿Qué es un plan parcial?', '¿Qué es el COS en H1?', '¿Qué puedo construir en H3?']) {
    assert.doesNotMatch(await responder(q), /decreto D 53|28 tipos|es la clave de uso/);
  }
});

test('contenido de los planes municipales', async () => {
  assert.match(await responder('¿Cuáles son los ejes del plan municipal de desarrollo?'), /Guadalajara te cuida/);
  assert.match(await responder('¿Cuáles son los distritos urbanos?'), /Distrito 7: Cruz del Sur/);
  const movilidad = await responder('¿Qué dice el plan municipal de desarrollo sobre movilidad?');
  assert.match(movilidad, /Pág\. \d+/);
  assert.match(movilidad, /2024-2027/);
  assert.match(await responder('¿Qué dice el plan 2021-2024 sobre seguridad?'), /ya terminó/);
  assert.match(await responder('¿Qué dice el plan de centro de población 2017 sobre áreas verdes?'), /versión 2017/);
});

test('planes parciales de Minerva y Oblatos', async () => {
  const lista = await responder('¿Qué planes parciales tienes?');
  assert.strictEqual((lista.match(/^- \d+:/gm) || []).length, 53);
  assert.match(await responder('¿Qué zonas tiene el plan parcial de Chapalita?'), /subdistrito 8\) tiene 75 zonas/);
  assert.match(await responder('uso de suelo en Jardines del Bosque'), /zonas con clave/);
  assert.match(await responder('¿Qué dice el plan parcial de Oblatos sobre cajones de estacionamiento?'), /Pág\. \d+/);
  assert.match(await responder('¿Qué dice el plan parcial de Balcones sobre altura?'), /Balcones \(distrito 4/);
  assert.match(await responder('zonas del plan parcial de Colomos'), /subdistrito 1\) tiene \d+ zonas/);
  assert.match(await responder('zonas del plan parcial de Colomos Providencia'), /subdistrito 2\) tiene 97 zonas/);
  assert.match(await responder('plan parcial de Minerva subdistrito 1'), /Colomos \(distrito 2, subdistrito 1\)/);
  assert.match(await responder('plan parcial de Oblatos subdistrito 9'), /No tengo el plan parcial/);
  assert.match(await responder('¿Qué significa H1?'), /800 m2/);
});

test('búsqueda semántica: preguntas generales llegan a los planes y las ajenas no', async () => {
  assert.match(await responder('¿Qué se hace contra la delincuencia?'), /planes de desarrollo[\s\S]*pág\. \d+/);
  assert.match(await responder('déficit de vivienda'), /Programa Municipal de Desarrollo Urbano|Gobernanza/);
  assert.match(await responder('precio del dólar'), /No tengo eso cargado/);
  assert.match(await responder('¿Quién gobierna Jalisco?'), /No tengo eso cargado/);
});

test('"plan municipal" sin decir "de desarrollo" también consulta el plan', async () => {
  const r = await responder('¿Qué dice el plan municipal sobre movilidad?');
  assert.match(r, /Pág\. \d+/);
  assert.match(r, /2024-2027/);
});

test('una pregunta corta de otro tema no se pega a la anterior', async () => {
  const antes = await motor.responderChat(corpus, { pregunta: 'uso de suelo en Jardines del Bosque' });
  const r = await motor.responderChat(corpus, { pregunta: '¿Qué se hace contra la delincuencia?', previa: 'uso de suelo en Jardines del Bosque', memoria: antes.memoria });
  assert.match(r.respuesta_texto, /planes de desarrollo[\s\S]*pág\. \d+/);
});

test('el Programa Municipal de Desarrollo Urbano 2026 está cargado y se cita con su página', async () => {
  const r = await responder('¿Qué dice el programa municipal de desarrollo urbano sobre vivienda?');
  assert.match(r, /[Pp]ág\. \d+: "/);
  assert.match(r, /Registro Público/);
  assert.match(r, /GacetaTomoVEjemplar29Octubre20-2026\.pdf/);
  assert.match(await responder('¿Cuáles son los distritos urbanos?'), /Cruz del Sur[\s\S]*2026/);
  assert.doesNotMatch(await responder('¿Cuándo se actualizó el Programa Municipal de Desarrollo Urbano?'), /No tengo cargada/);
  assert.match(await responder('¿Qué dice el plan de centro de población 2017 sobre áreas verdes?'), /versión 2017/);
});

test('la lista del visor ofrece todos los planes parciales y cada uno responde con sus zonas', async () => {
  const app = require('node:fs').readFileSync('js/ub-app.js', 'utf8');
  for (const d of require('../rag/parciales.json').docs) {
    assert.ok(app.includes(`'${d.nombre}'`), d.nombre);
    const r = await responder(`¿Qué zonas tiene el plan parcial de ${d.nombre}?`);
    assert.ok(r.includes(`(distrito ${d.distrito}, subdistrito ${d.sub}) tiene ${d.zonas.length} zonas`), d.nombre);
  }
});

test('planes parciales de los 7 distritos', async () => {
  const { docs } = require('../rag/parciales.json');
  const porDistrito = [1, 2, 3, 4, 5, 6, 7].map((n) => docs.filter((d) => d.distrito === n).length);
  assert.deepStrictEqual(porDistrito, [8, 10, 7, 5, 9, 4, 10]);
  assert.match(await responder('¿Qué zonas tiene el plan parcial de Miravalle?'), /distrito 7, subdistrito 10/);
  assert.match(await responder('plan parcial de Tetlán subdistrito 2'), /Presa de Osorio \(distrito 6/);
  assert.match(await responder('plan parcial de Huentitán subdistrito 2'), /Zoológico \(distrito 3/);
  assert.match(await responder('plan parcial de Cruz del Sur subdistrito 3'), /Abastos \(distrito 7/);
  assert.match(await responder('plan parcial del Centro Metropolitano subdistrito 5'), /Centro Histórico \(distrito 1/);
  assert.match(await responder('¿Qué dice el plan parcial de Olímpica sobre cajones de estacionamiento?'), /distrito 5|Santa María/);
});

test('una colonia con nombre común no desvía otras preguntas', async () => {
  for (const q of ['¿Qué dice el atlas de riesgos sobre la zona?', '¿Qué uso tiene una zona de tránsito calmado?', '¿Puedo usar mi terreno junto al ferrocarril?']) {
    assert.doesNotMatch(await responder(q), /zonas con clave/, q);
  }
});

test('la lista del visor numera cada subdistrito como en su plan', () => {
  const app = require('node:fs').readFileSync('js/ub-app.js', 'utf8');
  const lista = new Function(`return ${app.match(/const PLANES_PARCIALES = (\[[\s\S]*?\n {8}\]);/)[1]}`)();
  const { docs } = require('../rag/parciales.json');
  lista.forEach(([distrito, nombres], i) => {
    assert.ok(distrito.startsWith(`Distrito ${i + 1} ·`), distrito);
    assert.deepStrictEqual(nombres, docs.filter((d) => d.distrito === i + 1).sort((a, b) => a.sub - b.sub).map((d) => d.nombre));
  });
});
