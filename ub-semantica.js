// Búsqueda semántica sin modelo externo: aprende de los propios PDF y planes qué palabras aparecen en contextos
// parecidos (PPMI + SVD truncada) y guarda un vector por palabra en rag/semantica.json.
'use strict';
const fs = require('fs');
const path = require('path');

const DIM = 96, VENTANA = 8;

function azar(semilla) { // generador fijo: la misma entrada da siempre el mismo archivo
  let a = semilla;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296 - 0.5; };
}
function ortonormal(cols) { // Gram-Schmidt modificado
  for (let j = 0; j < cols.length; j++) {
    const v = cols[j];
    for (let i = 0; i < j; i++) { const u = cols[i]; let p = 0; for (let k = 0; k < v.length; k++) p += u[k] * v[k]; for (let k = 0; k < v.length; k++) v[k] -= p * u[k]; }
    let n = 0; for (let k = 0; k < v.length; k++) n += v[k] * v[k];
    n = Math.sqrt(n) || 1; for (let k = 0; k < v.length; k++) v[k] /= n;
  }
  return cols;
}

function construirSemantica(tokens) {
  const dir = path.join(__dirname, 'rag');
  const textos = [];
  for (const f of ['index.json', 'planes.json', 'parciales.json']) {
    for (const c of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).chunks) textos.push(c.t);
  }
  const docs = textos.map((t) => tokens(t).filter((w) => /^[a-zñ]{3,}$/.test(w)));
  const df = new Map();
  for (const d of docs) for (const w of new Set(d)) df.set(w, (df.get(w) || 0) + 1);
  const vocab = [...df].filter(([, n]) => n >= 4 && n < docs.length * 0.25).map(([w]) => w).sort();
  const id = new Map(vocab.map((w, i) => [w, i]));
  const V = vocab.length;

  const filas = Array.from({ length: V }, () => new Map());
  for (const d of docs) {
    const ids = d.map((w) => id.get(w)).filter((i) => i !== undefined);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length && j <= i + VENTANA; j++) {
        const a = ids[i], b = ids[j];
        if (a === b) continue;
        filas[a].set(b, (filas[a].get(b) || 0) + 1); filas[b].set(a, (filas[b].get(a) || 0) + 1);
      }
    }
  }
  const suma = filas.map((f) => { let s = 0; for (const n of f.values()) s += n; return s; });
  const suave = suma.map((s) => s ** 0.75);
  const totalSuave = suave.reduce((a, b) => a + b, 0);
  const M = filas.map((f, a) => {
    const col = [], val = [];
    for (const [b, n] of f) {
      const p = Math.log((n / suma[a]) / (suave[b] / totalSuave));
      if (p > 0) { col.push(b); val.push(p); }
    }
    return [col, val];
  });
  const por = (Q) => Q.map((q) => {
    const r = new Float64Array(V);
    for (let a = 0; a < V; a++) { const [col, val] = M[a]; let s = 0; for (let k = 0; k < col.length; k++) s += val[k] * q[col[k]]; r[a] = s; }
    return r;
  });

  const rnd = azar(7);
  let Q = ortonormal(Array.from({ length: DIM + 8 }, () => Float64Array.from({ length: V }, rnd)));
  for (let it = 0; it < 6; it++) Q = ortonormal(por(Q));
  const Z = por(Q); // M ≈ simétrica: la norma de cada columna aproxima su valor singular
  const orden = Z.map((z, j) => [Math.sqrt(z.reduce((a, x) => a + x * x, 0)), j]).sort((a, b) => b[0] - a[0]).slice(0, DIM);

  const bytes = Buffer.alloc(V * DIM);
  for (let a = 0; a < V; a++) {
    const v = orden.map(([s, j]) => Q[j][a] * Math.sqrt(s));
    const n = Math.hypot(...v) || 1;
    v.forEach((x, k) => bytes.writeInt8(Math.round((x / n) * 127), a * DIM + k));
  }
  fs.writeFileSync(path.join(dir, 'semantica.json'), JSON.stringify({ v: 1, dim: DIM, palabras: vocab, vectores: bytes.toString('base64') }));
  console.log('rag/semantica.json listo:', V, 'palabras');
}

module.exports = { construirSemantica };
