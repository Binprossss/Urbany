'use strict';

const DOMINIOS_OFICIALES = [
  'gob.mx', 'guadalajara.gob.mx', 'jalisco.gob.mx', 'imeplan.mx',
  'iieg.gob.mx', 'inegi.org.mx', 'dof.gob.mx', 'congresoweb.congresojal.gob.mx'
];

function extraerFuentes(data) {
  const fuentes = new Map();
  for (const candidato of (data.candidates || [])) {
    const meta = candidato.groundingMetadata || {};
    for (const chunk of (meta.groundingChunks || [])) {
      const web = chunk.web || {};
      if (web.uri && DOMINIOS_OFICIALES.some(d => {
        try { return new URL(web.uri).hostname === d || new URL(web.uri).hostname.endsWith('.' + d); }
        catch (_) { return false; }
      })) {
        fuentes.set(web.uri, { titulo: web.title || web.uri, url: web.uri });
      }
    }
  }
  return [...fuentes.values()].slice(0, 6);
}

async function responderConWeb(pregunta, contexto = '') {
  const key = String(process.env.GEMINI_API_KEY || '').trim();
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const controller = new AbortController();
  const timeout = Math.max(5000, Number(process.env.GEMINI_TIMEOUT_MS) || 30000);
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 900 },
        contents: [{
          role: 'user',
          parts: [{ text: [
            'Eres URBIN, asistente informativo de urbanismo y movilidad de la Zona Metropolitana de Guadalajara.',
            'Responde en español claro y conciso. Busca información actualizada usando Google Search grounding.',
            'Usa exclusivamente fuentes institucionales de estos dominios: ' + DOMINIOS_OFICIALES.join(', ') + '.',
            'Si no encuentras fuentes institucionales suficientes, dilo expresamente. No uses fuentes comerciales, blogs ni redes sociales.',
            'No inventes artículos, cifras, fechas ni requisitos. Distingue hechos publicados de interpretación.',
            'No emitas dictámenes oficiales ni afirmes que una norma aplica a un predio sin consultar el instrumento específico.',
            contexto ? 'Contexto RAG local (puede ser insuficiente; no lo trates como evidencia): ' + contexto : '',
            'Pregunta: ' + pregunta
          ].filter(Boolean).join('\n\n') }]
        }]
      })
    });
    if (!response.ok) {
      const err = new Error('Gemini respondió HTTP ' + response.status);
      err.status = response.status;
      throw err;
    }
    const data = await response.json();
    const respuesta = (data.candidates || []).flatMap(c =>
      (c.content && c.content.parts || []).map(p => p.text || '')
    ).join('\n').trim();
    const fuentes = extraerFuentes(data);
    if (!respuesta || !fuentes.length) return null;
    return { respuesta_texto: respuesta, fuentes_web: fuentes, generado_por: 'gemini_web', procedencia: 'web_oficial' };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { responderConWeb, DOMINIOS_OFICIALES };
