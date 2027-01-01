'use strict';
const sinAcentos = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function buscarMapas(pregunta, mapas = require('../rag/mapas.json')) {
  const t = sinAcentos(pregunta);
  if (/\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto|zapotlanejo)\b/.test(t)) return [];
  const pedidos = [...t.matchAll(/\bmapa (\d+\.\d+)\b/g)].map((m) => m[1]);
  if (pedidos.length) return mapas.filter((m) => pedidos.includes(m.mapa));
  return mapas.filter((m) => m.claves && new RegExp(\`\\b(?:\${m.claves})\\b\`).test(t)).slice(0, 3);
}

const DISTRITOS = [
  { n: 1, alias: ['centro metropolitano', 'centro'] },
  { n: 2, alias: ['minerva'] }, { n: 3, alias: ['huentitan'] },
  { n: 4, alias: ['oblatos'] }, { n: 5, alias: ['olimpica'] },
  { n: 6, alias: ['tetlan'] }, { n: 7, alias: ['cruz del sur', 'cruz sur'] }
];

function buscarPlanes(pregunta, catalogo = require('../rag/parciales.json')) {
  const t = sinAcentos(pregunta);
  const docs = Array.isArray(catalogo) ? catalogo : (catalogo.docs || []);
  const porNombre = docs.filter((d) => {
    const nombre = sinAcentos(d.nombre);
    return nombre && (t.includes(nombre) || nombre.split(/\s+/).filter((p) => p.length > 4).every((p) => t.includes(p)));
  });
  if (porNombre.length) return porNombre.slice(0, 5);
  const distrito = t.match(/\b(?:distrito|d)\s*(\d{1,2})\b/);
  const sub = t.match(/\b(?:subdistrito|sub distrito|sd)\s*(\d{1,2})\b/);
  let numeroDistrito = distrito ? Number(distrito[1]) : null;
  if (numeroDistrito === null) {
    const alias = DISTRITOS.find((d) => d.alias.some((a) => t.includes(a)));
    if (alias) numeroDistrito = alias.n;
  }
  if (numeroDistrito !== null && (numeroDistrito < 1 || numeroDistrito > 7)) return [];
  return docs.filter((d) => (numeroDistrito === null || Number(d.distrito) === numeroDistrito) && (!sub || Number(d.sub) === Number(sub[1]))).slice(0, 12);
}

function bloquePlanes(planes) {
  return 'Planes Parciales identificados en el catálogo de 53 registros:\n' + planes.map((p) =>
    \`- \${p.title || \`Plan Parcial \${p.nombre}\`}. Distrito \${p.distrito}, subdistrito \${p.sub}. Página y lámina cartográfica exactas pendientes de verificación en el PDF oficial; no se asigna una página no comprobada.\`
  ).join('\n');
}

const pideMapa = (pregunta) => {
  const t = sinAcentos(pregunta);
  return /\b(que|cual|cuales) (mapas?|planos?|cartografia)\b|\b(muestra\w*|ensena\w*|ver|consulta\w*|ubica\w*)\b.*\b(mapas?|planos?|cartografia)\b|\b(mapa|plano|cartografia)\b.*\b(de|del|distrito|subdistrito|\d+\.\d+)\b/.test(t);
};

function bloqueMapas(hallados, url) {
  const lineas = hallados.map((m) => {
    let l = \`- Mapa \${m.mapa}, \${m.titulo}: pág. \${m.pagina}. \${url}#page=\${m.pagina}\`;
    if (m.capa) l += \`\\n  En el mapa de selección, activa la capa \${m.capa}.\`;
    if (m.revisado !== true) l += '\\n  Aviso: la descripción de este mapa aún no está revisada; confirma los colores y datos en la página citada.';
    else if (m.descripcion) l += \`\\n  Qué muestra: \${m.descripcion}\`;
    return l;
  });
  return 'Mapas del Programa Municipal 2026:\n' + lineas.join('\n');
}

module.exports = { buscarMapas, buscarPlanes, pideMapa, bloqueMapas, bloquePlanes };
