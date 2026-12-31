(function (root) {
  var PATRONES = [
    /<\s*\/?\s*(script|iframe|object|embed|applet|svg|math|img|image|video|audio|source|body|style|link|meta|base|form|input|button|details|marquee|template|frame|frameset)(?=[\s\/>])[^<>]*>?/gi,
    /<[a-z][^<>]*[\s\/"'`]on[a-z]+\s*=[^<>]*>?/gi,
    /\b(javascript|vbscript):(?=\S)/gi,
    /\bdata:\s*text\/html/gi
  ];
  function peligroso(texto) {
    var s = String(texto == null ? '' : texto).replace(/[\u0000-\u0008\u000B-\u001F]/g, '');
    return PATRONES.some(function (re) { re.lastIndex = 0; return re.test(s); });
  }
  function limpiar(texto) {
    var s = String(texto == null ? '' : texto).replace(/[\u0000-\u0008\u000B-\u001F]/g, ''), antes;
    do { antes = s; PATRONES.forEach(function (re) { s = s.replace(re, ''); }); } while (s !== antes);
    return s;
  }
  var api = { peligroso: peligroso, limpiar: limpiar };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.UB_BLOQUEO = api;

  var reloj;
  function avisar() {
    var n = document.getElementById('ub-bloqueo-aviso');
    if (!n) {
      n = document.createElement('div');
      n.id = 'ub-bloqueo-aviso';
      n.setAttribute('role', 'alert');
      n.className = 'ub-aviso';
      document.body.appendChild(n);
    }
    n.textContent = 'Se quitó código no permitido del texto.';
    n.hidden = false;
    clearTimeout(reloj);
    reloj = setTimeout(function () { n.hidden = true; }, 3500);
  }
  document.addEventListener('input', function (e) {
    var c = e.target;
    if (!c || !(c.tagName === 'TEXTAREA' || (c.tagName === 'INPUT' && /^(text|search|url|email|tel)$/.test(c.type)))) return;
    if (!peligroso(c.value)) return;
    c.value = limpiar(c.value);
    avisar();
  }, true);
})(typeof window !== 'undefined' ? window : this);
