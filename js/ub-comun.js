/* ===== fx.js (de ub-fx.js) ===== */
(function (root) {
  'use strict';

  var EMOJI = /[ \t]*(?:(?![©®™])[\p{Extended_Pictographic}\p{Emoji_Presentation}\u{1F1E6}-\u{1F1FF}\u{E0020}-\u{E007F}︎️‍⃣])+/gu;

  // Texto de IA sin asteriscos ni emojis. Las viñetas "* item" pasan a "- item".
  // Solo se permiten letras, numeros, espacios, puntuacion basica de la frase, guion y guion bajo.
  function plain(text) {
    var t = String(text == null ? '' : text)
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      .replace(/[ \t]*[\u2192\u21D2\u27A1][ \t]*/g, ' - ')
      .replace(/[ \t]*=[ \t]*/g, ': ')
      .replace(/[\u2018\u2019\u201A]/g, "'")
      .replace(/[\u201C\u201D\u201E]/g, '"');
    try { t = t.replace(/[^\p{L}\p{M}\p{N}\s.,;:\u00BF?\u00A1!()\/%$&"'_\-]/gu, ''); }
    catch (_) { t = t.replace(/[*#>|`~^\\{}\[\]<>=+@\u2022\u00B7\u25CF\u2192\u2190\u2713\u2714]/g, ''); }
    return t.replace(/[ \t]{2,}/g, ' ');
  }
  // Aplica plain() a los textos de un nodo ya renderizado (no toca atributos como href).
  function plainDom(node) {
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (x) { x.nodeValue = plain(x.nodeValue); });
    return node;
  }

  // Con keepMd=true se conservan las **negritas** (para respuestas que se muestran como Markdown).
  function clean(text, keepMd) {
    var t = String(text == null ? '' : text);
    try { t = t.replace(EMOJI, ''); } catch (_) { t = t.replace(/[☀-➿️‍]|[\uD83C-\uD83E][\uDC00-\uDFFF]/g, ''); }
    t = t.replace(/^([ \t]*)\*[ \t]+/gm, '$1- ');
    t = keepMd ? t.replace(/(^|[^*])\*(?!\*)/g, '$1').replace(/\*{3,}/g, '**') : t.replace(/\*+/g, '');
    if (!keepMd) t = plain(t);
    return t.replace(/[ \t]+$/gm, '').replace(/(\S) {2,}/g, '$1 ');
  }

  var reduced = false;
  try { reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (_) {}

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt != null) n.textContent = txt;
    return n;
  }

  // Indicador "pensando": un horizonte urbano que se construye y se derrumba en bucle.
  function thinkingNode(label) {
    var box = el('div', 'ub-think');
    box.setAttribute('role', 'status');
    var sky = el('span', 'ub-sky');
    sky.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < 5; i++) sky.appendChild(document.createElement('i'));
    box.appendChild(sky);
    box.appendChild(el('span', 'ub-think-txt', label || 'Consultando'));
    return box;
  }

  function think(target, label) {
    target.textContent = '';
    target.appendChild(thinkingNode(label));
  }

  function wrapWords(rootNode) {
    var walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) { if (n.nodeValue && /\S/.test(n.nodeValue)) nodes.push(n); }
    var words = [];
    nodes.forEach(function (node) {
      var parts = node.nodeValue.split(/(\s+)/), frag = document.createDocumentFragment();
      parts.forEach(function (p) {
        if (!p) return;
        if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); return; }
        var s = el('span', 'ub-w', p);
        words.push(s);
        frag.appendChild(s);
      });
      node.parentNode.replaceChild(frag, node);
    });
    return words;
  }

  // Revela el contenido ya renderizado palabra por palabra con un cursor luminoso.
  function reveal(rootNode, opts) {
    opts = opts || {};
    var done = function () { if (opts.onDone) opts.onDone(); };
    if (reduced || !rootNode) { done(); return; }
    var words = wrapWords(rootNode);
    if (!words.length) { done(); return; }
    var total = Math.min(4200, Math.max(700, words.length * 26));
    var per = total / words.length, shown = 0, t0 = null;
    var caret = el('span', 'ub-caret');
    caret.setAttribute('aria-hidden', 'true');
    function step(now) {
      if (t0 === null) t0 = now;
      var target = Math.min(words.length, Math.floor((now - t0) / per) + 1);
      while (shown < target) { words[shown].classList.add('on'); shown++; }
      words[shown - 1].after(caret);
      if (opts.onTick) opts.onTick();
      if (opts.detenido && opts.detenido()) {
        words.slice(shown).forEach(function (w) { w.remove(); });
        if (caret.parentNode) caret.parentNode.removeChild(caret);
        if (opts.onDone) opts.onDone(true);
        return;
      }
      if (shown < words.length) { root.requestAnimationFrame(step); return; }
      caret.classList.add('end');
      setTimeout(function () { if (caret.parentNode) caret.parentNode.removeChild(caret); }, 600);
      done();
    }
    root.requestAnimationFrame(step);
  }

  // Muestra una respuesta de IA como texto plano limpio con animacion.
  function say(target, text, opts) {
    target.textContent = clean(text);
    reveal(target, opts);
  }

  root.UrbinFX = { clean: clean, plain: plain, plainDom: plainDom, think: think, thinkingNode: thinkingNode, reveal: reveal, say: say };
})(window);


