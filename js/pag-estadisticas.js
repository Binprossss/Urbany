// Página de Estadísticas: pide los datos a /api/ub-estadisticas y los dibuja.

// ----- Ayudas -----

function elemento(id) {
  return document.getElementById(id);
}

function escribir(id, texto) {
  elemento(id).textContent = texto;
}

// 1234567 se muestra como 1,234,567. Si no es un número, se muestra una raya.
function numero(valor) {
  if (!Number.isFinite(Number(valor))) return '—';
  return new Intl.NumberFormat('es-MX').format(Number(valor));
}

// Evita que un texto de las fuentes se interprete como HTML.
function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, function (letra) {
    return '&#' + letra.charCodeAt(0) + ';';
  });
}

// Recibe una fecha como 2026-12-27 y la escribe en español.
function fecha(texto, formato) {
  return new Date(texto + 'T12:00:00').toLocaleDateString('es-MX', formato);
}

function periodo(fuente) {
  if (!fuente || !fuente.disponible) return 'Fuente no disponible';
  const formato = { day: 'numeric', month: 'short', year: 'numeric' };
  return fecha(fuente.desde, formato) + ' al ' + fecha(fuente.hasta, formato);
}

// De mayor a menor total.
function porTotal(a, b) {
  return b.total - a.total;
}

// Por nombre, respetando los números (08:00 antes que 10:00).
function porNombre(a, b) {
  return a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
}

// ----- Últimos 7 días -----

function bloqueDiario(titulo, columna, fuente, hoy) {
  let dias = [];
  if (fuente && fuente.disponible) dias = fuente.porFecha.slice().reverse(); // el más reciente primero

  let maximo = 1;
  for (const dia of dias) {
    if (dia.total > maximo) maximo = dia.total;
  }

  let filas = '';
  for (const dia of dias) {
    let nombre = fecha(dia.fecha, { weekday: 'short', day: 'numeric', month: 'short' });
    if (dia.fecha === hoy) nombre = 'Hoy, ' + nombre;

    let celda = '—';
    if (dia.total !== null) {
      const ancho = (dia.total / maximo * 100).toFixed(2);
      celda = '<strong class="font-mono">' + numero(dia.total) + '</strong>' +
        '<div class="bar-track mt-1"><div class="bar-fill" style="width:' + ancho + '%"></div></div>';
    }
    filas += '<tr><th scope="row">' + nombre + '</th><td>' + celda + '</td></tr>';
  }

  let tabla = '<p class="text-sm text-gray-400">No disponible</p>';
  if (filas) {
    tabla = '<table class="tabla"><thead><tr><th>Día</th><th>' + columna + '</th></tr></thead><tbody>' + filas + '</tbody></table>';
  }

  return '<div class="min-w-0"><h3 class="font-bold">' + titulo + '</h3>' +
    '<p class="text-xs text-gray-400 mb-2">' + periodo(fuente) + '</p>' + tabla + '</div>';
}

function dibujarDiario(datos) {
  if (!datos) {
    elemento('diario').innerHTML = '<p class="text-sm text-gray-400">No fue posible consultar las fuentes.</p>';
    return;
  }
  elemento('diario').innerHTML = '<div class="grid grid-cols-1 md:grid-cols-3 gap-6">' +
    bloqueDiario('Siniestros viales', 'Total', datos.siniestros, datos.hoy) +
    bloqueDiario('Viajes en MiBici', 'Total', datos.mibici, datos.hoy) +
    bloqueDiario('Aire: PM2.5', 'µg/m³', datos.aire, datos.hoy) +
    '</div>';
}

// ----- Resumen -----

// El renglón más alto de una lista, sin contar los "Desconocido" ni "Sin datos".
function lineaPrincipal(etiqueta, filas) {
  const conocidas = (filas || []).filter(function (fila) {
    return !/^(desconocido|sin datos)$/i.test(fila.nombre);
  });
  if (conocidas.length === 0) return '';
  conocidas.sort(porTotal);
  return etiqueta + ': ' + conocidas[0].nombre + ' (' + numero(conocidas[0].total) + ')';
}

