"""Motor de respuestas de UrbanBuild (sin dependencias externas).

- Búsqueda normativa BM25 sobre rag/index.json (sin acentos, con sinónimos).
- Respuestas de chat ancladas en los fragmentos encontrados.
- Textos de análisis de aforo (imagen/video) y de documentos.

Las respuestas salen en texto plano: el proxy elimina asteriscos y emojis.
"""
import base64
import math
import os
import re
import unicodedata
import zipfile
import io
import json
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from collections import Counter, OrderedDict
from typing import Any, Dict, List, Optional, Tuple

STOP = set("""
de la el los las y o u e en a al del un una unos unas por para con sin que se su sus es son ser
como mas lo le les ya no si sobre entre este esta estos estas cual cuales cuando donde quien
puede pueden debe deben hay tiene tienen cada todo toda todos todas otro otra tambien solo
muy pero porque segun hacia desde hasta ante bajo tras durante mediante favor quiero necesito
dame dime indica explica cuales cuanto cuantos cuanta cuantas aplica aplicable
dilo expresamente evidencia fuente respalda respaldan punto dato datos aqui ubicacion fundamento
normativa normativo gis consulta respuesta
""".split())

# Conceptos relacionados: la búsqueda expande cada término con sus afines.
SINONIMOS = {
    "banqueta": ["acera", "peatonal", "peaton"],
    "acera": ["banqueta", "peatonal"],
    "peaton": ["peatonal", "banqueta", "cruce"],
    "peatonal": ["peaton", "banqueta"],
    "discapacidad": ["accesibilidad", "rampa", "movilidad reducida"],
    "accesibilidad": ["discapacidad", "rampa", "universal"],
    "rampa": ["accesibilidad", "discapacidad", "pendiente"],
    "ciclovia": ["bicicleta", "ciclista", "ciclopista"],
    "ciclista": ["bicicleta", "ciclovia"],
    "bicicleta": ["ciclista", "ciclovia"],
    "estacionamiento": ["cajon", "cajones"],
    "cajon": ["estacionamiento"],
    "autobus": ["transporte publico", "parada"],
    "transporte": ["autobus", "parada"],
    "vialidad": ["calle", "arroyo", "seccion vial"],
    "calle": ["vialidad", "arroyo"],
    "cesion": ["donacion", "area de cesion", "destinos"],
    "lote": ["predio"],
    "predio": ["lote"],
}

# Temas con criterios de diseño. No llevan cifras: los valores normativos solo
# se citan de los fragmentos encontrados en los PDF.
TEMAS = [
    {
        "id": "peatonal", "busqueda": "banqueta peatonal cruce", "titulo": "banquetas y circulación peatonal",
        "claves": ["banqueta", "acera", "peaton", "peatonal", "cruce", "cruces", "paso peatonal", "caminar"],
        "criterios": [
            "Mantener una franja de circulación continua y libre de obstáculos; ubicar mobiliario, arbolado y registros fuera de ella.",
            "Resolver los cruces a nivel con continuidad de la banqueta, rampas y tiempos semafóricos suficientes para peatones lentos.",
            "Reducir distancias de cruce con orejas o extensiones de banqueta donde haya estacionamiento en vía pública.",
            "Garantizar iluminación peatonal y visibilidad en esquinas (sin vehículos estacionados sobre la esquina).",
        ],
    },
    {
        "id": "accesibilidad", "busqueda": "accesibilidad personas con discapacidad rampas", "titulo": "accesibilidad universal",
        "claves": ["discapacidad", "accesibilidad", "rampa", "silla de ruedas", "invidente", "movilidad reducida", "universal", "inclusion"],
        "criterios": [
            "Asegurar una ruta accesible continua desde el acceso al predio hasta cada destino, sin escalones ni desniveles bruscos.",
            "Colocar rampas en cada cruce y cambio de nivel, con superficie antiderrapante y guía táctil donde corresponda.",
            "Reservar cajones de estacionamiento para personas con discapacidad cerca de los accesos y señalizarlos.",
            "Usar señalización vertical y horizontal con el símbolo de accesibilidad y alertas audibles o táctiles en cruces.",
        ],
    },
    {
        "id": "ciclista", "busqueda": "ciclovía bicicleta ciclista", "titulo": "movilidad ciclista",
        "claves": ["ciclovia", "ciclista", "bicicleta", "bici", "ciclopista", "biciestacionamiento"],
        "criterios": [
            "Conectar los tramos en una red continua; una ciclovía aislada que termina de golpe pierde la mayor parte de su utilidad.",
            "Definir el nivel de segregación según velocidad y volumen vehicular: a más velocidad, más separación física.",
            "Proteger las intersecciones, que es donde ocurren la mayoría de los conflictos (cruces señalizados, giros controlados).",
            "Prever biciestacionamiento seguro en destinos y paradas de transporte público.",
        ],
    },
    {
        "id": "transporte", "busqueda": "transporte público parada", "titulo": "transporte público",
        "claves": ["transporte", "autobus", "parada", "paradero", "camion", "ruta", "brt", "intermodal"],
        "criterios": [
            "Ubicar paradas accesibles con refugio, banca, iluminación e información de rutas, conectadas con banquetas continuas.",
            "Evaluar carriles o prioridad semafórica en corredores con alta frecuencia de unidades.",
            "Integrar la parada con cruces seguros y biciestacionamiento para facilitar la intermodalidad.",
        ],
    },
    {
        "id": "estacionamiento", "busqueda": "estacionamiento cajones", "titulo": "estacionamiento",
        "claves": ["estacionamiento", "cajon", "cajones", "parking"],
        "criterios": [
            "Calcular el número de cajones con la tabla del reglamento según el uso y la superficie del proyecto (ver fragmentos citados).",
            "Incluir cajones reservados para personas con discapacidad y espacios para bicicletas y motocicletas.",
            "Resolver accesos y salidas sin invadir la banqueta ni generar colas sobre la vía pública.",
        ],
    },
    {
        "id": "zonificacion", "busqueda": "zonificación usos destinos coeficiente ocupación utilización", "titulo": "zonificación y uso de suelo",
        "claves": ["zonificacion", "uso de suelo", "usos", "cos", "cus", "coeficiente", "altura", "compatibilidad", "ppdu", "plan parcial", "densidad", "restriccion"],
        "criterios": [
            "Identificar la clave de zona del predio en el Plan Parcial (PPDU) o el instrumento vigente del municipio.",
            "Con esa clave, revisar la tabla de usos y destinos (permitido, condicionado o prohibido) y los coeficientes de ocupación y utilización.",
            "Verificar restricciones frontales, laterales y de altura, y las afectaciones por vialidad o infraestructura.",
        ],
        "requiere_predio": True,
    },
    {
        "id": "seguridad", "busqueda": "seguridad vial velocidad señalización", "titulo": "seguridad vial",
        "claves": ["seguridad vial", "velocidad", "accidente", "pacificacion", "reductor", "semaforo", "senalizacion", "atropello"],
        "criterios": [
            "Diseñar la calle para la velocidad objetivo: ancho de carriles, radios de giro cerrados y cruces elevados donde hay peatones.",
            "Revisar señalización horizontal y vertical y la sincronización semafórica en los puntos de mayor conflicto.",
            "Priorizar la intervención en intersecciones con historial de incidentes y cerca de escuelas y equipamientos.",
        ],
    },
    {
        "id": "cesiones", "busqueda": "áreas de cesión para destinos urbanización", "titulo": "urbanización, cesiones y equipamiento",
        "claves": ["cesion", "cesiones", "urbanizacion", "equipamiento", "destinos", "fraccionamiento", "donacion"],
        "criterios": [
            "Determinar las áreas de cesión para destinos según la superficie y el tipo de acción urbanística.",
            "Confirmar las obras de urbanización que deben tener las áreas de cesión para su operación inmediata.",
        ],
    },
]