/* ===== memoria.js (de ub-memoria.js) ===== */
(function (root) {
  'use strict';
  /* Memoria de la conversación con URBIN.
     El servidor no guarda nada: cada respuesta devuelve una "memoria" (tipo de proyecto, municipio, temas ya vistos)
     y el navegador la reenvía en la siguiente pregunta. Vive en la pestaña (sessionStorage) y se borra al cerrar
     la sesión, al eliminar el chat o cuando la persona escribe "olvida todo".

     Cada modo (simple / técnico) tiene su propia memoria y su propio historial de conversación, guardados
     en este navegador (localStorage, clave 'urbin_modos'). Al cambiar de modo el chat se limpia y se muestra
     solo lo guardado de ese modo; lo del otro modo queda intacto hasta que se elimine la sesión. */
  var KEY = 'urbin_memoria';
  var mem = null;

  function get() {
    if (mem) return mem;
    try { var s = root.sessionStorage.getItem(KEY); if (s) mem = JSON.parse(s); } catch (_) { mem = null; }
    return mem;
  }
  function set(m) {
    mem = (m && typeof m === 'object') ? m : null;
    try {
      if (mem) root.sessionStorage.setItem(KEY, JSON.stringify(mem));
      else root.sessionStorage.removeItem(KEY);
    } catch (_) {}
    var n = nivelElegido();
    if (mem && n) { var a = almacen(); (a[n] = a[n] || { mem: null, msgs: [] }).mem = mem; guardarAlmacen(a); programarSubida(n); }
  }
  function reset() {
    set(null);
    try { root.sessionStorage.removeItem(KEY_NIVEL); } catch (_) {}
    try { root.localStorage.removeItem(KEY_MODOS); } catch (_) {}
    borrarNube();
  }
  /* Inicia una conversación limpia al recargar la página, conservando el modo elegido. */
  function nuevaSesion() {
    var n = nivelElegido();
    borrarNube();
    try { root.localStorage.removeItem(KEY_MODOS); } catch (_) {}
    try { root.sessionStorage.removeItem(KEY); } catch (_) {}
    mem = n ? memVacia(n) : null;
    if (n) {
      var a = {}; a[n] = { mem: mem, msgs: [] };
      guardarAlmacen(a);
      try { root.sessionStorage.setItem(KEY, JSON.stringify(mem)); } catch (_) {}
      programarSubida(n);
    }
    return n;
  }

  /* Almacén por modo: { casual: { mem, msgs: [{r:'user'|'assistant', t:'texto'}] }, tecnico: {...} } */
  var KEY_MODOS = 'urbin_modos', MAX_MSGS = 40, MAX_TXT = 6000;
  function almacen() {
    try {
      var a = JSON.parse(root.localStorage.getItem(KEY_MODOS) || '{}');
      return (a && typeof a === 'object') ? a : {};
    } catch (_) { return {}; }
  }
  function guardarAlmacen(a) { try { root.localStorage.setItem(KEY_MODOS, JSON.stringify(a)); } catch (_) {} }
  function memVacia(n) { return { v: 1, turnos: 0, temas: [], glos: [], aviso: false, nivel: n }; }
  /** Guarda un mensaje de texto en el historial del modo actual. */
  function registrar(rol, texto, modo) {
    var n = modo || nivelElegido(); texto = String(texto == null ? '' : texto).trim();
    if (!n || !texto) return;
    var a = almacen(), s = a[n] = a[n] || { mem: null, msgs: [] };
    s.msgs.push({ r: rol === 'user' ? 'user' : 'assistant', t: texto.slice(0, MAX_TXT), h: Date.now() });
    if (s.msgs.length > MAX_MSGS) s.msgs = s.msgs.slice(-MAX_MSGS);
    guardarAlmacen(a);
  }
  /** Borra del historial un mensaje de la persona y todo lo posterior (para corregirlo). `saltar`: repetidos más nuevos. */
  function recortar(texto, saltar) {
    var n = nivelElegido(); if (!n) return;
    var a = almacen(), s = a[n]; if (!s || !s.msgs) return;
    var t = String(texto).trim().slice(0, MAX_TXT), k = saltar || 0;
    for (var i = s.msgs.length - 1; i >= 0; i--) {
      if (s.msgs[i].r !== 'user' || s.msgs[i].t !== t) continue;
      if (k-- > 0) continue;
      s.msgs = s.msgs.slice(0, i); guardarAlmacen(a); programarSubida(n); return;
    }
  }
  /** Sustituye la última respuesta guardada por lo que alcanzó a verse antes de detenerla. */
  function reemplazarUltima(texto) {
    var n = nivelElegido(); if (!n) return;
    var a = almacen(), s = a[n], u = s && s.msgs && s.msgs[s.msgs.length - 1];
    if (!u || u.r !== 'assistant') return;
    u.t = String(texto).trim().slice(0, MAX_TXT) || 'Respuesta detenida.'; guardarAlmacen(a); programarSubida(n);
  }
  /* ---- Respaldo en la nube (MongoDB Atlas) ----
     Opcional: si /api/ub-memoria dice que no está configurada, todo sigue solo en este navegador.
     El visitante se identifica con un id aleatorio guardado aquí; no hay cuentas ni datos personales. */
  var KEY_UID = 'urbin_uid', nubeOk = null, pend = {}, timer = null;
  function uid() {
    try {
      var u = root.localStorage.getItem(KEY_UID);
      if (!u || !/^[A-Za-z0-9_-]{16,64}$/.test(u)) {
        var a = new Uint8Array(18); root.crypto.getRandomValues(a);
        u = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        root.localStorage.setItem(KEY_UID, u);
      }
      return u;
    } catch (_) { return ''; }
  }
  function nubeDisponible() {
    if (nubeOk !== null) return Promise.resolve(nubeOk);
    return root.fetch('api/ub-memoria', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (j) { nubeOk = !!(j && j.disponible); return nubeOk; })
      .catch(function () { nubeOk = false; return false; });
  }
  function subir(n) {
    var s = almacen()[n]; if (!s) return;
    nubeDisponible().then(function (ok) {
      if (!ok || !uid()) return;
      root.fetch('api/ub-memoria', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ uid: uid(), modo: n, mem: s.mem || null, msgs: s.msgs || [] }) }).catch(function () {});
    });
  }
  function programarSubida(n) {
    if (!n) return; pend[n] = true;
    clearTimeout(timer);
    timer = setTimeout(function () { Object.keys(pend).forEach(subir); pend = {}; }, 800);
  }
  /** Trae de la nube el historial del modo si allí hay más que en este navegador. Devuelve una promesa con true si cambió. */
  function traer(n) {
    n = n || nivelElegido();
    return nubeDisponible().then(function (ok) {
      if (!ok || !n || !uid()) return false;
      return root.fetch('api/ub-memoria?uid=' + uid() + '&modo=' + n, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        if (!j || !Array.isArray(j.msgs)) return false;
        var a = almacen(), s = a[n] = a[n] || { mem: null, msgs: [] };
        if (j.msgs.length <= (s.msgs || []).length) return false;
        s.msgs = j.msgs.slice(-MAX_MSGS); if (j.mem) { s.mem = j.mem; if (nivelElegido() === n) { mem = j.mem; try { root.sessionStorage.setItem(KEY, JSON.stringify(j.mem)); } catch (_) {} } }
        guardarAlmacen(a); return true;
      });
    }).catch(function () { return false; });
  }
  function borrarNube() {
    nubeDisponible().then(function (ok) {
      if (!ok || !uid()) return;
      root.fetch('api/ub-memoria', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ uid: uid(), borrar: true }) }).catch(function () {});
    });
  }

  /** Mensajes guardados del modo actual (o del indicado). */
  function mensajes(n) {
    n = n || nivelElegido();
    var s = n && almacen()[n];
    return (s && Array.isArray(s.msgs)) ? s.msgs.slice() : [];
  }

  /* Modo de respuesta elegido al empezar: 'casual' (simple) o 'tecnico'. Sin elegirlo no se abre el chat. */
  var KEY_NIVEL = 'urbin_nivel_elegido';
  function nivelElegido() { try { return root.sessionStorage.getItem(KEY_NIVEL) || ''; } catch (_) { return ''; } }
  function elegirNivel(n) {
    n = n === 'tecnico' ? 'tecnico' : 'casual';
    var a = almacen(), previo = nivelElegido();
    // Guarda la memoria del modo que se deja y carga la del modo nuevo (o una limpia).
    if (previo && previo !== n && mem) { (a[previo] = a[previo] || { mem: null, msgs: [] }).mem = mem; }
    var destino = a[n] = a[n] || { mem: null, msgs: [] };
    var m = (destino.mem && typeof destino.mem === 'object') ? destino.mem : memVacia(n);
    m.nivel = n; destino.mem = m;
    guardarAlmacen(a);
    try { root.sessionStorage.setItem(KEY_NIVEL, n); } catch (_) {}
    mem = m;
    try { root.sessionStorage.setItem(KEY, JSON.stringify(m)); } catch (_) {}
    return n;
  }

  /** Fila de botones de respuesta rápida. onPick(texto) puede devolver false si no puede enviar ahora. */
  function chips(lista, onPick) {
    var fila = document.createElement('div');
    fila.className = 'ub-sugs';
    fila.setAttribute('role', 'group');
    fila.setAttribute('aria-label', 'Preguntas sugeridas');
    (lista || []).slice(0, 4).forEach(function (texto) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ub-sug';
      b.textContent = String(texto);
      b.addEventListener('click', function () {
        if (onPick(String(texto)) === false) return;
        Array.prototype.forEach.call(fila.querySelectorAll('button'), function (x) { x.disabled = true; });
      });
      fila.appendChild(b);
    });
    return fila;
  }

  /** Muestra los botones justo después de un elemento (páginas de consulta), sustituyendo los anteriores. */
  function mostrarChips(despuesDe, lista, onPick) {
    var viejo = despuesDe.nextElementSibling;
    if (viejo && viejo.classList.contains('ub-sugs')) viejo.remove();
    if (!lista || !lista.length) return null;
    var fila = chips(lista, onPick);
    despuesDe.insertAdjacentElement('afterend', fila);
    return fila;
  }

  /** Línea de fuentes en lenguaje llano (en vez de contadores técnicos del API). */
  function fuentes(data) {
    var n = (data && data.datos_normativos) || {}; var docs = [];
    (n.referencias || []).forEach(function (r) { if (r && r.documento && docs.indexOf(r.documento) < 0) docs.push(r.documento); });
    var src = (data && data.contexto_gis && data.contexto_gis.sources) || {};
    var mapas = Object.keys(src).filter(function (k) { return src[k] && src[k].features && src[k].features.length; });
    var p = [];
    if (docs.length) p.push('Documentos consultados: ' + docs.join(', ') + '.');
    if (mapas.length) p.push('Mapas consultados: ' + mapas.join(', ') + '.');
    return p.join('\n');
  }

  /** Cada pregunta hecha a URBIN (en cualquier modo) junto con su respuesta, de la más reciente a la más antigua. */
  function recomendaciones() {
    var a = almacen(), lista = [];
    ['casual', 'tecnico'].forEach(function (n) {
      var m = (a[n] && a[n].msgs) || [];
      for (var i = 1; i < m.length; i++) {
        if (m[i].r === 'assistant' && m[i - 1].r === 'user') lista.push({ pregunta: m[i - 1].t, respuesta: m[i].t, hora: m[i].h || 0 });
      }
    });
    return lista.sort(function (x, y) { return y.hora - x.hora; });
  }

  root.UrbinMem = { nuevaSesion: nuevaSesion, recomendaciones: recomendaciones, recortar: recortar, reemplazarUltima: reemplazarUltima, get: get, set: set, reset: reset, registrar: registrar, mensajes: mensajes, traer: traer, nivelElegido: nivelElegido, elegirNivel: elegirNivel, chips: chips, mostrarChips: mostrarChips, fuentes: fuentes };
})(window);


