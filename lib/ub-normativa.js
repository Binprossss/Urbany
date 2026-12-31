'use strict';
const { buscarMapas, pideMapa, bloqueMapas } = require('./ub-mapas');
// Normativa: forma de conversar de URBIN y motor de búsqueda en los PDF.

// ===================== Conversación =====================
const conversacion = (() => {
/* Capa conversacional de URBIN: cómo se habla con la persona, no qué se busca en los PDF.
   - Memoria entre preguntas (la guarda el navegador y la manda en cada consulta; el servidor no guarda nada).
   - Intenciones sencillas: saludo, "no entendí", "más detalle", "ejemplo", "sí", "no", "olvida todo".
   - Guía en lenguaje cotidiano por tema (resumen, lo que más importa, ejemplo, qué dato falta pedir).
   - Siglas explicadas la primera vez que aparecen. */

const norm = (t) => String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const palabras = (t) => norm(t).match(/[a-z0-9ñ]+/g) || [];

// ------------------------------------------------------------------ guía por tema (lenguaje cotidiano)

const GUIA = {
  peatonal: {
    resumen: 'Una buena banqueta es la que puedes recorrer sin obstáculos, sin escalones y con cruces seguros.',
    importa: [
      'Que haya una franja libre para caminar, sin postes, puestos ni autos encima.',
      'Que en las esquinas haya rampa para sillas de ruedas, carriolas y bastones.',
      'Que los cruces den tiempo suficiente para pasar y tengan buena iluminación.'],
    ejemplo: 'Si un poste queda justo en medio de la banqueta, una persona en silla de ruedas no puede pasar. Por eso el poste va en la orilla, fuera de la franja por donde se camina.',
    pregunta: '¿Es para un proyecto tuyo (una obra o un negocio) o quieres saber qué puedes pedir en tu calle?',
    datos: [],
    sugerencias: ['¿Cómo deben ser las rampas?', '¿Qué pide la norma para ciclovías?'],
  },
  rampas: {
    resumen: 'Una rampa buena es suave, ancha y segura: que una persona en silla de ruedas, con carriola o con bastón pueda subir sin ayuda.',
    importa: [
      'Poca inclinación: hasta 6 % en las rampas de acceso a un edificio y hasta 10 % en las rampas de las esquinas.',
      'Ancho: al menos 1 metro libre entre pasamanos en accesos a edificios (Reglamento, Art. 248). En rampas exteriores la norma de accesibilidad acepta desde 0.90 m, con pendiente de hasta 10 % (Art. 28).',
      'Pasamanos a los lados y piso firme que no resbale, con una textura distinta antes de la rampa para avisar a personas con discapacidad visual.'],
    ejemplo: 'En una esquina, la guarnición mide hasta 15 cm de alto; con una pendiente de 10 %, la rampa necesita unos 1.5 metros de largo para salvarla.',
    pregunta: '¿La rampa es para un edificio, para una banqueta o para la entrada de una casa?',
    datos: [],
    sugerencias: ['¿Cómo deben ser las banquetas?', '¿Cuántos cajones para personas con discapacidad necesito?'],
  },
  accesibilidad: {
    resumen: 'Accesibilidad significa que cualquier persona, con o sin discapacidad, pueda llegar y usar un lugar sin ayuda.',
    importa: [
      'Una ruta continua desde la calle hasta la puerta, sin escalones ni desniveles bruscos.',
      'Rampas con piso antiderrapante y pendiente suave.',
      'Cajones de estacionamiento reservados cerca de la entrada.'],
    ejemplo: 'Un local con un escalón en la puerta necesita una rampa para que alguien en silla de ruedas pueda entrar igual que los demás.',
    pregunta: '¿Hablas de un edificio nuevo, de uno que ya existe y quieres adaptar, o de un espacio público?',
    datos: ['tipo'],
    sugerencias: ['¿Cuántos cajones para personas con discapacidad necesito?', '¿Cómo deben ser las rampas?'],
  },
  ciclista: {
    resumen: 'Una ciclovía funciona cuando forma una red continua y protege a quien va en bici donde hay más riesgo: las intersecciones.',
    importa: [
      'Que se conecte con otras ciclovías; si termina de golpe casi no sirve.',
      'Que tenga más separación física mientras más rápido circulen los autos.',
      'Que haya dónde dejar la bici de forma segura en destinos y paradas.'],
    ejemplo: 'En una avenida rápida conviene una ciclovía con barrera física; en una calle tranquila puede bastar con un carril pintado.',
    pregunta: '¿Te interesa una calle en particular o quieres saber qué pide la ley para ciclistas en general?',
    datos: [],
    sugerencias: ['¿Qué pide la norma sobre seguridad vial?', '¿Cómo deben ser las banquetas?'],
  },
  transporte: {
    resumen: 'Las paradas de transporte público deben ser seguras, cómodas y fáciles de alcanzar a pie para todas las personas.',
    importa: [
      'Una parada con techo, banca, luz e información de rutas.',
      'Banquetas continuas y cruces seguros para llegar a ella.',
      'Prioridad al transporte público donde pasan muchas unidades.'],
    ejemplo: 'Una parada sin banqueta que llegue a ella obliga a caminar por el arroyo vial, algo peligroso sobre todo para adultos mayores.',
    pregunta: '¿Te interesa una parada o ruta en concreto, o el diseño de una nueva?',
    datos: [],
    sugerencias: ['¿Cómo deben ser las banquetas?', '¿Qué pide la norma sobre seguridad vial?'],
  },
  estacionamiento: {
    resumen: 'La cantidad de cajones de estacionamiento que te piden depende del tipo de uso y de los metros cuadrados del proyecto.',
    importa: [
      'Cada uso (casa, comercio, oficinas) tiene su propia cuenta en la tabla del reglamento.',
      'Se deben incluir cajones para personas con discapacidad y espacio para bicicletas y motos.',
      'Las entradas y salidas no deben invadir la banqueta.'],
    ejemplo: 'Un local comercial y una casa no necesitan lo mismo: el reglamento da el número de cajones según el giro y la superficie.',
    pregunta: '¿Es para un proyecto nuevo o para uno que ya existe?',
    datos: ['tipo', 'm2', 'municipio'],
    sugerencias: ['¿Cuántos cajones para personas con discapacidad necesito?', '¿Qué puedo construir en mi terreno?'],
  },
  zonificacion: {
    resumen: 'La zonificación dice qué puedes hacer en un terreno: si se permite vivienda, comercio o industria, y qué tan grande puedes construir.',
    importa: [
      'Cada terreno tiene una clave de zona (por ejemplo, comercio vecinal o habitacional).',
      'Con esa clave se revisa si tu uso está permitido, condicionado o prohibido.',
      'La zona también limita cuánto puedes construir y qué altura puedes alcanzar.'],
    ejemplo: 'En una zona habitacional puede no estar permitido abrir una fábrica, aunque el terreno sea tuyo.',
    pregunta: '¿Qué quieres hacer en el terreno?',
    datos: ['ubicacion', 'tipo', 'municipio'],
    sugerencias: ['¿Qué es el COS y el CUS?', '¿Cuántos cajones de estacionamiento necesito?'],
  },
  seguridad: {
    resumen: 'Una calle segura se diseña para que los autos vayan despacio donde hay personas caminando o en bici.',
    importa: [
      'A menor velocidad, menos accidentes graves.',
      'Cruces elevados, esquinas cerradas y buena señalización.',
      'Prioridad en los cruces cercanos a escuelas y hospitales.'],
    ejemplo: 'Un cruce elevado frente a una escuela obliga a bajar la velocidad justo donde cruzan los niños.',
    pregunta: '¿Te preocupa un cruce o una calle en particular?',
    datos: [],
    sugerencias: ['¿Cómo deben ser las banquetas?', '¿Qué pide la norma para ciclovías?'],
  },
  cesiones: {
    resumen: 'Las áreas de cesión son terrenos que quien urbaniza debe entregar al municipio para parques, escuelas, calles u otros servicios.',
    importa: [
      'Cuánto se cede depende de la superficie y del tipo de proyecto.',
      'Ese terreno debe entregarse ya urbanizado, listo para usarse.',
      'Los números exactos están en el Código Urbano; abajo te dejo el artículo.'],
    ejemplo: 'Si divides un terreno grande en lotes, una parte debe quedar como parque o equipamiento para el barrio.',
    pregunta: '¿Estás pensando en dividir un terreno o en un proyecto ya autorizado?',
    datos: ['tipo', 'm2', 'municipio'],
    sugerencias: ['¿Qué dice la norma sobre zonificación?', '¿Qué obras de urbanización me piden?'],
  },
};


// ------------------------------------------------------------------ casos concretos (cifras de los PDF indexados)
// Cada tema trae ejemplos con números para que la respuesta sirva sin investigar nada más.
const CASOS = {
  estacionamiento: {
    titulo: 'Cuántos cajones piden según lo que vayas a hacer',
    lineas: [
      'Casa: depende de la zona, por vivienda. 4 cajones en densidad mínima (H1), 3 en baja (H2), 2 en media (H3) y 1 en alta (H4).',
      'Restaurante, bar, cine o salón de baile: 1 cajón por cada 7.5 m2 construidos.',
      'Salón de eventos o cafetería con internet: 1 por cada 15 m2.',
      'Ferretería o tlapalería: 1 por cada 50 m2.',
      'Industria ligera, taller de herrería o servicios regionales: 1 por cada 150 m2.',
      'Personas con discapacidad: 1 cajón por cada 25 totales o menos (Art. 36 de la norma de accesibilidad).',
      'Si en el mismo predio hay varios giros, las demandas se suman. Y si el ingreso promedio de la zona es menor a 3.1 salarios mínimos, se aplica el 70 % del valor de la tabla.',
    ],
  },
  zonificacion: {
    titulo: 'Qué suele permitir cada zona habitacional (casa sola)',
    lineas: [
      'Cómo leerlo: el COS dice qué parte del lote puedes ocupar (0.6 = 60 %) y el CUS cuánto puedes construir en total (1.2 = 1.2 veces el lote).',
      'H1, densidad mínima: lote desde 600 m2, COS 0.4 y CUS 0.8.',
      'H2, densidad baja: lote desde 300 m2, COS 0.6 y CUS 1.2.',
      'H3, densidad media: lote desde 140 m2, COS 0.7 y CUS 1.4.',
      'H4, densidad alta: lote desde 90 m2, COS 0.8 y CUS 1.6.',
      'La altura no es un número fijo: es la que resulte de aplicar el COS y el CUS al lote.',
      'Comercio vecinal (CV1 a CV4): COS de 0.4 a 0.8 y CUS de 0.8 a 1.6, de menos a más intenso.',
    ],
    nota: 'Con la ubicación en el mapa te digo cuál de estas zonas te toca.',
  },
  cesiones: {
    titulo: 'Cuánto hay que ceder y qué se puede cambiar',
    lineas: [
      'En zonas habitacionales (H1 a H4) se cede el 15 % de la superficie bruta del proyecto al ayuntamiento (Art. 136).',
      'En densidad alta (H4) la cesión debe quedar dentro del mismo proyecto; no se puede mandar a otro lado.',
      'Se puede permutar solo una parte de lo destinado a equipamiento, y no más del 20 % de la cesión (Art. 177 del Código Urbano).',
      'Lo cedido para vialidades no se puede permutar.',
    ],
  },
  peatonal: {
    titulo: 'Medidas que conviene tener a la mano',
    lineas: [
      'Paso libre de obstáculos: al menos 0.90 m de ancho y 2.10 m de alto.',
      'Si hay un desnivel en la banqueta: el tramo debe medir al menos 0.90 m desde la guarnición.',
      'Cruces de calle: 1.20 m libres como mínimo; los camellones se cortan a nivel para que se pueda pasar.',
      'Las entradas de coches se compensan con rampa para no romper la banqueta.',
    ],
  },
  transporte: {
    titulo: 'Cuánto espacio necesita una parada de autobús',
    lineas: [
      'Parada antes del cruce: 30 m libres para un autobús de 12 m.',
      'Parada después del cruce: 25 m (o 40 m si el autobús gira a la derecha en esa esquina).',
      'Parada a media cuadra: 45 m.',
      'Por cada autobús más que coincida en la parada se suman 13.5 m, y todo ese tramo debe estar libre de autos estacionados (Reglamento de Zonificación, Art. 353).',
    ],
  },
  ciclista: {
    titulo: 'Lo que dice la ley sobre bicis y ciclovías',
    lineas: [
      'Una ciclovía se separa físicamente de los autos y de las personas a pie; no es solo una línea pintada.',
      'Cuenta como persona ciclista quien usa una bici asistida con motor eléctrico de hasta 25 km/h.',
      'Un menor de 12 años en un vehículo no motorizado se considera peatón.',
      'La red de ciclovías debe tener señalética que marque cruces, velocidades y sentido (Ley de Movilidad, Art. 166).',
    ],
  },
  seguridad: {
    titulo: 'Reglas que ya existen para moverse con seguridad',
    lineas: [
      'Bicis, scooters y similares de hasta 25 a 30 km/h no deben circular sobre las banquetas: hay que bajarse y caminarlos (Ley de Movilidad, Art. 121).',
      'Las bicis asistidas y monopatines de hasta 25 km/h no necesitan registro de vehículo.',
      'La seguridad vial abarca normas, políticas y acciones para prevenir siniestros de tránsito (Art. 8).',
    ],
  },
  accesibilidad: {
    titulo: 'Medidas de accesibilidad que se piden a menudo',
    lineas: [
      'Rampas: ancho mínimo de 1 m, pendiente de hasta 6 % y pasamanos a ambos lados.',
      'Cajones para personas con discapacidad: 1 por cada 25 totales o menos.',
      'Contactos entre 0.40 y 0.60 m de altura; apagadores entre 0.40 y 1.40 m.',
      'Restaurantes: mesas de hasta 0.80 m de altura, 0.90 m libres entre mesas y espacio de 0.80 m para quien va en silla de ruedas.',
    ],
  },
};

/** Líneas extra con las cuentas de la propia persona (solo si ya contó sus datos). */
function casosPersonales(temaId, mem) {
  const m2 = mem.m2; const out = [];
  const f = (n) => (Math.round(n * 10) / 10).toLocaleString('es-MX');
  if (temaId === 'estacionamiento' && m2) {
    if (mem.tipo === 'local comercial') out.push(`Tu local de ${f(m2)} m2: si es restaurante, unos ${Math.ceil(m2 / 7.5)} cajones; si es ferretería, unos ${Math.ceil(m2 / 50)}.`);
    else if (mem.tipo === 'oficinas' || mem.tipo === 'bodega o industria') out.push(`Con ${f(m2)} m2 construidos, a 1 cajón por cada 150 m2 (caso de servicios regionales e industria ligera) serían unos ${Math.ceil(m2 / 150)}.`);
  }
  if (temaId === 'estacionamiento' && mem.tipo === 'casa o vivienda') out.push('Tu casa: entre 1 y 4 cajones según la zona. Si es de densidad media, que es lo más común, son 2.');
  if (temaId === 'zonificacion' && m2) {
    out.push(`Con tu terreno de ${f(m2)} m2 (si cumple el lote mínimo): en H2 ocupas hasta ${f(m2 * 0.6)} m2 y construyes hasta ${f(m2 * 1.2)} m2; en H3, ${f(m2 * 0.7)} y ${f(m2 * 1.4)}; en H4, ${f(m2 * 0.8)} y ${f(m2 * 1.6)}.`);
  }
  if (temaId === 'cesiones' && m2) out.push(`En un proyecto habitacional de ${f(m2)} m2 brutos, el 15 % serían ${f(m2 * 0.15)} m2 de cesión.`);
  return out;
}

function casos(temaId, mem) {
  const c = CASOS[temaId]; if (!c) return null;
  if (temaId === 'zonificacion' && mem && Array.isArray(mem.glos)) for (const x of ['COS', 'CUS']) if (!mem.glos.includes(x)) mem.glos.push(x); // ya se explican en la propia lista
  return { titulo: c.titulo, lineas: [...casosPersonales(temaId, mem || {}), ...c.lineas], nota: c.nota || '' };
}

const MENU = [
  '¿Qué puedo construir en mi terreno?',
  '¿Cómo deben ser las banquetas?',
  '¿Cuántos cajones de estacionamiento necesito?',
  '¿Qué pide la norma para rampas y accesibilidad?',
];

const PREGUNTAS_DATO = {
  ubicacion: '¿Puedes marcar tu terreno en el mapa, o darme su latitud y longitud? Así te digo en qué zona está.',
  tipo: '¿Qué quieres hacer: una casa, un local, un edificio o un fraccionamiento?',
  municipio: '¿En qué municipio está?',
  m2: '¿Cuántos metros cuadrados tiene, más o menos?',
};

const CIERRES = [
  '¿Necesitas alguna otra información además de esto?',
  '¿Te quedó alguna duda o quieres que lo vea desde otro ángulo?',
  '¿Hay algo más que quieras saber sobre este tema?',
];

// ------------------------------------------------------------------------------- datos de la persona

const MUNICIPIOS = [
  ['guadalajara', 'Guadalajara'], ['zapopan', 'Zapopan'], ['tlaquepaque', 'San Pedro Tlaquepaque'], ['tonala', 'Tonalá'],
  ['tlajomulco', 'Tlajomulco de Zúñiga'], ['el salto', 'El Salto'], ['juanacatlan', 'Juanacatlán'],
  ['ixtlahuacan de los membrillos', 'Ixtlahuacán de los Membrillos'],
];
const TIPOS = [
  [/\b(casa|vivienda|casa habitacion|hogar)\b/, 'casa o vivienda'],
  [/\b(departamentos?|condominio|multifamiliar)\b/, 'departamentos'],
  [/\b(edificio|torre)\b/, 'edificio'],
  [/\b(local|tienda|comercio|negocio|abarrotes|restaurante|cafeteria|plaza comercial)\b/, 'local comercial'],
  [/\b(oficinas?|despacho)\b/, 'oficinas'],
  [/\b(bodega|nave industrial|fabrica|taller|industria)\b/, 'bodega o industria'],
  [/\b(escuela|colegio|universidad)\b/, 'escuela'],
  [/\b(hospital|clinica|consultorio)\b/, 'clínica o consultorio'],
  [/\b(fraccionamiento|urbanizacion|lotificacion)\b/, 'fraccionamiento'],
];
const NUM_PALABRA = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8 };

const CAMPOS = ['ubicacion', 'tipo', 'municipio', 'm2', 'detalle'];
const SIGLAS_IDS = ['COS', 'CUS', 'PPDU', 'IMEPLAN', 'DICTAMEN', 'CESION'];

function memoriaVacia() {
  return { v: 1, turnos: 0, temas: [], nivel: 'casual', glos: [], aviso: false };
}

/** La memoria viaja por el navegador: nunca se confía en ella. Se reconstruye campo por campo. */
function limpiarMemoria(m) {
  const o = memoriaVacia();
  if (!m || typeof m !== 'object') return o;
  const n = Number(m.turnos); o.turnos = Number.isFinite(n) ? Math.max(0, Math.min(500, Math.floor(n))) : 0;
  if (Array.isArray(m.temas)) o.temas = m.temas.filter((t) => typeof t === 'string' && GUIA[t]).slice(0, 4);
  const mun = MUNICIPIOS.find((x) => x[1] === m.municipio); if (mun) o.municipio = mun[1];
  if (typeof m.tipo === 'string') {
    const t = m.tipo.replace(/[^\p{L}\p{N} ,.\-]/gu, '').trim().slice(0, 40); if (t) o.tipo = t;
  }
  const m2 = Number(m.m2); if (Number.isFinite(m2) && m2 > 0 && m2 < 1e7) o.m2 = m2;
  const niv = Number(m.niveles); if (Number.isFinite(niv) && niv > 0 && niv < 100) o.niveles = Math.floor(niv);
  if (m.nivel === 'tecnico') o.nivel = 'tecnico';
  if (Array.isArray(m.glos)) o.glos = m.glos.filter((g) => SIGLAS_IDS.includes(g)).slice(0, 10);
  o.aviso = m.aviso === true;
  if (m.ultimo && typeof m.ultimo === 'object' && GUIA[m.ultimo.tema]) {
    o.ultimo = { tema: m.ultimo.tema, pregunta: String(m.ultimo.pregunta || '').replace(/\s+/g, ' ').trim().slice(0, 300) };
  }
  if (m.pendiente && typeof m.pendiente === 'object' && CAMPOS.includes(m.pendiente.campo)) {
    o.pendiente = { campo: m.pendiente.campo, tema: GUIA[m.pendiente.tema] ? m.pendiente.tema : null };
  }
  return o;
}

function numero(s) {
  const t = String(s).trim();
  const miles = /^\d{1,3}([.,]\d{3})+$/.test(t);
  const v = parseFloat(miles ? t.replace(/[.,]/g, '') : t.replace(',', '.'));
  return Number.isFinite(v) ? v : NaN;
}

/** Aprende datos de lo que escribió la persona. Devuelve la lista de campos nuevos o cambiados. */
function aprender(mem, texto) {
  const crudo = String(texto || ''); const t = norm(crudo); const nuevos = [];
  const pend = mem.pendiente ? mem.pendiente.campo : null;

  for (const [clave, nombre] of MUNICIPIOS) {
    if (new RegExp(`\\b${clave}\\b`).test(t)) { if (mem.municipio !== nombre) { mem.municipio = nombre; nuevos.push('municipio'); } break; }
  }
  const sm = t.match(/(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(?:m2|m²|mts2|mts|metros cuadrados|metros)\b/);
  let m2 = sm ? numero(sm[1]) : NaN;
  if (!Number.isFinite(m2) && pend === 'm2') { const solo = t.match(/^\s*(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*$/); if (solo) m2 = numero(solo[1]); }
  if (Number.isFinite(m2) && m2 > 0 && m2 < 1e7 && mem.m2 !== m2) { mem.m2 = m2; nuevos.push('m2'); }

  const np = t.match(/\b(\d+|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho)\s+(?:pisos|niveles|plantas)\b/);
  if (np) {
    const v = /^\d+$/.test(np[1]) ? Number(np[1]) : NUM_PALABRA[np[1]];
    if (v > 0 && v < 100 && mem.niveles !== v) { mem.niveles = v; nuevos.push('niveles'); }
  }

  const habla = /\b(mi|un|una|quiero|voy a|vamos a|tengo|construir|abrir|poner|remodelar|ampliar|hacer|regularizar)\b/.test(t);
  if (habla || pend === 'tipo') {
    for (const [re, etiqueta] of TIPOS) {
      if (re.test(t)) { if (mem.tipo !== etiqueta) { mem.tipo = etiqueta; nuevos.push('tipo'); } break; }
    }
    if (pend === 'tipo' && !nuevos.includes('tipo') && palabras(crudo).length <= 5 && crudo.length <= 40 && !/[?¿]/.test(crudo)) {
      const libre = crudo.replace(/[^\p{L}\p{N} ,.\-]/gu, '').trim();
      if (libre) { mem.tipo = libre; nuevos.push('tipo'); }
    }
  }
  if (/\b(mas (facil|simple|sencillo)|palabras (simples|sencillas|faciles)|no entend\w*|no entiendo)/.test(t)) mem.nivel = 'casual';
  if (/\b(tecnic[oa]s?|tecnicamente)\b/.test(t) && !/\b(muy tecnico|demasiado tecnico|tan tecnico)\b/.test(t)) mem.nivel = 'tecnico';
  return nuevos;
}

function describirMemoria(mem) {
  const p = [];
  if (mem.tipo) p.push(mem.tipo);
  if (mem.m2) p.push(`unos ${mem.m2.toLocaleString('es-MX')} m2`);
  if (mem.niveles) p.push(`${mem.niveles} ${mem.niveles === 1 ? 'nivel' : 'niveles'}`);
  if (mem.municipio) p.push(`en ${mem.municipio}`);
  return p.join(', ').replace(', en ', ' en ');
}

// ------------------------------------------------------------------------------------- intenciones

function intencion(texto) {
  const t = norm(texto).replace(/[¿?¡!.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
  const n = palabras(t).length;
  if (!t) return null;
  if (/\b(olvida|olvidalo|borra (todo|lo que)|reinicia|empezar de nuevo|empieza de nuevo|desde cero|nueva consulta)\b/.test(t)) return 'olvidar';
  if (n <= 4 && /^(hola|buenas|buenos dias|buen dia|buenas tardes|buenas noches|que tal|hey|saludos)\b/.test(t)) return 'saludo';
  if (/^(no|nel|nop|nada|nada mas|no gracias|ninguna|ninguno|no por ahora)$/.test(t)) return 'no';
  if (/^(si|claro|ok|okay|dale|va|vale|por favor|adelante|aja|sale|si por favor|si claro|sip|simon)$/.test(t)) return 'si';
  if (/\b(no (?:te |le )?entend\w*|no entiendo|no se entiende|mas (facil|simple|sencillo)|(facil|simple|sencillo) por favor|palabras (simples|sencillas|faciles)|muy tecnico|demasiado tecnico|en pocas palabras|resumelo|resumen|como si fuera)\b/.test(t)) return 'simple';
  if (n <= 6 && /\b(ejemplo|ejemplifica|ejemplifiques)\b/.test(t)) return 'ejemplo';
  if (n <= 6 && /\b(mas detalle|mas detalles|detalles|a fondo|profundiz\w*|ampli\w*|tecnic\w*|completo|mas informacion|dime mas|cuentame mas|continua|sigue)\b/.test(t)) return 'detalle';
  if (n <= 6 && /\b(gracias|listo|perfecto|excelente|genial|entendido|ya quedo|eso es todo|es todo|muy bien)\b/.test(t)) return 'gracias';
  return null;
}

// ------------------------------------------------------------------------------------ definiciones

const DEFS = [
  { id: 'COS', re: /\bcos\b|coeficiente de ocupacion/, tema: 'zonificacion', busca: 'coeficiente de ocupación del suelo COS coeficiente de utilización del suelo CUS',
    texto: 'COS (Coeficiente de Ocupación del Suelo): cuánto del terreno puedes cubrir con construcción. Ejemplo: en un terreno de 200 m2 con COS de 0.7, lo construido puede ocupar hasta 140 m2 del terreno.' },
  { id: 'CUS', re: /\bcus\b|coeficiente de utilizacion/, tema: 'zonificacion', busca: 'coeficiente de ocupación del suelo COS coeficiente de utilización del suelo CUS',
    texto: 'CUS (Coeficiente de Utilización del Suelo): cuántos metros construidos puedes tener en total, sumando todos los pisos. Ejemplo: en ese mismo terreno de 200 m2, con CUS de 1.4 podrías construir hasta 280 m2 en total.' },
  { id: 'PPDU', re: /\bppdu\b|plan parcial/, tema: 'zonificacion', busca: 'plan parcial de desarrollo urbano zonificación secundaria',
    texto: 'PPDU (Plan Parcial de Desarrollo Urbano): el documento del municipio que dice, zona por zona, qué usos se permiten y cuánto se puede construir.' },
  { id: 'DICTAMEN', re: /dictamen de usos/, tema: 'zonificacion', busca: 'dictamen de usos y destinos certificar clasificación utilización predio',
    texto: 'Dictamen de usos y destinos: el documento oficial que confirma para qué se puede usar un predio.' },
  { id: 'CESION', re: /areas? de cesion/, tema: 'cesiones', busca: 'áreas de cesión para destinos',
    texto: 'Áreas de cesión: terreno que quien urbaniza entrega al municipio para parques, calles, escuelas u otros servicios.' },
  { id: 'IMEPLAN', re: /\bimeplan\b/, tema: 'zonificacion', busca: '',
    texto: 'IMEPLAN: el instituto de planeación metropolitana de Guadalajara; publica los mapas de zonificación que consulto.' },
];

/** "¿Qué es el COS?" se contesta con la definición, no con un tema entero. */
function definir(texto) {
  const t = norm(texto);
  if (!/\b(cual es (el|la) (cos|cus)|que (es|son|significa\w*|quiere decir|quieren decir)|a que se refiere|significado de|definicion de)\b/.test(t)) return [];
  return DEFS.filter((d) => d.re.test(t));
}

// ----------------------------------------------------------------------------------- siglas y glosa

const SIGLAS = [
  ['COS', /\bCOS\b/, 'cuánto del terreno puedes cubrir con construcción'],
  ['CUS', /\bCUS\b/, 'cuántos metros construidos puedes tener en total, sumando los pisos'],
  ['PPDU', /\bPPDU\b/, 'el plan del municipio que dice qué se permite en cada zona'],
  ['IMEPLAN', /\bIMEPLAN\b/, 'el instituto metropolitano que publica el mapa de zonificación'],
  ['DICTAMEN', /\bdictamen de usos y destinos\b/i, 'el documento oficial que confirma para qué se puede usar un predio'],
  ['CESION', /\b[áa]reas? de cesi[óo]n\b/i, 'terreno que quien urbaniza entrega al municipio para parques, calles o servicios'],
];

/** Explica cada sigla la primera vez que aparece en la conversación (solo en nivel sencillo). */
function glosar(texto, mem) {
  if (mem.nivel === 'tecnico') return texto;
  let out = texto;
  for (const [id, re, explicacion] of SIGLAS) {
    if (mem.glos.includes(id) || !re.test(out)) continue;
    out = out.replace(re, (m, ...r) => {
      const off = r[r.length - 2]; const todo = r[r.length - 1];
      return todo[off - 1] === '(' && todo[off + m.length] === ')' ? `${m}: ${explicacion}` : `${m} (${explicacion})`;
    });
    mem.glos.push(id);
  }
  return out;
}

// ------------------------------------------------------------------------------- piezas de respuesta

function personalizar(temaId, mem) {
  const partes = describirMemoria(mem);
  if (!partes) return '';
  const caso = `Para tu proyecto (${partes})`;
  if (temaId === 'estacionamiento') return `${caso}, el número de cajones sale de la tabla del reglamento según el uso y la superficie.`;
  if (temaId === 'zonificacion') return `${caso}, lo primero es confirmar que ese uso esté permitido en la zona de tu terreno.`;
  if (temaId === 'accesibilidad') return `${caso}, la ruta accesible debe llegar desde la calle hasta cada área que use el público.`;
  if (temaId === 'cesiones') return `${caso}, el cálculo de la cesión depende de la superficie y del tipo de proyecto.`;
  return '';
}

/** Un solo dato que falta y mejoraría la respuesta; null si ya no falta nada. */
function datoFaltante() { return null; } // URBIN responde con casos y rangos; no pide datos que haya que ir a buscar

function cierre(mem) {
  const base = CIERRES[mem.turnos % CIERRES.length];
  return base;
}

/** Botones de respuesta rápida: temas relacionados primero, luego cómo quiere que se lo explique. */
function sugerencias(temaId, mem, { modo, preguntaActual, ejemploDado } = {}) {
  const g = GUIA[temaId]; const out = [];
  const actual = norm(preguntaActual || '');
  if (g) for (const s of g.sugerencias) if (norm(s) !== actual) out.push(s);
  const otros = (mem.temas || []).filter((t) => t !== temaId && GUIA[t]);
  if (!out.length && otros.length) out.push(...GUIA[otros[0]].sugerencias.slice(0, 1));
  const lista = out.slice(0, 2);
  if (!ejemploDado && modo === 'casual') lista.push('Dame un ejemplo');
  lista.push(modo === 'casual' ? 'Dame más detalle' : 'Explícamelo más fácil');
  return lista.slice(0, 4);
}

function registrarTema(mem, temaId, pregunta) {
  if (!GUIA[temaId]) return;
  mem.temas = [temaId, ...mem.temas.filter((t) => t !== temaId)].slice(0, 4);
  mem.ultimo = { tema: temaId, pregunta: String(pregunta || '').replace(/\s+/g, ' ').trim().slice(0, 300) };
}

return { GUIA, MENU, definir, PREGUNTAS_DATO, memoriaVacia, limpiarMemoria, aprender, describirMemoria, intencion,
  glosar, personalizar, datoFaltante, casos, cierre, sugerencias, registrarTema };
})();

// ===================== Motor normativo =====================
const motor = (() => {
/* Motor de respuestas de UrbanBuild para Vercel (sin motor local ni APIs externas de IA).
   La forma de conversar (memoria, tono, preguntas de seguimiento) está en ub-conversacion.js.
   - Búsqueda normativa BM25 sobre rag/index.json (sin acentos, con sinónimos).
   - Consulta en vivo de zonificación (WMS GetFeatureInfo de IMEPLAN y Guadalajara).
   - Lectura de claves de zona contra el catálogo del Reglamento Estatal de Zonificación (Art. 23-25).
   - Textos de análisis de aforo y de documentos.
   Las respuestas salen en texto plano; los valores normativos solo se citan de los PDF indexados. */

const STOP = new Set(`de la el los las y o u e en a al del un una unos unas por para con sin que se su sus es son ser
como mas lo le les ya no si sobre entre este esta estos estas cual cuales cuando donde quien puede pueden debe deben hay
tiene tienen cada todo toda todos todas otro otra tambien solo muy pero porque segun hacia desde hasta ante bajo tras
durante mediante favor quiero necesito dame dime indica explica cuanto cuantos cuanta cuantas aplica aplicable dilo
conmigo contigo puedo podria expresamente evidencia fuente respalda respaldan punto dato datos aqui ubicacion fundamento normativa normativo gis
consulta respuesta dictamen integral`.split(/\s+/));

const SINONIMOS = {
  banqueta: ['acera', 'peatonal', 'peaton'], acera: ['banqueta', 'peatonal'],
  peaton: ['peatonal', 'banqueta', 'cruce'], peatonal: ['peaton', 'banqueta'],
  discapacidad: ['accesibilidad', 'rampa', 'movilidad reducida'], accesibilidad: ['discapacidad', 'rampa', 'universal'],
  rampa: ['accesibilidad', 'discapacidad', 'pendiente'], ciclovia: ['bicicleta', 'ciclista', 'ciclopista'],
  ciclista: ['bicicleta', 'ciclovia'], bicicleta: ['ciclista', 'ciclovia'], estacionamiento: ['cajon', 'cajones'],
  cajon: ['estacionamiento'], autobus: ['transporte publico', 'parada'], transporte: ['autobus', 'parada'],
  vialidad: ['calle', 'arroyo', 'seccion vial'], calle: ['vialidad', 'arroyo'],
  cesion: ['donacion', 'area de cesion', 'destinos'], lote: ['predio'], predio: ['lote'],
  construir: ['edificacion', 'edificar'], licencia: ['permiso', 'autorizacion'], altura: ['niveles'],
  giro: ['uso', 'actividad'], suelo: ['zonificacion'],
  cos: ['coeficiente ocupacion suelo'], cus: ['coeficiente utilizacion suelo'],
  entrar: ['acceso'], medida: ['dimensiones', 'ancho'], medidas: ['dimensiones', 'ancho'],
  banqueton: ['banqueta'], cruzar: ['cruce', 'peatonal'], estacionar: ['estacionamiento', 'cajon'], bici: ['bicicleta', 'ciclista'],
};

const TEMAS = [
  { id: 'peatonal', busqueda: 'banqueta peatonal cruce', titulo: 'banquetas y circulación peatonal',
    claves: ['banqueta', 'acera', 'peaton', 'peatonal', 'cruce', 'cruces', 'paso peatonal', 'caminar'],
    criterios: [
      'Mantener una franja de circulación continua y libre de obstáculos; ubicar mobiliario, arbolado y registros fuera de ella.',
      'Resolver los cruces a nivel con continuidad de la banqueta, rampas y tiempos semafóricos suficientes para peatones lentos.',
      'Reducir distancias de cruce con orejas o extensiones de banqueta donde haya estacionamiento en vía pública.',
      'Garantizar iluminación peatonal y visibilidad en esquinas (sin vehículos estacionados sobre la esquina).'] },
  { id: 'rampas', busqueda: 'rampa pendiente ancho mínimo pasamanos', titulo: 'rampas',
    claves: ['rampa', 'rampas', 'pendiente', 'pasamanos'],
    criterios: [
      'Rampas de acceso a edificios (Reglamento de Zonificación, Art. 248): ancho mínimo libre de 1 m, pendiente no mayor de 6 %, longitud máxima de 6 m con descansos de 1.50 m, pasamanos a ambos lados y piso firme y antiderrapante.',
      'Rampas en los cruces de la vía pública (Art. 249): pendiente máxima de 10 %, ancho mínimo de 1 m y banqueta de al menos 1.60 m de ancho antes de iniciar la rampa.',
      'Cambiar la textura del piso 1.20 m antes de rampas, escaleras y cambios de nivel, para avisar a personas con discapacidad visual (Art. 248).',
      'Alinear las rampas de ambos lados del cruce para evitar desplazamientos en diagonal (Art. 249).'] },
  { id: 'accesibilidad', busqueda: 'accesibilidad personas con discapacidad rampas', titulo: 'accesibilidad universal',
    claves: ['discapacidad', 'accesibilidad', 'rampa', 'silla de ruedas', 'invidente', 'movilidad reducida', 'universal', 'inclusion'],
    criterios: [
      'Asegurar una ruta accesible continua desde el acceso al predio hasta cada destino, sin escalones ni desniveles bruscos.',
      'Colocar rampas en cada cruce y cambio de nivel, con superficie antiderrapante y guía táctil donde corresponda.',
      'Reservar cajones de estacionamiento para personas con discapacidad cerca de los accesos y señalizarlos.',
      'Usar señalización vertical y horizontal con el símbolo de accesibilidad y alertas audibles o táctiles en cruces.'] },
  { id: 'ciclista', busqueda: 'ciclovía bicicleta ciclista', titulo: 'movilidad ciclista',
    claves: ['ciclovia', 'ciclista', 'bicicleta', 'bici', 'ciclopista', 'biciestacionamiento'],
    criterios: [
      'Conectar los tramos en una red continua; una ciclovía aislada que termina de golpe pierde la mayor parte de su utilidad.',
      'Definir el nivel de segregación según velocidad y volumen vehicular: a más velocidad, más separación física.',
      'Proteger las intersecciones, que es donde ocurren la mayoría de los conflictos (cruces señalizados, giros controlados).',
      'Prever biciestacionamiento seguro en destinos y paradas de transporte público.'] },
  { id: 'transporte', busqueda: 'transporte público parada', titulo: 'transporte público',
    claves: ['transporte', 'autobus', 'parada', 'paradero', 'camion', 'ruta', 'brt', 'intermodal'],
    criterios: [
      'Ubicar paradas accesibles con refugio, banca, iluminación e información de rutas, conectadas con banquetas continuas.',
      'Evaluar carriles o prioridad semafórica en corredores con alta frecuencia de unidades.',
      'Integrar la parada con cruces seguros y biciestacionamiento para facilitar la intermodalidad.'] },
  { id: 'estacionamiento', busqueda: 'estacionamiento cajones', titulo: 'estacionamiento',
    claves: ['estacionamiento', 'cajon', 'cajones', 'parking'],
    criterios: [
      'Calcular el número de cajones con la tabla del reglamento según el uso y la superficie del proyecto (ver fragmentos citados).',
      'Incluir cajones reservados para personas con discapacidad y espacios para bicicletas y motocicletas.',
      'Resolver accesos y salidas sin invadir la banqueta ni generar colas sobre la vía pública.'] },
  { id: 'zonificacion', busqueda: 'zonificación primaria secundaria usos destinos coeficiente ocupación utilización',
    titulo: 'zonificación y uso de suelo',
    claves: ['zonificacion', 'uso de suelo', 'usos', 'cos', 'cus', 'coeficiente', 'altura', 'compatibilidad', 'ppdu',
      'plan parcial', 'densidad', 'restriccion', 'dictamen', 'clave', 'predio', 'terreno'],
    criterios: [
      'Identificar la clave de zona del predio en el Plan Parcial (PPDU) o el instrumento vigente del municipio.',
      'Con esa clave, revisar la tabla de usos y destinos (permitido, condicionado o prohibido) y los coeficientes de ocupación y utilización.',
      'Verificar restricciones frontales, laterales y de altura, y las afectaciones por vialidad o infraestructura.'],
    requierePredio: true },
  { id: 'seguridad', busqueda: 'seguridad vial velocidad señalización', titulo: 'seguridad vial',
    claves: ['seguridad vial', 'trafico', 'velocidad', 'accidente', 'pacificacion', 'reductor', 'semaforo', 'senalizacion', 'atropello'],
    criterios: [
      'Diseñar la calle para la velocidad objetivo: ancho de carriles, radios de giro cerrados y cruces elevados donde hay peatones.',
      'Revisar señalización horizontal y vertical y la sincronización semafórica en los puntos de mayor conflicto.',
      'Priorizar la intervención en intersecciones con historial de incidentes y cerca de escuelas y equipamientos.'] },
  { id: 'cesiones', busqueda: 'áreas de cesión para destinos urbanización', titulo: 'urbanización, cesiones y equipamiento',
    claves: ['cesion', 'cesiones', 'urbanizacion', 'equipamiento', 'destinos', 'fraccionamiento', 'donacion'],
    criterios: [
      'Determinar las áreas de cesión para destinos según la superficie y el tipo de acción urbanística.',
      'Confirmar las obras de urbanización que deben tener las áreas de cesión para su operación inmediata.'] },
];

// ----------------------------------------------------------------- utilidades de texto

function norm(t) {
  return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
function stem(w) {
  if (w.startsWith('discapacitad') || w === 'minusvalido' || w === 'minusvalidos') return 'discapacidad';
  if (w.length > 5 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s')) return w.slice(0, -1);
  return w;
}
function tokens(t) {
  const out = [];
  for (const w of norm(t).match(/[a-z0-9]+/g) || []) if (w.length > 2 && !STOP.has(w)) out.push(stem(w));
  return out;
}
/** Distancia de edición con intercambio de letras; corta en cuanto pasa del máximo. */
function distancia(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i]; let menor = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, fila[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      fila[j] = v; if (v < menor) menor = v;
    }
    if (menor > max) return max + 1;
    prev2 = prev; prev = fila;
  }
  return prev[b.length];
}

// Nombres con los que la gente pide un documento ("el artículo 36 de la ley de movilidad").
const DOC_NOMBRADO = [
  [/reglamento( estatal)?( de)? zonificacion|\breglamento\b/, 'Reglamento de Zonificación'],
  [/codigo urbano|\bcodigo\b/, 'Código Urbano'],
  [/ley de movilidad/, 'Ley de Movilidad'],
  [/ley de inclusion/, 'Ley de Inclusión'],
  [/(articulo|art\.?)\s+\d+[^?]{0,20}(discapacidad|accesibilidad)/, 'Accesibilidad para personas con discapacidad'],
];
const PREGUNTA = /^(?:(?:que|cual|cuales|como|cuanto|cuantos|cuanta|cuantas|donde|cuando|quien)\s+)?(?:(?:es|son|se|debe|deben|tiene|tener|significa)\s+)*(?:(?:el|la|los|las|un|una)\s+)?/;

function limpiar(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); }
function fmtNum(v, dec = 2) {
  return Number(v).toLocaleString('es-MX', { maximumFractionDigits: dec });
}

// Respuestas sin asteriscos ni emojis (igual que el proxy anterior).
const EMOJI_RE = /[ \t]*(?:(?![©®™])[\p{Extended_Pictographic}\p{Emoji_Presentation}\u{1F1E6}-\u{1F1FF}\u{E0020}-\u{E007F}︎️‍⃣])+/gu;
function cleanAiText(text) {
  // Solo letras, números, puntuación básica, guion y guion bajo (criterio del sitio para las respuestas de IA).
  return String(text).replace(EMOJI_RE, '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u00B7\u2022]/g, '-').replace(/\u2026/g, '...')
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2248/g, 'aprox. ').replace(/^([ \t]*)\*[ \t]+/gm, '$1- ').replace(/\*+/g, '')
    .replace(/[ \t]+$/gm, '').replace(/(\S) {2,}/g, '$1 ');
}

// ----------------------------------------------------------------------- corpus BM25

// ------------------------------------------------------------------ búsqueda semántica (vectores de ub-semantica.js)
let SEMANTICA;
function semantica() {
  if (SEMANTICA === undefined) {
    try {
      const d = require('../rag/semantica.json');
      const b = Buffer.from(d.vectores, 'base64');
      SEMANTICA = { dim: d.dim, palabras: d.palabras, id: new Map(d.palabras.map((w, i) => [w, i])),
        v: new Int8Array(b.buffer, b.byteOffset, b.length), cerca: new Map() };
    } catch (e) { SEMANTICA = null; } // sin el archivo, se busca solo por palabras
  }
  return SEMANTICA;
}

/** Vector de un texto: suma de los vectores de sus palabras, pesadas por lo raras que son. */
function vectorTexto(pesos) {
  const s = semantica(); const r = new Float32Array(s.dim);
  for (const [w, peso] of pesos) {
    const i = s.id.get(w);
    if (i === undefined) continue;
    for (let k = 0; k < s.dim; k++) r[k] += peso * s.v[i * s.dim + k];
  }
  let n = 0; for (let k = 0; k < s.dim; k++) n += r[k] * r[k];
  n = Math.sqrt(n) || 1; for (let k = 0; k < s.dim; k++) r[k] /= n;
  return r;
}

/** Palabras que en los documentos se usan como la buscada (coseno de 0.6 o más). */
function parecidas(w) {
  const s = semantica(); const i = s ? s.id.get(w) : undefined;
  if (i === undefined) return [];
  if (!s.cerca.has(w)) {
    const lista = [];
    for (let j = 0; j < s.palabras.length; j++) {
      if (j === i) continue;
      let d = 0; for (let k = 0; k < s.dim; k++) d += s.v[i * s.dim + k] * s.v[j * s.dim + k];
      if (d >= 0.6 * 16129) lista.push([s.palabras[j], d / 16129]);
    }
    s.cerca.set(w, lista.sort((a, b) => b[1] - a[1]).slice(0, 4));
  }
  return s.cerca.get(w);
}

class Corpus {
  constructor(docs, chunks) {
    this.docs = docs || []; this.chunks = chunks || [];
    this.K1 = 1.4; this.B = 0.75;
    this.tf = []; this.len = []; this.normText = [];
    const df = new Map();
    for (const c of this.chunks) {
      const cuerpo = tokens(c.t || '');
      const cnt = new Map();
      for (const t of cuerpo) cnt.set(t, (cnt.get(t) || 0) + 1);
      for (const t of tokens(`${c.h || ''} ${c.ref || ''}`)) cnt.set(t, (cnt.get(t) || 0) + 2);
      this.tf.push(cnt); this.len.push(Math.max(1, cuerpo.length)); this.normText.push(norm(c.t || ''));
      for (const t of cnt.keys()) df.set(t, (df.get(t) || 0) + 1);
    }
    const n = Math.max(1, this.chunks.length);
    this.avg = this.chunks.length ? this.len.reduce((a, b) => a + b, 0) / n : 1;
    this.idf = new Map();
    for (const [t, d] of df) this.idf.set(t, Math.log(1 + (n - d + 0.5) / (d + 0.5)));
    this._catalogo = null;
    this.df = df;
  }

  /** Corrige faltas de dedo ("vanqueta", "estacionamento") contra las palabras de los PDF. */
  corregir(t) {
    if (this.df.has(t) || SINONIMOS[t] || t.length < 5 || /\d/.test(t)) return t;
    const max = t.length >= 9 ? 2 : 1;
    let mejor = t, dMejor = max + 1, dfMejor = 0;
    for (const [w, n] of this.df) {
      const d = distancia(t, w, max);
      if (d < dMejor || (d === dMejor && n > dfMejor)) { mejor = w; dMejor = d; dfMejor = n; }
    }
    return dMejor <= max ? mejor : t;
  }
  titulo(d) { return this.docs[d] ? this.docs[d].title : 'Normativa'; }
  docDe(titulo) { const d = this.docs.find((x) => x.title === titulo); return d ? d.id : -1; }

  expandir(consulta) {
    const base = tokens(consulta).map((t) => this.corregir(t)); const extra = [];
    for (const t of base) for (const s of SINONIMOS[t] || []) extra.push(...tokens(s));
    const crudo = norm(consulta);
    for (const [k, sins] of Object.entries(SINONIMOS)) if (k.includes(' ') && crudo.includes(k)) for (const s of sins) extra.push(...tokens(s));
    return [base, [...new Set(extra)].filter((e) => !base.includes(e))];
  }

  vectorFragmento(i) {
    if (!this._vectores) this._vectores = [];
    if (!this._vectores[i]) this._vectores[i] = vectorTexto([...this.tf[i]].map(([w, f]) => [w, Math.min(f, 3) * (this.idf.get(w) || 0)]));
    return this._vectores[i];
  }

  /** opciones: topK, bonusDoc {titulo: factor}, excluirCatalogo, soloDocs [titulos] */
  buscar(consulta, opc = {}) {
    const topK = opc.topK || 4;
    if (!this.chunks.length || !consulta || !String(consulta).trim()) return [];
    const [base, extra] = this.expandir(consulta);
    if (!base.length && !extra.length) return [];
    const articulos = new Set([...String(consulta).matchAll(/art[ií]culos?\s+(\d+)/gi)].map((m) => `Art. ${m[1]}`));
    const palabras = norm(consulta).match(/[a-z0-9]+/g) || [];
    // Frases exactas de 2 a 6 palabras ("dictamen de usos y destinos"): pesan más cuanto más largas.
    const frases = [];
    for (let i = 0; i < palabras.length; i++) {
      for (let n = 2; n <= 6 && i + n <= palabras.length; n++) {
        const f = palabras.slice(i, i + n);
        const llenas = f.filter((w) => !STOP.has(w)).length;
        if (llenas >= 2 && !STOP.has(f[0]) && !STOP.has(f[n - 1])) frases.push([f.join(' '), llenas - 1]);
      }
    }
    // "¿Qué es X?": la definición aparece como "X:" o "X (SIGLAS):".
    const plano = palabras.join(' ');
    const pedida = /^(que es|que son|que significa|definicion de)\b/.test(plano) ? plano.replace(PREGUNTA, '').replace(/^definicion de (el |la )?/, '') : '';
    const definicion = pedida.length > 3 ? new RegExp(`\\b${pedida}(\\s*\\([a-z]{2,8}\\))?(\\s*[:.]\\s|, mediante el cual| es (el|la|un|una) )`) : null;
    const nombrado = DOC_NOMBRADO.find(([re]) => re.test(norm(consulta)));
    const bonus = {};
    for (const [t, f] of Object.entries(opc.bonusDoc || {})) bonus[this.docDe(t)] = f;
    const permitidos = opc.soloDocs ? new Set(opc.soloDocs.map((t) => this.docDe(t))) : null;

    // Semántica: palabras parecidas (amplían la búsqueda) y cercanía de tema entre la pregunta y cada fragmento.
    const vecinas = new Map();
    for (const t of base) for (const [w, cos] of parecidas(t)) if (!base.includes(w) && !extra.includes(w)) vecinas.set(w, Math.max(cos, vecinas.get(w) || 0));
    const vq = semantica() ? vectorTexto(base.map((t) => [t, this.idf.get(t) || 0])) : null;

    const punt = [];
    for (let i = 0; i < this.tf.length; i++) {
      const c = this.chunks[i];
      if (permitidos && !permitidos.has(c.d)) continue;
      if (opc.excluirCatalogo && esCatalogo(c.t)) continue;
      const cnt = this.tf[i]; let score = 0, hits = 0;
      const nl = 1 - this.B + this.B * this.len[i] / this.avg;
      for (const [peso, lista] of [[1, base], [0.4, extra]]) {
        for (const t of lista) {
          const f = cnt.get(t) || 0;
          if (f) { if (peso === 1) hits++; score += peso * (this.idf.get(t) || 0) * f * (this.K1 + 1) / (f + this.K1 * nl); }
        }
      }
      for (const [t, cos] of vecinas) {
        const f = cnt.get(t) || 0;
        if (f) score += 0.25 * cos * (this.idf.get(t) || 0) * f * (this.K1 + 1) / (f + this.K1 * nl);
      }
      if (!score) continue;
      if (vq) {
        const vc = this.vectorFragmento(i); let cos = 0;
        for (let k = 0; k < vc.length; k++) cos += vq[k] * vc[k];
        score *= 1 + 0.6 * Math.max(0, cos - 0.3);
      }
      for (const [p, peso] of frases) if (this.normText[i].includes(p)) score += 1.5 * peso;
      if (definicion && definicion.test(this.normText[i])) score += 14;
      const largo = limpiar(c.t).length;
      if (largo < 140) score *= 0.2; // encabezados y fragmentos casi vacíos ("TÍTULO SEXTO ...")
      if (articulos.has(c.ref)) score += 20;
      if (nombrado && this.titulo(c.d) === nombrado[1]) score *= articulos.size ? 2 : 1.3;
      if (bonus[c.d]) score *= bonus[c.d];
      const cob = base.length ? hits / base.length : 0;
      punt.push([score * (0.5 + cob), i, cob]);
    }
    if (!punt.length) return [];
    punt.sort((a, b) => b[0] - a[0]);
    const minimo = Math.max((opc.relativo || 0.45) * punt[0][0], 1);
    const elegidos = []; const vistos = new Set(); const porDoc = new Map();
    for (const tope of [2, 99]) {
      for (const [s, i, cob] of punt) {
        if (elegidos.length >= topK) break;
        const c = this.chunks[i]; const clave = `${c.d}|${c.ref}|${c.p}`;
        if (s < minimo || vistos.has(clave) || (porDoc.get(c.d) || 0) >= tope) continue;
        const propias = new Set(base);
        if (propias.size >= 3 && !articulos.has(c.ref)) {
          let cubiertas = 0;
          for (const t of propias) {
            if (this.tf[i].has(t) || (SINONIMOS[t] || []).some((sn) => tokens(sn).some((x) => this.tf[i].has(x))) || parecidas(t).some(([x]) => this.tf[i].has(x))) cubiertas++;
          }
          if (cubiertas < 2) continue;
        }
        if (fragmento(c.t || '', new Set([...base, ...extra])).length < 90 && limpiar(c.t).length > 300) continue; // solo un encabezado
        vistos.add(clave); porDoc.set(c.d, (porDoc.get(c.d) || 0) + 1); elegidos.push([s, i, cob]);
      }
    }
    const claves = new Set([...base, ...extra]);
    return elegidos.map(([s, i]) => {
      const c = this.chunks[i];
      return { texto: c.t || '', fragmento: fragmento(c.t || '', claves), ref: c.ref || 'Disposición general',
        encabezado: limpiar(c.h || ''), pagina: c.p || 1, documento: this.titulo(c.d), score: Math.round(s * 100) / 100 };
    });
  }

  /** Catálogo de claves de zona (Reglamento Estatal de Zonificación, Art. 23, 24 y 25). */
  catalogo() {
    if (this._catalogo) return this._catalogo;
    const mapa = new Map(); const reg = this.docDe('Reglamento de Zonificación');
    const re = /\b[IVXL]+\.\s+([^;:]{3,120}?),?\s+clave\s+([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*)/g;
    for (const c of this.chunks) {
      if (c.d !== reg || !['Art. 23', 'Art. 24', 'Art. 25'].includes(c.ref)) continue;
      for (const m of String(c.t).matchAll(re)) {
        const clave = m[2].toUpperCase(); const nombre = limpiar(m[1]).replace(/^\d+\s+/, '');
        if (!mapa.has(clave)) mapa.set(clave, { clave, nombre, ref: c.ref, pagina: c.p });
      }
    }
    this._catalogo = mapa; return mapa;
  }
  buscarClave(codigo) {
    const cat = this.catalogo(); const k = String(codigo || '').toUpperCase().trim();
    if (!k) return null;
    if (cat.has(k)) return { ...cat.get(k), exacta: true };
    const base = k.replace(/-[A-Z]$/, '');
    if (base !== k && cat.has(base)) return { ...cat.get(base), exacta: false, pedida: k };
    return null;
  }
}

function esCatalogo(t) { return (String(t).match(/clave\s+[A-Z]{1,3}/g) || []).length >= 8; }

/** Fragmento legible: arranca en una frase completa y termina en un límite natural. */
function fragmento(texto, claves, limite = 440) {
  let t = limpiar(texto); let prefijo = '';
  if (/^[a-záéíóúñ]/.test(t)) { // el fragmento arranca a media palabra o frase por el traslape del índice
    const m = t.search(/[.;:]\s+[A-ZÁÉÍÓÚÑ]/);
    if (m > -1 && m < t.length * 0.5) t = t.slice(m + 1).trim();
    else { t = t.replace(/^\S+\s+/, ''); prefijo = '…'; }
  }
  if (t.length <= limite) return prefijo + recortarMarcadores(t);
  let frases = t.split(/(?<=[.;:])\s+/);
  if (frases.length > 1 && /^[a-záéíóúñ]/.test(frases[0])) frases = frases.slice(1); // empieza a media frase (traslape)
  let mejor = 0, mejorS = -1;
  // Se elige el tramo (no solo la frase) que reúne más términos distintos de la pregunta.
  frases.forEach((fr, k) => {
    let tramo = fr;
    for (let j = k + 1; j < frases.length && tramo.length + frases[j].length < limite; j++) tramo += ' ' + frases[j];
    const v = new Set(tokens(tramo).filter((w) => claves.has(w))).size + tokens(fr).filter((w) => claves.has(w)).length * 0.1;
    if (v > mejorS) { mejor = k; mejorS = v; }
  });
  let out = frases[mejor]; let k = mejor + 1;
  while (k < frases.length && out.length + frases[k].length < limite) { out += ' ' + frases[k]; k++; }
  let cortado = false;
  if (out.length > limite) { out = out.slice(0, limite).replace(/\s+\S*$/, ''); cortado = true; }
  out = recortarMarcadores(out);
  return (mejor > 0 ? '…' : '') + out + (cortado || k < frases.length ? '…' : '');
}
function recortarMarcadores(s) {
  // quita numerales o incisos huérfanos al final ("…; IV.", "…; b)")
  return s.replace(/\s+(?:[IVXLC]+\.|[a-z]\)|\d+\.)$/, '').trim();
}

// ----------------------------------------------------------------------- consulta GIS

const FUENTES_GIS = [
  ['IMEPLAN Zonificación primaria', 'https://geoserver2.imeplan.mx/geoserver/sigmetro/wms', 'Zonificación primaria'],
  // Capas del visor de consulta pública del PMDU 2026: mapa.guadalajara.gob.mx/ConsultapublicaPMDU2026
  ['Guadalajara E3 Zonificación primaria', 'https://mapa.guadalajara.gob.mx:8443/geoserver/ordenamiento/wms', 'ordenamiento:E3-Zonificación Primaria'],
  ['Guadalajara E2 Clasificación de áreas', 'https://mapa.guadalajara.gob.mx:8443/geoserver/ordenamiento/wms', 'ordenamiento:E2-Clasificación de áreas'],
];
const cacheGis = new Map();

async function wmsFeatureInfo(url, capa, lat, lon, timeoutMs) {
  const d = 0.0005;
  const params = new URLSearchParams({
    service: 'WMS', version: '1.1.1', request: 'GetFeatureInfo', layers: capa, query_layers: capa, styles: '',
    srs: 'EPSG:4326', bbox: `${lon - d},${lat - d},${lon + d},${lat + d}`, width: '101', height: '101',
    x: '50', y: '50', info_format: 'application/json', feature_count: '5',
  });
  let ultimo = 'error';
  for (let intento = 0; intento < 2; intento++) { // un reintento: los geoservidores públicos fallan de forma intermitente
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(`${url}?${params}`, { headers: { 'User-Agent': 'UrbanBuild/3.0', Accept: 'application/json' }, signal: ctl.signal });
      if (!r.ok) { ultimo = `HTTP ${r.status}`; continue; }
      const data = JSON.parse((await r.text()).slice(0, 2_000_000));
      const features = (data.features || []).slice(0, 5).map((f) => {
        const props = {};
        for (const [k, v] of Object.entries(f.properties || {})) {
          if (v !== null && v !== '' && ['string', 'number', 'boolean'].includes(typeof v)) props[k] = v;
        }
        return { properties: props };
      });
      return { status: features.length ? 'consultado' : 'sin_elementos_en_el_punto', features };
    } catch (e) { ultimo = e.name === 'AbortError' ? 'tiempo_agotado' : (e.name || 'error'); } finally { clearTimeout(to); }
  }
  return { status: `no_disponible (${ultimo})`, features: [] };
}

async function consultarGis(lat, lon) {
  const la = Number(lat), lo = Number(lon);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return {};
  const clave = `${la.toFixed(5)},${lo.toFixed(5)}`; const previo = cacheGis.get(clave);
  if (previo && Date.now() - previo[0] < 300_000) return previo[1];
  const res = {};
  await Promise.all(FUENTES_GIS.map(async ([n, u, c]) => { res[n] = await wmsFeatureInfo(u, c, la, lo, 8000); }));
  const ordenado = {}; for (const [n] of FUENTES_GIS) ordenado[n] = res[n];
  if (Object.values(ordenado).some((v) => v.features.length)) {
    cacheGis.set(clave, [Date.now(), ordenado]);
    if (cacheGis.size > 200) cacheGis.delete(cacheGis.keys().next().value);
  }
  return ordenado;
}

// Lectura de atributos: nombres legibles, unidades y sin campos técnicos.
const OCULTAR = /^(objectid|fid(_\d+)?|gid|id|shape.*|geom.*|the_geom|globalid|created.*|last_edited.*|cve_.*id)$/i;
const ETIQ = {
  nombre_dis: 'Distrito', zoni_prim: 'Zonificación primaria', uso: 'Uso', area: 'Superficie del polígono',
  superficie_en_hectarea_del_poligono: 'Superficie del polígono',
  municipio_en_el_que_se_encuentra_el_poligono: 'Municipio',
  clasificacion_general: 'Clasificación general',
  subclasificacion_de_aprovechamiento_proteccion_del_territorio: 'Subclasificación del territorio',
};
function etiquetaCampo(k) {
  const n = norm(k).replace(/[^a-z0-9_]/g, '_');
  if (ETIQ[n]) return ETIQ[n];
  const t = String(k).replace(/_/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function valorCampo(k, v) {
  const n = norm(k);
  if (typeof v === 'number') {
    if (n === 'area' && v > 10000) return `${fmtNum(v / 10000)} ha (aprox., campo area en m²)`;
    if (n.includes('hectarea')) return `${fmtNum(v)} ha`;
    return fmtNum(v);
  }
  return String(v);
}
function lineasFeature(props) {
  const filas = [];
  for (const [k, v] of Object.entries(props)) {
    if (OCULTAR.test(k)) continue;
    filas.push([etiquetaCampo(k), valorCampo(k, v), k, v]);
  }
  // "uso" y "zonificación primaria" con el mismo valor se muestran una sola vez
  const uso = filas.find((f) => f[0] === 'Uso'); const zp = filas.find((f) => f[0] === 'Zonificación primaria');
  if (uso && zp && uso[1] === zp[1]) { zp[0] = 'Uso y zonificación primaria'; filas.splice(filas.indexOf(uso), 1); }
  return filas.slice(0, 8);
}

function codigosDeZona(gis) {
  const out = [];
  for (const fuente of Object.values(gis)) for (const f of fuente.features || []) {
    for (const [k, v] of Object.entries(f.properties)) {
      if (/zoni|uso|clave|zona/i.test(k) && typeof v === 'string' && /^[A-Z]{1,3}(?:-?[A-Z0-9]{1,3}){0,2}$/.test(v.trim()) && v.trim().length <= 6) out.push(v.trim());
    }
  }
  return [...new Set(out)];
}
function valorDe(gis, patron) {
  for (const fuente of Object.values(gis)) for (const f of fuente.features || []) {
    for (const [k, v] of Object.entries(f.properties)) if (patron.test(norm(k)) && v !== '') return String(v);
  }
  return '';
}

function textoGis(gis) {
  const out = [];
  for (const [nombre, fuente] of Object.entries(gis)) {
    const feats = fuente.features || [];
    if (!feats.length) { out.push(`${nombre}\n  Sin datos en este punto (${fuente.status || 'sin estado'}).`); continue; }
    out.push(nombre);
    feats.slice(0, 2).forEach((f, i) => {
      if (i > 0) out.push('  ---');
      for (const [et, val] of lineasFeature(f.properties)) out.push(`  ${et}: ${String(val).slice(0, 90)}`);
    });
  }
  return out.join('\n');
}

const PALABRAS_PREDIO = new Set(['zonificacion', 'uso', 'suelo', 'ppdu', 'coeficient', 'cos', 'cus', 'altura', 'predio',
  'terreno', 'restriccion', 'construir', 'lote', 'zona', 'plan', 'dictamen', 'territorial', 'clave', 'compatibilidad',
  'densidad', 'intensidad', 'permitido', 'giro', 'licencia', 'edificar', 'edificacion']);
// ------------------------------------------------------------------ negocio en casa (Reglamento de Zonificación, Art. 28, 54, 76 y 88)
const GIROS = [
  { re: /\b(abarrotes|miscelanea|tienda|tiendita|cremeria|fruteria|verduleria|farmacia|taqueria|tacos|tortilleria|cenaduria|menuderia|cocina economica)\b/, cat: 'cv' },
  { re: /\b(costura|costurera|bordados?|oficina|despacho|pasteles|reposteria|dulces|conservas|salsas|yogurt|pinatas?|calzado)\b/, cat: 'sv' },
  { re: /\b(papeleria|panaderia|carniceria|polleria|ferreteria|tlapaleria|merceria|floreria|dulceria|boutique|ropa|muebleria|licoreria|neveria|loncheria|rosticeria)\b/, cat: 'cb' },
  { re: /\b(taller|mecanico|carpinteria|cerrajeria|herreria|estetica|peluqueria|barberia|lavanderia|tintoreria|tapiceria|imprenta|laboratorio)\b/, cat: 'sb' },
];
const CATEGORIAS = {
  cv: { nombre: 'comercio vecinal', casa: true, cita: 'Art. 28 y 54', nota: 'El local puede tener como máximo 50 m2. Las tiendas de abarrotes van sin venta de bebidas alcohólicas (Art. 68).' },
  sv: { nombre: 'servicios vecinales', casa: true, cita: 'Art. 28, 54 y 76', nota: 'Puede integrarse a la casa en una superficie de hasta 50 m2.' },
  cb: { nombre: 'comercio barrial', casa: false, cita: 'Art. 28 y 54' },
  sb: { nombre: 'servicios barriales', casa: false, cita: 'Art. 28 y 54' },
};

/** Categorías de una pregunta del tipo "¿puedo poner un negocio en mi casa?", o null si no lo es. */
function negocioEnCasa(q) {
  const t = norm(q);
  if (!/\b(casa|vivienda|domicilio|cochera)\b/.test(t)) return null;
  if (!/\b(puedo|puede|se puede|podria|quiero|quisiera|permite|permiten|poner|abrir|montar|instalar)\b/.test(t)) return null;
  if (/\b(cajon|cajones|estacionamiento|rampa|banqueta|construir|ampliar)\b/.test(t)) return null;
  const cats = [...new Set(GIROS.filter((g) => g.re.test(t)).map((g) => g.cat))];
  // "taller de costura" es costura (servicio vecinal), no un taller mecánico
  if (cats.includes('sv') && cats.includes('sb') && !/\b(mecanico|carpinteria|herreria)\b/.test(t)) cats.splice(cats.indexOf('sb'), 1);
  if (cats.length) return cats;
  return /\b(negocio|local|comercio)\b/.test(t) ? [] : null;
}

function textoNegocio(cats) {
  const p = [];
  if (!cats.length) {
    p.push('En pocas palabras:\nDepende del giro y de la zona de tu casa. En zonas habitacionales caben algunos negocios pequeños de barrio, no cualquiera (Art. 54).');
  } else {
    p.push('En pocas palabras:\n' + cats.map((c) => {
      const k = CATEGORIAS[c];
      return k.casa
        ? `- Puede que sí: ese giro es de ${k.nombre}, una categoría que aparece en las zonas habitacionales. ${k.nota}`
        : `- En una zona solo habitacional, en principio no: ese giro es de ${k.nombre}, que no aparece entre los usos de esas zonas. Puede caber si tu predio está en zona mixta, comercial o de servicios.`;
    }).join('\n'));
  }
  p.push('Qué revisar:\n- La clave de zona de tu predio (plan parcial de tu municipio).\n- Si ahí el giro está permitido o condicionado.\n- El dictamen de usos y destinos y la licencia de giro antes de abrir.');
  p.push('Ejemplos:\n- Caben en casa según la zona: abarrotes, tortillería, costura u oficina de profesionista.\n- Son de nivel barrial: papelería, ferretería, estética, carpintería o taller mecánico.\n- Trabajo artesanal familiar (manufactura domiciliaria): hasta 50 m2 y 5 personas, sin materiales inflamables ni explosivos (Art. 88).');
  p.push(`Fundamento: Reglamento de Zonificación, ${[...new Set(cats.map((c) => CATEGORIAS[c].cita))].join('; ') || 'Art. 28 y 54'}. Es el reglamento estatal; tu municipio puede tener reglas propias.`);
  p.push('Dime tu municipio o marca tu predio en el mapa para revisar tu zona.');
  return p.join('\n\n');
}

// ------------------------------------------------------------------ planes vigentes y tipos de uso de suelo de Guadalajara
// Fuente: oficio CGGIC/DOT/1396/2026 (3 dic 2026) y listado municipal de tipos de uso de suelo.
const USOS_SUELO = [
  ['Habitacional', ['H1', 'H2', 'H3', 'H4', 'H5'].map((c) => [c, `Habitacional ${c[1]}`])],
  ['Comercio y servicios', ['Mínimo', 'Bajo', 'Medio', 'Alto', 'Máximo'].map((n, i) => [`CS${i + 1}`, `Comercio y Servicios de Impacto ${n}`])],
  ['Industrial', ['Mínimo', 'Bajo', 'Medio', 'Alto', 'Máximo'].map((n, i) => [`I${i + 1}`, `Industrial de Impacto ${n}`])],
  ['Equipamiento', ['Mínimo', 'Bajo', 'Medio', 'Alto', 'Máximo'].map((n, i) => [`E${i + 1}`, `Equipamiento de Impacto ${n}`])],
  ['Otros', [['EA', 'Espacios Abiertos'], ['RIE', 'Infraestructura de instalaciones especiales'], ['RIS', 'Infraestructura de servicios públicos'],
    ['RIT', 'Infraestructura de transportes'], ['ARN', 'Aprovechamiento de Recursos Naturales'], ['ANP', 'Área Natural Protegida'],
    ['PC', 'Conservación'], ['PRH', 'Protección de Recursos Hídricos']]],
];
const CLAVE_USO = new Map(USOS_SUELO.flatMap(([, l]) => l));
const MAPA_USOS = 'Para ver qué clave tiene un predio, consulta el mapa municipal: visorurbano.com/mapa';

function respuestaPlanes(t) {
  const clave = t.match(/\b(?:que (?:es|significa|quiere decir)|significado de)\s+(?:(?:el|la)\s+)?(?:(?:clave|uso|zona)\s+)?(h[1-5]|cs[1-5]|i[1-5]|e[1-5]|ea|rie|ris|rit|arn|anp|pc|prh)\b/);
  if (clave) {
    const c = clave[1].toUpperCase();
    const lote = HABITACIONAL[c] ? (c === 'H5' ? ' En los planes parciales es vivienda de interés social.' : ` En los planes parciales son zonas donde predominan ${HABITACIONAL[c]}.`) : '';
    return `En pocas palabras:\n${c} es la clave de uso de suelo ${CLAVE_USO.get(c)}.${lote}\n\n${MAPA_USOS}`;
  }
  if (/\b(tipos?|claves?|clasificacion|listado|lista|categorias?)\b.{0,20}\busos? (de|del) suelo\b|\busos? (de|del) suelo (hay|existen)\b/.test(t)) {
    return 'En pocas palabras:\nEl listado municipal de Guadalajara tiene 28 tipos de uso de suelo.\n\n' +
      USOS_SUELO.map(([grupo, l]) => `${grupo}:\n${l.map(([c, n]) => `- ${c}: ${n}`).join('\n')}`).join('\n\n') + `\n\n${MAPA_USOS}`;
  }
  const plan = /\b(plan(es)? parcial(es)?|programas? (municipal(es)? )?de desarrollo urbano|plan(es)? de desarrollo urbano|pmdu|ppdu)\b/.test(t);
  if (plan && /\b(vigentes?|vigencia|actualiz\w*|aprob\w*|public\w*|fecha|ultim\w*|(?<!panteon |rancho )nuevos?)\b/.test(t)) {
    if (/\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto)\b/.test(t)) {
      return 'Solo tengo cargado el estado de los planes del municipio de Guadalajara. Para otro municipio, consúltalo en su área de ordenamiento territorial.';
    }
    return 'En pocas palabras:\nEn Guadalajara el Programa Municipal de Desarrollo Urbano se actualizó en 2026 y los planes parciales siguen vigentes sin cambios.\n\n' +
      'Programa Municipal de Desarrollo Urbano:\n- Aprobado el 30 de septiembre de 2026 (decreto D 53/18/26).\n- Publicado en la Gaceta Municipal el 20 de octubre de 2026.\n- Integra el Plan de Desarrollo Urbano de Centro de Población.\n\n' +
      'Planes parciales:\n- Publicados en la Gaceta Municipal el 5 de enero de 2018.\n- Sin actualizaciones ni modificaciones.\n\n' +
      'El programa entró en vigor al publicarse, pero surte efectos hasta que se inscriba en el Registro Público de la Propiedad.\n\nTengo cargados ese programa y los planes parciales de los 7 distritos urbanos.\n\nFundamento: oficio CGGIC/DOT/1396/2026 del 3 de diciembre de 2026, Dirección de Ordenamiento del Territorio.';
  }
  return null;
}

// ------------------------------------------------------------------ contenido de los planes municipales (rag/planes.json)
let PLANES = null;
function cargarPlanes() {
  if (!PLANES) { const data = require('../rag/planes.json'); PLANES = new Corpus(data.docs, data.chunks); }
  return PLANES;
}
const PMD_ACTUAL = 'Plan Municipal de Desarrollo y Gobernanza 2024-2027';
const PMD_ANTERIOR = 'Plan Municipal de Desarrollo 2021-2024';
const PDUCP = 'Plan de Desarrollo Urbano de Centro de Población 2017-2042';
const PMDU = 'Programa Municipal de Desarrollo Urbano 2026';
const URL_PMDU = 'https://transparenciagdl.guadalajara.gob.mx/sites/default/files/GacetaTomoVEjemplar29Octubre20-2026.pdf';
const AVISO_PLAN = {
  [PMDU]: `Entró en vigor al publicarse el 20 de octubre de 2026 y surte efectos una vez inscrito en el Registro Público de la Propiedad. Las páginas son las del PDF oficial: ${URL_PMDU}`,
  [PMD_ANTERIOR]: 'Es el plan de la administración anterior; su periodo ya terminó.',
  [PDUCP]: 'Es la versión 2017. El Programa Municipal de Desarrollo Urbano 2026 la sustituye e integra.',
};

function respuestaContenidoPlan(q) {
  const t = norm(q);
  if (/plan(es)? parcial/.test(t)) return null;
  const pide = /centro de poblacion|quinto centenario|distritos? urbanos?|plan(es)? (municipal(es)? )?de desarrollo|plan(es)? municipal(es)?|plan de gobernanza|desarrollo y gobernanza|ejes? de desarrollo|pilares|vision 2042|plan 20(17|21|24)|programa (municipal )?de desarrollo urbano|programa municipal|\bpmdu\b/;
  if (!pide.test(t)) return null;
  if (/\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto)\b/.test(t)) return { texto: 'Solo tengo cargados los planes municipales de Guadalajara.', refs: [] };
  const doc = /2017|quinto centenario/.test(t) ? PDUCP
    : /2021|plan anterior/.test(t) ? PMD_ANTERIOR
      : /centro de poblacion|distritos? urbanos?|desarrollo urbano|programa municipal|\bpmdu\b/.test(t) ? PMDU : PMD_ACTUAL;
  const cierre = (lineas, refs) => ({ texto: [...lineas, AVISO_PLAN[doc], `Fundamento: ${doc}.`].filter(Boolean).join('\n\n'), refs });

  if (doc === PMD_ACTUAL && /\b(ejes?|pilares)\b/.test(t)) {
    return cierre(['En pocas palabras:\nEl plan 2024-2027 se apoya en tres pilares y se organiza en siete ejes.',
      'Pilares:\n- Seguridad ciudadana.\n- Servicios y espacios públicos.\n- Política social y de cuidados.',
      'Ejes:\n- Guadalajara próspera.\n- Guadalajara construyendo comunidad.\n- Guadalajara segura, justa y en paz.\n- Guadalajara funcional y con servicios de calidad.\n- Guadalajara ordenada y sustentable.\n- Guadalajara honesta y bien administrada.\n- Guadalajara te cuida.'], []);
  }
  if (doc !== PMD_ANTERIOR && doc !== PMD_ACTUAL && /distritos?/.test(t) && /\b(cuales|cuantos|lista|nombres?)\b/.test(t)) {
    return cierre(['En pocas palabras:\nGuadalajara se divide en 7 distritos urbanos.',
      ['Centro Metropolitano', 'Minerva', 'Huentitán', 'Oblatos', 'Olímpica', 'Tetlán', 'Cruz del Sur'].map((n, i) => `- Distrito ${i + 1}: ${n}`).join('\n')], []);
  }

  // se quita el nombre del plan para buscar solo el asunto
  const asunto = t.replace(/programa (municipal )?de desarrollo urbano|programa municipal|\bpmdu\b|plan(es)? (municipal(es)? )?de desarrollo( urbano)?( y gobernanza)?( de centro de poblacion)?|centro de poblacion|quinto centenario|20\d\d( ?- ?20\d\d)?|plan anterior|vision/g, ' ')
    .replace(/\b(que|cual|cuales|como|dice|dicen|propone|plantea|sobre|acerca|segun|en|el|la|los|las|del|de|un|una|para|hay|es|son|guadalajara|municipio|municipal|plan)\b/g, ' ')
    .replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!asunto) {
    return cierre([`En pocas palabras:\nTengo cargado el ${doc}. Pregúntame por un tema concreto, por ejemplo movilidad, seguridad, agua o espacios públicos.`], []);
  }
  const corpus = cargarPlanes();
  const hallazgos = corpus.buscar(asunto, { topK: 3, soloDocs: [doc] });
  if (!hallazgos.length) return { texto: `No encontré eso en el ${doc}, así que no lo contesto.`, refs: [] };
  const claves = new Set(corpus.expandir(asunto).flat());
  return cierre(['Qué dice el plan:\n' + hallazgos.map((h) => `- Pág. ${h.pagina}: "${fragmento(h.texto, claves, 300)}"`).join('\n')],
    hallazgos.map((h) => ({ documento: h.documento, pagina: h.pagina })));
}

/** Preguntas generales: fragmentos de los planes (PMD 2024-2027 y Centro de Población) que tratan todo lo preguntado. */
function buscarEnPlanes(q) {
  const ruido = new Set(tokens('que hacer hace hay existe tiene sobre contra ciudad guadalajara municipio municipal jalisco plan programa desarrollo quiero saber dice propone acciones'));
  const asunto = tokens(q).filter((t) => !ruido.has(t));
  // Preguntas de personas u opiniones no son de planeación: no se contestan con un párrafo suelto.
  if (!asunto.length || /\b(quien|quienes|opinas|opinion|gobernador|alcalde)\b/.test(norm(q))) return [];
  const corpus = cargarPlanes();
  const claves = asunto.map((t) => corpus.corregir(t));
  const vq = semantica() ? vectorTexto(claves.map((t) => [t, corpus.idf.get(t) || 0])) : null;
  const enDoc = (doc) => corpus.buscar(claves.join(' '), { topK: 8, soloDocs: [doc] }).filter((h) => {
    const palabras = new Set(tokens(h.texto));
    const directas = claves.filter((t) => palabras.has(t)).length;
    const todas = claves.every((t) => palabras.has(t) || (SINONIMOS[t] || []).some((s) => tokens(s).some((x) => palabras.has(x))) || parecidas(t).some(([x]) => palabras.has(x)));
    if (!directas || !todas) return false;
    if (!vq) return true;
    const vf = vectorTexto([...palabras].map((w) => [w, corpus.idf.get(w) || 0]));
    let cos = 0; for (let k = 0; k < vf.length; k++) cos += vq[k] * vf[k];
    return cos >= 0.4;
  });
  const gobierno = enDoc(PMD_ACTUAL);
  // El programa 2026 tiene 900 páginas y alguna coincide con casi cualquier frase: solo se agrega si el plan de gobierno también trata el asunto.
  if (!gobierno.length) {
    // Solo el programa: con dos palabras o más, y que el asunto salga en varios fragmentos (no una mención suelta).
    const programa = claves.length < 2 ? [] : enDoc(PMDU);
    return programa.length >= 5 ? programa.slice(0, 2) : [];
  }
  return [...gobierno.slice(0, 1), ...enDoc(PMDU).slice(0, 1)];
}
function bloquePlanes(hallazgos, q) {
  const claves = new Set(cargarPlanes().expandir(q).flat());
  return 'Qué dicen los planes de desarrollo de Guadalajara:\n' +
    hallazgos.map((h) => `- ${h.documento}, pág. ${h.pagina}: "${fragmento(h.texto, claves, 300)}"`).join('\n');
}

// ------------------------------------------------------------------ planes parciales 2018 (rag/parciales.json)
let PARCIALES = null;
const INDICE_PARCIAL = new Map();
function datosParciales() { return PARCIALES || (PARCIALES = require('../rag/parciales.json')); }
function corpusParcial(id) {
  if (!INDICE_PARCIAL.has(id)) {
    const d = datosParciales();
    INDICE_PARCIAL.set(id, new Corpus([{ id: 0, title: d.docs[id].title }],
      d.chunks.filter((c) => id in c.en).map((c) => ({ d: 0, p: c.en[id], t: c.t, ref: '' }))));
  }
  return INDICE_PARCIAL.get(id);
}
const NOMBRE_USO = (c) => CLAVE_USO.get(c.split('-')[0]) || c;
const HABITACIONAL = { H1: 'lotes de 800 m2 y más de 20 m de frente', H2: 'lotes de 300 m2 y más de 10 m de frente',
  H3: 'lotes de 120 m2 y más de 8 m de frente', H4: 'lotes de 90 m2 y más de 6 m de frente', H5: 'vivienda de interés social' };
// Colonias cuyo nombre también es una palabra corriente: solo cuentan si la pregunta menciona el plan parcial.
const NOMBRE_COMUN = /^(oriente|country|balcones|artesanos|atlas|transito|independencia|ferrocarril|abastos|fresno|tecnologico|zoologico)$/;
const DISTRITOS = ['Centro Metropolitano', 'Minerva', 'Huentitán', 'Oblatos', 'Olímpica', 'Tetlán', 'Cruz del Sur'];
const AVISO_PARCIAL = 'Planes parciales publicados el 5 de enero de 2018; el municipio informó en diciembre de 2026 que siguen vigentes.';

function respuestaParcial(q) {
  const t = norm(q).replace(/-/g, ' ');
  const mencionaPlan = /plan(es)? parcial|subdistrito/.test(t);
  const zonal = /\b(zonas?|zonificacion|claves?|usos?|plan)\b/.test(t);
  if (!mencionaPlan && !zonal) return null;
  const docs = datosParciales().docs;
  const nombrado = [...docs].sort((a, b) => b.nombre.length - a.nombre.length).find((d) => {
    const n = norm(d.nombre).replace(/-/g, ' ');
    return (mencionaPlan || !NOMBRE_COMUN.test(n)) && new RegExp(`\\b${n}\\b`).test(t);
  });
  if (!mencionaPlan && !nombrado) return null;
  if (/\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto)\b/.test(t)) return 'Solo tengo planes parciales del municipio de Guadalajara.';
  const num = t.match(/subdistrito (?:urbano )?(\d+)/);
  // el nombre de la colonia se quita antes: "Poblado de Tetlán" no debe contar además como el distrito Tetlán
  const sinColonia = nombrado ? t.replace(norm(nombrado.nombre).replace(/-/g, ' '), ' ') : t;
  const porNombre = DISTRITOS.findIndex((n) => new RegExp(`\\b${norm(n)}\\b`).test(sinColonia)) + 1;
  const dist = porNombre || Number((t.match(/distrito (?:urbano )?([1-7])\b/) || [])[1]) || 0;
  const doc = nombrado || (num && dist ? docs.find((d) => d.distrito === dist && d.sub === Number(num[1])) : null);
  const lista = (n) => docs.filter((d) => d.distrito === n).sort((a, b) => a.sub - b.sub).map((d) => `- ${d.sub}: ${d.nombre}`).join('\n');

  let asunto = sinColonia.replace(/plan(es)? parcial(es)?( de desarrollo urbano)?|subdistritos?( urbanos?)?( \d+)?|distritos?( urbanos?)?( \d+)?/g, ' ');
  for (const n of DISTRITOS) asunto = asunto.replace(new RegExp(`\\b${norm(n)}\\b`, 'g'), ' ');
  asunto = asunto.replace(/\b(que|cual|cuales|como|dice|dicen|hay|es|son|tiene|tienes|tengo|cargados?|de|del|en|el|la|los|las|un|una|para|sobre|segun|colonia|mi|me|puedes?|dame|muestra|lista|guadalajara|un|plan|planes|y|se|por)\b/g, ' ')
    .replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();

  if (!doc && num && !dist) return `Dime de qué distrito es ese subdistrito: ${DISTRITOS.map((n, i) => `${n} (${i + 1})`).join(', ')}.`;
  if (!doc && num) return `No tengo el plan parcial de ese subdistrito. Del distrito ${dist} tengo:\n\n${lista(dist)}`;
  if (doc && (!asunto || /^(zonas?|zonificacion|claves?|usos?|suelo|usos suelo|zonas claves)( .{0,10})?$/.test(asunto))) {
    const conteo = new Map();
    for (const z of doc.zonas) { const c = z.split('/')[2].split('-')[0]; conteo.set(c, (conteo.get(c) || 0) + 1); }
    const filas = [...conteo].sort((a, b) => b[1] - a[1]).map(([c, n]) => `- ${c}, ${NOMBRE_USO(c)}: ${n} ${n === 1 ? 'zona' : 'zonas'}`);
    return `En pocas palabras:\nEl plan parcial ${doc.nombre} (distrito ${doc.distrito}, subdistrito ${doc.sub}) tiene ${doc.zonas.length} zonas con clave.\n\n` +
      `Zonas por uso de suelo:\n${filas.join('\n')}\n\nPara saber cuál le toca a un predio y sus medidas (COS, CUS, altura), revisa el plano de zonificación del plan o visorurbano.com/mapa.\n\n${AVISO_PARCIAL}`;
  }
  if (!asunto) {
    return 'En pocas palabras:\nTengo los planes parciales de # subdistritos de Guadalajara. Dime cuál te interesa.\n\n'.replace('#', docs.length) +
      `${DISTRITOS.map((n, i) => `Distrito ${i + 1} ${n}:\n${lista(i + 1)}`).join('\n\n')}\n\n${AVISO_PARCIAL}`;
  }
  const corpus = corpusParcial(doc ? doc.id : docs.find((d) => d.distrito === (dist || 2)).id);
  const hallazgos = corpus.buscar(asunto, { topK: 3 });
  if (!hallazgos.length) return 'No encontré eso en los planes parciales que tengo, así que no lo contesto.';
  const claves = new Set(corpus.expandir(asunto).flat());
  const nota = doc ? `Fundamento: ${doc.title}.` : `Cité el plan parcial ${docs.find((d) => d.distrito === (dist || 2)).nombre}. Dime tu subdistrito para citar el tuyo.`;
  return 'Qué dice el plan parcial:\n' + hallazgos.map((h) => `- Pág. ${h.pagina}: "${fragmento(h.texto, claves, 300)}"`).join('\n') +
    `\n\n${nota}\n\n${AVISO_PARCIAL}`;
}

// ------------------------------------------------------------------ respuestas directas a preguntas que la búsqueda por palabras contesta mal
/** Preguntas con una respuesta exacta en los PDF: el buscador general las diluía en la guía del tema. */
const GIROS_CAJON = [
  [/restaurante|taqueria|fonda|cenaduria|\bbar(es)?\b|salon de baile|\bcine\b/, 'Restaurantes, bares y similares', 7.5],
  [/salon de eventos/, 'Salón de eventos y similares', 15],
  [/ferreteria|tlapaleria/, 'Ferretería o tlapalería', 50],
  [/oficina/, 'Oficinas privadas', 30],
  [/taller mecanico/, 'Taller mecánico', 30],
];
function puntual(tema, documento, ref, pagina, texto) {
  return { tema, ref: { documento, ref, pagina }, texto: `${texto}\n\nFundamento: ${documento}, ${ref} (pág. ${pagina}).` };
}
function respuestaPuntual(corpus, q, mem) {
  const t = norm(q);
  // "¿Qué dice el artículo 249 del reglamento?": el texto de ese artículo, no un resumen del tema.
  const art = t.match(/\b(?:articulo|art\.?)\s*(\d+)\b/);
  const doc = art && DOC_NOMBRADO.find(([re]) => re.test(t));
  if (doc) {
    const ref = `Art. ${art[1]}`;
    const partes = corpus.chunks.filter((c) => c.ref === ref && corpus.titulo(c.d) === doc[1]);
    if (!partes.length) return { tema: null, ref: null, texto: `No tengo el artículo ${art[1]} de ${doc[1]} en el texto cargado, así que no lo contesto.` };
    let texto = limpiar(partes[0].t);
    for (const c of partes.slice(1)) { // los fragmentos se traslapan: se pega solo lo nuevo
      const sig = limpiar(c.t); let n = Math.min(texto.length, sig.length);
      while (n > 0 && !texto.endsWith(sig.slice(0, n))) n--;
      texto += (n ? '' : ' ') + sig.slice(n);
    }
    if (texto.length > 1400) texto = texto.slice(0, 1400).replace(/\s+\S*$/, '') + '… (el artículo sigue)';
    return puntual(null, doc[1], ref, partes[0].p, `Texto del ${ref.replace('Art.', 'artículo')}:\n${texto}`);
  }
  if (/dictamen de (trazo[, ]+)?usos y destinos/.test(t) && /\b(que (es|son|significa)|para que|cuando|necesito)\b/.test(t)) {
    return puntual('zonificacion', 'Código Urbano', 'Art. 284', 91,
      'En pocas palabras:\nEs el documento con el que el municipio certifica qué clasificación y qué uso tiene un predio según la zonificación vigente. Se pide antes de hacer obras de edificación.\n\nHay dos tipos:\n- Dictamen de usos y destinos: certifica la clasificación y el uso del predio.\n- Dictamen de trazo, usos y destinos específicos: además precisa las normas y lineamientos para el proyecto de urbanización o edificación.');
  }
  if (/\b(ciclovia|ciclopista)s?\b/.test(t) && /\b(ancho|anchura|medidas?|mide)\b/.test(t) && !/banqueta/.test(t)) {
    return puntual('ciclista', 'Reglamento de Zonificación', 'Art. 309', 184,
      'En pocas palabras:\nDepende del tipo de ciclopista.\n\nAnchos:\n- Tipo I (separada), de dos sentidos: de 2.10 a 2.40 metros.\n- Tipo II (junto al carril), de un sentido: de 1.20 a 1.50 metros desde la guarnición.\n- Tipo III (junto a autos estacionados), de un sentido: de 4.00 a 4.30 metros, contando el estacionamiento.');
  }
  if (/\b(multa|sancion|infraccion)/.test(t) && /estacion/.test(t) && /banqueta|acera/.test(t)) {
    const r = puntual('peatonal', 'Ley de Movilidad', 'Art. 362', 152,
      'En pocas palabras:\nEstá prohibido (Art. 174). La multa es de 10 a 15 veces el valor de la UMA cuando el vehículo en la banqueta impide o entorpece el paso de los peatones.\n\nEn motocicleta la prohibición está en el Art. 215.');
    return r;
  }
  if (/\b(prioridad|preferencia|jerarquia)\b/.test(t) && /peat|caminan|a pie/.test(t)) {
    return puntual('peatonal', 'Ley de Movilidad', 'Art. 27', 25,
      'En pocas palabras:\nLas personas a pie tienen preferencia de paso sobre los vehículos motorizados en todos los cruceros y zonas de paso peatonal.\n\nTambién la tienen las personas con discapacidad o movilidad limitada, ciclistas, usuarias de movilidad activa, de vehículos de tracción animal y del transporte público.');
  }
  if (/\b(bar|cantina)(es|s)?\b/.test(t) && /escuela|colegio|primaria|kinder/.test(t)) {
    return { tema: null, ref: null, texto: 'En pocas palabras:\nEn mis documentos no encontré una distancia mínima entre un bar y una escuela, así que no puedo decirte si se permite.\n\nQué revisar:\n- El reglamento municipal de giros comerciales y de bebidas alcohólicas, que no tengo cargado.\n- La zona del predio con un dictamen de usos y destinos.' };
  }
  const giro = /caj[oó]n|cajones|estacionamiento/.test(t) && GIROS_CAJON.find(([re]) => re.test(t));
  if (giro && mem.m2) {
    const [, nombre, cada] = giro;
    const exacto = mem.m2 / cada; const total = Math.ceil(exacto);
    return puntual('estacionamiento', 'Reglamento de Zonificación', 'Art. 351', 207,
      `En pocas palabras:\nPara ${fmtNum(mem.m2)} m2 construidos salen ${total} cajones.\n\nLa cuenta:\n- Tu giro lo tomo como "${nombre}": 1 cajón por cada ${fmtNum(cada)} m2 construidos.\n- ${fmtNum(mem.m2)} ÷ ${fmtNum(cada)} = ${fmtNum(exacto)}${total !== exacto ? ` (redondeado hacia arriba: ${total}; confirma el criterio en ventanilla)` : ''}.\n- De ellos, ${Math.ceil(total / 25)} para personas con discapacidad (1 por cada 25 totales o menos, Art. 36 de la norma de accesibilidad).`);
  }
  return null;
}

/** ¿La pregunta pide datos de un plan parcial? (la definición de "plan parcial" no cuenta) */
function preguntaDeParcial(q) {
  const t = norm(q);
  if (/que (es|son|significa) (un |el |los )?plan(es)? parcial(es)?\??$/.test(t)) return false;
  return /plan(es)? parcial/.test(t) || respuestaParcial(q) !== null;
}

function respuestaDirecta(q, anterior) {
  const t = norm(q);
  const planes = respuestaPlanes(t);
  if (planes) return { tema: null, ref: null, texto: planes };
  const parcial = /que (es|son|significa) (un |el |los )?plan(es)? parcial(es)?\??$/.test(t) ? null : respuestaParcial(q);
  if (parcial) return { tema: null, ref: null, texto: parcial };
  const contenido = respuestaContenidoPlan(q);
  if (contenido) return { tema: null, ref: null, texto: contenido.texto };
  if (/\besquinas?\b/.test(t) && /\b(rampas?|pendiente)\b/.test(`${t} ${norm(anterior)}`)) {
    return { tema: 'peatonal', ref: { documento: 'Reglamento de Zonificación', ref: 'Art. 249', pagina: 155 },
      texto: 'En pocas palabras:\nEn las esquinas la rampa puede tener una pendiente de 10 % como máximo.\n\nMedidas mínimas de la rampa en esquina:\n- Ancho: 1 metro.\n- Banqueta antes de iniciar la rampa: 1.60 m de ancho.\n- Desnivel de la guarnición: 0.15 m como máximo.\n- Piso terso pero no resbaladizo, sin relieves.\n- Las rampas de ambas aceras van alineadas.\n\nSe pueden usar otras medidas si la vía lo obliga y el Ayuntamiento y el DIF estatal las aprueban.\n\nFundamento: Reglamento de Zonificación, Art. 249 (pág. 155).' };
  }
  if (/\b(cuanto (cuesta|sale|se paga|cobran|vale)|costo|precio|tarifa)\b/.test(t) && /\b(licencia|permiso|dictamen)\b/.test(t) && !/\b(conducir|manejar|chofer)\b/.test(t)) {
    return { tema: 'zonificacion', ref: { documento: 'Código Urbano', ref: 'Art. 287', pagina: 92 },
      texto: 'En pocas palabras:\nNo tengo el monto. Las licencias de construcción se pagan según la Ley de Ingresos de cada municipio, que no está entre mis documentos.\n\nCómo saberlo:\n- Busca la Ley de Ingresos vigente de tu municipio, en el apartado de licencias de construcción.\n- O pide la cotización en la ventanilla de obras o desarrollo urbano, con los metros cuadrados y el tipo de obra.\n\nFundamento: Código Urbano, Art. 287 (pág. 92).' };
  }
  if (/\batlas de riesgos?\b/.test(t)) {
    return { tema: null, ref: null, texto: 'No tengo cargado el Atlas de Riesgo, así que no lo contesto. Consúltalo con Protección Civil de tu municipio.' };
  }
  if (/\bsare\b|apertura rapida/.test(t)) {
    return { tema: 'zonificacion', ref: null, texto: 'En pocas palabras:\nSARE es el Sistema de Apertura Rápida de Empresas: un trámite simplificado para giros comerciales de bajo riesgo.\n\nNo tengo cargada la lista de giros SARE ni sus requisitos. Confírmalos en la ventanilla de tu municipio.' };
  }
  if (/\b(video|videos|camara|aforo)\b/.test(t) && /\b(como|proces\w*|analiz\w*|funciona|sirve|usa\w*|subir|subo)\b/.test(t)) {
    return { tema: null, ref: null, texto: 'El video, las imágenes y la cámara se procesan con ONNX Runtime: con CUDA si abres el sitio desde la computadora que tiene el motor, y en tu navegador si no. Cuento peatones, ciclistas, autos, motos, transporte público y carga.' };
  }
  if (/\bmapa\b/.test(t) && /\b(como|funciona|sirve|uso|usar|usa|marco|marcar)\b/.test(t)) {
    return { tema: null, ref: null, texto: 'Marca un punto de Jalisco en el mapa y pregunta qué se puede construir ahí. Ese análisis solo lo hago con CUDA conectado.' };
  }
  if (/\b(receta|cocinar|chiste|pelicula|cancion|futbol|mundial|horoscopo)\b/.test(t) && !/\b(rampa|banqueta|cajon|cajones|licencia|terreno|construir|negocio|predio)\b/.test(t)) {
    return { tema: null, ref: null, texto: 'Eso no lo puedo contestar. Te ayudo con construcción, uso de suelo, banquetas, accesibilidad y movilidad en Guadalajara y su zona metropolitana.' };
  }
  return null;
}

function preguntaDePredio(q) { return tokens(q).some((t) => PALABRAS_PREDIO.has(t)); }

function detectarTemas(q) {
  const crudo = ` ${norm(q)} `; const toks = new Set(tokens(q)); const pts = [];
  for (const tema of TEMAS) {
    let n = 0;
    for (const c of tema.claves) {
      if (c.includes(' ')) n += crudo.includes(c) ? 2 : 0;
      else if (toks.has(stem(c)) || toks.has(c)) n += 1;
    }
    if (n) pts.push([n, tema]);
  }
  pts.sort((a, b) => b[0] - a[0]);
  return pts.slice(0, 2).map((x) => x[1]);
}

function extraerCoeficientes(hallazgos) {
  const re = /\b(COS|CUS|CUZ)\b[^0-9\n]{0,40}?(\d+[.,]\d+)/g; const out = [];
  for (const h of hallazgos) for (const m of h.texto.matchAll(re)) out.push(`${m[1]}: ${m[2].replace(',', '.')} (${h.documento}, ${h.ref})`);
  return [...new Set(out)].slice(0, 8);
}

// ------------------------------------------------------------------------- chat
// Cómo habla URBIN: primero lo importante en pocas palabras, después lo que dice la norma, y siempre una
// pregunta para afinar. La conversación (memoria, intenciones, siglas) vive en ub-conversacion.js.

// ------------------------------------------------------------------------- un cruce descrito
// Si la persona cuenta cómo es su cruce (carriles, escuela, semáforo), se contesta sobre ese cruce. Solo cifras de los PDF.
function datosCruce(texto) {
  const t = norm(texto);
  if (!/\b(cruces?|cruzar|semaforo)\b/.test(t)) return null;
  const n = t.match(/\b(\d{1,2}|un|dos|tres|cuatro|cinco|seis)\s+carril(?:es)?\b/);
  const carriles = n ? ({ un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 }[n[1]] || Number(n[1])) : 0;
  const escuela = /\b(escuela|primaria|secundaria(?! (y|o) terciaria)|kinder|preescolar|colegio|preparatoria)\b/.test(t.replace(/\b(calle|via|vialidad) secundaria\b/g, ''));
  const sinSemaforo = /\b(sin|no hay|no tiene|falta) (un )?semaforo\b/.test(t);
  return carriles || escuela || sinSemaforo ? { carriles, escuela, sinSemaforo } : null;
}

function respuestaCruce(d, detalle) {
  const señas = [d.carriles && `${d.carriles} ${d.carriles === 1 ? 'carril' : 'carriles'}`, d.escuela && 'junto a una escuela', d.sinSemaforo && 'sin semáforo'].filter(Boolean).join(', ');
  const lineas = []; const refs = [];
  const pon = (texto, documento, ref, pagina) => { lineas.push(`- ${texto} (${documento}, ${ref}).`); refs.push({ documento, ref, pagina }); };
  const LEY = 'Ley de Movilidad'; const REG = 'Reglamento de Zonificación';
  if (d.escuela) pon('Las y los estudiantes tienen paso preferencial cerca de su escuela, y la autoridad debe protegerlos con dispositivos y señalamientos', LEY, 'Art. 28', 25);
  pon('Velocidad máxima: 30 km/h si es calle secundaria o terciaria' + (d.escuela ? ' (ahí, 10 km/h a la entrada y salida de la escuela)' : '') + '; 50 km/h si es vía primaria. Ninguna intersección puede pasar de 50 km/h', LEY, 'Art. 124', 74);
  if (d.sinSemaforo) pon('Donde una ruta a pie coincide con el tráfico de vehículos, se deben poner semáforos peatonales con luz y sonido', REG, 'Art. 256', 157);
  pon('El paso peatonal va en amarillo y mide de 1.8 a 4.5 m de ancho', REG, 'Art. 330', 197);
  if (d.carriles >= 4) pon('En una avenida ancha, una isleta sirve de refugio a quien no alcanza a cruzar de una sola vez', REG, 'Art. 320', 194);
  if (detalle) pon('Antes que un puente o paso subterráneo, se procura resolver el cruce en el diseño de la calle', LEY, 'Art. 154', 83);
  const pide = ['Qué puedes pedir al municipio:', `- Que revise el cruce y ponga señalamiento${d.sinSemaforo ? ' y semáforo peatonal' : ''}.`];
  if (d.escuela) pide.push('- Que aplique medidas para bajar la velocidad y mejorar el resguardo en el entorno escolar (Ley de Movilidad, Art. 28).');
  return { texto: [`Para tu cruce (${señas}):\n` + lineas.join('\n'), pide.join('\n'),
    'Nota: es un resumen de la norma; confirma el texto vigente antes de un trámite.'], refs };
}

const C = conversacion;

function tituloTema(id) { const t = TEMAS.find((x) => x.id === id); return t ? t.titulo : 'ese tema'; }

/** Cada cita en una sola línea: "- Fuente, Art. N (pág. P): texto". */
function citas(hallazgos, claves, limite) {
  return hallazgos.map((h) => `- ${h.documento}, ${h.ref} (pág. ${h.pagina}): "${fragmento(h.texto, claves, limite)}"`);
}

function salida(texto, mem, { sugerencias = [], datos, gis, lat = null, lon = null } = {}) {
  return {
    respuesta_texto: cleanAiText(texto),
    sugerencias: sugerencias.slice(0, 4),
    memoria: mem,
    datos_normativos: datos || { status: 'conversacion', coefficients: [], compatibility: [], normativas_encontradas: 0, referencias: [], temas: [] },
    contexto_gis: { lat, lon, sources: gis || {} },
  };
}

// Añade los mapas del Programa 2026 cuando la pregunta trata de algo que está dibujado en ellos.
async function responderChat(corpus, args = {}) {
  let out = await responderSinMapas(corpus, args);
  // Si no se entendió, reintenta una vez corrigiendo faltas de ortografía contra las palabras de los PDF.
  if (/^No tengo eso cargado/.test(out.respuesta_texto)) {
    const crudo = norm(args.pregunta || '');
    const corregida = crudo.replace(/[a-z]{8,}/g, (w) => corpus.corregir(w));
    if (corregida !== crudo) {
      const otra = await responderSinMapas(corpus, { ...args, pregunta: corregida });
      if (!/^No tengo eso cargado/.test(otra.respuesta_texto)) out = otra;
    }
  }
  const hallados = buscarMapas(args.pregunta);
  if (!hallados.length || /^Texto del artículo/.test(out.respuesta_texto)) return out;
  const bloque = bloqueMapas(hallados, URL_PMDU);
  if (pideMapa(args.pregunta)) return { ...out, respuesta_texto: `${bloque}\n\n${AVISO_PLAN[PMDU]}` };
  if (/^No tengo eso cargado/.test(out.respuesta_texto)) return out;
  return { ...out, respuesta_texto: `${out.respuesta_texto}\n\n${bloque}` };
}

async function responderSinMapas(corpus, { pregunta, lat, lon, previa, gis: gisPrevio, memoria } = {}) {
  const original = limpiar(pregunta);
  pregunta = original || 'Consulta normativa y de movilidad';
  const mem = C.limpiarMemoria(memoria);
  if (!original) return salida('Escribe tu duda con tus palabras o elige una de estas opciones.', mem, { sugerencias: C.MENU, lat: null, lon: null });
  const pendiente = mem.pendiente;
  const intent = C.intencion(original);
  mem.turnos += 1;

  if (intent === 'olvidar') {
    return salida('Listo, empecé de cero: ya no recuerdo lo que me habías contado. ¿Qué quieres saber?', C.memoriaVacia(), { sugerencias: C.MENU, lat, lon });
  }
  const nuevos = C.aprender(mem, original);
  delete mem.pendiente;

  const tieneCoords = lat !== null && lat !== undefined && lat !== '' && lon !== null && lon !== undefined && lon !== '' &&
    Number.isFinite(Number(lat)) && Number.isFinite(Number(lon));
  const base = { lat: tieneCoords ? lat : null, lon: tieneCoords ? lon : null };

  // Consulta específica de inundaciones: prioriza el Mapa Único de Inundaciones (MUI) de IMEPLAN.
  // El MUI muestra sitios recurrentes y zonas críticas; no equivale a una alerta en tiempo real.
  if (/\b(inund|inundable|inundacion|inundaciones|encharcam|anegamiento|desbordamiento|desbordamientos|mui|mapa unico de inundaciones)\b/.test(norm(original))) {
    const preguntaPuntual = /\b(mi terreno|mi casa|mi domicilio|mi colonia|esta ubicacion|este punto|estas coordenadas|latitud|longitud|predio|direccion|dirección|cerca de mi|por aqui)\b/.test(norm(original));
    const texto = [
      'Para consultar zonas de inundación en la Zona Metropolitana de Guadalajara, usa primero el Mapa Único de Inundaciones (MUI) de IMEPLAN:',
      '1. Abre el visor oficial: https://sigmetro.imeplan.mx/mapa/mui',
      '2. Busca el municipio, colonia, calle o dirección y acerca el mapa al punto que quieres revisar.',
      '3. Activa o consulta las capas de Sitios Recurrentes de Inundación y zonas críticas. Revisa el polígono o punto, su prioridad y la información disponible.',
      '4. Si vas a revisar una ruta, consulta todo el trayecto, especialmente pasos a desnivel, retornos subterráneos y cruces de cauces.',
      'El MUI reúne registros históricos y sitios recurrentes. La prioridad alta, media o baja sirve para orientar la prevención; no significa que una zona esté segura cuando aparece con prioridad baja ni que fuera del mapa no pueda inundarse.',
      'Para complementar el análisis de peligro y vulnerabilidad, consulta también el Atlas Metropolitano de Riesgos: https://sigmetro.imeplan.mx/mapa/amr',
      preguntaPuntual
        ? 'Si quieres que te oriente sobre un domicilio o terreno, marca el punto en el mapa de URBIN o comparte la dirección. Puedo ayudarte a localizar qué revisar en el MUI, pero no debo afirmar que el predio está dentro o fuera de una zona inundable sin consultar y verificar la capa cartográfica exacta. Para decisiones de construcción o seguridad, solicita la valoración de Protección Civil.'
        : 'Importante: el MUI es una herramienta de consulta basada en registros y análisis técnicos; no es un sistema de alertas en tiempo real ni sustituye indicaciones de Protección Civil.',
      'Fuente principal: IMEPLAN, Mapa Único de Inundaciones (MUI). Información de actualización y metodología: https://www.imeplan.mx/mapa-unico-inundaciones2024'
    ].join('\n\n');
    const datos = { status: 'con_fundamento', coefficients: [], compatibility: [], normativas_encontradas: 1,
      referencias: [{ documento: 'IMEPLAN, Mapa Único de Inundaciones (MUI)', ref: 'Visor metropolitano de sitios recurrentes de inundación' }], temas: ['riesgos', 'inundaciones'] };
    return salida(texto, mem, { datos, sugerencias: ['¿Cómo reviso una dirección en el MUI?', '¿Qué significa prioridad alta, media o baja?', '¿Cómo identifico una ruta con riesgo de inundación?'], ...base });
  }

  // Atlas de riesgos: respuesta informativa con fuentes oficiales y límites explícitos.
  // No sustituye la consulta de las capas cartográficas para un predio concreto.
  if (!/plan(es)? parcial|subdistrito/.test(norm(original)) && (/\b(atlas|(?<!(bajo|alto|mediano) )riesgos?|peligro|amenaza|inund|desbord|onda de calor|calor extremo|onda de frio|frio extremo|incendio forestal|sequia|sequía|deslizamiento|hundimiento)\b/.test(norm(original)))) {
    const preguntaPuntual = /\b(mi terreno|mi casa|mi domicilio|mi colonia|esta ubicacion|este punto|estas coordenadas|latitud|longitud|predio|direccion|dirección)\b/.test(norm(original));
    const texto = [
      'Atlas de riesgos de Guadalajara y su zona metropolitana:',
      '- Atlas municipal de Guadalajara: consulta el visor oficial del Ayuntamiento para revisar las capas disponibles en el territorio municipal.',
      '- Atlas Metropolitano de Riesgos (IMEPLAN–UNAM, 2021): analiza inundaciones por lluvia, ondas de calor y frío e incendios forestales; también incorpora información probabilística sobre sequías. Sus mapas describen peligro, amenazas, vulnerabilidad y posibles impactos.',
      '- Cobertura: el atlas metropolitano abarca el Área Metropolitana de Guadalajara; no debe confundirse con un diagnóstico exclusivo de Guadalajara municipio.',
      'Visores oficiales:',
      '• Atlas municipal: https://geomatica.guadalajara.gob.mx/apps/atlas_riesgo/index.html',
      '• SIGmetro / Atlas metropolitano: https://sigmetro.imeplan.mx/mapa/amr',
      '• ZOOM Metropolitano: https://zoom.imeplan.mx/mapa',
      preguntaPuntual
        ? 'Para saber qué clasificación corresponde a un terreno o domicilio, abre el visor, activa la capa del fenómeno y ubica el punto. Esta respuesta no verifica una parcela ni determina por sí sola si es segura; para una decisión de obra o protección civil se requiere revisar la cartografía vigente y, cuando corresponda, un dictamen oficial. Además, el atlas no es un sistema de alertas en tiempo real.'
        : 'Importante: el atlas metropolitano publicado en 2021 usa modelos y periodos históricos; es una herramienta de planeación, no un sistema de alertas en tiempo real. No permite concluir que un domicilio esté libre de riesgo sin consultar la capa cartográfica correspondiente.',
      'Fuentes: IMEPLAN e Instituto de Geografía de la UNAM, Atlas Metropolitano de Riesgos (versión de divulgación, octubre de 2021); Ayuntamiento de Guadalajara, visor del Atlas de Riesgos.'
    ].join('\n\n');
    const datos = { status: 'con_fundamento', coefficients: [], compatibility: [], normativas_encontradas: 1,
      referencias: [{ documento: 'Atlas Metropolitano de Riesgos IMEPLAN–UNAM', ref: 'Versión de divulgación, octubre de 2021' }], temas: ['riesgos'] };
    return salida(texto, mem, { datos, sugerencias: ['¿Cómo consulto las zonas de inundación?', '¿Qué información contiene el Atlas Metropolitano?', '¿Dónde puedo consultar el atlas municipal?'], ...base });
  }

  // ---- conversación corta: saludo, gracias, "no", "sí", "olvida"
  if (intent === 'saludo') {
    return salida('¡Hola! Soy URBIN. Te ayudo con dudas de construcción, uso de suelo, banquetas, accesibilidad y movilidad en Guadalajara y su zona metropolitana.\n\n' +
      'Escríbeme como si le preguntaras a alguien: te lo explico sin tecnicismos. ¿Qué quieres saber?', mem, { sugerencias: C.MENU, ...base });
  }
  if (intent === 'gracias' || intent === 'no') {
    const sug = mem.ultimo ? C.GUIA[mem.ultimo.tema].sugerencias : C.MENU;
    return salida(intent === 'no' ? 'Perfecto. Si se te ocurre algo más, escríbeme.' : '¡Con gusto! Si después se te ocurre algo más, aquí estoy.', mem, { sugerencias: sug, ...base });
  }
  let modoIntent = intent;
  if (intent === 'si') {
    // Un "sí" contesta lo último que se preguntó: "¿necesitas otra información?". Solo la ubicación pide una acción distinta.
    if (pendiente && pendiente.campo === 'ubicacion') {
      mem.pendiente = pendiente;
      return salida('Perfecto. Marca tu terreno en el mapa (o escribe su latitud y longitud) y vuelve a preguntarme.', mem, { sugerencias: C.MENU.slice(0, 3), ...base });
    }
    if (mem.ultimo) modoIntent = 'detalle';
    else return salida('¡Claro! Dime qué quieres saber o elige una opción.', mem, { sugerencias: C.MENU, ...base });
  }

  const directa = respuestaPuntual(corpus, original, mem) || respuestaDirecta(original, mem.ultimo ? mem.ultimo.pregunta : limpiar(previa));
  if (directa) {
    mem.pendiente = null;
    if (directa.tema) C.registrarTema(mem, directa.tema, original);
    const datos = directa.ref ? { status: 'con_fundamento', coefficients: [], compatibility: [], normativas_encontradas: 1, referencias: [directa.ref], temas: [directa.tema] } : null;
    return salida(directa.texto, mem, { datos, sugerencias: C.MENU.slice(0, 3), ...base });
  }

  const negocio = negocioEnCasa(original);
  if (negocio) {
    mem.pendiente = null;
    C.registrarTema(mem, 'zonificacion', original);
    const datos = { status: 'con_fundamento', coefficients: [], compatibility: [], normativas_encontradas: 1,
      referencias: [{ documento: 'Reglamento de Zonificación', ref: 'Art. 54', pagina: 67 }], temas: ['zonificacion'] };
    return salida(textoNegocio(negocio), mem, { datos, sugerencias: ['¿Qué es el COS y el CUS?', '¿Cuántos cajones de estacionamiento necesito?'], ...base });
  }

  // ---- ¿solo me contó datos suyos? ("tengo una casa de 120 m2 en Zapopan")
  const temasPreg = detectarTemas(original);
  let prefijo = '';
  const pideAlgo = /\b(puedo|puede|se puede|podria|quiero|quisiera|necesito|como|cuanto|cuantos|cuanta|cuantas|cual|cuales|que|donde|cuando|debo|dime|explica|saber|permiten|permitido)\b/.test(norm(original));
  if (nuevos.length && !temasPreg.length && !modoIntent && !pideAlgo && !/[?¿]/.test(original) && !preguntaDePredio(original) && tokens(original).length <= 12) {
    prefijo = `Listo, lo anoto: ${C.describirMemoria(mem)}.`;
    if (!mem.ultimo) {
      return salida(`${prefijo}\n\nCon eso ya puedo darte respuestas a tu medida. Por ejemplo, qué puedes construir ahí o cuántos cajones de estacionamiento necesitas.`, mem, { sugerencias: C.MENU, ...base });
    }
    // hay un tema en curso: se vuelve a contestar con los datos nuevos, sin pedir nada más
  }

  // ---- "¿qué es el COS?": se responde con la definición
  const defs = C.definir(original);
  if (defs.length) {
    const hall = corpus.buscar(defs.map((d) => d.busca).filter(Boolean).join(' ') || original, { topK: 2, soloDocs: ['Reglamento de Zonificación', 'Código Urbano'] });
    const cl = new Set(corpus.expandir(original).flat());
    const p = ['En pocas palabras:\n' + defs.map((d) => `- ${d.texto}`).join('\n')];
    if (hall.length) p.push('Qué dice la norma:\n' + citas(hall.slice(0, 1), cl, 320).join('\n'));
    p.push(C.cierre(mem));
    for (const d of defs) if (!mem.glos.includes(d.id)) mem.glos.push(d.id);
    const tema = defs[0].tema; mem.pendiente = { campo: 'detalle', tema };
    C.registrarTema(mem, tema, original);
    const datos = { status: hall.length ? 'con_fundamento' : 'sin_fundamento', coefficients: [], compatibility: [], normativas_encontradas: hall.length,
      referencias: hall.map((h) => ({ documento: h.documento, ref: h.ref, pagina: h.pagina })), temas: [tema] };
    return salida(p.join('\n\n'), mem, { datos, sugerencias: C.sugerencias(tema, mem, { modo: 'casual', ejemploDado: true, preguntaActual: original }), ...base });
  }

  // ---- tema de la pregunta (o el de la conversación si es de seguimiento)
  const sigue = ['simple', 'ejemplo', 'detalle'].includes(modoIntent) || !!prefijo;
  const ultima = mem.ultimo ? mem.ultimo.pregunta : limpiar(previa);
  // Si los planes contestan la pregunta por sí sola, es un asunto nuevo y no se junta con la anterior.
  const corta = !temasPreg.length && (/^y\s/.test(norm(original)) || (tokens(original).length <= 3 && !buscarEnPlanes(original).length));
  let efectiva = pregunta;
  if (sigue && ultima) efectiva = ultima;
  else if (corta && ultima) efectiva = `${ultima} ${original}`;

  if (sigue && !ultima) {
    return salida('Con gusto, pero primero dime sobre qué tema. Por ejemplo:', mem, { sugerencias: C.MENU, ...base });
  }

  const esPredio = preguntaDePredio(efectiva);
  let temas = sigue && mem.ultimo ? [TEMAS.find((t) => t.id === mem.ultimo.tema)].filter(Boolean) : detectarTemas(efectiva);
  if (!temas.length && esPredio) temas = [TEMAS.find((t) => t.id === 'zonificacion')];
  const tema = temas[0] || null; const g = tema ? C.GUIA[tema.id] : null;
  const ctxBase = { tieneUbicacion: tieneCoords };

  // ---- "más fácil" y "un ejemplo": no hace falta volver a buscar en los PDF
  if ((modoIntent === 'simple' || modoIntent === 'ejemplo') && tema) {
    const pers = C.personalizar(tema.id, mem);
    const p = [];
    if (modoIntent === 'simple') p.push('Va de nuevo, más sencillo.', C.glosar(g.resumen + (pers ? ' ' + pers : ''), mem));
    p.push('Un ejemplo:\n' + g.ejemplo);
    p.push(C.cierre(mem));
    mem.pendiente = { campo: 'detalle', tema: tema.id };
    if (modoIntent === 'simple') mem.nivel = 'casual';
    C.registrarTema(mem, tema.id, efectiva);
    return salida(p.join('\n\n'), mem, { sugerencias: C.sugerencias(tema.id, mem, { modo: 'casual', ejemploDado: true, preguntaActual: original }), ...base });
  }

  const modo = (modoIntent === 'detalle' || mem.nivel === 'tecnico') ? 'detalle' : 'casual';

  const cruce = tema && tema.id === 'peatonal' && !esPredio ? datosCruce(efectiva) : null;
  if (cruce) {
    const r = respuestaCruce(cruce, modo === 'detalle');
    mem.pendiente = { campo: 'detalle', tema: tema.id };
    C.registrarTema(mem, tema.id, efectiva);
    const datos = { status: 'con_fundamento', coefficients: [], compatibility: [], normativas_encontradas: r.refs.length, referencias: r.refs, temas: [tema.id], nivel: modo };
    return salida([...r.texto, C.cierre(mem)].map((x) => C.glosar(x, mem)).join('\n\n'), mem, { datos, sugerencias: C.sugerencias(tema.id, mem, { modo, preguntaActual: original, ejemploDado: modo === 'detalle' }), ...base });
  }
  const gis = gisPrevio || (tieneCoords && esPredio ? await consultarGis(lat, lon) : {});
  const gisConDatos = Object.values(gis).some((f) => (f.features || []).length);
  const pidePredio = temas.some((t) => t.requierePredio);
  const claves = gisConDatos ? codigosDeZona(gis) : [];
  const decodificadas = claves.map((c) => [c, corpus.buscarClave(c)]);
  const ctx = { tieneUbicacion: tieneCoords || gisConDatos };

  // Búsqueda: la pregunta sin el ruido del GIS. En consultas de predio se refuerza el Reglamento.
  const zonif = pidePredio || (gisConDatos && esPredio);
  const consulta = zonif ? `${efectiva} zonificación primaria secundaria usos destinos` : (tema ? `${efectiva} ${tema.busqueda}` : efectiva);
  let hallazgos = corpus.buscar(consulta, {
    topK: 4, excluirCatalogo: zonif,
    bonusDoc: zonif ? { 'Reglamento de Zonificación': 1.25, 'Código Urbano': 1.1 } : undefined,
  });
  let aproximado = false;
  if (!hallazgos.length && temas.length) {
    hallazgos = corpus.buscar(temas[0].busqueda, { topK: 4 }); aproximado = hallazgos.length > 0;
  }
  const [bq, eq] = corpus.expandir(consulta); const clavesBusq = new Set([...bq, ...eq]);

  const distrito = gisConDatos ? valorDe(gis, /^nombre_dis$/) : '';
  const municipio = gisConDatos ? valorDe(gis, /municipio/) : '';
  const propias = []; // texto mío: aquí se explican las siglas la primera vez
  const bloques = [];  // [orden, texto]

  // ---- sin nada útil: no se contesta "lo más cercano" a preguntas vagas o de otro asunto
  const concreta = /\b(articulo|art\.?) *\d+/.test(norm(efectiva)) || /\b(licencia|permiso|construir|construccion|obra|uso de suelo|reglamento|codigo urbano|ley de)\b/.test(norm(efectiva));
  if (!tema && (!concreta || !hallazgos.length)) {
    const sug = mem.ultimo ? [...C.GUIA[mem.ultimo.tema].sugerencias.slice(0, 1), ...C.MENU.slice(0, 2)] : C.MENU;
    const seguir = mem.ultimo ? `\n\nSi prefieres, seguimos con ${tituloTema(mem.ultimo.tema)}.` : '';
    mem.pendiente = undefined;
    const enPlanes = buscarEnPlanes(original);
    if (enPlanes.length) {
      const datos = { status: 'con_fundamento', coefficients: [], compatibility: [], normativas_encontradas: enPlanes.length,
        referencias: enPlanes.map((h) => ({ documento: h.documento, pagina: h.pagina })), temas: [] };
      return salida(bloquePlanes(enPlanes, original), mem, { datos, sugerencias: sug, ...base, gis });
    }
    return salida('No tengo eso cargado, así que no lo contesto. Pregúntame algo concreto sobre COS, CUS, SARE, uso de suelo, el mapa, el video, banquetas, rampas, estacionamiento o movilidad.' + seguir, mem, { sugerencias: sug, ...base, gis });
  }

  // ---- cuerpo de la respuesta
  if (tema) {
    const pers = C.personalizar(tema.id, mem);
    if (prefijo) propias.push(prefijo);
    if (modo === 'casual') {
      propias.push('En pocas palabras:\n' + g.resumen + (pers ? ' ' + pers : ''));
      propias.push('Lo que más suele importar:\n' + g.importa.map((b) => `- ${b}`).join('\n'));
      const cs = C.casos(tema.id, mem);
      if (cs) propias.push(cs.titulo + ':\n' + cs.lineas.map((l) => `- ${l}`).join('\n') + (cs.nota ? '\n' + cs.nota : ''));
    } else {
      propias.push('En pocas palabras:\n' + g.resumen + (pers ? ' ' + pers : ''));
      propias.push(`Criterios técnicos de ${tema.titulo}:\n` + tema.criterios.map((c) => `- ${c}`).join('\n'));
    }
  } else {
    propias.push(aproximado ? 'No encontré una coincidencia exacta con tus palabras; esto es lo más cercano.' : 'Esto es lo más cercano que encontré sobre tu pregunta.');
  }

  if (gisConDatos) {
    const filas = [];
    const lugar = [municipio, distrito && `distrito ${distrito}`].filter(Boolean).join(', ');
    if (lugar) filas.push(`Ubicación revisada: ${lugar}.`);
    const clasif = valorDe(gis, /^clasificacion_general$/); const sub = valorDe(gis, /^subclasificacion/);
    if (clasif) filas.push(`Según IMEPLAN, el punto está en: ${clasif}${sub ? ` (${sub})` : ''}.`);
    for (const [c, info] of decodificadas) {
      if (info && info.exacta) filas.push(`Zona ${c}: ${info.nombre} (Reglamento de Zonificación, ${info.ref}, pág. ${info.pagina}).`);
      else if (info) filas.push(`Zona ${c}: es de la familia ${info.clave} (${info.nombre}); el detalle exacto lo da el plan parcial.`);
      else filas.push(`La clave de zona ${c} no figura en el catálogo estatal; su significado está en el plan del municipio.`);
    }
    if (filas.length) propias.push('Qué encontré en tu terreno:\n' + filas.map((f) => `- ${f}`).join('\n'));
    if (modo === 'detalle') propias.push('Datos del mapa en el punto:\n' + textoGis(gis));
  }

  const pasos = zonif ? pasosPredio(corpus, { gisConDatos, tieneCoords, decodificadas, distrito }) : [];
  const verPasos = modo === 'detalle' ? pasos : (gisConDatos ? pasos.slice(0, 2) : []);
  const textoPropio = propias.map((p) => C.glosar(p, mem));
  if (zonif && verPasos.length) textoPropio.push(C.glosar('Siguiente paso:\n' + verPasos.map((p) => `- ${p}`).join('\n'), mem));

  // citas del documento (texto literal: sin glosar)
  const sinMapa = modo === 'casual' && zonif && !gisConDatos; // sin ubicación, la cita general no ayuda a una persona común
  const mostrar = sinMapa ? [] : modo === 'detalle' ? hallazgos : hallazgos.slice(0, tema ? 1 : 2);
  const bloqueCitas = [];
  if (mostrar.length) {
    const docs = [...new Set(hallazgos.map((h) => h.documento))].sort();
    bloqueCitas.push((modo === 'detalle' ? `Fundamento normativo (${docs.join(', ')}):\n` : 'Qué dice la norma:\n') + citas(mostrar, clavesBusq, modo === 'detalle' ? 440 : 260).join('\n'));
    if (modo === 'casual' && hallazgos.length > mostrar.length) {
      const n = hallazgos.length - mostrar.length;
      bloqueCitas.push(`Hay ${n} ${n === 1 ? 'artículo más' : 'artículos más'} sobre esto. Pídeme "más detalle" y te los muestro.`);
    }
  }

  if ((!tema || modo === 'detalle') && !esPredio) {
    const enPlanes = buscarEnPlanes(efectiva);
    if (enPlanes.length) bloqueCitas.push(bloquePlanes(enPlanes, efectiva));
  }

  // notas cortas
  const notas = [];
  if (zonif && gisConDatos) notas.push(modo === 'detalle'
    ? 'La zonificación se consultó en vivo a los visores públicos; confirma la clave y los coeficientes COS y CUS en el PPDU vigente o con el dictamen de usos y destinos antes de usarlos en un trámite.'
    : 'Antes de hacer un trámite, confirma la clave de zona con el dictamen de usos y destinos.');
  else if (zonif && tieneCoords) notas.push('No pude obtener la zona de ese punto en los mapas públicos (puede ser una falla de conexión o que no haya datos). Intenta de nuevo en un momento o revisa la clave en el visor de IMEPLAN.');
  if (mostrar.length && (modo === 'detalle' || !mem.aviso)) {
    notas.push('Los textos citados se extraen automáticamente de los PDF y pueden estar cortados; confirma el texto vigente antes de un trámite.');
    mem.aviso = true;
  }

  // ---- pregunta para afinar y cierre
  const cola = [];
  if (!mem.pendiente) mem.pendiente = { campo: 'detalle', tema: tema ? tema.id : null };
  cola.push(C.cierre(mem));

  if (tema) C.registrarTema(mem, tema.id, efectiva);

  const texto = [...textoPropio, ...bloqueCitas, ...(notas.length ? [C.glosar('Nota: ' + notas.join(' '), mem)] : []), ...cola].join('\n\n');
  const coef = extraerCoeficientes(hallazgos);
  return {
    respuesta_texto: cleanAiText(texto),
    sugerencias: C.sugerencias(tema ? tema.id : null, mem, { modo, preguntaActual: original, ejemploDado: modo === 'detalle' }),
    memoria: mem,
    datos_normativos: {
      status: hallazgos.length ? 'con_fundamento' : 'sin_fundamento', coefficients: coef, compatibility: [],
      normativas_encontradas: hallazgos.length,
      referencias: hallazgos.map((h) => ({ documento: h.documento, ref: h.ref, pagina: h.pagina })),
      temas: temas.map((t) => t.id), nivel: modo,
      claves_zona: decodificadas.map(([c, i]) => ({ clave: c, nombre: i ? i.nombre : null, en_catalogo_estatal: !!(i && i.exacta) })),
    },
    contexto_gis: { lat, lon, sources: gis },
  };
}

/** Pasos siguientes para consultas de predio (lista de frases). */
function pasosPredio(corpus, { gisConDatos, tieneCoords, decodificadas, distrito }) {
  const pasos = [];
  const noEstatales = decodificadas.filter(([, i]) => !i).map(([c]) => c);
  const estatales = decodificadas.filter(([, i]) => i);
  if (estatales.length) {
    pasos.push(`Con la clave ${estatales.map(([c]) => c).join(', ')}, busca en el plan parcial del distrito la tabla de usos y destinos (permitido, condicionado o prohibido) y los coeficientes COS y CUS.`);
  }
  if (noEstatales.length) {
    pasos.push(`La clave ${noEstatales.join(', ')} no está en el catálogo estatal${distrito ? ` y corresponde al distrito ${distrito}` : ''}: ábrela en el plan o programa del municipio para ver qué usos permite.`);
  }
  if (!estatales.length && !noEstatales.length) {
    pasos.push('Identifica la clave de zona del terreno en el Plan Parcial (PPDU) o en el instrumento vigente del municipio, y con ella revisa qué usos permite y cuánto puedes construir.');
  }
  pasos.push('Verifica las restricciones al frente, a los lados y de altura, y si hay afectaciones por vialidad o infraestructura.');
  const dic = corpus.buscar('dictamen de usos y destinos certificar clasificación utilización predio', { topK: 1, soloDocs: ['Código Urbano'], relativo: 0.3 });
  if (dic.length) {
    pasos.push(`Para certificar el uso del predio en un trámite se pide el dictamen de usos y destinos (${dic[0].documento}, ${dic[0].ref}, pág. ${dic[0].pagina}).`);
  }
  return pasos;
}

// ------------------------------------------------------------------------ aforo

const ETIQUETAS = { peatones: 'Peatones', vehiculos: 'Vehículos particulares', transporte_publico: 'Transporte público',
  ciclistas: 'Ciclistas', motocicletas: 'Motocicletas', camiones: 'Transporte de carga' };
const CLAVES_CONTEO = Object.keys(ETIQUETAS);
const CONSULTAS_DEFECTO = new Set(['', 'analizar escena vial', 'analisis de aforo y movilidad', 'consulta normativa y de movilidad']);

function densidad(total) { return total === 0 ? 'sin elementos detectados' : total < 10 ? 'baja' : total < 25 ? 'moderada' : 'alta'; }

function observaciones(conteo, total) {
  if (!total) return [];
  const p = (k) => (conteo[k] || 0) / total; const obs = [];
  if (p('peatones') + p('ciclistas') >= 0.4) obs.push('Predominan usuarios vulnerables: revisa cruces peatonales, tiempos semafóricos, iluminación y banquetas continuas.');
  if (conteo.ciclistas) obs.push('Hay ciclistas en la escena: evalúa si existe infraestructura ciclista segura o si comparten carril con vehículos.');
  if (conteo.motocicletas) obs.push('Hay motocicletas: son usuarios vulnerables con alta siniestralidad; revisa su espacio de maniobra y la visibilidad en intersecciones.');
  if (conteo.transporte_publico) obs.push('Hay transporte público: revisa paradas accesibles, bahías y conflictos con el estacionamiento en vía pública.');
  if (conteo.camiones) obs.push('Hay transporte de carga: revisa maniobras, horarios de carga y descarga y radios de giro.');
  if (p('vehiculos') + p('motocicletas') >= 0.6) obs.push('Predomina el tráfico motorizado: considera medidas de pacificación y control de velocidad si hay peatones cerca.');
  if ((conteo.vehiculos || 0) >= 15 && !conteo.peatones) obs.push('Hay muchos vehículos y ningún peatón visible: puede ser una vialidad de alto flujo sin cruces o banquetas utilizables, o una toma que no los capta.');
  return obs;
}

function consultaNormativa(conteo) {
  const tem = { peatones: 'peatonal banqueta cruce', ciclistas: 'ciclovía bicicleta', transporte_publico: 'transporte público parada',
    vehiculos: 'vialidad estacionamiento', camiones: 'transporte de carga vialidad', motocicletas: 'motocicleta vialidad' };
  return Object.entries(conteo).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => tem[k] || '').join(' ').trim();
}

