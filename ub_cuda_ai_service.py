import os
import re
import sys
import hmac
import asyncio
import tempfile
from pathlib import Path
from urllib.parse import urlsplit

# ================= ARRANQUE AUTOMÁTICO DE DEPENDENCIAS =================
# Si faltan paquetes Python, instala los declarados por el proyecto y reinicia
# este mismo proceso antes de importar FastAPI, NumPy, ONNX Runtime, etc.
def _preparar_dependencias_python():
    if os.environ.get("URBIN_SKIP_AUTO_INSTALL") == "1" or os.environ.get("URBIN_BOOTSTRAP_DONE") == "1":
        return
    import importlib.util
    modulos = ("fastapi", "uvicorn", "multipart", "numpy", "PIL", "matplotlib", "openpyxl", "cv2", "onnxruntime")
    faltantes = [m for m in modulos if importlib.util.find_spec(m) is None]
    if not faltantes:
        return
    raiz = Path(__file__).resolve().parent
    requirements = raiz / "herramientas" / "requirements.txt"
    if not requirements.exists():
        raise SystemExit(f"Falta el archivo de dependencias: {requirements}")
    print("\n[URBIN] Faltan paquetes Python: " + ", ".join(faltantes), flush=True)
    print("[URBIN] Instalando automáticamente herramientas/requirements.txt...", flush=True)
    import subprocess
    comando = [sys.executable, "-m", "pip", "install", "-r", str(requirements)]
    resultado = subprocess.run(comando)
    if resultado.returncode != 0:
        raise SystemExit("No se pudieron instalar las dependencias. Revisa Python/pip y vuelve a ejecutar.")
    entorno = os.environ.copy()
    entorno["URBIN_BOOTSTRAP_DONE"] = "1"
    # En Windows os.execve no reemplaza el proceso (la consola se libera y Ctrl+C deja de funcionar):
    # se relanza como proceso hijo en primer plano y se propaga su código de salida.
    try:
        salida = subprocess.run([sys.executable, str(Path(__file__).resolve()), *sys.argv[1:]], env=entorno).returncode
    except KeyboardInterrupt:
        salida = 130
    raise SystemExit(salida)

if __name__ == "__main__":
    _preparar_dependencias_python()

# Configurar directorio temporal para Matplotlib
os.environ["MPLCONFIGDIR"] = tempfile.gettempdir()

import io
import time
import json
import base64
import logging
from typing import Optional, Dict, Any, List
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

# Configuración de registro
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("cuda_ia")

# Aceleración: ONNX Runtime con DirectML (CPU como respaldo). No se usa PyTorch.
CUDA_AVAILABLE = False      # True si la inferencia corre en GPU (nombre heredado; la web lee esta clave)
DEVICE_NAME = "CPU"
CUDA_DEVICE = "cpu"
PROVEEDOR = "CPU"
VRAM_TOTAL_MB = 0

# Dependencias opcionales
try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.ticker import MaxNLocator
    MATPLOTLIB_AVAILABLE = True
except Exception:
    MATPLOTLIB_AVAILABLE = False

try:
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    OPENPYXL_AVAILABLE = True
except Exception:
    OPENPYXL_AVAILABLE = False

import ub_respuestas as respuestas
from ub_detector_onnx import DetectorONNX, info_gpu_nvidia
from fastapi import FastAPI, UploadFile, File, Form, Request, HTTPException
from fastapi.responses import JSONResponse, Response, FileResponse, HTMLResponse
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="UrbanBuild DirectML Neural Engine", version="2.0.0")

# ================= ORÍGENES PERMITIDOS =================
# Solo el sitio de UrbanBuild y las páginas locales pueden usar el motor desde un
# navegador. Para agregar otro: URBIN_ORIGINS=https://uno.example,https://dos.example
ORIGEN_REGEX = (r"https://(www\.)?sectaaldiosdeloscamastros\.com"
                r"|https://parallax-eight-ivory\.vercel\.app"
                r"|https://parallax-urban-build\.vercel\.app"
                r"|http://(localhost|127\.0\.0\.1)(:\d+)?")
ORIGENES_EXTRA = [o.strip().rstrip("/") for o in os.environ.get("URBIN_ORIGINS", "").split(",") if o.strip()]

def origen_permitido(origen: str, host: str) -> bool:
    if re.fullmatch(ORIGEN_REGEX, origen) or origen in ORIGENES_EXTRA:
        return True
    return urlsplit(origen).netloc == host  # la propia página servida por este motor

# ================= LÍMITE DE TAMAÑO =================
# Tamaño máximo de cada petición. Se cambia con URBIN_MAX_MB.
MAX_MB = int(os.environ.get("URBIN_MAX_MB", "50"))

class LimiteTamano:
    """Rechaza con 413 los cuerpos mayores al límite, declaren o no su tamaño."""
    def __init__(self, app, maximo: int):
        self.app, self.maximo = app, maximo

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in ("POST", "PUT", "PATCH"):
            return await self.app(scope, receive, send)
        declarado = dict(scope["headers"]).get(b"content-length", b"")
        excedido = declarado.isdigit() and int(declarado) > self.maximo
        mensajes, total = [], 0
        while not excedido:
            mensaje = await receive()
            mensajes.append(mensaje)
            if mensaje["type"] != "http.request":
                break
            total += len(mensaje.get("body", b""))
            excedido = total > self.maximo
            if not mensaje.get("more_body", False):
                break
        if excedido:
            respuesta = JSONResponse(status_code=413, content={
                "detail": f"El archivo supera el límite de {self.maximo // (1024 * 1024)} MB del motor local."})
            return await respuesta(scope, receive, send)

        async def repetir():
            return mensajes.pop(0) if mensajes else await receive()
        return await self.app(scope, repetir, send)

