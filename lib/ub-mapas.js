'use strict';
const sinAcentos = (valor) => String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const OTRO_MUNICIPIO = /\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto|zapotlanejo)\b/;

const deOtroMunicipio = (pregunta) => OTRO_MUNICIPIO.test(sinAcentos(pregunta));

function buscarMapas(pregunta, mapas = require('../rag/mapas.json')) {
  const texto = sinAcentos(pregunta);
  if (OTRO_MUNICIPIO.test(texto)) return [];
  const pedidos = [...texto.matchAll(/\bmapa\s+(\d+\.\d+)\b/g)].map((m) => m[1]);
  if (pedidos.length) return mapas.filter((m) => pedidos.includes(m.mapa));
  return mapas.filter((m) => m.claves && new RegExp('\\b(?:' + m.claves + ')\\b').test(texto)).slice(0, 3);
}
const DISTRITOS = [
  { n: 1, alias: ['centro metropolitano', 'centro'] }, { n: 2, alias: ['minerva'] },
  { n: 3, alias: ['huentitan'] }, { n: 4, alias: ['oblatos'] },
  { n: 5, alias: ['olimpica'] }, { n: 6, alias: ['tetlan'] },
  { n: 7, alias: ['cruz del sur', 'cruz sur'] }
];
function buscarPlanes(pregunta, catalogo = require('../rag/parciales.json')) {
  const texto = sinAcentos(pregunta);
  if (OTRO_MUNICIPIO.test(texto)) return [];
  const docs = Array.isArray(catalogo) ? catalogo : (catalogo.docs || []);
  const distrito = texto.match(/\b(?:distrito|d)\s*(\d{1,2})\b/);
  const sub = texto.match(/\b(?:subdistrito|sub distrito|sd)\s*(\d{1,2})\b/);
  let numeroDistrito = distrito ? Number(distrito[1]) : null;
  if (numeroDistrito === null) {
    const alias = DISTRITOS.find((d) => d.alias.some((a) => texto.includes(a)));
    if (alias) numeroDistrito = alias.n;
  }
  if (numeroDistrito !== null && (numeroDistrito < 1 || numeroDistrito > 7)) return [];
  if (sub && numeroDistrito === null) return [];
  const palabrasTexto = new Set(texto.split(/[^a-z0-9]+/).filter(Boolean));
  const porNombre = docs.filter((doc) => {
    const palabras = sinAcentos(doc.nombre).split(/[^a-z0-9]+/).filter((p) => p.length >= 3);
    return palabras.length > 0 && palabras.every((p) => palabrasTexto.has(p));
  });
  if (porNombre.length) return porNombre.slice(0, 5);
  if (numeroDistrito === null && !sub) return [];
  return docs.filter((doc) =>
    (numeroDistrito === null || Number(doc.distrito) === numeroDistrito) &&
    (!sub || Number(doc.sub) === Number(sub[1]))
  ).slice(0, 12);
}
function paginasVerificadas() {
  try { return require('../rag/parciales-paginas.json'); } catch (e) { return []; }
}

function bloquePlanes(planes, paginas = paginasVerificadas()) {
  return 'Planes Parciales identificados en el catálogo de 53 registros:\n' + planes.map((p) => {
    const nombre = '- ' + (p.title || 'Plan Parcial ' + p.nombre) + '. Distrito ' + p.distrito + ', subdistrito ' + p.sub + '.';
    const v = paginas.find((x) => x.distrito === Number(p.distrito) && x.sub === Number(p.sub));
    if (!v) return nombre + ' Página y lámina cartográfica exactas pendientes de verificación en el PDF oficial; no se asigna una página no comprobada.';
    const laminas = (v.laminas || []).map((n) => ` Lámina E3 de zonificación, pág. ${n}: ${v.url}#page=${n}`).join('');
    const matriz = v.matriz_usos ? ` Matriz de usos, pág. ${v.matriz_usos}: ${v.url}#page=${v.matriz_usos}` : '';
    return `${nombre} Zonificación secundaria, pág. ${v.zonificacion}: ${v.url}#page=${v.zonificacion}${matriz}${laminas}`;
  }).join('\n');
}
const pideMapa = (pregunta) => {
  const texto = sinAcentos(pregunta);
  return /\b(que|cual|cuales) (mapas?|planos?|cartografia)\b|\b(muestra\w*|ensena\w*|ver|consulta\w*|ubica\w*)\b.*\b(mapas?|planos?|cartografia)\b|\b(mapa|plano|cartografia)\b.*\b(de|del|distrito|subdistrito|\d+\.\d+)\b/.test(texto);
};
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
    let linea = '- Mapa ' + m.mapa + ', ' + m.titulo + ': pág. ' + m.pagina + '. ' + url + '#page=' + m.pagina;
    if (m.capa) linea += '\n  En el mapa de selección, activa la capa ' + m.capa + '.';
    if (m.revisado !== true) linea += '\n  Aviso: la descripción de este mapa aún no está revisada; confirma los colores y datos en la página citada.';
    else if (m.descripcion) linea += '\n  Qué muestra: ' + m.descripcion;
    return linea;
  });
  return 'Mapas del Programa Municipal 2026:\n' + lineas.join('\n');
}
module.exports = { buscarMapas, buscarPlanes, pideMapa, bloqueMapas, bloquePlanes, pideCatalogo, catalogoMapas, deOtroMunicipio };