MAX_SESIONES = 500
_ultima_consulta: "OrderedDict[str, str]" = OrderedDict()


def norm(texto: Any) -> str:
    s = unicodedata.normalize("NFKD", str(texto or ""))
    s = "".join(c for c in s if not unicodedata.combining(c))
    return s.lower()


def _stem(w: str) -> str:
    if len(w) > 5 and w.endswith("es"):
        return w[:-2]
    if len(w) > 3 and w.endswith("s"):
        return w[:-1]
    return w


def tokens(texto: Any) -> List[str]:
    return [_stem(w) for w in re.findall(r"[a-z0-9]+", norm(texto)) if len(w) > 2 and w not in STOP]


def limpiar(texto: Any) -> str:
    return re.sub(r"\s+", " ", str(texto or "")).strip()


# Búsqueda semántica: vectores de palabras de rag/semantica.json (los genera ub-semantica.js).
def _rag(nombre: str) -> Optional[Dict[str, Any]]:
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "rag", nombre), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


_SEMANTICA: List[Any] = []
_CERCA: Dict[str, List[Tuple[str, float]]] = {}


def semantica() -> Optional[Dict[str, Any]]:
    if not _SEMANTICA:
        d = _rag("semantica.json")
        if d:
            datos = base64.b64decode(d["vectores"])
            dim = d["dim"]
            d["v"] = [[b - 256 if b > 127 else b for b in datos[i * dim:(i + 1) * dim]] for i in range(len(d["palabras"]))]
            d["id"] = {w: i for i, w in enumerate(d["palabras"])}
        _SEMANTICA.append(d)
    return _SEMANTICA[0]


def _vector(pesos) -> List[float]:
    s = semantica()
    r = [0.0] * s["dim"]
    for w, peso in pesos:
        i = s["id"].get(w)
        if i is not None:
            r = [a + peso * b for a, b in zip(r, s["v"][i])]
    n = math.sqrt(sum(a * a for a in r)) or 1.0
    return [a / n for a in r]


def parecidas(w: str) -> List[Tuple[str, float]]:
    """Palabras que en los documentos se usan como la buscada (coseno de 0.6 o más)."""
    s = semantica()
    i = s["id"].get(w) if s else None
    if i is None:
        return []
    if w not in _CERCA:
        v = s["v"][i]
        lista = []
        for j, u in enumerate(s["v"]):
            d = sum(a * b for a, b in zip(v, u))
            if j != i and d >= 0.6 * 16129:
                lista.append((s["palabras"][j], d / 16129))
        _CERCA[w] = sorted(lista, key=lambda x: -x[1])[:4]
    return _CERCA[w]


class Corpus:
    """Índice BM25 en memoria sobre los fragmentos de rag/index.json."""

    K1, B = 1.4, 0.75

    def __init__(self, docs: List[Dict[str, Any]], chunks: List[Dict[str, Any]]):
        self.docs = docs or []
        self.chunks = chunks or []
        self.tf: List[Counter] = []
        self.norm_text: List[str] = []
        self.len: List[int] = []
        df: Counter = Counter()
        for c in self.chunks:
            cuerpo = tokens(c.get("t", ""))
            cab = tokens(f"{c.get('h', '')} {c.get('ref', '')}")
            cnt = Counter(cuerpo)
            for t in cab:  # el encabezado y la referencia pesan el doble
                cnt[t] += 2
            self.tf.append(cnt)
            self.len.append(max(1, len(cuerpo)))
            self.norm_text.append(norm(c.get("t", "")))
            df.update(cnt.keys())
        n = max(1, len(self.chunks))
        self.avg = sum(self.len) / n if self.chunks else 1.0
        self.idf = {t: math.log(1 + (n - d + 0.5) / (d + 0.5)) for t, d in df.items()}

    def __bool__(self) -> bool:
        return bool(self.chunks)

    def titulo(self, d: int) -> str:
        if isinstance(d, int) and 0 <= d < len(self.docs):
            return self.docs[d].get("title", f"Documento {d}")
        return "Normativa"

    def _expandir(self, consulta: str) -> Tuple[List[str], List[str]]:
        base = tokens(consulta)
        extra: List[str] = []
        crudo = norm(consulta)
        for t in base:
            for sin in SINONIMOS.get(t, []):
                extra.extend(tokens(sin))
        for clave, sins in SINONIMOS.items():
            if " " in clave and clave in crudo:
                for sin in sins:
                    extra.extend(tokens(sin))
        return base, [e for e in dict.fromkeys(extra) if e not in base]

    def buscar(self, consulta: str, top_k: int = 4) -> List[Dict[str, Any]]:
        if not self.chunks or not isinstance(consulta, str) or not consulta.strip():
            return []
        base, extra = self._expandir(consulta)
        if not base and not extra:
            return []
        articulos = {f"Art. {n}" for n in re.findall(r"art[ií]culos?\s+(\d+)", consulta, flags=re.I)}
        palabras = re.findall(r"[a-z0-9]+", norm(consulta))
        pares = [f"{a} {b}" for a, b in zip(palabras, palabras[1:]) if a not in STOP and b not in STOP]

        vecinas: Dict[str, float] = {}
        for t in base:
            for w, cos in parecidas(t):
                if w not in base and w not in extra:
                    vecinas[w] = max(cos, vecinas.get(w, 0))
        vq = _vector((t, self.idf.get(t, 0)) for t in base) if semantica() else None
        if not hasattr(self, "_vectores"):
            self._vectores: Dict[int, List[float]] = {}

        puntuados: List[Tuple[float, int, float]] = []
        for i, cnt in enumerate(self.tf):
            score, hits = 0.0, 0
            norma_len = 1 - self.B + self.B * self.len[i] / self.avg
            for peso, lista in ((1.0, base), (0.4, extra)):
                for t in lista:
                    f = cnt.get(t, 0)
                    if f:
                        if peso == 1.0:
                            hits += 1
                        score += peso * self.idf.get(t, 0) * f * (self.K1 + 1) / (f + self.K1 * norma_len)
            for t, cos in vecinas.items():
                f = cnt.get(t, 0)
                if f:
                    score += 0.25 * cos * self.idf.get(t, 0) * f * (self.K1 + 1) / (f + self.K1 * norma_len)
            if not score:
                continue
            if vq:
                if i not in self._vectores:
                    self._vectores[i] = _vector((w, min(f, 3) * self.idf.get(w, 0)) for w, f in cnt.items())
                cos = sum(a * b for a, b in zip(vq, self._vectores[i]))
                score *= 1 + 0.6 * max(0.0, cos - 0.3)
            for p in pares:
                if p in self.norm_text[i]:
                    score += 1.5
            if len(limpiar(self.chunks[i].get("t", ""))) < 60:
                score *= 0.3  # fragmentos casi vacíos ("Artículo 138.…")
            if self.chunks[i].get("ref") in articulos:
                score += 20
            cobertura = hits / len(base) if base else 0.0
            puntuados.append((score * (0.5 + cobertura), i, cobertura))

        if not puntuados:
            return []
        puntuados.sort(reverse=True)
        mejor = puntuados[0][0]
        minimo = max(0.35 * mejor, 1.0)
        elegidos: List[Tuple[float, int, float]] = []
        vistos, por_doc = set(), Counter()
        for pasada in (2, 99):  # primero máx. 2 por documento, luego se completa
            for s, i, cob in puntuados:
                if len(elegidos) >= top_k:
                    break
                c = self.chunks[i]
                clave = (c.get("d"), c.get("ref"), c.get("p"))
                if s < minimo or clave in vistos or por_doc[c.get("d")] >= pasada:
                    continue
                # Consultas de 3 o más palabras: el fragmento debe cubrir al menos dos
                # (cuenta la palabra o un sinónimo), salvo que se pida ese artículo.
                propias = set(base)
                if len(propias) >= 3 and c.get("ref") not in articulos:
                    cubiertas = sum(
                        1 for t in propias
                        if t in self.tf[i] or any(x in self.tf[i] for s in SINONIMOS.get(t, []) for x in tokens(s))
                        or any(x in self.tf[i] for x, _ in parecidas(t)))
                    if cubiertas < 2:
                        continue
                vistos.add(clave)
                por_doc[c.get("d")] += 1
                elegidos.append((s, i, cob))

        resultados = []
        claves = set(base) | set(extra)
        for s, i, _ in elegidos:
            c = self.chunks[i]
            resultados.append({
                "texto": c.get("t", ""),
                "fragmento": self._fragmento(c.get("t", ""), claves),
                "ref": c.get("ref", "") or "Disposición general",
                "encabezado": limpiar(c.get("h", "")),
                "pagina": c.get("p", 1),
                "documento": self.titulo(c.get("d", 0)),
                "score": round(s, 2),
            })
        return resultados

    @staticmethod
    def _fragmento(texto: str, claves: set, limite: int = 330) -> str:
        t = limpiar(texto)
        if len(t) <= limite:
            return t
        frases = re.split(r"(?<=[.;:])\s+", t)
        mejor, mejor_s = 0, -1
        for k, fr in enumerate(frases):
            s = sum(1 for w in tokens(fr) if w in claves)
            if s > mejor_s:
                mejor, mejor_s = k, s
        out = frases[mejor]
        k = mejor + 1
        while k < len(frases) and len(out) + len(frases[k]) < limite:
            out += " " + frases[k]
            k += 1
        if len(out) > limite:
            out = out[:limite].rsplit(" ", 1)[0] + "…"
        elif k < len(frases) or mejor > 0:
            out = ("…" if mejor > 0 else "") + out + ("…" if k < len(frases) else "")
        return out


