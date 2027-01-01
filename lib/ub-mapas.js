'use strict';
const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function buscarMapas(pregunta, mapas = require('../rag/mapas.json')) {
  const t = sinAcentos(pregunta);
  if (/\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto|zapotlanejo)\b/.test(t)) return [];
  const pedidos = [...t.matchAll(/\bmapa (\d+\.\d+)\b/g)].map((m) => m[1]);
  if (pedidos.length) return mapas.filter((m) => pedidos.includes(m.mapa));
  return mapas.filter((m) => m.claves && new RegExp(`\\b(?:${m.claves})\\b`).test(t)).slice(0, 3);
}

const pideMapa = (pregunta) => /\b(que|cual|cuales) (mapas?|planos?)\b|\b(muestra\w*|ensena\w*|ver)\b.*\b(mapas?|planos?)\b|\b(mapa|plano) (\d+\.\d+|de)\b/.test(sinAcentos(pregunta));

const CAPITULOS = { 5: 'participación social', 6: 'ubicación del municipio', 10: 'modelo de ordenamiento territorial', 12: 'seguimiento y evaluación' };

const pideCatalogo = (pregunta) => /^[\s¿¡]*((me )?(puedes )?(muestra\w*|mostrar\w*|ensena\w*|ver)|quiero ver|dame|que|cuales)( (me|el|los|un|unos))? (mapas?|planos?)( (hay|tienes|disponibles|del programa))?[\s?!.]*$/.test(sinAcentos(pregunta));

function catalogoMapas(mapas = require('../rag/mapas.json')) {
  const grupos = new Map();
  for (const m of mapas) {
    const cap = Number(m.mapa.split('.')[0]);
    if (!grupos.has(cap)) grupos.set(cap, []);
    grupos.get(cap).push(`- Mapa ${m.mapa}, ${m.titulo} (pág. ${m.pagina})`);
  }
  const bloques = [...grupos].map(([cap, lineas]) => `Capítulo ${cap}${CAPITULOS[cap] ? `, ${CAPITULOS[cap]}` : ''}:\n${lineas.join('\n')}`);
  return `Estos son los mapas del Programa Municipal de Desarrollo Urbano 2026 de Guadalajara. Toca la flecha del mapa que quieras ver.\n\n${bloques.join('\n\n')}`;
}

function bloqueMapas(hallados, url) {
  const lineas = hallados.map((m) => {
    let l = `- Mapa ${m.mapa}, ${m.titulo}: pág. ${m.pagina}. ${url}#page=${m.pagina}`;
    if (m.capa) l += `\n  En el mapa de selección, activa la capa ${m.capa}.`;
    if (m.revisado !== true) l += '\n  Aviso: la descripción de este mapa aún no está revisada; confirma los colores y datos en la página citada.';
    else if (m.descripcion) l += `\n  Qué muestra: ${m.descripcion}`;
    return l;
  });
  return 'Mapas del Programa 2026:\n' + lineas.join('\n');
}

module.exports = { buscarMapas, pideMapa, bloqueMapas, pideCatalogo, catalogoMapas };
