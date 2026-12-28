    function toggleMobileMenu() {
      var m = document.getElementById('mobile-nav-menu'), b = document.getElementById('mobile-nav-btn');
      if (!m) return;
      var oculto = m.classList.toggle('hidden');
      if (b) b.setAttribute('aria-expanded', oculto ? 'false' : 'true');
    }
  

// Recomendaciones: cada pregunta hecha a URBIN con su respuesta; la consulta de esta página se responde aquí mismo.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, clase, texto) {
    var e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto != null) e.textContent = texto;
    return e;
  }
  function pintar(extra) {
    var lista = $('rec-lista'); if (!lista) return;
    var items = window.UrbinMem ? UrbinMem.recomendaciones() : [];
    // Si el navegador no permite guardar, al menos se muestra la respuesta recién recibida.
    if (extra && !items.some(function (x) { return x.pregunta === extra.pregunta; })) items.unshift(extra);
    lista.textContent = '';
    if (!items.length) {
      lista.appendChild(el('p', 'text-sm text-gray-600', 'Todavía no hay recomendaciones. Escribe tu primera pregunta arriba.'));
      return;
    }
    items.forEach(function (x) {
      var tarjeta = el('article', 'bg-white border border-gray-200 border-l-4 border-l-hikred rounded-lg shadow-sm p-5');
      tarjeta.appendChild(el('p', 'text-xs font-bold uppercase tracking-wide text-gray-600', 'Tu pregunta'));
      tarjeta.appendChild(el('h3', 'text-base font-bold text-gray-900 mb-3 break-words', x.pregunta));
      tarjeta.appendChild(el('p', 'text-xs font-bold uppercase tracking-wide text-hikred', 'Recomendación'));
      tarjeta.appendChild(el('p', 'text-sm text-gray-700 whitespace-pre-wrap break-words', x.respuesta.replace(/\*\*/g, '')));
      lista.appendChild(tarjeta);
    });
  }
  function preguntar(e) {
    e.preventDefault();
    var campo = $('rag-query'), boton = $('rag-submit'), aviso = $('rag-results');
    function avisar(t) { aviso.textContent = t; aviso.classList.toggle('hidden', !t); }
    var q = campo.value.trim();
    if (!q) { avisar('Escribe tu consulta.'); campo.focus(); return; }
    if (boton.disabled) return;
    boton.disabled = true; avisar('Consultando a URBIN…');
    var mem = window.UrbinMem, previas = mem ? mem.recomendaciones() : [];
    fetch('api/ub-chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pregunta: q.slice(0, 2000), usar_vector_store: true, previa: previas.length ? previas[0].pregunta : '', memoria: mem ? mem.get() : null })
    }).then(function (r) {
      return r.json().then(function (d) { if (!r.ok) throw new Error(d.detail || 'HTTP ' + r.status); return d; });
    }).then(function (d) {
      var respuesta = d.respuesta_texto || d.respuesta || 'Sin respuesta.';
      if (mem) {
        var modo = mem.nivelElegido() || 'casual';
        if (d.memoria) mem.set(d.memoria);
        mem.registrar('user', q, modo); mem.registrar('assistant', respuesta, modo);
      }
      campo.value = ''; avisar('');
      pintar({ pregunta: q, respuesta: respuesta });
    }).catch(function (err) {
      avisar('No se pudo consultar a URBIN: ' + (err.message || 'error de conexión') + '. Intenta de nuevo.');
    }).then(function () { boton.disabled = false; });
  }
  document.addEventListener('DOMContentLoaded', function () {
    var f = $('rag-form'); if (f) f.addEventListener('submit', preguntar);
    pintar();
    window.addEventListener('storage', function () { pintar(); });
  });
})();