# ------------------------------------------------------------------ GIS

FUENTES_GIS = [
    ("IMEPLAN Zonificación primaria", "https://geoserver2.imeplan.mx/geoserver/sigmetro/wms", "Zonificación primaria"),
    ("Guadalajara E3 Zonificación primaria", "https://mapa.guadalajara.gob.mx:8443/geoserver/ordenamiento/wms",
     "ordenamiento:E3-Zonificación Primaria"),
]
_cache_gis: Dict[Tuple[float, float], Tuple[float, Dict[str, Any]]] = {}
PALABRAS_PREDIO = {"zonificacion", "uso", "suelo", "ppdu", "coeficient", "cos", "cus", "altura", "predio",
                   "terreno", "restriccion", "construir", "lote", "zona", "plan"}


def pregunta_de_predio(consulta: str) -> bool:
    return bool(set(tokens(consulta)) & PALABRAS_PREDIO)


def _wms_feature_info(nombre: str, url: str, capa: str, lat: float, lon: float, timeout: float = 8.0) -> Dict[str, Any]:
    d = 0.0005  # ~55 m alrededor del punto
    params = {
        "service": "WMS", "version": "1.1.1", "request": "GetFeatureInfo", "layers": capa,
        "query_layers": capa, "styles": "", "srs": "EPSG:4326",
        "bbox": f"{lon - d},{lat - d},{lon + d},{lat + d}", "width": "101", "height": "101",
        "x": "50", "y": "50", "info_format": "application/json", "feature_count": "5",
    }
    try:
        req = urllib.request.Request(url + "?" + urllib.parse.urlencode(params),
                                     headers={"User-Agent": "UrbanBuild/2.0", "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = json.loads(r.read(2_000_000).decode("utf-8", errors="ignore"))
        feats = []
        for f in (data.get("features") or [])[:5]:
            props = f.get("properties") or {}
            limpio = {k: v for k, v in props.items()
                      if v not in (None, "") and isinstance(v, (str, int, float, bool))}
            feats.append({"properties": dict(list(limpio.items())[:12])})
        return {"status": "consultado" if feats else "sin_elementos_en_el_punto", "features": feats}
    except Exception as e:  # sin red, capa inexistente, respuesta no JSON, etc.
        return {"status": f"no_disponible ({type(e).__name__})", "features": []}


def consultar_gis(lat: Any, lon: Any) -> Dict[str, Any]:
    """Consulta en vivo (WMS GetFeatureInfo) la zonificación del punto. Bloqueante."""
    try:
        la, lo = float(lat), float(lon)
    except (TypeError, ValueError):
        return {}
    clave = (round(la, 5), round(lo, 5))
    previo = _cache_gis.get(clave)
    if previo and time.time() - previo[0] < 300:
        return previo[1]
    with ThreadPoolExecutor(max_workers=len(FUENTES_GIS)) as ex:
        futuros = [(n, ex.submit(_wms_feature_info, n, u, c, la, lo)) for n, u, c in FUENTES_GIS]
        res = {n: f.result() for n, f in futuros}
    if any(v["features"] for v in res.values()):
        _cache_gis[clave] = (time.time(), res)
        if len(_cache_gis) > 200:
            _cache_gis.pop(next(iter(_cache_gis)))
    return res


def _texto_gis(gis: Dict[str, Any]) -> str:
    lineas = []
    for nombre, fuente in gis.items():
        feats = fuente.get("features", [])
        if not feats:
            lineas.append(f"- {nombre}: sin datos en este punto ({fuente.get('status', 'sin estado')})")
            continue
        lineas.append(f"- {nombre}:")
        for f in feats[:3]:
            attrs = [f"{k}: {str(v)[:70]}" for k, v in list(f["properties"].items())[:6]]
            lineas.append("   • " + " · ".join(attrs))
    return "\n".join(lineas)


def _terminos_zona(gis: Dict[str, Any]) -> str:
    """Valores cortos de texto de la zonificación (p. ej. 'Habitacional') para afinar la búsqueda normativa."""
    vals = []
    for fuente in gis.values():
        for f in fuente.get("features", [])[:2]:
            for v in f["properties"].values():
                if isinstance(v, str) and 3 <= len(v) <= 60 and not v.isdigit():
                    vals.append(v)
    return " ".join(vals[:4])


def _formatear_hallazgos(hallazgos: List[Dict[str, Any]]) -> str:
    lineas = []
    for n, h in enumerate(hallazgos, 1):
        lineas.append(f"{n}. {h['documento']}, {h['ref']} (pág. {h['pagina']})")
        lineas.append(f"   \"{h['fragmento']}\"")
    return "\n".join(lineas)


def _detectar_temas(consulta: str) -> List[Dict[str, Any]]:
    crudo = " " + norm(consulta) + " "
    toks = set(tokens(consulta))
    pts = []
    for tema in TEMAS:
        n = 0
        for clave in tema["claves"]:
            if " " in clave:
                n += 2 if clave in crudo else 0
            elif _stem(clave) in toks or clave in toks:
                n += 1
        if n:
            pts.append((n, tema))
    pts.sort(key=lambda x: -x[0])
    return [t for _, t in pts[:2]]


def extraer_coeficientes(hallazgos: List[Dict[str, Any]]) -> List[str]:
    """Coeficientes mencionados literalmente en los fragmentos (no se inventan)."""
    patron = re.compile(r"\b(COS|CUS|CUZ)\b[^0-9\n]{0,40}?(\d+[.,]\d+)")
    out = []
    for h in hallazgos:
        for m in patron.finditer(h["texto"]):
            out.append(f"{m.group(1)}: {m.group(2).replace(',', '.')} ({h['documento']}, {h['ref']})")
    return list(dict.fromkeys(out))[:8]


def _recordar(session_id: str, consulta: str) -> str:
    """Si la pregunta es muy corta, se completa con el tema de la anterior."""
    if session_id in ("", "default"):
        return consulta
    previa = _ultima_consulta.get(session_id, "")
    if previa and len(tokens(consulta)) <= 2:
        efectiva = f"{previa} {consulta}"
    else:
        efectiva = consulta
    _ultima_consulta[session_id] = efectiva
    _ultima_consulta.move_to_end(session_id)
    while len(_ultima_consulta) > MAX_SESIONES:
        _ultima_consulta.popitem(last=False)
    return efectiva


# Planes vigentes y tipos de uso de suelo de Guadalajara (mismos textos que lib/ub-normativa.js).
USOS_SUELO = {"H1": "Habitacional 1", "H2": "Habitacional 2", "H3": "Habitacional 3", "H4": "Habitacional 4", "H5": "Habitacional 5", "CS1": "Comercio y Servicios de Impacto Mínimo", "CS2": "Comercio y Servicios de Impacto Bajo", "CS3": "Comercio y Servicios de Impacto Medio", "CS4": "Comercio y Servicios de Impacto Alto", "CS5": "Comercio y Servicios de Impacto Máximo", "I1": "Industrial de Impacto Mínimo", "I2": "Industrial de Impacto Bajo", "I3": "Industrial de Impacto Medio", "I4": "Industrial de Impacto Alto", "I5": "Industrial de Impacto Máximo", "E1": "Equipamiento de Impacto Mínimo", "E2": "Equipamiento de Impacto Bajo", "E3": "Equipamiento de Impacto Medio", "E4": "Equipamiento de Impacto Alto", "E5": "Equipamiento de Impacto Máximo", "EA": "Espacios Abiertos", "RIE": "Infraestructura de instalaciones especiales", "RIS": "Infraestructura de servicios públicos", "RIT": "Infraestructura de transportes", "ARN": "Aprovechamiento de Recursos Naturales", "ANP": "Área Natural Protegida", "PC": "Conservación", "PRH": "Protección de Recursos Hídricos"}
LISTA_USOS = "En pocas palabras:\nEl listado municipal de Guadalajara tiene 28 tipos de uso de suelo.\n\nHabitacional:\n- H1: Habitacional 1\n- H2: Habitacional 2\n- H3: Habitacional 3\n- H4: Habitacional 4\n- H5: Habitacional 5\n\nComercio y servicios:\n- CS1: Comercio y Servicios de Impacto Mínimo\n- CS2: Comercio y Servicios de Impacto Bajo\n- CS3: Comercio y Servicios de Impacto Medio\n- CS4: Comercio y Servicios de Impacto Alto\n- CS5: Comercio y Servicios de Impacto Máximo\n\nIndustrial:\n- I1: Industrial de Impacto Mínimo\n- I2: Industrial de Impacto Bajo\n- I3: Industrial de Impacto Medio\n- I4: Industrial de Impacto Alto\n- I5: Industrial de Impacto Máximo\n\nEquipamiento:\n- E1: Equipamiento de Impacto Mínimo\n- E2: Equipamiento de Impacto Bajo\n- E3: Equipamiento de Impacto Medio\n- E4: Equipamiento de Impacto Alto\n- E5: Equipamiento de Impacto Máximo\n\nOtros:\n- EA: Espacios Abiertos\n- RIE: Infraestructura de instalaciones especiales\n- RIS: Infraestructura de servicios públicos\n- RIT: Infraestructura de transportes\n- ARN: Aprovechamiento de Recursos Naturales\n- ANP: Área Natural Protegida\n- PC: Conservación\n- PRH: Protección de Recursos Hídricos\n\nPara ver qué clave tiene un predio, consulta el mapa municipal: visorurbano.com/mapa"
ESTADO_PLANES = "En pocas palabras:\nEn Guadalajara el Programa Municipal de Desarrollo Urbano se actualizó en 2026 y los planes parciales siguen vigentes sin cambios.\n\nPrograma Municipal de Desarrollo Urbano:\n- Aprobado el 30 de septiembre de 2026 (decreto D 53/18/26).\n- Publicado en la Gaceta Municipal el 20 de octubre de 2026.\n- Integra el Plan de Desarrollo Urbano de Centro de Población.\n\nPlanes parciales:\n- Publicados en la Gaceta Municipal el 5 de enero de 2018.\n- Sin actualizaciones ni modificaciones.\n\nNo tengo cargada la actualización de 2026. Sí tengo el Plan de Centro de Población 2017 y los planes parciales de los 7 distritos urbanos.\n\nFundamento: oficio CGGIC/DOT/1396/2026 del 3 de diciembre de 2026, Dirección de Ordenamiento del Territorio."
MAPA_USOS = "Para ver qué clave tiene un predio, consulta el mapa municipal: visorurbano.com/mapa"


def respuesta_planes(pregunta: str) -> Optional[str]:
    t = norm(pregunta)
    clave = re.search(r"\b(?:que (?:es|significa|quiere decir)|significado de)\s+(?:(?:el|la)\s+)?(?:(?:clave|uso|zona)\s+)?(h[1-5]|cs[1-5]|i[1-5]|e[1-5]|ea|rie|ris|rit|arn|anp|pc|prh)\b", t)
    if clave:
        c = clave.group(1).upper()
        return f"En pocas palabras:\n{c} es la clave de uso de suelo {USOS_SUELO[c]}.\n\n{MAPA_USOS}"
    if re.search(r"\b(tipos?|claves?|clasificacion|listado|lista|categorias?)\b.{0,20}\busos? (de|del) suelo\b|\busos? (de|del) suelo (hay|existen)\b", t):
        return LISTA_USOS
    plan = re.search(r"\b(plan(es)? parcial(es)?|programas? (municipal(es)? )?de desarrollo urbano|plan(es)? de desarrollo urbano|pmdu|ppdu)\b", t)
    if plan and re.search(r"\b(vigentes?|vigencia|actualiz\w*|aprob\w*|public\w*|fecha|ultim\w*|(?<!panteon )(?<!rancho )nuevos?)\b", t):
        if re.search(r"\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto)\b", t):
            return "Solo tengo cargado el estado de los planes del municipio de Guadalajara. Para otro municipio, consúltalo en su área de ordenamiento territorial."
        return ESTADO_PLANES
    return None


# Contenido de los planes municipales (rag/planes.json), igual que respuestaContenidoPlan en lib/ub-normativa.js.
PMD_ACTUAL = "Plan Municipal de Desarrollo y Gobernanza 2024-2027"
PMD_ANTERIOR = "Plan Municipal de Desarrollo 2021-2024"
PDUCP = "Plan de Desarrollo Urbano de Centro de Población 2017-2042"
AVISO_PLAN = {
    PMD_ANTERIOR: "Es el plan de la administración anterior; su periodo ya terminó.",
    PDUCP: "Es la versión 2017. El 30 de septiembre de 2026 se aprobó una actualización del Programa Municipal de Desarrollo Urbano que no tengo cargada; confirma qué sigue vigente.",
}
EJES = ['En pocas palabras:\nEl plan 2024-2027 se apoya en tres pilares y se organiza en siete ejes.',
      'Pilares:\n- Seguridad ciudadana.\n- Servicios y espacios públicos.\n- Política social y de cuidados.',
      'Ejes:\n- Guadalajara próspera.\n- Guadalajara construyendo comunidad.\n- Guadalajara segura, justa y en paz.\n- Guadalajara funcional y con servicios de calidad.\n- Guadalajara ordenada y sustentable.\n- Guadalajara honesta y bien administrada.\n- Guadalajara te cuida.']
DISTRITOS = ["Centro Metropolitano", "Minerva", "Huentitán", "Oblatos", "Olímpica", "Tetlán", "Cruz del Sur"]
_PLANES: Dict[str, "Corpus"] = {}


def _corpus_plan(doc: str) -> "Corpus":
    """Un índice por plan: así los demás documentos no le quitan lugares a la búsqueda."""
    if doc not in _PLANES:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "rag", "planes.json"), encoding="utf-8") as f:
            data = json.load(f)
        propio = next(d["id"] for d in data["docs"] if d["title"] == doc)
        _PLANES[doc] = Corpus(data["docs"], [c for c in data["chunks"] if c["d"] == propio])
    return _PLANES[doc]