function comparar(actual, anterior) {
  if (!anterior) return '';
  const signo = actual >= anterior ? '+' : '';
  return signo + ((actual - anterior) / anterior * 100).toFixed(1) + ' % vs. semana anterior';
}

function tarjeta(titulo, cifra, fechas, lineas) {
  let lista = '';
  for (const linea of lineas) {
    if (linea) lista += '<li>' + escapar(linea) + '</li>';
  }
  if (lista) lista = '<ul class="text-xs text-gray-600 mt-2 space-y-1">' + lista + '</ul>';

  let subtitulo = '';
  if (fechas) subtitulo = '<p class="text-xs font-bold text-gray-700 mt-1">' + fechas + '</p>';

  return '<article class="metric"><p class="metric-label">' + titulo + '</p>' +
    '<p class="metric-value mt-2">' + cifra + '</p>' + subtitulo + lista + '</article>';
}

function tarjetaTransporte(transporte) {
  if (!transporte || !transporte.disponible) return tarjeta('Camiones y trenes', 'No disponible', '', []);

  const lineas = [numero(transporte.totalAnterior) + ' M en ' + transporte.mesAnterior];
  for (const sistema of transporte.sistemas.slice(0, 3)) {
    lineas.push(sistema.nombre + ': ' + numero(sistema.total) + ' M');
  }
  return tarjeta('Camiones y trenes', numero(transporte.total) + ' M',
    'Pasajeros en ' + transporte.mes + ' (dato mensual)', lineas);
}

function tarjetaSiniestros(s) {
  if (!s || !s.disponible) return tarjeta('Siniestros viales', 'No disponible', periodo(s), []);

  return tarjeta('Siniestros viales', numero(s.siniestros), periodo(s), [
    numero(s.lesionados) + ' personas lesionadas y ' + numero(s.fallecidos) + ' fallecidas',
    comparar(s.siniestros, s.semanaAnterior),
    lineaPrincipal('Municipio', s.porMunicipio),
    lineaPrincipal('Tipo', s.porTipo),
    lineaPrincipal('Usuario', s.porUsuario),
    lineaPrincipal('Horario', s.porHora),
    lineaPrincipal('Edad', s.porEdad),
    lineaPrincipal('Sexo', s.porSexo)
  ]);
}

function tarjetaMibici(m) {
  if (!m || !m.disponible) return tarjeta('Viajes en MiBici', 'No disponible', periodo(m), []);

  return tarjeta('Viajes en MiBici', numero(m.viajes), periodo(m), [
    comparar(m.viajes, m.semanaAnterior),
    lineaPrincipal('Estación', m.estaciones),
    lineaPrincipal('Hora', m.porHora)
  ]);
}

function tarjetaAire(a) {
  if (!a || !a.disponible) return tarjeta('Aire: PM2.5 promedio', 'No disponible', periodo(a), []);

  return tarjeta('Aire: PM2.5 promedio', numero(a.promedio.pm2_5) + ' µg/m³', periodo(a), [
    'PM10: ' + numero(a.promedio.pm10) + ' µg/m³',
    'Ozono: ' + numero(a.promedio.ozone) + ' µg/m³',
    'NO₂: ' + numero(a.promedio.nitrogen_dioxide) + ' µg/m³',
    'Estimación de modelo, no de estaciones'
  ]);
}

function dibujarResumen(datos) {
  const d = datos || {};
  elemento('resumen').innerHTML =
    tarjetaTransporte(d.transporte) +
    tarjetaSiniestros(d.siniestros) +
    tarjetaMibici(d.mibici) +
    tarjetaAire(d.aire);
}

// ----- Todas las tablas -----

function tablaConteo(titulo, fuente, filas, orden, conFallecidas) {
  if (!filas || filas.length === 0) return '';

  let renglones = '';
  for (const fila of filas.slice().sort(orden)) {
    renglones += '<tr><th scope="row">' + escapar(fila.nombre) + '</th>' +
      '<td class="font-mono">' + numero(fila.total) + '</td>';
    if (conFallecidas) renglones += '<td class="font-mono">' + numero(fila.fallecidos) + '</td>';
    renglones += '</tr>';
  }

  const extra = conFallecidas ? '<th>Fallecidas</th>' : '';
  return '<div class="min-w-0"><h3 class="font-bold">' + titulo + '</h3>' +
    '<p class="text-xs text-gray-400 mb-2">' + periodo(fuente) + '</p>' +
    '<table class="tabla"><thead><tr><th>Concepto</th><th>Total</th>' + extra + '</tr></thead>' +
    '<tbody>' + renglones + '</tbody></table></div>';
}

