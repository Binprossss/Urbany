/* ===== UTM de atribución para la entrada a la página principal ===== */
(function () {
  'use strict';
  try {
    if (window.location.pathname !== '/') return;
    var params = new URLSearchParams(window.location.search);
    if (params.has('utm_source')) return;
    params.set('utm_source', 'https://urbany-5.vercel.app');
    var next = window.location.pathname + '?' + params.toString() + window.location.hash;
    window.history.replaceState(window.history.state, '', next);
  } catch (_) {}
})();

/* ===== dark.js ===== */
(function () {
  'use strict';
  var KEY = 'urbanbuild_prefs';
  var root = document.documentElement;
  if (root.hasAttribute('data-native-dark')) return;
  function readPrefs() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  var DARK_KEY = 'urbanbuild_dark';
  try { var legacy = readPrefs(); if ('dark' in legacy) { delete legacy.dark; localStorage.setItem(KEY, JSON.stringify(legacy)); } } catch (e) {}
  function isDark() { try { return sessionStorage.getItem(DARK_KEY) === '1'; } catch (e) { return false; } }
  function savePref(on) {
    try { sessionStorage.setItem(DARK_KEY, on ? '1' : '0'); } catch (e) {}
  }
  var btn = null;
  function paint(on) {
    root.classList.toggle('mas-dark', on);
    if (btn) {
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', on ? 'Desactivar modo oscuro' : 'Activar modo oscuro');
      btn.title = on ? 'Modo claro' : 'Modo oscuro';
    }
  }
  paint(isDark());
  window.addEventListener('storage', function (e) { if (e.key === KEY) paint(isDark()); });
  var SKIP = { SCRIPT: 1, STYLE: 1, LINK: 1, META: 1, NOSCRIPT: 1, SVG: 1, IMG: 1, VIDEO: 1, IFRAME: 1, CANVAS: 1, PICTURE: 1, BR: 1, HEAD: 1 };
  var COLOR = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+%?))?\s*\)/;
  function lumaOscura(c) {
    var m = COLOR.exec(c || '');
    if (!m) return false;
    var a = m[4] === undefined ? 1 : (/%$/.test(m[4]) ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
    if (a < 0.45) return false;
    return (0.299 * m[1] + 0.587 * m[2] + 0.114 * m[3]) / 255 < 0.38;
  }
  function esOscuro(el) {
    var cs = getComputedStyle(el);
    if (lumaOscura(cs.backgroundColor)) return true;
    var bi = cs.backgroundImage;
    return !!bi && bi !== 'none' && /gradient\(/.test(bi) && lumaOscura(bi);
  }
  function parseRgb(c) {
    var m = COLOR.exec(c || '');
    if (!m) return null;
    var a = m[4] === undefined ? 1 : (/%$/.test(m[4]) ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
    return { r: +m[1], g: +m[2], b: +m[3], a: a };
  }
  function esRojo(c, minAlpha) {
    var k = parseRgb(c);
    return !!k && k.a >= (minAlpha || 0.8) && k.r >= 110 && k.g <= 110 && k.g <= k.r * 0.6 &&
      k.b <= k.r * 0.75 && k.r - k.g >= 70 && k.b >= k.g * 0.45;
  }
  function marcarRojos(node, cs) {
    if (esRojo(cs.color)) node.setAttribute('data-ub-rt', '');
    ['Top', 'Right', 'Bottom', 'Left'].forEach(function (lado) {
      if (parseFloat(cs['border' + lado + 'Width']) > 0 && esRojo(cs['border' + lado + 'Color'])) node.setAttribute('data-ub-rd-' + lado.charAt(0).toLowerCase(), '');
    });
    var bi = cs.backgroundImage;
    var fondoRojo = esRojo(cs.backgroundColor) || (!!bi && /gradient\(/.test(bi) && esRojo(bi));
    if (fondoRojo && node.offsetHeight <= 160) { node.setAttribute('data-ub-rbg', ''); return true; }
    return false;
  }
  var BOTONES_BLANCOS = '#mas-btn,#ub-dark-btn,.btn-ia-flotante';
  function esGrisClaro(c) {
    var k = parseRgb(c);
    return !!k && k.a >= 0.5 && Math.max(k.r, k.g, k.b) - Math.min(k.r, k.g, k.b) <= 30 &&
      (0.299 * k.r + 0.587 * k.g + 0.114 * k.b) / 255 > 0.72;
  }
  function marcarBordeClaro(node, cs) {
    if (node.tagName !== 'BUTTON' && cs.position !== 'fixed') return;
    var lados = ['Top', 'Right', 'Bottom', 'Left'];
    for (var i = 0; i < 4; i++) {
      if (parseFloat(cs['border' + lados[i] + 'Width']) > 0 && esGrisClaro(cs['border' + lados[i] + 'Color'])) { node.setAttribute('data-ub-bk', ''); return; }
    }
  }
  function esFondoModal(cs) {
    if (cs.position !== 'fixed' || cs.top !== '0px' || cs.left !== '0px' || cs.right !== '0px' || cs.bottom !== '0px') return false;
    var k = parseRgb(cs.backgroundColor);
    return !!k && k.a > 0.02 && k.a < 0.95;
  }
  function marcarFondoModal(node, cs) {
    var k = parseRgb(cs.backgroundColor);
    var m = [[-0.574, 1.430, 0.144], [0.426, 0.430, 0.144], [0.426, 1.430, -0.856]];
    var t = [k.r, k.g, k.b], pre = [];
    for (var i = 0; i < 3; i++) {
      var v = m[i][0] * t[0] + m[i][1] * t[1] + m[i][2] * t[2];
      pre.push(Math.max(0, Math.min(255, Math.round(255 - v))));
    }
    node.style.setProperty('--ub-bd', 'rgba(' + pre.join(',') + ',' + k.a + ')');
    node.setAttribute('data-ub-bd', '');
  }
  function revisar(node, dentroNd) {
    if (node.nodeType !== 1 || SKIP[node.tagName.toUpperCase()]) return;
    if (!dentroNd && node.matches(BOTONES_BLANCOS)) node.setAttribute('data-ub-nd', '');
    var cs = getComputedStyle(node);
    var rojoBg = marcarRojos(node, cs);
    if (!dentroNd && !node.hasAttribute('data-ub-nd')) marcarBordeClaro(node, cs);
    var fondoModal = !dentroNd && esFondoModal(cs);
    if (fondoModal) marcarFondoModal(node, cs);
    if (!dentroNd && !node.hasAttribute('data-ub-nd') && !rojoBg && !fondoModal &&
        (lumaOscura(cs.backgroundColor) || (cs.backgroundImage && /gradient\(/.test(cs.backgroundImage) && lumaOscura(cs.backgroundImage)))) {
      node.setAttribute('data-ub-nd', '');
    }
    var nd = dentroNd || node.hasAttribute('data-ub-nd');
    for (var c = node.firstElementChild; c; c = c.nextElementSibling) revisar(c, nd);
  }
  function revisarTodo() {
    if (!root.classList.contains('mas-dark') || !document.body) return;
    var marcados = document.querySelectorAll('[data-ub-nd] [data-ub-nd]');
    for (var i = 0; i < marcados.length; i++) marcados[i].removeAttribute('data-ub-nd');
    revisar(document.body, false);
  }
  var tm = null;
  function programar() { if (tm) return; tm = setTimeout(function () { tm = null; try { revisarTodo(); } catch (e) {} }, 250); }
  function vigilar() {
    revisarTodo();
    window.addEventListener('load', programar);
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) if (muts[i].type === 'childList' && muts[i].addedNodes.length) { programar(); return; }
    }).observe(document.body, { childList: true, subtree: true });
    new MutationObserver(programar).observe(root, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vigilar); else vigilar();
  var MOSTRAR_BOTON = false;
  function addButton() {
    if (!MOSTRAR_BOTON) return;
    if (document.querySelector('script[src*="mas.js"], script[src*="app4.js"]') || document.getElementById('mas-btn') || document.getElementById('ub-dark-btn')) return;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'ub-dark-btn';
    btn.innerHTML =
      '<svg class="ub-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>' +
      '<svg class="ub-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    btn.addEventListener('click', function () {
      var on = !root.classList.contains('mas-dark');
      savePref(on);
      paint(on);
    });
    document.body.appendChild(btn);
    paint(root.classList.contains('mas-dark'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton);
  else addButton();
})();

/* ===== devtools-protect.js ===== */
(function () {
  'use strict';
  document.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    return false;
  }, { capture: true });
  document.addEventListener('keydown', function (e) {
    var key = e.key || '';
    var code = e.keyCode || 0;
    var isCtrlOrCmd = e.ctrlKey || e.metaKey;
    if (key === 'F12' || code === 123) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    if (isCtrlOrCmd && e.shiftKey && /^[ijck]$/i.test(key)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    if (isCtrlOrCmd && /^[u]$/i.test(key)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
    if (isCtrlOrCmd && /^[s]$/i.test(key)) {
      e.preventDefault();
      e.stopPropagation();
      return false;
    }
  }, { capture: true });
  try {
    var noop = function () {};
    var methods = ['log', 'debug', 'info', 'warn', 'error', 'table', 'trace', 'dir', 'dirxml', 'group', 'groupEnd', 'time', 'timeEnd', 'profile'];
    for (var i = 0; i < methods.length; i++) {
      if (window.console && window.console[methods[i]]) {
        window.console[methods[i]] = noop;
      }
    }
  } catch (_) {}
  function checkDevTools() {
    var t0 = performance.now();
    try { (function () {}).constructor('debugger')(); } catch (_) { return; }
    var t1 = performance.now();
    if (t1 - t0 > 100) {
      try {
        if (document.body) {
          document.body.innerHTML = '<div class="ub-bloqueo-fondo">' +
            '<h1 class="ub-bloqueo-titulo">Acceso restringido</h1>' +
            '<p class="ub-bloqueo-texto">Las herramientas de desarrollo y la inspección del código fuente están deshabilitadas por políticas de seguridad del sistema.</p>' +
            '<button class="ub-bloqueo-boton" id="ub-reintentar">Reintentar</button>' +
            '</div>';
          var reintentar = document.getElementById('ub-reintentar');
          if (reintentar) reintentar.addEventListener('click', function () { location.reload(); });
        }
      } catch (_) {}
    }
  }
  setInterval(checkDevTools, 1500);
  document.addEventListener('dragstart', function (e) {
    if (e.target && e.target.nodeName === 'IMG') {
      e.preventDefault();
    }
  });
})();