def respuesta_plan(pregunta: str) -> Optional[str]:
    t = norm(pregunta)
    if re.search(r"plan(es)? parcial", t):
        return None
    if not re.search(r"centro de poblacion|quinto centenario|distritos? urbanos?|plan(es)? (municipal(es)? )?de desarrollo|plan de gobernanza|desarrollo y gobernanza|ejes? de desarrollo|pilares|vision 2042|plan 20(17|21|24)", t):
        return None
    if re.search(r"\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto)\b", t):
        return "Solo tengo cargados los planes municipales de Guadalajara."
    if re.search(r"centro de poblacion|quinto centenario|distritos? urbanos?|plan 2017", t):
        doc = PDUCP
    else:
        doc = PMD_ANTERIOR if re.search(r"2021|plan anterior", t) else PMD_ACTUAL

    def cierre(lineas):
        return "\n\n".join(x for x in [*lineas, AVISO_PLAN.get(doc), f"Fundamento: {doc}."] if x)

    if doc == PMD_ACTUAL and re.search(r"\b(ejes?|pilares)\b", t):
        return cierre(EJES)
    if doc == PDUCP and "distrito" in t and re.search(r"\b(cuales|cuantos|lista|nombres?)\b", t):
        return cierre(["En pocas palabras:\nGuadalajara se divide en 7 distritos urbanos.",
                       "\n".join(f"- Distrito {i}: {n}" for i, n in enumerate(DISTRITOS, 1))])
    asunto = re.sub(r"plan(es)? (municipal(es)? )?de desarrollo( urbano)?( y gobernanza)?( de centro de poblacion)?|centro de poblacion|quinto centenario|20\d\d( ?- ?20\d\d)?|plan anterior|vision", " ", t)
    asunto = re.sub(r"\b(que|cual|cuales|como|dice|dicen|propone|plantea|sobre|acerca|segun|en|el|la|los|las|del|de|un|una|para|hay|es|son|guadalajara|municipio|municipal|plan)\b", " ", asunto)
    asunto = " ".join(re.findall(r"[a-z0-9ñ]+", asunto))
    if not asunto:
        return cierre([f"En pocas palabras:\nTengo cargado el {doc}. Pregúntame por un tema concreto, por ejemplo movilidad, seguridad, agua o espacios públicos."])
    hallazgos = _corpus_plan(doc).buscar(asunto, top_k=3)
    if not hallazgos:
        return f"No encontré eso en el {doc}, así que no lo contesto."
    claves = tokens(asunto)
    lineas = []
    for h in hallazgos:
        texto = limpiar(h.get("texto") or h.get("t"))
        frases = re.split(r"(?<=[.;]) ", texto)
        i = max(range(len(frases)), key=lambda n: sum(k in tokens(frases[n]) for k in claves))
        corte = " ".join(frases[i:])
        if len(corte) > 300:
            corte = corte[:300].rsplit(" ", 1)[0] + "..."
        lineas.append(f'- Pág. {h.get("pagina") or h.get("p")}: "{corte}"')
    return cierre(["Qué dice el plan:\n" + "\n".join(lineas)])


