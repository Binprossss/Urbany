(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number.isFinite(Number(n)) ? new Intl.NumberFormat('es-MX').format(Number(n)) : '—';
  const setText = (id, value) => { const el = $(id); if (el) el.textContent = value; };
  const unavailable = 'No disponible';

  const escapar = (t) => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const sinAcentos = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
  const posicionDia = (t) => { const i = DIAS.indexOf(sinAcentos(t).slice(0, 3)); return i < 0 ? DIAS.length : i; };
  const porTotal = (a, b) => b.total - a.total;
  const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
  // En orden de importancia: víctimas y lugar primero.
  const DESGLOSES = [
    ['porUsuario', 'Personas involucradas por tipo de usuario', porTotal, true],
    ['porMunicipio', 'Siniestros por municipio', porTotal],
    ['porTipo', 'Siniestros por tipo', porTotal],
    ['porHora', 'Siniestros por horario', porNombre],
    ['porDia', 'Siniestros por día de la semana', (a, b) => posicionDia(a.nombre) - posicionDia(b.nombre)],
    ['porEdad', 'Personas involucradas por edad', porNombre, true],
    ['porSexo', 'Personas involucradas por sexo', porTotal, true]
  ];

  function renderDesgloses(data) {
    const caja = $('iieg-desgloses');
    if (!caja) return;
    caja.innerHTML = DESGLOSES.map(([clave, titulo, orden, conMuertes]) => {
      const filas = (data?.[clave] || []).map(x => ({ ...x, nombre: String(x.nombre ?? x.municipio) })).sort(orden);
      if (!filas.length) return '';
      const max = Math.max(...filas.map(x => x.total), 1);
      const barras = filas.map(x => `<div class="bar-row"><span class="text-gray-300">${escapar(x.nombre)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(1, x.total / max * 100).toFixed(2)}%"></div></div><strong class="text-right font-mono">${fmt(x.total)}</strong></div>${conMuertes ? `<p class="text-xs text-gray-400 text-right">${fmt(x.fallecidos)} fallecidas</p>` : ''}`).join('');
      return `<details class="panel desglose text-white rounded-xl min-w-0"><summary class="flex items-center justify-between gap-3 p-5 cursor-pointer"><h3 class="font-bold">${titulo}</h3><svg class="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div class="space-y-3 px-5 pb-5">${barras}</div></details>`;
    }).join('');
  }

  function renderSiniestros(data) {
    renderDesgloses(data?.disponible ? data : null);
    if (!data || !data.disponible) {
      setText('iieg-total', unavailable);
      setText('iieg-lesionados', unavailable);
      setText('iieg-fallecidos', unavailable);
      setText('iieg-municipios', unavailable);
      setText('iieg-coverage', 'Fuente temporalmente no disponible');
      $('iieg-chart').innerHTML = '<p class="text-sm text-gray-400">No fue posible obtener el archivo del IIEG. No se muestran cifras de sustitución.</p>';
      setText('iieg-note', 'Puedes consultar y descargar el conjunto original desde el portal del IIEG.');
      return false;
    }
    setText('iieg-total', fmt(data.siniestros));
    setText('iieg-lesionados', fmt(data.lesionados));
    setText('iieg-fallecidos', fmt(data.fallecidos));
    setText('iieg-municipios', fmt(data.municipiosUnicos));
    const years = Array.isArray(data.porAnio) ? data.porAnio : [];
    if (!years.length) {
      $('iieg-chart').innerHTML = '<p class="text-sm text-gray-400">La fuente respondió, pero no se pudo identificar el campo de fecha para construir la serie anual.</p>';
    } else {
      const max = Math.max(...years.map(x => Number(x.total) || 0), 1);
      $('iieg-chart').innerHTML = years.map(x => {
        const n = Number(x.total) || 0;
        const width = Math.max(1, n / max * 100);
        return `<div class="bar-row"><span class="text-gray-300 font-mono">${String(x.anio)}</span><div class="bar-track"><div class="bar-fill" style="width:${width.toFixed(2)}%"></div></div><strong class="text-right font-mono">${fmt(n)}</strong></div>`;
      }).join('');
    }
    setText('iieg-coverage', years.length ? `${years[0].anio}–${years[years.length - 1].anio}` : 'Cobertura por confirmar');
    setText('iieg-note', 'Calculado desde el archivo CSV oficial: un siniestro por folio, aunque involucre a varias personas. Para interpretación de variables, límites y cobertura consulta la metodología oficial.');
    return true;
  }

  function renderMibici(data) {
    if (!data || !data.disponible) {
      setText('mibici-viajes', unavailable);
      setText('mibici-registros', unavailable);
      setText('mibici-detail', 'No se pudo consultar el portal de MiBici en este momento. Los indicadores no se reemplazaron con valores almacenados.');
      return false;
    }
    setText('mibici-viajes', fmt(data.viajesAcumulados));
    setText('mibici-registros', fmt(data.registros));
    setText('mibici-detail', data.cobertura || 'Indicadores obtenidos del portal oficial de datos abiertos de MiBici.');
    return true;
  }

  async function cargarEstadisticas() {
    const btn = $('btn-refresh');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Consultando'; }
    setText('api-status', 'Consultando fuentes oficiales…');
    try {
      const response = await fetch('/api/ub-estadisticas', { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const okIieg = renderSiniestros(data.siniestros);
      const okMibici = renderMibici(data.mibici);
      const dot = document.querySelector('.status-dot');
      if (dot) dot.className = `status-dot ${okIieg || okMibici ? 'ok' : 'bad'}`;
      setText('api-status', okIieg && okMibici ? 'Fuentes conectadas' : (okIieg || okMibici ? 'Una fuente disponible' : 'Fuentes no disponibles'));
      const stamp = data.actualizado ? new Date(data.actualizado) : new Date();
      setText('last-updated', stamp.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }));
    } catch (error) {
      renderSiniestros(null);
      renderMibici(null);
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