app.add_middleware(LimiteTamano, maximo=MAX_MB * 1024 * 1024)  # va antes de CORS para que el 413 sea legible
app.add_middleware(
    CORSMiddleware,
    allow_origins=ORIGENES_EXTRA,
    allow_origin_regex=ORIGEN_REGEX,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent

# ================= PROTECCIÓN PARA EL TÚNEL DE CLOUDFLARE =================
# Las peticiones que llegan por el túnel traen encabezados de Cloudflare. Por el
# túnel solo se expone /api/*, y si hay clave (PIMUS_API_KEY o el archivo
# .urbin_key) se exige en X-API-Key. Las peticiones locales no necesitan clave.
KEY_FILE = BASE_DIR / ".urbin_key"

def clave_api() -> str:
    clave = os.environ.get("PIMUS_API_KEY", "").strip()
    if clave:
        return clave
    try:
        return KEY_FILE.read_text(encoding="utf-8").strip()
    except Exception:
        return ""

@app.middleware("http")
async def proteger_tunel(request: Request, call_next):
    # CORS no impide que un sitio ajeno envíe un POST simple: se rechaza aquí.
    origen = request.headers.get("origin")
    if origen and not origen_permitido(origen, request.headers.get("host", "")):
        return JSONResponse(status_code=403, content={"detail": "Origen no permitido."})
    via_tunel = "cf-ray" in request.headers or "cf-connecting-ip" in request.headers
    if via_tunel:
        if not request.url.path.startswith("/api/"):
            return JSONResponse(status_code=404, content={"detail": "No disponible por el túnel."})
        clave = clave_api()
        # Fallo cerrado: nunca exponer el servicio por Cloudflare Tunnel sin una clave.
        if not clave:
            return JSONResponse(status_code=503, content={
                "detail": "Túnel deshabilitado: configura PIMUS_API_KEY o el archivo .urbin_key en el motor local."})
        if request.method != "OPTIONS":
            recibida = request.headers.get("x-api-key", "")
            if not hmac.compare_digest(recibida.encode(), clave.encode()):
                return JSONResponse(status_code=401, content={
                    "detail": "Clave de API inválida: PIMUS_API_KEY de Vercel no coincide con la del motor local."})
    return await call_next(request)
RAG_INDEX_PATH = BASE_DIR / "rag" / "index.json"
PDF_DIR = BASE_DIR / "pdf"

# Carga de base de conocimientos RAG local (normativas urbanas)
rag_chunks: List[Dict[str, Any]] = []
rag_docs: List[Dict[str, Any]] = []

def cargar_rag_index():
    global rag_chunks, rag_docs
    if RAG_INDEX_PATH.exists():
        try:
            with open(RAG_INDEX_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                rag_docs = data.get("docs", [])
                rag_chunks = data.get("chunks", [])
            logger.info(f"Índice RAG local cargado: {len(rag_docs)} documentos, {len(rag_chunks)} fragmentos normativos.")
        except Exception as e:
            logger.error(f"Error al leer rag/index.json: {e}")
    else:
        logger.warning(f"No se encontró el archivo de índice RAG en {RAG_INDEX_PATH}")

cargar_rag_index()
corpus = respuestas.Corpus(rag_docs, rag_chunks)

# Inicialización del modelo de visión (YOLOv8n en formato ONNX)
MODELO_PATH = BASE_DIR / "yolov8n.onnx"
yolo_model = None


def get_yolo_model():
    global yolo_model, CUDA_AVAILABLE, DEVICE_NAME, CUDA_DEVICE, PROVEEDOR, VRAM_TOTAL_MB
    if yolo_model is None:
        if not MODELO_PATH.exists():
            logger.error(f"Falta el modelo {MODELO_PATH.name}; la detección está desactivada.")
            return None
        try:
            yolo_model = DetectorONNX(MODELO_PATH)
            PROVEEDOR = yolo_model.etiqueta
            CUDA_AVAILABLE = yolo_model.aceleracion
            if CUDA_AVAILABLE:
                nombre, vram = info_gpu_nvidia()
                DEVICE_NAME = nombre or f"GPU ({PROVEEDOR})"
                VRAM_TOTAL_MB = vram
                CUDA_DEVICE = PROVEEDOR.lower()
                extra = f", adaptador #{yolo_model.dml_id} ({yolo_model.dml_ms:.1f} ms)" if yolo_model.dml_id is not None else ""
                logger.info(f" Red de visión lista en GPU: {DEVICE_NAME} vía {PROVEEDOR}{extra}")
            else:
                logger.warning(
                    "Sin aceleración GPU: ONNX Runtime usa CPU. En Windows instala 'onnxruntime-directml' "
                    "(pip uninstall -y onnxruntime onnxruntime-gpu && pip install onnxruntime-directml).")
        except Exception as e:
            logger.error(f"Error cargando la red de visión: {e}")
            yolo_model = None
    return yolo_model


# Mapeo de categorías COCO a movilidad urbana
CLASES_MOVILIDAD = {
    0: ("peatones", "Peatón / Persona", "#10b981"),      # Verde esmeralda
    1: ("ciclistas", "Ciclista / Bicicleta", "#06b6d4"), # Cian
    2: ("vehiculos", "Vehículo Particular", "#3b82f6"),  # Azul
    3: ("motocicletas", "Motocicleta", "#f59e0b"),      # Ámbar
    5: ("transporte_publico", "Transporte Público", "#8b5cf6"),  # Púrpura
    7: ("camiones", "Transporte de Carga", "#ef4444"),  # Rojo
}

def cargar_fuente(tam: int):
    """Fuente TrueType con acentos (Arial en Windows; DejaVu, incluida en matplotlib)."""
    candidatas = ["arial.ttf", "DejaVuSans.ttf"]
    if MATPLOTLIB_AVAILABLE:
        candidatas.append(str(Path(matplotlib.get_data_path()) / "fonts" / "ttf" / "DejaVuSans.ttf"))
    for ruta in candidatas:
        try:
            return ImageFont.truetype(ruta, tam)
        except OSError:
            continue
    logger.warning("No se encontró una fuente TrueType; las etiquetas pueden verse sin acentos.")
    return ImageFont.load_default()

FUENTE_ETIQUETA = cargar_fuente(13)
FUENTE_CAMARA = cargar_fuente(11)

# Estado de sesiones para seguimiento y conteo en vivo
live_sessions: Dict[str, Dict[str, Any]] = {}
MAX_LIVE_SESSIONS = 200
SESSION_IDLE_SECONDS = max(60, int(os.environ.get("URBIN_SESSION_IDLE_SECONDS", "1800")))

# Identificador de esta ejecución del motor (cambia en cada arranque; se muestra en consola y en /api/ub-health).
TUNEL_URL = {"url": None}  # lo rellena _flujo_tunel cuando cloudflared entrega la dirección
ENGINE_SESSION_ID = "urbin_" + __import__("secrets").token_hex(4)


def resolver_session_id(request: Optional[Request], valor: Any = None) -> str:
    """session_id del cliente: valor del cuerpo/formulario/consulta o, si falta, la cabecera X-Session-ID.
    Se limpia (solo letras, dígitos, _ y -; máx. 64) y vale "default" si no llega ninguno."""
    crudo = str(valor or "").strip()
    if not crudo and request is not None:
        crudo = request.headers.get("x-session-id", "").strip()
    limpio = re.sub(r"[^A-Za-z0-9_-]", "", crudo)[:64]
    return limpio or "default"


def limpiar_sesiones_expiradas(ahora: Optional[float] = None) -> int:
    """Elimina sesiones inactivas para evitar acumular estado de cámaras abandonadas."""
    ahora = time.time() if ahora is None else ahora
    expiradas = [sid for sid, estado in live_sessions.items()
                 if ahora - float(estado.get("last_seen", ahora)) > SESSION_IDLE_SECONDS]
    for sid in expiradas:
        live_sessions.pop(sid, None)
    return len(expiradas)


def sesion_en_vivo(session_id: str) -> Dict[str, Any]:
    """Obtiene/crea el estado de cámara de una sesión, actualiza su actividad y expira las inactivas."""
    ahora = time.time()
    limpiar_sesiones_expiradas(ahora)
    if session_id not in live_sessions:
        while len(live_sessions) >= MAX_LIVE_SESSIONS:
            live_sessions.pop(next(iter(live_sessions)))
        live_sessions[session_id] = {"frames": 0, "conteo": {}, "last_seen": ahora}
    else:
        live_sessions[session_id]["last_seen"] = ahora
    return live_sessions[session_id]

def buscar_en_rag(query: str, top_k: int = 4) -> List[Dict[str, Any]]:
    """Búsqueda BM25 en el corpus normativo local (ver ub_respuestas.py)."""
    try:
        return corpus.buscar(query, top_k=top_k)
    except Exception as e:
        logger.error(f"Error en búsqueda RAG: {e}")
        return []

NOMBRES_GRAFICA = {
    "peatones": "Peatones", "ciclistas": "Ciclistas", "vehiculos": "Vehículos\nparticulares",
    "motocicletas": "Motocicletas", "transporte_publico": "Transporte\npúblico",
    "camiones": "Transporte\nde carga",
}

def generar_grafico_conteo_base64(conteo: Dict[str, int]) -> Optional[str]:
    """Genera gráfica de barras de aforo vehicular y peatonal."""
    if not MATPLOTLIB_AVAILABLE or not conteo or sum(conteo.values()) == 0:
        return None
    try:
        claves = [k for k in conteo if conteo[k] > 0]
        colores = {categoria: color for categoria, _nombre, color in CLASES_MOVILIDAD.values()}
        labels = [NOMBRES_GRAFICA.get(k, k.replace("_", " ").capitalize()) for k in claves]
        values = [conteo[k] for k in claves]
        if not labels:
            return None
        
        fig, ax = plt.subplots(figsize=(6, 3.2), dpi=100)
        fig.patch.set_facecolor('#0f172a')
        ax.set_facecolor('#1e293b')
        
        colors = [colores.get(k, "#94a3b8") for k in claves]  # los mismos de las cajas
        bars = ax.bar(labels, values, color=colors, edgecolor='#334155', width=0.6)
        
        for bar in bars:
            height = bar.get_height()
            ax.annotate(f'{height}',
                        xy=(bar.get_x() + bar.get_width() / 2, height),
                        xytext=(0, 3),
                        textcoords="offset points",
                        ha='center', va='bottom', color='#f8fafc', fontweight='bold', fontsize=9)
            
        ax.tick_params(colors='#94a3b8', labelsize=8)
        ax.yaxis.set_major_locator(MaxNLocator(integer=True))  # no existen 3.5 personas
        ax.set_ylim(0, max(values) * 1.15)  # espacio para la cifra sobre la barra
        ax.spines['top'].set_visible(False)
        ax.spines['right'].set_visible(False)
        ax.spines['bottom'].set_color('#334155')
        ax.spines['left'].set_color('#334155')
        ax.set_title("Aforo Detectado por la Red Neuronal", color='#f8fafc', fontsize=11, fontweight='bold', pad=10)
        ax.grid(axis='y', linestyle='--', alpha=0.2, color='#94a3b8')
        
        plt.tight_layout()
        buf = io.BytesIO()
        plt.savefig(buf, format='png', facecolor=fig.get_facecolor(), edgecolor='none')
        plt.close(fig)
        buf.seek(0)
        return "data:image/png;base64," + base64.b64encode(buf.read()).decode("utf-8")
    except Exception as e:
        logger.error(f"Error generando gráfico: {e}")
        return None

# Cuando hay muchos elementos de la misma clase, se omite el texto sobre cada caja
# y se muestra un glosario (color + tipo + cantidad) para no saturar la imagen.
UMBRAL_GLOSARIO = 4

def dibujar_detecciones(img: Image.Image, detecciones, ancho_caja: int = 3,
                        fuente=None, con_confianza: bool = True, y_glosario: int = 8) -> Dict[str, int]:
    """Dibuja cajas y etiquetas. Las clases con >= UMBRAL_GLOSARIO elementos
    solo llevan caja de color y se explican en un glosario en la esquina.
    Devuelve el conteo por categoría."""
    fuente = fuente or FUENTE_ETIQUETA
    draw = ImageDraw.Draw(img)
    validas = [d for d in detecciones if d[0] in CLASES_MOVILIDAD]
    por_clase: Dict[int, int] = {}
    for d in validas:
        por_clase[d[0]] = por_clase.get(d[0], 0) + 1
    agrupadas = {c for c, n in por_clase.items() if n >= UMBRAL_GLOSARIO}

    conteo: Dict[str, int] = {}
    for cls_id, conf, x1, y1, x2, y2 in validas:
        categoria, nombre, color = CLASES_MOVILIDAD[cls_id]
        conteo[categoria] = conteo.get(categoria, 0) + 1
        draw.rectangle([x1, y1, x2, y2], outline=color, width=ancho_caja)
        if cls_id in agrupadas:
            continue
        label = f"{nombre} {int(conf * 100)}%" if con_confianza else nombre
        arriba = max(0, y1 - 18)
        ancho = draw.textlength(label, font=fuente)
        draw.rectangle([x1, arriba, x1 + ancho + 6, arriba + 18], fill=color)
        draw.text((x1 + 3, arriba + 1), label, fill="#ffffff", font=fuente)

    if agrupadas:
        filas = [(CLASES_MOVILIDAD[c][1], CLASES_MOVILIDAD[c][2], por_clase[c])
                 for c in sorted(agrupadas, key=lambda c: -por_clase[c])]
        textos = [f"{n}  x{k}" for n, _, k in filas]
        alto_fila, pad, caja = 20, 6, 12
        ancho_max = max(draw.textlength(t, font=fuente) for t in textos)
        w = int(pad * 2 + caja + 6 + ancho_max)
        h = pad * 2 + alto_fila * len(filas)
        x0, y0 = 8, y_glosario
        draw.rectangle([x0, y0, x0 + w, y0 + h], fill="#0f172a", outline="#334155")
        for i, ((nombre, color, _), t) in enumerate(zip(filas, textos)):
            ty = y0 + pad + i * alto_fila
            draw.rectangle([x0 + pad, ty + 3, x0 + pad + caja, ty + 3 + caja], fill=color)
            draw.text((x0 + pad + caja + 6, ty + 1), t, fill="#f8fafc", font=fuente)
    return conteo

# Nombres cortos para la franja de la cámara (los fotogramas son pequeños)
NOMBRES_CORTOS = {0: "Peatones", 1: "Ciclistas", 2: "Autos", 3: "Motos", 5: "T. público", 7: "Carga"}

def anotar_fotograma(img: Image.Image, detecciones, encabezado: str) -> Image.Image:
    """Cajas sin texto sobre la escena y, debajo, una franja con color y cantidad.
    La franja tiene altura fija para que la imagen no salte entre fotogramas."""
    validas = [d for d in detecciones if d[0] in CLASES_MOVILIDAD]
    draw = ImageDraw.Draw(img)
    por_clase: Dict[int, int] = {}
    for cls_id, _conf, x1, y1, x2, y2 in validas:
        por_clase[cls_id] = por_clase.get(cls_id, 0) + 1
        draw.rectangle([x1, y1, x2, y2], outline=CLASES_MOVILIDAD[cls_id][2], width=2)

    ancho, alto = img.size
    fila = 15
    lienzo = Image.new("RGB", (ancho, alto + fila * 3 + 4), "#0f172a")
    lienzo.paste(img, (0, 0))
    draw = ImageDraw.Draw(lienzo)
    draw.text((4, alto + 2), f"{encabezado} | Aforo: {len(validas)}", fill="#10b981", font=FUENTE_CAMARA)
    columna = ancho // 3
    for i, cls_id in enumerate(c for c in NOMBRES_CORTOS if c in por_clase):
        x, y = 4 + (i % 3) * columna, alto + 2 + fila * (1 + i // 3)
        draw.rectangle([x, y + 2, x + 8, y + 10], fill=CLASES_MOVILIDAD[cls_id][2])
        draw.text((x + 12, y), f"{NOMBRES_CORTOS[cls_id]} {por_clase[cls_id]}", fill="#f8fafc", font=FUENTE_CAMARA)
    return lienzo

def procesar_imagen_cuda(img: Image.Image) -> Dict[str, Any]:
    """Inferencia de visión artificial (GPU con DirectML o CPU)."""
    model = get_yolo_model()
    conteo = {
        "peatones": 0,
        "vehiculos": 0,
        "transporte_publico": 0,
        "ciclistas": 0,
        "motocicletas": 0,
        "camiones": 0
    }
    
    if model is None:
        # Fallback sin YOLO
        buf = io.BytesIO()
        img.save(buf, format="JPEG")
        return {
            "annotated_base64": "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("utf-8"),
            "conteo": conteo,
            "total": 0
        }

    # Inferencia en GPU (ONNX Runtime)
    detecciones = model.detectar(img, conf=0.25)
    for k, v in dibujar_detecciones(img, detecciones, ancho_caja=3).items():
        conteo[k] = conteo.get(k, 0) + v

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)
    b64_img = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("utf-8")
    
    total = sum(conteo.values())
    return {
        "annotated_base64": b64_img,
        "conteo": conteo,
        "total": total
    }

def procesar_video_cuda(video_bytes: bytes) -> Dict[str, Any]:
    """Procesamiento de video vial analizando fotogramas clave."""
    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
        tmp.write(video_bytes)
        tmp_path = tmp.name
    try:
        import cv2
        cap = cv2.VideoCapture(tmp_path)
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
        fps = cap.get(cv2.CAP_PROP_FPS) or 25
        step = max(1, int(fps / 2)) # Muestrear 2 fotogramas por segundo para máxima velocidad
        
        best_frame = None
        max_detections = -1
        conteo_pico = {k: 0 for k in ["peatones", "vehiculos", "transporte_publico", "ciclistas", "motocicletas", "camiones"]}
        sampled_frames = 0
        
        idx = 0
        while cap.isOpened() and sampled_frames < 60:
            ret, frame = cap.read()
            if not ret:
                break
            if idx % step == 0:
                sampled_frames += 1
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                pil_f = Image.fromarray(rgb)
                res = procesar_imagen_cuda(pil_f)
                for k, v in res["conteo"].items():
                    conteo_pico[k] = max(conteo_pico[k], v)
                if res["total"] > max_detections:
                    max_detections = res["total"]
                    best_frame = res["annotated_base64"]
            idx += 1
        cap.release()
        
        return {
            "annotated_base64": best_frame or "",
            "conteo": conteo_pico,
            "total": sum(conteo_pico.values()),
            "duracion_seg": round(frame_count / fps, 1)
        }
    except Exception as e:
        logger.error(f"Error procesando video: {e}")
        return {
            "annotated_base64": "",
            "conteo": {"peatones": 0, "vehiculos": 0, "transporte_publico": 0, "ciclistas": 0, "motocicletas": 0, "camiones": 0},
            "total": 0,
            "duracion_seg": 0
        }
    finally:
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except Exception:
                pass

# ================= RUTAS DE LA API =================

@app.get("/conexion")
async def conexion_local(request: Request):
    """Dirección del túnel, clave y sesión del motor para pegar en el panel. Solo local: por el túnel el middleware responde 404 (no está bajo /api/)."""
    cliente = request.client.host if request.client else ""
    if cliente not in ("127.0.0.1", "::1") or request.url.hostname not in ("127.0.0.1", "localhost", "::1"):
        raise HTTPException(status_code=404, detail="No disponible.")
    codigo = None
    if TUNEL_URL["url"] and clave_api():
        datos = json.dumps({"u": TUNEL_URL["url"], "k": clave_api()}).encode()
        codigo = "urbin1." + base64.urlsafe_b64encode(datos).decode().rstrip("=")
    return {"session_id": ENGINE_SESSION_ID, "codigo": codigo, "tunnel_url": TUNEL_URL["url"], "clave": clave_api() or None,
            "pegar_en": "panel-admin.html > Código de conexión"}


@app.get("/api/ub-health")
@app.get("/api/v1/ub-health")
async def health_check():
    """Estado del motor de IA local."""
    limpiar_sesiones_expiradas()
    return {
        "status": "online",
        "backend": "UrbanBuild Local Engine",
        "device": DEVICE_NAME,
        # Compatibilidad: cuda_available es el estado del detector ONNX, no de Qwen (ese va en gpu/gpu_pct de /api/llm).
        "cuda_available": CUDA_AVAILABLE,
        "vision_gpu_available": CUDA_AVAILABLE,
        "vision_device": DEVICE_NAME,
        "vision_provider": PROVEEDOR,
        "cuda_device": CUDA_DEVICE,
        "provider": PROVEEDOR,
        "runtime": "onnxruntime",
        "llm_backend": "ollama",
        "vram_total_mb": VRAM_TOTAL_MB,
        "vector_store_configured": len(rag_chunks) > 0,
        "gis_sources_configured": True,
        "model_loaded": get_yolo_model() is not None,
        "llm_model": LLM_MODEL,
        "llm_context_tokens": LLM_NUM_CTX,
        "session_id": ENGINE_SESSION_ID,
        "live_sessions": len(live_sessions),
        "timestamp": time.time()
    }

@app.post("/api/ub-chat")
@app.post("/api/v1/ub-chat")
async def chat_endpoint(request: Request):
    """Consulta de asistencia territorial, movilidad y normativa con RAG local."""
    try:
        data = await request.json()
    except Exception:
        data = {}
    
    pregunta = str(data.get("pregunta") or data.get("prompt") or "Consulta normativa y de movilidad")
    session_id = resolver_session_id(request, data.get("session_id"))
    try:
        lat, lon = data.get("lat"), data.get("lon")
        gis = {}
        con_punto = lat not in (None, "") and lon not in (None, "")
        es_mapa = con_punto and respuestas.pregunta_de_predio(pregunta)
        texto = respuestas.norm(pregunta)
        es_dictamen = bool(re.search(r"\b(dictamen|ppdu|plan parcial)\b", texto)) and not re.search(r"\b(que (es|son|significa\w*)|cuesta|costo)\b", texto)
        if (es_mapa or es_dictamen) and not CUDA_AVAILABLE:
            return {"respuesta_texto": "CUDA no está conectado, así que no contesto sobre dictámenes, PPDU ni puntos del mapa. Conecta el motor CUDA y vuelve a preguntar.", "sin_cuda": True}
        if es_mapa:
            loop = asyncio.get_running_loop()
            gis = await loop.run_in_executor(None, respuestas.consultar_gis, lat, lon)
        return respuestas.responder_chat(corpus, pregunta, lat, lon, session_id, gis)
    except Exception as e:
        logger.error(f"Error generando respuesta de chat: {e}")
        raise HTTPException(status_code=500, detail="No se pudo generar la respuesta de la consulta.")

# ---- Modelo de lenguaje local (Ollama + Qwen3.5). Solo redacta; la evidencia la pone el RAG.
LLM_URL = os.environ.get("URBIN_LLM_URL_LOCAL", "http://127.0.0.1:11434").rstrip("/")
# Perfil equilibrado para laptop RTX 5050 (8 GB VRAM) y 16 GB RAM.
# Se puede cambiar sin editar el código con URBIN_LLM_MODEL.
LLM_MODEL = os.environ.get("URBIN_LLM_MODEL", "qwen3.5:9b-q4_K_M").strip()
LLM_NUM_CTX = max(2048, min(int(os.environ.get("URBIN_LLM_NUM_CTX", "4096")), 8192))
LLM_TEMPERATURE = float(os.environ.get("URBIN_LLM_TEMPERATURE", "0.2"))
LLM_KEEP_ALIVE = os.environ.get("URBIN_LLM_KEEP_ALIVE", "30m")
LLM_MAX_CHARS = 9000

def _llm_chat_sync(messages, max_tokens):
    import urllib.request
    cuerpo = json.dumps({
        "model": LLM_MODEL,
        "messages": messages,
        "stream": False,
        "think": False,          # prioriza respuestas directas y menor latencia
        "keep_alive": LLM_KEEP_ALIVE,  # conserva el modelo residente sin mantenerlo indefinidamente
        "options": {"temperature": LLM_TEMPERATURE, "num_ctx": LLM_NUM_CTX, "num_predict": max_tokens},
    }).encode("utf-8")
    req = urllib.request.Request(f"{LLM_URL}/api/chat", data=cuerpo, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=90) as r:
        resp = json.loads(r.read().decode("utf-8"))
    # Ollama cae a CPU sin avisar si no ve la GPU o no cabe el modelo: se mide cuánto está realmente en VRAM.
    resp["_gpu_pct"] = 0
    try:
        with urllib.request.urlopen(f"{LLM_URL}/api/ps", timeout=5) as p:
            for m in json.loads(p.read().decode("utf-8")).get("models", []):
                nombre_modelo = m.get("name") or m.get("model") or ""
                if nombre_modelo == LLM_MODEL:
                    total = float(m.get("size") or 0)
                    resp["_gpu_pct"] = round(100.0 * float(m.get("size_vram") or 0) / total) if total else 0
                    break
    except Exception as e:
        logger.warning(f"No se pudo consultar /api/ps de Ollama: {e}")
    return resp

@app.post("/api/llm")
@app.post("/api/v1/llm")
async def llm_endpoint(request: Request):
    """Redacta una respuesta con el LLM local. Por el túnel exige X-API-Key (middleware proteger_tunel)."""
    try:
        data = await request.json()
    except Exception:
        data = {}
    msgs = data.get("messages")
    if (not isinstance(msgs, list) or not msgs or len(msgs) > 4 or
            not all(isinstance(m, dict) and m.get("role") in ("system", "user") and isinstance(m.get("content"), str) for m in msgs) or
            sum(len(m["content"]) for m in msgs) > LLM_MAX_CHARS):
        raise HTTPException(status_code=400, detail="Mensajes no válidos.")
    try:
        max_tokens = max(50, min(int(data.get("max_tokens") or 450), 800))
    except Exception:
        max_tokens = 450
    try:
        loop = asyncio.get_running_loop()
        r = await loop.run_in_executor(None, _llm_chat_sync, msgs, max_tokens)
        texto = str((r.get("message") or {}).get("content") or "")
        gpu_pct = int(r.get("_gpu_pct") or 0)
        return {"texto": texto, "modelo": LLM_MODEL, "gpu": gpu_pct >= 90, "gpu_pct": gpu_pct}
    except Exception as e:
        logger.error(f"LLM local no disponible: {e}")
        raise HTTPException(status_code=503, detail=f"El modelo local no responde. Ejecuta 'ollama serve' y 'ollama pull {LLM_MODEL}'.")

@app.post("/api/ub-analizar")
@app.post("/api/v1/ub-analizar")
@app.post("/api/ub-analyze")
@app.post("/api/v1/ub-analyze")
async def analizar_endpoint(
    request: Request,
    archivo: Optional[UploadFile] = File(None),
    file: Optional[UploadFile] = File(None),
    image: Optional[UploadFile] = File(None),
    pregunta: Optional[str] = Form("Analizar escena vial"),
    prompt: Optional[str] = Form(None),
    session_id: Optional[str] = Form("default"),
    lat: Optional[float] = Form(None),
    lon: Optional[float] = Form(None)
):
    """Procesamiento de imagen/video o documento con la red neuronal."""
    upload = archivo or file or image
    consulta = prompt or pregunta or "Análisis de aforo y movilidad"
    session_id = resolver_session_id(request, session_id if session_id != "default" else "")
    
    if not upload:
        raise HTTPException(status_code=400, detail="No se recibió ningún archivo para analizar.")

    filename = upload.filename or "archivo.bin"
    contents = await upload.read()
    
    # Caso 1: Documento de texto o PDF
    if filename.lower().endswith((".pdf", ".txt", ".doc", ".docx")):
        return respuestas.texto_documento(corpus, filename, contents, consulta)

    # Caso 2: Video vial
    es_video = filename.lower().endswith((".mp4", ".avi", ".mov", ".webm", ".mkv")) or (upload.content_type and "video" in upload.content_type)
    if es_video:
        resultado_video = procesar_video_cuda(contents)
        conteo = resultado_video["conteo"]
        total = resultado_video["total"]
        img_anotada_b64 = resultado_video["annotated_base64"]
        grafico_b64 = generar_grafico_conteo_base64(conteo)
        duracion = resultado_video.get("duracion_seg", 0)
        
        analisis_texto, densidad = respuestas.texto_aforo(
            corpus, conteo, total, "video", DEVICE_NAME, filename, duracion, consulta)
        return {
            "respuesta_texto": analisis_texto,
            "media_base64": img_anotada_b64,
            "media_type": "video",
            "grafico_base64": grafico_b64,
            "conteo": conteo,
            "contexto_gis": {"lat": lat, "lon": lon, "sources": {}, "densidad": densidad},
            "datos_normativos": {"status": "video_procesado", "total_aforo": total}
        }

    # Caso 3: Imagen estática
    try:
        pil_img = Image.open(io.BytesIO(contents)).convert("RGB")
    except Exception as e:
        logger.error(f"Error abriendo imagen: {e}")
        raise HTTPException(status_code=400, detail="Formato de archivo no válido.")

    # Ejecución de la red neuronal
    resultado_vision = procesar_imagen_cuda(pil_img)
    conteo = resultado_vision["conteo"]
    total = resultado_vision["total"]
    img_anotada_b64 = resultado_vision["annotated_base64"]
    grafico_b64 = generar_grafico_conteo_base64(conteo)

    analisis_texto, densidad = respuestas.texto_aforo(
        corpus, conteo, total, "imagen", DEVICE_NAME, filename, 0, consulta)

    return {
        "respuesta_texto": analisis_texto,
        "media_base64": img_anotada_b64,
        "media_type": "image",
        "grafico_base64": grafico_b64,
        "conteo": conteo,
        "contexto_gis": {"lat": lat, "lon": lon, "sources": {}, "densidad": densidad},
        "datos_normativos": {"status": "imagen_procesada", "total_aforo": total}
    }

@app.post("/api/ub-live_frame")
@app.post("/api/v1/ub-live_frame")
async def live_frame_endpoint(request: Request):
    """Procesamiento de fotogramas de la cámara."""
    body = await request.body()
    if not body or len(body) < 100:
        return Response(status_code=400, content="Frame vacío")
    sesion_en_vivo(resolver_session_id(request, request.query_params.get("session_id")))["frames"] += 1
    
    try:
        img = Image.open(io.BytesIO(body)).convert("RGB")
    except Exception:
        return Response(status_code=400, content="Frame corrupto")

    model = get_yolo_model()
    if model is not None:
        try:
            # Inferencia a alta velocidad en GPU
            detecciones = model.detectar(img, conf=0.30)
            img = anotar_fotograma(img, detecciones, f"{PROVEEDOR}: {DEVICE_NAME[:18]}")
        except Exception as e:
            logger.error(f"Error procesando frame: {e}")

    out_buf = io.BytesIO()
    img.save(out_buf, format="JPEG", quality=70)
    return Response(content=out_buf.getvalue(), media_type="image/jpeg")

@app.post("/api/ub-live_reset")
@app.post("/api/v1/ub-live_reset")
async def live_reset_endpoint(request: Request, session_id: Optional[str] = None):
    """Resetea las estadísticas de la sesión de cámara en vivo (session_id en la consulta, el cuerpo JSON o X-Session-ID)."""
    if not session_id:
        try:
            session_id = (await request.json()).get("session_id")
        except Exception:
            session_id = None
    sid = resolver_session_id(request, session_id)
    # Elimina el estado anterior; el siguiente fotograma crea una sesión limpia.
    live_sessions.pop(sid, None)
    return {"status": "reset_completado", "session_id": sid, "invalidada": True}

@app.post("/api/ub-exportar_excel")
@app.post("/api/v1/ub-exportar_excel")
async def exportar_excel_endpoint(request: Request):
    """Generación y descarga de reporte Excel de aforo y movilidad urbana."""
    data = await request.json()
    conteo = data.get("conteo", {})
    lat = data.get("lat")
    lon = data.get("lon")

    wb = openpyxl.Workbook() if OPENPYXL_AVAILABLE else None
    if wb is None:
        raise HTTPException(status_code=500, detail="Módulo openpyxl no disponible.")

    ws = wb.active
    ws.title = "Aforo URBIN"
    
    # Estilos
    header_fill = PatternFill(start_color="1e293b", end_color="1e293b", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="ffffff")
    title_font = Font(name="Calibri", size=14, bold=True, color="0f172a")
    
    ws["A1"] = "REPORTE TÉCNICO DE AFORO Y MOVILIDAD URBANA"
    ws["A1"].font = title_font
    ws["A2"] = f"Generado por el motor de IA URBIN ({DEVICE_NAME}, {PROVEEDOR}) el {time.strftime('%Y-%m-%d %H:%M:%S')}"
    ws["A3"] = f"Ubicación Georreferenciada: Latitud {lat or 'N/A'}, Longitud {lon or 'N/A'}"
    
    ws["A5"] = "Categoría de Movilidad"
    ws["B5"] = "Conteo Registrado"
    ws["C5"] = "Porcentaje del Aforo"
    
    for col in ["A5", "B5", "C5"]:
        cell = ws[col]
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")
    
    total = sum(conteo.values()) or 1
    row = 6
    for k, v in conteo.items():
        ws.cell(row=row, column=1, value=respuestas.ETIQUETAS.get(k, k.replace("_", " ").capitalize()))
        ws.cell(row=row, column=2, value=v)
        pct = f"{(v / total) * 100:.1f}%"
        ws.cell(row=row, column=3, value=pct)
        row += 1
        
    ws.cell(row=row, column=1, value="TOTAL")
    ws.cell(row=row, column=1).font = Font(bold=True)
    ws.cell(row=row, column=2, value=sum(conteo.values()))
    ws.cell(row=row, column=2).font = Font(bold=True)
    ws.cell(row=row, column=3, value="100%")
    ws.cell(row=row, column=3).font = Font(bold=True)
    
    ws.column_dimensions["A"].width = 30
    ws.column_dimensions["B"].width = 20
    ws.column_dimensions["C"].width = 22

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    
    return Response(
        content=buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=URBIN_Reporte_Estadistico.xlsx"}
    )

# ================= SERVIDOR DE ARCHIVOS ESTÁTICOS Y FRONTEND =================

# ---- Página de arranque: un acceso a cada parte del sitio ----
WEB_LOCAL = {"base": ""}  # la web de Node (localhost:3000) si arrancó; vacío = todo desde el motor

# (nombre, qué hace, ruta, se sirve desde el motor con GPU)
ACCESOS = (
    ("Inicio", "Portada del sitio", "/index.html", False),
    ("Chat URBIN", "Preguntas sobre COS, CUS, SARE y el mapa", "/index.html?urbin=1", False),
    ("Video, imágenes y cámara", "Abre URBIN conectado directo a tu GPU", "/index.html?urbin=1", True),
    ("Normativa", "Reglamentos y leyes", "/normatividad.html", False),
    ("Biblioteca PDF", "Buscar dentro de los documentos", "/biblioteca.html", False),
    ("Estadísticas", "Cifras de movilidad", "/estadisticas.html", False),
    ("Recomendaciones", "Propuestas de movilidad", "/recomendaciones.html", False),
    ("Toma de decisiones", "Tablero de decisiones", "/toma-de-decisiones.html", False),
    ("Competencias", "Competencias académicas", "/competencias.html", False),
    ("Acceso administrativo", "Usuario, contraseña y panel de CUDA", "/login.html", False),
    ("Código de conexión", "Para pegarlo en el panel", "/conexion", True),
)


@app.get("/inicio")
async def inicio_local(request: Request):
    """Menú local que se abre al encender el motor. Solo desde este equipo."""
    cliente = request.client.host if request.client else ""
    if cliente not in ("127.0.0.1", "::1") or request.url.hostname not in ("127.0.0.1", "localhost", "::1"):
        raise HTTPException(status_code=404, detail="No disponible.")
    motor = str(request.base_url).rstrip("/")
    web = WEB_LOCAL["base"] or motor
    tarjetas = "".join(
        f'<a href="{(motor if en_motor else web) + ruta}"><strong>{nombre}</strong><span>{detalle}</span>'
        f'<small>{(motor if en_motor else web).split("//")[1] + ruta}</small></a>'
        for nombre, detalle, ruta, en_motor in ACCESOS)
    estado = "GPU lista para video e imágenes" if CUDA_AVAILABLE else "Sin GPU: video e imágenes no usarán aceleración"
    return HTMLResponse(f"""<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>UrbanBuild | Motor encendido</title>
<style>body{{margin:0;font-family:system-ui,sans-serif;background:#f4f4f5;color:#171717}}main{{max-width:900px;margin:0 auto;padding:32px 16px}}
h1{{margin:0}}h1 b{{color:#d7150e}}p{{color:#52525b}}nav{{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}}
a{{display:flex;flex-direction:column;gap:4px;padding:16px;background:#fff;border-top:4px solid #d7150e;border-radius:8px;text-decoration:none;color:inherit;box-shadow:0 1px 4px #0002}}
a:hover,a:focus-visible{{box-shadow:0 4px 14px #0003}}span{{font-size:14px;color:#52525b}}small{{font-size:12px;color:#d7150e;word-break:break-all}}</style></head>
<body><main><h1>Urban<b>Build</b></h1><p>{estado}. Elige a qué parte quieres ir.</p><nav>{tarjetas}</nav></main></body></html>""")


@app.get("/")
async def serve_root():
    """Sirve la portada principal index.html."""
    return FileResponse(BASE_DIR / "index.html")

@app.get("/{full_path:path}")
async def serve_static_or_html(full_path: str):
    """Sirve archivos estáticos y páginas HTML de UrbanBuild de forma autónoma."""
    if not full_path or full_path == "/":
        return FileResponse(BASE_DIR / "index.html")
    
    try:
        target = (BASE_DIR / full_path).resolve()
        target.relative_to(BASE_DIR)
    except Exception:
        raise HTTPException(status_code=403, detail="Acceso denegado")

    # Manejo de rutas sin extensión (ej: /normatividad -> normatividad.html)
    if not target.exists() and not target.suffix:
        html_candidate = target.with_suffix(".html")
        if html_candidate.exists():
            target = html_candidate

    if target.exists() and target.is_file():
        # Evitar servir código fuente, configuración y binarios internos
        rel_parts = {p.lower() for p in target.relative_to(BASE_DIR).parts}
        blocked_dirs = {"__pycache__", "lib", "functions", "tests", "node_modules", "dev", "api", "herramientas"}
        blocked_names = {
            ".env", ".urbin_key", ".urbin_env", "vercel.json", "package.json", "package-lock.json", ".vercelignore",
            "ub_cuda_ai_service.py", "ub-server.js", "ub-build.js", "ub-build-rag-index.js",
            "requirements.txt", "README.md", "GUIA_CUDA_Y_VERCEL.md", "_headers",
            "yolov8n.pt", "cloudflared.exe",
        }
        # En Windows los nombres no distinguen mayúsculas: se compara en minúsculas
        nombres = {n.lower() for n in blocked_names}
        extensiones = (".bat", ".cmd", ".ps1", ".py", ".pt", ".onnx", ".exe")
        if target.name.startswith(".") or target.name.lower() in nombres or (target.suffix.lower() in extensiones and target.name != "yolov8n.onnx") or rel_parts & blocked_dirs:
            raise HTTPException(status_code=403, detail="Acceso denegado")
        return FileResponse(target)

    raise HTTPException(status_code=404, detail="Archivo no encontrado")

get_yolo_model()  # carga el modelo al iniciar para mostrar el dispositivo

# ================= ARRANQUE ÚNICO: OLLAMA + QWEN3 + WEB =================
_PROCESOS_GESTIONADOS = []


def _http_json(url, payload=None, timeout=5):
    import urllib.request
    datos = None if payload is None else json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=datos, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _asegurar_herramientas_sistema():
    """Ollama y Node.js: si faltan en Windows, los instala con winget (URBIN_AUTO_WINGET=0 lo evita) y los agrega al PATH de este proceso."""
    import shutil
    import subprocess
    paquetes = (("ollama", "Ollama.Ollama", ["%LOCALAPPDATA%\\Programs\\Ollama"]),
                ("node", "OpenJS.NodeJS.LTS", ["%ProgramFiles%\\nodejs"]))
    for exe, winget_id, carpetas in paquetes:
        if shutil.which(exe):
            continue
        if not _ES_WINDOWS or os.environ.get("URBIN_AUTO_WINGET", "1").lower() in ("0", "false", "no") or not shutil.which("winget"):
            logger.warning(f"No se encontró {exe}; instálalo a mano ({'https://ollama.com/download' if exe == 'ollama' else 'https://nodejs.org/'}).")
            continue
        logger.info(f"Instalando {exe} con winget ({winget_id})...")
        try:
            subprocess.run(["winget", "install", "-e", "--id", winget_id, "--silent",
                            "--accept-package-agreements", "--accept-source-agreements"], timeout=1800)
        except Exception as e:
            logger.warning(f"winget no pudo instalar {exe}: {e}")
        for c in carpetas:  # el PATH de este proceso no se actualiza solo tras instalar
            c = os.path.expandvars(c)
            if os.path.isdir(c):
                os.environ["PATH"] = c + os.pathsep + os.environ.get("PATH", "")
        if not shutil.which(exe):
            logger.warning(f"{exe} quedó instalado pero este proceso no lo ve aún: cierra y vuelve a abrir esta ventana.")


def _abrir_navegador(url):
    """Abre la interfaz en el navegador (URBIN_OPEN_BROWSER=0 lo evita)."""
    if os.environ.get("URBIN_OPEN_BROWSER", "1").lower() in ("0", "false", "no"):
        return
    try:
        import webbrowser
        webbrowser.open(url)
    except Exception:
        pass


def _iniciar_ollama_y_qwen():
    """Inicia Ollama, descarga el modelo configurado si falta y lo precarga."""
    import shutil
    import subprocess
    import urllib.error

    try:
        _http_json(f"{LLM_URL}/api/tags", timeout=3)
        logger.info("Ollama ya está activo; se respetan las opciones con las que fue iniciado.")
    except Exception:
        ejecutable = shutil.which("ollama")
        if not ejecutable:
            logger.error("No se encontró Ollama. Instálalo desde https://ollama.com/download y vuelve a ejecutar. UrbanBuild podrá abrir con el motor RAG/reglas, pero Qwen no estará disponible.")
            return False
        logger.info("Iniciando el servicio Ollama (un modelo y una generación simultánea para cuidar la VRAM)...")
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0
        entorno_ollama = os.environ.copy()
        entorno_ollama.setdefault("OLLAMA_NUM_PARALLEL", "1")
        entorno_ollama.setdefault("OLLAMA_MAX_LOADED_MODELS", "1")
        entorno_ollama.setdefault("OLLAMA_KEEP_ALIVE", LLM_KEEP_ALIVE)
        proceso = subprocess.Popen([ejecutable, "serve"], cwd=str(BASE_DIR), env=entorno_ollama,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                   creationflags=flags)
        _PROCESOS_GESTIONADOS.append(proceso)
        for _ in range(45):
            try:
                _http_json(f"{LLM_URL}/api/tags", timeout=2)
                break
            except Exception:
                if proceso.poll() is not None:
                    logger.error("Ollama terminó inesperadamente al iniciar.")
                    return False
                time.sleep(1)
        else:
            logger.error("Ollama no respondió después de 45 segundos.")
            return False

    try:
        tags = _http_json(f"{LLM_URL}/api/tags", timeout=5).get("models", [])
        instalado = any(
            (m.get("name") or m.get("model") or "").split(":")[0] == LLM_MODEL.split(":")[0]
            and (m.get("name") or m.get("model") or "").split(":", 1)[-1] == LLM_MODEL.split(":", 1)[-1]
            for m in tags
        )
        if not instalado:
            if os.environ.get("URBIN_AUTO_PULL_MODEL", "1").lower() in ("0", "false", "no"):
                logger.warning(f"No está descargado {LLM_MODEL}; define URBIN_AUTO_PULL_MODEL=1 o ejecuta ollama pull {LLM_MODEL}.")
                return False
            logger.info(f"Descargando {LLM_MODEL}. La primera vez puede tardar y ocupar varios GB...")
            ejecutable = shutil.which("ollama")
            if not ejecutable:
                return False
            resultado = subprocess.run([ejecutable, "pull", LLM_MODEL], cwd=str(BASE_DIR), timeout=3600)
            if resultado.returncode != 0:
                logger.error(f"No se pudo descargar {LLM_MODEL}.")
                return False

        # Calienta el modelo y solicita que permanezca residente (30 minutos).
        logger.info(f"Precargando {LLM_MODEL} (contexto={LLM_NUM_CTX}, keep_alive={LLM_KEEP_ALIVE})...")
        _http_json(f"{LLM_URL}/api/generate", {
            "model": LLM_MODEL, "prompt": "Responde únicamente: listo", "stream": False,
            "keep_alive": LLM_KEEP_ALIVE, "think": False,
            "options": {"num_predict": 2, "num_ctx": LLM_NUM_CTX}
        }, timeout=600)
        estado = _http_json(f"{LLM_URL}/api/ps", timeout=5).get("models", [])
        modelo = next((m for m in estado if m.get("name") == LLM_MODEL or m.get("model") == LLM_MODEL), None)
        if modelo and modelo.get("size"):
            porcentaje = round(100 * float(modelo.get("size_vram") or 0) / float(modelo["size"]))
            if porcentaje >= 90:
                logger.info(f"Qwen listo: {LLM_MODEL}, {porcentaje}% en VRAM.")
            else:
                logger.warning(f"Qwen respondió, pero solo {porcentaje}% está en VRAM. Puede estar usando CPU parcialmente; revisa memoria disponible y controladores NVIDIA.")
        else:
            logger.warning("Qwen respondió, pero no se pudo confirmar su uso de VRAM mediante /api/ps.")
        return True
    except subprocess.TimeoutExpired:
        logger.error("La preparación de Qwen3 superó el tiempo máximo de espera.")
    except Exception as exc:
        logger.warning(f"No se pudo preparar Qwen3 automáticamente: {exc}")
    return False


def _iniciar_web_local():
    """Instala node_modules si faltan e inicia el frontend/API local en :3000."""
    import shutil
    import socket
    import subprocess
    import urllib.request

    if os.environ.get("URBIN_START_NODE", "1").lower() in ("0", "false", "no"):
        logger.info("Arranque del servidor Node desactivado por URBIN_START_NODE.")
        return False
    node = shutil.which("node")
    npm = shutil.which("npm")
    if not node or not npm:
        logger.warning("Node.js/npm no están instalados. La interfaz seguirá disponible en el puerto Python :8000.")
        return False
    port = int(os.environ.get("PORT", "3000"))
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=1):
            logger.info(f"Ya hay un servicio escuchando en el puerto {port}; no se inicia otro Node.")
            return True
    except OSError:
        pass

    if not (BASE_DIR / "node_modules").exists():
        logger.info("Instalando dependencias Node.js (npm install)...")
        resultado = subprocess.run([npm, "install", "--no-audit", "--no-fund"], cwd=str(BASE_DIR), timeout=900)
        if resultado.returncode != 0:
            logger.warning("npm install falló. Se servirá la web integrada desde Python en :8000.")
            return False

    entorno = os.environ.copy()
    entorno["PORT"] = str(port)
    # La API local de Node debe enviar las solicitudes LLM a este mismo motor Python.
    motor_local = f"http://127.0.0.1:{int(os.environ.get('CUDA_PORT', '8000'))}/api/v1"
    entorno["URBIN_API_BASE_URL"] = motor_local
    entorno["URBIN_LLM_URL"] = motor_local
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0
    proceso = subprocess.Popen([node, "ub-server.js"], cwd=str(BASE_DIR), env=entorno,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                               creationflags=flags)
    _PROCESOS_GESTIONADOS.append(proceso)
    for _ in range(15):
        if proceso.poll() is not None:
            logger.warning("El servidor Node terminó al iniciar; se usará el frontend Python :8000.")
            return False
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=2):
                logger.info(f"Frontend y API local listos en http://127.0.0.1:{port}")
                return True
        except Exception:
            time.sleep(1)
    logger.warning("Node no respondió a tiempo; revisa el puerto y ub-server.js.")
    return False


