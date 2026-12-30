'use strict';

function decidirRespaldoWeb({ pregunta = '', respuesta = '', status = '' } = {}) {
  const normalizar = (texto) => String(texto || '')
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .toLowerCase();
  const p = normalizar(pregunta);
  const r = String(respuesta || '');
  const sinEvidencia = status === 'sin_fundamento' || /^No tengo eso cargado/i.test(r);
  const pideActualidad = /\\b(ultima|ultimo|reciente|actual|actualizacion|vigente|hoy|este ano|este mes|publicad[oa]|se publico|fecha de publicacion)\\b/.test(p);
  const pideFundamento = /\\b(fundamento|articulo|articulos|documento|documentos|instrumento|instrumentos|decreto|oficio|gaceta|fuente|fuentes|cita|citar)\\b/.test(p);
  const respuestaTieneCita = /\\b(art\\.?|articulo|decreto|gaceta|ppdu|programa municipal|plan parcial)\\s*(\\d+|municipal|de desarrollo)/i.test(r);
  const informativa = /[?¿]|\\b(que|como|cuando|donde|cuanto|cuantos|cual|explica|define|vigente|actualizacion|actual)\\b/i.test(p);
  return {
    sinEvidencia,
    requiereVerificacion: pideActualidad || (pideFundamento && !respuestaTieneCita),
    informativa,
    debeConsultarWeb: sinEvidencia || pideActualidad || (pideFundamento && !respuestaTieneCita)
  };
}

module.exports = { decidirRespaldoWeb };