const PREGUNTA_POR_CLASE = {
  peatones: '¿Cómo deben ser las banquetas?', ciclistas: '¿Qué pide la norma para ciclovías?',
  transporte_publico: '¿Cómo deben ser las paradas de transporte público?', vehiculos: '¿Cuántos cajones de estacionamiento necesito?',
  motocicletas: '¿Qué pide la norma sobre seguridad vial?', camiones: '¿Qué pide la norma sobre seguridad vial?',
};

function textoAforo(corpus, d) {
  const conteo = {}; for (const k of CLAVES_CONTEO) conteo[k] = Math.max(0, Math.round(Number((d.conteo || {})[k]) || 0));
  const total = CLAVES_CONTEO.reduce((a, k) => a + conteo[k], 0);
  const dens = densidad(total); const esVideo = d.tipo === 'video';
  const de = esVideo ? 'del video' : 'de la imagen';
  const partes = [];
  const ordenados = Object.entries(conteo).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);

  if (!total) {
    partes.push(`No detecté peatones, ciclistas ni vehículos ${de}. Prueba con una toma más de frente o desde arriba, con buena luz y con personas o autos de tamaño visible.`);
  } else {
    const [claveTop, nTop] = ordenados[0];
    const mot = conteo.vehiculos + conteo.motocicletas + conteo.camiones + conteo.transporte_publico;
    const vuln = conteo.peatones + conteo.ciclistas;
    let resumen = `Vi ${total} ${total === 1 ? 'elemento' : 'elementos'}${esVideo ? ' a la vez, como máximo,' : ''} ${de}, así que la escena tiene densidad ${dens}. Lo que más aparece: ${ETIQUETAS[claveTop].toLowerCase()} (${Math.round(nTop * 100 / total)}%).`;
    if (mot && vuln) resumen += ` Hay ${mot} ${mot === 1 ? 'elemento motorizado' : 'elementos motorizados'} frente a ${vuln} ${vuln === 1 ? 'persona a pie o en bici' : 'personas a pie o en bici'}.`;
    partes.push('En pocas palabras:\n' + resumen);
    const prom = d.promedio || null;
    partes.push('Lo que detecté:\n' + ordenados.map(([k, v]) => {
      let s = `- ${ETIQUETAS[k]}: ${v} (${Math.round(v * 100 / total)}%)`;
      if (esVideo && prom && prom[k] !== undefined) s += `, en promedio ${fmtNum(prom[k], 1)} por muestra`;
      return s;
    }).join('\n'));
    const obs = observaciones(conteo, total).slice(0, 3);
    if (obs.length) partes.push('Lo que más importa:\n' + obs.map((o) => `- ${o}`).join('\n'));
  }

  const q = consultaNormativa(conteo); const consulta = d.consulta || '';
  // "analiza esto" no es una pregunta sobre la norma: solo cuenta como propia si trae al menos dos palabras con contenido
  const utiles = tokens(consulta).filter((w) => !/^(analiz\w*|revis\w*|examin\w*|describ\w*|esto|esta|este|imagen|video|foto|fotos|archivo|documento|favor|puedes|ver|veo)$/.test(w));
  const propia = consulta && !CONSULTAS_DEFECTO.has(norm(consulta).trim()) && utiles.length >= 2;
  const hallazgos = (propia || (total && q)) ? corpus.buscar(propia ? consulta : q, { topK: propia ? 2 : 1 }) : []; // sin detecciones no se cita norma que no tenga que ver con la escena
  if (hallazgos.length) {
    const claves = new Set(corpus.expandir(propia ? consulta : q).flat());
    partes.push((propia ? 'Sobre tu pregunta, esto dice la norma:\n' : 'Qué dice la norma sobre lo que se ve:\n') + citas(hallazgos, claves, 260).join('\n'));
  }

  partes.push(esVideo
    ? `Nota: las cifras son el máximo detectado a la vez en un fotograma (${d.muestras ? `${d.muestras} fotogramas muestreados` : 'muestreo de fotogramas'}), no el total de personas o vehículos que pasaron. Para comparar usa videos de un tramo fijo y del mismo periodo.`
    : 'Nota: es el conteo de una sola imagen, no un aforo por periodo. Lo que está muy lejos o tapado puede no contarse, así que es una estimación.');
  partes.push(total ? '¿Quieres que te explique qué significa este resultado o necesitas otra información sobre la escena?'
    : '¿Quieres intentar con otra imagen o necesitas otra información?');

  const sug = [...new Set(ordenados.slice(0, 2).map(([k]) => PREGUNTA_POR_CLASE[k]).filter(Boolean))];
  if (total && !sug.length) sug.push('¿Qué pide la norma sobre seguridad vial?');
  return { texto: cleanAiText(partes.join('\n\n')), densidad: dens, total, conteo, sugerencias: sug.slice(0, 3) };
}