def _detener_procesos_gestionados():
    for proceso in reversed(_PROCESOS_GESTIONADOS):
        if proceso.poll() is None:
            try:
                proceso.terminate()
                proceso.wait(timeout=5)
            except Exception:
                try:
                    proceso.kill()
                except Exception:
                    pass


# ================= TÚNEL CLOUDFLARE + VERCEL (automático) =================
# URBIN_TUNNEL: "auto" (defecto) abre el túnel si encuentra cloudflared; "1" lo exige y avisa si falta; "0" lo apaga.
# URBIN_VERCEL_AUTO=0 evita que se actualicen las variables y se redespliegue en Vercel.
def _modo_tunel():
    m = os.environ.get("URBIN_TUNNEL", "auto").strip().lower()
    if m in ("0", "false", "no", "off"):
        return "0"
    return "1" if m in ("1", "true", "si", "yes") else "auto"


def _ejecutable_cloudflared():
    import shutil
    local = BASE_DIR / ("cloudflared.exe" if os.name == "nt" else "cloudflared")
    return str(local) if local.exists() else shutil.which("cloudflared")


_ES_WINDOWS = os.name == "nt"


def _asegurar_cloudflared():
    """Devuelve la ruta de cloudflared; en Windows lo descarga del repositorio oficial si falta (URBIN_AUTO_CLOUDFLARED=0 lo evita)."""
    cf = _ejecutable_cloudflared()
    if cf or os.environ.get("URBIN_AUTO_CLOUDFLARED", "1").lower() in ("0", "false", "no") or not _ES_WINDOWS:
        return cf
    import urllib.request
    destino = BASE_DIR / "cloudflared.exe"
    tmp = BASE_DIR / "cloudflared.exe.tmp"
    try:
        logger.info("Descargando cloudflared desde github.com/cloudflare/cloudflared (oficial)...")
        urllib.request.urlretrieve("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe", str(tmp))
        if tmp.stat().st_size < 10_000_000:
            raise RuntimeError("el archivo descargado es demasiado pequeño")
        tmp.replace(destino)
        logger.info("cloudflared descargado.")
        return str(destino)
    except Exception as e:
        logger.warning(f"No se pudo descargar cloudflared automáticamente ({e}). Descárgalo de https://github.com/cloudflare/cloudflared/releases y ponlo junto a este archivo.")
        try:
            tmp.unlink()
        except Exception:
            pass
        return None


