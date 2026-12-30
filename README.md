# UrbanBuild

Sitio de movilidad y normativa urbana. Detecta vehículos y personas en el navegador y responde sobre normativa con el asistente URBIN.

## Archivos

| Carpeta o archivo | Para qué sirve |
|---|---|
| `*.html` | Las 9 pantallas del sitio |
| `css/ub.css` | Tema y componentes de las páginas |
| `css/pag-*.css` | Estilos de cada página (CSS fijo) |
| `css/ub-portada.css` | Estilos propios del inicio y del visor URBIN |
| `js/ub-boot.js` | Modo oscuro y preferencias (carga primero) |
| `js/ub-comun.js` | Código compartido: texto limpio, memoria del chat, menú, pie y parallax |
| `js/ub-app.js` | Inicio: carrusel, mapa, chat, detección y QR |
| `js/ub-extras.js` | Extras que cargan después (accesibilidad, glosario, casos de uso) |
| `js/ub-qrcode-generator.js` | Librería del código QR |
| `api/[ruta].js` | Todas las rutas `/api/ub-*` |
| `lib/ub-servidor.js` | HTTP y límites, MongoDB Atlas y conexión con el LLM |
| `lib/ub-normativa.js` | Conversación de URBIN y motor de búsqueda normativa |
| `pdf/`, `rag/` | PDFs normativos y su índice de búsqueda |
| `vendor/`, `yolov8n.onnx` | Modelo de detección (lo usa el motor local con CUDA) |
| `textos/` | Texto de los planes municipales y del Programa Municipal de Desarrollo Urbano 2026; la compilación crea `rag/planes.json` |
| `ub-semantica.js` | Búsqueda semántica: aprende de los PDF y planes qué palabras se usan igual y genera `rag/semantica.json` |
| `ub-build.js` | Compilación: índice, copia a `public/` y minificado |
| `ub-server.js` | Servidor de vista local |
| `ub_*.py`, `iniciar_con_cuda.bat`, `herramientas/` | Motor local opcional (GPU y Qwen) |
| `tests/` | Pruebas |

## Uso local y pruebas

Requiere Node.js 20 o posterior.

```sh
npm install
npm run dev     # http://localhost:3000
npm test
```

Pruebas del motor de Python: `python -m pytest tests/test_session_conexion.py` (requiere pytest, httpx y las dependencias de `herramientas/requirements.txt`).

## Despliegue en Vercel

El sitio funciona completo en Vercel, sin motor externo ni variables obligatorias.

`npm run build` ejecuta `ub-build.js`: regenera `rag/index.json` desde `pdf/`, copia a `public/` lo que usa el navegador y minifica esa copia. Tus archivos originales no se minifican y `npm run build:rag` solo regenera el índice.

El índice `rag/` no se publica: las funciones usan su propia copia.

- **Video, imágenes y cámara:** ONNX Runtime. Con el motor CUDA conectado directamente (sitio abierto desde `ub_cuda_ai_service.py`) corren en la GPU; si no, en el navegador. Los puntos del mapa, el dictamen y el PPDU sí exigen CUDA.
- **Acceso:** `login.html` (usuario `URBIN_ADMIN_USUARIO`, por defecto `admin`; contraseña `URBIN_ADMIN_CLAVE`, 16 caracteres o más) y `panel-admin.html`, que pide el código de `http://127.0.0.1:8000/conexion`. La conexión vive en una cookie cifrada y termina al cerrar sesión.
- **Chat:** iconos al final para copiar y editar, botón para detener, y tocar una pregunta la contesta otra vez. Las preguntas vagas o ajenas a lo cargado no se contestan.
- **En Vercel:** chat normativo, zonificación (IMEPLAN y Guadalajara), análisis de aforo, lectura de documentos y Excel.

### Límite de solicitudes

El API limita por IP (20 consultas de chat por minuto), pero cada instancia cuenta por separado. Para un tope global, crea en **Vercel → proyecto → Firewall** una regla: ruta igual a `/api/ub-chat`, límite de 20 solicitudes por 60 segundos por IP, respuesta 429. Esta regla se configura en Vercel; no viaja con el código.

## Rutas

