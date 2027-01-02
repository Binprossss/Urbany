const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { consultarGis } = require('../lib/ub-normativa');

const app = fs.readFileSync('js/ub-app.js', 'utf8');

test('la consulta del punto incluye zonificación y clasificación de áreas del visor de Guadalajara', async () => {
  const antes = global.fetch;
  const pedidas = [];
  global.fetch = async (url) => {
    pedidas.push(new URL(url).searchParams.get('query_layers'));
    return new Response(JSON.stringify({ features: [{ properties: { clave: 'X' } }] }));
  };
  try { await consultarGis(20.6766, -103.3472); } finally { global.fetch = antes; }
  assert.ok(pedidas.includes('ordenamiento:E2-Clasificación de áreas'));
  assert.ok(pedidas.includes('ordenamiento:E3-Zonificación Primaria'));
});

test('el mapa ofrece las capas del visor PMDU 2026 y un enlace al visor oficial', () => {
  for (const capa of ['E1-A Sistema Vial', 'E2-Clasificación de áreas', 'E3-Zonificación Primaria']) assert.ok(app.includes(capa), capa);
  assert.ok(app.includes('https://mapa.guadalajara.gob.mx/ConsultapublicaPMDU2026'));
});

test('con un municipio seleccionado los demás quedan sin relleno y no se activa la zonificación', () => {
  assert.match(app, /fillOpacity: municipioSeleccionado \? 0 : opacidadMunicipios/);
  assert.ok(!app.includes('imeplanZonifWMS.addTo(mapOlmos)'));
});
