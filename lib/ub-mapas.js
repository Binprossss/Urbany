'use strict';
// Mapas del Programa Municipal 2026: en qué página están, qué capa del mapa de selección les corresponde
// y, si alguien ya la revisó, la descripción hecha con el motor CUDA (herramientas/describir_mapas.py).
const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function buscarMapas(pregunta, mapas = require('../rag/mapas.json')) {
  const t = sinAcentos(pregunta);
  if (/\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto|zapotlanejo)\b/.test(t)) return [];
  const pedidos = [...t.matchAll(/\bmapa (\d+\.\d+)\b/g)].map((m) => m[1]);
  if (pedidos.length) return mapas.filter((m) => pedidos.includes(m.mapa));
  return mapas.filter((m) => m.claves && new RegExp(`\\b(?:${m.claves})\\b`).test(t)).slice(0, 3);
}

/** true si la persona pregunta directamente por un mapa o plano (no por un punto marcado en el mapa). */
const pideMapa = (pregunta) => /\b(que|cual|cuales) (mapas?|planos?)\b|\b(muestra\w*|ensena\w*|ver)\b.*\b(mapas?|planos?)\b|\b(mapa|plano) (\d+\.\d+|de)\b/.test(sinAcentos(pregunta));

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

module.exports = { buscarMapas, pideMapa, bloqueMapas };