# Planes parciales 2018 (rag/parciales.json), igual que respuestaParcial en lib/ub-normativa.js.
HABITACIONAL = {"H1": "lotes de 800 m2 y más de 20 m de frente", "H2": "lotes de 300 m2 y más de 10 m de frente",
                "H3": "lotes de 120 m2 y más de 8 m de frente", "H4": "lotes de 90 m2 y más de 6 m de frente",
                "H5": "vivienda de interés social"}
AVISO_PARCIAL = "Planes parciales publicados el 5 de enero de 2018; el municipio informó en diciembre de 2026 que siguen vigentes."
_PARCIALES: Dict[str, Any] = {}


def _datos_parciales() -> Optional[Dict[str, Any]]:
    if "d" not in _PARCIALES:
        _PARCIALES["d"] = _rag("parciales.json")
    return _PARCIALES["d"]


def _corpus_parcial(i: int) -> "Corpus":
    if i not in _PARCIALES:
        d = _datos_parciales()
        _PARCIALES[i] = Corpus([{"id": 0, "title": d["docs"][i]["title"]}],
                               [{"d": 0, "p": c["en"][str(i)], "t": c["t"], "ref": ""} for c in d["chunks"] if str(i) in c["en"]])
    return _PARCIALES[i]


# Colonias cuyo nombre también es una palabra corriente: solo cuentan si la pregunta menciona el plan parcial.
NOMBRE_COMUN = ("oriente", "country", "balcones", "artesanos", "atlas", "transito", "independencia", "ferrocarril",
                "abastos", "fresno", "tecnologico", "zoologico")


