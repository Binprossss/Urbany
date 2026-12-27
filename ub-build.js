// Compilación completa: 1) índice RAG de los PDF, 2) copia a public/ lo que usa el navegador,
// 3) genera el CSS de Tailwind (las páginas publicadas no dependen de su CDN), 4) minifica esa copia.
// `node ub-build.js rag` solo regenera el índice.
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const BUILD_DEPS = ['terser', 'clean-css', 'html-minifier-terser'];

// ===================== 1. Índice RAG =====================
function construirIndice() {
const fs = require('fs');
const path = require('path');
const pdf = require('pdf-parse');

const PDF_DIR = path.join(__dirname, 'pdf');
const OUT_DIR = path.join(__dirname, 'rag');
const TARGET = 900;
const MAX = 1400;
const OVERLAP = 150;

const TITULOS = {
  'Codigo-Urbano.pdf': 'Código Urbano',
  'Discapacitados.pdf': 'Accesibilidad para personas con discapacidad',
  'Ley-Inclusion.pdf': 'Ley de Inclusión',
  'Ley-Movilidad.pdf': 'Ley de Movilidad',
  'Reglamento-Zonificacion.pdf': 'Reglamento de Zonificación',
};

async function leerPaginas(buf) {
  const out = [];
  await pdf(buf, {
    pagerender: async (page) => {
      const tc = await page.getTextContent();
      let last = null, t = '';
      for (const it of tc.items) {
        if (last && last.transform[5] !== it.transform[5]) t += '\n';
        t += it.str;
        last = it;
      }
      out.push(t);
      return t;
    },
  });
  return out;
}

function limpiar(t) {
  return t
    .replace(/-\n(?=[a-záéíóúñ])/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Líneas que aparecen en muchas páginas (membretes, pies, número de página) no son contenido.
function sinRepetidos(paginas) {
  const clave = (l) => l.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
  const veces = new Map();
  for (const p of paginas) for (const k of new Set(p.split('\n').map(clave))) if (k) veces.set(k, (veces.get(k) || 0) + 1);
  const tope = Math.max(5, paginas.length * 0.4);
  return paginas.map((p) => p.split('\n')
    .filter((l) => /^\s*(?:Art[ií]culo|ARTÍCULO)\b/.test(l) || (veces.get(clave(l)) || 0) < tope).join('\n'));
}

function parrafos(txt) {
  return limpiar(txt)
    .split(/\n(?=\s*(?:Art[ií]culo|ARTÍCULO|CAP[ÍI]TULO|T[ÍI]TULO|Secci[oó]n)\b)|\n\n/)
    .map((s) => s.replace(/\n/g, ' ').trim())
    .filter((s) => s.length > 20);
}

function partir(p) {
  if (p.length <= MAX) return [p];
  const out = [];
  let resto = p;
  while (resto.length > MAX) {
    let corte = Math.max(resto.lastIndexOf('. ', MAX), resto.lastIndexOf('; ', MAX));
    if (corte < MAX * 0.5) corte = resto.lastIndexOf(' ', MAX);
    if (corte < 1) corte = MAX;
    out.push(resto.slice(0, corte + 1).trim());
    resto = resto.slice(corte + 1).trim();
  }
  if (resto) out.push(resto);
  return out;
}

function trocear(parr, pagina, doc, out, estado) {
  for (const p of parr.flatMap(partir)) {
    const h = p.match(/^(CAP[ÍI]TULO|T[ÍI]TULO|Secci[oó]n)\s+[^.]{0,80}/i);
    if (h) estado.encabezado = h[0].trim();
    const art = p.match(/^(?:Art[ií]culo|ARTÍCULO)\s+(\d+[\w.\-]*?)(?=\s*(?:[.\-:º°]|$))/);
    if (estado.buf && (art || estado.buf.length + p.length > MAX)) vaciar(doc, out, estado);
    if (art || h) { estado.buf = ''; estado.nuevo = false; } // cada fragmento trae solo el texto de su artículo
    if (art) estado.art = 'Art. ' + art[1].replace(/[.\-]+$/, '');
    if (!estado.nuevo) { estado.pagina = pagina; estado.nuevo = true; }
    estado.buf = estado.buf ? estado.buf + ' ' + p : p;
    if (estado.buf.length >= TARGET) vaciar(doc, out, estado);
  }
}

function vaciar(doc, out, estado) {
  const t = estado.buf.trim();
  if (!estado.nuevo || t.length < 40) { estado.buf = ''; estado.nuevo = false; return; }
  out.push({ i: out.length, d: doc, p: estado.pagina, ref: estado.art || '', h: estado.encabezado || '', t });
  estado.buf = t.length > OVERLAP * 2 ? t.slice(-OVERLAP).replace(/^\S*\s+/, '') : ''; // sin palabras a medias
  estado.nuevo = false;
}

// Planes municipales (textos/*.txt, una página por salto \f). Van en un índice aparte para no mezclarse con la norma.
function construirPlanes() {
  const dir = path.join(__dirname, 'textos');
  const titulos = {
    'plan-centro-de-poblacion-2017.txt': 'Plan de Desarrollo Urbano de Centro de Población 2017-2042',
    'plan-municipal-2021-2024.txt': 'Plan Municipal de Desarrollo 2021-2024',
    'plan-municipal-2024-2027.txt': 'Plan Municipal de Desarrollo y Gobernanza 2024-2027',
    'programa-municipal-2026.txt': 'Programa Municipal de Desarrollo Urbano 2026',
  };
  const docs = [];
  const chunks = [];
  for (const [f, title] of Object.entries(titulos)) {
    const id = docs.length;
    docs.push({ id, file: 'textos/' + f, title });
    const pages = sinRepetidos(fs.readFileSync(path.join(dir, f), 'utf8').split('\f'));
    const estado = { buf: '', pagina: 1, encabezado: '', art: '', nuevo: false };
    const local = [];
    pages.forEach((txt, n) => trocear(parrafos(txt), n + 1, id, local, estado));
    if (estado.buf) vaciar(id, local, estado);
    // los artículos que citan son de otras leyes: la referencia del plan es la página
    local.forEach((c) => { c.i = chunks.length; c.ref = ''; chunks.push(c); });
  }
  fs.writeFileSync(path.join(OUT_DIR, 'planes.json'), JSON.stringify({ v: 1, docs, chunks }));
  console.log('rag/planes.json listo:', chunks.length, 'fragmentos');
}

// Planes parciales (textos/planes-parciales-*.zip). Casi todo su texto se repite: cada fragmento se guarda una sola vez
// con la página que ocupa en cada subdistrito. Las zonas salen de las claves "001/RN/H3" de cada plan.
async function construirParciales() {
  const JSZip = require('jszip');
  const dir = path.join(__dirname, 'textos');
  const docs = [];
  const unicos = new Map();
  for (const f of fs.readdirSync(dir).filter((x) => /^planes-parciales-.*\.zip$/.test(x)).sort()) {
    const zip = await JSZip.loadAsync(fs.readFileSync(path.join(dir, f)));
    for (const nombre of Object.keys(zip.files).sort()) {
      const texto = await zip.files[nombre].async('string');
      const portada = texto.split('\f').slice(0, 4).join(' ').replace(/\s+/g, ' ');
      const m = portada.match(/DISTRITO URBANO (\d) ([A-ZÁÉÍÓÚÑ ]+?), SUBDISTRITO URBANO (\d+),? (.{3,60}?) (?:(?:\d+ )?DECRETO QUE APRUEBA|EL INGENIERO|Maestro )/);
      if (!m) throw new Error('No reconozco el subdistrito de ' + nombre);
      const distrito = Number(m[1]); const numero = Number(m[3]);
      if (docs.some((d) => d.distrito === distrito && d.sub === numero)) continue; // archivo repetido
      const colonia = m[4].replace(/\s*-\s*/g, '-').toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
        .replace(/ (Del|De|La) /g, (x) => x.toLowerCase());
      const id = docs.length;
      docs.push({ id, distrito, sub: numero, nombre: colonia, title: `Plan Parcial ${colonia} (distrito ${distrito}, subdistrito ${numero})`,
        zonas: [...new Set(texto.match(/\b\d{3}\/(?:RN|AU|RU|UP|NU)\/[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)?/g) || [])].sort() });
      sinRepetidos(texto.split('\f')).forEach((pagina, n) => {
        const lineas = pagina.split('\n').filter((l) => l.trim());
        const largo = lineas.reduce((a, l) => a + l.trim().length, 0) / (lineas.length || 1);
        if (largo < 25 || /\.{8}/.test(pagina)) return; // mapas, listas de claves e índices
        const estado = { buf: '', pagina: n + 1, encabezado: '', art: '', nuevo: false };
        const local = [];
        trocear(parrafos(pagina), n + 1, 0, local, estado);
        if (estado.buf) vaciar(0, local, estado);
        for (const c of local) {
          if (!unicos.has(c.t)) unicos.set(c.t, { t: c.t, en: {} });
          unicos.get(c.t).en[id] = n + 1;
        }
      });
    }
  }
  const chunks = [...unicos.values()];
  fs.writeFileSync(path.join(OUT_DIR, 'parciales.json'), JSON.stringify({ v: 1, docs, chunks }));
  console.log('rag/parciales.json listo:', docs.length, 'planes,', chunks.length, 'fragmentos');
}

return (async () => {
  const docs = [];
  const chunks = [];
  const files = fs.readdirSync(PDF_DIR).filter((f) => /\.pdf$/i.test(f)).sort();
  for (const f of files) {
    const id = docs.length;
    docs.push({ id, file: 'pdf/' + f, title: TITULOS[f] || f.replace(/[-_]/g, ' ').replace(/\.pdf$/i, '') });
    const pages = sinRepetidos(await leerPaginas(fs.readFileSync(path.join(PDF_DIR, f))));
    const estado = { buf: '', pagina: 1, encabezado: '', art: '', nuevo: false };
    const local = [];
    pages.forEach((txt, n) => trocear(parrafos(txt), n + 1, id, local, estado));
    if (estado.buf) vaciar(id, local, estado);
    local.forEach((c) => { c.i = chunks.length; chunks.push(c); });
    console.log(`${f}: ${pages.length} págs → ${local.length} fragmentos`);
    if (!local.length) console.warn(`AVISO: ${f} no produjo texto (¿PDF escaneado?). Necesita OCR para entrar al RAG.`);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify({ v: 1, built: new Date().toISOString(), docs, chunks }));
  console.log('rag/index.json listo:', chunks.length, 'fragmentos');
  construirPlanes();
  await construirParciales();
  require('./ub-semantica').construirSemantica(require('./lib/ub-normativa').tokens);
})();
}

// ===================== 2. Publicar en public/ =====================
// Lo que no esté en esta lista no se publica.
function publicar() {
const DIRS = ['css', 'js', 'img', 'vendor', 'pdf'];
const SUELTOS = ['yolov8n.onnx'];
fs.rmSync('public', { recursive: true, force: true });
fs.mkdirSync('public');
for (const n of fs.readdirSync('.')) {
  if (DIRS.includes(n) || SUELTOS.includes(n) || path.extname(n) === '.html') fs.cpSync(n, path.join('public', n), { recursive: true });
}
}

// ===================== 3. Tailwind sin CDN =====================
// Cada página trae su propia `tailwind.config`: se compila un CSS por página y se cambia el <script> del CDN por un <link>.
// Si algo falla, esa página se publica como estaba (con el CDN).
async function compilarTailwind() {
  const root = path.join(process.cwd(), 'public');
  let postcss, tailwind;
  try { postcss = require('postcss'); tailwind = require('tailwindcss'); }
  catch (e) { console.warn('tailwind: no instalado, las páginas siguen usando el CDN'); return; }
  const scripts = fs.readdirSync(path.join(root, 'js')).filter((f) => f.endsWith('.js')).map((f) => path.join(root, 'js', f).replace(/\\/g, '/'));
  const CDN = /[ \t]*<script src="https:\/\/cdn\.tailwindcss\.com"><\/script>\r?\n?/;
  const CONFIG = /[ \t]*<script src="(js\/tw-[\w-]+\.js)"><\/script>\r?\n?/;
  for (const nombre of fs.readdirSync(root).filter((f) => f.endsWith('.html'))) {
    const ruta = path.join(root, nombre), html = fs.readFileSync(ruta, 'utf8');
    if (!CDN.test(html)) continue;
    try {
      const bloque = html.match(CONFIG), caja = { tailwind: {} };
      if (bloque) require('vm').runInNewContext(fs.readFileSync(path.join(root, bloque[1]), 'utf8'), caja);
      const config = { ...caja.tailwind.config, content: [ruta.replace(/\\/g, '/'), ...scripts] };
      const { css } = await postcss([tailwind(config)]).process('@tailwind base;\n@tailwind components;\n@tailwind utilities;', { from: undefined });
      const salida = 'css/tw-' + nombre.replace(/\.html$/, '.css');
      fs.writeFileSync(path.join(root, salida), css);
      // Al final de <head>, donde el CDN insertaba sus estilos, para conservar el mismo orden de prioridad.
      fs.writeFileSync(ruta, html.replace(CDN, '').replace(CONFIG, '').replace('</head>', () => `<link rel="stylesheet" href="${salida}">\n</head>`));
      console.log('tailwind:', nombre, '->', salida, css.length);
    } catch (e) { console.warn('tailwind: se conserva el CDN en', nombre, e.message); }
  }
}

// ===================== 4. Minificar public/ =====================
async function minificar() {
// Solo minifica la copia en public/ (la crea publicar()): los originales no se tocan.
const base = process.cwd(), root = path.join(base, 'public');

const defaultTmpTool = path.join(os.tmpdir(), 'urbanbuild-min-tools');
const tool = BUILD_DEPS.every(m => fs.existsSync(path.join(base, 'node_modules', m))) ? base : (process.env.MIN_DIR || defaultTmpTool);
try {
  fs.mkdirSync(tool, { recursive: true });
  if (!BUILD_DEPS.every(m => fs.existsSync(path.join(tool, 'node_modules', m))))
    cp.execSync('npm i --no-audit --no-fund --prefix ' + tool + ' terser@5 clean-css@5 html-minifier-terser@7', { stdio: 'inherit' });
} catch (e) { console.warn('min: sin herramientas, se publica sin minificar', e.message); process.exit(0); }
const req = m => require(path.join(tool, 'node_modules', m));
const { minify } = req('terser'), CleanCSS = req('clean-css'), { minify: minHtml } = req('html-minifier-terser');

const skip = new Set(['pdf', 'img', 'rag', 'vendor']);
function walk(d, out) {
  for (const n of fs.readdirSync(d)) {
    if (skip.has(n)) continue;
    const p = path.join(d, n), s = fs.statSync(p);
    if (s.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

  let ok = 0, bad = 0;
  for (const f of walk(root, [])) {
    const ext = path.extname(f).toLowerCase();
    if (!['.js', '.css', '.html'].includes(ext) || path.basename(f) === 'ub-build.js') continue;
    const src = fs.readFileSync(f, 'utf8');
    try {
      let out;
      if (ext === '.js') {
        const r = await minify(src, { compress: { passes: 2 }, mangle: true, format: { comments: false } });
        out = r.code;
      } else if (ext === '.css') {
        const r = new CleanCSS({ level: 1 }).minify(src);
        if (r.errors.length) throw new Error(r.errors.join(';'));
        out = r.styles;
      } else {
        out = await minHtml(src, {
          collapseWhitespace: true,
          conservativeCollapse: true,
          removeComments: true,
          minifyJS: async (text) => {
            try {
              const res = await minify(text, { mangle: false, compress: { passes: 1 } });
              return res.code || text;
            } catch (_) {
              return text;
            }
          },
          minifyCSS: true,
          ignoreCustomFragments: [/<%[\s\S]*?%>/]
        });
      }
      if (!out || (ext !== '.js' && out.length < src.length * 0.2 && path.basename(f) !== 'index.html')) throw new Error('resultado sospechoso');
      fs.writeFileSync(f, out); ok++;
      console.log('min:', path.relative(root, f), src.length, '->', out.length);
    } catch (e) { bad++; console.warn('min: se conserva', path.relative(root, f), e.message); }
  }
  console.log('min: listo', ok, 'minificados,', bad, 'sin cambios');
}

(async () => {
  try { await construirIndice(); } catch (e) { console.warn('rag-index-omitido', e.message); if (process.argv[2] === 'rag') process.exit(1); }
  if (process.argv[2] === 'rag') return;
  publicar();
  await compilarTailwind();
  await minificar();
})();
