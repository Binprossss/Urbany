const test = require('node:test');
const assert = require('node:assert');
const { llm } = require('../lib/ub-servidor');

const BASE = ['En pocas palabras:\nLa zonificación dice qué puedes hacer en un terreno.',
  'Qué suele permitir cada zona habitacional:\n- H3, densidad media: COS 0.7 y CUS 1.4.',
  'Qué encontré en tu terreno:\n- Según IMEPLAN, el punto está en: Área urbanizada.',
  'Qué dice la norma:\n- Código Urbano, Art. 162 (pág. 62): "zonificación primaria y secundaria"',
  '¿Te quedó alguna duda?'].join('\n\n');

async function conModelo(texto, base) {
  const antes = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({ gpu: true, texto }), { headers: { 'content-type': 'application/json' } });
  try {
    return await llm.mejorarRespuesta({ respuesta_texto: base, datos_normativos: { status: 'con_fundamento' } }, '¿Qué puedo construir?',
      { motor: { origen: 'https://motor.example.com', clave: 'k' } });
  } finally { global.fetch = antes; }
}

test('el modelo no puede borrar las cifras, el mapa ni las citas', async () => {
  const r = await conModelo('Tu terreno está en una zona urbanizada; falta confirmar la clave de zona.', BASE);
  assert.match(r.respuesta_texto, /^Tu terreno está en una zona urbanizada/);
  assert.match(r.respuesta_texto, /COS 0\.7 y CUS 1\.4/);
  assert.match(r.respuesta_texto, /Según IMEPLAN/);
  assert.match(r.respuesta_texto, /Art\. 162 \(pág\. 62\)/);
  assert.match(r.respuesta_texto, /¿Te quedó alguna duda\?$/);
});

test('sin datos que conservar, queda la redacción del modelo', async () => {
  const texto = 'Con gusto te ayudo con lo que necesites sobre tu terreno.';
  const r = await conModelo(texto, 'En pocas palabras:\nPuedo ayudarte con la zonificación, las banquetas y el estacionamiento.\n\n¿Qué quieres saber?');
  assert.strictEqual(r.respuesta_texto, texto);
});