def respuesta_parcial(pregunta: str) -> Optional[str]:
    t = norm(pregunta).replace("-", " ")
    if re.search(r"que (es|son|significa) (un |el |los )?plan(es)? parcial(es)?\??$", norm(pregunta)):
        return None
    menciona = bool(re.search(r"plan(es)? parcial|subdistrito", t))
    if not menciona and not re.search(r"\b(zonas?|zonificacion|claves?|usos?|plan)\b", t):
        return None
    datos = _datos_parciales()
    if not datos:
        return None
    docs = datos["docs"]
    plano = lambda d: norm(d["nombre"]).replace("-", " ")
    nombrado = next((d for d in sorted(docs, key=lambda d: -len(d["nombre"])) if (menciona or plano(d) not in NOMBRE_COMUN)
                     and re.search(rf"\b{plano(d)}\b", t)), None)
    if not menciona and not nombrado:
        return None
    if re.search(r"\b(zapopan|tlaquepaque|tonala|tlajomulco|el salto)\b", t):
        return "Solo tengo planes parciales del municipio de Guadalajara."
    num = re.search(r"subdistrito (?:urbano )?(\d+)", t)
    sin_colonia = t.replace(plano(nombrado), " ") if nombrado else t
    por_nombre = next((i for i, n in enumerate(DISTRITOS, 1) if re.search(rf"\b{norm(n)}\b", sin_colonia)), 0)
    por_numero = re.search(r"distrito (?:urbano )?([1-7])\b", t)
    dist = por_nombre or (int(por_numero.group(1)) if por_numero else 0)
    doc = nombrado or next((d for d in docs if num and d["distrito"] == dist and d["sub"] == int(num.group(1))), None)

    def lista(n):
        return "\n".join(f"- {d['sub']}: {d['nombre']}" for d in sorted(docs, key=lambda d: d["sub"]) if d["distrito"] == n)

    asunto = re.sub(r"plan(es)? parcial(es)?( de desarrollo urbano)?|subdistritos?( urbanos?)?( \d+)?|distritos?( urbanos?)?( \d+)?", " ", sin_colonia)
    for n in DISTRITOS:
        asunto = re.sub(rf"\b{norm(n)}\b", " ", asunto)
    asunto = re.sub(r"\b(que|cual|cuales|como|dice|dicen|hay|es|son|tiene|tienes|tengo|cargados?|de|del|en|el|la|los|las|un|una|para|sobre|segun|colonia|mi|me|puedes?|dame|muestra|lista|guadalajara|plan|planes|y|se|por)\b", " ", asunto)
    asunto = " ".join(re.findall(r"[a-z0-9ñ]+", asunto))
    if not doc and num and not dist:
        return "Dime de qué distrito es ese subdistrito: " + ", ".join(f"{n} ({i})" for i, n in enumerate(DISTRITOS, 1)) + "."
    if not doc and num:
        return f"No tengo el plan parcial de ese subdistrito. Del distrito {dist} tengo:\n\n{lista(dist)}"
    if doc and (not asunto or re.fullmatch(r"(zonas?|zonificacion|claves?|usos?|suelo|usos suelo|zonas claves)( .{0,10})?", asunto)):
        conteo = Counter(z.split("/")[2].split("-")[0] for z in doc["zonas"])
        filas = "\n".join(f"- {c}, {USOS_SUELO.get(c, c)}: {n} {'zona' if n == 1 else 'zonas'}" for c, n in conteo.most_common())
        return (f"En pocas palabras:\nEl plan parcial {doc['nombre']} (distrito {doc['distrito']}, subdistrito {doc['sub']}) tiene {len(doc['zonas'])} zonas con clave.\n\n"
                f"Zonas por uso de suelo:\n{filas}\n\nPara saber cuál le toca a un predio y sus medidas (COS, CUS, altura), revisa el plano de zonificación del plan o visorurbano.com/mapa.\n\n{AVISO_PARCIAL}")
    if not asunto:
        return (f"En pocas palabras:\nTengo los planes parciales de {len(docs)} subdistritos de Guadalajara. Dime cuál te interesa.\n\n"
                + "\n\n".join(f"Distrito {i} {n}:\n{lista(i)}" for i, n in enumerate(DISTRITOS, 1)) + f"\n\n{AVISO_PARCIAL}")
    citado = doc or next(d for d in docs if d["distrito"] == (dist or 2))
    hallazgos = _corpus_parcial(citado["id"]).buscar(asunto, top_k=3)
    if not hallazgos:
        return "No encontré eso en los planes parciales que tengo, así que no lo contesto."
    claves = set(tokens(asunto))
    lineas = "\n".join(f'- Pág. {h["pagina"]}: "{Corpus._fragmento(h["texto"], claves, 300)}"' for h in hallazgos)
    nota = f"Fundamento: {doc['title']}." if doc else f"Cité el plan parcial {citado['nombre']}. Dime tu subdistrito para citar el tuyo."
    return f"Qué dice el plan parcial:\n{lineas}\n\n{nota}\n\n{AVISO_PARCIAL}"


def buscar_en_planes(pregunta: str) -> Optional[str]:
    """Preguntas generales: fragmentos de los planes que tratan todo lo preguntado."""
    ruido = set(tokens("que hacer hace hay existe tiene sobre contra ciudad guadalajara municipio municipal jalisco plan programa desarrollo quiero saber dice propone acciones"))
    asunto = [t for t in tokens(pregunta) if t not in ruido]
    if not asunto or re.search(r"\b(quien|quienes|opinas|opinion|gobernador|alcalde)\b", norm(pregunta)):
        return None
    lineas = []
    for doc in (PMD_ACTUAL, PDUCP):
        corpus = _corpus_plan(doc)
        for h in corpus.buscar(" ".join(asunto), top_k=4):
            palabras = set(tokens(h["texto"]))
            todas = all(t in palabras or any(x in palabras for s in SINONIMOS.get(t, []) for x in tokens(s))
                        or any(x in palabras for x, _ in parecidas(t)) for t in asunto)
            if not todas or not palabras.intersection(asunto):
                continue
            if semantica():
                vq = _vector((t, corpus.idf.get(t, 0)) for t in asunto)
                vf = _vector((w, corpus.idf.get(w, 0)) for w in palabras)
                if sum(a * b for a, b in zip(vq, vf)) < 0.4:
                    continue
            lineas.append(f'- {doc}, pág. {h["pagina"]}: "{Corpus._fragmento(h["texto"], set(asunto), 300)}"')
            break
    return "Qué dicen los planes de desarrollo de Guadalajara:\n" + "\n".join(lineas) if lineas else None