def _preparar_vercel():
    """Instala el CLI de Vercel si falta, inicia sesión y enlaza esta carpeta al proyecto. Devuelve la ruta del CLI o None.
    Variables: URBIN_VERCEL_PROJECT (defecto parallax), URBIN_VERCEL_SCOPE (defecto urban-build), VERCEL_TOKEN (evita el login)."""
    import shutil
    import subprocess
    if os.environ.get("URBIN_VERCEL_AUTO", "1").lower() in ("0", "false", "no"):
        return None
    cwd = str(BASE_DIR)
    vercel = shutil.which("vercel")
    if not vercel:
        npm = shutil.which("npm")
        if not npm:
            logger.warning("No se encontró el CLI de Vercel ni npm; instala Node.js o configura las variables a mano.")
            return None
        logger.info("Instalando el CLI de Vercel (npm i -g vercel)...")
        r = subprocess.run([npm, "i", "-g", "vercel"], cwd=cwd, timeout=900)
        vercel = shutil.which("vercel")
        if not vercel and r.returncode == 0:  # el PATH de este proceso puede no incluir aún la carpeta global de npm
            prefijo = subprocess.run([npm, "prefix", "-g"], capture_output=True, text=True, cwd=cwd).stdout.strip()
            for c in (Path(prefijo) / "vercel.cmd", Path(prefijo) / "bin" / "vercel"):
                if c.exists():
                    vercel = str(c)
                    break
        if not vercel:
            logger.warning("No se pudo instalar el CLI de Vercel; configura las variables a mano.")
            return None
    if subprocess.run([vercel, "whoami"], capture_output=True, text=True, cwd=cwd, timeout=60).returncode != 0:
        logger.info("Falta iniciar sesión en Vercel: se abrirá el navegador (tienes 5 minutos para confirmar)...")
        subprocess.run([vercel, "login"], cwd=cwd, timeout=300)
        if subprocess.run([vercel, "whoami"], capture_output=True, text=True, cwd=cwd, timeout=60).returncode != 0:
            logger.warning("No se inició sesión en Vercel; configura las variables a mano.")
            return None
    # Se enlaza en cada arranque: un .vercel/ antiguo no debe publicar en otro proyecto.
    proyecto = os.environ.get("URBIN_VERCEL_PROJECT", "parallax").strip()
    equipo = os.environ.get("URBIN_VERCEL_SCOPE", "urban-build").strip()
    logger.info(f"Enlazando esta carpeta con el proyecto {proyecto} ({equipo}) de Vercel...")
    r = subprocess.run([vercel, "link", "--yes", "--project", proyecto, "--scope", equipo], cwd=cwd, timeout=180)
    if r.returncode != 0 or not (BASE_DIR / ".vercel" / "project.json").exists():
        logger.warning("No se pudo enlazar con Vercel; configura las variables a mano.")
        return None
    return vercel