| Ruta | Qué hace |
|---|---|
| `GET /api/ub-health` | Solo indica si está en línea |
| `GET /api/ub-estadisticas` | Última semana publicada de cada fuente: IIEG (siniestros), MiBici (viajes), INEGI ETUP (tren y camiones troncales, mensual, copiado a mano en `api/[ruta].js`) y calidad del aire estimada (CAMS vía Open-Meteo, uso no comercial); no genera cifras de muestra |
| `GET /api/ub-buscar?q=` | Buscador de la lupa en los PDF normativos |
| `POST /api/ub-chat` | Chat normativo (`pregunta`, `lat`, `lon`, `previa`, `memoria`); devuelve `respuesta_texto`, `sugerencias` y `memoria` |
| `POST /api/ub-analizar` (alias `ub-analyze`) | Conteo en JSON, o un documento .pdf, .docx o .txt |
| `POST /api/ub-exportar_excel` | Excel del conteo |
| `GET`, `POST /api/ub-memoria` | Memoria opcional en Atlas |
| `POST /api/ub-motor` | Conecta el motor local desde el panel (requiere `X-Admin-Key`) |
| `POST /api/ub-live_reset` | En Vercel no hace nada; en el motor local reinicia la cámara |

Los documentos subidos se limitan a unos 4 MB.

## URBIN

Cada respuesta va en bloques cortos: "En pocas palabras", lo que más suele importar, una cita de la norma y una pregunta final. Con "más detalle" muestra criterios técnicos, todas las citas y datos del mapa. Las siglas se explican la primera vez.

También contesta qué planes de desarrollo urbano de Guadalajara están vigentes y qué significa cada clave de uso de suelo (H1, CS3, PRH). Al cambiar el oficio municipal, actualiza `respuestaPlanes` (`lib/ub-normativa.js`) y `ub_respuestas.py`.

Recuerda el proyecto, los m2, el municipio y los temas vistos; "olvida todo" lo borra. El modo simple y el técnico guardan su memoria por separado. Las imágenes y los videos no se guardan.

Para agregar un tema, dalo de alta en `TEMAS` y en `GUIA` (`lib/ub-normativa.js`) y verifica cada cifra en los PDF. Por ejemplo, la pendiente de rampa es 6 % en accesos a edificios (Art. 248) y 10 % en esquinas (Art. 249). Las respuestas no tienen validez oficial.

En la detección, una persona sobre bicicleta o moto cuenta como ciclista o motociclista, y con 4 o más elementos de una clase se muestra un glosario en lugar de texto sobre cada caja.

## Memoria en la nube (opcional)

En Vercel define `MONGODB_URI` y, si quieres, `MONGODB_DB` (por defecto `urbanbuild`), y vuelve a desplegar. El usuario de Atlas solo necesita `readWrite` en esa base, y la red debe permitir `0.0.0.0/0`. La memoria se borra a los 30 días sin uso.

## Motor local opcional (GPU y Qwen)

Perfil pensado para una laptop con RTX 5050 de 8 GB y 16 GB de RAM.

1. Instala Python 3.10 o posterior, Node.js 20 y Ollama.
2. Ejecuta `iniciar_con_cuda.bat` o `python ub_cuda_ai_service.py` y deja la ventana abierta.
3. Se abre `http://127.0.0.1:8000/inicio`, con un acceso a cada parte del sitio.

El script instala las dependencias, descarga el modelo y abre un túnel de Cloudflare. No toca Vercel ni vuelve a publicar el sitio.

### Conectar desde el panel

1. Una sola vez, define en Vercel `URBIN_ADMIN_CLAVE` (16 caracteres o más).
2. Inicia el motor y abre `http://127.0.0.1:8000/conexion` en tu equipo.
3. Entra por `login.html` y en `panel-admin.html` pega el **codigo**.

La dirección del túnel gratuito cambia en cada arranque. La clave del motor se guarda cifrada. No compartas `.urbin_key` ni `.urbin_env`.

### Cuánto depende de la GPU (`URBIN_CUDA_MODO`)