def responder_chat(corpus: Corpus, pregunta: str, lat: Any = None, lon: Any = None,
                   session_id: str = "default", gis: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    pregunta = limpiar(pregunta) or "Consulta normativa y de movilidad"
    efectiva = _recordar(session_id, pregunta)
    planes = respuesta_planes(pregunta) or respuesta_parcial(pregunta) or respuesta_plan(pregunta)
    if planes:
        return {"respuesta_texto": planes, "datos_normativos": {"status": "conversacion"}}
    gis = gis or {}
    gis_con_datos = any(f.get("features") for f in gis.values())
    if gis_con_datos:
        efectiva = f"{efectiva} {_terminos_zona(gis)}"
    hallazgos = corpus.buscar(efectiva, top_k=4)
    temas = _detectar_temas(efectiva)
    aproximado = False
    if not hallazgos and temas:  # redacción rara: se busca con las palabras clave del tema
        hallazgos = corpus.buscar(temas[0]["busqueda"], top_k=4)
        aproximado = bool(hallazgos)
    pide_predio = any(t.get("requiere_predio") for t in temas)
    tiene_coords = lat not in (None, "") and lon not in (None, "")

    es_predio = bool(pide_predio or (tiene_coords and pregunta_de_predio(efectiva)))
    corto: List[str] = []
    saber: List[str] = []
    hacer: List[str] = []
    detalle: List[str] = []

    concreta = re.search(r"\b(art(iculo|\.)? *\d+|licencia|permiso|construir|construccion|obra|uso de suelo|reglamento|codigo urbano|ley de|cos|cus|sare)\b", norm(pregunta))
    if not es_predio and not temas and not concreta:
        en_planes = buscar_en_planes(pregunta)
        if en_planes:
            return {"respuesta_texto": en_planes, "datos_normativos": {"status": "con_fundamento"}}
        return {
            "respuesta_texto": "No tengo eso cargado, así que no lo contesto. Pregúntame algo concreto sobre COS, CUS, SARE, uso de suelo, el mapa, el video, banquetas, rampas, estacionamiento o movilidad.",
            "datos_normativos": {"status": "sin_fundamento"},
        }

    if es_predio:
        if gis_con_datos:
            corto.append("Ya consulté la zonificación de tu punto en los visores públicos; abajo está el dato exacto.")
        elif tiene_coords:
            corto.append("Con tu pregunta ubiqué el punto, pero no pude traer su zonificación de los visores públicos en este momento.")
        else:
            corto.append("Para decirte qué se puede construir en un terreno necesito saber dónde está.")
        saber.append("La clave de zona dice para qué se puede usar el terreno. No viene en los PDF, solo en el plan parcial o en el visor de IMEPLAN.")
        saber.append("Dos números mandan: el COS (qué porción del terreno puedes ocupar con construcción) y el CUS (cuántos metros construidos puedes tener en total, como múltiplo del terreno).")
        if not tiene_coords:
            hacer.append("Marca el predio en el mapa para que pueda consultar su zonificación.")
        elif not gis_con_datos:
            hacer.append("Busca la clave de zona en el visor de IMEPLAN o en el Plan Parcial y pregúntame con esa clave.")
        hacer.append("Abre el plan parcial del distrito y busca la tabla de usos: ahí dice si tu giro está permitido, condicionado o prohibido.")
        hacer.append("Revisa en esa misma ficha el COS, el CUS, la altura máxima y cuánto debes dejar libre al frente y a los lados.")
    elif hallazgos and temas:
        corto.append(f"Esto es lo básico sobre {temas[0]['titulo'].lower()} según la normativa de Jalisco.")
    elif hallazgos:
        corto.append("Encontré esto en los reglamentos que tengo cargados y te lo resumo.")
    else:
        corto.append("No encontré nada claro sobre eso en los reglamentos que tengo.")

    if not es_predio:
        for tema in temas:
            saber.extend(tema["criterios"][:3])
        if not hallazgos:
            saber.append("Prueba con palabras más concretas: banquetas, rampas, ciclovías, estacionamiento, cesiones, o un artículo (\"artículo 138\").")
        elif hallazgos:
            hacer.append("Si es para un trámite, lleva el artículo citado abajo y confírmalo en el documento oficial vigente.")

    if tiene_coords:
        detalle.append(f"Ubicación: {lat}, {lon}")
    if gis:
        detalle.append("Datos de los visores de IMEPLAN y Guadalajara:\n" + _texto_gis(gis))
    if hallazgos:
        if aproximado:
            detalle.append(f"No hubo coincidencia exacta con tu redacción; estos artículos son del tema \"{temas[0]['titulo']}\".")
        corte = []
        for h in hallazgos[:3]:
            h = dict(h)
            f = str(h.get("fragmento", ""))
            if len(f) > 240:
                f = f[:240].rsplit(" ", 1)[0] + "…"
            h["fragmento"] = f
            corte.append(h)
        detalle.append(_formatear_hallazgos(corte))

    partes: List[str] = ["En corto:\n" + " ".join(corto)]
    if saber:
        partes.append("Lo que debes saber:\n" + "\n".join(f"- {x}" for x in saber))
    if hacer:
        partes.append("¿Y ahora qué hago?:\n" + "\n".join(f"{i}. {x}" for i, x in enumerate(hacer[:3], 1)))
    if detalle:
        partes.append("Si quieres el detalle técnico:\n" + "\n".join(detalle))
    partes.append("Ojo: " + ("la zonificación viene de los visores públicos; confírmala en el plan parcial o con el dictamen de usos y destinos antes de un trámite."
                              if es_predio and gis_con_datos else "esto es orientación general, no un dictamen oficial."))
    sug = (["Marca el punto en el mapa y pregúntame de nuevo"] if es_predio and not gis_con_datos
           else ["¿Qué altura puedo construir?", "¿Qué giros están permitidos?"] if es_predio
           else ["¿Qué pasa si quiero construir en un predio?", "¿Qué dice sobre banquetas y rampas?"])
    partes.append("Puedes preguntarme también:\n" + "\n".join(f"- {x}" for x in sug))

    coef = extraer_coeficientes(hallazgos)
    return {
        "respuesta_texto": "\n\n".join(partes),
        "datos_normativos": {
            "status": "con_fundamento" if hallazgos else "sin_fundamento",
            "coefficients": coef,
            "compatibility": [],
            "normativas_encontradas": len(hallazgos),
            "referencias": [
                {"documento": h["documento"], "ref": h["ref"], "pagina": h["pagina"]} for h in hallazgos
            ],
            "temas": [t["id"] for t in temas],
        },
        "contexto_gis": {"lat": lat, "lon": lon, "sources": gis},
    }


# ---------------------------------------------------------------- aforo

ETIQUETAS = {
    "peatones": "Peatones",
    "vehiculos": "Vehículos particulares",
    "transporte_publico": "Transporte público",
    "ciclistas": "Ciclistas",
    "motocicletas": "Motocicletas",
    "camiones": "Transporte de carga",
}
CONSULTAS_DEFECTO = {"", "analizar escena vial", "analisis de aforo y movilidad", "consulta normativa y de movilidad"}


def densidad(total: int) -> str:
    if total == 0:
        return "sin elementos detectados"
    if total < 10:
        return "baja"
    if total < 25:
        return "moderada"
    return "alta"


def _observaciones(conteo: Dict[str, int], total: int) -> List[str]:
    if not total:
        return []
    p = lambda k: conteo.get(k, 0) / total
    obs = []
    if p("peatones") + p("ciclistas") >= 0.4:
        obs.append("Predominan usuarios vulnerables: revisa cruces peatonales, tiempos semafóricos, iluminación y banquetas continuas.")
    if conteo.get("ciclistas", 0):
        obs.append("Hay ciclistas en la escena: evalúa si existe infraestructura ciclista segura o si comparten carril con vehículos.")
    if conteo.get("transporte_publico", 0):
        obs.append("Hay transporte público: revisa paradas accesibles, bahías y conflictos con el estacionamiento en vía pública.")
    if conteo.get("camiones", 0):
        obs.append("Hay transporte de carga: revisa maniobras, horarios de carga y descarga y radios de giro.")
    if p("vehiculos") + p("motocicletas") >= 0.6:
        obs.append("Predomina el tráfico motorizado: considera medidas de pacificación y control de velocidad si hay peatones cerca.")
    return obs


def _consulta_normativa(conteo: Dict[str, int]) -> str:
    tem = {"peatones": "peatonal banqueta cruce", "ciclistas": "ciclovía bicicleta",
           "transporte_publico": "transporte público parada", "vehiculos": "vialidad estacionamiento",
           "camiones": "transporte de carga vialidad", "motocicletas": "motocicleta vialidad"}
    top = [k for k, v in sorted(conteo.items(), key=lambda kv: -kv[1]) if v][:2]
    return " ".join(tem[k] for k in top if k in tem)


def texto_aforo(corpus: Corpus, conteo: Dict[str, int], total: int, tipo: str, dispositivo: str,
                nombre_archivo: str = "", duracion: float = 0, consulta: str = "") -> Tuple[str, str]:
    """Devuelve (texto, descripción de densidad)."""
    dens = densidad(total)
    if tipo == "video":
        cab = f"ANÁLISIS DE VIDEO VIAL ({nombre_archivo}, ~{duracion} s) · procesado en {dispositivo}"
    else:
        cab = f"ANÁLISIS DE IMAGEN VIAL ({nombre_archivo or 'imagen'}) · procesado en {dispositivo}"
    partes = [cab]

    if total == 0:
        partes.append(
            "No se detectaron peatones, ciclistas ni vehículos. Prueba con una toma más frontal o elevada, "
            "con buena iluminación, y sujetos de tamaño visible en la imagen."
        )
    else:
        filas = sorted(((k, v) for k, v in conteo.items() if v), key=lambda kv: -kv[1])
        lineas = [f"- {ETIQUETAS.get(k, k.capitalize())}: {v} ({v * 100 / total:.0f}%)" for k, v in filas]
        partes.append(f"ELEMENTOS CLASIFICADOS: {total}\n" + "\n".join(lineas))
        partes.append(f"DENSIDAD DE LA ESCENA: {dens}")
        obs = _observaciones(conteo, total)
        if obs:
            partes.append("LECTURA\n" + "\n".join(f"- {o}" for o in obs))

    q = _consulta_normativa(conteo)
    if norm(consulta).strip() not in CONSULTAS_DEFECTO and consulta:
        partes.append("SOBRE TU PREGUNTA\n" + _bloque_rag(corpus, consulta, 2))
    elif q:
        bloque = _bloque_rag(corpus, q, 2, vacio="")
        if bloque:
            partes.append("NORMATIVA RELACIONADA\n" + bloque)

    if tipo == "video":
        partes.append(
            "NOTA: las cifras son el máximo detectado a la vez en un fotograma (muestreo de 2 por segundo, "
            "hasta 60 muestras), no el total de personas o vehículos que pasaron. Para un aforo por intervalo "
            "usa videos de un tramo fijo y compara el mismo periodo."
        )
    else:
        partes.append(
            "NOTA: es el conteo de una sola imagen, no un aforo por periodo ni un nivel de servicio vial. "
            "Las detecciones con baja confianza o muy lejanas pueden omitirse."
        )
    return "\n\n".join(partes), dens


def _bloque_rag(corpus: Corpus, consulta: str, n: int, vacio: str = "No encontré fragmentos relacionados.") -> str:
    h = corpus.buscar(consulta, top_k=n)
    return _formatear_hallazgos(h) if h else vacio


# ------------------------------------------------------------ documentos

def _extraer_texto(nombre: str, datos: bytes) -> Tuple[str, int]:
    n = nombre.lower()
    try:
        if n.endswith(".txt"):
            return datos.decode("utf-8", errors="ignore"), 0
        if n.endswith(".pdf"):
            try:
                from pypdf import PdfReader
            except Exception:
                return "", -1
            lector = PdfReader(io.BytesIO(datos))
            paginas = len(lector.pages)
            texto = " ".join((p.extract_text() or "") for p in lector.pages[:40])
            return texto, paginas
        if n.endswith(".docx"):
            with zipfile.ZipFile(io.BytesIO(datos)) as z:
                xml = z.read("word/document.xml").decode("utf-8", errors="ignore")
            xml = re.sub(r"</w:p>", "\n", xml)
            return re.sub(r"<[^>]+>", "", xml), 0
    except Exception:
        return "", 0
    return "", 0


def texto_documento(corpus: Corpus, nombre: str, datos: bytes, consulta: str = "") -> Dict[str, Any]:
    texto, paginas = _extraer_texto(nombre, datos)
    kb = max(1, len(datos) // 1024)
    partes = [f"ANÁLISIS DEL DOCUMENTO: {nombre} ({kb} KB" + (f", {paginas} páginas)" if paginas > 0 else ")")]
    hallazgos: List[Dict[str, Any]] = []

    if paginas == -1:
        partes.append("No pude leer el PDF porque falta la librería pypdf en el equipo. Instálala con: pip install pypdf")
    elif len(limpiar(texto)) < 40:
        partes.append(
            "No se pudo extraer texto del archivo (puede ser un PDF escaneado, protegido o un formato no compatible). "
            "Prueba con un PDF con texto seleccionable, un .docx o un .txt."
        )
    else:
        palabras = tokens(texto)
        frecuentes = [w for w, _ in Counter(w for w in palabras if len(w) > 4).most_common(8)]
        partes.append(f"CONTENIDO: {len(palabras)} palabras relevantes.\nTemas frecuentes: {', '.join(frecuentes)}.")
        consulta_ok = consulta and norm(consulta).strip() not in CONSULTAS_DEFECTO
        q = f"{consulta} {' '.join(frecuentes[:4])}" if consulta_ok else " ".join(frecuentes[:6])
        hallazgos = corpus.buscar(q, top_k=3)
        if hallazgos:
            partes.append("NORMATIVA RELACIONADA CON EL DOCUMENTO\n" + _formatear_hallazgos(hallazgos))
        partes.append(
            "ALCANCE: este análisis resume el texto y sugiere normativa relacionada; no verifica el cumplimiento "
            "del proyecto ni emite un dictamen."
        )
    return {
        "respuesta_texto": "\n\n".join(partes),
        "media_base64": None,
        "media_type": "document",
        "conteo": {},
        "datos_normativos": {
            "status": "documento_procesado" if hallazgos else "documento_sin_coincidencias",
            "coefficients": extraer_coeficientes(hallazgos),
            "compatibility": [],
            "normativas_encontradas": len(hallazgos),
        },
    }