/* ===== evidencia.js (de ub-evidencia.js) ===== */
/* ===== site.js (de ub-site.js) ===== */
/* ===== a11y-fixes.js ===== */
(function () {
  'use strict';
  function tieneEtiqueta(el) {
    if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return true;
    if (el.closest('label')) return true;
    if (el.id) {
      try { if (document.querySelector('label[for="' + CSS.escape(el.id) + '"]')) return true; } catch (e) {}
    }
    return false;
  }
  function etiquetarCampos() {
    var campos = document.querySelectorAll('input, textarea, select');
    for (var i = 0; i < campos.length; i++) {
      var el = campos[i];
      var tipo = (el.getAttribute('type') || '').toLowerCase();
      if (tipo === 'hidden' || tipo === 'submit' || tipo === 'button' || tipo === 'reset') continue;
      if (tieneEtiqueta(el)) continue;
      var nombre = el.getAttribute('placeholder') || el.getAttribute('title') || el.getAttribute('name') || el.id;
      if (nombre) el.setAttribute('aria-label', nombre);
    }
    var botones = document.querySelectorAll('button:not([aria-label])');
    for (var j = 0; j < botones.length; j++) {
      var b = botones[j];
      if ((b.textContent || '').trim()) continue;
      var t = b.getAttribute('title');
      if (t) b.setAttribute('aria-label', t);
    }
  }
  function tituloCercano(svg) {
    var n = svg.parentElement;
    while (n && n !== document.body) {
      var h = n.querySelector('h1,h2,h3,h4,h5,h6');
      if (h && h.textContent.trim()) return h.textContent.trim();
      n = n.parentElement;
    }
    return 'Gráfica';
  }
  function marcarSvg() {
    var svgs = document.querySelectorAll('svg');
    for (var i = 0; i < svgs.length; i++) {
      var s = svgs[i];
      if (s.getAttribute('role') || s.getAttribute('aria-label') || s.getAttribute('aria-labelledby') || s.getAttribute('aria-hidden')) continue;
      if (s.querySelector('title')) continue;
      var r = s.getBoundingClientRect();
      if (r.width >= 120 && r.height >= 80) {
        s.setAttribute('role', 'img');
        s.setAttribute('aria-label', 'Gráfica: ' + tituloCercano(s));
      } else {
        s.setAttribute('aria-hidden', 'true');
      }
    }
  }
  function saltarAlContenido() {
    if (document.querySelector('.skip-link')) return;
    var main = document.querySelector('main') || document.querySelector('[role="main"]');
    if (!main) return;
    if (!main.id) main.id = 'main-content';
    var a = document.createElement('a');
    a.href = '#' + main.id;
    a.className = 'skip-link';
    a.textContent = 'Saltar al contenido';
    a.classList.add('ub-saltar');
    document.body.insertBefore(a, document.body.firstChild);
  }
  var pendiente = false;
  function aplicar() {
    pendiente = false;
    try { etiquetarCampos(); marcarSvg(); } catch (e) {}
  }
  function programar() {
    if (pendiente) return;
    pendiente = true;
    (window.requestAnimationFrame || setTimeout)(aplicar);
  }
  function iniciar() {
    saltarAlContenido();
    aplicar();
    if (window.MutationObserver) {
      new MutationObserver(programar).observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();

/* ===== hik-extras.js ===== */
/* UrbanBuild · extras estilo Hikvision: barra superior, mega-menú, secciones con imágenes y pie ampliado. */
(function () {
  'use strict';
  var U = 'https://images.unsplash.com/';
  var Q = '?q=80&w=900&auto=format&fit=crop';
  var MODS = [
    { t: 'Estadísticas', d: 'Aforo vehicular y peatonal por hora y zona, con mapas de calor.', href: 'estadisticas.html', img: U + 'photo-1644354821516-fea26e2bda92' + Q },
    { t: 'Normativa', d: 'Código Urbano y reglamentos de la ZMG con búsqueda documental (RAG).', href: 'normatividad.html', img: U + 'photo-1499669404910-ba8b35824a3c' + Q },
    { t: 'Recomendaciones', d: 'Guía de intervención visual y estructural con fundamento normativo.', href: 'recomendaciones.html', img: U + 'photo-1765273558882-2f281ab58454' + Q },
    { t: 'Toma de decisiones', d: 'Panel ejecutivo para comparar proyectos y ver cuál va primero.', href: 'toma-de-decisiones.html', img: U + 'photo-1529792083865-d23889753466' + Q }
  ];
  var RES = [
    ['Biblioteca PDF', 'biblioteca.html'],
    ['Competencias académicas', 'competencias.html']
  ];
  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in (attrs || {})) e.setAttribute(k, attrs[k]); if (html) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* 1. Barra superior */
  function topbar(nav) {
    if (document.getElementById('hik-topbar')) return;
    var links = RES.map(function (r) { return '<a href="' + r[1] + '">' + esc(r[0]) + '</a>'; }).join('');
    var bar = el('div', { id: 'hik-topbar', role: 'navigation', 'aria-label': 'Accesos rápidos' },
      '<div class="hik-wrap"><span class="hik-top-tag"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> Movilidad urbana · Zona Metropolitana de Guadalajara</span><div class="hik-top-links">' + links + '</div></div>');
    nav.parentNode.insertBefore(bar, nav);
  }

  /* 2. Mega-menú bajo el nav */
  function megamenu(nav) {
    if (document.getElementById('hik-mega')) return;
    var desktop = nav.querySelector('.md\\:flex, .menu-escritorio');
    if (!desktop) return;
    nav.classList.add('hik-nav');
    var cards = MODS.map(function (m) {
      return '<a class="hik-mega-card" href="' + m.href + '"><span class="hik-mega-img" style="background-image:url(\'' + m.img + '\')"></span><strong>' + esc(m.t) + '</strong><span>' + esc(m.d) + '</span></a>';
    }).join('');
    var mega = el('div', { id: 'hik-mega', hidden: '' }, '<div class="hik-wrap hik-mega-grid">' + cards + '</div>');
    nav.appendChild(mega);
    var modLinks = [].filter.call(desktop.querySelectorAll('a'), function (a) { return /estadisticas|normatividad|recomendaciones|toma-de-decisiones/.test(a.getAttribute('href')); });
    var t;
    function open() { clearTimeout(t); mega.hidden = false; nav.classList.add('hik-open'); }
    function close() { t = setTimeout(function () { mega.hidden = true; nav.classList.remove('hik-open'); }, 140); }
    modLinks.forEach(function (a) { a.addEventListener('mouseenter', open); a.addEventListener('focus', open); a.addEventListener('mouseleave', close); });
    mega.addEventListener('mouseenter', open); mega.addEventListener('mouseleave', close);
    mega.addEventListener('focusin', open); mega.addEventListener('focusout', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { mega.hidden = true; nav.classList.remove('hik-open'); } });
    /* Recursos ▾ */
    var wrap = el('div', { class: 'hik-dd' });
    wrap.innerHTML = '<button type="button" class="text-sm font-semibold text-gray-600 hover:text-hikred transition-colors py-2" aria-haspopup="true" aria-expanded="false">Recursos <i class="fa-solid fa-chevron-down ub-flecha-menu" aria-hidden="true"></i></button><div class="hik-dd-panel" hidden>' + RES.map(function (r) { return '<a href="' + r[1] + '">' + esc(r[0]) + '</a>'; }).join('') + '</div>';
    desktop.appendChild(wrap);
    var btn = wrap.firstChild, panel = wrap.lastChild;
    function setDD(v) { panel.hidden = !v; btn.setAttribute('aria-expanded', v ? 'true' : 'false'); }
    btn.addEventListener('click', function () { setDD(panel.hidden); });
    wrap.addEventListener('mouseenter', function () { setDD(true); }); wrap.addEventListener('mouseleave', function () { setDD(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setDD(false); });
  }

  /* 3. Secciones con imágenes (solo inicio) */
  function sections() {
    if (!/(^|\/)(index\.html)?$/.test(location.pathname)) return;
    var faq = document.getElementById('faq');
    if (!faq || document.getElementById('casos-uso')) return !!document.getElementById('casos-uso');
    var uses = [
      ['Cruces peatonales seguros', 'Detecta dónde se concentra el flujo peatonal y qué intervenir primero.', U + 'photo-1518890714631-19d0b2fed537' + Q, 'Para revisar tu cruce, cuéntame: ¿cuántos carriles tiene la calle, qué hay cerca (escuela, clínica, parada) y si tiene semáforo?'],
      ['Ciclovías y movilidad activa', 'Cruza aforo ciclista con la norma de movilidad y seguridad vial.', U + 'photo-1777609423920-fc425ab4c189' + Q, 'Para tu ciclovía, cuéntame: ¿qué ancho tiene la calle, si hay estacionamiento y entre qué puntos iría?'],
      ['Usos de suelo y zonificación', 'Consulta COS, CUS y restricciones del predio con respaldo normativo.', U + 'photo-1610696338308-dd48c9da0c72' + Q, 'Marca tu predio en el mapa (en teléfono, pestaña del mapa) y dime qué quieres construir y cuántos m² tiene.'],
      ['Priorización de obra pública', 'Ordena tus proyectos por prioridad para decidir.', U + 'photo-1724648179736-fef1ae010d6b' + Q, 'Para ordenar tus obras, dime cuáles son, dónde están y a quién afectan (escuela, clínica, transporte).']
    ];
    var cards = uses.map(function (u) {
      return '<button type="button" class="hik-case" data-caso="' + esc(u[0]) + '" data-pide="' + esc(u[3]) + '" style="background-image:url(\'' + u[2] + '\')"><span class="hik-case-shade"></span><span class="hik-case-body"><strong>' + esc(u[0]) + '</strong><span>' + esc(u[1]) + '</span><em>Consultar con URBIN <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></em></span></button>';
    }).join('');
    var casos = el('section', { id: 'casos-uso', class: 'ub-section hik-section', 'aria-label': 'Casos de uso' },
      '<div class="hik-wrap"><div class="text-center mb-10"><h2 class="text-3xl font-extrabold uppercase tracking-wider mb-2">Casos de uso</h2><div class="w-12 h-1 bg-hikred mx-auto mb-4"></div><p class="text-gray-500 text-sm">Problemas reales de la ciudad que la plataforma ayuda a resolver.</p></div><div class="hik-cases">' + cards + '</div></div>');
    casos.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-caso]');
      if (b && window.consultarUrbin) window.consultarUrbin({ caso: b.getAttribute('data-caso'), pide: b.getAttribute('data-pide') });
    });
    var cta = el('section', { id: 'cta-urbin', class: 'hik-cta', 'aria-label': 'Probar URBIN' },
      '<div class="hik-cta-luz" data-parallax="-0.3" aria-hidden="true"></div><div class="hik-wrap hik-cta-in"><div><h2>Pregúntale a URBIN</h2><p>Consulta el Código Urbano, calcula COS / CUS y obtén recomendaciones con fundamento.</p></div><div class="hik-cta-btns"><button type="button" class="hik-btn hik-btn-solid" data-click="toggleOlmosModal">Abrir asistente</button><a class="hik-btn hik-btn-ghost" href="normatividad.html">Ver normativa</a></div></div>');
    faq.parentNode.insertBefore(casos, faq);
    faq.parentNode.insertBefore(cta, faq);
    return true;
  }

  /* 4. Pie ampliado (se antepone al contenido existente) */
  function footer() {
    var f = document.querySelector('footer');
    if (!f || f.querySelector('.hik-foot-cols')) return;
    var inner = f.querySelector('div') || f.firstChild;
    var cols = el('div', { class: 'hik-foot-cols hik-wrap' },
      '<div><h3>UrbanBuild</h3><p>Plataforma de movilidad urbana con IA para la Zona Metropolitana de Guadalajara. Datos de demostración.</p></div>' +
      '<div><h3>Módulos</h3>' + MODS.map(function (m) { return '<a href="' + m.href + '">' + esc(m.t) + '</a>'; }).join('') + '</div>' +
      '<div><h3>Recursos</h3>' + RES.map(function (r) { return '<a href="' + r[1] + '">' + esc(r[0]) + '</a>'; }).join('') + '</div>' +
      '<div><h3>Institución</h3><p>Escuela Politécnica de Guadalajara<br>Universidad de Guadalajara<br>POLIINOVA 2027A</p><p class="ub-pie-creditos">Fotografías: <a class="ub-en-linea" href="https://unsplash.com" target="_blank" rel="noopener">Unsplash</a></p></div>');
    (inner ? inner.parentNode : f).insertBefore(cols, inner);
  }

  function init() {
    var nav = document.querySelector('nav[aria-label="Principal"]') || document.querySelector('nav');
    if (nav) { topbar(nav); megamenu(nav); }
    footer();
    var tries = 0, iv = setInterval(function () { if (sections() || ++tries > 40) clearInterval(iv); }, 250);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();


/* ===== parallax.js ===== */
/* UrbanBuild · parallax de la portada.
   Atributos: data-parallax="velocidad" (negativa = sube más rápido que el scroll),
   data-parallax-origin="top" (parte de 0 al cargar), data-parallax-fade (desvanece al salir),
   data-parallax-mouse="px" (desplazamiento con el cursor), data-parallax-min="ancho" (solo desde ese ancho).
   Usa la propiedad CSS "translate" para no chocar con los transform del hover. */
(function (root) {
  'use strict';

  function desplazamiento(rel, velocidad) {
    return Math.round(rel * velocidad * 100) / 100;
  }

  function opacidad(rel, alto) {
    if (!(alto > 0) || rel <= 0) return 1;
    var o = 1 - rel / (alto * 0.7);
    if (o < 0) return 0;
    if (o > 1) return 1;
    return Math.round(o * 1000) / 1000;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { desplazamiento: desplazamiento, opacidad: opacidad };
  if (typeof document === 'undefined' || !root.matchMedia) return;

  var mqReducido = root.matchMedia('(prefers-reduced-motion: reduce)');
  var mqPuntero = root.matchMedia('(hover: hover) and (pointer: fine)');
  var SELECTOR = '[data-parallax],[data-parallax-img]';
  if (!document.querySelector(SELECTOR)) return;

  var objetivo = { x: 0, y: 0 }, actual = { x: 0, y: 0 };
  var suave = new WeakMap(); // posición ya dibujada de cada capa, para seguir el scroll con suavidad
  var programado = false;

  function limpiar(el) {
    el.style.translate = '';
    el.style.scale = '';
    if (el.hasAttribute('data-parallax-fade')) el.style.opacity = '';
    if (el.hasAttribute('data-parallax-img')) { el.style.backgroundSize = ''; el.style.backgroundPosition = ''; }
    suave.delete(el);
  }

  function num(el, attr) {
    var v = parseFloat(el.getAttribute(attr));
    return isNaN(v) ? 0 : v;
  }

  function aplicar() {
    programado = false;
    var vw = root.innerWidth, vh = root.innerHeight;
    // Se consultan en cada cuadro: algunas capas se crean después de cargar la página.
    var items = [].slice.call(document.querySelectorAll(SELECTOR));

    if (mqReducido.matches) { items.forEach(limpiar); return; }

    // Suaviza el seguimiento del cursor.
    actual.x += (objetivo.x - actual.x) * 0.08;
    actual.y += (objetivo.y - actual.y) * 0.08;
    var moviendo = Math.abs(objetivo.x - actual.x) > 0.001 || Math.abs(objetivo.y - actual.y) > 0.001;

    items.forEach(function (el) {
      var min = num(el, 'data-parallax-min');
      if (min && vw < min) { limpiar(el); return; }
      var seccion = el.closest('section') || el.parentElement;
      var r = seccion.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;

      var rel = el.getAttribute('data-parallax-origin') === 'top'
        ? Math.max(0, -r.top)
        : (r.top + r.height / 2) - vh / 2;

      var meta = desplazamiento(rel, num(el, 'data-parallax') || num(el, 'data-parallax-img'));
      var previa = suave.has(el) ? suave.get(el) : meta;
      var paso = previa + (meta - previa) * (root.innerWidth < 768 ? 1 : 0.14); // sin retraso en teléfono
      if (Math.abs(meta - paso) < 0.3) paso = meta; else moviendo = true;
      suave.set(el, paso);

      // Imagen de fondo que se desliza dentro de su tarjeta (sin dejar huecos).
      if (el.hasAttribute('data-parallax-img')) {
        el.style.backgroundSize = 'auto 135%';
        el.style.backgroundPosition = 'center ' + Math.max(0, Math.min(100, 50 + paso)) + '%';
        return;
      }

      var x = 0, y = Math.round(paso * 100) / 100;
      var mouse = num(el, 'data-parallax-mouse');
      if (mouse && mqPuntero.matches) {
        x = Math.round(actual.x * mouse * 100) / 100;
        y = Math.round((y + actual.y * mouse) * 100) / 100;
      }
      el.style.translate = x + 'px ' + y + 'px';
      var zoom = num(el, 'data-parallax-zoom');
      if (zoom) el.style.scale = String(1 + Math.min(1, Math.max(0, rel) / (r.height || 1)) * zoom);
      if (el.hasAttribute('data-parallax-fade')) el.style.opacity = opacidad(rel, r.height);
    });

    if (moviendo) pedir();
  }

  function pedir() {
    if (programado) return;
    programado = true;
    root.requestAnimationFrame(aplicar);
  }

  root.addEventListener('scroll', pedir, { passive: true });
  root.addEventListener('resize', pedir, { passive: true });
  if (mqReducido.addEventListener) mqReducido.addEventListener('change', pedir);

  var hero = document.getElementById('hero-section');
  if (hero) {
    hero.addEventListener('mousemove', function (e) {
      if (!mqPuntero.matches || mqReducido.matches) return;
      var r = hero.getBoundingClientRect();
      objetivo.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      objetivo.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      pedir();
    }, { passive: true });
    hero.addEventListener('mouseleave', function () { objetivo.x = 0; objetivo.y = 0; pedir(); });
  }

  pedir();
})(typeof window !== 'undefined' ? window : globalThis);

/* Menú superior: se esconde al bajar y vuelve al subir. */
(function () {
  if (typeof document === 'undefined') return;
  var antes = 0;
  window.addEventListener('scroll', function () {
    var nav = document.querySelector('nav[aria-label="Principal"]');
    if (!nav) return;
    var y = Math.max(0, window.scrollY), d = y - antes;
    if (Math.abs(d) < 6 && y > 0) return; // evita parpadeo con movimientos mínimos
    antes = y;
    var menuMovil = document.getElementById('mobile-menu');
    var enUso = nav.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    var abierto = menuMovil && menuMovil.offsetHeight > 0;
    nav.classList.toggle('nav-oculto', d > 0 && y > 160 && !enUso && !abierto);
  }, { passive: true });
  document.addEventListener('focusin', function (e) {
    var nav = e.target.closest && e.target.closest('nav[aria-label="Principal"]');
    if (nav) nav.classList.remove('nav-oculto');
  });
})();

/* Portada estilo "página de producto": secciones fijas que avanzan con el desplazamiento. */
(function () {
  if (typeof document === 'undefined' || !window.matchMedia) return;
  var frase = document.querySelector('.apl-frase');
  var historia = document.querySelector('.apl-historia');
  var hero = document.getElementById('hero-section');
  if (!frase || !historia) return;
  var raiz = document.documentElement;
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  var texto = frase.querySelector('[data-apl-palabras]');
  texto.innerHTML = texto.textContent.trim().split(/\s+/).map(function (p) {
    return '<span' + (/^(medirla|norma|primero)/.test(p) ? ' class="apl-clave"' : '') + '>' + p + '</span>';
  }).join(' ');
  var palabras = texto.querySelectorAll('span');
  var pasos = [].slice.call(historia.querySelectorAll('.apl-paso'));
  var total = pasos.length;

  // Índice de fases: muestra el avance y permite saltar a cada una.
  var indice = historia.querySelector('.apl-barra');
  indice.removeAttribute('aria-hidden');
  indice.innerHTML = pasos.map(function (paso, k) {
    var nombre = paso.querySelector('.apl-texto span').textContent.replace(/^\d+\.\s*/, '');
    return '<button type="button" aria-label="Ir a ' + nombre + '"><i></i><span>' + nombre + '</span></button>';
  }).join('');
  var botones = [].slice.call(indice.querySelectorAll('button'));
  botones.forEach(function (b, k) {
    b.addEventListener('click', function () {
      var arriba = historia.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: arriba + (historia.offsetHeight - window.innerHeight) * ((k + 0.5) / total), behavior: 'smooth' });
    });
  });

  var pedido = false;
  var suave = { frase: null, historia: null };
  var movil = window.matchMedia('(max-width: 767px), (pointer: coarse)');

  function tramo(v) { return Math.max(0, Math.min(1, v)); }
  function curva(v) { v = tramo(v); return v * v * (3 - 2 * v); }
  function avance(sec) {
    var r = sec.getBoundingClientRect();
    return tramo(-r.top / Math.max(1, r.height - window.innerHeight));
  }
  // Se acerca poco a poco al valor real: da la inercia del movimiento.
  function seguir(clave, meta) {
    var v = suave[clave] === null || movil.matches ? meta : suave[clave] + (meta - suave[clave]) * 0.14;
    if (Math.abs(meta - v) < 0.0005) v = meta; else pedir();
    suave[clave] = v;
    return v;
  }
  function cubre(sec) {
    var r = sec.getBoundingClientRect();
    return r.top < window.innerHeight * 0.5 && r.bottom > window.innerHeight * 0.5;
  }
  function limpiar() {
    if (hero) { hero.style.scale = ''; hero.style.borderRadius = ''; }
    texto.style.scale = ''; texto.style.opacity = '';
    [].forEach.call(palabras, function (p) { p.removeAttribute('style'); });
    [].forEach.call(historia.querySelectorAll('.apl-paso, .apl-paso *'), function (e) { if (!e.classList.contains('apl-foto')) e.removeAttribute('style'); else { e.style.scale = ''; e.style.translate = ''; e.style.clipPath = ''; } });
  }
  function pintar() {
    pedido = false;
    var vivo = !reducido.matches && window.innerHeight >= 500;
    raiz.classList.toggle('apl-vivo', vivo);
    raiz.classList.toggle('apl-dentro', vivo && (cubre(frase) || cubre(historia)));
    if (!vivo) { limpiar(); return; }

    // 1. El carrusel se encoge y se redondea al salir.
    // En teléfono no se anima el redondeo: repinta toda la pantalla en cada cuadro.
    var chico = movil.matches;
    if (hero) {
      var h = tramo(window.scrollY / (hero.offsetHeight || 1));
      hero.style.scale = String(1 - 0.1 * h);
      hero.style.borderRadius = chico ? '' : Math.round(36 * h) + 'px';
    }
    // 2. La frase se enciende palabra por palabra, crece un poco y se despide.
    // En teléfono empieza a encenderse al asomar y termina al llegar arriba.
    var alto = window.innerHeight * 0.75;
    var f = chico ? tramo((alto - frase.getBoundingClientRect().top) / alto) : seguir('frase', avance(frase));
    var encendido = f * (chico ? 1.1 : 1.35) * palabras.length;
    for (var i = 0; i < palabras.length; i++) {
      var luz = tramo(encendido - i);
      var base = palabras[i].className === 'apl-clave' ? 0.65 : 0.48; // contraste mínimo WCAG sobre negro
      palabras[i].style.opacity = String(base + (1 - base) * luz);
      palabras[i].style.translate = '0 ' + Math.round(16 * (1 - curva(luz))) + 'px';
    }
    texto.style.scale = String(0.94 + 0.1 * f);
    texto.style.opacity = chico ? '' : String(1 - tramo((f - 0.86) / 0.14));

    // 3. Cada fase sube y cubre a la anterior, que se aleja.
    var t = seguir('historia', avance(historia)) * total;
    pasos.forEach(function (paso, k) {
      var entra = k === 0 ? 1 : curva((t - k + 0.4) / 0.4);
      var tapa = k === total - 1 ? 0 : curva((t - k - 0.6) / 0.4);
      var foto = paso.querySelector('.apl-foto');
      paso.style.visibility = entra > 0 && tapa < 1 ? 'visible' : 'hidden';
      paso.style.translate = '0 ' + (100 * (1 - entra)) + '%';
      paso.style.scale = String(1 - 0.08 * tapa);
      paso.style.filter = tapa && !movil.matches ? 'brightness(' + (1 - 0.65 * tapa) + ')' : '';
      paso.style.borderRadius = chico ? '' : Math.round(36 * Math.max(1 - entra, tapa)) + 'px';

      var abrir = k === 0 ? curva(t / 0.45) : 1;
      foto.style.clipPath = movil.matches ? '' : 'inset(' + (14 * (1 - abrir)) + '% ' + (18 * (1 - abrir)) + '% round ' + (32 * (1 - abrir)) + 'px)';
      // Profundidad: la foto se desliza más lento que su tarjeta y el texto se adelanta al salir.
      foto.style.scale = String(1.26 - 0.12 * curva((t - k + 0.4) / 1.4));
      foto.style.translate = '0 ' + (-5 * Math.max(-1, Math.min(1, t - k - 0.5))).toFixed(2) + '%';
      var bloque = paso.querySelector('.apl-texto');
      bloque.style.translate = '0 ' + Math.round(-90 * tapa) + 'px';
      bloque.style.opacity = String(1 - tapa);

      [].forEach.call(paso.querySelector('.apl-texto').children, function (linea, n) {
        var v = curva((t - k + 0.3 - n * 0.07) / 0.3);
        linea.style.opacity = String(v);
        linea.style.translate = '0 ' + Math.round(40 * (1 - v)) + 'px';
      });
      botones[k].firstChild.style.scale = tramo(t - k) + ' 1';
      var activo = k === Math.min(total - 1, Math.floor(t));
      botones[k].classList.toggle('on', activo);
      paso.classList.toggle('on', activo);
    });
  }
  function pedir() { if (!pedido) { pedido = true; window.requestAnimationFrame(pintar); } }
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir, { passive: true });
  if (reducido.addEventListener) reducido.addEventListener('change', pedir);
  pintar();
})();

/* Cifras de la portada: entran brincando cada vez que aparecen en pantalla. */
(function () {
  if (typeof document === 'undefined') return;
  function revisar() {
    var s = document.getElementById('kpi-strip');
    if (!s) return;
    var r = s.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.92 && r.bottom > 0) s.classList.add('brinca');
    else if (r.top >= window.innerHeight || r.bottom <= 0) s.classList.remove('brinca');
  }
  window.addEventListener('scroll', revisar, { passive: true });
  window.addEventListener('load', revisar);
})();

