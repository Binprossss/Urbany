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
  const corto = (iso) => aFecha(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  const periodo = (d) => d?.disponible ? `${corto(d.desde)} al ${corto(d.hasta)}` : 'Fuente no disponible';
  const mayor = (filas) => [...(filas || [])].filter(x => !/^(desconocido|sin datos)$/i.test(x.nombre)).sort(porTotal)[0];
  const contraAnterior = (actual, antes) => antes ? `${actual >= antes ? '+' : ''}${((actual - antes) / antes * 100).toFixed(1)} % vs. semana anterior` : '';

  // Primera gráfica: un renglón por día, de hoy hacia atrás, con las tres fuentes.
  function renderDiario(data) {
    const hoy = data?.hoy;
    if (!hoy) { $('diario').innerHTML = '<p class="text-sm text-gray-400">No fue posible consultar las fuentes.</p>'; return; }
    const dias = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(hoy) - i * 864e5).toISOString().slice(0, 10));
    const columnas = [['Siniestros', data.siniestros], ['Viajes MiBici', data.mibici], ['PM2.5 µg/m³', data.aire]].map(([titulo, fuente]) => {
      const valores = dias.map(d => (fuente?.porFecha || []).find(x => x.fecha === d)?.total ?? null);
      return { titulo, fuente, valores, max: Math.max(...valores.map(v => v || 0), 1) };
    });
    const celda = (c, i) => {
      const v = c.valores[i];
      if (v === null) return `<td class="text-gray-500">${c.fuente?.disponible ? 'Sin publicar' : 'No disponible'}</td>`;
      return `<td><strong class="font-mono">${fmt(v)}</strong><div class="bar-track mt-1"><div class="bar-fill" style="width:${(v / c.max * 100).toFixed(2)}%"></div></div></td>`;
    };
    $('diario').innerHTML = `<table class="tabla"><thead><tr><th>Día</th>${columnas.map(c => `<th>${c.titulo}</th>`).join('')}</tr></thead><tbody>${dias.map((d, i) => `<tr><th scope="row">${i ? dia(d) : 'Hoy, ' + dia(d)}</th>${columnas.map(c => celda(c, i)).join('')}</tr>`).join('')}</tbody></table>`;
  }

  // Lo principal de cada fuente, en pocas líneas y con la fecha de sus datos.
  function renderResumen(data) {
    const s = data?.siniestros, m = data?.mibici, a = data?.aire;
    const tarjeta = (titulo, d, cifra, lineas) => `<article class="metric"><p class="metric-label">${titulo}</p><p class="metric-value mt-2">${d?.disponible ? cifra : unavailable}</p><p class="text-xs font-bold text-gray-700 mt-1">${periodo(d)}</p>${d?.disponible ? `<ul class="text-xs text-gray-600 mt-2 space-y-1">${lineas.filter(Boolean).map(l => `<li>${escapar(l)}</li>`).join('')}</ul>` : ''}</article>`;
    const linea = (etiqueta, filas) => { const x = mayor(filas); return x ? `${etiqueta}: ${x.nombre} (${fmt(x.total)})` : ''; };
    const t = data?.transporte;
    const tarjetaTransporte = `<article class="metric"><p class="metric-label">Camiones y trenes</p><p class="metric-value mt-2">${t?.disponible ? fmt(t.total) + ' M' : unavailable}</p>${t?.disponible ? `<p class="text-xs font-bold text-gray-700 mt-1">Pasajeros en ${t.mes} (dato mensual)</p><ul class="text-xs text-gray-600 mt-2 space-y-1">${[`${fmt(t.totalAnterior)} M en ${t.mesAnterior}`, ...t.sistemas.slice(0, 3).map(x => `${x.nombre}: ${fmt(x.total)} M`)].map(l => `<li>${escapar(l)}</li>`).join('')}</ul>` : ''}</article>`;
    $('resumen').innerHTML = [
      tarjetaTransporte,
      tarjeta('Siniestros viales', s, fmt(s?.siniestros), s?.disponible ? [`${fmt(s.lesionados)} personas lesionadas y ${fmt(s.fallecidos)} fallecidas`, contraAnterior(s.siniestros, s.semanaAnterior), linea('Municipio', s.porMunicipio), linea('Tipo', s.porTipo), linea('Usuario', s.porUsuario), linea('Horario', s.porHora), linea('Edad', s.porEdad), linea('Sexo', s.porSexo)] : []),
      tarjeta('Viajes en MiBici', m, fmt(m?.viajes), m?.disponible ? [contraAnterior(m.viajes, m.semanaAnterior), linea('Estación', m.estaciones), linea('Hora', m.porHora)] : []),
      tarjeta('Aire: PM2.5 promedio', a, a?.disponible ? `${fmt(a.promedio.pm2_5)} µg/m³` : '', a?.disponible ? [`PM10: ${fmt(a.promedio.pm10)} µg/m³`, `Ozono: ${fmt(a.promedio.ozone)} µg/m³`, `NO₂: ${fmt(a.promedio.nitrogen_dioxide)} µg/m³`, 'Estimación de modelo, no de estaciones'] : [])
    ].join('');
  }

  // Todas las tablas, detrás de una sola flecha.
  function renderTablas(data) {
    const tabla = (titulo, d, filas, orden, conMuertes) => {
      const lista = [...(filas || [])].sort(orden);
      if (!lista.length) return '';
      return `<div class="min-w-0"><h3 class="font-bold">${titulo}</h3><p class="text-xs text-gray-400 mb-2">${periodo(d)}</p><table class="tabla"><thead><tr><th>Concepto</th><th>Total</th>${conMuertes ? '<th>Fallecidas</th>' : ''}</tr></thead><tbody>${lista.map(x => `<tr><th scope="row">${escapar(x.nombre)}</th><td class="font-mono">${fmt(x.total)}</td>${conMuertes ? `<td class="font-mono">${fmt(x.fallecidos)}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
    };
    const s = data?.siniestros, m = data?.mibici;
    const t = data?.transporte;
    const millones = (n) => n === null ? '—' : fmt(n);
    const transporte = t?.disponible ? `<div class="min-w-0 lg:col-span-2"><h3 class="font-bold">Camiones y trenes: millones de pasajeros</h3><p class="text-xs text-gray-400 mb-2">Dato mensual de INEGI, publicado el ${t.publicado}. No incluye las rutas de camión convencionales.</p><table class="tabla"><thead><tr><th>Sistema</th><th>${t.mes}</th><th>${t.mesAnterior}</th></tr></thead><tbody>${t.sistemas.map(x => `<tr><th scope="row">${escapar(x.nombre)}</th><td class="font-mono">${millones(x.total)}</td><td class="font-mono">${millones(x.anterior)}</td></tr>`).join('')}</tbody></table></div>` : '';
    $('tablas').innerHTML = [
      transporte,
      tabla('Personas por tipo de usuario', s, s?.porUsuario, porTotal, true),
      tabla('Siniestros por municipio', s, s?.porMunicipio, porTotal),
      tabla('Siniestros por tipo', s, s?.porTipo, porTotal),
      tabla('Siniestros por horario', s, s?.porHora, porNombre),
      tabla('Personas por edad', s, s?.porEdad, porNombre, true),
      tabla('Personas por sexo', s, s?.porSexo, porTotal, true),
      tabla('Estaciones MiBici más usadas', m, m?.estaciones, porTotal),
      tabla('Viajes MiBici por hora', m, m?.porHora, porNombre)
    ].join('');
  }

  function render(data) {
    renderDiario(data);
    renderResumen(data);
    renderTablas(data);
    return [data?.siniestros, data?.mibici, data?.aire].filter(d => d?.disponible).length;
  }

  window.toggleMobileMenu = function () {
    const menu = $('mobile-nav-menu'), button = $('mobile-nav-btn');
    if (!menu) return;
    const hidden = menu.classList.toggle('hidden');
    if (button) button.setAttribute('aria-expanded', hidden ? 'false' : 'true');
  };

  async function cargarEstadisticas() {
    const btn = $('btn-refresh');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Consultando'; }
    setText('api-status', 'Consultando fuentes oficiales…');
    try {
      const response = await fetch('/api/ub-estadisticas', { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const listas = render(data);
      const dot = document.querySelector('.status-dot');
      if (dot) dot.className = `status-dot ${listas ? 'ok' : 'bad'}`;
      setText('api-status', listas === 3 ? 'Fuentes conectadas' : `${listas} de 3 fuentes disponibles`);
      const stamp = data.actualizado ? new Date(data.actualizado) : new Date();
      setText('last-updated', stamp.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }));
    } catch (error) {
      render(null);
      const dot = document.querySelector('.status-dot');
      if (dot) dot.className = 'status-dot bad';
      setText('api-status', 'No se pudo conectar');
      setText('last-updated', 'Sin conexión');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-rotate-right mr-2"></i>Actualizar'; }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    $('btn-refresh')?.addEventListener('click', cargarEstadisticas);
    cargarEstadisticas();
  });
})();
