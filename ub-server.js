const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
// Vista local: usa las mismas funciones de api/ que Vercel (sin motor externo ni 127.0.0.1:8000).
const api = require('./api/[ruta]');

const root = __dirname;
const port = Number(process.env.PORT || 3000);
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.mjs': 'text/javascript; charset=utf-8', '.onnx': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf',
};
const blocked = new Set([
  '/ub-server.js', '/package.json', '/package-lock.json', '/vercel.json', '/ub-build.js',
  '/README.md', '/.vercelignore',
]);

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  let pathname = new URL(req.url, 'http://localhost').pathname;
  if (pathname.length > 1 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }
  const handler = pathname.startsWith('/api/') ? api : null;
  if (handler) {
    try {
      await handler(req, res);
    } catch (error) {
      if (!res.headersSent) sendJson(res, 500, { detail: 'Error interno del servidor local.' });
      else res.end();
    }
    return;
  }
  if (pathname.startsWith('/.') || pathname.startsWith('/lib/') || pathname.startsWith('/node_modules/') || blocked.has(pathname)) {
    res.writeHead(404); res.end('Not found'); return;
  }

  let relativePath;
  try { relativePath = decodeURIComponent(pathname === '/' ? '/index.html' : pathname); }
  catch { relativePath = ''; }
  let target = path.resolve(root, `.${relativePath}`);
  if (!target.startsWith(`${root}${path.sep}`)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }

  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    if (!path.extname(target) && fs.existsSync(`${target}.html`)) {
      target = `${target}.html`;
    }
  }

  fs.stat(target, (error, stat) => {
    if (error || !stat.isFile()) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(target).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
    });
    const stream = fs.createReadStream(target);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  });
});

// Solo este equipo, igual que el motor. URBIN_HOST=0.0.0.0 lo abre a la red local.
server.listen(port, process.env.URBIN_HOST || '127.0.0.1', () => {
  console.log(`UrbanBuild frontend disponible en http://localhost:${port}`);
  console.log('Chat, análisis y Excel se resuelven en api/ (igual que en Vercel); la detección corre en el navegador.');
});