/* Las páginas secundarias no llaman al API: mandan la consulta a URBIN, en la portada. */
(function () {
  if (typeof document === 'undefined') return;
  var FORMS = { 'norm-form': ['norm-question', 'norm'], 'decision-form': ['decision-question', 'decision'] };
  document.addEventListener('submit', function (e) {
    var cfg = e.target && FORMS[e.target.id];
    if (!cfg) return;
    e.preventDefault();
    var campo = document.getElementById(cfg[0]);
    var salida = document.getElementById(e.target.id.replace('-form', '-result')) || document.getElementById('rag-results');
    function aviso(t) { if (salida) { salida.classList.remove('hidden'); salida.textContent = t; } }
    var q = campo.value.trim();
    if (!q) { aviso('Escribe tu consulta.'); campo.focus(); return; }
    var dato = { q: q.slice(0, 2000) };
    if (cfg[1]) {
      var lat = document.getElementById(cfg[1] + '-lat').value.trim(), lon = document.getElementById(cfg[1] + '-lon').value.trim();
      if (lat || lon) {
        var a = Number(lat), o = Number(lon);
        if (!lat || !lon || !isFinite(a) || !isFinite(o) || Math.abs(a) > 90 || Math.abs(o) > 180) { aviso('Completa latitud y longitud válidas, o deja ambas vacías.'); return; }
        dato.lat = a; dato.lon = o;
      }
    }
    try { sessionStorage.setItem('urbin_pregunta', JSON.stringify(dato)); } catch (_) {}
    location.assign('index.html?urbin=1');
  });
})();

