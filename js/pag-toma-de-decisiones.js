// Límites del priorizador.
var MAX_PROYECTOS = 20;
var MAX_NOMBRE = 80;

// Cálculo de prioridad.
// Cada proyecto tiene 4 criterios, con un número del 1 al 5.
// Seguridad, beneficiados y facilidad: más es mejor.
// Costo: más es más caro, así que se invierte con (6 - costo).

// Suma los puntos de un proyecto: va de 4 a 20.
function puntos(p) {
  return p.seguridad + p.beneficiados + (6 - p.costo) + p.facilidad;
}

// Revisa un proyecto y devuelve el primer problema que encuentra.
// Si todo está bien, devuelve un texto vacío.
// "total" es cuántos proyectos hay ya en la lista.
function validar(p, total) {
  var item = p || {};
  // El nombre debe ser texto y no puede estar vacío (sin contar espacios).
  var nombre = typeof item.nombre === 'string' ? item.nombre.trim() : '';
  if (nombre === '') return 'Escribe el nombre del proyecto.';
  if (nombre.length > MAX_NOMBRE) return 'El nombre admite hasta 80 caracteres.';

  // Cada criterio debe ser un número entero del 1 al 5.
  var criterios = [item.seguridad, item.beneficiados, item.costo, item.facilidad];
  for (var i = 0; i < criterios.length; i++) {
    var v = criterios[i];
    if (!Number.isInteger(v) || v < 1 || v > 5) return 'Elige un valor del 1 al 5 en cada criterio.';
  }

  if (total >= MAX_PROYECTOS) return 'Puedes comparar hasta 20 proyectos.';
  return '';
}

// Devuelve una copia ordenada: más puntos primero.
// Si hay empate, gana el de más seguridad. Si sigue el empate,
// queda el que se capturó primero.
function ordenar(lista) {
  // Guardamos el orden original para usarlo como último desempate.
  var copia = lista.map(function (p, orden) {
    return { p: p, orden: orden };
  });
  copia.sort(function (a, b) {
    var pa = puntos(a.p);
    var pb = puntos(b.p);
    if (pa !== pb) return pb - pa;
    if (a.p.seguridad !== b.p.seguridad) return b.p.seguridad - a.p.seguridad;
    return a.orden - b.orden;
  });
  return copia.map(function (x) {
    return x.p;
  });
}

// Lee la lista guardada en localStorage (texto JSON).
// Si el texto está dañado, no es una lista o tiene datos inválidos,
// se descartan esos datos. Nunca devuelve más de 20 proyectos.
function leerLista(texto) {
  var datos;
  try {
    datos = JSON.parse(texto);
  } catch (e) {
    return [];
  }
  if (!Array.isArray(datos)) return [];

  var limpia = [];
  for (var i = 0; i < datos.length; i++) {
    var p = datos[i];
    if (validar(p, limpia.length) !== '') continue;
    // Guardamos solo los campos que usa la página.
    limpia.push({
      nombre: p.nombre.trim(),
      seguridad: p.seguridad,
      beneficiados: p.beneficiados,
      costo: p.costo,
      facilidad: p.facilidad
    });
  }
  return limpia;
}

function toggleMobileMenu() {
  var m = document.getElementById('mobile-nav-menu'), b = document.getElementById('mobile-nav-btn');
  if (!m) return;
  var oculto = m.classList.toggle('hidden');
  if (b) b.setAttribute('aria-expanded', oculto ? 'false' : 'true');
}

// ===== Pantalla: formulario, tabla, guardado y envío a URBIN =====
function iniciarPriorizador() {
  var CLAVE = 'ub_prioridades';
  var CRITERIOS = ['seguridad', 'beneficiados', 'costo', 'facilidad'];
  var form = document.getElementById('prioridad-form');
  if (!form) return;
  var campoNombre = document.getElementById('prioridad-nombre');
  var aviso = document.getElementById('prioridad-aviso');
  var vacia = document.getElementById('prioridad-vacia');
  var tabla = document.getElementById('prioridad-tabla');
  var filas = document.getElementById('prioridad-filas');
  var botonUrbin = document.getElementById('prioridad-urbin');

  // La lista se guarda en el orden en que se capturó.
  // Si el navegador bloquea localStorage, empieza vacía y vive solo en esta página.
  var lista = [];
  try {
    lista = leerLista(localStorage.getItem(CLAVE));
  } catch (e) {}

  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(lista));
    } catch (e) {}
  }

  // Crea una celda con texto. textContent nunca interpreta etiquetas HTML.
  function celda(fila, texto) {
    var td = document.createElement('td');
    td.textContent = texto;
    fila.appendChild(td);
    return td;
  }

  function quitar(p) {
    lista.splice(lista.indexOf(p), 1);
    aviso.textContent = '';
    guardar();
    dibujar();
  }

  // Vuelve a pintar la tabla y muestra u oculta lo que corresponda.
  function dibujar() {
    filas.textContent = '';
    ordenar(lista).forEach(function (p, i) {
      var fila = document.createElement('tr');
      celda(fila, i + 1);
      celda(fila, p.nombre);
      celda(fila, puntos(p));

      var boton = document.createElement('button');
      boton.type = 'button';
      boton.textContent = 'Quitar';
      boton.setAttribute('aria-label', 'Quitar ' + p.nombre);
      boton.addEventListener('click', function () { quitar(p); });
      celda(fila, '').appendChild(boton);

      filas.appendChild(fila);
    });
    var sinProyectos = lista.length === 0;
    vacia.hidden = !sinProyectos;
    tabla.hidden = sinProyectos;
    botonUrbin.hidden = sinProyectos;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var proyecto = { nombre: campoNombre.value.trim() };
    CRITERIOS.forEach(function (criterio) {
      var valor = document.getElementById('prioridad-' + criterio).value;
      // Number('') da 0: una lista sin elegir no debe contar como número.
      proyecto[criterio] = valor === '' ? NaN : Number(valor);
    });

    var error = validar(proyecto, lista.length);
    aviso.textContent = error;
    if (error) return;

    lista.push(proyecto);
    guardar();
    dibujar();
    form.reset();
  });

  // Manda a URBIN (en la portada) una pregunta sobre el primer lugar.
  botonUrbin.addEventListener('click', function () {
    var primero = ordenar(lista)[0];
    var dato = { q: '¿Qué norma debo revisar para este proyecto: ' + primero.nombre + '?' };
    try {
      sessionStorage.setItem('urbin_pregunta', JSON.stringify(dato));
    } catch (e) {}
    location.assign('index.html?urbin=1');
  });

  dibujar();
}

// En las pruebas de Node no hay "document", así que no se inicia la pantalla.
if (typeof document !== 'undefined') iniciarPriorizador();

// Permite probar las funciones con "node --test" sin cambiar nada en el navegador.
if (typeof module !== 'undefined') module.exports = { puntos, validar, ordenar, leerLista };
