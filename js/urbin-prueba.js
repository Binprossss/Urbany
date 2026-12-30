'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const input = $('pregunta'), status = $('estado'), send = $('enviar');
  document.querySelectorAll('[data-ejemplo]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.ejemplo; input.focus(); }));
  async function consultar() {
    const pregunta = input.value.trim();
    if (!pregunta) { status.textContent = 'Escribe una pregunta para continuar.'; return; }
    send.disabled = true; status.textContent = 'Consultando primero la documentación local…';
    $('resultado').hidden = true;
    try {
      const r = await fetch('/api/ub-chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pregunta, memoria: { nivel: 'simple' } })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail || 'No se pudo completar la consulta.');
      $('respuesta').textContent = data.respuesta_texto || 'No se recibió una respuesta.';
      $('procedencia').textContent = data.generado_por === 'gemini_web' ? 'Respaldo Gemini · búsqueda web' :
        data.generado_por === 'sin_respaldo' ? 'Sin verificación · fuentes oficiales insuficientes' :
        (data.datos_normativos && data.datos_normativos.status === 'con_fundamento' ? 'RAG · documentación local' : 'Motor de reglas · sin respaldo web');
      const list = $('fuentes'); list.replaceChildren();
      const fuentes = Array.isArray(data.fuentes_web) ? data.fuentes_web : [];
      if (!fuentes.length) list.textContent = 'No se consultaron fuentes web en esta respuesta.';
      fuentes.forEach((f) => {
        const a = document.createElement('a'); a.className = 'fuente'; a.href = f.url;
        a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = f.titulo || f.url; list.appendChild(a);
      });
      $('resultado').hidden = false;
      status.textContent = 'Consulta terminada.';
    } catch (e) { status.textContent = e.message || 'Error de conexión.'; }
    finally { send.disabled = false; }
  }
  send.addEventListener('click', consultar);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) consultar(); });
})();
