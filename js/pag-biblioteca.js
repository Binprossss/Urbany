(function () {
  'use strict';

  var DOCS = [
    { id: 'codigo-urbano', title: 'Código Urbano para el Estado de Jalisco', path: 'pdf/Codigo-Urbano.pdf' },
    { id: 'reglamento-zonificacion', title: 'Reglamento de Zonificación', path: 'pdf/Reglamento-Zonificacion.pdf' },
    { id: 'ley-movilidad', title: 'Ley de Movilidad', path: 'pdf/Ley-Movilidad.pdf' },
    { id: 'ley-inclusion', title: 'Ley de Inclusión', path: 'pdf/Ley-Inclusion.pdf' },
    { id: 'discapacitados', title: 'Accesibilidad para personas con discapacidad', path: 'pdf/Discapacitados.pdf' },
  ];
  var CACHE_VERSION = 1;
  var MAX_RESULTS = 60;

  var state = {}; 
  DOCS.forEach(function (d) { state[d.id] = { estado: 'pend', pages: [], fold: [], enabled: true, nPages: 0 }; });

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }


  function fold(s) {
    return s.replace(/[\s\S]/g, function (c) {
      var f = c.normalize('NFD').charAt(0).toLowerCase();
      return f || c;
    });
  }
  function foldQuery(s) { return fold(s).replace(/\s+/g, ' ').trim(); }


  function openDb() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open('urbanbuild-biblioteca', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('idx'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
  }
  function dbGet(db, key) {
    return new Promise(function (res) {
      if (!db) return res(null);
      try { var q = db.transaction('idx').objectStore('idx').get(key); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; }
      catch (e) { res(null); }
    });
  }
  function dbPut(db, key, val) {
    return new Promise(function (res) {
      if (!db) return res();
      try { var t = db.transaction('idx', 'readwrite'); t.objectStore('idx').put(val, key); t.oncomplete = function () { res(); }; t.onerror = function () { res(); }; }
      catch (e) { res(); }
    });
  }

  function firma(path) {
    return fetch(path, { method: 'HEAD', cache: 'no-cache' }).then(function (r) {
      if (!r.ok) return '';
      return [r.headers.get('etag') || '', r.headers.get('content-length') || '', r.headers.get('last-modified') || ''].join('|');
    }).catch(function () { return ''; });
  }

  function lineaSkel(ancho) { var l = el('span', 'ub-skel'); l.style.width = ancho; l.setAttribute('aria-hidden', 'true'); return l; }

  function renderDocs() {
    var ul = $('docs');
    ul.replaceChildren();
    $('n-docs').textContent = String(DOCS.length);
    DOCS.forEach(function (d) {
      var st = state[d.id];
      var li = el('li', 'bg-white border border-gray-200 rounded-lg p-3 flex items-start gap-3' + (st.enabled ? '' : ' doc-off'));
      var cb = document.createElement('input');
      cb.type = 'checkbox'; cb.checked = st.enabled; cb.className = 'mt-1 accent-[#D7150E]';
      cb.setAttribute('aria-label', 'Incluir ' + d.title + ' en la búsqueda');
      cb.addEventListener('change', function () { st.enabled = cb.checked; renderDocs(); buscar(); });
      var body = el('div', 'min-w-0 flex-1');
      var a = el('a', 'text-sm font-semibold text-gray-900 hover:text-hikred block truncate', d.title);
      a.href = d.path; a.target = '_blank'; a.rel = 'noopener noreferrer';
      var meta = el('p', 'text-[11px] text-gray-600 mt-0.5');
      var txt = {
        pend: 'En espera…', indexando: 'Indexando…', listo: st.nPages + ' páginas · listo',
        error: 'No se pudo leer el archivo', vacio: 'Sin texto seleccionable (posible escaneo)'
      }[st.estado];
      meta.textContent = txt;
      if (st.estado === 'pend' || st.estado === 'indexando') meta.replaceChildren(el('span', 'ub-skel-oculto', txt), lineaSkel('60%'));
      if (st.estado === 'error' || st.estado === 'vacio') meta.className += ' text-amber-600';
      body.append(a, meta);
      li.append(cb, body);
      ul.appendChild(li);
    });
  }

  function actualizarProgreso(hechos, total, extra) {
    var wrap = $('barra-wrap');
    if (hechos >= total) { wrap.classList.add('hidden'); $('estado').textContent = ''; return; }
    wrap.classList.remove('hidden');
    $('barra').style.width = Math.round(hechos / total * 100) + '%';
    $('estado').textContent = 'Preparando documentos (' + hechos + '/' + total + ')' + (extra ? ' · ' + extra : '');
  }

  function indexarDoc(db, d, hechos, total) {
    var st = state[d.id];
    st.estado = 'indexando'; renderDocs();
    return firma(d.path).then(function (sig) {
      var key = d.path;
      return dbGet(db, key).then(function (c) {
        if (c && c.v === CACHE_VERSION && sig && c.sig === sig && c.pages && c.pages.length) return c.pages;
        return fetch(d.path).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.arrayBuffer();
        }).then(function (buf) {
          return pdfjsLib.getDocument({ data: buf, isEvalSupported: false }).promise;
        }).then(function (pdf) {
          var pages = new Array(pdf.numPages);
          var p = Promise.resolve();
          for (var i = 1; i <= pdf.numPages; i++) {
            (function (n) {
              p = p.then(function () {
                return pdf.getPage(n).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
                  pages[n - 1] = tc.items.map(function (it) { return it.str + (it.hasEOL ? '\n' : ' '); }).join('').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
                  if (n % 10 === 0) actualizarProgreso(hechos, total, d.title + ' · pág. ' + n + '/' + pdf.numPages);
                });
              });
            })(i);
          }
          return p.then(function () {
            return dbPut(db, key, { v: CACHE_VERSION, sig: sig, pages: pages }).then(function () { return pages; });
          });
        });
      });
    }).then(function (pages) {
      st.pages = pages;
      st.fold = pages.map(fold);
      st.nPages = pages.length;
      var chars = pages.reduce(function (a, s) { return a + s.length; }, 0);
      st.estado = chars < 200 ? 'vacio' : 'listo';
    }).catch(function () {
      st.estado = 'error';
    });
  }

  function indexarTodo() {
    if (typeof pdfjsLib === 'undefined') {
      $('estado').textContent = 'No se pudo cargar el lector de PDF. Revisa tu conexión.';
      DOCS.forEach(function (d) { state[d.id].estado = 'error'; });
      renderDocs();
      return Promise.resolve();
    }
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    var total = DOCS.length, hechos = 0;
    actualizarProgreso(0, total);
    return openDb().then(function (db) {
      var p = Promise.resolve();
      DOCS.forEach(function (d) {
        p = p.then(function () {
          return indexarDoc(db, d, hechos, total).then(function () {
            hechos++; renderDocs(); actualizarProgreso(hechos, total);
            if ($('q').value.trim()) buscar();
          });
        });
      });
      return p;
    });
  }

  function parseQuery(raw) {
    var frases = [], q = raw;
    q = q.replace(/"([^"]+)"/g, function (_, f) { var t = foldQuery(f); if (t) frases.push(t); return ' '; });
    var STOP = ['de', 'la', 'el', 'en', 'los', 'las', 'del', 'y', 'o', 'a', 'un', 'una', 'al', 'se', 'que', 'por', 'con', 'para'];
    var todas = foldQuery(q).split(' ').filter(function (w) { return w.length > 1; });
    var utiles = todas.filter(function (w) { return STOP.indexOf(w) === -1; });
    return frases.concat(utiles.length || frases.length ? utiles : todas);
  }
  function contar(texto, term) {
    var n = 0, i = texto.indexOf(term);
    while (i !== -1) { n++; i = texto.indexOf(term, i + term.length); }
    return n;
  }

  function snippet(orig, fold_, terms) {
    var pos = -1;
    terms.forEach(function (t) { var i = fold_.indexOf(t); if (i !== -1 && (pos === -1 || i < pos)) pos = i; });
    if (pos < 0) pos = 0;
    var ini = Math.max(0, pos - 110), fin = Math.min(orig.length, pos + 230);
    var frag = orig.slice(ini, fin).replace(/\s+/g, ' ');
    var ff = fold_.slice(ini, fin).replace(/\s+/g, ' ');
    var marcas = [];
    terms.forEach(function (t) {
      var i = ff.indexOf(t);
      while (i !== -1) { marcas.push([i, i + t.length]); i = ff.indexOf(t, i + t.length); }
    });
    marcas.sort(function (a, b) { return a[0] - b[0]; });
    var p = el('p', 'text-xs text-gray-700 mt-1 leading-relaxed');
    var cur = 0;
    if (ini > 0) p.appendChild(document.createTextNode('… '));
    marcas.forEach(function (m) {
      if (m[0] < cur) return;
      p.appendChild(document.createTextNode(frag.slice(cur, m[0])));
      p.appendChild(el('mark', null, frag.slice(m[0], m[1])));
      cur = m[1];
    });
    p.appendChild(document.createTextNode(frag.slice(cur)));
    if (fin < orig.length) p.appendChild(document.createTextNode(' …'));
    return p;
  }

  function buscar() {
    var raw = $('q').value.trim();
    var wrap = $('resultados-wrap'), ul = $('resultados');
    ul.replaceChildren();
    try { var u = new URL(location.href); if (raw) u.searchParams.set('q', raw); else u.searchParams.delete('q'); history.replaceState(null, '', u); } catch (e) {}
    if (raw.length < 2) { wrap.classList.add('hidden'); return; }
    var terms = parseQuery(raw);
    if (!terms.length) { wrap.classList.add('hidden'); return; }
    wrap.classList.remove('hidden');

    var hits = [];
    DOCS.forEach(function (d) {
      var st = state[d.id];
      if (!st.enabled || st.estado !== 'listo') return;
      for (var i = 0; i < st.fold.length; i++) {
        var f = st.fold[i], score = 0, ok = true;
        for (var t = 0; t < terms.length; t++) {
          var c = contar(f, terms[t]);
          if (!c) { ok = false; break; }
          score += c;
        }
        if (ok) hits.push({ d: d, page: i + 1, score: score, orig: st.pages[i], f: f });
      }
    });
    hits.sort(function (a, b) { return b.score - a.score || a.page - b.page; });
    var total = hits.length;
    hits = hits.slice(0, MAX_RESULTS);

    var pendientes = DOCS.some(function (d) { return state[d.id].enabled && (state[d.id].estado === 'pend' || state[d.id].estado === 'indexando'); });
    $('resumen').textContent = total + (total === 1 ? ' página' : ' páginas') + (total > MAX_RESULTS ? ' (se muestran ' + MAX_RESULTS + ')' : '') + (pendientes ? ' · aún indexando' : '');

    if (!hits.length && pendientes) {
      $('resumen').textContent = 'Preparando documentos…';
      for (var k = 0; k < 3; k++) {
        var s = el('li', 'ub-skel-card'); s.setAttribute('aria-hidden', 'true');
        s.append(lineaSkel('45%'), lineaSkel('100%'), lineaSkel('75%'));
        ul.appendChild(s);
      }
      return;
    }
    if (!hits.length) {
      var li = el('li', 'p-4 bg-white border border-gray-200 rounded-lg text-center');
      li.appendChild(el('p', 'text-sm font-semibold text-gray-600', 'No se encontraron páginas con "' + raw + '".'));
      li.appendChild(el('p', 'text-[11px] text-gray-400 mt-1', pendientes ? 'Espera a que termine la preparación de documentos.' : 'Prueba con menos palabras o con sinónimos.'));
      ul.appendChild(li);
      return;
    }
    hits.forEach(function (h) {
      var li = el('li', 'bg-white border border-gray-200 hover:border-hikred rounded-lg p-3 transition');
      var a = document.createElement('a');
      a.href = h.d.path + '#page=' + h.page + '&search=' + encodeURIComponent(raw.replace(/"/g, ''));
      a.target = '_blank'; a.rel = 'noopener noreferrer'; a.className = 'block';
      var top = el('div', 'flex items-center justify-between gap-2');
      top.appendChild(el('strong', 'text-sm text-gray-900', h.d.title));
      top.appendChild(el('span', 'text-[10px] font-bold text-hikred bg-hikred-light rounded px-2 py-0.5 whitespace-nowrap', 'Pág. ' + h.page));
      a.append(top, snippet(h.orig, h.f, terms));
      li.appendChild(a);
      ul.appendChild(li);
    });
  }

  $('form').addEventListener('submit', function (e) { e.preventDefault(); buscar(); });
  var t = null;
  $('q').addEventListener('input', function () { clearTimeout(t); t = setTimeout(buscar, 250); });
  renderDocs();
  try { var q0 = new URL(location.href).searchParams.get('q'); if (q0) $('q').value = q0.slice(0, 200); } catch (e) {}
  indexarTodo().then(function () { renderDocs(); buscar(); });
  if ($('q').value.trim()) buscar();
})();