function tablaTransporte(transporte) {
  if (!transporte || !transporte.disponible) return '';

  let renglones = '';
  for (const sistema of transporte.sistemas) {
    renglones += '<tr><th scope="row">' + escapar(sistema.nombre) + '</th>' +
      '<td class="font-mono">' + (sistema.total === null ? '—' : numero(sistema.total)) + '</td>' +
      '<td class="font-mono">' + (sistema.anterior === null ? '—' : numero(sistema.anterior)) + '</td></tr>';
  }

  return '<div class="min-w-0"><h3 class="font-bold">Camiones y trenes: millones de pasajeros</h3>' +
    '<p class="text-xs text-gray-400 mb-2">Dato mensual de INEGI, publicado el ' + transporte.publicado +
    '. No incluye las rutas de camión convencionales.</p>' +
    '<table class="tabla"><thead><tr><th>Sistema</th><th>' + transporte.mes + '</th><th>' + transporte.mesAnterior + '</th></tr></thead>' +
    '<tbody>' + renglones + '</tbody></table></div>';
}

function dibujarTablas(datos) {
  const d = datos || {};
  const s = d.siniestros || {};
  const m = d.mibici || {};

  elemento('tablas').innerHTML =
    tablaTransporte(d.transporte) +
    tablaConteo('Personas por tipo de usuario', s, s.porUsuario, porTotal, true) +
    tablaConteo('Siniestros por municipio', s, s.porMunicipio, porTotal) +
    tablaConteo('Siniestros por tipo', s, s.porTipo, porTotal) +
    tablaConteo('Siniestros por horario', s, s.porHora, porNombre) +
    tablaConteo('Personas por edad', s, s.porEdad, porNombre, true) +
    tablaConteo('Personas por sexo', s, s.porSexo, porTotal, true) +
    tablaConteo('Estaciones MiBici más usadas', m, m.estaciones, porTotal) +
    tablaConteo('Viajes MiBici por hora', m, m.porHora, porNombre);
}

// ----- Carga -----

function dibujarTodo(datos) {
  dibujarDiario(datos);
  dibujarResumen(datos);
  dibujarTablas(datos);
}

function mostrarEstado(color, texto) {
  document.querySelector('.status-dot').className = 'status-dot ' + color;
  escribir('api-status', texto);
}

async function cargarEstadisticas() {
  const boton = elemento('btn-refresh');
  boton.disabled = true;
  boton.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Consultando';
  escribir('api-status', 'Consultando fuentes oficiales…');

  try {
    const respuesta = await fetch('/api/ub-estadisticas', { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
    const datos = await respuesta.json();
    dibujarTodo(datos);

    const disponibles = [datos.siniestros, datos.mibici, datos.aire].filter(function (fuente) {
      return fuente && fuente.disponible;
    }).length;
    mostrarEstado(disponibles > 0 ? 'ok' : 'bad',
      disponibles === 3 ? 'Fuentes conectadas' : disponibles + ' de 3 fuentes disponibles');

    const cuando = datos.actualizado ? new Date(datos.actualizado) : new Date();
    escribir('last-updated', cuando.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }));
  } catch (error) {
    dibujarTodo(null);
    mostrarEstado('bad', 'No se pudo conectar');
    escribir('last-updated', 'Sin conexión');
  }

  boton.disabled = false;
  boton.innerHTML = '<i class="fas fa-rotate-right mr-2"></i>Actualizar';
}

// El botón del menú en celular lo llama por su nombre (data-click en el HTML).
window.toggleMobileMenu = function () {
  const oculto = elemento('mobile-nav-menu').classList.toggle('hidden');
  elemento('mobile-nav-btn').setAttribute('aria-expanded', oculto ? 'false' : 'true');
};

elemento('btn-refresh').addEventListener('click', cargarEstadisticas);
cargarEstadisticas();
