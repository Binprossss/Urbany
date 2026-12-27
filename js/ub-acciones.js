/* Botones y campos sin código dentro del HTML (la CSP ya no permite scripts escritos en la página).
   data-click / data-input / data-change / data-keypress nombran una función de la lista PERMITIDAS;
   data-args son sus argumentos en JSON ("$value", "$num" y "$el" se toman del elemento). */
(function () {
  'use strict';
  var PERMITIDAS = (
    'abrirModalExportarReporte ' +
    'activarHerramientaAB ' +
    'activarHerramientaPoligono ' +
    'actualizarCrucesPorSegundo ' +
    'actualizarFiltrosBanco ' +
    'aplicarRadioBuffer ' +
    'borrarChat ' +
    'calcularCosCus ' +
    'cambiarCapaBase ' +
    'cambiarSeccionPrincipal ' +
    'cambiarTabMobile ' +
    'cargarAreaPoligonoEnCalc ' +
    'cargarCoordenadasEnCalculadora ' +
    'centrarMunicipio ' +
    'cerrarModalExportarReporte ' +
    'cerrarYoloModal ' +
    'consultarPoligonoPredio ' +
    'consultarTramoAB ' +
    'consultarUbicacionDirecta ' +
    'copiarGeoJsonPoligono ' +
    'copiarMedicionAlChat ' +
    'descargarExcelDirecto ' +
    'deseleccionarTodoBanco ' +
    'detenerRespuestaUrbin ' +
    'ejecutarConsultaRapida ' +
    'eliminarAB ' +
    'eliminarPoligono ' +
    'eliminarRadio ' +
    'enviarAnalisisZonaBanco ' +
    'enviarCalculoAlChat ' +
    'filtrarArbolBanco ' +
    'filtrarTemasBanco ' +
    'invertirPuntosAB ' +
    'limpiarFiltrosBanco ' +
    'limpiarSeleccionBanco ' +
    'limpiarTextoBusquedaBanco ' +
    'onCheckboxInegiChange ' +
    'ordenarArbolBanco ' +
    'performSearch ' +
    'print ' +
    'quitarUbicacionSeleccionada ' +
    'resetCamara ' +
    'toggleAcordeonBanco ' +
    'toggleBancoIndicadores ' +
    'toggleCamara ' +
    'toggleCapaZonificacion ' +
    'toggleCrucesAnim ' +
    'toggleFullscreenModal ' +
    'toggleMobileMenu ' +
    'toggleOlmosModal ' +
    'toggleSearchModal ' +
    'toggleVozDictado ' +
    'ubConsultarUbicacion ' +
    'ubLimpiarMapa'
  ).split(' ');

  function ejecutar(el, tipo, e) {
    var nombre = el.getAttribute('data-' + tipo);
    if (!nombre || PERMITIDAS.indexOf(nombre) < 0 || typeof window[nombre] !== 'function') return;
    if (tipo === 'keypress' && el.getAttribute('data-tecla') && e.key !== el.getAttribute('data-tecla')) return;
    var args = [];
    try { args = JSON.parse(el.getAttribute('data-args') || '[]'); } catch (_) { return; }
    window[nombre].apply(window, args.map(function (a) {
      return a === '$value' ? el.value : a === '$num' ? Number(el.value) : a === '$el' ? el : a;
    }));
  }

  // Fase de captura: funciona también dentro de los globos del mapa, que detienen la propagación.
  ['click', 'input', 'change', 'keypress', 'keydown'].forEach(function (tipo) {
    document.addEventListener(tipo, function (e) {
      var el = e.target && e.target.closest ? e.target : null;
      if (!el) return;
      if (tipo === 'keydown') {
        if ((e.key === 'Enter' || e.key === ' ') && el.hasAttribute('data-activar')) { e.preventDefault(); el.click(); }
        return;
      }
      for (var n = el.closest('[data-' + tipo + ']'); n; n = n.parentElement && n.parentElement.closest('[data-' + tipo + ']')) ejecutar(n, tipo, e);
    }, true);
  });
})();