def _asegurar_clave():
    """Devuelve la clave compartida Vercel -> túnel -> motor; la genera en .urbin_key si no existe."""
    import secrets
    clave = clave_api()
    if clave:
        return clave
    clave = secrets.token_hex(24)
    KEY_FILE.write_text(clave, encoding="utf-8")
    try:
        os.chmod(KEY_FILE, 0o600)
    except Exception:
        pass
    logger.info("Se generó una clave nueva en .urbin_key para proteger el túnel.")
    return clave


# ---- Variables del panel de administración (URBIN_ADMIN_CLAVE y MONGODB_URI) ----
# Se guardan en .urbin_env (formato NOMBRE=valor; no se sirve ni se sube a Vercel). Lo que ya esté en el entorno manda.
ENV_FILE = BASE_DIR / ".urbin_env"
VARIABLES_PANEL = ("URBIN_ADMIN_CLAVE", "MONGODB_URI")


def _leer_env_local():
    datos = {}
    try:
        for linea in ENV_FILE.read_text(encoding="utf-8").splitlines():
            linea = linea.strip()
            if linea and not linea.startswith("#") and "=" in linea:
                k, v = linea.split("=", 1)
                datos[k.strip()] = v.strip()
    except Exception:
        pass
    return datos


def _guardar_env_local(datos):
    ENV_FILE.write_text("# Variables locales de UrbanBuild (no compartir ni subir a Git/Vercel)\n" +
                        "".join(f"{k}={v}\n" for k, v in datos.items()), encoding="utf-8")
    try:
        os.chmod(ENV_FILE, 0o600)
    except Exception:
        pass


