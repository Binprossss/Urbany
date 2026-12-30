'use strict';

// Respaldo web para URBIN. Solo se invoca cuando el RAG no tiene evidencia suficiente.
// La clave permanece en variables de entorno del servidor.
const DOMINIOS_OFICIALES = [
  'gob.mx', 'guadalajara.gob.mx', 'jalisco.gob.mx', 'imeplan.mx',
  'iieg.gob.mx', 'inegi.org.mx', 'dof.gob.mx', 'congresoweb.congresojal.gob.mx'
];

function extraerFuentes(response) {
  const fuentes = new Map();
  for (const item of (response.output || [])) {
    for (const part of (item.content || [])) {
      for (const a of (part.annotations || [])) {
        if (a.type === 'url_citation' && a.url) {
          fuentes.set(a.url, { titulo: a.title || a.url, url: a.url });
        }
      }
    }
    const action = item.action || {};
    for (const s of (action.sources || [])) {
      if (s.url) fuentes.set(s.url, { titulo: s.title || s.url, url: s.url });
    }
  }
  return [...fuentes.values()].slice(0, 6);
}

async function responderConWeb(pregunta, contexto = '') {
  const key = String(process.env.OPENAI_API_KEY || '').trim();
  if (!key) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(process.env.OPENAI_TIMEOUT_MS) || 22000);
  try {
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-6-luna',
        tools: [{
          type: 'web_search',
          search_context_size: 'medium',
          filters: { allowed_domains: DOMINIOS_OFICIALES }
        }],
        include: ['web_search_call.action.sources'],
        max_output_tokens: 700,
        input: [
          'Eres URBIN, asistente informativo de urbanismo y movilidad de la Zona Metropolitana de Guadalajara.',
          'Responde en español claro y conciso. Esta consulta llegó aquí porque la documentación local no aportó evidencia suficiente.',
          'Busca información actualizada en fuentes institucionales. Distingue claramente hechos publicados, interpretación y datos que no puedas verificar.',
          'No inventes artículos, cifras, fechas ni requisitos. No emitas dictámenes oficiales ni afirmes que una norma aplica a un predio sin consultar el instrumento específico.',
          'Si las fuentes oficiales no permiten responder, dilo expresamente. Incluye fechas cuando la vigencia sea relevante.',
          contexto ? 'Resultado del buscador documental (puede ser insuficiente; no lo trates como evidencia): ' + contexto : '',
          'Pregunta: ' + pregunta
        ].filter(Boolean).join('\n\n')
      })
    });
    if (!response.ok) {
      const err = new Error('OpenAI respondió HTTP ' + response.status);
      err.status = response.status;
      throw err;
    }
    const data = await response.json();
    const respuesta = String(data.output_text || (data.output || []).flatMap((item) =>
      item.type === 'message' ? (item.content || []).filter((part) => part.type === 'output_text').map((part) => part.text || '') : []
    ).join('\\n')).trim();
    const fuentes = extraerFuentes(data);
    if (!respuesta || !fuentes.length) return null;
    return { respuesta_texto: respuesta, fuentes_web: fuentes, generado_por: 'openai_web', procedencia: 'web_oficial' };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { responderConWeb, DOMINIOS_OFICIALES };