/* Lupa: barra de desplazamiento siempre visible (los teléfonos esconden la del navegador). */
(function () {
  if (typeof document === 'undefined' || !window.MutationObserver) return;
  var zona = document.getElementById('search-results');
  if (!zona) return;
  var barra = document.createElement('div');
  barra.id = 'search-barra';
  barra.setAttribute('aria-hidden', 'true');
  barra.appendChild(document.createElement('i'));
  zona.parentNode.appendChild(barra);
  function pintar() {
    var sobra = zona.scrollHeight - zona.clientHeight;
    var hay = zona.clientHeight > 0 && sobra > 1;
    barra.style.display = hay ? 'block' : 'none';
    if (!hay) return;
    barra.style.top = zona.offsetTop + 'px';
    barra.style.height = zona.clientHeight + 'px';
    var alto = Math.max(32, zona.clientHeight * zona.clientHeight / zona.scrollHeight);
    barra.firstChild.style.height = alto + 'px';
    barra.firstChild.style.translate = '0 ' + (zona.clientHeight - alto) * Math.min(1, zona.scrollTop / sobra) + 'px';
  }
  zona.addEventListener('scroll', pintar, { passive: true });
  window.addEventListener('resize', pintar);
  new MutationObserver(function () { window.requestAnimationFrame(pintar); })
    .observe(document.getElementById('search-modal'), { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
})();

/* Casos de uso: cada foto se desliza dentro de su marco al pasar por la pantalla. */
(function () {
  if (typeof document === 'undefined' || !window.matchMedia) return;
  var reducido = window.matchMedia('(prefers-reduced-motion: reduce)');
  var pedido = false;
  function pintar() {
    pedido = false;
    var vh = window.innerHeight;
    [].forEach.call(document.querySelectorAll('.caso-foto'), function (marco) {
      var img = marco.firstChild, r = marco.getBoundingClientRect();
      if (reducido.matches) { img.style.translate = ''; return; }
      if (r.bottom < 0 || r.top > vh) return;
      var p = Math.max(-1, Math.min(1, ((r.top + r.height / 2) - vh / 2) / (vh / 2)));
      img.style.translate = '0 ' + (-11 * p).toFixed(2) + '%';
    });
  }
  function pedir() { if (!pedido) { pedido = true; window.requestAnimationFrame(pintar); } }
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', pedir, { passive: true });
  window.addEventListener('load', function () { setTimeout(pedir, 600); });
})();
