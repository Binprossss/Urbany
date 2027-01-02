const heroSlides = [
            { img: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1920&auto=format&fit=crop",
              eyebrow: "Sistema de Movilidad Inteligente", title: "Inteligencia Artificial para un Futuro Seguro",
              desc: "De los datos a mejores ciudades. Analizamos datos de demostración de movilidad urbana para generar recomendaciones de intervención basadas en normativa vigente.",
              cta: "Ver los cuatro módulos", href: "#modulos", label: "Ir a los cuatro módulos" },
            { img: "https://images.unsplash.com/photo-1519501025264-65ba15a82390?q=80&w=1920&auto=format&fit=crop",
              eyebrow: "Fase 1 · Estadísticas", title: "Conteo de movilidad por foto o video",
              desc: "Conteo de peatones y vehículos detectados en cada foto o video.",
              cta: "Ver Estadísticas", href: "estadisticas.html", label: "Ir a Estadísticas" },
            { img: "https://images.unsplash.com/photo-1573164713988-8665fc963095?q=80&w=1920&auto=format&fit=crop",
              eyebrow: "Fase 2 · Normativa", title: "Cruce con reglamentos vigentes",
              desc: "Cada hallazgo se contrasta con reglamentos y normativas municipales para sustentar la intervención.",
              cta: "Ver Documentos PDF", href: "normatividad.html", label: "Ir a Normativa" },
            { img: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=1920&auto=format&fit=crop",
              eyebrow: "Fase 3 · Recomendaciones", title: "Intervenciones con fundamento normativo",
              desc: "Guía de intervención visual y estructural lista para presentar a quienes toman decisiones.",
              cta: "Ver Reportes", href: "recomendaciones.html", label: "Ir a Recomendaciones" },
            { img: "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?q=80&w=1920&auto=format&fit=crop",
              eyebrow: "Fase 4 · Toma de Decisiones", title: "Prioriza tus proyectos",
              desc: "Panel ejecutivo para calificar proyectos y ordenarlos por puntos.",
              cta: "Acceder al Panel", href: "toma-de-decisiones.html", label: "Ir a Toma de Decisiones" },
            { img: "https://images.unsplash.com/photo-1519817650390-64a93db51149?q=80&w=1920&auto=format&fit=crop",
              eyebrow: "Asistente · URBIN IA", title: "Pregúntale a URBIN sobre tu ciudad",
              desc: "Consulta el mapa, analiza archivos y obtén respuestas sobre movilidad, normativa y recomendaciones con nuestro asistente de IA.",
              cta: "Abrir URBIN IA", action: "urbin", label: "Abrir el asistente URBIN IA" }
        ];
        const HERO_INTERVAL_MS = 5000;
        (function initHero() {
            const hero = document.getElementById('hero-section');
            if (!hero) return;
            const bg = document.getElementById('hero-bg');
            const textBox = document.getElementById('hero-text');
            const dotsBox = document.getElementById('hero-dot-buttons');
            const pauseButton = document.getElementById('hero-carousel-toggle');
            const motionPreference = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
            const el = {
                eyebrow: document.getElementById('hero-eyebrow'),
                title: document.getElementById('hero-title'),
                desc: document.getElementById('hero-desc'),
                cta: document.getElementById('hero-cta')
            };
            let current = 0, timer = null, paused = !!(motionPreference && motionPreference.matches);
            const layers = heroSlides.map((sl, i) => {
                const d = document.createElement('div');
                d.className = 'hero-bg-layer' + (i === 0 ? ' is-active' : '');
                d.style.backgroundImage = `url('${sl.img}')`;
                bg.appendChild(d);
                return d;
            });
            const dots = heroSlides.map((sl, i) => {
                const b = document.createElement('button');
                b.type = 'button';
                b.className = 'hero-dot' + (i === 0 ? ' is-active' : '');
                b.setAttribute('aria-label', `Ver slide ${i + 1} de ${heroSlides.length}: ${sl.cta}`);
                b.setAttribute('aria-current', i === 0 ? 'true' : 'false');
                b.addEventListener('click', (e) => { e.stopPropagation(); goTo(i); restart(); });
                b.addEventListener('keydown', (e) => e.stopPropagation());
                dotsBox.appendChild(b);
                return b;
            });
            function renderText(sl) {
                el.eyebrow.textContent = sl.eyebrow;
                el.title.textContent = sl.title;
                el.desc.textContent = sl.desc;
                el.cta.textContent = sl.cta;
                hero.setAttribute('aria-label', sl.label);
            }
            function goTo(i) {
                if (i === current) return;
                const previous = current;
                layers[previous].classList.remove('is-active');
                dots[previous].classList.remove('is-active');
                dots[previous].setAttribute('aria-current', 'false');
                current = i;
                layers[current].classList.add('is-active');
                dots[current].classList.add('is-active');
                dots[current].setAttribute('aria-current', 'true');
                textBox.style.opacity = '0';
                setTimeout(() => { renderText(heroSlides[current]); textBox.style.opacity = '1'; }, 300);
            }
            function next() { goTo((current + 1) % heroSlides.length); }
            function syncPauseButton() {
                if (!pauseButton) return;
                const label = paused ? 'Reanudar carrusel' : 'Pausar carrusel';
                pauseButton.setAttribute('aria-label', label);
                pauseButton.setAttribute('title', label);
                pauseButton.setAttribute('aria-pressed', String(paused));
                const text = pauseButton.querySelector('span');
                const icon = pauseButton.querySelector('i');
                if (text) text.textContent = paused ? 'Reanudar' : 'Pausar';
                if (icon) icon.className = paused ? 'fas fa-play' : 'fas fa-pause';
            }
            function restart() {
                clearInterval(timer);
                timer = null;
                if (!paused && !document.hidden) timer = setInterval(next, HERO_INTERVAL_MS);
            }
            if (pauseButton) {
                pauseButton.addEventListener('click', (e) => {
                    e.stopPropagation();
                    paused = !paused;
                    syncPauseButton();
                    restart();
                });
                pauseButton.addEventListener('keydown', (e) => e.stopPropagation());
            }
            if (motionPreference) {
                const handleMotionChange = (event) => {
                    paused = event.matches;
                    syncPauseButton();
                    restart();
                };
                if (motionPreference.addEventListener) motionPreference.addEventListener('change', handleMotionChange);
                else if (motionPreference.addListener) motionPreference.addListener(handleMotionChange);
            }
            document.addEventListener('visibilitychange', restart);
            function go() {
                const sl = heroSlides[current];
                if (sl.action === 'urbin') {
                    const modal = document.getElementById('olmosModalContainer');
                    if (modal && modal.classList.contains('hidden')) toggleOlmosModal();
                    return;
                }
                const href = sl.href;
                if (href.startsWith('#')) {
                    const t = document.querySelector(href);
                    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    history.replaceState(null, '', href);
                } else {
                    window.location.href = href;
                }
            }
            hero.addEventListener('click', go);
            hero.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') go();
                else if (e.key === 'ArrowRight') { next(); restart(); }
                else if (e.key === 'ArrowLeft') { goTo((current - 1 + heroSlides.length) % heroSlides.length); restart(); }
            });
            heroSlides.forEach(sl => { const im = new Image(); im.src = sl.img; });
            renderText(heroSlides[0]);
            syncPauseButton();
            restart();
        })();
        const searchIndex = [
            { title: "Inicio y asistente territorial", desc: "Mapa, consulta urbana, ubicación y análisis de archivos con el API.", url: "index.html", tags: "inicio mapa api urbanbuild consulta" },
            { title: "Estadísticas y análisis", desc: "Carga un archivo y consulta el resultado que devuelve el backend.", url: "estadisticas.html", tags: "estadisticas tráfico aforo video imagen conteo" },
            { title: "Normativa", desc: "Consulta fuentes disponibles a través del backend conectado.", url: "normatividad.html", tags: "normativa código urbano jalisco ley rag" },
            { title: "Recomendaciones", desc: "Pregunta al API sobre normativa y evidencia territorial disponible.", url: "recomendaciones.html", tags: "recomendaciones intervención vialidad rag" },
            { title: "Análisis para decisiones", desc: "Solicita análisis; no registra presupuestos ni autoriza obras.", url: "toma-de-decisiones.html", tags: "decisiones proyectos presupuesto" },
        ];
        function toggleSearchModal() {
            const m = document.getElementById('search-modal');
            m.classList.toggle('hidden');
            if(!m.classList.contains('hidden')) {
                document.getElementById('search-input').focus();
            } else {
                document.getElementById('search-input').value = '';
                document.getElementById('search-results').classList.add('hidden');
            }
        }
        function performSearch() {
            const q = document.getElementById('search-input').value.trim().toLowerCase();
            const resultsContainer = document.getElementById('search-results');
            const resultsList = document.getElementById('search-results-list');
            if(!q) {
                resultsContainer.classList.add('hidden');
                return;
            }
            resultsContainer.classList.remove('hidden');
            resultsList.replaceChildren();
            const results = searchIndex.filter(item =>
                item.title.toLowerCase().includes(q) ||
                item.desc.toLowerCase().includes(q) ||
                item.tags.toLowerCase().includes(q)
            );
            results.forEach(res => {
                const item = document.createElement('li');
                item.className = 'p-3 bg-gray-50 border border-gray-200 rounded hover:border-hikred transition';
                const link = document.createElement('a');
                link.href = res.url;
                link.className = 'block';
                const title = document.createElement('strong');
                title.className = 'text-sm text-gray-900';
                title.textContent = res.title;
                const description = document.createElement('p');
                description.className = 'text-xs text-gray-600 mt-1';
                description.textContent = res.desc;
                link.append(title, description);
                item.appendChild(link);
                resultsList.appendChild(item);
            });
        }
        const API_BASE = "/api";
        let sessionId = "session_" + Math.random().toString(36).substring(2, 9);
        try {
            sessionId = "session_" + Math.random().toString(36).substring(2, 12);
            localStorage.setItem("pimus_session", sessionId);
        } catch (_) {}
        if (window.UrbinMem && typeof UrbinMem.nuevaSesion === 'function') UrbinMem.nuevaSesion();
        let mapOlmos = null;
        let mapInitialized = false;
        let currentFile = null;
        let selectedLat = null;
        let selectedLng = null;
        let ubicacionSeleccionadaManualmente = false;
        let currentMarkerOlmos = null;
        let ultimoConteoGlobal = {};
        function toggleOlmosModal() {
            const modal = document.getElementById('olmosModalContainer');
            if (modal.classList.contains('hidden')) {
                modal.classList.remove('hidden');
                modal.classList.add('flex');
                document.documentElement.classList.add('urbin-open');
                setTimeout(() => { if (window.pedirNivelUrbin && !modal.classList.contains('hidden')) window.pedirNivelUrbin(); }, 200);
                setTimeout(() => {
                    if (!mapOlmos) { mapInitialized = !!initMapOlmos(); }
                    else { mapOlmos.invalidateSize(); }
                }, 300);
            } else {
                modal.classList.remove('flex');
                modal.classList.add('hidden');
                document.documentElement.classList.remove('urbin-open');
                quitarAccionSeleccion();
                window.getSelection()?.removeAllRanges();
            }
        }
        function cambiarTabMobile(tab) {
            const panelTools = document.getElementById('panel-tools');
            const panelChat = document.getElementById('panel-chat');
            const secMap = document.getElementById('section-map');
            const secUpload = document.getElementById('section-upload');
            const secWebcam = document.getElementById('section-webcam');
            const btnChat = document.getElementById('tab-btn-chat');
            const btnGis = document.getElementById('tab-btn-gis');
            const btnVision = document.getElementById('tab-btn-vision');
            [btnChat, btnGis, btnVision].forEach(b => {
                b.classList.remove('border-blue-500', 'text-white');
                b.classList.add('border-transparent');
            });
            if (tab === 'chat') {
                btnChat.classList.add('border-blue-500', 'text-white');
                panelChat.classList.remove('hidden');
                panelTools.classList.add('hidden');
            } else if (tab === 'gis') {
                btnGis.classList.add('border-blue-500', 'text-white');
                panelChat.classList.add('hidden');
                panelTools.classList.remove('hidden');
                secMap.classList.remove('hidden');
                secUpload.classList.add('hidden');
                secWebcam.classList.add('hidden');
                setTimeout(() => { if (mapOlmos) mapOlmos.invalidateSize(); else mapInitialized = !!initMapOlmos(); }, 200);
            } else if (tab === 'vision') {
                btnVision.classList.add('border-blue-500', 'text-white');
                panelChat.classList.add('hidden');
                panelTools.classList.remove('hidden');
                secMap.classList.add('hidden');
                secUpload.classList.remove('hidden');
                secWebcam.classList.remove('hidden');
            }
        }
        const CAPAS_WMS_EXTRA = [];
        let controlCapas = null;
        const IMEPLAN_WMS = 'https://geoserver2.imeplan.mx/geoserver/sigmetro/wms';
        let osmLayer = null;
        let googleSatelliteLayer = null;
        let cartoDarkLayer = null;
        let topoLayer = null;
        let sinMapaBase = null;
        let colorBordeMunicipios = '#2563eb';
        let colorRellenoMunicipios = '#facc15';
        let opacidadMunicipios = 0.12;
        const ESTILO_MUNICIPIO_SELECCIONADO = { color: '#1d4ed8', weight: 4, opacity: 1, fillColor: '#f59e0b', fillOpacity: 0.38 };
        let visorUrbanoWMS = null;
        const VISOR_PMDU = 'https://mapa.guadalajara.gob.mx/ConsultapublicaPMDU2026';
        const PMDU_WMS = 'https://mapa.guadalajara.gob.mx:8443/geoserver/ordenamiento/wms';
        const capaPmdu = (nombre) => L.tileLayer.wms(PMDU_WMS, { layers: 'ordenamiento:' + nombre, format: 'image/png', transparent: true, opacity: 0.65 });
        let imeplanZonifWMS = null;
        let imeplanMovilidadWMS = null;
        let capaZonificacionActiva = true;
        let capaMovilidadActiva = false;
        let capaBaseActual = 'calles';
        let mapaExpandido = false;
        let modoHerramienta = null; 
        let puntosAB = [];
        let marcadorA = null;
        let marcadorB = null;
        let lineaAB = null;
        let cajaBboxAB = null;
        let marcadorMidpointAB = null;
        let verticesPoligono = [];
        let marcadoresVertices = [];
        let poligonoFinal = null;
        let ultimaAreaPoligonoM2 = 0;
        let ultimoPerimetroM = 0;
        let bufferCirculo = null;
        let radioBufferMts = 0;
        const JAL_SUR_OESTE = [18.8800, -105.7200];
        const JAL_NOR_ESTE = [22.8000, -101.4800];
        function dentroDeJalisco(latlng) {
            return !!latlng &&
                latlng.lat >= JAL_SUR_OESTE[0] && latlng.lat <= JAL_NOR_ESTE[0] &&
                latlng.lng >= JAL_SUR_OESTE[1] && latlng.lng <= JAL_NOR_ESTE[1];
        }
        function avisoFueraDeJalisco() {
            if (typeof notificarUrbin === 'function') {
                notificarUrbin('Esa zona queda fuera de Guadalajara. La herramienta solo funciona dentro del municipio de Guadalajara.', 'fa-triangle-exclamation');
            } else {
                alert('Esa zona queda fuera de Guadalajara. La herramienta solo funciona dentro del municipio de Guadalajara.');
            }
        }
        async function cargarCapasPpdu() {
            try {
                const r = await fetch(`${IMEPLAN_WMS}?service=WMS&version=1.3.0&request=GetCapabilities`);
                if (!r.ok) throw new Error('HTTP ' + r.status);
                const xml = new DOMParser().parseFromString(await r.text(), 'text/xml');
                const capas = [...xml.getElementsByTagName('Layer')].map(l => {
                    const hijos = [...l.children];
                    const nombre = hijos.find(c => c.localName === 'Name')?.textContent?.trim();
                    const titulo = hijos.find(c => c.localName === 'Title')?.textContent?.trim();
                    return nombre ? { nombre, titulo: titulo || nombre } : null;
                }).filter(c => c && /ppdu|plan.?parcial/i.test(`${c.nombre} ${c.titulo}`)).slice(0, 15);
                if (!capas.length) return;
                capas.forEach(c => {
                    const layer = L.tileLayer.wms(IMEPLAN_WMS, { layers: c.nombre, format: 'image/png', transparent: true, opacity: 0.6 });
                    controlCapas.addOverlay(layer, `PPDU · ${c.titulo}`);
                    if (/guadalajara/i.test(c.nombre) && !mapOlmos.hasLayer(layer) && capas.length && !window.__ppduOn) { layer.addTo(mapOlmos); window.__ppduOn = true; }
                });
            } catch (_) {}
        }
        async function cargarCapasPmdu() {
            try {
                const r = await fetch(`${PMDU_WMS}?service=WMS&version=1.1.1&request=GetCapabilities`);
                if (!r.ok) return;
                const xml = new DOMParser().parseFromString(await r.text(), 'text/xml');
                const nombres = [...xml.getElementsByTagName('Layer')]
                    .map(l => [...l.children].find(c => c.localName === 'Name')?.textContent?.trim().replace(/^ordenamiento:/, ''))
                    .filter(n => n && /^E1-[B-D] /.test(n) && !/\d{8}$/.test(n));
                nombres.forEach(n => controlCapas.addOverlay(capaPmdu(n), `PMDU 2026 · ${n.slice(5)} (${n.slice(0, 4)})`));
            } catch (_) {}
        }
        function initMapOlmos() {
            const cont = document.getElementById('map');
            if (!cont) return false;
            if (mapOlmos) { mapOlmos.invalidateSize(); return true; }
            if (typeof L === 'undefined' || !L.map) {
                cont.innerHTML = '<div class="ub-mapa-sin-carga">No se pudo cargar el mapa. Revisa tu conexion y vuelve a abrir el asistente.</div>';
                return false;
            }
            if (cont._leaflet_id) { try { cont._leaflet_id = null; cont.innerHTML = ''; } catch (_) {} }
            const estilos = [];
            const capaMapbox = (estilo, libre) => {
                const capa = L.tileLayer(libre.url, { maxZoom: 20, maxNativeZoom: libre.zoom, subdomains: 'abc', attribution: libre.attribution });
                estilos.push({ capa, estilo, libre });
                return capa;
            };
            osmLayer = capaMapbox('streets-v12', { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', zoom: 19, attribution: '&copy; OpenStreetMap' });
            googleSatelliteLayer = capaMapbox('satellite-streets-v12', { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', zoom: 19, attribution: 'Esri World Imagery' });
            cartoDarkLayer = capaMapbox('dark-v11', { url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', zoom: 19, attribution: '&copy; OpenStreetMap &copy; CARTO' });
            topoLayer = capaMapbox('outdoors-v12', { url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', zoom: 17, attribution: '&copy; OpenTopoMap' });
            const ATRIBUCION_MAPBOX = '&copy; <a href="https://www.mapbox.com/about/maps/">Mapbox</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
            function ponerFuente(capa, url, opciones) {
                const visible = mapOlmos && mapOlmos.hasLayer(capa);
                if (visible) mapOlmos.attributionControl.removeAttribution(capa.options.attribution);
                Object.assign(capa.options, opciones);
                if (visible) mapOlmos.attributionControl.addAttribution(capa.options.attribution);
                capa.setUrl(url);
            }
            fetch('/api/ub-mapa').then(r => r.ok ? r.json() : null).then(d => {
                if (!d || !d.token) return;
                estilos.forEach(({ capa, estilo, libre }) => {
                    let fallos = 0, cargadas = 0, devuelta = false;
                    capa.on('tileload', () => { cargadas++; });
                    capa.on('tileerror', () => {
                        if (devuelta || cargadas > 0 || ++fallos < 4) return;
                        devuelta = true;
                        ponerFuente(capa, libre.url, { tileSize: 256, zoomOffset: 0, maxNativeZoom: libre.zoom, attribution: libre.attribution });
                    });
                    ponerFuente(capa, `https://api.mapbox.com/styles/v1/mapbox/${estilo}/tiles/512/{z}/{x}/{y}{r}?access_token=${encodeURIComponent(d.token)}`,
                        { tileSize: 512, zoomOffset: -1, maxNativeZoom: undefined, attribution: ATRIBUCION_MAPBOX });
                });
            }).catch(() => {});
            visorUrbanoWMS = capaPmdu('E3-Zonificación Primaria');
            const capaVialPmdu = capaPmdu('E1-A Sistema Vial');
            const capaAreasPmdu = capaPmdu('E2-Clasificación de áreas');
            imeplanZonifWMS = L.tileLayer.wms(IMEPLAN_WMS, {
                layers: 'Zonificaci\u00f3n primaria',
                format: 'image/png',
                transparent: true,
                opacity: 0.60
            });
            imeplanMovilidadWMS = L.tileLayer.wms(IMEPLAN_WMS, {
                layers: 'accesibilidad_peatonal',
                format: 'image/png',
                transparent: true,
                opacity: 0.65
            });
            try {
                mapOlmos = L.map(cont, {
                    center: [20.6766, -103.3472],
                    zoom: 15,
                    minZoom: 7,
                    maxBounds: L.latLngBounds(JAL_SUR_OESTE, JAL_NOR_ESTE).pad(0.05),
                    maxBoundsViscosity: 1.0,
                    layers: [osmLayer, visorUrbanoWMS],
                    zoomControl: true
                });
            } catch (e) {
                mapOlmos = null;
                return false;
            }
            try {
                sinMapaBase = L.layerGroup();
                controlCapas = L.control.layers(
                    {
                        'Calles (activar / desactivar)': osmLayer,
                        'Sin mapa base': sinMapaBase,
                        'Satélite (Mapbox)': googleSatelliteLayer,
                        'Oscuro (Mapbox)': cartoDarkLayer,
                        'Relieve (Mapbox)': topoLayer
                    },
                    {
                        'PMDU 2026 · Zonificación primaria (E3)': visorUrbanoWMS,
                        'PMDU 2026 · Clasificación de áreas (E2)': capaAreasPmdu,
                        'PMDU 2026 · Sistema vial (E1-A)': capaVialPmdu,
                        'Zonificación ZMG (IMEPLAN)': imeplanZonifWMS,
                        'Accesibilidad y Movilidad (IMEPLAN)': imeplanMovilidadWMS
                    },
                    { collapsed: true, position: 'topright' }
                ).addTo(mapOlmos);
                cargarCapasPpdu();
                cargarCapasPmdu();
            } catch (_) {}
            cargarMunicipiosSeleccionables();
            // Panel de personalización cartográfica: contornos y relleno municipal.
            const controlEstiloMapa = L.control({ position: 'bottomright' });
            controlEstiloMapa.onAdd = function () {
                const div = L.DomUtil.create('section', 'ub-map-style-control');
                div.setAttribute('aria-label', 'Personalizar colores de municipios');
                div.innerHTML = '<details><summary>🎨 Estilo del mapa</summary><div class="ub-map-style-body"><label>Contorno <input id="ub-map-border-color" type="color" value="#2563eb"></label><label>Relleno <input id="ub-map-fill-color" type="color" value="#facc15"></label><label>Intensidad <input id="ub-map-fill-opacity" type="range" min="0" max="55" value="12"></label><button type="button" id="ub-map-style-reset">Restablecer colores</button><p>Usa «Sin mapa base» en Capas para ocultar las calles.</p></div></details>';
                L.DomEvent.disableClickPropagation(div);
                L.DomEvent.disableScrollPropagation(div);
                return div;
            };
            controlEstiloMapa.addTo(mapOlmos);
            mapOlmos.whenReady(() => {
                const borde = document.getElementById('ub-map-border-color');
                const relleno = document.getElementById('ub-map-fill-color');
                const opacidad = document.getElementById('ub-map-fill-opacity');
                const aplicar = () => {
                    colorBordeMunicipios = borde.value;
                    colorRellenoMunicipios = relleno.value;
                    opacidadMunicipios = Number(opacidad.value) / 100;
                    if (capaMunicipiosSeleccionables) capaMunicipiosSeleccionables.setStyle(() => ({
                        color: colorBordeMunicipios, weight: 2.5, opacity: 0.95,
                        fillColor: colorRellenoMunicipios, fillOpacity: opacidadMunicipios
                    }));
                    if (municipioSeleccionado) municipioSeleccionado.setStyle({
                        ...ESTILO_MUNICIPIO_SELECCIONADO,
                        color: colorBordeMunicipios,
                        fillColor: colorRellenoMunicipios,
                        fillOpacity: Math.min(0.65, Math.max(0.28, opacidadMunicipios + 0.26))
                    }).bringToFront();
                };
                [borde, relleno, opacidad].forEach(el => el.addEventListener('input', aplicar));
                document.getElementById('ub-map-style-reset')?.addEventListener('click', () => {
                    borde.value = '#2563eb'; relleno.value = '#facc15'; opacidad.value = '12'; aplicar();
                });
            });
            // Geolocalización con permiso explícito del navegador.
            const controlUbicacion = L.control({ position: 'topleft' });
            controlUbicacion.onAdd = function () {
                const button = L.DomUtil.create('button', 'ub-map-locate-control');
                button.type = 'button'; button.title = 'Ir a mi ubicación'; button.setAttribute('aria-label', 'Ir a mi ubicación'); button.textContent = '◎';
                L.DomEvent.disableClickPropagation(button);
                L.DomEvent.on(button, 'click', () => mapOlmos.locate({ setView: true, maxZoom: 16, enableHighAccuracy: true }));
                return button;
            };
            controlUbicacion.addTo(mapOlmos);
            mapOlmos.on('locationfound', event => {
                if (currentMarkerOlmos) mapOlmos.removeLayer(currentMarkerOlmos);
                currentMarkerOlmos = L.marker(event.latlng).addTo(mapOlmos).bindPopup('Tu ubicación aproximada').openPopup();
                actualizarUbicacion(event.latlng);
            });
            mapOlmos.on('locationerror', () => { if (typeof notificarUrbin === 'function') notificarUrbin('No se pudo obtener tu ubicación. Revisa los permisos del navegador.', 'fa-location-crosshairs'); });
            mapOlmos.on('click', function (e) {
                if (!dentroDeJalisco(e.latlng)) { avisoFueraDeJalisco(); return; }
                if (modoHerramienta === 'ab') {
                    manejarClickAB(e.latlng);
                } else if (modoHerramienta === 'poly') {
                    manejarClickPoligono(e.latlng);
                } else {
                    actualizarUbicacion(e.latlng);
                }
            });
            // Buscador rápido: municipios locales primero; calles/colonias con consulta acotada y debounce.
            const controlBusquedaMapa = L.control({ position: 'topright' });
            controlBusquedaMapa.onAdd = function () {
                const box = L.DomUtil.create('div', 'ub-map-search');
                box.innerHTML = '<button type="button" class="ub-map-search-toggle" aria-label="Abrir buscador" title="Buscar">⌕</button><div class="ub-map-search-panel" hidden><input type="search" class="ub-map-search-input" placeholder="Municipio, colonia o calle…" autocomplete="off" enterkeyhint="search"><button type="button" class="ub-map-search-close" aria-label="Cerrar">×</button><div class="ub-map-search-results" role="listbox"></div></div>';
                L.DomEvent.disableClickPropagation(box);
                L.DomEvent.disableScrollPropagation(box);
                const toggle = box.querySelector('.ub-map-search-toggle');
                const panel = box.querySelector('.ub-map-search-panel');
                const input = box.querySelector('.ub-map-search-input');
                const results = box.querySelector('.ub-map-search-results');
                const close = () => { panel.hidden = true; toggle.hidden = false; input.value = ''; results.replaceChildren(); };
                toggle.addEventListener('click', () => { panel.hidden = false; toggle.hidden = true; input.focus(); });
                box.querySelector('.ub-map-search-close').addEventListener('click', close);
                const municipios = [
                    ['Guadalajara','guadalajara'],['Zapopan','zapopan'],['San Pedro Tlaquepaque','tlaquepaque'],
                    ['Tlajomulco de Zúñiga','tlajomulco'],['Tonalá','tonala'],['El Salto','elsalto'],
                    ['Juanacatlán','juanacatlan'],['Ixtlahuacán de los Membrillos','ixtlahuacan'],['Zapotlanejo','zapotlanejo']
                ];
                const normalizar = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
                let timer = null, controller = null, cache = new Map();
                const mostrar = (label, detail, action) => {
                    const item = document.createElement('button');
                    item.type = 'button'; item.className = 'ub-map-search-result';
                    const strong = document.createElement('strong'); strong.textContent = label;
                    const small = document.createElement('small'); small.textContent = detail || '';
                    item.append(strong, small); item.addEventListener('click', action); results.append(item);
                };
                const seleccionarFeature = feature => {
                    if (!capaMunicipiosSeleccionables) return false;
                    let encontrado = null;
                    capaMunicipiosSeleccionables.eachLayer(layer => {
                        const n = normalizar(layer.feature?.properties?.Nombre);
                        if (n === normalizar(feature[0]) || n.includes(normalizar(feature[0]))) encontrado = layer;
                    });
                    if (!encontrado) return false;
                    encontrado.fire('click', { originalEvent: null });
                    close(); return true;
                };
                const buscar = async query => {
                    const q = normalizar(query);
                    results.replaceChildren();
                    if (!q) return;
                    const locales = municipios.filter(m => normalizar(m[0]).includes(q) || normalizar(m[1]).includes(q));
                    const municipioExacto = municipios.find(m => q === normalizar(m[0]) || q === normalizar(m[1]));
                    locales.forEach(m => mostrar(m[0], 'Municipio metropolitano · seleccionar polígono', async () => {
                        // Espera a que termine de cargar el GeoJSON oficial antes de resolver la selección.
                        await cargarMunicipiosSeleccionables();
                        const aliases = [normalizar(m[0]), normalizar(m[1])];
                        let layerEncontrado = null;
                        if (capaMunicipiosSeleccionables) {
                            capaMunicipiosSeleccionables.eachLayer(layer => {
                                const props = layer.feature?.properties || {};
                                const nombres = [props.Nombre, props.nombre, props.NOMGEO, props.nom_mun, props.MUNICIPIO]
                                    .map(normalizar).filter(Boolean);
                                if (nombres.some(n => aliases.some(alias => n === alias || n.includes(alias) || alias.includes(n)))) {
                                    layerEncontrado = layer;
                                }
                            });
                        }
                        if (layerEncontrado) {
                            layerEncontrado.fire('click', { originalEvent: null });
                        } else {
                            // Fallback deliberado al centro municipal conocido; nunca usar el resultado de geocodificación.
                            centrarMunicipio(m[1]);
                            if (typeof notificarUrbin === 'function') notificarUrbin('No se pudo cargar el límite oficial; se centró el municipio.', 'fa-map-location-dot');
                        }
                        close();
                    }));
                    // Una coincidencia municipal exacta siempre se resuelve con el polígono/centro local.
                    // Evita que Nominatim devuelva una localidad homónima o un punto fuera del municipio.
                    if (municipioExacto) return;
                    if (q.length < 3) return;
                    if (controller) controller.abort();
                    controller = new AbortController();
                    const cacheKey = q;
                    let data = cache.get(cacheKey);
                    if (!data) {
                        try {
                            const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=mx&viewbox=' +
                                encodeURIComponent(JAL_SUR_OESTE[1]+','+JAL_NOR_ESTE[0]+','+JAL_NOR_ESTE[1]+','+JAL_SUR_OESTE[0]) +
                                '&bounded=1&limit=5&q=' + encodeURIComponent(query + ', Jalisco, México');
                            const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
                            if (!response.ok) throw new Error('HTTP ' + response.status);
                            data = await response.json(); cache.set(cacheKey, data);
                            if (cache.size > 60) cache.delete(cache.keys().next().value);
                        } catch (error) { if (error.name !== 'AbortError') console.warn('Buscador cartográfico:', error); return; }
                    }
                    if (!Array.isArray(data) || !data.length) {
                        if (!locales.length) mostrar('Sin resultados', 'Prueba con otra calle o colonia', () => {});
                        return;
                    }
                    data.forEach(place => mostrar(place.name || place.display_name.split(',')[0], place.display_name, () => {
                        const point = L.latLng(Number(place.lat), Number(place.lon));
                        if (!dentroDeJalisco(point)) { avisoFueraDeJalisco(); return; }
                        mapOlmos.setView(point, Math.max(15, mapOlmos.getZoom()), { animate: true });
                        actualizarUbicacion(point); close();
                    }));
                };
                input.addEventListener('input', () => {
                    clearTimeout(timer);
                    const value = input.value;
                    timer = setTimeout(() => buscar(value), 220);
                });
                input.addEventListener('keydown', event => {
                    if (event.key === 'Escape') close();
                    if (event.key === 'Enter') results.querySelector('.ub-map-search-result')?.click();
                });
                return box;
            };
            controlBusquedaMapa.addTo(mapOlmos);
            mapOlmos.on('layeradd layerremove', function () { if (window.programarBotonesEliminar) window.programarBotonesEliminar(); });
            const delBar = document.getElementById('map-delete-bar');
            if (delBar) {
                L.DomEvent.disableClickPropagation(delBar);
                L.DomEvent.disableScrollPropagation(delBar);
            }
            const toolsBar = document.querySelector('.map-tools-bar');
            if (toolsBar) {
                L.DomEvent.disableClickPropagation(toolsBar);
                L.DomEvent.disableScrollPropagation(toolsBar);
            }
            try {
                if (window.ResizeObserver) new ResizeObserver(() => { if (mapOlmos) mapOlmos.invalidateSize(); }).observe(cont);
            } catch (_) {}
            setTimeout(() => { if (mapOlmos) mapOlmos.invalidateSize(); }, 350);
            return true;
        }
        function cambiarCapaBase(tipo) {
            if (!mapOlmos) return;
            const btnCalles = document.getElementById('btn-layer-calles');
            const btnSat = document.getElementById('btn-layer-satelite');
            const btnOscuro = document.getElementById('btn-layer-oscuro');
            const btnRelieve = document.getElementById('btn-layer-relieve');
            const allBase = [osmLayer, googleSatelliteLayer, cartoDarkLayer, topoLayer];
            allBase.forEach(l => { if (l && mapOlmos.hasLayer(l)) mapOlmos.removeLayer(l); });
            const setBtn = (btn, activo) => {
                if (!btn) return;
                btn.className = activo ? "map-tool-btn active" : "map-tool-btn";
            };
            if (tipo === 'satelite') {
                if (googleSatelliteLayer) googleSatelliteLayer.addTo(mapOlmos);
                capaBaseActual = 'satelite';
            } else if (tipo === 'oscuro') {
                if (cartoDarkLayer) cartoDarkLayer.addTo(mapOlmos);
                capaBaseActual = 'oscuro';
            } else if (tipo === 'relieve') {
                if (topoLayer) topoLayer.addTo(mapOlmos);
                capaBaseActual = 'relieve';
            } else {
                if (osmLayer) osmLayer.addTo(mapOlmos);
                capaBaseActual = 'calles';
            }
            setBtn(btnCalles, capaBaseActual === 'calles');
            setBtn(btnSat, capaBaseActual === 'satelite');
            setBtn(btnOscuro, capaBaseActual === 'oscuro');
            setBtn(btnRelieve, capaBaseActual === 'relieve');
        }
        function toggleCapaZonificacion() {
            if (!mapOlmos) return;
            const btn = document.getElementById('btn-layer-zonif');
            const capasZonif = [visorUrbanoWMS, imeplanZonifWMS].filter(Boolean);
            if (capaZonificacionActiva) {
                capasZonif.forEach(l => { if (mapOlmos.hasLayer(l)) mapOlmos.removeLayer(l); });
                capaZonificacionActiva = false;
                if (btn) btn.className = "map-tool-btn";
            } else {
                capasZonif.forEach(l => { if (!mapOlmos.hasLayer(l)) l.addTo(mapOlmos); });
                capaZonificacionActiva = true;
                if (btn) btn.className = "map-tool-btn active";
            }
        }
        function toggleCapaMovilidad() {
            if (!mapOlmos || !imeplanMovilidadWMS) return;
            const btn = document.getElementById('btn-layer-movilidad');
            if (mapOlmos.hasLayer(imeplanMovilidadWMS)) {
                mapOlmos.removeLayer(imeplanMovilidadWMS);
                capaMovilidadActiva = false;
                if (btn) btn.className = "map-tool-btn text-slate-600 border-slate-200";
            } else {
                imeplanMovilidadWMS.addTo(mapOlmos);
                capaMovilidadActiva = true;
                if (btn) btn.className = "map-tool-btn text-emerald-700 bg-emerald-50 border-emerald-300 font-bold";
            }
        }
        function toggleLeyendaZonificacion() {
            const legend = document.getElementById('map-zonif-legend');
            if (legend) legend.classList.toggle('hidden');
        }
        function obtenerMiUbicacionGps() {
            if (!mapOlmos) return;
            if (!navigator.geolocation) {
                alert("Tu navegador no soporta geolocalización.");
                return;
            }
            const btn = document.getElementById('btn-gps-map');
            if (btn) btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin text-blue-600"></i> <span class="hidden sm:inline">Ubicando...</span>';
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    if (btn) btn.innerHTML = '<i class="fa-solid fa-crosshairs text-blue-600"></i> <span class="hidden sm:inline">Mi GPS</span>';
                    const lat = pos.coords.latitude;
                    const lng = pos.coords.longitude;
                    if (!dentroDeJalisco({ lat, lng })) {
                        avisoFueraDeJalisco();
                        return;
                    }
                    mapOlmos.flyTo([lat, lng], 16, { duration: 1.2 });
                    actualizarUbicacion({ lat, lng });
                    if (window.__gpsAccuracyCircle && mapOlmos.hasLayer(window.__gpsAccuracyCircle)) {
                        mapOlmos.removeLayer(window.__gpsAccuracyCircle);
                    }
                    if (pos.coords.accuracy) {
                        window.__gpsAccuracyCircle = L.circle([lat, lng], {
                            radius: pos.coords.accuracy,
                            color: '#3b82f6',
                            fillColor: '#60a5fa',
                            fillOpacity: 0.15,
                            weight: 1.5,
                            dashArray: '3, 3'
                        }).addTo(mapOlmos);
                    }
                    if (typeof notificarUrbin === 'function') {
                        notificarUrbin(`Ubicación GPS fijada (precisión: ±${Math.round(pos.coords.accuracy || 10)}m)`, 'fa-crosshairs');
                    }
                },
                (err) => {
                    if (btn) btn.innerHTML = '<i class="fa-solid fa-crosshairs text-blue-600"></i> <span class="hidden sm:inline">Mi GPS</span>';
                    const msg = err.code === 1 ? "Permiso de ubicación denegado por el navegador." : "No se pudo obtener la posición GPS.";
                    alert(msg);
                },
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
            );
        }
        function toggleExpandirMapa() {
            const wrap = document.getElementById('mapContainerWrap');
            const btn = document.getElementById('btn-expand-map');
            if (!wrap || !mapOlmos) return;
            mapaExpandido = !mapaExpandido;
            if (mapaExpandido) {
                wrap.classList.remove('h-[270px]', 'sm:h-[310px]', 'h-[290px]', 'sm:h-[340px]');
                wrap.classList.add('h-[520px]', 'sm:h-[580px]');
                if (btn) {
                    btn.innerHTML = '<i class="fa-solid fa-down-left-and-up-right-to-center text-xs text-blue-600"></i>';
                    btn.title = "Reducir tamaño del mapa";
                    btn.classList.add('bg-blue-50', 'border-blue-300');
                }
            } else {
                wrap.classList.remove('h-[520px]', 'sm:h-[580px]');
                wrap.classList.add('h-[290px]', 'sm:h-[340px]');
                if (btn) {
                    btn.innerHTML = '<i class="fa-solid fa-up-right-and-down-left-from-center text-xs text-slate-500"></i>';
                    btn.title = "Ampliar tamaño del mapa";
                    btn.classList.remove('bg-blue-50', 'border-blue-300');
                }
            }
            setTimeout(() => {
                if (mapOlmos) mapOlmos.invalidateSize();
            }, 300);
        }
        let capaMunicipiosSeleccionables = null;
        let municipioSeleccionado = null;
        async function cargarMunicipiosSeleccionables() {
            if (!mapOlmos || capaMunicipiosSeleccionables) return;
            const baseWfs = 'https://geoserver2.imeplan.mx/geoserver/sigmetro/ows';
            const solicitudes = [
                new URLSearchParams({ service: 'WFS', version: '2.0.0', request: 'GetFeature', typeNames: 'sigmetro:municipios_amg', count: '12', srsName: 'EPSG:4326', outputFormat: 'application/json' }),
                new URLSearchParams({ service: 'WFS', version: '1.1.0', request: 'GetFeature', typeName: 'sigmetro:municipios_amg', maxFeatures: '12', srsName: 'EPSG:4326', outputFormat: 'application/json' })
            ];
            let ultimoError = null;
            try {
                let geojson = null;
                for (const params of solicitudes) {
                    for (let intento = 0; intento < 2 && !geojson; intento++) {
                        const controller = new AbortController();
                        const timeout = setTimeout(() => controller.abort(), 15000);
                        try {
                            const response = await fetch(baseWfs + '?' + params.toString(), {
                                signal: controller.signal,
                                cache: 'no-store',
                                headers: { Accept: 'application/json, application/geo+json;q=0.9' }
                            });
                            if (!response.ok) throw new Error('WFS HTTP ' + response.status);
                            const data = await response.json();
                            if (!data || !Array.isArray(data.features)) throw new Error('El servicio WFS no devolvió un GeoJSON FeatureCollection.');
                            const features = data.features.filter(feature =>
                                feature && feature.geometry && feature.properties &&
                                String(feature.properties.Nombre || '').trim()
                            );
                            const nombres = new Set(features.map(feature =>
                                String(feature.properties.Nombre).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
                            ));
                            const esperados = ['guadalajara', 'zapopan', 'san pedro tlaquepaque', 'tonala', 'tlajomulco de zuniga', 'el salto', 'juanacatlan', 'ixtlahuacan de los membrillos', 'zapotlanejo'];
                            if (esperados.some(nombre => !nombres.has(nombre))) {
                                throw new Error('La capa municipal está incompleta: se esperaban los nueve municipios metropolitanos.');
                            }
                            geojson = { type: 'FeatureCollection', features };
                        } catch (error) {
                            ultimoError = error;
                            if (intento === 0) await new Promise(resolve => setTimeout(resolve, 700));
                        } finally {
                            clearTimeout(timeout);
                        }
                    }
                    if (geojson) break;
                }
                if (!geojson) throw ultimoError || new Error('No fue posible obtener los límites municipales.');
                capaMunicipiosSeleccionables = L.geoJSON(geojson, {
                    style: () => ({ color: colorBordeMunicipios, weight: 2.5, opacity: 0.95, fillColor: colorRellenoMunicipios, fillOpacity: opacidadMunicipios }),
                    onEachFeature: (feature, layer) => {
                        const nombre = String(feature.properties?.Nombre || 'Municipio').toLocaleLowerCase('es-MX').replace(/(^|\\s)\\S/g, letra => letra.toLocaleUpperCase('es-MX'));
                        layer.bindTooltip(nombre, { sticky: true, direction: 'center', className: 'ub-municipio-tooltip' });
                        layer.on('click', event => {
                            if (event.originalEvent) L.DomEvent.stopPropagation(event.originalEvent);

                            // Quita el resaltado anterior antes de aplicar el nuevo.
                            // Se restaura explícitamente el estilo base para evitar que un municipio
                            // previamente seleccionado conserve el relleno naranja.
                            if (municipioSeleccionado && municipioSeleccionado !== layer) {
                                municipioSeleccionado.setStyle({
                                    color: colorBordeMunicipios,
                                    weight: 2.5,
                                    opacity: 0.95,
                                    fillColor: colorRellenoMunicipios,
                                    fillOpacity: opacidadMunicipios
                                });
                            }

                            municipioSeleccionado = layer;
                            // Al elegir municipio, activa automáticamente el estilo temático naranja/amarillo
                            // y mantiene el contorno azul de selección por encima de las capas.
                            if (imeplanZonifWMS && !mapOlmos.hasLayer(imeplanZonifWMS)) imeplanZonifWMS.addTo(mapOlmos);
                            layer.setStyle({
                                ...ESTILO_MUNICIPIO_SELECCIONADO,
                                color: colorBordeMunicipios,
                                fillColor: '#f59e0b',
                                fillOpacity: Math.min(0.65, Math.max(0.28, opacidadMunicipios + 0.26))
                            });
                            layer.bringToFront();
                            const centro = layer.getBounds().getCenter();
                            mapOlmos.fitBounds(layer.getBounds(), { padding: [24, 24], maxZoom: 12, animate: true });
                            actualizarUbicacion(centro);
                            L.popup({ closeButton: true, autoPan: true }).setLatLng(centro).setContent('<strong>' + nombre + '</strong><br><span>Municipio seleccionado</span>').openOn(mapOlmos);
                        });
                    }
                }).addTo(mapOlmos);
                if (controlCapas) controlCapas.addOverlay(capaMunicipiosSeleccionables, 'Municipios de la ZMG');
                capaMunicipiosSeleccionables.bringToFront();
            } catch (error) {
                console.error('No se pudieron cargar los límites municipales seleccionables:', error);
                const avisoMunicipios = document.querySelector('.ub-municipio-ayuda');
                if (avisoMunicipios) avisoMunicipios.textContent = 'No se pudieron cargar los límites municipales. Comprueba tu conexión e inténtalo de nuevo.';
            }
        }
        function centrarMunicipio(muni) {
            if (!mapOlmos) return;
            const centros = {
                guadalajara: { coords: [20.6766, -103.3472], zoom: 15 },
                zapopan: { coords: [20.7223, -103.3928], zoom: 15 },
                tlaquepaque: { coords: [20.6402, -103.3129], zoom: 15 },
                tlajomulco: { coords: [20.4744, -103.4449], zoom: 14 },
                tonala: { coords: [20.6244, -103.2436], zoom: 15 },
                elsalto: { coords: [20.5186, -103.1812], zoom: 14 },
                juanacatlan: { coords: [20.5056, -103.1678], zoom: 15 },
                ixtlahuacan: { coords: [20.3842, -103.1936], zoom: 14 },
                zapotlanejo: { coords: [20.6231, -103.0678], zoom: 14 }
            };
            const target = centros[muni] || centros.guadalajara;
            mapOlmos.flyTo(target.coords, target.zoom, { duration: 1.2 });
            actualizarUbicacion({ lat: target.coords[0], lng: target.coords[1] });
        }
        function activarHerramientaAB() {
            const btn = document.getElementById('tool-btn-ab');
            const hud = document.getElementById('map-measurement-hud');
            if (modoHerramienta === 'ab') {
                modoHerramienta = null;
                btn?.classList.remove('active');
                hud?.classList.add('hidden');
                return;
            }
            limpiarMedicionAB();
            hud?.classList.remove('hud-radio');
            modoHerramienta = 'ab';
            document.getElementById('tool-btn-poly')?.classList.remove('active');
            btn?.classList.add('active');
            if (hud) {
                hud.classList.remove('hidden');
                document.getElementById('hud-icon').className = "fa-solid fa-ruler-horizontal text-amber-400";
                document.getElementById('hud-text').innerHTML = "Haz clic en el punto <strong>A</strong> en el mapa";
            }
        }
        function actualizarDibujoAB() {
            if (puntosAB.length !== 2) return;
            const pA = puntosAB[0];
            const pB = puntosAB[1];
            if (lineaAB) {
                lineaAB.setLatLngs([pA, pB]);
            } else {
                lineaAB = L.polyline([pA, pB], {
                    color: '#ea580c',
                    weight: 4,
                    opacity: 0.95
                }).addTo(mapOlmos);
            }
            const bounds = L.latLngBounds(pA, pB);
            if (cajaBboxAB) {
                cajaBboxAB.setBounds(bounds);
            } else {
                cajaBboxAB = L.rectangle(bounds, {
                    color: '#f59e0b',
                    weight: 1.5,
                    dashArray: '5, 5',
                    fill: true,
                    fillColor: '#f59e0b',
                    fillOpacity: 0.08
                }).addTo(mapOlmos);
            }
            const distM = mapOlmos.distance(pA, pB);
            const distStr = distM >= 1000 ? (distM / 1000).toFixed(2) + ' km' : distM.toFixed(1) + ' m';
            const midLat = (pA.lat + pB.lat) / 2;
            const midLng = (pA.lng + pB.lng) / 2;
            const midLatLng = L.latLng(midLat, midLng);
            const badgeHtml = `<div class="ab-midpoint-badge"><i class="fa-solid fa-arrows-left-right text-orange-400"></i> ${distStr}</div>`;
            const badgeIcon = L.divIcon({
                className: 'custom-pin-wrap',
                html: badgeHtml,
                iconSize: [64, 22],
                iconAnchor: [32, 11]
            });
            if (marcadorMidpointAB) {
                marcadorMidpointAB.setLatLng(midLatLng);
                marcadorMidpointAB.setIcon(badgeIcon);
            } else {
                marcadorMidpointAB = L.marker(midLatLng, { icon: badgeIcon, interactive: true }).addTo(mapOlmos);
            }
            let jerarquia = "Vía Local (ancho sugerido 12-14m)";
            if (distM > 1200) jerarquia = "Vía Arterial / Colectora Mayor (ancho 28-36m)";
            else if (distM > 500) jerarquia = "Vía Colectora (ancho 18-24m)";
            else if (distM > 250) jerarquia = "Vía Subcolectora (ancho 15-18m)";
            const hudText = document.getElementById('hud-text');
            if (hudText) {
                hudText.innerHTML = `Tramo A-B: <span class="hud-accent">${distStr}</span> | <span class="text-slate-300 text-[10px]">${jerarquia.split('(')[0].trim()}</span>`;
            }
            const popupAB = `
              <div class="ub-popup">
                <div class="ub-popup-titulo-tramo">
                  <i class="fa-solid fa-road"></i> Tramo Vial A-B
                </div>
                <div class="ub-popup-dato"><strong>Longitud lineal:</strong> <span class="ub-popup-azul">${distStr}</span></div>
                <div class="ub-popup-jerarquia"><strong>Jerarquía:</strong> ${jerarquia}</div>
                <div class="ub-popup-nota">
                  Arrastra los puntos <strong>A</strong> o <strong>B</strong> para reajustar el tramo vial.
                </div>
                <div class="ub-popup-botones">
                  <button class="ub-popup-btn-naranja" type="button" data-click="consultarTramoAB" data-args="${escapeHTML(JSON.stringify([distStr, jerarquia]))}"
                   >
                    Evaluar Vialidad
                  </button>
                  <button class="ub-popup-btn-gris" type="button" data-click="invertirPuntosAB"
                   >
                    Invertir A ⇄ B
                  </button>
                </div>
              </div>
            `;
            lineaAB.bindPopup(popupAB);
            marcadorMidpointAB.bindPopup(popupAB);
            window.__ultimaMedicionTexto = `Medición de tramo vial A-B: longitud ${distStr} entre (${pA.lat.toFixed(5)}, ${pA.lng.toFixed(5)}) y (${pB.lat.toFixed(5)}, ${pB.lng.toFixed(5)}). Jerarquía preliminar: ${jerarquia}. Evalúa compatibilidad con la Ley de Movilidad de Jalisco, capacidad vial, banquetas y ciclovía.`;
        }
        function manejarClickAB(latlng) {
            puntosAB.push(latlng);
            if (puntosAB.length === 1) {
                const iconA = L.divIcon({
                    className: 'custom-pin-wrap',
                    html: `<div class="marker-pin-ab">A</div>`,
                    iconSize: [24, 24],
                    iconAnchor: [12, 12]
                });
                marcadorA = L.marker(latlng, { icon: iconA, draggable: true }).addTo(mapOlmos);
                marcadorA.on('drag', (e) => {
                    puntosAB[0] = e.latlng;
                    if (puntosAB.length === 2) actualizarDibujoAB();
                });
                document.getElementById('hud-text').innerHTML = "Punto A fijado. Haz clic en el punto <strong>B</strong>";
            } else if (puntosAB.length === 2) {
                const iconB = L.divIcon({
                    className: 'custom-pin-wrap',
                    html: `<div class="marker-pin-ab pin-b">B</div>`,
                    iconSize: [24, 24],
                    iconAnchor: [12, 12]
                });
                marcadorB = L.marker(latlng, { icon: iconB, draggable: true }).addTo(mapOlmos);
                marcadorB.on('drag', (e) => {
                    puntosAB[1] = e.latlng;
                    actualizarDibujoAB();
                });
                actualizarDibujoAB();
                if (marcadorMidpointAB) marcadorMidpointAB.openPopup();
            } else {
                limpiarMedicionAB();
                manejarClickAB(latlng);
            }
        }
        function invertirPuntosAB() {
            if (puntosAB.length !== 2) return;
            const temp = puntosAB[0];
            puntosAB[0] = puntosAB[1];
            puntosAB[1] = temp;
            if (marcadorA) marcadorA.setLatLng(puntosAB[0]);
            if (marcadorB) marcadorB.setLatLng(puntosAB[1]);
            actualizarDibujoAB();
        }
        function consultarTramoAB(distStr, jerarquia) {
            if (puntosAB.length !== 2) return;
            const pA = puntosAB[0];
            const pB = puntosAB[1];
            const prompt = `Evaluación de Ingeniería Vial para tramo A-B (${distStr}) entre (${pA.lat.toFixed(5)}, ${pA.lng.toFixed(5)}) y (${pB.lat.toFixed(5)}, ${pB.lng.toFixed(5)}):\n` +
                `- Jerarquía preliminar: ${jerarquia}\n` +
                `- Requisitos de banquetas, arbolado y accesibilidad universal según Código Urbano Jalisco.\n` +
                `- Análisis de aforo vehicular, semaforización y factibilidad de ciclovía protegida.`;
            if (window.innerWidth < 768) cambiarTabMobile('chat');
            ejecutarEnvioConsulta(prompt, (pA.lat + pB.lat) / 2, (pA.lng + pB.lng) / 2);
        }
        window.cambiarCapaBase = cambiarCapaBase;
        window.toggleCapaZonificacion = toggleCapaZonificacion;
        window.toggleCapaMovilidad = toggleCapaMovilidad;
        window.toggleLeyendaZonificacion = toggleLeyendaZonificacion;
        window.obtenerMiUbicacionGps = obtenerMiUbicacionGps;
        window.toggleExpandirMapa = toggleExpandirMapa;
        window.centrarMunicipio = centrarMunicipio;
        window.invertirPuntosAB = invertirPuntosAB;
        window.consultarTramoAB = consultarTramoAB;

function limpiarMedicionAB() {
            if (marcadorA) { mapOlmos.removeLayer(marcadorA); marcadorA = null; }
            if (marcadorB) { mapOlmos.removeLayer(marcadorB); marcadorB = null; }
            if (lineaAB) { mapOlmos.removeLayer(lineaAB); lineaAB = null; }
            if (cajaBboxAB) { mapOlmos.removeLayer(cajaBboxAB); cajaBboxAB = null; }
            if (marcadorMidpointAB) { mapOlmos.removeLayer(marcadorMidpointAB); marcadorMidpointAB = null; }
            puntosAB = [];
            if (!modoHerramienta) { document.getElementById('map-measurement-hud')?.classList.add('hidden'); window.__ultimaMedicionTexto = null; }
        }
        function activarHerramientaPoligono() {
            const btn = document.getElementById('tool-btn-poly');
            const hud = document.getElementById('map-measurement-hud');
            const btnUndo = document.getElementById('tool-btn-undo-poly');
            const btnFin = document.getElementById('hud-btn-finalizar');
            if (modoHerramienta === 'poly') {
                modoHerramienta = null;
                btn?.classList.remove('active');
                hud?.classList.add('hidden');
                btnUndo?.classList.add('hidden');
                btnFin?.classList.add('hidden');
                return;
            }
            limpiarMedicionPoligono();
            hud?.classList.remove('hud-radio');
            modoHerramienta = 'poly';
            document.getElementById('tool-btn-ab')?.classList.remove('active');
            btn?.classList.add('active');
            btnUndo?.classList.remove('hidden');
            if (btnFin) btnFin.classList.remove('hidden');
            if (hud) {
                hud.classList.remove('hidden');
                document.getElementById('hud-icon').className = "fa-solid fa-draw-polygon text-cyan-400";
                document.getElementById('hud-text').innerHTML = "Haz clic en el mapa para situar vértices. Arrástralos para ajustar.";
            }
        }
        function actualizarGeometriaPoligono() {
            if (poligonoFinal && mapOlmos) {
                mapOlmos.removeLayer(poligonoFinal);
                poligonoFinal = null;
            }
            if (verticesPoligono.length >= 2) {
                poligonoFinal = L.polygon(verticesPoligono, {
                    color: '#00e5ff',
                    weight: 3,
                    dashArray: '6, 6',
                    fillColor: '#00e5ff',
                    fillOpacity: 0.28
                }).addTo(mapOlmos);
                let perim = 0;
                for (let i = 0; i < verticesPoligono.length; i++) {
                    const p1 = verticesPoligono[i];
                    const p2 = verticesPoligono[(i + 1) % verticesPoligono.length];
                    perim += mapOlmos.distance(p1, p2);
                }
                ultimoPerimetroM = perim;
                let areaM2 = calcularAreaPoligonoM2(verticesPoligono);
                ultimaAreaPoligonoM2 = areaM2;
                const areaStr = areaM2 >= 10000
                    ? `${areaM2.toFixed(1)} m² (${(areaM2 / 10000).toFixed(3)} ha)`
                    : `${areaM2.toFixed(1)} m²`;
                const hudText = document.getElementById('hud-text');
                if (hudText) {
                    hudText.innerHTML = `Polígono: <span class="hud-accent">${areaStr}</span> | Perímetro: ${perim.toFixed(1)} m (${verticesPoligono.length} vértices)`;
                }
                const inputSuperficie = document.getElementById('calc-superficie');
                if (inputSuperficie && areaM2 > 0) {
                    inputSuperficie.value = areaM2.toFixed(1);
                    calcularCosCus();
                }
                window.__ultimaMedicionTexto = `Predio delimitado por polígono (${verticesPoligono.length} vértices): Superficie de ${areaStr}, perímetro de ${perim.toFixed(1)} m. Emite dictamen de COS, CUS, restricciones frontales y giros compatibles según el Código Urbano de Jalisco.`;
                if (verticesPoligono.length >= 3) {
                    const bounds = poligonoFinal.getBounds();
                    const centroide = bounds.getCenter();
                    selectedLat = centroide.lat;
                    selectedLng = centroide.lng;
                    ubicacionSeleccionadaManualmente = true;
                    const displayCoords = document.getElementById('coordsDisplayText') || document.getElementById('coordsDisplayVal');
                    if (displayCoords) displayCoords.innerText = `${centroide.lat.toFixed(4)}, ${centroide.lng.toFixed(4)}`;
                    const popupContent = `
                      <div class="ub-popup-predio">
                        <div class="ub-popup-titulo-predio">
                          <i class="fa-solid fa-draw-polygon"></i> Predio Catastral Delimitado
                        </div>
                        <div class="ub-popup-medidas">
                          <div><strong>Superficie:</strong><br><span class="ub-popup-azul">${areaStr}</span></div>
                          <div><strong>Perímetro:</strong><br><span class="ub-popup-gris">${perim.toFixed(1)} m</span></div>
                        </div>
                        <div class="ub-popup-ayuda">
                          <i class="fa-solid fa-arrows-up-down-left-right text-[8.5px]"></i> Puedes arrastrar cualquier vértice numerado para calibrar el trazo.
                        </div>
                        <div class="ub-popup-botones-predio">
                          <button class="ub-popup-btn-rojo" type="button" data-click="consultarPoligonoPredio" data-args="[${areaM2.toFixed(1)}, ${perim.toFixed(1)}, ${verticesPoligono.length}, ${centroide.lat}, ${centroide.lng}]"
                           >
                            Dictamen
                          </button>
                          <button class="ub-popup-btn-pizarra" type="button" data-click="cargarAreaPoligonoEnCalc"
                           >
                            COS/CUS
                          </button>
                        </div>
                        <div class="ub-popup-pie">
                          <button class="ub-popup-enlace" type="button" data-click="copiarGeoJsonPoligono">
                            Copiar GeoJSON
                          </button>
                        </div>
                      </div>
                    `;
                    poligonoFinal.bindPopup(popupContent);
                }
            }
        }
        function deshacerUltimoVerticePoligono() {
            if (!verticesPoligono || verticesPoligono.length === 0) return;
            verticesPoligono.pop();
            const lastMarker = marcadoresVertices.pop();
            if (lastMarker && mapOlmos) mapOlmos.removeLayer(lastMarker);
            actualizarGeometriaPoligono();
            const hudText = document.getElementById('hud-text');
            if (verticesPoligono.length === 1) {
                if (hudText) hudText.innerHTML = "1 vértice fijado. Haz clic para el siguiente vértice.";
                ultimaAreaPoligonoM2 = 0;
                ultimoPerimetroM = 0;
            } else if (verticesPoligono.length === 0) {
                if (hudText) hudText.innerHTML = "Haz clic para agregar vértices al polígono";
                ultimaAreaPoligonoM2 = 0;
                ultimoPerimetroM = 0;
            }
        }
        function manejarClickPoligono(latlng) {
            const idx = verticesPoligono.length;
            verticesPoligono.push(latlng);
            const vertexIcon = L.divIcon({
                className: 'custom-pin-wrap',
                html: `<div class="marker-vertex-num">${idx + 1}</div>`,
                iconSize: [18, 18],
                iconAnchor: [9, 9]
            });
            const vMarker = L.marker(latlng, { icon: vertexIcon, draggable: true }).addTo(mapOlmos);
            vMarker.idx = idx;
            vMarker.on('drag', (e) => {
                verticesPoligono[vMarker.idx] = e.latlng;
                actualizarGeometriaPoligono();
            });
            vMarker.on('click', (e) => {
                if (vMarker.idx === 0 && verticesPoligono.length >= 3 && modoHerramienta === 'poly') {
                    L.DomEvent.stopPropagation(e);
                    finalizarPoligono();
                }
            });
            marcadoresVertices.push(vMarker);
            actualizarGeometriaPoligono();
            if (verticesPoligono.length >= 3 && poligonoFinal) {
                poligonoFinal.openPopup();
            }
        }
        function finalizarPoligono() {
            if (verticesPoligono.length < 3) return;
            modoHerramienta = null;
            document.getElementById('tool-btn-poly')?.classList.remove('active');
            document.getElementById('tool-btn-undo-poly')?.classList.add('hidden');
            document.getElementById('hud-btn-finalizar')?.classList.add('hidden');
            actualizarGeometriaPoligono();
            if (poligonoFinal) poligonoFinal.openPopup();
            if (typeof notificarUrbin === 'function') {
                const areaStr = ultimaAreaPoligonoM2 >= 10000
                    ? `${ultimaAreaPoligonoM2.toFixed(1)} m² (${(ultimaAreaPoligonoM2 / 10000).toFixed(3)} ha)`
                    : `${ultimaAreaPoligonoM2.toFixed(1)} m²`;
                notificarUrbin(`Polígono finalizado: ${areaStr} (${verticesPoligono.length} vértices)`, 'fa-draw-polygon');
            }
        }
        function copiarGeoJsonPoligono() {
            if (verticesPoligono.length < 3) return;
            const coords = verticesPoligono.map(p => [Number(p.lng.toFixed(6)), Number(p.lat.toFixed(6))]);
            coords.push(coords[0]);
            const geojson = {
                type: "Feature",
                geometry: {
                    type: "Polygon",
                    coordinates: [coords]
                },
                properties: {
                    area_m2: Number(ultimaAreaPoligonoM2.toFixed(2)),
                    perimetro_m: Number(ultimoPerimetroM.toFixed(2)),
                    vertices: verticesPoligono.length,
                    timestamp: new Date().toISOString()
                }
            };
            navigator.clipboard.writeText(JSON.stringify(geojson, null, 2))
                .then(() => {
                    if (typeof notificarUrbin === 'function') {
                        notificarUrbin("GeoJSON del predio copiado al portapapeles", "fa-clipboard-check");
                    } else {
                        alert("GeoJSON copiado");
                    }
                })
                .catch(() => alert("No se pudo copiar el GeoJSON"));
        }
        function consultarPoligonoPredio(superficie, perimetro, vertices, lat, lng) {
            selectedLat = lat;
            selectedLng = lng;
            const displayCoords = document.getElementById('coordsDisplayText') || document.getElementById('coordsDisplayVal');
            if (displayCoords) displayCoords.innerText = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
            const esMacro = superficie > 2500;
            const tipoDesc = esMacro ? `Polígono de intervención / macro-área urbana` : `Predio catastral delimitado por polígono`;
            const promptConsulta = `${tipoDesc} (${vertices} vértices) en (${lat.toFixed(5)}, ${lng.toFixed(5)}): ` +
                `Superficie de ${superficie} m², perímetro de ${perimetro} m. ` +
                `Emite dictamen de COS, CUS, áreas de donación municipal (Art. 210), restricciones frontales, estudios de impacto y giros compatibles según el Código Urbano de Jalisco.`;
            if (window.innerWidth < 768) cambiarTabMobile('chat');
            ejecutarEnvioConsulta(promptConsulta, lat, lng);
        }
        function calcularAreaPoligonoM2(latlngs) {
            if (latlngs.length < 3) return 0;
            const rad = Math.PI / 180;
            let area = 0;
            const earthRadius = 6378137;
            for (let i = 0; i < latlngs.length; i++) {
                const p1 = latlngs[i];
                const p2 = latlngs[(i + 1) % latlngs.length];
                area += (p2.lng - p1.lng) * rad * (2 + Math.sin(p1.lat * rad) + Math.sin(p2.lat * rad));
            }
            return Math.abs(area * earthRadius * earthRadius / 2.0);
        }
        function limpiarMedicionPoligono() {
            marcadoresVertices.forEach(m => mapOlmos.removeLayer(m));
            marcadoresVertices = [];
            if (poligonoFinal) { mapOlmos.removeLayer(poligonoFinal); poligonoFinal = null; }
            verticesPoligono = [];
            ultimaAreaPoligonoM2 = 0;
            ultimoPerimetroM = 0;
            document.getElementById('tool-btn-undo-poly')?.classList.add('hidden');
            if (modoHerramienta !== 'poly' && modoHerramienta !== 'ab') {
                document.getElementById('map-measurement-hud')?.classList.add('hidden');
                window.__ultimaMedicionTexto = null;
            }
            if (mapOlmos) mapOlmos.closePopup();
        }
        function limpiarPoligonoCompleto() {
            modoHerramienta = null;
            limpiarMedicionPoligono();
            document.getElementById('tool-btn-poly')?.classList.remove('active');
            document.getElementById('tool-btn-undo-poly')?.classList.add('hidden');
            document.getElementById('hud-btn-finalizar')?.classList.add('hidden');
            document.getElementById('map-measurement-hud')?.classList.add('hidden');
            window.__ultimaMedicionTexto = null;
            const supCalc = document.getElementById('calc-superficie');
            if (supCalc) { supCalc.value = '350'; if (typeof calcularCosCus === 'function') calcularCosCus(); }
        }
        window.limpiarPoligonoCompleto = limpiarPoligonoCompleto;
        function limpiarTodasMediciones() {
            limpiarMedicionAB();
            limpiarMedicionPoligono();
            limpiarBufferRadio();
            if (window.__gpsAccuracyCircle && mapOlmos && mapOlmos.hasLayer(window.__gpsAccuracyCircle)) {
                mapOlmos.removeLayer(window.__gpsAccuracyCircle);
                window.__gpsAccuracyCircle = null;
            }
            modoHerramienta = null;
            ubicacionSeleccionadaManualmente = false;
            selectedLat = null;
            selectedLng = null;
            document.getElementById('tool-btn-ab')?.classList.remove('active');
            document.getElementById('tool-btn-poly')?.classList.remove('active');
            document.getElementById('tool-btn-undo-poly')?.classList.add('hidden');
            document.getElementById('map-measurement-hud')?.classList.add('hidden');
        }
        function aplicarRadioBuffer(mts) {
            limpiarBufferRadio();
            if (!Number.isFinite(selectedLat) || !Number.isFinite(selectedLng)) {
                alert("Primero haz clic en el mapa para ubicar el centro del radio de influencia.");
                return;
            }
            if (![50, 100, 150, 300, 500].includes(mts)) return;
            if (!dentroDeJalisco({ lat: selectedLat, lng: selectedLng })) {
                avisoFueraDeJalisco();
                return;
            }
            radioBufferMts = mts;
            cerrarMenuBuffer();
            marcarRadioActivo(mts);
            if (mapOlmos) mapOlmos.closePopup();
            bufferCirculo = L.circle([selectedLat, selectedLng], {
                radius: mts,
                color: '#dc2626',
                weight: 2,
                fillColor: '#f87171',
                fillOpacity: 0.18
            }).addTo(mapOlmos);
            mapOlmos.fitBounds(bufferCirculo.getBounds(), { padding: [20, 20] });
            const hud = document.getElementById('map-measurement-hud');
            if (hud) {
                hud.classList.remove('hidden');
                document.getElementById('hud-icon').className = "fa-solid fa-bullseye text-red-400";
                hud.classList.add('hud-radio');
                document.getElementById('hud-text').innerHTML = `Radio de influencia: <span class="hud-accent">${mts} metros</span>`;
            }
            window.__ultimaMedicionTexto = `Análisis de radio de influencia de ${mts} metros alrededor del punto (${selectedLat.toFixed(5)}, ${selectedLng.toFixed(5)}). Indica la zonificación y usos de suelo, equipamiento, vialidades y movilidad, densidad y riesgos relevantes dentro de ese radio, con base en la normativa vigente de Jalisco y la ZMG.`;
        }
        function limpiarBufferRadio() {
            if (bufferCirculo) { mapOlmos.removeLayer(bufferCirculo); bufferCirculo = null; }
            if (radioBufferMts && !modoHerramienta && /^Análisis de radio de influencia/.test(window.__ultimaMedicionTexto || '')) {
                window.__ultimaMedicionTexto = null;
                document.getElementById('map-measurement-hud')?.classList.add('hidden');
            }
            radioBufferMts = 0;
            document.getElementById('map-measurement-hud')?.classList.remove('hud-radio');
            marcarRadioActivo(0);
            cerrarMenuBuffer();
        }
        function actualizarBotonesEliminar() {
            const hayRadio = !!bufferCirculo;
            const hayPoly = (verticesPoligono && verticesPoligono.length > 0) || !!poligonoFinal;
            const hayAB = (puntosAB && puntosAB.length > 0) || !!marcadorA || !!lineaAB;
            document.getElementById('btn-del-radio')?.classList.toggle('hidden', !hayRadio);
            document.getElementById('btn-del-poly')?.classList.toggle('hidden', !hayPoly);
            document.getElementById('btn-del-ab')?.classList.toggle('hidden', !hayAB);
        }
        let __delBarTimer = null;
        function programarBotonesEliminar() {
            clearTimeout(__delBarTimer);
            __delBarTimer = setTimeout(actualizarBotonesEliminar, 0);
        }
        function restaurarHudRadio() {
            const hud = document.getElementById('map-measurement-hud');
            if (!hud || !bufferCirculo || !radioBufferMts) return;
            hud.classList.remove('hidden');
            hud.classList.add('hud-radio');
            document.getElementById('hud-icon').className = "fa-solid fa-bullseye text-red-400";
            document.getElementById('hud-text').innerHTML = `Radio de influencia: <span class="hud-accent">${radioBufferMts} metros</span>`;
            window.__ultimaMedicionTexto = `Análisis de radio de influencia de ${radioBufferMts} metros alrededor del punto (${selectedLat.toFixed(5)}, ${selectedLng.toFixed(5)}). Indica la zonificación y usos de suelo, equipamiento, vialidades y movilidad, densidad y riesgos relevantes dentro de ese radio, con base en la normativa vigente de Jalisco y la ZMG.`;
        }
        function eliminarRadio() {
            limpiarBufferRadio();
            actualizarBotonesEliminar();
        }
        function eliminarPoligono() {
            limpiarPoligonoCompleto();
            restaurarHudRadio();
            actualizarBotonesEliminar();
        }
        function eliminarAB() {
            if (modoHerramienta === 'ab') {
                modoHerramienta = null;
                document.getElementById('tool-btn-ab')?.classList.remove('active');
            }
            limpiarMedicionAB();
            document.getElementById('map-measurement-hud')?.classList.add('hidden');
            restaurarHudRadio();
            actualizarBotonesEliminar();
        }
        window.eliminarRadio = eliminarRadio;
        window.eliminarPoligono = eliminarPoligono;
        window.eliminarAB = eliminarAB;
        window.programarBotonesEliminar = programarBotonesEliminar;
        function marcarRadioActivo(mts) {
            document.querySelectorAll('#buffer-menu-list [data-radio], .ub-chip[data-radio]').forEach(b => {
                b.classList.toggle('activo', Number(b.dataset.radio) === mts);
            });
            const lbl = document.getElementById('buffer-menu-label');
            if (lbl) lbl.textContent = mts ? `${mts} m` : 'Radio';
            const bb = document.getElementById('buffer-menu-btn');
            if (bb) { bb.classList.toggle('active', !!mts); bb.title = mts ? `Radio de influencia: ${mts} m` : 'Radio de influencia (solo Jalisco)'; }
        }
        function abrirCerrarMenu(idLista, idBtn, ev) {
            if (ev) ev.stopPropagation();
            const list = document.getElementById(idLista);
            const btn = document.getElementById(idBtn);
            if (!list) return;
            const abrir = list.classList.contains('hidden');
            cerrarMenuBuffer();
            list.classList.toggle('hidden', !abrir);
            if (btn) btn.setAttribute('aria-expanded', String(abrir));
        }
        function toggleMenuBuffer(ev) { abrirCerrarMenu('buffer-menu-list', 'buffer-menu-btn', ev); }
        function toggleMenuAreas(ev) { abrirCerrarMenu('areas-menu-list', 'areas-menu-btn', ev); }
        function cerrarMenuBuffer() {
            ['buffer-menu-list', 'areas-menu-list'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
            ['buffer-menu-btn', 'areas-menu-btn'].forEach(id => document.getElementById(id)?.setAttribute('aria-expanded', 'false'));
        }
        function sincronizarMenuAreas() {
            const ab = document.getElementById('tool-btn-ab')?.classList.contains('active');
            const poly = document.getElementById('tool-btn-poly')?.classList.contains('active');
            const lbl = document.getElementById('areas-menu-label');
            if (lbl) lbl.textContent = ab ? 'A-B' : (poly ? 'Polígono' : 'Medir');
            document.getElementById('areas-menu-btn')?.classList.toggle('active', !!(ab || poly));
        }
        (function observarHerramientasAreas() {
            const iniciar = () => {
                const obs = new MutationObserver(sincronizarMenuAreas);
                ['tool-btn-ab', 'tool-btn-poly'].forEach(id => {
                    const el = document.getElementById(id);
                    if (el) obs.observe(el, { attributes: true, attributeFilter: ['class'] });
                });
                sincronizarMenuAreas();
            };
            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
        })();
        document.addEventListener('click', (e) => {
            if (!e.target.closest || !e.target.closest('.buffer-menu')) cerrarMenuBuffer();
        });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarMenuBuffer(); });
        function copiarMedicionAlChat() {
            if (modoHerramienta === 'poly' && ultimaAreaPoligonoM2 > 0 && Number.isFinite(selectedLat) && Number.isFinite(selectedLng)) {
                consultarPoligonoPredio(ultimaAreaPoligonoM2, ultimoPerimetroM, verticesPoligono.length, selectedLat, selectedLng);
                return;
            }
            if (window.__ultimaMedicionTexto) {
                if (window.innerWidth < 768) cambiarTabMobile('chat');
                ejecutarEnvioConsulta(window.__ultimaMedicionTexto, selectedLat, selectedLng);
            }
        }
        function calcularCosCus() {
            const sup = parseFloat(document.getElementById('calc-superficie')?.value) || 0;
            const cos = parseFloat(document.getElementById('calc-cos')?.value) || 0.70;
            const cus = parseFloat(document.getElementById('calc-cus')?.value) || 2.10;
            const niveles = parseInt(document.getElementById('calc-niveles')?.value) || 4;
            const giro = document.getElementById('calc-giro')?.value || 'mixto';
            const esMacro = sup > 2500;
            const afectacionVial = esMacro ? (sup * 0.20) : 0;
            const donacionMun = esMacro ? (sup * 0.15) : 0;
            const supNeta = esMacro ? Math.max(0, sup - afectacionVial - donacionMun) : sup;
            const desplante = supNeta * cos;
            const construible = supNeta * cus;
            const areaLibre = supNeta * Math.max(0, (1 - cos));
            const cajones = Math.max(1, Math.round(construible / 90));
            const elDesplante = document.getElementById('res-desplante');
            const elConstruible = document.getElementById('res-construible');
            const elAreaLibre = document.getElementById('res-area-libre');
            const elCajones = document.getElementById('res-cajones');
            if (elDesplante) elDesplante.textContent = `${desplante.toFixed(2)} m²`;
            if (elConstruible) elConstruible.textContent = `${construible.toFixed(2)} m²`;
            if (elAreaLibre) elAreaLibre.textContent = `${areaLibre.toFixed(2)} m²`;
            if (elCajones) elCajones.textContent = `${cajones} cajones`;
            const repSup = document.getElementById('rep-superficie');
            const repCos = document.getElementById('rep-cos-norma');
            const repCus = document.getElementById('rep-cus-norma');
            const repDesp = document.getElementById('rep-desplante-val');
            const repCons = document.getElementById('rep-construible-val');
            const repLibre = document.getElementById('rep-area-libre-val');
            const repCaj = document.getElementById('rep-cajones-val');
            if (repSup) repSup.textContent = `${sup.toFixed(2)} m²` + (esMacro ? ` (Neta: ${supNeta.toFixed(2)} m²)` : '');
            if (repCos) repCos.textContent = `${cos.toFixed(2)} máx.`;
            if (repCus) repCus.textContent = `${cus.toFixed(2)} máx.`;
            if (repDesp) repDesp.textContent = `${desplante.toFixed(2)} m² desplante`;
            if (repCons) repCons.textContent = `${construible.toFixed(2)} m² total`;
            if (repLibre) repLibre.textContent = `${areaLibre.toFixed(2)} m²`;
            if (repCaj) repCaj.textContent = `${cajones} cajones`;
        }
        function cargarAreaPoligonoEnCalc() {
            if (ultimaAreaPoligonoM2 > 0) {
                document.getElementById('calc-superficie').value = ultimaAreaPoligonoM2.toFixed(1);
                calcularCosCus();
            } else {
                alert("Primero utiliza la herramienta 'Polígono' en el mapa para delimitar un predio.");
            }
        }
        function enviarCalculoAlChat() {
            const sup = parseFloat(document.getElementById('calc-superficie')?.value) || 350;
            const cos = document.getElementById('calc-cos')?.value || "0.70";
            const cus = document.getElementById('calc-cus')?.value || "2.10";
            const desplante = document.getElementById('res-desplante')?.textContent || "";
            const construible = document.getElementById('res-construible')?.textContent || "";
            const areaLibre = document.getElementById('res-area-libre')?.textContent || "";
            const cajones = document.getElementById('res-cajones')?.textContent || "";
            const giro = document.getElementById('calc-giro')?.value || "mixto";
            const esMacro = sup > 2500;
            const afectacionVial = esMacro ? (sup * 0.20) : 0;
            const donacionMun = esMacro ? (sup * 0.15) : 0;
            const supNeta = esMacro ? Math.max(0, sup - afectacionVial - donacionMun) : sup;
            let prompt = `Calculadora Urbanística COS/CUS para ${esMacro ? 'Polígono de Intervención / Macro-Área Urbana' : 'el predio'} en (${selectedLat?.toFixed(5) || 20.6668}, ${selectedLng?.toFixed(5) || -103.3868}):\n` +
                `- Superficie bruta: ${sup} m²\n`;
            if (esMacro) {
                prompt += `- Afectación estimada por vías públicas preexistentes (20%): ${afectacionVial.toFixed(2)} m²\n` +
                          `- Cesión municipal de donación / equipamiento (15%, Art. 210 Código Urbano Jalisco): ${donacionMun.toFixed(2)} m²\n` +
                          `- Superficie neta urbanizable calculada: ${supNeta.toFixed(2)} m²\n`;
            }
            prompt += `- COS permitido: ${cos} (Área desplante máx: ${desplante})\n` +
                `- CUS permitido: ${cus} (Superficie construible máx: ${construible})\n` +
                `- Área libre / permeable mín: ${areaLibre}\n` +
                `- Cajones de estacionamiento normativos: ${cajones}\n` +
                `- Giro proyectado: ${giro}\n` +
                `Indica compatibilidad de densidades y restricciones según Plan Parcial y Código Urbano de Jalisco.`;
            if (window.innerWidth < 768) cambiarTabMobile('chat');
            ejecutarEnvioConsulta(prompt, selectedLat, selectedLng);
        }
        function toggleBancoIndicadores() {
            const body = document.getElementById('banco-body-desplegable');
            const chevron = document.getElementById('banco-chevron-icon');
            if (!body) return;
            const isHidden = body.classList.toggle('hidden');
            if (chevron) {
                chevron.style.transform = isHidden ? 'rotate(0deg)' : 'rotate(180deg)';
            }
        }
        function toggleAcordeonBanco(id) {
            const el = document.getElementById(id);
            const chevron = document.getElementById('chevron-' + id);
            if (!el) return;
            const isHidden = el.classList.toggle('hidden');
            if (chevron) {
                chevron.style.transform = isHidden ? 'rotate(0deg)' : 'rotate(180deg)';
            }
        }
        function filtrarTemasBanco(query) {
            const q = query.toLowerCase().trim();
            const items = document.querySelectorAll('#banco-temas-list .banco-radio-item');
            items.forEach(it => {
                const text = it.textContent.toLowerCase();
                it.style.display = (!q || text.includes(q)) ? 'flex' : 'none';
            });
        }
        function filtrarArbolBanco() {
            const q = (document.getElementById('banco-search-text')?.value || '').toLowerCase().trim();
            const temaRadio = document.querySelector('input[name="banco_tema_radio"]:checked')?.value || 'all';
            const matchMode = document.querySelector('input[name="banco_word_match"]:checked')?.value || 'all';
            const items = document.querySelectorAll('#banco-categories-tree .banco-accordion-item');
            items.forEach(catItem => {
                const catType = catItem.getAttribute('data-cat');
                let catMatchesTheme = (temaRadio === 'all' || temaRadio === catType);
                const leaves = catItem.querySelectorAll('.inegi-tree-leaf');
                let visibleLeaves = 0;
                leaves.forEach(leaf => {
                    const text = leaf.textContent.toLowerCase();
                    let matchesText = true;
                    if (q) {
                        if (matchMode === 'exact') {
                            matchesText = text.includes(q);
                        } else if (matchMode === 'any') {
                            matchesText = q.split(/\s+/).some(w => text.includes(w));
                        } else {
                            matchesText = q.split(/\s+/).every(w => text.includes(w));
                        }
                    }
                    if (catMatchesTheme && matchesText) {
                        leaf.style.display = 'flex';
                        visibleLeaves++;
                    } else {
                        leaf.style.display = 'none';
                    }
                });
                if (visibleLeaves > 0) {
                    catItem.style.display = 'block';
                    if (q) {
                        const content = catItem.querySelector('.banco-accordion-content');
                        if (content) content.classList.remove('hidden');
                    }
                } else {
                    catItem.style.display = (q || temaRadio !== 'all') ? 'none' : 'block';
                }
            });
        }
        function limpiarFiltrosBanco() {
            const radiosTema = document.querySelectorAll('input[name="banco_tema_radio"]');
            if (radiosTema.length) radiosTema[0].checked = true;
            const radiosProg = document.querySelectorAll('input[name="banco_prog_radio"]');
            if (radiosProg.length) radiosProg[0].checked = true;
            const searchTema = document.getElementById('banco-tema-search');
            if (searchTema) searchTema.value = '';
            filtrarTemasBanco('');
            filtrarArbolBanco();
        }
        function limpiarTextoBusquedaBanco() {
            const inp = document.getElementById('banco-search-text');
            if (inp) inp.value = '';
            filtrarArbolBanco();
        }
        function deseleccionarTodoBanco() {
            document.querySelectorAll('.inegi-checkbox').forEach(cb => {
                cb.checked = false;
                const leaf = cb.closest('.inegi-tree-leaf');
                if (leaf) leaf.classList.remove('selected');
            });
            actualizarContadorInegi();
        }
        function limpiarSeleccionBanco() {
            deseleccionarTodoBanco();
        }
        function ordenarArbolBanco(crit) {
            const containers = document.querySelectorAll('.banco-accordion-content');
            containers.forEach(container => {
                const leaves = Array.from(container.querySelectorAll('.inegi-tree-leaf'));
                if (leaves.length > 1) {
                    leaves.sort((a, b) => {
                        const nameA = a.querySelector('span')?.textContent || '';
                        const nameB = b.querySelector('span')?.textContent || '';
                        const codeA = a.querySelector('input')?.value || '';
                        const codeB = b.querySelector('input')?.value || '';
                        if (crit === 'code') return codeA.localeCompare(codeB);
                        return nameA.localeCompare(nameB);
                    });
                    leaves.forEach(l => container.appendChild(l));
                }
            });
        }
        function onCheckboxInegiChange(checkbox) {
            const leaf = checkbox.closest('.inegi-tree-leaf');
            if (leaf) {
                if (checkbox.checked) {
                    leaf.classList.add('selected');
                } else {
                    leaf.classList.remove('selected');
                }
            }
            actualizarContadorInegi();
        }
        function actualizarContadorInegi() {
            const checked = document.querySelectorAll('.inegi-checkbox:checked');
            const badgeTop = document.getElementById('banco-badge-selected-count');
            const badgeTree = document.getElementById('banco-count-selected-badge');
            if (badgeTop) badgeTop.textContent = `${checked.length} seleccionados`;
            if (badgeTree) badgeTree.textContent = String(checked.length);
        }
        function actualizarFiltrosBanco() {
            const cob = document.getElementById('banco-cobertura-sel')?.value;
            const area = document.getElementById('banco-area-sel')?.value;
            if (area && area !== 'todas_areas') {
                const muniNames = {
                    '14039': 'guadalajara', '14120': 'zapopan', '14098': 'tlaquepaque',
                    '14097': 'tlajomulco', '14101': 'tonala', '14070': 'elsalto',
                    '14051': 'juanacatlan', '14044': 'ixtlahuacan', '14124': 'zapotlanejo'
                };
                if (muniNames[area]) centrarMunicipio(muniNames[area]);
            }
        }
        async function enviarAnalisisZonaBanco() {
            if (!Number.isFinite(selectedLat) || !Number.isFinite(selectedLng)) {
                alert("Primero haz clic en el mapa para seleccionar las coordenadas o dibuja un polígono.");
                return;
            }
            const checkedBoxes = Array.from(document.querySelectorAll('.inegi-checkbox:checked'));
            const listaIndicadores = checkedBoxes.map(cb => ({
                id: cb.value,
                nombre: cb.dataset.nombre || cb.value
            }));
            const btn = document.getElementById('btn-analizar-zona-banco');
            if (btn) btn.disabled = true;
            try {
                const nombresTexto = listaIndicadores.length > 0
                    ? listaIndicadores.map(i => `• ${i.nombre}`).join('\n')
                    : 'Población total, unidades económicas DENUE y densidad de vivienda censal';
                const prompt = `Emite un Dictamen Territorial Integral y Evaluación Normativa para las coordenadas (${selectedLat.toFixed(5)}, ${selectedLng.toFixed(5)}).\n` +
                    `Integra en el diagnóstico demográfico y urbano los siguientes indicadores seleccionados del Banco de Indicadores:\n${nombresTexto}\n` +
                    `Analiza compatibilidad de uso de suelo, zonificación primaria/secundaria, COS/CUS y accesibilidad urbana.`;
                if (window.innerWidth < 768) cambiarTabMobile('chat');
                ejecutarEnvioConsulta(prompt, selectedLat, selectedLng);
            } catch (err) {
                console.error('Error al preparar el dictamen:', err);
                alert('No se pudo preparar el dictamen. Intenta de nuevo.');
            } finally {
                if (btn) btn.disabled = false;
            }
        }
        window.deshacerUltimoVerticePoligono = deshacerUltimoVerticePoligono;
        window.activarHerramientaPoligono = activarHerramientaPoligono;
        window.finalizarPoligono = finalizarPoligono;
        window.copiarGeoJsonPoligono = copiarGeoJsonPoligono;
        window.limpiarMedicionPoligono = limpiarMedicionPoligono;
        window.limpiarTodasMediciones = limpiarTodasMediciones;
        window.aplicarRadioBuffer = aplicarRadioBuffer;
        window.limpiarBufferRadio = limpiarBufferRadio;
        window.toggleMenuBuffer = toggleMenuBuffer;
        window.toggleMenuAreas = toggleMenuAreas;
        window.cerrarMenuBuffer = cerrarMenuBuffer;
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (modoHerramienta === 'poly') {
                    if (verticesPoligono.length > 0) deshacerUltimoVerticePoligono();
                    else limpiarTodasMediciones();
                } else if (modoHerramienta === 'ab') {
                    limpiarMedicionAB();
                    modoHerramienta = null;
                    document.getElementById('tool-btn-ab')?.classList.remove('active');
                    document.getElementById('map-measurement-hud')?.classList.add('hidden');
                }
            } else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
                if (modoHerramienta === 'poly' && verticesPoligono.length > 0) {
                    e.preventDefault();
                    deshacerUltimoVerticePoligono();
                }
            }
        });

function cambiarSeccionPrincipal(sec) {
            setTimeout(() => { const g = document.getElementById('view-section-gis'); const oc = !!(g && g.classList.contains('hidden')); ['gis-layer-switch','gis-tools-row'].forEach(id => document.getElementById(id)?.classList.toggle('hidden', oc)); }, 0);
            const secGis = document.getElementById('view-section-gis');
            const secYolo = document.getElementById('view-section-yolo');
            const secCoscus = document.getElementById('view-section-coscus');
            const navGis = document.getElementById('nav-btn-gis');
            const navYolo = document.getElementById('nav-btn-yolo');
            const navCoscus = document.getElementById('nav-btn-coscus');
            const navBanco = document.getElementById('nav-btn-banco');
            const sideGis = document.getElementById('side-tab-gis');
            const sideYolo = document.getElementById('side-tab-yolo');
            const sideCoscus = document.getElementById('side-tab-coscus');
            [navGis, navYolo, navCoscus, navBanco].forEach(b => {
                if (b) { b.classList.remove('bg-blue-600', 'text-white', 'shadow-sm'); b.classList.add('text-slate-300'); }
            });
            [sideGis, sideYolo, sideCoscus].forEach(b => {
                if (b) { b.classList.remove('bg-white', 'text-blue-600', 'shadow-xs'); b.classList.add('text-slate-600'); }
            });
            if (sec === 'yolo') {
                secGis?.classList.add('hidden');
                secYolo?.classList.remove('hidden');
                secCoscus?.classList.add('hidden');
                navYolo?.classList.add('bg-blue-600', 'text-white', 'shadow-sm');
                sideYolo?.classList.add('bg-white', 'text-blue-600', 'shadow-xs');
            } else if (sec === 'coscus') {
                secGis?.classList.add('hidden');
                secYolo?.classList.add('hidden');
                secCoscus?.classList.remove('hidden');
                navCoscus?.classList.add('bg-blue-600', 'text-white', 'shadow-sm');
                sideCoscus?.classList.add('bg-white', 'text-blue-600', 'shadow-xs');
                calcularCosCus();
            } else if (sec === 'banco') {
                secGis?.classList.remove('hidden');
                secYolo?.classList.add('hidden');
                secCoscus?.classList.add('hidden');
                navBanco?.classList.add('bg-blue-600', 'text-white', 'shadow-sm');
                sideGis?.classList.add('bg-white', 'text-blue-600', 'shadow-xs');
                const body = document.getElementById('banco-body-desplegable');
                if (body && body.classList.contains('hidden')) toggleBancoIndicadores();
            } else {
                secGis?.classList.remove('hidden');
                secYolo?.classList.add('hidden');
                secCoscus?.classList.add('hidden');
                navGis?.classList.add('bg-blue-600', 'text-white', 'shadow-sm');
                sideGis?.classList.add('bg-white', 'text-blue-600', 'shadow-xs');
                setTimeout(() => mapOlmos?.invalidateSize(), 150);
            }
        }
        function abrirModalExportarReporte() {
            const fechaEl = document.getElementById('rep-fecha');
            const coordsEl = document.getElementById('rep-coords');
            const supEl = document.getElementById('rep-superficie');
            if (fechaEl) fechaEl.textContent = new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
            if (coordsEl) coordsEl.textContent = `${(selectedLat || 20.6766).toFixed(5)}, ${(selectedLng || -103.3472).toFixed(5)}`;
            if (supEl) supEl.textContent = `${(parseFloat(document.getElementById('calc-superficie')?.value) || 350).toFixed(2)} m²`;
            const checked = Array.from(document.querySelectorAll('.inegi-checkbox:checked'));
            const listEl = document.getElementById('rep-indicadores-list');
            if (listEl) {
                if (checked.length > 0) {
                    listEl.innerHTML = checked.map(c => `<div><i class="fa-solid fa-check text-blue-600 mr-1.5"></i> ${c.dataset.nombre || c.value}</div>`).join('');
                } else {
                    listEl.innerHTML = '<div>Ningún indicador demográfico específico seleccionado. Valores estándar censales de AGEB metropolitana aplicados.</div>';
                }
            }
            const ahora = new Date();
            const horaEl = document.getElementById('rep-hora');
            if (horaEl) horaEl.textContent = '· ' + ahora.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
            const folioEl = document.getElementById('rep-folio');
            if (folioEl) {
                const p2 = n => String(n).padStart(2, '0');
                folioEl.textContent = 'URB-ZMG-' + ahora.getFullYear() + p2(ahora.getMonth() + 1) + p2(ahora.getDate()) + '-' + p2(ahora.getHours()) + p2(ahora.getMinutes()) + p2(ahora.getSeconds());
            }
            const giroSel = document.getElementById('calc-giro');
            const giroEl = document.getElementById('rep-giro');
            if (giroEl && giroSel && giroSel.selectedOptions && giroSel.selectedOptions[0]) giroEl.textContent = giroSel.selectedOptions[0].textContent.trim();
            const nivEl = document.getElementById('rep-niveles');
            if (nivEl) nivEl.textContent = (parseInt(document.getElementById('calc-niveles')?.value) || 4);
            const secWrap = document.getElementById('rep-seccion-wrap');
            const secEl = document.getElementById('rep-seccion');
            const secActual = document.querySelector('#sec-more .sec-cur');
            if (secWrap && secEl && secActual && secActual.textContent.trim()) {
                secEl.textContent = secActual.textContent.trim();
                secWrap.classList.remove('hidden');
            }
            calcularCosCus();
            const modal = document.getElementById('modal-export-dictamen');
            if (modal) {
                modal.classList.remove('hidden');
                modal.classList.add('flex');
            }
        }
        function cerrarModalExportarReporte() {
            const modal = document.getElementById('modal-export-dictamen');
            if (modal) {
                modal.classList.remove('flex');
                modal.classList.add('hidden');
            }
        }
        function toggleFullscreenModal() {
            const container = document.querySelector('#olmosModalContainer > div');
            if (container) {
                container.classList.toggle('max-w-[1400px]');
                container.classList.toggle('max-w-none');
                container.classList.toggle('w-screen');
                container.classList.toggle('h-screen');
                container.classList.toggle('rounded-none');
                setTimeout(() => mapOlmos?.invalidateSize(), 150);
            }
        }
        const PLANES_PARCIALES = [
            ['Distrito 1 · Centro Metropolitano', ['Chapultepec Norte', 'Colinas de La Normal', 'Centro Médico', 'Santa Teresita', 'Centro Histórico',
                'Analco', 'La Moderna', 'Agua Azul']],
            ['Distrito 2 · Minerva', ['Colomos', 'Colomos Providencia', 'Country', 'Jardines del Country-Atemajac', 'Colinas de San Javier',
                'Circunvalación-Vallarta', 'Arcos-Ladrón de Guevara', 'Chapalita', 'Jardines del Bosque', 'Bosques de La Victoria']],
            ['Distrito 3 · Huentitán', ['Huentitán El Bajo', 'Zoológico', 'Lomas del Paraíso', 'Rancho Nuevo', 'La Federacha',
                'Tránsito', 'Independencia']],
            ['Distrito 4 · Oblatos', ['La Barranca', 'Panteón Nuevo', 'Artesanos', 'Balcones', 'Oriente']],
            ['Distrito 5 · Olímpica', ['Santa María', 'San Martín', 'San Juan Bosco', 'San Andrés', 'Tecnológico',
                'Medrano', 'González Gallo', 'Lomas del Paradero', 'Atlas']],
            ['Distrito 6 · Tetlán', ['Hermosa Provincia', 'Presa de Osorio', 'San Rafael', 'Poblado de Tetlán']],
            ['Distrito 7 · Cruz del Sur', ['Fresno', 'Ferrocarril', 'Abastos', 'Zona Industrial-El Deán', 'Álamo-La Nogalera',
                'Sauz-Cruz del Sur', 'Lomas de Polanco', 'Echeverría-5 de Mayo', 'Nueva España-Emiliano Zapata', 'Miravalle']]
        ];
        function mostrarPlanesParciales() {
            document.getElementById('ub-planes')?.remove();
            const lista = document.createElement('div');
            lista.id = 'ub-planes';
            const titulo = document.createElement('h3');
            titulo.textContent = '¿Cuál plan parcial necesitas?';
            lista.appendChild(titulo);
            PLANES_PARCIALES.forEach(([distrito, nombres]) => {
                const grupo = document.createElement('details');
                grupo.name = 'ub-distrito';
                const encabezado = document.createElement('summary');
                encabezado.textContent = distrito;
                grupo.appendChild(encabezado);
                nombres.forEach((nombre, i) => {
                    const boton = document.createElement('button');
                    boton.type = 'button';
                    boton.textContent = `${i + 1} · ${nombre}`;
                    boton.addEventListener('click', () => {
                        if (isApiBusy) return;
                        lista.remove();
                        ejecutarEnvioConsulta(`¿Qué zonas tiene el plan parcial de ${nombre}?`);
                    });
                    grupo.appendChild(boton);
                });
                lista.appendChild(grupo);
            });
            chatHistoryOlmos.appendChild(lista);
            lista.scrollIntoView({ behavior: 'smooth', block: 'start' });
            lista.querySelector('summary').focus({ preventScroll: true });
        }
        function ejecutarConsultaRapida(tipo) {
            if (tipo === 'parciales') { mostrarPlanesParciales(); return; }
            const punto = Number.isFinite(selectedLat) && Number.isFinite(selectedLng) ? ` en (${selectedLat.toFixed(5)}, ${selectedLng.toFixed(5)})` : '';
            const consultas = {
                dictamen: `Genera el Dictamen Territorial Integral de mi predio${punto}, con zonificación, uso permitido y restricciones de construcción.`,
                zonificacion: `¿Cuál es la zonificación y el Plan Parcial (PPDU) que aplica a mi predio${punto}?`,
                coscus: punto ? `Calcula y detalla el COS, el CUS, el área permeable y los estacionamientos para mi predio${punto}.` : '¿Qué es el COS y el CUS?',
                riesgos: `Consulta el Atlas de Riesgo${punto}.`,
                sare: punto ? `¿Qué giros comerciales SARE puedo operar en mi predio${punto}?` : '¿Qué es SARE?'
            };
            ejecutarEnvioConsulta(consultas[tipo] || consultas.dictamen, selectedLat, selectedLng);
        }
        let dictadoActivo = null;
        const ERRORES_DICTADO = {
            'not-allowed': 'No hay permiso para usar el micrófono. Actívalo en los ajustes del navegador.',
            'service-not-allowed': 'Este navegador no permite el dictado por voz. Puedes escribir tu consulta.',
            'audio-capture': 'No se encontró un micrófono.',
            'no-speech': 'No se escuchó nada. Toca el micrófono e inténtalo otra vez.',
            'network': 'El dictado necesita conexión a internet.'
        };
        function avisarDictado(mensaje) {
            const aviso = document.getElementById('net-toast');
            if (!aviso) { alert(mensaje); return; }
            aviso.className = 'is-offline is-visible';
            aviso.textContent = mensaje;
            clearTimeout(avisarDictado.espera);
            avisarDictado.espera = setTimeout(() => aviso.classList.remove('is-visible'), 4500);
        }
        function cancelarDictado() {
            if (!dictadoActivo) return;
            dictadoActivo.onresult = null;
            dictadoActivo.abort();
        }
        function toggleVozDictado() {
            if (dictadoActivo) { dictadoActivo.stop(); return; }
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            const input = document.getElementById('chat-input');
            const boton = document.querySelector('[data-click="toggleVozDictado"]');
            if (!SpeechRecognition || !input || !boton) { avisarDictado(ERRORES_DICTADO['service-not-allowed']); return; }
            const previo = input.value.trim();
            const textoGuia = input.placeholder;
            const recognition = new SpeechRecognition();
            recognition.lang = 'es-MX';
            recognition.interimResults = true;
            recognition.onresult = function(event) {
                const dictado = Array.from(event.results, (r) => r[0].transcript.trim()).join(' ').trim();
                input.value = [previo, dictado].filter(Boolean).join(' ');
            };
            recognition.onerror = function(event) {
                if (event.error !== 'aborted') avisarDictado(ERRORES_DICTADO[event.error] || 'No se pudo usar el dictado. Puedes escribir tu consulta.');
            };
            recognition.onend = function() {
                dictadoActivo = null;
                boton.setAttribute('aria-pressed', 'false');
                input.placeholder = textoGuia;
            };
            try { recognition.start(); } catch (_) { avisarDictado('No se pudo iniciar el dictado. Inténtalo otra vez.'); return; }
            dictadoActivo = recognition;
            boton.setAttribute('aria-pressed', 'true');
            input.placeholder = 'Escuchando… toca el micrófono para detener';
        }
        async function actualizarUbicacion(latlng) {
            selectedLat = latlng.lat;
            selectedLng = latlng.lng;
            ubicacionSeleccionadaManualmente = true;
            const customPinIcon = L.divIcon({
                className: 'custom-pin-wrap',
                html: '<div class="custom-pin-selected"></div>',
                iconSize: [24, 24],
                iconAnchor: [12, 24],
                popupAnchor: [0, -24]
            });
            if (mapOlmos) {
                if (currentMarkerOlmos) mapOlmos.removeLayer(currentMarkerOlmos);
                currentMarkerOlmos = L.marker(latlng, { icon: customPinIcon }).addTo(mapOlmos);
            }
            const coordsVal = document.getElementById('coordsDisplayText') || document.getElementById('coordsDisplayVal');
            if (coordsVal) coordsVal.innerText = `${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`;
            const statusB = document.getElementById('banco-coord-status');
            if (statusB) statusB.innerHTML = `<i class="fa-solid fa-location-dot text-emerald-600 mr-1"></i> (${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)})`;
            let placeName = "Predio seleccionado";
            let placeSub = "Zona Metropolitana de Guadalajara";
            try {
                window.__urbinCaso = '';
                const controller = new AbortController();
                const toId = setTimeout(() => controller.abort(), 3500);
                const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latlng.lat}&lon=${latlng.lng}`, { signal: controller.signal });
                clearTimeout(toId);
                const data = await response.json();
                if (data && data.address) {
                    placeName = data.address.road || data.address.neighbourhood || data.address.suburb || data.address.city || data.address.town || "Predio ZMG";
                    placeSub = [data.address.suburb, data.address.city || data.address.town || data.address.municipality, data.address.state].filter(Boolean).join(", ") || placeSub;
                }
            } catch (e) {}
            const argsLugar = escapeHTML(JSON.stringify([latlng.lat, latlng.lng, String(placeName)]));
            const popupHtml = `
              <div class="ub-pop">
                <div class="ub-pop-coords"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}</div>
                <button type="button" class="ub-pop-main" data-click="consultarUbicacionDirecta" data-args="${argsLugar}">Consultar ubicación</button>
                <button type="button" class="ub-pop-sec" data-click="quitarUbicacionSeleccionada" aria-label="Quitar ubicación de URBIN"><i class="fa-solid fa-trash-can" aria-hidden="true"></i> Quitar ubicación</button>
                <div class="ub-pop-links">
                  <button type="button" data-click="cargarCoordenadasEnCalculadora" data-args="[${latlng.lat}, ${latlng.lng}]">Calcular COS / CUS</button>
                  <a href="${VISOR_PMDU}" target="_blank" rel="noopener noreferrer">Visor PMDU 2026</a>
                  <a href="https://www.google.com/maps?q=${latlng.lat},${latlng.lng}" target="_blank" rel="noopener noreferrer">Google Maps <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a>
                </div>
              </div>
            `;
            if (typeof window.ubSetLocBar === 'function') window.ubSetLocBar(placeName, placeSub, latlng.lat, latlng.lng);
            if (currentMarkerOlmos) {
                currentMarkerOlmos.bindPopup(popupHtml, { maxWidth: 300, className: 'ub-popup', autoPanPaddingTopLeft: [10, 110], autoPanPaddingBottomRight: [10, 40] }).openPopup();
            }
            if (chatInputOlmos) {
                chatInputOlmos.value = `Dictamen Territorial Integral para ${placeName} (${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}). Incluye zonificación, PPDU aplicable, COS, CUS y accesibilidad.`;
            }
        }
        function toggleMenuRadioPopup(btn, ev, tipo) {
            if (ev) { ev.stopPropagation(); }
            const raiz = btn.closest('div[style*="font-family"]');
            if (!raiz) return;
            const menu = raiz.querySelector(tipo === 'areas' ? '.areas-popup-menu' : '.radio-popup-menu');
            const otro = raiz.querySelector(tipo === 'areas' ? '.radio-popup-menu' : '.areas-popup-menu');
            if (!menu) return;
            const abrir = menu.style.display === 'none';
            if (otro) otro.style.display = 'none';
            raiz.querySelectorAll('button[data-menu]').forEach(b => b.setAttribute('aria-expanded', 'false'));
            menu.style.display = abrir ? 'flex' : 'none';
            btn.setAttribute('aria-expanded', String(abrir));
            const pop = currentMarkerOlmos && currentMarkerOlmos.getPopup();
            if (pop) {
                if (pop._updateLayout) pop._updateLayout();
                if (pop._updatePosition) pop._updatePosition();
                if (pop._adjustPan) pop._adjustPan();
            }
        }
        function quitarUbicacionSeleccionada() {
            if (mapOlmos) mapOlmos.closePopup();
            if (typeof window.ubResetLocBar === 'function') window.ubResetLocBar();
            try { if (typeof limpiarTodasMediciones === 'function') limpiarTodasMediciones(); window.__ultimaMedicionTexto = null; } catch (_) {}
            if (currentMarkerOlmos && mapOlmos) {
                mapOlmos.removeLayer(currentMarkerOlmos);
            }
            currentMarkerOlmos = null;
            selectedLat = null;
            selectedLng = null;
            ubicacionSeleccionadaManualmente = false;
            if (typeof limpiarBufferRadio === 'function') limpiarBufferRadio();
            const hud = document.getElementById('map-measurement-hud');
            if (hud && modoHerramienta !== 'ab' && modoHerramienta !== 'poly') hud.classList.add('hidden');
            const coordsVal = document.getElementById('coordsDisplayText') || document.getElementById('coordsDisplayVal');
            if (coordsVal) coordsVal.innerText = '20.6766, -103.3472';
            const statusB = document.getElementById('banco-coord-status');
            if (statusB) statusB.innerHTML = '<i class="fa-solid fa-location-crosshairs text-blue-600" aria-hidden="true"></i> Sin ubicación seleccionada';
            if (chatInputOlmos && /^Dictamen Territorial Integral para /.test(chatInputOlmos.value || '')) chatInputOlmos.value = '';
            if (typeof notificarUrbin === 'function') notificarUrbin('Ubicación y mediciones quitadas: URBIN ya no recibirá coordenadas.', 'fa-location-crosshairs');
        }
        window.quitarUbicacionSeleccionada = quitarUbicacionSeleccionada;

        function usarHerramientaDesdePopup(tipo) {
            if (mapOlmos) mapOlmos.closePopup();
            if (tipo === 'ab' && typeof activarHerramientaAB === 'function') activarHerramientaAB();
            if (tipo === 'poly' && typeof activarHerramientaPoligono === 'function') activarHerramientaPoligono();
        }
        window.usarHerramientaDesdePopup = usarHerramientaDesdePopup;
        window.toggleMenuRadioPopup = toggleMenuRadioPopup;
        function consultarUbicacionDirecta(lat, lng, nombre) {
            selectedLat = lat;
            selectedLng = lng;
            ubicacionSeleccionadaManualmente = true;
            const prompt = `Dictamen Territorial Integral para ${nombre || 'el predio seleccionado'} en coordenadas (${lat.toFixed(5)}, ${lng.toFixed(5)}). Analiza zonificación secundaria según Plan Parcial vigente, compatibilidad de usos de suelo, restricciones frontales y coeficiente COS/CUS normativo según el Código Urbano de Jalisco.`;
            if (window.innerWidth < 768) cambiarTabMobile('chat');
            ejecutarEnvioConsulta(prompt, lat, lng);
        }
        function cargarCoordenadasEnCalculadora(lat, lng) {
            selectedLat = lat;
            selectedLng = lng;
            ubicacionSeleccionadaManualmente = true;
            calcularCosCus();
            if (typeof notificarUrbin === 'function') {
                notificarUrbin("Coordenadas cargadas en la calculadora urbanística COS/CUS", "fa-calculator");
            }
            const calcEl = document.getElementById('calc-superficie');
            if (calcEl) {
                calcEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                calcEl.focus();
            }
        }
        window.consultarUbicacionDirecta = consultarUbicacionDirecta;
        window.cargarCoordenadasEnCalculadora = cargarCoordenadasEnCalculadora;
        const fileInputOlmos = document.getElementById('file-input');
        const dropZoneOlmos = document.getElementById('drop-zone');
        const filePreviewOlmos = document.getElementById('file-preview');
        const fileNameOlmos = document.getElementById('file-name');
        const fileSizeOlmos = document.getElementById('file-size');
        const fileThumbOlmos = document.getElementById('file-thumb');
        const btnRemoveFileOlmos = document.getElementById('btn-remove-file');
        let currentFileObjectUrl = null;
        if (dropZoneOlmos && fileInputOlmos) {
            dropZoneOlmos.addEventListener('click', () => fileInputOlmos.click());
            fileInputOlmos.addEventListener('change', (e) => {
                if (e.target.files && e.target.files.length) handleFile(e.target.files[0]);
            });
            ['dragenter', 'dragover'].forEach(evt => {
                dropZoneOlmos.addEventListener(evt, (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    dropZoneOlmos.classList.add('border-rose-500', 'bg-rose-50');
                });
            });
            ['dragleave', 'dragend'].forEach(evt => {
                dropZoneOlmos.addEventListener(evt, (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    dropZoneOlmos.classList.remove('border-rose-500', 'bg-rose-50');
                });
            });
            dropZoneOlmos.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropZoneOlmos.classList.remove('border-rose-500', 'bg-rose-50');
                if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
                    handleFile(e.dataTransfer.files[0]);
                }
            });
            if (btnRemoveFileOlmos) {
                btnRemoveFileOlmos.addEventListener('click', (e) => {
                    e.stopPropagation();
                    limpiarArchivoSeleccionado();
                });
            }
        }
        function limpiarArchivoSeleccionado() {
            currentFile = null;
            if (currentFileObjectUrl) {
                try { URL.revokeObjectURL(currentFileObjectUrl); } catch (_) {}
                currentFileObjectUrl = null;
            }
            if (fileInputOlmos) fileInputOlmos.value = '';
            if (fileThumbOlmos) { fileThumbOlmos.src = ''; fileThumbOlmos.classList.add('hidden'); }
            if (fileSizeOlmos) fileSizeOlmos.textContent = '';
            if (fileNameOlmos) fileNameOlmos.textContent = '';
            if (filePreviewOlmos) { filePreviewOlmos.classList.add('hidden'); filePreviewOlmos.classList.remove('flex'); }
            if (dropZoneOlmos) dropZoneOlmos.classList.remove('hidden');
        }
        function handleFile(file) {
            if (!file) return;
            const maxUploadBytes = 4 * 1024 * 1024;
            if (file.size > maxUploadBytes) {
                alert(`Para procesar desde esta página, el archivo debe pesar 4 MB o menos. Tu archivo pesa ${(file.size / (1024 * 1024)).toFixed(2)} MB.`);
                if (fileInputOlmos) fileInputOlmos.value = '';
                return;
            }
            const extension = (file.name.split('.').pop() || '').toLowerCase();
            const isImage = file.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(extension);
            const isVideo = file.type.startsWith('video/') || ['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(extension);
            if (!isImage && !isVideo) {
                alert('Formato no admitido. Usa fotos (JPG, PNG, WEBP) o videos (MP4, MOV).');
                if (fileInputOlmos) fileInputOlmos.value = '';
                return;
            }
            currentFile = file;
            if (currentFileObjectUrl) {
                try { URL.revokeObjectURL(currentFileObjectUrl); } catch (_) {}
            }
            currentFileObjectUrl = URL.createObjectURL(file);
            if (fileNameOlmos) fileNameOlmos.textContent = file.name;
            if (fileSizeOlmos) {
                fileSizeOlmos.textContent = file.size < 1024 * 1024
                    ? `${(file.size / 1024).toFixed(1)} KB`
                    : `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
            }
            if (fileThumbOlmos) {
                if (isImage) {
                    fileThumbOlmos.src = currentFileObjectUrl;
                    fileThumbOlmos.classList.remove('hidden');
                } else {
                    fileThumbOlmos.classList.add('hidden');
                }
            }
            if (dropZoneOlmos) dropZoneOlmos.classList.add('hidden');
            if (filePreviewOlmos) {
                filePreviewOlmos.classList.remove('hidden');
                filePreviewOlmos.classList.add('flex');
            }
            if (window.innerWidth < 768) cambiarTabMobile('chat');
        }
        const chatFormOlmos = document.getElementById('chat-form');
        const chatInputOlmos = document.getElementById('chat-input');
        const chatHistoryOlmos = document.getElementById('chat-history');
        const loadingIndicatorOlmos = document.getElementById('loading-indicator');
        const loadingTextOlmos = document.getElementById('loading-text');
        const bienvenidaChatHTML = chatHistoryOlmos ? chatHistoryOlmos.innerHTML : '';
        let pidiendoNivel = null, nivelPreguntado = false;
        function pedirNivel() {
            if (!window.UrbinMem || (nivelPreguntado && UrbinMem.nivelElegido())) return Promise.resolve();
            if (pidiendoNivel) return pidiendoNivel;
            pidiendoNivel = new Promise((resolve) => {
                const previo = document.activeElement;
                const ov = document.createElement('div');
                ov.id = 'urbin-nivel-modal';
                ov.setAttribute('role', 'alertdialog');
                ov.setAttribute('aria-modal', 'true');
                ov.setAttribute('aria-labelledby', 'urbin-nivel-t');
                ov.setAttribute('aria-describedby', 'urbin-nivel-d');
                ov.className = 'ub-nivel-velo';
                ov.innerHTML =
                    '<div class="ub-nivel-caja">' +
                    '<h2 class="ub-nivel-titulo" id="urbin-nivel-t">¿Cómo quieres que te conteste URBIN?</h2>' +
                    '<p class="ub-nivel-texto" id="urbin-nivel-d">Elige una opción para empezar. Podrás cambiarla cuando quieras con el botón "Modo" que está sobre el cuadro de texto.</p>' +
                    '<div class="ub-nivel-opciones">' +
                    '<button class="ub-nivel-casual" type="button" data-n="casual"><strong class="ub-nivel-casual-titulo"><i class="fa-solid fa-comments" aria-hidden="true"></i> Lenguaje simple</strong><span class="ub-nivel-detalle">Explicado como a una persona común: lo que más importa, con ejemplos y sin tecnicismos.</span></button>' +
                    '<button class="ub-nivel-tecnico" type="button" data-n="tecnico"><strong class="ub-nivel-tecnico-titulo"><i class="fa-solid fa-ruler-combined" aria-hidden="true"></i> Lenguaje técnico</strong><span class="ub-nivel-detalle">Criterios, artículos y valores del reglamento, para profesionales de la construcción y el urbanismo.</span></button>' +
                    '</div></div>';
                const botones = Array.from(ov.querySelectorAll('button'));
                const desborde = document.body.style.overflow;
                const cerrar = (n) => {
                    UrbinMem.elegirNivel(n);
                    nivelPreguntado = true;
                    document.dispatchEvent(new Event('urbin-nivel'));
                    ov.remove(); document.body.style.overflow = desborde;
                    pidiendoNivel = null;
                    try { if (previo && previo.focus) previo.focus(); } catch (_) {}
                    resolve();
                };
                botones.forEach((b) => b.addEventListener('click', () => cerrar(b.getAttribute('data-n'))));
                ov.addEventListener('keydown', (e) => {
                    if (e.key === 'Tab') { e.preventDefault(); const i = botones.indexOf(document.activeElement); botones[(i + (e.shiftKey ? -1 : 1) + botones.length) % botones.length].focus(); }
                    else if (e.key === 'Escape') e.preventDefault();
                });
                document.body.style.overflow = 'hidden';
                document.body.appendChild(ov);
                botones[0].focus();
            });
            return pidiendoNivel;
        }
        window.pedirNivelUrbin = pedirNivel;
        const btnModo = document.getElementById('urbin-modo');
        function pintarModo() {
            const n = window.UrbinMem && UrbinMem.nivelElegido();
            document.body.dataset.urbinNivel = n || '';
            if (!btnModo) return;
            btnModo.hidden = !n;
            if (n) btnModo.textContent = 'Modo: ' + (n === 'tecnico' ? 'técnico' : 'simple') + ' · cambiar';
            const esTecnico = n === 'tecnico';
            document.querySelectorAll('[data-click="ejecutarConsultaRapida"]').forEach((boton) => {
                let tipo = '';
                try { tipo = JSON.parse(boton.getAttribute('data-args') || '[]')[0] || ''; } catch (_) {}
                if (tipo === 'dictamen' || tipo === 'zonificacion') {
                    boton.hidden = !esTecnico;
                    boton.style.setProperty('display', esTecnico ? '' : 'none', 'important');
                    boton.setAttribute('aria-hidden', esTecnico ? 'false' : 'true');
                    boton.tabIndex = esTecnico ? 0 : -1;
                }
            });
            document.querySelectorAll('[data-solo-tecnico]').forEach((el) => {
                el.hidden = !esTecnico;
                el.style.setProperty('display', esTecnico ? '' : 'none', 'important');
                el.setAttribute('aria-hidden', esTecnico ? 'false' : 'true');
            });
        }
        function restaurarChat(sinNube) {
            if (!chatHistoryOlmos || !window.UrbinMem) return 0;
            chatHistoryOlmos.innerHTML = bienvenidaChatHTML;
            pintarModo();
            const msgs = UrbinMem.mensajes();
            msgs.forEach((m) => appendMessage(m.r, m.t, null, null, { restaurar: true }));
            chatHistoryOlmos.scrollTop = chatHistoryOlmos.scrollHeight;
            const ultimaPregunta = msgs.filter(m => m.r === 'user').pop();
            window.__urbinPrevia = ultimaPregunta ? ultimaPregunta.t : '';
            const modoAhora = UrbinMem.nivelElegido();
            if (!sinNube && UrbinMem.traer) UrbinMem.traer(modoAhora).then((cambio) => { if (cambio && UrbinMem.nivelElegido() === modoAhora && !isApiBusy) restaurarChat(true); });
            return msgs.length;
        }
        window.restaurarChatUrbin = restaurarChat;
        if (btnModo) btnModo.addEventListener('click', () => {
            if (isApiBusy || !window.UrbinMem) return;
            const n = UrbinMem.elegirNivel(UrbinMem.nivelElegido() === 'tecnico' ? 'casual' : 'tecnico');
            pintarModo();
            const hay = restaurarChat();
            const nombre = n === 'tecnico' ? 'técnico' : 'simple';
            appendMessage('assistant', hay
                ? `Modo ${nombre}. Aquí sigue tu conversación de este modo.`
                : (n === 'tecnico'
                    ? 'Modo técnico: criterios, artículos y valores del reglamento. Empezamos una conversación nueva en este modo.'
                    : 'Modo simple: sin tecnicismos y con ejemplos. Empezamos una conversación nueva en este modo.'),
                null, null, { noGuardar: true });
        });
        pintarModo();
        function consultarUrbin(dato) {
            const modal = document.getElementById('olmosModalContainer');
            if (modal && modal.classList.contains('hidden')) toggleOlmosModal();
            if (!dato || !(dato.q || dato.pide)) return;
            setTimeout(async () => {
                if (mapOlmos && Number.isFinite(dato.lat) && Number.isFinite(dato.lon)) {
                    const punto = L.latLng(dato.lat, dato.lon);
                    if (dentroDeJalisco(punto)) { mapOlmos.setView(punto, 16); await actualizarUbicacion(punto); }
                    else avisoFueraDeJalisco();
                }
                await pedirNivel();
                setTimeout(() => {
                    if (dato.pide) {
                        window.__urbinCaso = dato.caso;
                        appendMessage('assistant', dato.pide, null, null, { noGuardar: true });
                        if (chatInputOlmos) chatInputOlmos.focus({ preventScroll: true });
                        return;
                    }
                    if (!chatFormOlmos || !chatInputOlmos || isApiBusy) return;
                    chatInputOlmos.value = dato.q;
                    chatFormOlmos.requestSubmit();
                }, 150);
            }, 900);
        }
        window.consultarUrbin = consultarUrbin;
        (function recibirConsulta() {
            if (!/[?&]urbin=1(&|$)/.test(location.search)) return;
            try { history.replaceState(null, '', location.pathname); } catch (_) {}
            let dato = null;
            try { dato = JSON.parse(sessionStorage.getItem('urbin_pregunta')); sessionStorage.removeItem('urbin_pregunta'); } catch (_) {}
            if (document.readyState === 'complete') setTimeout(() => consultarUrbin(dato), 0);
            else window.addEventListener('load', () => consultarUrbin(dato), { once: true });
        })();
        document.addEventListener('urbin-nivel', () => { pintarModo(); restaurarChat(); });
        if (window.UrbinMem && UrbinMem.nivelElegido()) setTimeout(restaurarChat, 0);
        (function vigilarChat() {
            const panel = document.getElementById('panel-chat');
            if (!panel || !('IntersectionObserver' in window)) return;
            new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) pedirNivel(); }, { threshold: 0.35 }).observe(panel);
            if (chatInputOlmos) chatInputOlmos.addEventListener('focus', () => pedirNivel());
        })();
        const AUTH_KEY = 'urbanbuild_auth';
        function haySesionIniciada() {
            try { return !!localStorage.getItem(AUTH_KEY); } catch (_) { return false; }
        }
        function actualizarBotonesSesion() {
            const ok = haySesionIniciada();
            document.documentElement.classList.toggle('auth', ok);
        }
        actualizarBotonesSesion();
        window.addEventListener('storage', actualizarBotonesSesion);
        function escapeHTML(str) {
            return String(str || '').replace(/[&<>'"]/g, tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag]));
        }
        function notificarUrbin(mensaje, icono = 'fa-circle-check') {
            if (typeof toast === 'function') {
                try { toast(mensaje, icono); return; } catch (_) {}
            }
            let t = document.getElementById('net-toast');
            if (!t) {
                t = document.createElement('div');
                t.id = 'net-toast';
                t.setAttribute('role', 'status');
                t.setAttribute('aria-live', 'polite');
                document.body.appendChild(t);
            }
            t.className = 'is-online is-visible';
            t.innerHTML = '<i class="fas ' + (icono || 'fa-circle-check') + '"></i><span>' + escapeHTML(mensaje) + '</span>';
            clearTimeout(notificarUrbin._t);
            notificarUrbin._t = setTimeout(() => { t.classList.remove('is-visible'); }, 3500);
        }
        let cerrandoSesion = false;
        function cerrarSesion() {
            if (cerrandoSesion) return;
            if (!confirm("¿Cerrar sesión en URBIN? Se notificará al servidor para invalidar el session_id, se detendrá la cámara y se limpiará el historial de la conversación.")) return;
            cerrandoSesion = true;
            if (window.UrbinMem) UrbinMem.reset();
            const oldSessionId = sessionId || (function() {
                try { return localStorage.getItem("pimus_session") || ""; } catch (_) { return ""; }
            })();
            try {
                if (typeof streamActivo !== 'undefined' && streamActivo) {
                    streamActivo.getTracks().forEach(t => t.stop());
                    streamActivo = null;
                }
                const video = document.getElementById('webcamVideo');
                const liveImg = document.getElementById('liveFeedImg');
                const placeholder = document.getElementById('camPlaceholder');
                const statusText = document.getElementById('camStatus');
                const btn = document.getElementById('btnToggleCam');
                if (video) { video.pause(); video.srcObject = null; video.classList.add('hidden'); }
                if (liveImg) { liveImg.classList.add('hidden'); liveImg.removeAttribute('src'); }
                if (placeholder) placeholder.classList.remove('hidden');
                if (statusText) { statusText.innerText = "INACTIVA"; statusText.classList.remove('text-green-600'); }
                if (btn) btn.innerHTML = '<i class="fa-solid fa-video"></i> <span>Cámara Web</span>';
                if (typeof isProcessingFrame !== 'undefined') isProcessingFrame = false;
                if (typeof previousBlobUrl !== 'undefined' && previousBlobUrl) {
                    try { URL.revokeObjectURL(previousBlobUrl); } catch (_) {}
                    previousBlobUrl = null;
                }
            } catch (_) {}
            try {
                const targetUrl = `${API_BASE}/ub-live_reset${oldSessionId ? '?session_id=' + encodeURIComponent(oldSessionId) : ''}`;
                fetch(targetUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Session-ID': oldSessionId || ''
                    },
                    body: JSON.stringify({ session_id: oldSessionId }),
                    keepalive: true
                }).catch(() => {});
            } catch (_) {}
            try {
                localStorage.removeItem('pimus_session');
                localStorage.removeItem(AUTH_KEY);
                localStorage.removeItem('olmos_token');
                localStorage.removeItem('olmos_user');
            } catch (_) {}
            try { sessionStorage.clear(); } catch (_) {}
            sessionId = "session_" + Math.random().toString(36).substring(2, 9);
            try { localStorage.setItem("pimus_session", sessionId); } catch (_) {}
            if (chatHistoryOlmos) {
                chatHistoryOlmos.innerHTML = bienvenidaChatHTML;
                chatHistoryOlmos.scrollTo({ top: 0 });
            }
            if (chatInputOlmos) chatInputOlmos.value = '';
            limpiarArchivoSeleccionado();
            ultimoConteoGlobal = {};
            if (loadingIndicatorOlmos) loadingIndicatorOlmos.classList.add('hidden');
            actualizarBotonesSesion();
            cerrandoSesion = false;
            notificarUrbin("Sesión de URBIN cerrada exitosamente. Se renovó el session_id y se limpiaron el chat y la cámara.", "fa-circle-check");
        }
        function borrarChat() {
            if (isApiBusy) {
                alert("Hay una consulta en proceso. Espera a que termine para eliminar la sesión.");
                return;
            }
            if (!confirm("¿Eliminar la sesión? Se limpiará la conversación, se detendrá la cámara y se renovará la sesión. Esta acción no se puede deshacer.")) return;
            if (window.UrbinMem) UrbinMem.reset();
            const oldSession = sessionId;
            try {
                if (typeof limpiarTodasMediciones === 'function') limpiarTodasMediciones();
                window.__ultimaMedicionTexto = null;
                if (mapOlmos) {
                    mapOlmos.closePopup();
                    if (currentMarkerOlmos) mapOlmos.removeLayer(currentMarkerOlmos);
                }
                currentMarkerOlmos = null;
                const supCalc = document.getElementById('calc-superficie');
                if (supCalc) supCalc.value = '350';
                const hudEl = document.getElementById('map-measurement-hud');
                if (hudEl) hudEl.classList.add('hidden');
                const coordsTxt = document.getElementById('coordsDisplayText') || document.getElementById('coordsDisplayVal');
                if (coordsTxt) coordsTxt.innerText = '20.6766, -103.3472';
                const statusB = document.getElementById('banco-coord-status');
                if (statusB) statusB.innerHTML = '<i class="fa-solid fa-location-crosshairs text-blue-600" aria-hidden="true"></i> Sin ubicación seleccionada';
                if (typeof calcularCosCus === 'function') calcularCosCus();
            } catch (_) {}
            try {
                if (typeof streamActivo !== 'undefined' && streamActivo) {
                    streamActivo.getTracks().forEach(t => t.stop());
                    streamActivo = null;
                }
                const video = document.getElementById('webcamVideo');
                const liveImg = document.getElementById('liveFeedImg');
                const placeholder = document.getElementById('camPlaceholder');
                const statusText = document.getElementById('camStatus');
                const btn = document.getElementById('btnToggleCam');
                if (video) { video.pause(); video.srcObject = null; video.classList.add('hidden'); }
                if (liveImg) { liveImg.classList.add('hidden'); liveImg.removeAttribute('src'); }
                if (placeholder) placeholder.classList.remove('hidden');
                if (statusText) { statusText.innerText = "INACTIVA"; statusText.classList.remove('text-green-600'); }
                if (btn) btn.innerHTML = '<i class="fa-solid fa-video"></i> <span>Cámara Web</span>';
                if (typeof isProcessingFrame !== 'undefined') isProcessingFrame = false;
                if (typeof previousBlobUrl !== 'undefined' && previousBlobUrl) {
                    try { URL.revokeObjectURL(previousBlobUrl); } catch (_) {}
                    previousBlobUrl = null;
                }
            } catch (_) {}
            chatHistoryOlmos.innerHTML = bienvenidaChatHTML;
            chatHistoryOlmos.scrollTo({ top: 0 });
            if (chatInputOlmos) chatInputOlmos.value = '';
            limpiarArchivoSeleccionado();
            if (btnModo) btnModo.hidden = true;
            if (window.pedirNivelUrbin) setTimeout(pedirNivelUrbin, 150);
            ultimoConteoGlobal = {};
            loadingIndicatorOlmos.classList.add('hidden');
            sessionId = "session_" + Math.random().toString(36).substring(2, 9);
            try { localStorage.setItem("pimus_session", sessionId); } catch (_) {}
            try {
                const targetUrl = `${API_BASE}/ub-live_reset${oldSession ? '?session_id=' + encodeURIComponent(oldSession) : ''}`;
                fetch(targetUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Session-ID': oldSession || ''
                    },
                    body: JSON.stringify({ session_id: oldSession }),
                    keepalive: true
                }).catch(() => {});
            } catch (_) {}
            notificarUrbin("Sesión eliminada y chat limpiado.", "fa-trash-can");
        }
        function limpiarTextoJson(texto) {
            if (!texto) return "";
            return texto.replace(/```(?:json)?[\s\S]*?```/ig, '').replace(/\{["']conteo.*?\}[\s\S]*?/g, '').trim();
        }
        let purifyListo = false;
        function sanitizarHtml(dirtyHtml) {
            if (typeof DOMPurify === 'undefined') {
                const d = document.createElement('div');
                d.textContent = String(dirtyHtml || '');
                return d.innerHTML;
            }
            if (!purifyListo) {
                DOMPurify.addHook('afterSanitizeAttributes', node => {
                    if (node.tagName === 'A') {
                        node.setAttribute('target', '_blank');
                        node.setAttribute('rel', 'noopener noreferrer');
                    }
                });
                purifyListo = true;
            }
            return DOMPurify.sanitize(String(dirtyHtml || ''), {
                FORBID_TAGS: ['style', 'form', 'svg', 'math', 'base', 'meta', 'link'],
                FORBID_ATTR: ['style'],
                ALLOW_DATA_ATTR: false,
                ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|#|\/)/i
            });
        }
        function normalizarBase64Media(raw, tipoPorDefecto = 'image/png') {
            if (!raw || typeof raw !== 'string') return null;
            const trimmed = raw.trim();
            if (trimmed.startsWith('data:')) return trimmed;
            const clean = trimmed.replace(/\s+/g, '');
            if (clean.length > 30) {
                return `data:${tipoPorDefecto};base64,${clean}`;
            }
            return null;
        }
        function estructurarRespuestaIA(texto) {
            let enCodigo = false;
            const lineas = String(texto || '').split('\n');
            const esNum = x => /^\s*\d+[.)]\s+/.test(x || '');
            return lineas.map((linea, i) => {
                if (/^\s*```/.test(linea)) { enCodigo = !enCodigo; return linea; }
                if (enCodigo) return linea;
                const l = linea.trim();
                if (!l || /^(#{1,6}\s|>|\||---|\*\*)/.test(l)) return linea;
                if (/^[^.!?]{3,70}:$/.test(l)) return '\n### ' + l.replace(/:$/, '');
                const num = l.match(/^(\d+[.)])\s+([^.!?:=]{3,70})$/);
                if (num && !esNum(lineas[i - 1]) && !esNum(lineas[i + 1])) return '\n### ' + num[1] + ' ' + num[2];
                const it = linea.match(/^(\s*(?:[-•]|\d+[.)])\s+)([^:*]{2,45}):\s+(\S.*)$/);
                if (it) return it[1] + '**' + it[2].trim() + ':** ' + it[3];
                return linea;
            }).join('\n');
        }
        function quitarAccionSeleccion() {
            const accion = document.getElementById('ub-preguntar-seleccion');
            if (accion) accion.remove();
        }
        document.addEventListener('selectionchange', () => {
            setTimeout(() => {
                if (!String(window.getSelection() || '').trim()) quitarAccionSeleccion();
            }, 250);
        });
        document.addEventListener('scroll', quitarAccionSeleccion, true);
        function appendMessage(role, content, yoloData = null, userFile = null, opts = {}) {
            if (!opts.restaurar && !opts.noGuardar && window.UrbinMem) UrbinMem.registrar(role, content);
            const div = document.createElement('div');
            div.className = "flex items-start gap-2 sm:gap-3";
            const avatar = document.createElement('div');
            const bubble = document.createElement('div');
            if (role === 'user') {
                div.classList.add('flex-row-reverse');
                avatar.className = 'w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-white shrink-0 text-xs shadow';
                avatar.innerHTML = '<i class="fa-solid fa-user"></i>';
                bubble.className = 'bg-red-600 text-white p-3 rounded-2xl max-w-[80%] text-xs sm:text-sm whitespace-pre-wrap break-words shadow-sm';
                const textContainer = document.createElement('div');
                textContainer.textContent = content;
                bubble.appendChild(textContainer);
                div.dataset.pregunta = content;
                const memoriaAntes = window.UrbinMem && !opts.restaurar ? UrbinMem.get() : null;
                if (memoriaAntes) div.dataset.mem = JSON.stringify(memoriaAntes);
                bubble.classList.add('ub-pregunta');
                bubble.tabIndex = 0;
                bubble.setAttribute('role', 'button');
                bubble.title = 'Tocar para que URBIN la conteste otra vez';
                const repetir = () => {
                    if (isApiBusy || String(window.getSelection() || '')) return;
                    ejecutarEnvioConsulta(content, selectedLat, selectedLng);
                };
                bubble.addEventListener('click', repetir);
                bubble.addEventListener('keydown', (e) => {
                    if (e.target === bubble && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); repetir(); }
                });
                if (userFile) {
                    const isImg = userFile.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp)$/i.test(userFile.name);
                    if (isImg) {
                        const img = document.createElement('img');
                        img.src = URL.createObjectURL(userFile);
                        img.alt = userFile.name;
                        img.className = 'mt-2 rounded-xl max-h-48 max-w-full object-cover border border-white/20 shadow-sm cursor-pointer hover:opacity-95 transition';
                        bubble.appendChild(img);
                    } else {
                        const badge = document.createElement('div');
                        badge.className = 'mt-2 px-2.5 py-1 bg-white/10 rounded-lg text-xs font-mono flex items-center gap-1.5 border border-white/20';
                        badge.innerHTML = `<i class="fa-solid fa-paperclip"></i> <span class="truncate">${escapeHTML(userFile.name)}</span>`;
                        bubble.appendChild(badge);
                    }
                }
            } else {
                avatar.className = 'w-8 h-8 rounded-full bg-gradient-to-tr from-red-600 to-rose-500 flex items-center justify-center text-white shrink-0 text-xs shadow';
                avatar.innerHTML = '<i class="fa-solid fa-robot"></i>';
                bubble.className = 'bg-white text-slate-800 p-4 rounded-2xl border border-slate-200 w-full max-w-[88%] text-xs sm:text-sm markdown-body break-words shadow-xs';
                const answer = document.createElement('div');
                const rawText = estructurarRespuestaIA(UrbinFX.clean(limpiarTextoJson(String(content || '')), true));
                if (typeof marked !== 'undefined') {
                    answer.innerHTML = sanitizarHtml(marked.parse(rawText));
                    UrbinFX.plainDom(answer);
                } else {
                    answer.textContent = UrbinFX.plain(rawText);
                }
                bubble.appendChild(answer);
                if (rawText.includes('Toca la flecha del mapa')) {
                    answer.querySelectorAll('li').forEach(li => {
                        const mapa = /^\s*Mapa (\d+\.\d+)/.exec(li.textContent);
                        if (!mapa) return;
                        const flecha = document.createElement('button');
                        flecha.type = 'button';
                        flecha.className = 'ub-mapa-flecha';
                        flecha.title = 'Preguntar a URBIN por el mapa ' + mapa[1];
                        flecha.setAttribute('aria-label', flecha.title);
                        flecha.addEventListener('click', () => {
                            if (!isApiBusy) ejecutarEnvioConsulta('Muéstrame el mapa ' + mapa[1], selectedLat, selectedLng);
                        });
                        li.appendChild(flecha);
                    });
                }
                const urlsConsultadas = [...answer.querySelectorAll('a[href]')]
                    .map(a => a.href)
                    .filter((url, i, all) => /^https?:\/\//i.test(url) && all.indexOf(url) === i)
                    .filter((url, i, all) => !all.some(otra => otra.startsWith(url + '#page=')));
                if (urlsConsultadas.length) {
                    const previews = document.createElement('section');
                    previews.className = 'ub-link-previews';
                    const heading = document.createElement('div');
                    heading.className = 'ub-link-previews-title';
                    heading.textContent = 'Páginas consultadas';
                    previews.appendChild(heading);
                    urlsConsultadas.forEach(url => {
                        let parsed;
                        try { parsed = new URL(url); } catch (_) { return; }
                        const card = document.createElement('a');
                        card.className = 'ub-link-preview';
                        card.href = url;
                        card.target = '_blank';
                        card.rel = 'noopener noreferrer';
                        const thumb = document.createElement('img');
                        thumb.className = 'ub-link-preview-image';
                        thumb.alt = 'Vista previa de ' + parsed.hostname;
                        thumb.loading = 'lazy';
                        thumb.referrerPolicy = 'no-referrer';
                        const paginaMapa = /GacetaTomoVEjemplar29Octubre20-2026\.pdf#page=(\d+)$/.exec(url);
                        const paginaPlan = /\/(GacetaTomoIEjemplar1[^/#]*Enero5-2018)\.pdf#page=(\d+)$/.exec(url);
                        if (paginaPlan) {
                            card.classList.add('ub-link-preview-mapa');
                            thumb.alt = 'Vista previa del plan parcial, página ' + paginaPlan[2];
                            thumb.src = 'img/planes/' + paginaPlan[1] + '-' + paginaPlan[2] + '.jpg';
                        } else if (paginaMapa) {
                            card.classList.add('ub-link-preview-mapa');
                            thumb.alt = 'Vista previa del mapa, página ' + paginaMapa[1];
                            thumb.src = 'img/mapas/pag-' + paginaMapa[1] + '.jpg';
                        } else {
                            thumb.src = 'https://s.wordpress.com/mshots/v1/' + encodeURIComponent(url) + '?w=900';
                        }
                        thumb.addEventListener('error', () => {
                            if (thumb.dataset.fallback) { thumb.hidden = true; return; }
                            thumb.dataset.fallback = '1';
                            thumb.src = 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(parsed.hostname) + '&sz=128';
                            thumb.classList.add('ub-link-preview-favicon');
                            card.classList.remove('ub-link-preview-mapa');
                        });
                        card.appendChild(thumb);
                        previews.appendChild(card);
                    });
                    if (previews.querySelector('.ub-link-preview')) bubble.appendChild(previews);
                }
                const isDoc = (yoloData && yoloData.media_type === 'document');
                const rawMedia = (!isDoc && yoloData) ? (yoloData.media_base64 || yoloData.imagen_base64 || yoloData.image_base64 || yoloData.image || yoloData.annotated_image) : null;
                const mediaType = (yoloData && yoloData.media_type) ? yoloData.media_type : (rawMedia ? 'image' : null);
                const mediaSafeSrc = normalizarBase64Media(rawMedia, mediaType === 'video' ? 'video/mp4' : 'image/png');
                if (mediaSafeSrc && mediaType === 'image') {
                    const imgCard = document.createElement('div');
                    imgCard.className = 'mt-3 pt-2.5 border-t border-slate-100 flex flex-col space-y-2';
                    const headerLabel = document.createElement('div');
                    headerLabel.className = 'flex items-center justify-between text-[11px] text-slate-500 font-semibold';
                    headerLabel.innerHTML = '<span><i class="fa-solid fa-eye text-rose-600 mr-1.5"></i> Resultado del análisis visual</span>';
                    const imgWrapper = document.createElement('div');
                    imgWrapper.className = 'relative group rounded-xl overflow-hidden border border-slate-200 bg-slate-900 cursor-pointer shadow-sm hover:shadow transition';
                    const img = document.createElement('img');
                    img.src = mediaSafeSrc;
                    img.alt = 'Resultado del análisis visual';
                    img.className = 'w-full max-h-80 object-contain mx-auto';
                    const hoverOverlay = document.createElement('div');
                    hoverOverlay.className = 'absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2 text-white text-xs font-bold';
                    hoverOverlay.innerHTML = '<span class="bg-rose-600 px-3 py-1.5 rounded-lg shadow"><i class="fa-solid fa-magnifying-glass-plus mr-1"></i> Ver tamaño completo</span>';
                    imgWrapper.append(img, hoverOverlay);
                    imgWrapper.addEventListener('click', () => {
                        abrirYoloModal(mediaSafeSrc, JSON.stringify(yoloData ? yoloData.conteo : null), 'image');
                    });
                    imgCard.append(headerLabel, imgWrapper);
                    bubble.appendChild(imgCard);
                }
                const rawGrafico = (!isDoc && yoloData) ? (yoloData.grafico_base64 || yoloData.grafica_base64) : null;
                const graficoSrc = normalizarBase64Media(rawGrafico, 'image/png');
                if (graficoSrc) {
                    const graph = document.createElement('img');
                    graph.src = graficoSrc;
                    graph.alt = 'Gráfica del conteo devuelto por el API';
                    graph.className = 'mt-3 w-full rounded-xl border border-slate-200 shadow-sm';
                    bubble.appendChild(graph);
                }
                const dataConteo = (!isDoc && yoloData) ? (yoloData.conteo || yoloData.counts || yoloData.detecciones || yoloData.detections) : null;
                const tieneConteo = dataConteo && typeof dataConteo === 'object' && Object.keys(dataConteo).length > 0;
                if (tieneConteo || (mediaSafeSrc && mediaType === 'video')) {
                    if (tieneConteo) ultimoConteoGlobal = dataConteo;
                    const actions = document.createElement('div');
                    actions.className = 'mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2';
                    if (mediaSafeSrc && mediaType === 'video') {
                        const preview = document.createElement('button');
                        preview.type = 'button';
                        preview.className = 'bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold py-2 px-3 rounded-xl border border-blue-200 shadow-sm transition flex items-center gap-1.5';
                        preview.innerHTML = '<i class="fa-solid fa-play"></i> <span>Reproducir video analizado</span>';
                        preview.addEventListener('click', () => abrirYoloModal(mediaSafeSrc, JSON.stringify(dataConteo || {}), 'video'));
                        actions.appendChild(preview);
                    }
                    if (tieneConteo) {
                        const excel = document.createElement('button');
                        excel.type = 'button';
                        excel.className = 'bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 px-3 rounded-xl shadow transition flex items-center gap-1.5';
                        excel.innerHTML = '<i class="fa-solid fa-file-excel"></i> <span>Descargar Excel</span>';
                        excel.addEventListener('click', () => descargarExcelDirecto(dataConteo));
                        actions.appendChild(excel);
                    }
                    bubble.appendChild(actions);
                }
                if (content) div.dataset.respuesta = '1';
                const mostrarAccionSeleccion = () => {
                    const selection = window.getSelection();
                    const fragmento = selection ? selection.toString().trim() : '';
                    if (!fragmento || !selection.rangeCount || !answer.contains(selection.anchorNode) || !answer.contains(selection.focusNode)) return;
                    let accion = document.getElementById('ub-preguntar-seleccion');
                    if (!accion) {
                        accion = document.createElement('button');
                        accion.id = 'ub-preguntar-seleccion';
                        accion.type = 'button';
                        accion.className = 'ub-selection-ask';
                        accion.textContent = 'Preguntar a URBIN';
                        accion.addEventListener('mousedown', e => e.preventDefault());
                        accion.addEventListener('click', () => {
                            const texto = window.getSelection()?.toString().trim() || accion.dataset.fragmento || '';
                            if (!texto || isApiBusy) return;
                            accion.remove();
                            window.getSelection()?.removeAllRanges();
                            ejecutarEnvioConsulta('Sobre este fragmento de mi respuesta anterior:\n\n«' + texto + '»\n\nExplícalo o profundiza específicamente en este punto.');
                        });
                        document.body.appendChild(accion);
                    }
                    accion.dataset.fragmento = fragmento;
                    const rect = selection.getRangeAt(0).getBoundingClientRect();
                    accion.style.left = Math.max(8, Math.min(window.innerWidth - 170, rect.left + rect.width / 2 - 80)) + 'px';
                    accion.style.top = Math.max(8, Math.min(window.innerHeight - 44, rect.bottom + 8)) + 'px';
                    accion.hidden = false;
                };
                answer.addEventListener('mouseup', () => setTimeout(mostrarAccionSeleccion, 0));
                answer.addEventListener('keyup', () => setTimeout(mostrarAccionSeleccion, 0));
            }
            div.append(avatar, bubble);
            chatHistoryOlmos.appendChild(div);
            ponerAcciones();
            chatHistoryOlmos.scrollTo({ top: chatHistoryOlmos.scrollHeight, behavior: 'smooth' });
            if (role !== 'user' && !opts.restaurar) {
                const textoIA = bubble.firstElementChild;
                let siguiendo = true;
                const detener = () => { siguiendo = false; };
                const eventos = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
                const soltar = () => eventos.forEach(ev => chatHistoryOlmos.removeEventListener(ev, detener));
                eventos.forEach(ev => chatHistoryOlmos.addEventListener(ev, detener, { passive: true }));
                const abajo = () => { if (siguiendo) chatHistoryOlmos.scrollTop = chatHistoryOlmos.scrollHeight; };
                const mostrarSugs = () => {
                    const lista = yoloData && yoloData.sugerencias;
                    chatHistoryOlmos.querySelectorAll('.ub-sugs').forEach(n => n.remove());
                    if (!window.UrbinMem || !Array.isArray(lista) || !lista.length) return;
                    bubble.appendChild(UrbinMem.chips(lista, (t) => {
                        if (isApiBusy) return false;
                        ejecutarEnvioConsulta(t, selectedLat, selectedLng);
                    }));
                };
                if (textoIA) {
                    pararEscritura = false; escrituraActiva = true; pintarDetener();
                    UrbinFX.reveal(textoIA, {
                        onTick: abajo,
                        detenido: () => pararEscritura,
                        onDone: (detenida) => {
                            escrituraActiva = false; pintarDetener(); soltar();
                            if (detenida) { if (window.UrbinMem && !opts.noGuardar) UrbinMem.reemplazarUltima(textoIA.innerText); return; }
                            mostrarSugs(); abajo();
                        }
                    });
                } else soltar();
            }
        }

(function (root) {
  'use strict';
  var BASE = new URL('vendor/ort/', document.baseURI).href;
  var MODELO = new URL('yolov8n.onnx', document.baseURI).href;
  var TAM = 640;
  var UMBRAL_GLOSARIO = 4;

  var CLASES = {
    0: { k: 'peatones', n: 'Peatón / Persona', c: '#10b981', conf: 0.35 },
    1: { k: 'ciclistas', n: 'Ciclista / Bicicleta', c: '#06b6d4', conf: 0.30 },
    2: { k: 'vehiculos', n: 'Vehículo Particular', c: '#3b82f6', conf: 0.28 },
    3: { k: 'motocicletas', n: 'Motocicleta', c: '#f59e0b', conf: 0.30 },
    5: { k: 'transporte_publico', n: 'Transporte Público', c: '#8b5cf6', conf: 0.35 },
    7: { k: 'camiones', n: 'Transporte de Carga', c: '#ef4444', conf: 0.35 }
  };
  var CLAVES = ['peatones', 'vehiculos', 'transporte_publico', 'ciclistas', 'motocicletas', 'camiones'];

  var ortP = null, sesionP = null, lienzoLB = null;

  function cargarOrt() {
    if (!ortP) {
      ortP = new Promise(function (res, rej) {
        if (root.ort) return res(root.ort);
        var s = document.createElement('script');
        s.src = BASE + 'ort.wasm.min.js';
        s.onload = function () { res(root.ort); };
        s.onerror = function () { rej(new Error('No se pudo cargar el motor de detección (vendor/ort).')); };
        document.head.appendChild(s);
      }).catch(function (e) { ortP = null; throw e; });
    }
    return ortP;
  }

  function sesion() {
    if (!sesionP) {
      sesionP = cargarOrt().then(function (ort) {
        ort.env.wasm.wasmPaths = BASE;
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.proxy = false;
        ort.env.logLevel = 'error';
        var crear = function () { return ort.InferenceSession.create(MODELO, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); };
        return crear().catch(function () { return pausa(800).then(crear); });
      }).catch(function (e) { sesionP = null; throw e; });
    }
    return sesionP;
  }

  var cola = Promise.resolve();
  function enCola(fn) { var p = cola.then(fn, fn); cola = p.catch(function () {}); return p; }
  function pausa(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function correr(s, feeds) {
    return enCola(function () {
      return s.run(feeds).catch(function () { return pausa(150).then(function () { return s.run(feeds); }); });
    });
  }

  function nuevoCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function prepararTensor(src, sx, sy, sw, sh) {
    if (!lienzoLB) lienzoLB = nuevoCanvas(TAM, TAM);
    var ctx = lienzoLB.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = 'rgb(114,114,114)'; ctx.fillRect(0, 0, TAM, TAM);
    var r = Math.min(TAM / sw, TAM / sh), nw = Math.round(sw * r), nh = Math.round(sh * r);
    var dx = Math.floor((TAM - nw) / 2), dy = Math.floor((TAM - nh) / 2);
    ctx.drawImage(src, sx, sy, sw, sh, dx, dy, nw, nh);
    var d = ctx.getImageData(0, 0, TAM, TAM).data, n = TAM * TAM, f = new Float32Array(3 * n);
    for (var i = 0; i < n; i++) { f[i] = d[4 * i] / 255; f[n + i] = d[4 * i + 1] / 255; f[2 * n + i] = d[4 * i + 2] / 255; }
    return { f: f, r: r, dx: dx, dy: dy };
  }

  function iou(a, b) {
    var ix1 = Math.max(a.x1, b.x1), iy1 = Math.max(a.y1, b.y1), ix2 = Math.min(a.x2, b.x2), iy2 = Math.min(a.y2, b.y2);
    var inter = Math.max(0, ix2 - ix1) * Math.max(0, iy2 - iy1);
    var ua = (a.x2 - a.x1) * (a.y2 - a.y1) + (b.x2 - b.x1) * (b.y2 - b.y1) - inter;
    return ua > 0 ? inter / ua : 0;
  }
  function nms(dets, umbral) {
    dets.sort(function (a, b) { return b.conf - a.conf; });
    var keep = [];
    for (var i = 0; i < dets.length; i++) {
      var ok = true;
      for (var j = 0; j < keep.length; j++) if (keep[j].cls === dets[i].cls && iou(keep[j], dets[i]) > umbral) { ok = false; break; }
      if (ok) keep.push(dets[i]);
    }
    return keep;
  }

  async function inferir(src, sx, sy, sw, sh, confBase) {
    var s = await sesion(), ort = root.ort;
    var p = prepararTensor(src, sx, sy, sw, sh);
    var feeds = {}; feeds[s.inputNames[0]] = new ort.Tensor('float32', p.f, [1, 3, TAM, TAM]);
    var out = await correr(s, feeds), t = out[s.outputNames[0]], N = t.dims[2], data = t.data, nc = t.dims[1] - 4;
    var dets = [];
    for (var i = 0; i < N; i++) {
      var best = 0, bc = -1;
      for (var c = 0; c < nc; c++) { var v = data[(4 + c) * N + i]; if (v > best) { best = v; bc = c; } }
      var info = CLASES[bc];
      if (!info || best < Math.max(confBase || 0, info.conf)) continue;
      var cx = data[i], cy = data[N + i], w = data[2 * N + i], h = data[3 * N + i];
      var x1 = (cx - w / 2 - p.dx) / p.r + sx, y1 = (cy - h / 2 - p.dy) / p.r + sy;
      var x2 = (cx + w / 2 - p.dx) / p.r + sx, y2 = (cy + h / 2 - p.dy) / p.r + sy;
      dets.push({ cls: bc, conf: best, x1: Math.max(sx, x1), y1: Math.max(sy, y1), x2: Math.min(sx + sw, x2), y2: Math.min(sy + sh, y2) });
    }
    return nms(dets, 0.45);
  }

  async function detectar(src, W, H, modo) {
    var dets = await inferir(src, 0, 0, W, H, 0);
    if (modo === 'mosaicos' && Math.max(W, H) >= 360) {
      var ov = 0.2, tw = W / (2 - ov), th = H / (2 - ov), extra = [];
      for (var ty = 0; ty < 2; ty++) for (var tx = 0; tx < 2; tx++) {
        var x0 = tx * (W - tw), y0 = ty * (H - th);
        var td = await inferir(src, x0, y0, tw, th, 0.30), m = 0.03 * Math.min(tw, th);
        td.forEach(function (d) {
          var corta = (tx === 0 && d.x2 > x0 + tw - m) || (tx === 1 && d.x1 < x0 + m) ||
            (ty === 0 && d.y2 > y0 + th - m) || (ty === 1 && d.y1 < y0 + m);
          if (!corta) extra.push(d);
        });
      }
      dets = nms(dets.concat(extra), 0.5);
    }
    return filtrarPequenas(dets, W, H);
  }
  function filtrarPequenas(dets, W, H) {
    var minLado = Math.max(6, Math.min(W, H) * 0.012);
    return dets.filter(function (d) { return (d.x2 - d.x1) >= minLado && (d.y2 - d.y1) >= minLado; });
  }

  function asignarConductores(dets) {
    var vehiculos = dets.filter(function (d) { return d.cls === 1 || d.cls === 3; });
    dets.forEach(function (p) {
      p.conductor = false;
      if (p.cls !== 0) return;
      var area = (p.x2 - p.x1) * (p.y2 - p.y1), cx = (p.x1 + p.x2) / 2;
      for (var i = 0; i < vehiculos.length; i++) {
        var b = vehiculos[i], bw = b.x2 - b.x1, bh = b.y2 - b.y1;
        var ix = Math.max(0, Math.min(p.x2, b.x2) - Math.max(p.x1, b.x1)), iy = Math.max(0, Math.min(p.y2, b.y2) - Math.max(p.y1, b.y1));
        if (area > 0 && ix * iy / area >= 0.2 && cx >= b.x1 - 0.1 * bw && cx <= b.x2 + 0.1 * bw && p.y2 >= b.y1 + 0.3 * bh && p.y1 <= b.y2) { p.conductor = true; break; }
      }
    });
    return dets;
  }

  function contar(dets) {
    var c = {}; CLAVES.forEach(function (k) { c[k] = 0; });
    dets.forEach(function (d) { if (!d.conductor) c[CLASES[d.cls].k]++; });
    return c;
  }

  function anotar(canvas, dets, o) {
    o = o || {};
    var ctx = canvas.getContext('2d'), W = canvas.width;
    var fpx = o.fuente || Math.max(12, Math.min(22, Math.round(W / 70)));
    var lw = o.linea || Math.max(2, Math.min(4, Math.round(W / 400)));
    ctx.font = '600 ' + fpx + 'px Helvetica, Arial, sans-serif';
    ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
    var visibles = dets.filter(function (d) { return !d.conductor; });
    var porClase = {};
    visibles.forEach(function (d) { porClase[d.cls] = (porClase[d.cls] || 0) + 1; });
    visibles.forEach(function (d) {
      var info = CLASES[d.cls];
      ctx.strokeStyle = info.c; ctx.lineWidth = lw;
      ctx.strokeRect(d.x1, d.y1, d.x2 - d.x1, d.y2 - d.y1);
      if (porClase[d.cls] >= UMBRAL_GLOSARIO) return;
      var txt = info.n + (o.confianza === false ? '' : ' ' + Math.round(d.conf * 100) + '%');
      var tw = ctx.measureText(txt).width + 8, th = fpx + 6, ty = Math.max(0, d.y1 - th);
      ctx.fillStyle = info.c; ctx.fillRect(d.x1, ty, tw, th);
      ctx.fillStyle = '#ffffff'; ctx.fillText(txt, d.x1 + 4, ty + 3);
    });
    var agrup = Object.keys(porClase).filter(function (k) { return porClase[k] >= UMBRAL_GLOSARIO; })
      .sort(function (a, b) { return porClase[b] - porClase[a]; });
    if (agrup.length) {
      var fila = fpx + 8, pad = 8, sw = fpx, filas = agrup.map(function (k) { return CLASES[k].n + '  x' + porClase[k]; });
      var ancho = Math.max.apply(null, filas.map(function (t) { return ctx.measureText(t).width; })) + pad * 2 + sw + 8;
      var x0 = 8, y0 = o.yGlosario || 8;
      ctx.fillStyle = 'rgba(15,23,42,0.92)'; ctx.fillRect(x0, y0, ancho, pad * 2 + fila * filas.length);
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, ancho, pad * 2 + fila * filas.length);
      agrup.forEach(function (k, i) {
        var y = y0 + pad + i * fila;
        ctx.fillStyle = CLASES[k].c; ctx.fillRect(x0 + pad, y + 2, sw, sw);
        ctx.fillStyle = '#f8fafc'; ctx.fillText(filas[i], x0 + pad + sw + 8, y + 2);
      });
    }
    return canvas;
  }

  function graficoConteo(conteo) {
    var et = { peatones: 'Peatones', vehiculos: 'Vehículos', transporte_publico: 'Transp. público', ciclistas: 'Ciclistas', motocicletas: 'Motos', camiones: 'Carga' };
    var col = { peatones: '#10b981', vehiculos: '#3b82f6', transporte_publico: '#8b5cf6', ciclistas: '#06b6d4', motocicletas: '#f59e0b', camiones: '#ef4444' };
    var ks = CLAVES.filter(function (k) { return conteo[k] > 0; });
    if (!ks.length) return null;
    var W = 600, H = 320, c = nuevoCanvas(W, H), x = c.getContext('2d');
    x.fillStyle = '#0f172a'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#f8fafc'; x.font = 'bold 15px Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('Aforo detectado', W / 2, 26);
    var max = Math.max.apply(null, ks.map(function (k) { return conteo[k]; })), bw = Math.min(70, (W - 80) / ks.length - 14), base = H - 46, alto = H - 110;
    ks.forEach(function (k, i) {
      var h = Math.max(2, conteo[k] / max * alto), bx = 40 + i * ((W - 80) / ks.length) + ((W - 80) / ks.length - bw) / 2;
      x.fillStyle = col[k]; x.fillRect(bx, base - h, bw, h);
      x.fillStyle = '#f8fafc'; x.font = 'bold 13px Helvetica, Arial, sans-serif'; x.fillText(String(conteo[k]), bx + bw / 2, base - h - 6);
      x.fillStyle = '#94a3b8'; x.font = '12px Helvetica, Arial, sans-serif'; x.fillText(et[k], bx + bw / 2, base + 18);
    });
    return c.toDataURL('image/png');
  }

  function escalar(w, h, maxLado) { var r = Math.min(1, maxLado / Math.max(w, h)); return [Math.round(w * r), Math.round(h * r)]; }

  async function analizarImagen(archivo, progreso) {
    progreso && progreso('Cargando el motor de visión (la primera vez descarga unos 25 MB)...');
    await sesion();
    progreso && progreso('Detectando vehículos y personas en la imagen...');
    var img = await cargarImagen(archivo), wh = escalar(img.w, img.h, 1600);
    var lienzo = nuevoCanvas(wh[0], wh[1]); lienzo.getContext('2d').drawImage(img.src, 0, 0, wh[0], wh[1]);
    img.liberar();
    var dets = asignarConductores(await detectar(lienzo, wh[0], wh[1], 'mosaicos')), conteo = contar(dets);
    anotar(lienzo, dets);
    return { dataUrl: lienzo.toDataURL('image/jpeg', 0.88), conteo: conteo, total: sumar(conteo), grafico: graficoConteo(conteo) };
  }

  async function cargarImagen(archivo) {
    try {
      var b = await createImageBitmap(archivo);
      return { src: b, w: b.width, h: b.height, liberar: function () { if (b.close) b.close(); } };
    } catch (_) {
      var url = URL.createObjectURL(archivo);
      return new Promise(function (res, rej) {
        var im = new Image();
        im.onload = function () { res({ src: im, w: im.naturalWidth, h: im.naturalHeight, liberar: function () { URL.revokeObjectURL(url); } }); };
        im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('No pude leer la imagen. Prueba con un archivo JPG o PNG.')); };
        im.src = url;
      });
    }
  }

  function sumar(c) { return CLAVES.reduce(function (a, k) { return a + c[k]; }, 0); }

  function esperar(ev, el, ms) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { el.removeEventListener(ev, f); rej(new Error('El video no respondió al leer un fotograma.')); }, ms);
      function f() { clearTimeout(t); el.removeEventListener(ev, f); res(); }
      el.addEventListener(ev, f);
    });
  }

  async function ir(v, t) {
    if (Math.abs(v.currentTime - t) < 0.05) { await pausa(40); return v.readyState >= 2; }
    var listo = esperar('seeked', v, 10000).then(function () { return true; }, function () { return false; });
    v.currentTime = t;
    return listo;
  }

  async function analizarVideo(archivo, progreso) {
    progreso && progreso('Cargando el motor de visión (la primera vez descarga unos 25 MB)...');
    await sesion();
    var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
    var url = URL.createObjectURL(archivo); v.src = url;
    try {
      if (v.readyState < 2) {
        v.play().then(function () { v.pause(); }).catch(function () {});
        await esperar('loadeddata', v, 20000);
      }
      var dur = isFinite(v.duration) && v.duration > 0 ? v.duration : 1;
      var muestras = Math.max(1, Math.min(12, Math.ceil(dur * 2)));
      var wh = escalar(v.videoWidth || 640, v.videoHeight || 360, 960);
      var lienzo = nuevoCanvas(wh[0], wh[1]), ctx = lienzo.getContext('2d', { willReadFrequently: true });
      var pico = {}, suma = {}; CLAVES.forEach(function (k) { pico[k] = 0; suma[k] = 0; });
      var mejor = null, mejorTotal = -1, leidas = 0;
      for (var i = 0; i < muestras; i++) {
        progreso && progreso('Procesando video con visión artificial: fotograma ' + (i + 1) + ' de ' + muestras + '...');
        var t = muestras === 1 ? 0 : (dur * 0.98) * (i / (muestras - 1));
        if (!(await ir(v, t))) continue;
        leidas++;
        ctx.drawImage(v, 0, 0, wh[0], wh[1]);
        var dets = asignarConductores(await detectar(lienzo, wh[0], wh[1], 'mosaicos')), c = contar(dets), tot = sumar(c);
        CLAVES.forEach(function (k) { pico[k] = Math.max(pico[k], c[k]); suma[k] += c[k]; });
        if (tot > mejorTotal) { mejorTotal = tot; mejor = { dets: dets, img: ctx.getImageData(0, 0, wh[0], wh[1]) }; }
      }
      if (!mejor) throw new Error('No pude leer fotogramas de este video. Prueba con un MP4 (H.264) o con una imagen.');
      var prom = {}; CLAVES.forEach(function (k) { prom[k] = suma[k] / leidas; });
      var salida = nuevoCanvas(wh[0], wh[1]); salida.getContext('2d').putImageData(mejor.img, 0, 0); anotar(salida, mejor.dets);
      return { dataUrl: salida.toDataURL('image/jpeg', 0.85), conteo: pico, total: sumar(pico), grafico: graficoConteo(pico),
        duracion: Math.round(dur * 10) / 10, muestras: leidas, promedio: prom };
    } finally { URL.revokeObjectURL(url); }
  }

  var CORTOS = { 0: 'Peatones', 1: 'Ciclistas', 2: 'Autos', 3: 'Motos', 5: 'T. público', 7: 'Carga' };
  async function procesarCuadro(canvas) {
    var W = canvas.width, H = canvas.height;
    var dets = asignarConductores(await detectar(canvas, W, H, 'rapido')).filter(function (d) { return !d.conductor; });
    var por = {}; dets.forEach(function (d) { por[d.cls] = (por[d.cls] || 0) + 1; });
    var fila = 16, salida = nuevoCanvas(W, H + fila * 3 + 4), x = salida.getContext('2d');
    x.drawImage(canvas, 0, 0);
    x.lineWidth = 2;
    dets.forEach(function (d) { x.strokeStyle = CLASES[d.cls].c; x.strokeRect(d.x1, d.y1, d.x2 - d.x1, d.y2 - d.y1); });
    x.fillStyle = '#0f172a'; x.fillRect(0, H, W, fila * 3 + 4);
    x.font = '600 11px Helvetica, Arial, sans-serif'; x.textBaseline = 'top';
    x.fillStyle = '#10b981'; x.fillText('WASM | Aforo: ' + dets.length, 4, H + 3);
    var col = Math.floor(W / 3);
    Object.keys(CORTOS).filter(function (k) { return por[k]; }).forEach(function (k, i) {
      var px = 4 + (i % 3) * col, py = H + 3 + fila * (1 + Math.floor(i / 3));
      x.fillStyle = CLASES[k].c; x.fillRect(px, py + 2, 9, 9);
      x.fillStyle = '#f8fafc'; x.fillText(CORTOS[k] + ' ' + por[k], px + 13, py);
    });
    return { canvas: salida, total: dets.length };
  }

  root.URBIN_DET = { precargar: sesion, analizarImagen: analizarImagen, analizarVideo: analizarVideo, procesarCuadro: procesarCuadro,
    _prueba: { detectar: detectar, asignarConductores: asignarConductores, contar: contar, anotar: anotar, nms: nms } };
})(window);

async function ejecutarEnvioConsulta(texto, lat = null, lon = null) {
            if (isApiBusy) return;
            detenerEscritura();
    if (window.pedirNivelUrbin) await pedirNivelUrbin();
            const archivoAEnviar = currentFile;
            let esDoc = false;
            let esMedia = false;
            if (archivoAEnviar) {
                esDoc = /\.(pdf|txt|xml|svg|doc|docx)$/i.test(archivoAEnviar.name) || (archivoAEnviar.type && (archivoAEnviar.type.includes('pdf') || archivoAEnviar.type.includes('text')));
                esMedia = archivoAEnviar.type.startsWith('image/') || archivoAEnviar.type.startsWith('video/') || /\.(jpg|jpeg|png|webp|gif|bmp|mp4|avi|mov|webm|mkv)$/i.test(archivoAEnviar.name);
            }
            let mensajeUsuario = texto;
            if (!mensajeUsuario) {
                if (esDoc) {
                    mensajeUsuario = "Analiza detalladamente este documento técnico y extrae sus normativas y puntos clave.";
                } else if (esMedia) {
                    mensajeUsuario = "Analiza la escena vial y evalúa las condiciones de aforo y movilidad urbana con URBIN.";
                } else {
                    mensajeUsuario = "Consulta territorial.";
                }
            }
            try {
                const inp = document.getElementById('chat-input');
                if (inp && texto && (inp.value === texto || /^Dictamen Territorial Integral para /.test(inp.value || ''))) inp.value = '';
            } catch (_) {}
            appendMessage('user', mensajeUsuario, null, archivoAEnviar);
            loadingIndicatorOlmos.classList.remove('hidden');
            isApiBusy = true;
            const controller = new AbortController();
            envioActual = controller;
            pintarDetener();
            try {
                let url, options, local = null;
                const enNavegador = !!(archivoAEnviar && esMedia && !esDoc) && !(await cudaDirecto());
                if (controller.signal.aborted) return;
                if (enNavegador) {
                    if (!window.URBIN_DET) throw new Error('El motor de detección no se cargó. Recarga la página.');
                    const esVideoLocal = archivoAEnviar.type.startsWith('video/') || /\.(mp4|avi|mov|webm|mkv)$/i.test(archivoAEnviar.name);
                    const avance = (t) => { if (!controller.signal.aborted) loadingTextOlmos.textContent = t; };
                    local = esVideoLocal ? await URBIN_DET.analizarVideo(archivoAEnviar, avance) : await URBIN_DET.analizarImagen(archivoAEnviar, avance);
                    if (controller.signal.aborted) return;
                    loadingTextOlmos.textContent = 'Redactando el análisis con URBIN...';
                    url = `${API_BASE}/ub-analizar`;
                    options = {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            tipo: esVideoLocal ? 'video' : 'imagen', conteo: local.conteo, nombre: archivoAEnviar.name,
                            duracion: local.duracion || 0, muestras: local.muestras || 0, promedio: local.promedio || null,
                            dispositivo: 'el navegador (ONNX Runtime)', pregunta: mensajeUsuario
                        })
                    };
                } else if (archivoAEnviar) {
                    if (esDoc) {
                        loadingTextOlmos.textContent = "Analizando documento oficial y marco normativo con el API de OLMOS...";
                    } else if (archivoAEnviar.type.startsWith('video/') || /\.(mp4|avi|mov|webm|mkv)$/i.test(archivoAEnviar.name)) {
                        loadingTextOlmos.textContent = "Procesando video con visión artificial y URBIN...";
                    } else {
                        loadingTextOlmos.textContent = "Analizando imagen con visión artificial y URBIN...";
                    }
                    url = `${API_BASE}/ub-analizar`;
                    const formData = new FormData();
                    formData.append('pregunta', mensajeUsuario);
                    formData.append('prompt', mensajeUsuario);
                    formData.append('archivo', archivoAEnviar);
                    formData.append('file', archivoAEnviar);
                    formData.append('image', archivoAEnviar);
                    formData.append('session_id', sessionId);
                    if (ubicacionSeleccionadaManualmente && Number.isFinite(lat) && Number.isFinite(lon)) {
                        formData.append('lat', String(lat));
                        formData.append('lon', String(lon));
                    }
                    options = { method: 'POST', body: formData };
                } else {
                    loadingTextOlmos.textContent = "Consultando inteligencia territorial URBIN...";
                    url = `${API_BASE}/ub-chat`;
                    options = {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ pregunta: (window.__urbinCaso ? window.__urbinCaso + ': ' : '') + mensajeUsuario, usar_vector_store: true, session_id: sessionId, lat, lon, previa: window.__urbinPrevia || '', memoria: window.UrbinMem ? Object.assign({}, UrbinMem.get(), { nivel: UrbinMem.nivelElegido() || 'casual' }) : null })
                    };
                }
                const timeoutId = setTimeout(() => controller.abort(), 240000);
                options.signal = controller.signal;
                let response;
                try {
                    response = await fetch(url, options);
                } finally {
                    clearTimeout(timeoutId);
                }
                let data = null;
                const contentType = response.headers.get('content-type') || '';
                if (contentType.includes('application/json')) {
                    try { data = await response.json(); } catch (_) {}
                }
                if (!data) {
                    const rawText = await response.text().catch(() => '');
                    if (!response.ok) {
                        const hint = response.status === 502
                            ? 'El servidor no pudo completar la consulta (HTTP 502). Intenta de nuevo en unos segundos.'
                            : response.status === 504
                            ? 'La consulta tardó demasiado en procesarse (HTTP 504). Intenta de nuevo.'
                            : `El servidor devolvió un error HTTP ${response.status} (${response.statusText || 'Error'}).`;
                        throw new Error(hint);
                    }
                    try { data = JSON.parse(rawText); } catch (_) {
                        throw new Error(`El servidor respondió con formato no JSON (HTTP ${response.status}).`);
                    }
                }
                if (!response.ok) {
                    throw new Error(data.detail || data.error || data.message || `Error del servidor HTTP ${response.status}`);
                }
                if (controller.signal.aborted) return;
                if (!archivoAEnviar) window.__urbinPrevia = mensajeUsuario;
                if (window.UrbinMem && data.memoria) UrbinMem.set(data.memoria);
                appendMessage('assistant', data.respuesta_texto || data.respuesta || data.mensaje || data.texto || 'Análisis completado exitosamente.', {
                    media_base64: local ? local.dataUrl : (data.media_base64 || data.imagen_base64 || data.image_base64 || data.image || data.annotated_image),
                    media_type: local ? 'image' : (data.media_type || (esDoc ? 'document' : 'image')),
                    grafico_base64: local ? local.grafico : (data.grafico_base64 || data.grafica_base64),
                    conteo: data.conteo || data.counts || data.detecciones || data.detections,
                    contexto_gis: data.contexto_gis,
                    datos_normativos: data.datos_normativos,
                    sugerencias: data.sugerencias
                });
            } catch (err) {
                if (controller.detenidoPorUsuario) return;
                console.error("Error al consultar API / procesar imagen:", err);
                const tecnico = /onnx|wasm|session|tensor|ort\b|memory|out of bounds|webassembly|abort/i.test(String(err && err.message));
                const message = err.name === 'AbortError'
                    ? 'La consulta tardo demasiado en responder (tiempo de espera agotado). Intenta con una imagen o archivo mas ligero.'
                    : tecnico
                    ? 'No pude analizar ese archivo con el detector. Intenta de nuevo; si vuelve a pasar, prueba con una imagen JPG o PNG, o con un video MP4 mas corto.'
                    : `No se pudo procesar la solicitud: ${err.message || 'Error de conexion.'}\n\nIntenta de nuevo en unos segundos.`;
                appendMessage('assistant', message, null, null, { noGuardar: true });
            } finally {
                if (envioActual === controller) {
                    envioActual = null;
                    isApiBusy = false;
                    loadingIndicatorOlmos.classList.add('hidden');
                    limpiarArchivoSeleccionado();
                    pintarDetener();
                }
            }
        }
        if(chatFormOlmos) {
            chatFormOlmos.addEventListener('submit', (e) => {
                e.preventDefault();
                const text = chatInputOlmos.value.trim();
                if (!text && !currentFile) return;
                cancelarDictado();
                chatInputOlmos.value = '';
                ejecutarEnvioConsulta(text, selectedLat, selectedLng);
            });
        }
        async function descargarExcelDirecto(conteoObj = null) {
            const dataConteo = conteoObj || ultimoConteoGlobal;
            if (!dataConteo || Object.keys(dataConteo).length === 0) return alert("No hay datos de conteo disponibles para exportar.");
            try {
                const resp = await fetch(`${API_BASE}/ub-exportar_excel`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ conteo: dataConteo, lat: selectedLat, lon: selectedLng })
                });
                if (resp.ok) {
                    const blob = await resp.blob();
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = "URBIN_Reporte_Estadistico.xlsx";
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                } else { alert("Error al generar el reporte Excel."); }
            } catch (e) { alert("No se pudo conectar con el servidor para exportar Excel."); }
        }
        let streamActivo = null;
        let isProcessingFrame = false;
        let previousBlobUrl = null;
        let isApiBusy = false;
        let envioActual = null;
        let escrituraActiva = false;
        let pararEscritura = false;
        async function cudaDirecto() {
            try {
                const r = await fetch(`${API_BASE}/ub-health`, { cache: 'no-store' });
                const j = await r.json();
                return r.ok && j.cuda_available === true;
            } catch (_) { return false; }
        }
        function pintarDetener() {
            const parar = document.getElementById('chat-stop');
            const enviar = document.getElementById('chat-send');
            const activo = isApiBusy || escrituraActiva;
            if (parar) parar.classList.toggle('hidden', !activo);
            if (enviar) enviar.classList.toggle('hidden', activo);
        }
        function detenerEscritura() { if (escrituraActiva) pararEscritura = true; }
        function detenerRespuesta() {
            if (envioActual) {
                envioActual.detenidoPorUsuario = true;
                envioActual.abort();
                envioActual = null;
                isApiBusy = false;
                loadingIndicatorOlmos.classList.add('hidden');
                limpiarArchivoSeleccionado();
            }
            detenerEscritura();
            pintarDetener();
        }
        window.detenerRespuestaUrbin = detenerRespuesta;
        function copiarTexto(texto) {
            if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texto);
            return new Promise((ok, mal) => {
                const t = document.createElement('textarea');
                t.value = texto; t.style.position = 'fixed'; t.style.opacity = '0';
                document.body.appendChild(t); t.select();
                const hecho = document.execCommand('copy'); t.remove();
                if (hecho) ok(); else mal(new Error('sin permiso'));
            });
        }
        function botonAccion(icono, etiqueta, alPulsar) {
            const b = document.createElement('button');
            b.type = 'button'; b.className = 'ub-acc'; b.title = etiqueta; b.setAttribute('aria-label', etiqueta);
            b.innerHTML = `<i class="fa-solid ${icono}" aria-hidden="true"></i>`;
            b.addEventListener('click', (e) => { e.stopPropagation(); alPulsar(b.firstElementChild, b); });
            return b;
        }
        function ponerAcciones() {
            if (!chatHistoryOlmos) return;
            chatHistoryOlmos.querySelectorAll('.ub-accs').forEach(n => n.remove());
            const filas = Array.from(chatHistoryOlmos.children).filter(n => n.dataset.pregunta !== undefined || n.dataset.respuesta);
            const ultima = filas[filas.length - 1];
            if (!ultima) return;
            const pregunta = filas.filter(n => n.dataset.pregunta !== undefined).pop();
            const barra = document.createElement('div');
            barra.className = 'ub-accs';
            barra.appendChild(botonAccion('fa-copy', 'Copiar', (icono, boton) => {
                const texto = ultima.dataset.respuesta
                    ? (ultima.lastElementChild.firstElementChild.innerText || '').trim() : ultima.dataset.pregunta;
                const marcar = (clase, rotulo) => { icono.className = `fa-solid ${clase}`; boton.title = rotulo; boton.setAttribute('aria-label', rotulo); };
                copiarTexto(texto).then(() => marcar('fa-check', 'Copiado'), () => marcar('fa-xmark', 'No se pudo copiar'))
                    .finally(() => setTimeout(() => marcar('fa-copy', 'Copiar'), 1500));
            }));
            if (pregunta) barra.appendChild(botonAccion('fa-pen', 'Editar la pregunta', () => editarMensaje(pregunta, pregunta.dataset.pregunta)));
            const burbuja = ultima.lastElementChild, sugerencias = burbuja.querySelector('.ub-sugs');
            burbuja.insertBefore(barra, sugerencias);
        }
        function editarMensaje(fila, texto) {
            detenerRespuesta();
            const despues = [];
            for (let n = fila.nextElementSibling; n; n = n.nextElementSibling) despues.push(n);
            const repetidos = despues.filter(n => n.dataset.pregunta === texto).length;
            if (window.UrbinMem) {
                UrbinMem.recortar(texto, repetidos);
                if (fila.dataset.mem) UrbinMem.set(JSON.parse(fila.dataset.mem));
                const previa = UrbinMem.mensajes().filter(m => m.r === 'user').pop();
                window.__urbinPrevia = previa ? previa.t : '';
            }
            despues.forEach(n => n.remove());
            fila.remove();
            ponerAcciones();
            if (chatInputOlmos) { chatInputOlmos.value = texto; chatInputOlmos.focus({ preventScroll: true }); }
        }
        let modalVideoBlobUrl = null;
        function base64ToBlob(base64Data, defaultType = 'video/mp4') {
            if (!base64Data || typeof base64Data !== 'string') return null;
            const parts = base64Data.split(';base64,');
            const raw = parts.length > 1 ? parts[1] : parts[0];
            const mime = parts.length > 1 ? parts[0].replace('data:', '') : defaultType;
            const binary = atob(raw.replace(/\s+/g, ''));
            const len = binary.length;
            const buffer = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                buffer[i] = binary.charCodeAt(i);
            }
            return new Blob([buffer], { type: mime });
        }
        async function loopCamaraEnVivo() {
            const video = document.getElementById('webcamVideo');
            const liveImg = document.getElementById('liveFeedImg');
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
            const directApiBase = API_BASE;
            while (streamActivo) {
                if (isApiBusy) {
                    await new Promise(r => setTimeout(r, 250));
                    continue;
                }
                if (video.videoWidth > 0 && video.videoHeight > 0 && !isProcessingFrame) {
                    isProcessingFrame = true;
                    const targetWidth = Math.min(480, video.videoWidth);
                    canvas.width = targetWidth;
                    canvas.height = Math.round((targetWidth / video.videoWidth) * video.videoHeight);
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const inicio = performance.now();
                    const estado = (texto) => {
                        const el = document.getElementById('camStatus');
                        if (el && streamActivo) el.innerText = texto;
                    };
                    try {
                        let imageBlob;
                        if (conCuda) {
                            const original = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.7));
                            const r = await fetch(`${directApiBase}/ub-live_frame?session_id=${encodeURIComponent(sessionId)}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: original });
                            if (!r.ok) throw new Error('sin CUDA');
                            imageBlob = await r.blob();
                        } else {
                            if (!window.URBIN_DET) throw new Error('sin motor');
                            const cuadro = await URBIN_DET.procesarCuadro(canvas);
                            imageBlob = await new Promise(r => cuadro.canvas.toBlob(r, 'image/jpeg', 0.7));
                        }
                        if (streamActivo && !isApiBusy && imageBlob && imageBlob.size > 100) {
                            const newUrl = URL.createObjectURL(imageBlob);
                            liveImg.src = newUrl;
                            liveImg.classList.remove('hidden');
                            if (previousBlobUrl) URL.revokeObjectURL(previousBlobUrl);
                            previousBlobUrl = newUrl;
                            estado(`● EN VIVO (${Math.round(performance.now() - inicio)} ms)`);
                        }
                    } catch (e) {
                        estado('● SIN RESPUESTA');
                    } finally {
                        isProcessingFrame = false;
                    }
                }
                await new Promise(r => setTimeout(r, 120));
            }
        }
        async function toggleCamara() {
            const video = document.getElementById('webcamVideo');
            const liveImg = document.getElementById('liveFeedImg');
            const placeholder = document.getElementById('camPlaceholder');
            const statusText = document.getElementById('camStatus');
            const btn = document.getElementById('btnToggleCam');
            if (streamActivo) {
                streamActivo.getTracks().forEach(t => t.stop());
                streamActivo = null;
                isProcessingFrame = false;
                if (previousBlobUrl) {
                    URL.revokeObjectURL(previousBlobUrl);
                    previousBlobUrl = null;
                }
                video.pause();
                video.srcObject = null;
                video.classList.add('hidden');
                liveImg.classList.add('hidden');
                liveImg.removeAttribute('src');
                placeholder.classList.remove('hidden');
                statusText.innerText = "INACTIVA";
                statusText.classList.remove('text-green-600');
                btn.innerHTML = `<i class="fa-solid fa-video"></i> <span>Cámara Web</span>`;
                return;
            }
            const conCuda = await cudaDirecto();
            try {
                streamActivo = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: { ideal: "environment" }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false
                });
                video.srcObject = streamActivo;
                video.setAttribute("playsinline", "true");
                video.setAttribute("webkit-playsinline", "true");
                video.setAttribute("muted", "true");
                video.classList.remove('hidden');
                await video.play();
                placeholder.classList.add('hidden');
                statusText.innerText = "● EN VIVO";
                statusText.classList.add('text-green-600');
                btn.innerHTML = `<i class="fa-solid fa-stop"></i> <span>Detener Cámara</span>`;
                loopCamaraEnVivo();
            } catch (e) { alert("No se pudo iniciar la cámara. Verifica los permisos del navegador."); }
        }
        function resetCamara() {
            const sId = (typeof sessionId !== 'undefined' && sessionId) ? sessionId : '';
            const target = `${API_BASE}/ub-live_reset${sId ? '?session_id=' + encodeURIComponent(sId) : ''}`;
            fetch(target, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Session-ID': sId
                },
                body: JSON.stringify({ session_id: sId })
            }).catch(() => {});
        }
        function abrirYoloModal(mediaB64, countsJsonStr, mediaType = 'image') {
            const modal = document.getElementById('yolo-modal');
            const mediaContainer = document.getElementById('modalMediaContainer');
            const countsDiv = document.getElementById('yolo-counts');
            if (!modal || !mediaContainer) return;
            const isVideo = mediaType === 'video' || (typeof mediaB64 === 'string' && (mediaB64.startsWith('data:video/') || mediaB64.includes('video/mp4')));
            const safeSrc = normalizarBase64Media(mediaB64, isVideo ? 'video/mp4' : 'image/png');
            if (!safeSrc) return;
            mediaContainer.replaceChildren();
            if (isVideo) {
                const video = document.createElement('video');
                video.className = 'max-h-[60vh] max-w-full object-contain rounded-lg shadow';
                video.controls = true;
                video.autoplay = true;
                video.muted = true; 
                video.loop = true;
                video.playsInline = true;
                video.setAttribute('playsinline', 'true');
                video.setAttribute('webkit-playsinline', 'true');
                if (modalVideoBlobUrl) {
                    URL.revokeObjectURL(modalVideoBlobUrl);
                    modalVideoBlobUrl = null;
                }
                try {
                    const blob = base64ToBlob(safeSrc, 'video/mp4');
                    modalVideoBlobUrl = URL.createObjectURL(blob);
                    video.src = modalVideoBlobUrl;
                } catch (e) {
                    video.src = safeSrc;
                }
                video.onerror = () => {
                    console.warn("Fallo decodificación nativa de video en navegador. El archivo está disponible para descarga directa.");
                };
                mediaContainer.appendChild(video);
                const downloadBtn = document.createElement('a');
                downloadBtn.href = modalVideoBlobUrl || safeSrc;
                downloadBtn.download = 'aforo_analizado_urbin.mp4';
                downloadBtn.className = 'mt-3 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow transition';
                downloadBtn.innerHTML = '<i class="fa-solid fa-download"></i> <span>Descargar Video Analizado (MP4)</span>';
                mediaContainer.appendChild(downloadBtn);
                video.load();
                video.play().catch(() => {});
            } else {
                const img = document.createElement('img');
                img.src = safeSrc;
                img.alt = 'Resultado del análisis visual';
                img.className = 'max-h-[60vh] max-w-full object-contain rounded-lg shadow';
                mediaContainer.appendChild(img);
            }
            if (countsDiv) {
                countsDiv.replaceChildren();
                try {
                    const counts = typeof countsJsonStr === 'object' && countsJsonStr !== null ? countsJsonStr : JSON.parse(countsJsonStr || '{}');
                    if (counts && typeof counts === 'object' && Object.keys(counts).length > 0) {
                        ultimoConteoGlobal = counts;
                        for (const [key, val] of Object.entries(counts)) {
                            const row = document.createElement('div');
                            row.className = 'bg-slate-800 p-2.5 rounded-lg flex justify-between items-center text-xs text-white shadow-xs';
                            const label = document.createElement('span');
                            label.className = 'capitalize font-medium';
                            label.textContent = ({ vehiculos: 'Vehículos particulares', transporte_publico: 'Transporte público', camiones: 'Transporte de carga' })[key] || key.replace(/_/g, ' ');
                            const amount = document.createElement('span');
                            amount.className = 'bg-blue-600 px-2 py-0.5 rounded font-bold';
                            amount.textContent = String(val);
                            row.append(label, amount);
                            countsDiv.appendChild(row);
                        }
                    } else {
                        const emptyMsg = document.createElement('p');
                        emptyMsg.className = 'text-slate-400 text-xs italic text-center py-2';
                        emptyMsg.textContent = 'Sin conteo numérico registrado para esta captura.';
                        countsDiv.appendChild(emptyMsg);
                    }
                } catch (e) {}
            }
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        }
        function cerrarYoloModal() {
            const modal = document.getElementById('yolo-modal');
            modal.classList.remove('flex');
            modal.classList.add('hidden');
            const mediaContainer = document.getElementById('modalMediaContainer');
            if (mediaContainer) {
                const videos = mediaContainer.getElementsByTagName('video');
                for (let video of videos) {
                    video.pause();
                    video.removeAttribute('src');
                    video.load();
                }
                mediaContainer.replaceChildren();
            }
            if (modalVideoBlobUrl) {
                URL.revokeObjectURL(modalVideoBlobUrl);
                modalVideoBlobUrl = null;
            }
        }
        (function () {
            const root = document.documentElement;
            let hecho = false;
            function mostrar() {
                if (hecho) return;
                hecho = true;
                requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('app-ready')));
            }
            function listo() {
                const fuentes = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
                Promise.race([fuentes, new Promise(r => setTimeout(r, 2500))]).then(() => setTimeout(mostrar, 250));
            }
            if (document.readyState === 'complete') listo();
            else window.addEventListener('load', listo);
            setTimeout(mostrar, 10000);
        })();
        (function () {
            const s = document.createElement('script');
            s.src = 'js/ub-extras.js';
            document.body.appendChild(s);
        })();

