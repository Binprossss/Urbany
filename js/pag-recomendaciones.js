    function toggleMobileMenu() {
      var m = document.getElementById('mobile-nav-menu'), b = document.getElementById('mobile-nav-btn');
      if (!m) return;
      var oculto = m.classList.toggle('hidden');
      if (b) b.setAttribute('aria-expanded', oculto ? 'false' : 'true');
    }
  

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
    if (extra && !items.some(function (x) { return x.pregunta === extra.pregunta; })) items.unshift(extra);
    lista.textContent = '';
    if (!items.length) {
      lista.appendChild(el('p', 'pg-historial-vacio', 'Todavía no hay recomendaciones. Escribe tu primera pregunta arriba.'));
      return;
    }
    items.forEach(function (x) {
      var tarjeta = el('article', 'pg-historial-tarjeta');
      tarjeta.appendChild(el('p', 'pg-historial-rotulo', 'Tu pregunta'));
      tarjeta.appendChild(el('h3', 'pg-historial-pregunta', x.pregunta));
      tarjeta.appendChild(el('p', 'pg-historial-rotulo-rojo', 'Recomendación'));
      tarjeta.appendChild(el('p', 'pg-historial-respuesta', x.respuesta.replace(/\*\*/g, '')));
      lista.appendChild(tarjeta);
    });
  }
  var enCurso = false;
  function preguntar(e) {
    e.preventDefault();
    var campo = $('rag-query'), boton = $('rag-submit'), aviso = $('rag-results');
    function avisar(t) { aviso.textContent = t; aviso.classList.toggle('hidden', !t); }
    var q = campo.value.trim();
    if (!q) { avisar('Escribe tu consulta antes de continuar.'); campo.focus(); boton.disabled = true; return; }
    if (enCurso) return;
    enCurso = true; boton.disabled = true; campo.setAttribute('aria-busy', 'true'); avisar('Consultando a URBIN…');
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
      if (campo.value.trim() === q) campo.value = '';
      avisar('');
      pintar({ pregunta: q, respuesta: respuesta });
    }).catch(function (err) {
      avisar('No se pudo consultar a URBIN: ' + (err.message || 'error de conexión') + '. Intenta de nuevo.');
    }).then(function () { enCurso = false; campo.removeAttribute('aria-busy'); boton.disabled = !campo.value.trim(); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    var f = $('rag-form'), campo = $('rag-query'), boton = $('rag-submit');
    if (f) f.addEventListener('submit', preguntar);
    if (campo && boton) {
      boton.disabled = !campo.value.trim();
      campo.addEventListener('input', function () {
        boton.disabled = enCurso || !campo.value.trim();
        if (!enCurso && campo.value.trim()) {
          var aviso = $('rag-results');
          if (aviso) { aviso.textContent = ''; aviso.classList.add('hidden'); }
        }
      });
    }
    pintar();
    window.addEventListener('storage', function () { pintar(); });
  });
})();