| Modo | Qué pasa |
|---|---|
| `critico` (por defecto) | Redacta con el LLM las respuestas normativas; si el motor conectado falla, usa las reglas y avisa. Sin motor conectado, usa las reglas sin aviso |
| `estricto` | Todo el chat exige el motor; sin él responde 503 |
| `opcional` | Usa el motor si está; si no, las reglas sin aviso |
| `off` | No usa el LLM |

El LLM se descarta si tarda más de 25 s, no corre en la GPU o escribe cifras que no están en la norma.

### Variables

| Variable | Dónde | Para qué |
|---|---|---|
| `URBIN_API_BASE_URL`, `PIMUS_API_KEY` | Vercel | Dirección y clave del motor |
| `URBIN_LLM=off` | Vercel | Apaga el LLM |
| `URBIN_LLM_URL`, `URBIN_LLM_TIMEOUT_MS` | Vercel | Otro origen y espera máxima |
| `URBIN_LLM_MODEL` | PC | Modelo (por defecto `qwen3.5:9b-q4_K_M`) |
| `URBIN_LLM_NUM_CTX`, `URBIN_LLM_TEMPERATURE` | PC | Contexto (4096) y temperatura (0.2) |
| `URBIN_TUNNEL` | PC | `0` apaga el túnel, `1` lo exige |
| `URBIN_ORIGINS` | PC | Otros dominios permitidos |
| `URBIN_HOST` | PC | `0.0.0.0` abre el equipo a la red local, sin clave |
| `URBIN_MAX_MB` | PC | Tamaño máximo por petición (50) |

Si `ollama ps` muestra menos de 90 % en GPU, baja `URBIN_LLM_NUM_CTX` a 2048 o usa `qwen3.5:4b-q4_K_M`. Para la detección con DirectML en Windows: `pip install onnxruntime-directml`.

Para regenerar `yolov8n.onnx`: `pip install ultralytics onnx onnxslim` y `yolo export model=yolov8n.pt format=onnx imgsz=640 opset=12 simplify=True`.

## Diseño

Colores de referencia de Hikvision: rojo `#D7150E` (acción principal), azul `#3157A1` (enlaces y secundarios) y cian `#00A7E2` (detalles). Tipografía Open Sans, botones en píldora y tarjetas con radio de 8px. Usa los tokens `--hik-*` de `css/ub.css`.

La portada tiene parallax con `data-parallax` y el carrusel se puede pausar; ambos respetan la preferencia de movimiento reducido.


### Respaldo web de URBIN (opcional)

El chat simple puede recurrir a OpenAI cuando la búsqueda documental local devuelve `sin_fundamento` o no encuentra el tema. Los dictámenes, PPDU y consultas ligadas a un predio no usan este respaldo: requieren el motor y la evidencia específica del visor.

Configura en Vercel, en **Settings → Environment Variables**:

- `OPENAI_API_KEY`: clave secreta de la API (solo servidor).
- `OPENAI_MODEL`: opcional; por defecto `gpt-6.2-sol`.
- `OPENAI_TIMEOUT_MS`: opcional; por defecto 22000.

La vista de prueba está en `/urbin-prueba.html`. No está enlazada desde la navegación pública y lleva `noindex`; aun así, la protección real depende de no compartir su URL. Sin `GEMINI_API_KEY`, URBIN conserva el comportamiento actual basado en reglas/RAG.

El respaldo restringe la búsqueda a dominios institucionales configurados en `lib/ub-gemini.js`. Las respuestas web se etiquetan como externas y muestran enlaces de origen. Las consultas usan Gemini con Google Search grounding y pueden generar cargos según la cuenta y el uso de Google AI.


### Respaldo web de URBIN con Gemini

El respaldo web usa Google Gemini (modelo predeterminado: `gemini-2.5-flash`) con Google Search grounding y restringe las fuentes aceptadas a dominios institucionales configurados en `lib/ub-gemini.js`. Configura `GEMINI_API_KEY` en Vercel para Preview y Production. Opcionalmente, define `GEMINI_MODEL` y `GEMINI_TIMEOUT_MS`. La clave permanece exclusivamente en el servidor; no la incluyas en el repositorio ni en el navegador. Si Gemini no devuelve texto y fuentes institucionales verificables, URBIN informa que no pudo verificar la respuesta.