(function () {
  'use strict';
  var lastName = '';
  function $(id) { return document.getElementById(id); }
  window.ubSetLocBar = function (name, sub, lat, lng) {
    lastName = name || '';
    var t = $('ub-loc-text'), b = $('ub-loc-btn');
    var ciudad = (sub || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var lugar = [name, ciudad.length > 1 ? ciudad[ciudad.length - 2] : ciudad[0]].filter(Boolean).join(', ');
    if (t) t.textContent = lugar + ' (' + Number(lat).toFixed(4) + ', ' + Number(lng).toFixed(4) + ')';
    if (b) b.disabled = false;
  };
  window.ubResetLocBar = function () {
    lastName = '';
    var t = $('ub-loc-text'), b = $('ub-loc-btn');
    if (t) t.textContent = 'Toca el mapa para elegir una ubicación';
    if (b) b.disabled = true;
  };
  window.ubConsultarUbicacion = function () {
    if (!Number.isFinite(selectedLat) || !Number.isFinite(selectedLng)) return;
    consultarUbicacionDirecta(selectedLat, selectedLng, lastName || 'el predio seleccionado');
  };
  window.ubLimpiarMapa = function () {
    try { limpiarMedicionAB(); } catch (e) {}
    try { limpiarMedicionPoligono(); } catch (e) {}
    try { limpiarBufferRadio(); } catch (e) {}
    try { modoHerramienta = null; } catch (e) {}
    ['tool-btn-ab', 'tool-btn-poly'].forEach(function (id) { var el = $(id); if (el) el.classList.remove('active'); });
    var hud = $('map-measurement-hud'); if (hud) hud.classList.add('hidden');
    try { actualizarBotonesEliminar(); } catch (e) {}
    document.querySelectorAll('.ub-chip[data-radio]').forEach(function (c) { c.classList.remove('activo'); });
  };
  function init() {
    var bar = $('ub-maptools');
    if (bar && window.L && L.DomEvent) { L.DomEvent.disableClickPropagation(bar); L.DomEvent.disableScrollPropagation(bar); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

(function () {
  'use strict';

  if (window.__ubQrInit) return;
  window.__ubQrInit = true;

  var DESTINO = 'competencias.html';
  var IMG_QR = 'img/qr-competencias.png';  
  var LIB_QR = 'js/ub-qrcode-generator.js';    

  if (/(^|\/)competencias(\.html)?$/i.test(location.pathname)) return;

  var urlAbsoluta;
  try { urlAbsoluta = new URL(DESTINO, location.href).href; } catch (_) { urlAbsoluta = DESTINO; }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'className') node.className = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    [].concat(children == null ? [] : children).forEach(function (c) {
      if (c == null || c === false) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }


  function qrSvg(texto) {
    var qr = window.qrcode(0, 'M');
    qr.addData(texto);
    qr.make();
    var n = qr.getModuleCount(), q = 4, d = '';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += 'M' + (c + q) + ' ' + (r + q) + 'h1v1h-1z';
      }
    }
    var t = n + q * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" class="ub-qr-svg" viewBox="0 0 ' + t + ' ' + t +
      '" shape-rendering="crispEdges" role="img" aria-label="Código QR que lleva a la página de competencias de UrbanBuild">' +
      '<path d="' + d + '" fill="currentColor"/></svg>';
  }

  var libPromesa = null;
  function cargarLib() {
    if (window.qrcode) return Promise.resolve();
    if (!libPromesa) {
      libPromesa = new Promise(function (ok, fail) {
        var s = document.createElement('script');
        s.src = LIB_QR;
        s.onload = function () { window.qrcode ? ok() : fail(new Error('qrcode no disponible')); };
        s.onerror = function () { libPromesa = null; fail(new Error('no cargó ' + LIB_QR)); };
        document.head.appendChild(s);
      });
    }
    return libPromesa;
  }

  function init() {
    if (document.getElementById('ub-qr-overlay')) return;

    
    var img = el('img', {
      className: 'ub-qr-img',
      src: IMG_QR,
      alt: 'Código QR que lleva a la página de competencias de UrbanBuild',
      width: '240',
      height: '240',
      decoding: 'async'
    });
    var qrBox = el('div', { className: 'ub-qr-box ub-qr-alto' });
    var status = el('p', { className: 'ub-qr-status', role: 'status', 'aria-live': 'polite' });
    var closeBtn = el('button', { type: 'button', className: 'ub-qr-x', 'aria-label': 'Cerrar' }, '×');
    var copyBtn = el('button', { type: 'button', className: 'ub-qr-btn ub-qr-sec' }, 'Copiar enlace');
    var openLink = el('a', { className: 'ub-qr-btn ub-qr-dl', href: DESTINO, target: '_blank', rel: 'noopener' }, 'Ver Competencias');

    var overlay = el('div', {
      className: 'ub-qr-overlay',
      id: 'ub-qr-overlay',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'ub-qr-title',
      'aria-describedby': 'ub-qr-desc'
    }, el('div', { className: 'ub-qr-modal' }, [
      closeBtn,
      el('h3', { id: 'ub-qr-title' }, 'Competencias de UrbanBuild'),
      el('p', { id: 'ub-qr-desc' }, 'Escanea el código con tu celular para ver las competencias del proyecto.'),
      qrBox,
      el('div', { className: 'ub-qr-actions' }, [openLink, copyBtn]),
      status
    ]));
    document.body.appendChild(overlay);

    img.addEventListener('error', function () {
      var fb = el('p', { className: 'ub-qr-fallback' }, 'No se pudo cargar el QR. Enlace: ' + urlAbsoluta);
      if (img.parentNode) img.parentNode.replaceChild(fb, img);
    });

    var trigger = el('button', {
      type: 'button',
      id: 'ub-qr-btn',
      className: 'text-gray-600 hover:text-hikred transition focus:outline-none p-2',
      title: 'QR de competencias',
      'aria-label': 'Ver código QR de competencias',
      'aria-haspopup': 'dialog'
    }, el('i', { className: 'fas fa-qrcode text-lg', 'aria-hidden': 'true' }));

    var admin = document.querySelector('nav a[title="Portal de Administración"]');
    var nav = document.querySelector('nav') || document.querySelector('header');
    if (admin && admin.parentNode) {
      admin.parentNode.insertBefore(trigger, admin);
    } else if (nav) {

      var cont = nav.querySelector('ul:last-of-type, div:last-of-type') || nav;
      cont.appendChild(trigger);
    } else {
      document.body.appendChild(trigger);
      trigger.classList.add('ub-qr-suelto');
    }

    var lastFocus = null, generado = false;

    function focusables() {
      return [].slice.call(overlay.querySelectorAll('a[href],button:not([disabled])'));
    }
    function openModal() {
      lastFocus = document.activeElement || trigger;
      status.textContent = '';
      overlay.classList.add('is-open');
      document.body.classList.add('ub-qr-lock');
      closeBtn.focus();
      if (!generado) {
        generado = true;
        cargarLib().then(function () {
          qrBox.innerHTML = qrSvg(urlAbsoluta);
        }).catch(function () { generado = false; qrBox.replaceChildren(img); });
      }
    }
    function closeModal() {
      overlay.classList.remove('is-open');
      document.body.classList.remove('ub-qr-lock');
      var back = lastFocus && lastFocus !== document.body && document.contains(lastFocus) ? lastFocus : trigger;
      back.focus();
    }

    trigger.addEventListener('click', openModal);
    closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeModal(); });

    document.addEventListener('keydown', function (e) {
      if (!overlay.classList.contains('is-open')) return;
      if (e.key === 'Escape') { e.preventDefault(); closeModal(); return; }
      if (e.key !== 'Tab') return;

      var f = focusables();
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!overlay.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    });

    function avisar(msg) { status.textContent = msg; }
    copyBtn.addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(urlAbsoluta).then(
          function () { avisar('Enlace copiado.'); },
          function () { avisar('No se pudo copiar. Enlace: ' + urlAbsoluta); }
        );
      } else {
        avisar('Copia este enlace: ' + urlAbsoluta);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