def _normalizar_mongo(texto, pedir_clave=None):
    """Acepta una cadena mongodb://... o srv completa, o el comando de mongosh ('mongosh "mongodb+srv://host/" --username usuario').
    Si falta la contraseña la pide con pedir_clave() y la codifica. Devuelve la cadena lista o None si no es de MongoDB."""
    from urllib.parse import quote, urlsplit
    m = re.search(r"mongodb(?:\+srv)?://[^\s\"']+", texto or "")
    if not m:
        return None
    uri = m.group(0)
    u = re.search(r"(?:--username|-u)[ =]+[\"']?([^\s\"']+)", texto)
    if "@" not in uri.split("//", 1)[1].split("/", 1)[0]:  # sin credenciales en la cadena
        usuario = u.group(1) if u else None
        clave = pedir_clave(usuario) if (usuario and pedir_clave) else None
        if not (usuario and clave):
            return None
        esquema, resto = uri.split("//", 1)
        uri = f"{esquema}//{quote(usuario, safe='')}:{quote(clave, safe='')}@{resto}"
    if "?" not in uri:
        uri = uri.rstrip("/") + "/?retryWrites=true&w=majority"
    return uri


def _preparar_variables_panel():
    """Carga URBIN_ADMIN_CLAVE y MONGODB_URI (entorno > .urbin_env). La clave de administración se genera si falta;
    MONGODB_URI se pide una vez por consola (Enter la omite) y queda guardada."""
    import secrets
    guardado = _leer_env_local()
    cambio = False
    for nombre in VARIABLES_PANEL:
        if os.environ.get(nombre, "").strip():
            continue
        if guardado.get(nombre):
            os.environ[nombre] = guardado[nombre]
    if not os.environ.get("URBIN_ADMIN_CLAVE", "").strip():
        guardado["URBIN_ADMIN_CLAVE"] = os.environ["URBIN_ADMIN_CLAVE"] = secrets.token_urlsafe(24)
        cambio = True
        logger.info("Se generó URBIN_ADMIN_CLAVE y se guardó en .urbin_env.")
    if not os.environ.get("MONGODB_URI", "").strip() and not guardado.get("URBIN_MONGO_OMITIDO"):
        try:
            if sys.stdin and sys.stdin.isatty():
                print("\nMONGODB_URI permite guardar la conexión del panel. Pega la cadena de Atlas (mongodb+srv://...) o el comando de mongosh.", flush=True)
                valor = input("Enter solo = omitir (no se volverá a preguntar): ").strip()
                import getpass
                uri = _normalizar_mongo(valor, lambda usr: getpass.getpass(f"Contraseña de {usr} (no se muestra): "))
                if uri:
                    guardado["MONGODB_URI"] = os.environ["MONGODB_URI"] = uri
                else:
                    if valor:
                        print("No parece una cadena de MongoDB; se omite.", flush=True)
                    guardado["URBIN_MONGO_OMITIDO"] = "1"
                cambio = True
        except Exception:
            pass
    if cambio:
        _guardar_env_local(guardado)


