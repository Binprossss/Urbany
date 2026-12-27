(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number.isFinite(Number(n)) ? new Intl.NumberFormat('es-MX').format(Number(n)) : '—';
  const setText = (id, value) => { const el = $(id); if (el) el.textContent = value; };
  const unavailable = 'No disponible';

  const escapar = (t) => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const porTotal = (a, b) => b.total - a.total;
  const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
  const aFecha = (iso) => new Date(iso + 'T12:00:00');
  const dia = (iso) => aFecha(iso).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' });
  const largo = (iso) => aFecha(iso).toLocaleDateString('es-MX', { dateStyle: 'long' });
  const periodo = (d) => d?.disponible ? `Semana del ${largo(d.desde)} al ${largo(d.hasta)}` : 'Fuente temporalmente no disponible';
  const contraAnterior = (actual, antes) => antes ? `${actual >= antes ? '+' : ''}${((actual - antes) / antes * 100).toFixed(1)} % frente a la semana anterior (${fmt(antes)})` : 'Sin semana anterior en el archivo';

  function barras(filas, conMuertes) {
    const max = Math.max(...filas.map(x => x.total || 0), 1);
    return filas.map(x => `<div class="bar-row"><span class="text-gray-300">${escapar(x.nombre)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(x.total ? 1 : 0, (x.total || 0) / max * 100).toFixed(2)}%"></div></div><strong class="text-right font-mono">${fmt(x.total)}</strong></div>${conMuertes ? `<p class="text-xs text-gray-400 text-right">${fmt(x.fallecidos)} fallecidas</p>` : ''}`).join('');
  }
  const flecha = '<svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  // Cada desglose empieza cerrado; el orden de la lista es el de importancia.
  function desgloses(id, data, lista) {
    $(id).innerHTML = lista.map(([clave, titulo, orden, conMuertes]) => {
      const filas = [...(data?.[clave] || [])].sort(orden);
      if (!filas.length) return '';
      return `<details class="panel desglose text-white rounded-xl min-w-0"><summary class="flex items-center justify-between gap-3 p-5 cursor-pointer"><h3 class="font-bold">${titulo}</h3>${flecha}</summary><div class="space-y-3 px-5 pb-5">${barras(filas, conMuertes)}</div></details>`;
    }).join('');
  }
  function serie(id, data) {
    $(id).innerHTML = data?.disponible
      ? barras(data.porFecha.map(x => ({ nombre: dia(x.fecha), total: x.total })))
      : '<p class="text-sm text-gray-400">No fue posible consultar la fuente. No se muestran cifras de sustitución.</p>';
  }

  function renderSiniestros(d) {
    const ok = !!d?.disponible;
    setText('siniestros-periodo', periodo(d));
    setText('iieg-total', ok ? fmt(d.siniestros) : unavailable);
    setText('iieg-cambio', ok ? contraAnterior(d.siniestros, d.semanaAnterior) : '');
    setText('iieg-lesionados', ok ? fmt(d.lesionados) : unavailable);
    setText('iieg-fallecidos', ok ? fmt(d.fallecidos) : unavailable);
    serie('iieg-chart', d);
    desgloses('iieg-desgloses', ok ? d : null, [
      ['porUsuario', 'Personas involucradas por tipo de usuario', porTotal, true],
      ['porMunicipio', 'Siniestros por municipio', porTotal],
      ['porTipo', 'Siniestros por tipo', porTotal],
      ['porHora', 'Siniestros por horario', porNombre],
      ['porEdad', 'Personas involucradas por edad', porNombre, true],
      ['porSexo', 'Personas involucradas por sexo', porTotal, true]
    ]);
    return ok;
  }
  function renderMibici(d) {
    const ok = !!d?.disponible;
    setText('mibici-periodo', periodo(d));
    setText('mibici-viajes', ok ? fmt(d.viajes) : unavailable);
    setText('mibici-cambio', ok ? contraAnterior(d.viajes, d.semanaAnterior) : '');
    serie('mibici-chart', d);
    desgloses('mibici-desgloses', ok ? d : null, [
      ['estaciones', 'Estaciones de origen más usadas', porTotal],
      ['porHora', 'Viajes por hora de inicio', porNombre]
    ]);
    return ok;
  }
  function renderAire(d) {
    const ok = !!d?.disponible;
    setText('aire-periodo', periodo(d));
    for (const c of ['pm2_5', 'pm10', 'ozone', 'nitrogen_dioxide']) setText('aire-' + c, ok && d.promedio[c] !== null ? fmt(d.promedio[c]) : unavailable);
    serie('aire-chart', d);
    return ok;
  }

  async function cargarEstadisticas() {
    const btn = $('btn-refresh');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Consultando'; }
    setText('api-status', 'Consultando fuentes oficiales…');
    try {
      const response = await fetch('/api/ub-estadisticas', { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const estados = [renderSiniestros(data.siniestros), renderMibici(data.mibici), renderAire(data.aire)];
      const listas = estados.filter(Boolean).length;
      const dot = document.querySelector('.status-dot');
      if (dot) dot.className = `status-dot ${listas ? 'ok' : 'bad'}`;
      setText('api-status', listas === estados.length ? 'Fuentes conectadas' : `${listas} de ${estados.length} fuentes disponibles`);
      const stamp = data.actualizado ? new Date(data.actualizado) : new Date();
      setText('last-updated', stamp.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }));
    } catch (error) {
      renderSiniestros(null);
      renderMibici(null);
      renderAire(null);
      const dot = document.querySelector('.status-dot');
      if (dot) dot.className = 'status-dot bad';
      setText('api-status', 'No se pudo conectar');
      setText('last-updated', 'Sin conexión');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-rotate-right mr-2"></i>Actualizar'; }
    }
  }

  window.toggleMobileMenu = function () {
    const menu = $('mobile-nav-menu'), button = $('mobile-nav-btn');
    if (!menu) return;
    const hidden = menu.classList.toggle('hidden');
    if (button) button.setAttribute('aria-expanded', hidden ? 'false' : 'true');
  };
  document.addEventListener('DOMContentLoaded', () => {
    $('btn-refresh')?.addEventListener('click', cargarEstadisticas);
    cargarEstadisticas();
  });
})();