// ------------------------------------------------------------------- documentos

async function extraerTexto(nombre, datos) {
  const n = String(nombre).toLowerCase();
  try {
    if (n.endsWith('.txt')) return { texto: datos.toString('utf8'), paginas: 0 };
    if (n.endsWith('.pdf')) {
      const pdf = require('pdf-parse/lib/pdf-parse.js');
      const r = await pdf(datos, { max: 40 });
      return { texto: r.text || '', paginas: r.numpages || 0 };
    }
    if (n.endsWith('.docx')) {
      const JSZip = require('jszip'); const z = await JSZip.loadAsync(datos);
      const doc = z.file('word/document.xml');
      // Frena "bombas zip": un .docx pequeño que al abrirse ocupa cientos de MB.
      if (!doc || (doc._data && doc._data.uncompressedSize > 15_000_000)) return { texto: '', paginas: 0 };
      const xml = await doc.async('string');
      return { texto: xml.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, ''), paginas: 0 };
    }
  } catch (_) { return { texto: '', paginas: 0 }; }
  return { texto: '', paginas: 0 };
}

async function textoDocumento(corpus, nombre, datos, consulta = '') {
  const { texto, paginas } = await extraerTexto(nombre, datos);
  const kb = Math.max(1, Math.floor(datos.length / 1024));
  const partes = []; let hallazgos = []; let sug = [];
  if (limpiar(texto).length < 40) {
    partes.push(`No pude leer texto de "${nombre}". Puede ser un PDF escaneado, protegido o un formato que no reconozco. Prueba con un PDF con texto que se pueda seleccionar, un .docx o un .txt.`);
    partes.push('¿Quieres intentar con otro archivo o necesitas otra información?');
  } else {
    const palabrasDoc = tokens(texto); const f = new Map();
    for (const w of palabrasDoc) if (w.length > 4) f.set(w, (f.get(w) || 0) + 1);
    const frecuentes = [...f.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x[0]);
    partes.push(`En pocas palabras:\nLeí "${nombre}" (${kb} KB${paginas > 0 ? `, ${paginas} páginas` : ''}). Los temas que más aparecen son: ${frecuentes.slice(0, 5).join(', ')}.`);
    const ok = consulta && !CONSULTAS_DEFECTO.has(norm(consulta).trim()) && !/^analiza detalladamente este documento/i.test(consulta);
    const q = ok ? `${consulta} ${frecuentes.slice(0, 4).join(' ')}` : frecuentes.slice(0, 6).join(' ');
    hallazgos = corpus.buscar(q, { topK: 3 });
    if (hallazgos.length) {
      const claves = new Set(corpus.expandir(q).flat());
      partes.push('Normativa relacionada con tu documento:\n' + citas(hallazgos.slice(0, 2), claves, 260).join('\n'));
    }
    partes.push('Nota: es una lectura rápida. Resume el texto y sugiere normativa relacionada, pero no revisa si tu proyecto cumple ni es un dictamen.');
    partes.push('¿Quieres que profundice en algún tema del documento o necesitas otra información?');
    sug = detectarTemas(frecuentes.join(' ')).map((t) => C.GUIA[t.id].sugerencias[0]).filter(Boolean).slice(0, 2);
  }
  return {
    respuesta_texto: cleanAiText(partes.join('\n\n')), media_base64: null, media_type: 'document', conteo: {}, sugerencias: sug,
    datos_normativos: { status: hallazgos.length ? 'documento_procesado' : 'documento_sin_coincidencias',
      coefficients: extraerCoeficientes(hallazgos), compatibility: [], normativas_encontradas: hallazgos.length },
  };
}

let CORPUS = null;
function cargarCorpus() {
  if (!CORPUS) { const data = require('../rag/index.json'); CORPUS = new Corpus(data.docs, data.chunks); }
  return CORPUS;
}

return { Corpus, cargarCorpus, responderChat, consultarGis, textoAforo, textoDocumento, preguntaDePredio, preguntaDeParcial,
  fragmento, tokens, norm, cleanAiText, ETIQUETAS, CLAVES_CONTEO, FUENTES_GIS };
})();

module.exports = { ...motor, conversacion };