def _mostrar_conexion(url, clave):
    """Bloque final con lo que se pega en el panel de administración (Motor CUDA): dirección del túnel y clave."""
    linea = "=" * 66
    print(f"\n{linea}", flush=True)
    print(" CONEXIÓN DEL MOTOR (panel-admin > Motor CUDA)", flush=True)
    print(linea, flush=True)
    print(f" Sesión del motor : {ENGINE_SESSION_ID}", flush=True)
    print(f" Dirección (túnel): {url}", flush=True)
    print(f" Clave (.urbin_key): {clave}", flush=True)
    print(f" Archivo de clave : {KEY_FILE}", flush=True)
    print(f" Clave del panel  : {os.environ.get('URBIN_ADMIN_CLAVE', '(no definida)')}  (URBIN_ADMIN_CLAVE)", flush=True)
    print(f" MongoDB Atlas    : {'configurado (MONGODB_URI)' if os.environ.get('MONGODB_URI') else 'NO configurado: el panel solo podrá probar, no guardar'}", flush=True)
    print(" La dirección cambia en cada arranque; la clave se conserva.", flush=True)
    print(f"{linea}\n", flush=True)


def _peticion(url, clave=None, payload=None, timeout=8):
    import urllib.request
    cabeceras = {"Content-Type": "application/json"}
    if clave:
        cabeceras["X-API-Key"] = clave
    datos = None if payload is None else json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=datos, headers=cabeceras)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _flujo_tunel(port):
    """Abre el túnel, valida la ruta completa (incluido Qwen en GPU) y configura Vercel. Corre en un hilo."""
    import shutil
    import subprocess
    import threading
    try:
        modo = _modo_tunel()
        if modo == "0":
            logger.info("Túnel desactivado (URBIN_TUNNEL=0).")
            return
        cf = _asegurar_cloudflared()
        if not cf:
            (logger.warning if modo == "1" else logger.info)(
                "No se encontró cloudflared (cloudflared.exe junto a este archivo o en el PATH): "
                "el sitio publicado en Vercel no podrá usar tu GPU; el chat local sí.")
            return
        clave = _asegurar_clave()
        for _ in range(120):  # espera a que el motor local ya responda
            try:
                _peticion(f"http://127.0.0.1:{port}/api/ub-health", timeout=3)
                break
            except Exception:
                time.sleep(1)
        else:
            logger.warning("El motor local no respondió; no se abre el túnel.")
            return

        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0
        proc = subprocess.Popen([cf, "tunnel", "--url", f"http://127.0.0.1:{port}", "--no-autoupdate"],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                                encoding="utf-8", errors="replace", creationflags=flags)
        _PROCESOS_GESTIONADOS.append(proc)
        hallada = {"url": None}
        lista = threading.Event()

        def _leer():  # sigue leyendo para que la tubería no se llene
            for linea in proc.stdout:
                m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", linea)
                if m and not hallada["url"]:
                    hallada["url"] = m.group(0)
                    lista.set()
        threading.Thread(target=_leer, daemon=True).start()
        if not lista.wait(60):
            logger.warning("No se obtuvo la URL del túnel de Cloudflare.")
            return
        url = hallada["url"]
        TUNEL_URL["url"] = url
        api_base = f"{url}/api/v1"
        logger.info(f"Túnel creado: {url} (validando...)")

        valido = False
        for _ in range(25):
            try:
                _peticion(f"{url}/api/ub-health", clave, timeout=8)
                valido = True
                break
            except Exception:
                time.sleep(2)
        if not valido:
            logger.warning("El túnel aún no responde; puede tardar unos segundos más en propagarse.")

        try:
            t = _peticion(f"{api_base}/llm", clave, {"messages": [{"role": "user", "content": "Responde solo: listo"}],
                                                     "max_tokens": 20}, timeout=180)
            if t.get("gpu"):
                logger.info(f"Qwen OK por el túnel: {t.get('modelo')}, {t.get('gpu_pct')}% en GPU.")
            else:
                logger.warning(f"Qwen responde pero solo {t.get('gpu_pct')}% está en la GPU: en modo critico o estricto se tratará como sin CUDA.")
        except Exception as e:
            logger.warning(f"El LLM no respondió por el túnel ({e}). Sin él, el chat usará el motor de reglas.")

        vercel = _preparar_vercel()
        if vercel:
            logger.info("Actualizando variables en Vercel y redesplegando...")
            variables = [("URBIN_API_BASE_URL", api_base), ("PIMUS_API_KEY", clave)]
            variables += [(n, os.environ[n]) for n in VARIABLES_PANEL if os.environ.get(n, "").strip()]
            for nombre, valor in variables:
                subprocess.run([vercel, "env", "rm", nombre, "production", "-y"], cwd=str(BASE_DIR), capture_output=True, text=True)
                subprocess.run([vercel, "env", "add", nombre, "production"], cwd=str(BASE_DIR), input=valor, capture_output=True, text=True)
            r = subprocess.run([vercel, "deploy", "--prod", "--yes"], cwd=str(BASE_DIR), timeout=900)
            logger.info("Vercel redesplegado." if r.returncode == 0 else "Vercel devolvió un error al redesplegar; revisa la salida anterior.")
        else:
            print("\nConfigura estas variables en Vercel (Settings > Environment Variables > Production) y haz Redeploy:", flush=True)
            print(f"   URBIN_API_BASE_URL = {api_base}", flush=True)
            print(f"   PIMUS_API_KEY      = {clave}", flush=True)
            print(f"   URBIN_ADMIN_CLAVE  = {os.environ.get('URBIN_ADMIN_CLAVE', '')}", flush=True)
            if os.environ.get("MONGODB_URI"):
                print("   MONGODB_URI        = (la de tu .urbin_env)", flush=True)
            print("   (El arranque intenta instalar el CLI, iniciar sesión y enlazar solo; revisa los avisos anteriores.)\n", flush=True)
        _mostrar_conexion(url, clave)
    except Exception as e:
        logger.warning(f"No se pudo completar el túnel/Vercel: {e}")


