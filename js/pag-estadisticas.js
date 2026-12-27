(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number.isFinite(Number(n)) ? new Intl.NumberFormat('es-MX').format(Number(n)) : '—';
  const setText = (id, value) => { const el = $(id); if (el) el.textContent = value; };
  const unavailable = 'No disponible';

  function renderSiniestros(data) {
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