if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("CUDA_PORT", 8000))
    # Por defecto solo este equipo. URBIN_HOST=0.0.0.0 lo abre a la red local.
    host = os.environ.get("URBIN_HOST", "").strip() or "127.0.0.1"
    print("\n=======================================================", flush=True)
    print(" URBANBUILD + URBIN | ARRANQUE AUTOMÁTICO", flush=True)
    print(f" Modelo LLM: {LLM_MODEL} | Contexto: {LLM_NUM_CTX} | Temperatura: {LLM_TEMPERATURE}", flush=True)
    print("=======================================================", flush=True)
    _preparar_variables_panel()  # antes de iniciar Node: el panel local usa URBIN_ADMIN_CLAVE y MONGODB_URI
    _asegurar_herramientas_sistema()
    _iniciar_ollama_y_qwen()
    web_lista = _iniciar_web_local()
    if web_lista:
        WEB_LOCAL["base"] = f"http://127.0.0.1:{int(os.environ.get('PORT', '3000'))}"
    print(f"\nMotor IA: http://127.0.0.1:{port}", flush=True)
    print(f"Interfaz:  http://127.0.0.1:{int(os.environ.get('PORT', '3000')) if web_lista else port}", flush=True)
    print(f"Sesión del motor: {ENGINE_SESSION_ID}", flush=True)
    print(f"Visión ONNX: {DEVICE_NAME} ({PROVEEDOR})", flush=True)
    print("El RAG normativo local se carga automáticamente al importar el servicio.", flush=True)
    if host not in ("127.0.0.1", "localhost"):
        print(f"AVISO: URBIN_HOST={host}; otros equipos de tu red pueden usar el motor sin clave.", flush=True)
    if _modo_tunel() != "0" and _ejecutable_cloudflared():
        _asegurar_clave()
    if not clave_api():
        print("AVISO: sin PIMUS_API_KEY ni .urbin_key; las peticiones por túnel se rechazarán.", flush=True)
    print("Deja esta ventana abierta mientras uses UrbanBuild. Ctrl+C detiene los servicios iniciados por este proceso.", flush=True)
    import threading
    threading.Thread(target=_flujo_tunel, args=(port,), daemon=True).start()  # túnel + Vercel, en segundo plano
    print(f"Menú:      http://127.0.0.1:{port}/inicio", flush=True)
    # El navegador se abre cuando el motor ya responde; si no, la página local saldría con error.
    threading.Timer(2.0, _abrir_navegador, args=(f"http://127.0.0.1:{port}/inicio",)).start()
    try:
        uvicorn.run(app, host=host, port=port)
    finally:
        _detener_procesos_gestionados()
