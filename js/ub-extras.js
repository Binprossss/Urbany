/* ===== extras-orig.js ===== */
(function () {
    'use strict';
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function q(s, r) { return (r || document).querySelector(s); }
    function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
    function el(tag, attrs, html) {
        var n = document.createElement(tag);
        for (var k in (attrs || {})) n.setAttribute(k, attrs[k]);
        if (html) n.innerHTML = html;
        return n;
    }

    function skipLink() {
        var main = q('main');
        if (!main) return;
        if (!main.id) main.id = 'main-content';
        var a = el('a', { href: '#' + main.id, 'class': 'skip-link' }, 'Saltar al contenido');
        document.body.insertBefore(a, document.body.firstChild);
    }

    function progressBar() {
        var bar = el('div', { id: 'scroll-progress', 'aria-hidden': 'true' });
        document.body.appendChild(bar);
        var ticking = false;
        function upd() {
            var h = document.documentElement.scrollHeight - window.innerHeight;
            var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
            bar.style.transform = 'scaleX(' + p + ')';
            ticking = false;
        }
        window.addEventListener('scroll', function () {
            if (!ticking) { ticking = true; requestAnimationFrame(upd); }
        }, { passive: true });
        upd();
        return upd;
    }

    function backToTop() {
        var b = el('button', { id: 'back-to-top', type: 'button', 'aria-label': 'Volver arriba', title: 'Volver arriba' }, '<i class="fas fa-arrow-up"></i>');
        b.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        });
        document.body.appendChild(b);
        function vis() { b.classList.toggle('is-visible', window.scrollY > 600); }
        window.addEventListener('scroll', vis, { passive: true });
        vis();
    }

    function mobileMenu() {
        var nav = q('nav');
        var desk = nav && qa('a[href$=".html"]', nav).filter(function (a) { return a.parentElement && a.parentElement.className.indexOf('md:flex') > -1; });
        if (!nav || !desk || !desk.length) return;
        var icons = q('.flex.items-center.space-x-4', nav);
        if (!icons) return;
        var iconMap = { 'index.html': 'fa-house', 'estadisticas.html': 'fa-chart-bar', 'normatividad.html': 'fa-book', 'recomendaciones.html': 'fa-lightbulb', 'toma-de-decisiones.html': 'fa-users-cog' };
        var panel = el('div', { id: 'mobile-menu', role: 'menu' });
        desk.forEach(function (a) {
            var href = a.getAttribute('href');
            var link = el('a', { href: href, role: 'menuitem' }, '<i class="fas ' + (iconMap[href] || 'fa-circle') + '"></i><span>' + a.textContent.trim() + '</span>');
            if (/index\.html$/.test(href) && (/\/$|index\.html$/.test(location.pathname))) link.setAttribute('aria-current', 'page');
            panel.appendChild(link);
        });
        var tdd = el('a', { href: 'toma-de-decisiones.html', role: 'menuitem' }, '<i class="fas fa-users-cog"></i><span>Toma de Decisiones</span>');
        if (!desk.some(function (a) { return a.getAttribute('href') === 'toma-de-decisiones.html'; })) panel.appendChild(tdd);
        var btn = el('button', { id: 'menu-toggle', type: 'button', 'aria-label': 'Abrir menú', 'aria-expanded': 'false', 'aria-controls': 'mobile-menu' }, '<i class="fas fa-bars"></i>');
        icons.appendChild(btn); // junto a la lupa, al final de la barra
        nav.appendChild(panel);
        function close() { panel.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); btn.innerHTML = '<i class="fas fa-bars"></i>'; }
        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            var open = panel.classList.toggle('is-open');
            btn.setAttribute('aria-expanded', String(open));
            btn.innerHTML = open ? '<i class="fas fa-times"></i>' : '<i class="fas fa-bars"></i>';
        });
        document.addEventListener('click', function (e) { if (!nav.contains(e.target)) close(); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
        window.addEventListener('resize', function () { if (window.innerWidth >= 768) close(); });
    }

    function kpis() {
        var arq = q('#arquitectura');
        if (!arq || q('#kpi-strip')) return;
        var data = [
            { n: 9, l: 'Municipios de la ZMG' },
            { n: 5, l: 'Documentos normativos' },
            { n: 4, l: 'Módulos de análisis' },
            { n: 25903, l: 'Indicadores INEGI consultables' }
        ];
        var sec = el('section', { id: 'kpi-strip', 'aria-label': 'Cifras de la plataforma' });
        var grid = el('div', { 'class': 'kpi-grid' });
        data.forEach(function (d) {
            grid.appendChild(el('div', { 'class': 'kpi rv' }, '<div class="kpi-num" data-target="' + d.n + '">' + d.n.toLocaleString('es-MX') + '</div><div class="kpi-label">' + d.l + '</div>'));
        });
        sec.appendChild(grid);
        arq.parentNode.insertBefore(sec, arq);
        function animate(node) {
            var target = +node.getAttribute('data-target');
            if (reduce) return;
            var t0 = null, dur = 1400;
            function step(ts) {
                if (!t0) t0 = ts;
                var p = Math.min(1, (ts - t0) / dur);
                var eased = 1 - Math.pow(1 - p, 3);
                node.textContent = Math.round(target * eased).toLocaleString('es-MX');
                if (p < 1) requestAnimationFrame(step);
            }
            node.textContent = '0';
            requestAnimationFrame(step);
        }
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (en) {
                    if (en.isIntersecting) { animate(q('.kpi-num', en.target)); io.unobserve(en.target); }
                });
            }, { threshold: 0.4 });
            qa('.kpi', sec).forEach(function (k) { io.observe(k); });
        }
    }

    function reveal() {
        var items = qa('.card-architecture, .kpi');
        if (!items.length) return;
        if (!('IntersectionObserver' in window)) { items.forEach(function (n) { n.classList.add('rv-in'); }); return; }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) {
                if (en.isIntersecting) { en.target.classList.add('rv-in'); io.unobserve(en.target); }
            });
        }, { threshold: 0.15 });
        items.forEach(function (n, i) {
            n.classList.add('rv');
            n.style.transitionDelay = ((i % 4) * 80) + 'ms';
            io.observe(n);
        });
        setTimeout(function () { items.forEach(function (n) { n.classList.add('rv-in'); }); }, 6000);
    }

    function shortcuts() {
        var btn = q('button[data-click="toggleSearchModal"]');
        if (btn) btn.setAttribute('title', 'Buscar ( / )');
        document.addEventListener('keydown', function (e) {
            var m = q('#search-modal');
            if (!m || typeof window.toggleSearchModal !== 'function') return;
            var urbin = q('#olmosModalContainer');
            if (urbin && !urbin.classList.contains('hidden')) return;
            var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
            var open = !m.classList.contains('hidden');
            if (e.key === 'Escape' && open) { window.toggleSearchModal(); return; }
            if (!open && !typing && (e.key === '/' || ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')))) {
                e.preventDefault();
                window.toggleSearchModal();
            }
        });
    }

    function netToast() {
        var t = el('div', { id: 'net-toast', role: 'status', 'aria-live': 'polite' });
        document.body.appendChild(t);
        var timer;
        function show(msg, icon, cls, ms) {
            t.className = cls + ' is-visible';
            t.innerHTML = '<i class="fas ' + icon + '"></i><span>' + msg + '</span>';
            clearTimeout(timer);
            if (ms) timer = setTimeout(function () { t.classList.remove('is-visible'); }, ms);
        }
        window.addEventListener('offline', function () { show('Sin conexión a internet. Algunas funciones no estarán disponibles.', 'fa-wifi', 'is-offline', 0); });
        window.addEventListener('online', function () { show('Conexión restablecida', 'fa-circle-check', 'is-online', 2500); });
        if (navigator.onLine === false) show('Sin conexión a internet. Algunas funciones no estarán disponibles.', 'fa-wifi', 'is-offline', 0);
    }


    function toast(msg, icon) {
        var t = q('#net-toast');
        if (!t) return;
        t.className = 'is-online is-visible';
        t.innerHTML = '<i class="fas ' + (icon || 'fa-circle-check') + '"></i><span>' + msg + '</span>';
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { t.classList.remove('is-visible'); }, 2500);
    }
    function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

    function docsSection(anchor) {
        var docs = [
            ['Código Urbano', 'Código Urbano para el Estado de Jalisco', 'pdf/Codigo-Urbano.pdf', 'fa-landmark'],
            ['Reglamento de Zonificación', 'Usos de suelo y zonificación', 'pdf/Reglamento-Zonificacion.pdf', 'fa-map-location-dot'],
            ['Ley de Movilidad', 'Movilidad y transporte', 'pdf/Ley-Movilidad.pdf', 'fa-road'],
            ['Ley de Inclusión', 'Inclusión de personas con discapacidad', 'pdf/Ley-Inclusion.pdf', 'fa-universal-access'],
            ['Accesibilidad y discapacidad', 'Criterios de accesibilidad universal', 'pdf/Discapacitados.pdf', 'fa-wheelchair']
        ];
        var sec = el('section', { id: 'documentos', 'class': 'ub-section alt' });
        var html = '<div class="ub-wrap"><div class="ub-head"><h2>Documentos normativos</h2><div class="bar"></div><p>Consulta o descarga directamente el marco normativo que usa la plataforma.</p></div><div class="doc-grid">';
        docs.forEach(function (d) {
            html += '<a class="doc-card rv" href="' + d[2] + '" target="_blank" rel="noopener"><span class="doc-ico"><i class="fas ' + d[3] + '"></i></span><span><div class="doc-title">' + d[0] + '</div><div class="doc-sub">' + d[1] + ' · PDF</div></span><i class="fas fa-arrow-up-right-from-square doc-go"></i></a>';
        });
        sec.innerHTML = html + '</div></div>';
        anchor.parentNode.insertBefore(sec, anchor.nextSibling);
        return sec;
    }

    function faqSection(anchor) {
        var items = [
            ['¿Qué zona cubre la plataforma?', 'La Zona Metropolitana de Guadalajara (ZMG): Guadalajara, Zapopan, San Pedro Tlaquepaque, Tlajomulco de Zúñiga, Tonalá, El Salto, Ixtlahuacán de los Membrillos, Juanacatlán y Zapotlanejo.'],
            ['¿Qué normativa se consulta?', 'El Código Urbano para el Estado de Jalisco, el Reglamento de Zonificación, la Ley de Movilidad, la Ley de Inclusión y los criterios de accesibilidad. Puedes descargarlos en la sección de documentos normativos.'],
            ['¿Qué archivos puedo analizar con URBIN?', 'Imágenes (JPG, PNG, WEBP), videos (MP4, MOV) y documentos (PDF, TXT) de hasta 4 MB. También puedes activar tu cámara para el aforo en vivo.'],
            ['¿Cómo uso el asistente URBIN?', 'Con el botón flotante «URBIN IA» abajo a la derecha. Ahí puedes seleccionar un predio en el mapa, calcular COS/CUS, consultar indicadores INEGI y pedir dictámenes territoriales.<br><button type="button" data-click="toggleOlmosModal">Abrir URBIN</button>'],
            ['¿Cómo busco información rápidamente?', 'Usa la lupa del menú o presiona la tecla «/» (o Ctrl/Cmd + K) para abrir la búsqueda documental.']
        ];
        var sec = el('section', { id: 'faq', 'class': 'ub-section' });
        var html = '<div class="ub-wrap"><div class="ub-head"><h2>Preguntas frecuentes</h2><div class="bar"></div><p>Lo esencial para empezar a usar la plataforma.</p></div><div class="faq">';
        items.forEach(function (it) { html += '<details class="rv"><summary>' + it[0] + '</summary><div class="faq-body">' + it[1] + '</div></details>'; });
        sec.innerHTML = html + '</div></div>';
        anchor.parentNode.insertBefore(sec, anchor.nextSibling);
        return sec;
    }

    function footerTools() {
        var f = q('footer');
        if (!f || q('#ub-footer-tools')) return;
        var box = el('div', { id: 'ub-footer-tools' });
        box.innerHTML =
            '<a href="estadisticas.html">Estadísticas</a><a href="normatividad.html">Normativa</a><a href="recomendaciones.html">Recomendaciones</a><a href="toma-de-decisiones.html">Toma de decisiones</a><a href="#documentos">Documentos</a><a href="#faq">Preguntas frecuentes</a>' +
            '<span class="sep"></span>' +
            '<span id="ub-textsize" role="group" aria-label="Tamaño del texto">Texto <button type="button" class="ub-btn" data-ts="-1" aria-label="Reducir texto">A−</button><button type="button" class="ub-btn" data-ts="0" aria-label="Tamaño normal">A</button><button type="button" class="ub-btn" data-ts="1" aria-label="Aumentar texto">A+</button></span>' +
            '<button type="button" class="ub-btn" id="ub-share"><i class="fas fa-share-nodes"></i> Compartir</button>';
        f.insertBefore(box, f.firstChild);
        var sizes = [93.75, 100, 112.5, 125], idx = 1;
        var saved = parseInt(store('ub_textsize'), 10);
        if (saved >= 0 && saved < sizes.length) idx = saved;
        function apply() { document.documentElement.style.fontSize = sizes[idx] + '%'; store('ub_textsize', String(idx)); }
        if (idx !== 1) apply();
        box.addEventListener('click', function (e) {
            var b = e.target.closest('[data-ts]');
            if (!b) return;
            var d = parseInt(b.getAttribute('data-ts'), 10);
            idx = d === 0 ? 1 : Math.max(0, Math.min(sizes.length - 1, idx + d));
            apply();
        });
        q('#ub-share').addEventListener('click', function () {
            var data = { title: document.title, url: location.href.split('#')[0] };
            if (navigator.share) { navigator.share(data).catch(function () {}); return; }
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(data.url).then(function () { toast('Enlace copiado al portapapeles', 'fa-link'); }, function () { toast('No se pudo copiar el enlace', 'fa-triangle-exclamation'); });
            } else { toast('Copia el enlace desde la barra del navegador', 'fa-link'); }
        });
    }

    function searchChips() {
        var input = q('#search-input');
        if (!input || q('#search-chips')) return;
        var wrap = el('div', { id: 'search-chips' }, '<span class="lbl">Sugerencias:</span>');
        ['COS', 'CUS', 'Normativa', 'Rampas', 'Tráfico', 'Seguridad vial', 'Movilidad', 'Zonificación'].forEach(function (w) {
            var b = el('button', { type: 'button' }, w);
            b.addEventListener('click', function () {
                input.value = w;
                if (typeof window.performSearch === 'function') window.performSearch();
                input.focus();
            });
            wrap.appendChild(b);
        });
        input.parentNode.parentNode.insertBefore(wrap, input.parentNode.nextSibling);
    }

    function themeColor() {
        if (q('meta[name="theme-color"]')) return;
        document.head.appendChild(el('meta', { name: 'theme-color', content: '#D7150E' }));
    }

    function extras2() {
        var arq = q('#arquitectura');
        if (arq) { var d = docsSection(arq); faqSection(d); }
        footerTools();
        searchChips();
        themeColor();

        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('rv-in'); io.unobserve(en.target); } }); }, { threshold: 0.12 });
            qa('#documentos .rv, #faq .rv').forEach(function (n) { io.observe(n); });
        } else { qa('#documentos .rv, #faq .rv').forEach(function (n) { n.classList.add('rv-in'); }); }
    }

    function heroArrows() {
        var hero = q('#hero-section');
        if (!hero || q('.hero-arrow', hero)) return;
        function dots() { return qa('#hero-dots .hero-dot'); }
        function step(d) {
            var ds = dots();
            if (!ds.length) return;
            var cur = 0;
            ds.forEach(function (b, i) { if (b.classList.contains('is-active')) cur = i; });
            ds[(cur + d + ds.length) % ds.length].click();
        }
        function make(cls, label, icon, d) {
            var b = el('button', { type: 'button', 'class': 'hero-arrow ' + cls, 'aria-label': label }, '<i class="fas ' + icon + '"></i>');
            b.addEventListener('click', function (e) { e.stopPropagation(); step(d); });
            b.addEventListener('keydown', function (e) { e.stopPropagation(); });
            hero.appendChild(b);
        }
        make('prev', 'Slide anterior', 'fa-chevron-left', -1);
        make('next', 'Slide siguiente', 'fa-chevron-right', 1);
        var x0 = null, y0 = null, swiped = false;
        hero.addEventListener('touchstart', function (e) {
            var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; swiped = false;
        }, { passive: true });
        hero.addEventListener('touchend', function (e) {
            if (x0 === null) return;
            var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
            x0 = null;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; step(dx < 0 ? 1 : -1); }
        }, { passive: true });

        hero.addEventListener('click', function (e) {
            if (swiped) { e.stopImmediatePropagation(); e.preventDefault(); swiped = false; }
        }, true);
    }


    function startAtHero() {
        try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
        function top() {
            if (location.hash) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }
        top();
        window.addEventListener('pageshow', function (e) { if (e.persisted) top(); });
    }

    function quickCalc() {
        var anchor = q('#documentos');
        if (!anchor || q('#calculadora')) return;
        var sec = el('section', { id: 'calculadora', 'class': 'ub-section alt' });
        sec.innerHTML =
            '<div class="ub-wrap"><div class="ub-head"><h2>Calculadora rápida COS / CUS</h2><div class="bar"></div><p>Estima en segundos cuánto puedes construir en un predio. Es una referencia: el dictamen completo se genera con URBIN.</p></div>' +
            '<div class="calc-box rv">' +
            '<div class="calc-fields">' +
            '<div><label for="qc-sup">Superficie del predio (m²)</label><input id="qc-sup" type="number" autocomplete="off" inputmode="decimal" min="1" step="any" value="350"></div>' +
            '<div class="calc-row"><div><label for="qc-cos">COS permitido</label><input id="qc-cos" type="number" autocomplete="off" inputmode="decimal" min="0.1" max="1" step="0.05" value="0.70"></div>' +
            '<div><label for="qc-cus">CUS permitido</label><input id="qc-cus" type="number" autocomplete="off" inputmode="decimal" min="0.1" max="10" step="0.1" value="2.10"></div></div>' +
            '<div><label for="qc-niv">Niveles máximos</label><input id="qc-niv" type="number" autocomplete="off" inputmode="numeric" min="1" max="50" step="1" value="4"></div>' +
            '</div>' +
            '<div class="calc-res" aria-live="polite">' +
            '<div class="r"><span>Área máxima de desplante</span><strong id="qc-r1">—</strong></div>' +
            '<div class="r main"><span>Superficie máxima construible</span><strong id="qc-r2">—</strong></div>' +
            '<div class="r"><span>Área libre mínima</span><strong id="qc-r3">—</strong></div>' +
            '<div class="r"><span>Niveles que alcanza el CUS</span><strong id="qc-r4">—</strong></div>' +
            '<p class="note">Desplante = superficie × COS · Construible = superficie × CUS · Área libre = superficie − desplante. Los coeficientes reales dependen de la zonificación del predio.</p>' +
            '<button type="button" data-click="toggleOlmosModal">Obtener dictamen completo con URBIN</button>' +
            '</div></div></div>';
        anchor.parentNode.insertBefore(sec, anchor);
        var f = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        function num(id) { var v = parseFloat(q('#' + id).value); return isFinite(v) && v > 0 ? v : 0; }
        function calc() {
            var s = num('qc-sup'), cos = Math.min(1, num('qc-cos')), cus = num('qc-cus'), niv = num('qc-niv');
            var des = s * cos, con = s * cus, lib = s - des;
            q('#qc-r1').textContent = s && cos ? f.format(des) + ' m²' : '—';
            q('#qc-r2').textContent = s && cus ? f.format(con) + ' m²' : '—';
            q('#qc-r3').textContent = s && cos ? f.format(lib) + ' m²' : '—';
            var lv = des > 0 ? con / des : 0;
            q('#qc-r4').textContent = lv ? (niv ? Math.min(lv, niv) : lv).toFixed(1) + (niv && lv > niv ? ' (tope ' + niv + ')' : '') : '—';
        }
        ['qc-sup', 'qc-cos', 'qc-cus', 'qc-niv'].forEach(function (id) { q('#' + id).addEventListener('input', calc); });
        calc();
        observeNew('#calculadora .rv');
    }

    function observeNew(sel) {
        var nodes = qa(sel);
        if (!('IntersectionObserver' in window)) { nodes.forEach(function (n) { n.classList.add('rv-in'); }); return; }
        var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('rv-in'); io.unobserve(en.target); } }); }, { threshold: 0.1 });
        nodes.forEach(function (n) { io.observe(n); });
    }



    function heroInfo() {
        var hero = q('#hero-section');
        if (!hero || q('#hero-info')) return;
        var data = [
            ['Plataforma', ['9 municipios de la ZMG', '4 módulos de análisis', 'Normativa vigente de Jalisco']],
            ['Estadísticas', ['Aforo vehicular y peatonal', 'Conteo por foto o video', 'Datos de demostración']],
            ['Normativa', ['Código Urbano de Jalisco', 'Reglamento de Zonificación', 'Leyes de Movilidad e Inclusión']],
            ['Recomendaciones', ['Guía visual y estructural', 'Con fundamento normativo', 'Lista para presentar']],
            ['Decisiones', ['Priorización por impacto', 'Planeación de la inversión', 'Panel ejecutivo']],
            ['URBIN IA', ['Mapa y selección de predios', 'COS / CUS e indicadores INEGI', 'Archivos de hasta 4 MB']]
        ];
        var panel = el('div', { id: 'hero-info', 'aria-hidden': 'true', 'data-parallax': '-0.4', 'data-parallax-origin': 'top', 'data-parallax-mouse': '-18' });
        var count = el('div', { id: 'hero-count', 'aria-hidden': 'true' }, '<div class="in"><span></span></div>');
        var timer = el('div', { id: 'hero-timer', 'aria-hidden': 'true' }, '<i></i>');
        hero.appendChild(panel); hero.appendChild(count); hero.appendChild(timer);
        function pad(n) { return (n < 10 ? '0' : '') + n; }
        function paint(i) {
            var d = data[i] || data[0];
            panel.innerHTML = '<div class="hi-top"><span class="hi-lbl">' + d[0] + '</span><span class="hi-num">' + pad(i + 1) + '<small> / ' + pad(data.length) + '</small></span></div><ul>' +
                d[1].map(function (t) { return '<li><i class="fas fa-check"></i><span>' + t + '</span></li>'; }).join('') + '</ul>';
            q('span', count).textContent = pad(i + 1) + ' / ' + pad(data.length);
            var bar = q('i', timer);
            bar.classList.remove('run');
            void bar.offsetWidth;
            bar.classList.add('run');
        }
        function current() {
            var ds = qa('#hero-dots .hero-dot'), cur = 0;
            ds.forEach(function (b, i) { if (b.classList.contains('is-active')) cur = i; });
            return cur;
        }
        var last = -1;
        function sync() {
            var c = current();
            if (c === last) return;
            last = c;
            panel.classList.add('is-swap');
            setTimeout(function () { paint(c); panel.classList.remove('is-swap'); }, last < 0 ? 0 : 300);
        }
        paint(current()); last = current();
        var box = q('#hero-dots');
        if (box && 'MutationObserver' in window) new MutationObserver(sync).observe(box, { attributes: true, subtree: true, attributeFilter: ['class'] });
    }

    function masFeatures() {
        if (q('#mas-loader')) return;
        document.head.appendChild(el('meta', { id: 'mas-loader' }));
        ubMasIniciar();
    }

    function init() {
        try { startAtHero(); } catch (e) {}
        try { masFeatures(); } catch (e) {}
        [skipLink, progressBar, backToTop, mobileMenu, kpis, reveal, shortcuts, netToast, extras2, quickCalc, heroArrows, heroInfo].forEach(function (fn) {
            try { fn(); } catch (e) { if (window.console) console.warn('extras:', fn.name, e); }
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();

/* ===== archivos.js ===== */
(function () {
  'use strict';
  var TIPOS = [
    { label: 'Foto', icon: 'fa-image', accept: 'image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp' },
    { label: 'Video', icon: 'fa-video', accept: 'video/*,.mp4,.mov,.avi,.mkv,.webm' }
  ];
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (html) n.innerHTML = html;
    return n;
  }
  function init() {
    var yolo = $('view-section-yolo');
    var up = $('section-upload');
    var cam = $('section-webcam');
    var input = $('file-input');
    var zone = $('drop-zone');
    var preview = $('file-preview');
    if (!yolo || !up || !input || !zone || !preview || yolo.getAttribute('data-archivos')) return;
    yolo.setAttribute('data-archivos', '1');
    var acceptTodo = input.getAttribute('accept') || '';
    var primero = yolo.firstElementChild;
    yolo.insertBefore(up, primero);
    if (cam) yolo.insertBefore(cam, primero);
    function mostrar() {
      up.classList.remove('hidden');
      if (cam) cam.classList.remove('hidden');
    }
    mostrar();
    var h = up.querySelector('h3');
    if (h) h.innerHTML = '<i class="fa-solid fa-cloud-arrow-up text-rose-600"></i> Cargar archivos';
    var ps = zone.querySelectorAll('p');
    if (ps[0]) ps[0].textContent = 'Arrastra aquí o toca para elegir un archivo';
    if (ps[1]) ps[1].textContent = 'Fotos y videos (hasta 4 MB)';
    var fila = el('div', { id: 'archivos-tipos', class: 'grid grid-cols-2 gap-2 mt-2' });
    TIPOS.forEach(function (t) {
      var b = el('button', {
        type: 'button',
        class: 'flex flex-col items-center gap-1 py-2 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:border-rose-400 hover:text-rose-600 transition'
      }, '<i class="fa-solid ' + t.icon + ' text-base text-rose-500" aria-hidden="true"></i><span>' + t.label + '</span>');
      b.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        acceptTodo = input.getAttribute('accept') || acceptTodo;
        input.setAttribute('accept', t.accept);
        input.click();
      });
      fila.appendChild(b);
    });
    zone.insertAdjacentElement('afterend', fila);
    function restaurarAccept() { if (acceptTodo) input.setAttribute('accept', acceptTodo); }
    input.addEventListener('change', function () { setTimeout(restaurarAccept, 0); });
    input.addEventListener('cancel', restaurarAccept);
    zone.addEventListener('click', function (e) { if (e.target !== input) restaurarAccept(); }, true);
    var caja = el('div', { id: 'archivos-analizar-box', class: 'mt-2 flex-col gap-2' });
    caja.style.display = 'none';
    var pregunta = el('input', {
      type: 'text',
      id: 'archivos-pregunta',
      maxlength: '300',
      autocomplete: 'off',
      'aria-label': 'Pregunta opcional sobre el archivo',
      placeholder: 'Pregunta opcional (ej. cuenta peatones y bicicletas)',
      class: 'w-full p-2 border border-slate-300 rounded-lg text-xs bg-white text-slate-800'
    });
    var analizar = el('button', {
      type: 'button',
      id: 'archivos-analizar',
      class: 'w-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold py-2.5 rounded-lg shadow transition flex items-center justify-center gap-1.5'
    }, '<i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i><span>Analizar con URBIN</span>');
    caja.append(pregunta, analizar);
    preview.insertAdjacentElement('afterend', caja);
    function sincronizar() {
      caja.style.display = preview.classList.contains('hidden') ? 'none' : 'flex';
    }
    try { new MutationObserver(sincronizar).observe(preview, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
    sincronizar();
    analizar.addEventListener('click', function () {
      if (typeof isApiBusy !== 'undefined' && isApiBusy) {
        alert('Hay una consulta en proceso. Espera a que termine.');
        return;
      }
      if (typeof ejecutarEnvioConsulta !== 'function') return;
      var q = (pregunta.value || '').trim();
      pregunta.value = '';
      if (window.innerWidth < 768 && typeof window.cambiarTabMobile === 'function') window.cambiarTabMobile('chat');
      var lat = typeof selectedLat !== 'undefined' ? selectedLat : null;
      var lng = typeof selectedLng !== 'undefined' ? selectedLng : null;
      ejecutarEnvioConsulta(q || null, lat, lng);
    });
    pregunta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); analizar.click(); }
    });
    var suprimir = false;
    var tabOriginal = window.cambiarTabMobile;
    if (typeof tabOriginal === 'function') {
      window.cambiarTabMobile = function (tab) {
        if (suprimir && tab === 'chat') return;
        var r = tabOriginal.apply(this, arguments);
        mostrar();
        return r;
      };
    }
    var handleOriginal = window.handleFile;
    if (typeof handleOriginal === 'function') {
      window.handleFile = function (f) {
        suprimir = true;
        try { return handleOriginal.apply(this, arguments); } finally { suprimir = false; }
      };
      window.handleFile.__mas = handleOriginal.__mas;
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ===== rag-engine.js ===== */
(function (root) {
  'use strict';
  var STOP = ('a al algo ante con contra cual cuando de del desde donde el ella ellos en entre es esa ese eso esta este esto ' +
    'la las le les lo los me mi mas muy no nos o para pero por que se si sin sobre su sus te tu un una uno unos unas y ya ' +
    'como cual cuales debe deben puede pueden ser son hay tiene tienen sea sean').split(' ');
  var STOPSET = Object.create(null); STOP.forEach(function (w) { STOPSET[w] = 1; });
  var SIN = {
    banqueta: ['acera', 'andador'], acera: ['banqueta'], discapacidad: ['accesibilidad', 'inclusion'],
    accesibilidad: ['discapacidad', 'rampa'], rampa: ['pendiente', 'accesibilidad'], peaton: ['peatonal', 'transeunte'],
    bicicleta: ['ciclovia', 'ciclista'], ciclovia: ['bicicleta', 'ciclista'], vehiculo: ['automovil', 'auto'],
    estacionamiento: ['cajon', 'aparcamiento'], uso: ['destino', 'zonificacion'], suelo: ['zonificacion', 'territorio'],
    construir: ['edificacion', 'construccion'], licencia: ['permiso', 'autorizacion'], altura: ['niveles', 'cuerpo'],
    transporte: ['movilidad', 'transito'], movilidad: ['transporte', 'transito'], multa: ['sancion', 'infraccion'],
    sancion: ['multa', 'infraccion'], densidad: ['habitantes', 'vivienda'],
    bloquear: ['obstruir', 'obstruccion', 'obstaculo'], obstruir: ['bloquear', 'obstaculo']
  };
  function plano(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  function stem(w) {
    if (w.length <= 4) return w;
    var r = [['amientos', 6], ['imientos', 6], ['aciones', 5], ['uciones', 5], ['amiento', 5], ['imiento', 5],
             ['adoras', 5], ['adores', 5], ['mente', 5], ['acion', 5], ['ucion', 5], ['ables', 4], ['ibles', 4],
             ['idad', 4], ['ivas', 4], ['ivos', 4], ['ando', 4], ['iendo', 4], ['ados', 4], ['adas', 4], ['idos', 4],
             ['idas', 4], ['es', 3], ['as', 3], ['os', 3], ['s', 3]];
    var out = w;
    for (var i = 0; i < r.length; i++) {
      var suf = r[i][0];
      if (w.length - suf.length >= r[i][1] - 1 && w.slice(-suf.length) === suf) { out = w.slice(0, -suf.length); break; }
    }
    if (out.length > 4 && /[aeo]$/.test(out)) out = out.slice(0, -1);
    return out;
  }
  function tokens(s) {
    var out = [], t = plano(s).split(/[^a-z0-9]+/);
    for (var i = 0; i < t.length; i++) if (t[i] && !STOPSET[t[i]] && (t[i].length > 1 || /\d/.test(t[i]))) out.push(stem(t[i]));
    return out;
  }
  function Index(data) {
    var self = this;
    this.docs = data.docs; this.chunks = data.chunks;
    this.inv = Object.create(null); this.len = []; this.plain = [];
    var total = 0;
    data.chunks.forEach(function (c, i) {
      var head = (data.docs[c.d].title + ' ' + (c.ref || '') + ' ' + (c.h || ''));
      var tk = tokens(c.t), th = tokens(head), tf = Object.create(null);
      tk.forEach(function (w) { tf[w] = (tf[w] || 0) + 1; });
      th.forEach(function (w) { tf[w] = (tf[w] || 0) + 2; });
      self.len[i] = tk.length + th.length * 2; total += self.len[i];
      self.plain[i] = plano(c.t);
      for (var w in tf) (self.inv[w] = self.inv[w] || []).push([i, tf[w]]);
    });
    this.avg = total / Math.max(1, data.chunks.length);
    this.N = data.chunks.length;
  }
  Index.prototype.search = function (query, opts) {
    opts = opts || {};
    var k = opts.k || 6, K1 = 1.2, B = 0.75, self = this;
    var base = tokens(query), qplain = plano(query);
    if (!base.length) return [];
    var weights = Object.create(null);
    base.forEach(function (w) { weights[w] = 1; });
    plano(query).split(/[^a-z0-9]+/).forEach(function (raw) {
      (Object.prototype.hasOwnProperty.call(SIN, raw) ? SIN[raw] : []).forEach(function (s) { var st = stem(s); if (!weights[st]) weights[st] = 0.5; });
    });
    var score = Object.create(null);
    for (var w in weights) {
      var post = this.inv[w]; if (!post) continue;
      var idf = Math.log(1 + (this.N - post.length + 0.5) / (post.length + 0.5));
      for (var j = 0; j < post.length; j++) {
        var i = post[j][0], f = post[j][1];
        var s = idf * (f * (K1 + 1)) / (f + K1 * (1 - B + B * this.len[i] / this.avg));
        score[i] = (score[i] || 0) + s * weights[w];
      }
    }
    var am = qplain.match(/art(?:iculo|\.)?\s*(\d+[a-z0-9.\-]*)/);
    var bigr = [], pw = qplain.split(/[^a-z0-9]+/).filter(function (x) { return x && !STOPSET[x]; });
    for (var b = 0; b < pw.length - 1; b++) bigr.push(pw[b] + ' ' + pw[b + 1]);
    Object.keys(score).forEach(function (key) {
      var i = +key, bonus = 1;
      bigr.forEach(function (g) { if (self.plain[i].indexOf(g) !== -1) bonus += 0.25; });
      if (am && plano(self.chunks[i].ref) === 'art. ' + am[1]) bonus += 1.5;
      score[i] *= bonus;
    });
    if (am) this.chunks.forEach(function (c, i) {
      if (score[i] === undefined && plano(c.ref) === 'art. ' + am[1]) score[i] = 1;
    });
    var ids = Object.keys(score).map(Number).sort(function (a, b) { return score[b] - score[a]; });
    var porDoc = Object.create(null), res = [], top = score[ids[0]] || 1;
    for (var n = 0; n < ids.length && res.length < k; n++) {
      var c = this.chunks[ids[n]];
      if ((porDoc[c.d] = (porDoc[c.d] || 0) + 1) > 2 && res.length < k - 1) continue;
      if (score[ids[n]] < top * 0.25) break;
      res.push({ chunk: c, doc: this.docs[c.d], score: score[ids[n]] / top, raw: score[ids[n]] });
    }
    return res;
  };
  function snippet(text, query, max) {
    max = max || 280;
    var terms = plano(query).split(/[^a-z0-9]+/).filter(function (x) { return x.length > 2 && !STOPSET[x]; });
    var p = plano(text), pos = -1;
    for (var i = 0; i < terms.length && pos < 0; i++) pos = p.indexOf(terms[i]);
    var start = Math.max(0, (pos < 0 ? 0 : pos) - 70), end = Math.min(text.length, start + max);
    var s = (start > 0 ? '… ' : '') + text.slice(start, end) + (end < text.length ? ' …' : '');
    s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // Las entidades (&amp; &lt; &gt;) se respetan para que un término como "amp" no las rompa.
    terms.forEach(function (t) {
      var re = new RegExp('(&[a-z]+;)|(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\w*)', 'gi');
      s = s.replace(re, function (m, ent, hit) { return ent ? ent : '<mark>' + hit + '</mark>'; });
    });
    return s;
  }
  var api = { Index: Index, tokens: tokens, stem: stem, snippet: snippet };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.UrbanRAG = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* ===== buscar.js ===== */
(function () {
  'use strict';
  var BIBLIOTECA = 'biblioteca.html';
  var API_BUSCAR = '/api/ub-buscar';
  var local = window.performSearch;
  if (typeof local !== 'function') { try { console.warn('[RAG] performSearch no existe'); } catch (e) {} return; }
  var timer = null, lastQuery = '';
  function $(id) { return document.getElementById(id); }
  function el(tag, css, txt) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (txt != null) n.textContent = txt;
    return n;
  }
  function encabezado() {
    var ns = document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,span,div,label');
    for (var i = 0; i < ns.length; i++) {
      if (!ns[i].children.length && /resultados en la base documental/i.test(ns[i].textContent || '')) return ns[i];
    }
    return null;
  }
  function campo() {
    var h = encabezado(), n = h;
    while (n && n !== document.body) {
      var i = n.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file])');
      if (i) return i;
      n = n.parentNode;
    }
    return document.querySelector('input[type="search"], input[id*="search" i], input[id*="buscar" i]');
  }
  function consulta(arg) {
    if (typeof arg === 'string' && arg.trim()) return arg.trim();
    var i = campo();
    return i ? i.value.trim() : '';
  }
  function panel() {
    var p = $('rag-box');
    if (p && document.body.contains(p)) return p;
    var h = encabezado();
    var host = h ? h.parentNode : $('search-results');
    if (!host) return null;
    p = el('div', 'margin:0 0 18px');
    p.id = 'rag-box';
    var cont = el('div'); cont.id = 'rag-results';
    p.appendChild(cont);
    if (h) host.insertBefore(p, h.nextSibling); else host.insertBefore(p, host.firstChild);
    return p;
  }
  function enlace(q) {
    var p = $('rag-box'); if (!p) return;
    var v = $('rag-lib'); if (v) v.remove();
    var a = el('a', 'display:inline-block;margin-top:10px;font-size:13px;font-weight:600;color:#D7150E;text-decoration:none', 'Abrir en Biblioteca de documentos →');
    a.id = 'rag-lib';
    a.href = BIBLIOTECA + '?q=' + encodeURIComponent(q);
    p.appendChild(a);
  }
  function estado(txt) {
    var p = panel(); if (!p) return;
    var c = $('rag-results'); c.textContent = '';
    c.appendChild(el('div', 'font-size:13px;color:#6b7280', txt));
    var b = $('rag-ask'); if (b) b.remove();
    var v = $('rag-lib'); if (v) v.remove();
    p.style.display = '';
  }
  function ocultar() { var p = $('rag-box'); if (p) p.style.display = 'none'; }
  // Mientras llega la respuesta: la silueta de tres resultados, y el texto solo para lectores de pantalla.
  function esqueleto() {
    estado('Buscando en la normatividad…');
    var c = $('rag-results'); if (!c) return;
    c.firstChild.className = 'ub-skel-oculto';
    c.firstChild.setAttribute('role', 'status');
    for (var n = 0; n < 3; n++) {
      var t = el('div'); t.className = 'ub-skel-card'; t.setAttribute('aria-hidden', 'true');
      ['55%', '100%', '80%'].forEach(function (ancho) { var l = el('span'); l.className = 'ub-skel'; l.style.width = ancho; t.appendChild(l); });
      c.appendChild(t);
    }
  }
  function pintar(q, res) {
    var p = panel(); if (!p) return;
    var c = $('rag-results'); c.textContent = '';
    var viejo = $('rag-ask'); if (viejo) viejo.remove();
    if (!res.length) { estado('Sin coincidencias en los PDFs normativos para "' + q + '".'); enlace(q); return; }
    // Un solo botón para toda la sección: pregunta a URBIN por lo que se buscó.
    if (typeof window.consultarUrbin === 'function') {
      var preguntar = el('button', 'width:100%;font-size:13px;font-weight:700;border-radius:999px;padding:10px 14px;margin-bottom:4px;cursor:pointer;border:1px solid #D7150E;background:#D7150E;color:#fff', 'Preguntar a URBIN sobre "' + q + '"');
      preguntar.type = 'button';
      preguntar.id = 'rag-urbin';
      preguntar.onclick = function () {
        if (typeof window.toggleSearchModal === 'function') window.toggleSearchModal();
        window.consultarUrbin({ q: /^(cos|cus|ppdu)$/i.test(q) ? '¿Qué es el ' + q.toUpperCase() + '?' : '¿Qué dice la norma sobre ' + q + '?' });
      };
      c.appendChild(preguntar);
    }
    res.forEach(function (r, n) {
      var ch = r.chunk;
      var item = el('div', 'padding:10px 0;border-bottom:1px solid #e5e7eb');
      item.className = 'rag-item';
      item.appendChild(el('div', 'font-size:13px;font-weight:600;color:#111827',
        '[' + (n + 1) + '] ' + r.doc.title + (ch.ref ? ' · ' + ch.ref : '') + ' · pág. ' + ch.p));
      var cuerpo = el('div', 'font-size:13px;color:#4b5563;margin-top:2px;line-height:1.4');
      cuerpo.innerHTML = window.UrbanRAG.snippet(ch.t, q);
      item.appendChild(cuerpo);
      var acciones = el('div', 'display:flex;flex-wrap:wrap;gap:8px;margin-top:8px');
      var estilo = 'font-size:12px;font-weight:700;border-radius:999px;padding:6px 12px;cursor:pointer;text-decoration:none;border:1px solid #D7150E;';
      var pdf = el('a', estilo + 'background:#fff;color:#b91c1c', 'Abrir PDF en la pág. ' + ch.p);
      pdf.href = r.doc.file + '#page=' + ch.p;
      pdf.target = '_blank'; pdf.rel = 'noopener';
      acciones.appendChild(pdf);
      item.appendChild(acciones);
      c.appendChild(item);
    });
    if (typeof window.URBAN_RAG_ASK === 'function') {
      var b = el('button', 'margin-top:8px;font-size:13px;font-weight:600;color:#b91c1c;background:none;border:0;padding:0', 'Resumir con URBIN usando estas fuentes');
      b.id = 'rag-ask'; b.type = 'button';
      b.onclick = function () { window.URBAN_RAG_ASK(armarPrompt(q, res), res); };
      p.appendChild(b);
    }
    enlace(q);
    p.style.display = '';
  }
  function armarPrompt(q, res) {
    var f = res.map(function (r, n) {
      return '[' + (n + 1) + '] ' + r.doc.title + (r.chunk.ref ? ', ' + r.chunk.ref : '') + ', pág. ' + r.chunk.p + ':\n' + r.chunk.t;
    }).join('\n\n');
    return 'Responde la consulta usando ÚNICAMENTE las fuentes numeradas. Cita cada afirmación con [n]. ' +
      'Si las fuentes no bastan, dilo explícitamente en lugar de suponer.\n\nConsulta: ' + q + '\n\nFuentes:\n' + f;
  }
  function ejecutarRag(q) {
    if (!window.UrbanRAG) { estado('El buscador no cargó. Recarga la página.'); return; }
    esqueleto();
    fetch(API_BUSCAR + '?q=' + encodeURIComponent(q), { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { if (q === lastQuery) pintar(q, d.resultados || []); })
      .catch(function () { if (q === lastQuery) estado('No se pudo buscar en la normatividad. Intenta de nuevo.'); });
  }
  window.performSearch = function () {
    var r = local.apply(this, arguments);
    var arg = arguments[0];
    clearTimeout(timer);
    timer = setTimeout(function () {
      var q = consulta(arg);
      if (q.length < 3) { lastQuery = ''; ocultar(); return; }
      lastQuery = q;
      ejecutarRag(q);
    }, 350);
    return r;
  };
})();

/* ===== mas.js (de ub-mas.js): se ejecuta al llamar ubMasIniciar() ===== */
function ubMasIniciar() {
(function () {
  'use strict';
  var KEY = 'urbanbuild_prefs';
  var root = document.documentElement;
  var prefs = { size: 100, dark: false, contrast: false, calm: false };

  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (var k in s) if (k in prefs && k !== 'dark') prefs[k] = s[k]; } catch (e) {}
    // El modo oscuro no se recuerda entre visitas (siempre inicia en blanco); solo dura la pestana.
    try { prefs.dark = sessionStorage.getItem('urbanbuild_dark') === '1'; } catch (e) { prefs.dark = false; }
  }
  function save() {
    try { sessionStorage.setItem('urbanbuild_dark', prefs.dark ? '1' : '0'); } catch (e) {}
    try { var o = {}; for (var k in prefs) if (k !== 'dark') o[k] = prefs[k]; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function apply() {
    root.classList.toggle('mas-dark', !!prefs.dark);
    root.classList.toggle('mas-contrast', !!prefs.contrast);
    root.classList.toggle('mas-calm', !!prefs.calm);
  }
  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    for (var k in (attrs || {})) n.setAttribute(k, attrs[k]);
    if (html) n.innerHTML = html;
    return n;
  }
  function watch(fn) {
    var t = null;
    function go() {
      if (t) return;
      t = setTimeout(function () { t = null; try { fn(); } catch (e) {} }, 200);
    }
    try { new MutationObserver(go).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }

  function prefsPanel() {
    if (document.getElementById('mas-btn')) return;
    var btn = el('button', { id: 'mas-btn', type: 'button', 'aria-label': 'Preferencias de lectura', 'aria-expanded': 'false', title: 'Preferencias de lectura' }, '<i class="fas fa-universal-access"></i>');
    var p = el('div', { id: 'mas-panel', role: 'dialog', 'aria-label': 'Preferencias de lectura' });
    p.innerHTML =
      '<h4>Preferencias de lectura</h4>' +
      '<div class="mas-row"><span>Modo oscuro</span><button type="button" data-a="dark" aria-pressed="false">Off</button></div>' +
      '<div class="mas-row"><span>Alto contraste</span><button type="button" data-a="contrast" aria-pressed="false">Off</button></div>' +
      '<div class="mas-row"><span>Reducir animaciones</span><button type="button" data-a="calm" aria-pressed="false">Off</button></div>' +
      '<button type="button" class="mas-reset" data-a="reset">Restablecer</button>';
    document.body.appendChild(btn);
    document.body.appendChild(p);
    function paint() {
      ['dark', 'contrast', 'calm'].forEach(function (k) {
        var b = p.querySelector('[data-a="' + k + '"]');
        b.setAttribute('aria-pressed', prefs[k] ? 'true' : 'false');
        b.textContent = prefs[k] ? 'On' : 'Off';
      });
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var o = p.classList.toggle('open');
      btn.setAttribute('aria-expanded', o ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) { if (!p.contains(e.target) && e.target !== btn) { p.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') p.classList.remove('open'); });
    p.addEventListener('click', function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-a');
      if (!a) return;
      if (a === 'reset') prefs = { size: 100, dark: false, contrast: false, calm: false };
      else prefs[a] = !prefs[a];
      save(); apply(); paint();
    });
    paint();
  }

  function howItWorks() {
    var arq = document.getElementById('arquitectura');
    if (!arq || document.getElementById('como-funciona')) return;
    var steps = [
      ['fa-video', 'Captura', 'Sube una imagen o video, o usa la cámara en vivo, para registrar el flujo vial y peatonal.'],
      ['fa-eye', 'Detección', 'URBIN cuenta automóviles, autobuses, motos, bicicletas y peatones.'],
      ['fa-scale-balanced', 'Cruce normativo', 'URBIN contrasta los datos con el Código Urbano y los reglamentos de la ZMG.'],
      ['fa-file-export', 'Resultado', 'Obtén recomendaciones, dictamen y reporte en Excel para decidir.']
    ];
    var s = el('section', { id: 'como-funciona', class: 'py-20 scroll-mt-16' });
    var h = '<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="text-center mb-12"><h2 class="text-3xl font-extrabold text-black uppercase tracking-wider mb-2">¿Cómo funciona?</h2><div class="w-12 h-1 bg-hikred mx-auto mb-4"></div><p class="text-gray-500 text-sm">Del dato en la calle a la decisión, en cuatro pasos.</p></div><div class="mas-steps">';
    steps.forEach(function (x) { h += '<div class="mas-step"><i class="fas ' + x[0] + '" aria-hidden="true"></i><h3>' + x[1] + '</h3><p>' + x[2] + '</p></div>'; });
    s.innerHTML = h + '</div></div>';
    arq.parentNode.insertBefore(s, arq.nextSibling);
  }

  function glossary() {
    var anchor = document.getElementById('como-funciona') || document.getElementById('arquitectura');
    if (!anchor || document.getElementById('glosario')) return;
    var T = [
      ['COS', 'Coeficiente de Ocupación del Suelo: proporción máxima del predio que puede ocupar la construcción en planta baja (desplante).'],
      ['CUS', 'Coeficiente de Utilización del Suelo: veces la superficie del predio que se puede construir sumando todos los niveles.'],
      ['ZMG', 'Zona Metropolitana de Guadalajara: Guadalajara, Zapopan, Tlaquepaque, Tlajomulco, Tonalá, El Salto, Juanacatlán, Ixtlahuacán de los Membrillos y Zapotlanejo.'],
      ['AGEB', 'Área Geoestadística Básica: unidad territorial con la que el INEGI publica datos censales.'],
      ['PPDU', 'Plan Parcial de Desarrollo Urbano: instrumento que define la zonificación secundaria y usos del suelo de un área.'],
      ['SARE', 'Sistema de Apertura Rápida de Empresas: trámite simplificado para giros comerciales de bajo riesgo.'],
      ['URBIN', 'Asistente de IA de la plataforma: con visión artificial detecta y cuenta objetos (vehículos, peatones, ciclistas) en imágenes y video.'],
      ['Aforo', 'Conteo de vehículos y personas que pasan por un punto en un periodo de tiempo.'],
      ['DENUE', 'Directorio Estadístico Nacional de Unidades Económicas del INEGI.'],
      ['Área permeable', 'Superficie del predio sin construir que permite la infiltración del agua de lluvia.']
    ];
    var s = el('section', { id: 'glosario', class: 'py-20 scroll-mt-16' });
    var h = '<div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div class="text-center mb-8"><h2 class="text-3xl font-extrabold text-black uppercase tracking-wider mb-2">Glosario</h2><div class="w-12 h-1 bg-hikred mx-auto mb-4"></div><p class="text-gray-500 text-sm">Términos que verás en la plataforma.</p></div>' +
      '<input id="mas-gl-search" type="search" placeholder="Buscar término..." aria-label="Buscar en el glosario"><div class="mas-gl">';
    T.forEach(function (t) { h += '<details><summary>' + t[0] + '</summary><p>' + t[1] + '</p></details>'; });
    s.innerHTML = h + '</div></div>';
    anchor.parentNode.insertBefore(s, anchor.nextSibling);
    var inp = s.querySelector('#mas-gl-search');
    function norm(t) { return (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
    var list = s.querySelector('.mas-gl');
    var items = [].slice.call(list.querySelectorAll('details')).map(function (d, i) {
      return { d: d, i: i, t: norm(d.querySelector('summary').textContent), x: ' ' + norm(d.querySelector('p').textContent).replace(/[^a-z0-9ñ]+/g, ' ') };
    });
    var none = el('p', { class: 'mas-gl-none', style: 'display:none;text-align:center;color:#6b7280;font-size:13px' }, 'Sin resultados.');
    list.appendChild(none);
    inp.addEventListener('input', function () {
      var v = norm(inp.value).trim(), shown = 0;
      items.forEach(function (it) {
        it.s = !v ? 2 : it.t.indexOf(v) > -1 ? 3 : (v.length >= 3 && it.x.indexOf(' ' + v) > -1 ? 1 : 0);
      });
      items.slice().sort(function (a, b) { return b.s - a.s || a.i - b.i; }).forEach(function (it) {
        it.d.style.display = it.s ? '' : 'none';
        if (it.s) shown++;
        list.insertBefore(it.d, none);
      });
      none.style.display = shown ? 'none' : 'block';
    });
  }

  function selfDestruct() {
    var panel = document.getElementById('mas-panel');
    if (!panel || document.getElementById('sd-btn')) return;
    var btn = el('button', { id: 'sd-btn', type: 'button', 'aria-label': 'Autodestrucción' }, '<i class="fas fa-bomb"></i> Autodestrucción');
    panel.appendChild(btn);
    var running = false, timer = null, ac = null;

    function beep(freq, dur) {
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = 'square'; o.frequency.value = freq; g.gain.value = 0.05;
        o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
      } catch (e) {}
    }
    function calm() { return root.classList.contains('mas-calm') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }

    function open() {
      if (running) return;
      running = true;
      panel.classList.remove('open');
      var mb = document.getElementById('mas-btn'); if (mb) mb.setAttribute('aria-expanded', 'false');
      var ov = el('div', { id: 'sd-overlay', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'Secuencia de autodestrucción' });
      ov.innerHTML =
        '<div class="sd-box">' +
        '<i class="fas fa-triangle-exclamation sd-ico"></i>' +
        '<h3>Autodestrucción</h3>' +
        '<p class="sd-msg">Esto simulará la destrucción de la página. No se borra ningún dato y se restaura sola.</p>' +
        '<div class="sd-count" aria-live="assertive">10</div>' +
        '<div class="sd-actions"><button type="button" class="sd-go">Armar</button><button type="button" class="sd-cancel">Cancelar</button></div>' +
        '</div>';
      document.body.appendChild(ov);
      var cnt = ov.querySelector('.sd-count'), go = ov.querySelector('.sd-go'), cancel = ov.querySelector('.sd-cancel'), msg = ov.querySelector('.sd-msg');
      cnt.style.visibility = 'hidden';
      cancel.focus();

      function close() {
        clearInterval(timer); timer = null;
        document.removeEventListener('keydown', onKey);
        if (ov.parentNode) ov.parentNode.removeChild(ov);
        running = false;
      }
      function onKey(e) { if (e.key === 'Escape') close(); }
      document.addEventListener('keydown', onKey);
      cancel.addEventListener('click', close);

      go.addEventListener('click', function () {
        go.disabled = true; go.style.display = 'none';
        msg.textContent = 'Secuencia armada. Pulsa Cancelar para abortar.';
        ov.classList.add('armed');
        cnt.style.visibility = 'visible';
        var n = 10;
        cnt.textContent = n; beep(600, 0.12);
        timer = setInterval(function () {
          n--;
          cnt.textContent = n;
          if (n > 0) { beep(n <= 3 ? 1000 : 600, 0.12); return; }
          clearInterval(timer); timer = null;
          document.removeEventListener('keydown', onKey);
          boom(ov);
        }, 1000);
      });
    }

    function boom(ov) {
      beep(120, 0.6);
      if (calm()) {
        ov.innerHTML = '<div class="sd-box"><h3>Sistema destruido</h3><p>Reiniciando…</p></div>';
        ov.classList.add('dead');
        setTimeout(function () { location.reload(); }, 2500);
        return;
      }
      ov.parentNode && ov.parentNode.removeChild(ov);
      var flash = el('div', { id: 'sd-flash' });
      document.body.appendChild(flash);
      root.classList.add('sd-shake');

      for (var i = 0; i < 40; i++) {
        var p = el('span', { class: 'sd-p' });
        var a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 380;
        p.style.setProperty('--x', Math.cos(a) * d + 'px');
        p.style.setProperty('--y', Math.sin(a) * d + 'px');
        p.style.background = ['#D7150E', '#f59e0b', '#fde047', '#111'][i % 4];
        flash.appendChild(p);
      }
      setTimeout(function () {
        root.classList.remove('sd-shake');
        root.classList.add('sd-fall');
        var dead = el('div', { id: 'sd-dead' }, '<div><i class="fas fa-skull"></i><h3>SISTEMA DESTRUIDO</h3><p>Reiniciando…</p></div>');
        document.body.appendChild(dead);
        setTimeout(function () { dead.classList.add('show'); }, 900);
        setTimeout(function () { location.reload(); }, 4200);
      }, 900);
    }
    btn.addEventListener('click', open);
  }

  function a11yFixes() {
    var vp = document.querySelector('meta[name="viewport"]');
    if (vp) vp.setAttribute('content', 'width=device-width, initial-scale=1.0');
    if (!document.querySelector('meta[name="description"]')) {
      document.head.appendChild(el('meta', { name: 'description', content: 'UrbanBuild: plataforma de inteligencia urbana y movilidad con análisis de aforos, normativa y recomendaciones para la Zona Metropolitana de Guadalajara.' }));
    }
    var names = {
      'banco-cobertura-sel': 'Cobertura', 'banco-area-sel': 'Área temática', 'banco-tema-search': 'Buscar tema',
      'banco-search-text': 'Buscar indicadores', 'banco-order-select': 'Ordenar indicadores', 'file-input': 'Subir archivo',
      'calc-superficie': 'Superficie del predio en metros cuadrados', 'calc-cos': 'COS', 'calc-cus': 'CUS',
      'calc-niveles': 'Número de niveles', 'calc-giro': 'Giro del predio', 'chat-input': 'Mensaje para el asistente', 'search-input': 'Buscar en el sitio'
    };
    [].forEach.call(document.querySelectorAll('input,select,textarea'), function (i) {
      if (i.getAttribute('aria-label') || i.closest('label') || (i.id && document.querySelector('label[for="' + i.id + '"]'))) return;
      var n = names[i.id] || i.getAttribute('placeholder') || i.title;
      if (n) i.setAttribute('aria-label', n);
    });
    [].forEach.call(document.querySelectorAll('button'), function (b) {
      if (b.textContent.trim() || b.getAttribute('aria-label') || b.title) return;
      var ic = b.querySelector('i'), c = ic ? ic.className : '', n = '';
      if (/fa-times|fa-xmark/.test(c)) n = 'Cerrar';
      else if (/paper-plane|arrow-up|fa-send/.test(c)) n = 'Enviar mensaje';
      if (n) b.setAttribute('aria-label', n);
      if (ic) ic.setAttribute('aria-hidden', 'true');
    });
  }

  function brandMeta() {
    if (!document.querySelector('link[rel~="icon"]')) {
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<rect width="64" height="64" rx="14" fill="#0b1329"/>' +
        '<rect x="8" y="27" width="15" height="27" fill="#e5e7eb"/>' +
        '<rect x="25" y="9" width="16" height="45" fill="#D7150E"/>' +
        '<rect x="43" y="33" width="13" height="21" fill="#e5e7eb"/>' +
        '<g fill="#0b1329"><rect x="11" y="31" width="3" height="3"/><rect x="17" y="31" width="3" height="3"/><rect x="11" y="38" width="3" height="3"/><rect x="17" y="38" width="3" height="3"/><rect x="11" y="45" width="3" height="3"/><rect x="17" y="45" width="3" height="3"/>' +
        '<rect x="46" y="37" width="3" height="3"/><rect x="51" y="37" width="3" height="3"/><rect x="46" y="44" width="3" height="3"/><rect x="51" y="44" width="3" height="3"/></g>' +
        '<g fill="#fff" opacity=".9"><rect x="29" y="14" width="3" height="3"/><rect x="34" y="14" width="3" height="3"/><rect x="29" y="21" width="3" height="3"/><rect x="34" y="21" width="3" height="3"/><rect x="29" y="28" width="3" height="3"/><rect x="34" y="28" width="3" height="3"/><rect x="29" y="35" width="3" height="3"/><rect x="34" y="35" width="3" height="3"/></g>' +
        '<rect x="31" y="45" width="5" height="9" fill="#fff" opacity=".9"/>' +
        '<rect x="5" y="54" width="54" height="3" rx="1.5" fill="#fff"/></svg>';
      document.head.appendChild(el('link', { rel: 'icon', type: 'image/svg+xml', href: 'data:image/svg+xml,' + encodeURIComponent(svg) }));
      document.head.appendChild(el('link', { rel: 'apple-touch-icon', href: 'img/apple-touch-icon.png' }));
    }
    if (!document.querySelector('meta[name="theme-color"]')) document.head.appendChild(el('meta', { name: 'theme-color', content: '#D7150E' }));
  }

  function sectionNav() {
    if (document.getElementById('sec-nav')) return;

    var gl = document.getElementById('glosario'), fq = document.getElementById('faq');
    if (gl && fq && (fq.compareDocumentPosition(gl) & 2) && !fq.contains(gl)) fq.parentNode.insertBefore(gl, fq.nextSibling);
    var st = el('style', {}, '#sec-nav{display:flex!important;transition:opacity .35s ease,visibility .35s ease}#sec-nav:not(.sec-show){opacity:0!important;visibility:hidden!important;pointer-events:none!important}#sec-nav{gap:18px!important}#sec-nav a:after{opacity:1!important;background:rgba(17,17,17,.85);letter-spacing:.02em;font-size:9px!important;font-weight:600!important;padding:2px 6px!important;line-height:1.3}#sec-nav a.is-on:after{background:#D7150E}@media(max-width:1099px){#sec-nav{right:8px;gap:clamp(8px,calc((100vh - 340px)/8),24px)!important}#sec-nav a{width:20px;height:20px}#sec-nav a:after{right:28px;font-size:10px!important;padding:3px 7px!important}#sec-nav:not(.sec-open){opacity:0!important;visibility:hidden!important;pointer-events:none!important}#sec-nav.sec-open{opacity:1!important;visibility:visible!important;pointer-events:auto!important}#sec-more{display:flex!important}}#sec-more{display:none;position:fixed;right:8px;bottom:210px;z-index:9990;align-items:center;gap:6px;min-height:44px;padding:0 12px;border:0;border-radius:999px;background:rgba(17,17,17,.88);color:#fff;font-size:11px;font-weight:600;line-height:1;box-shadow:0 6px 18px rgba(0,0,0,.3);cursor:pointer}#sec-more i{font-size:16px}#sec-more[aria-expanded="true"]{display:none!important}html.mas-dark #sec-more{background:#6b1822}');
    document.head.appendChild(st);
    var defs = [['hero-section', 'Inicio'], ['kpi-strip', 'Cifras'], ['modulos', 'Módulos'], ['como-funciona', '¿Cómo funciona?'], ['soluciones', 'Soluciones'], ['documentos', 'Documentos'], ['calculadora', 'Calculadora'], ['faq', 'Preguntas'], ['glosario', 'Glosario']];
    var found = defs.map(function (d) { return { id: d[0], label: d[1], node: document.getElementById(d[0]) }; }).filter(function (x) { return x.node; });
    if (found.length < 3) return;
    found.sort(function (a, b) { return a.node.compareDocumentPosition(b.node) & 4 ? -1 : 1; });
    var nav = el('nav', { id: 'sec-nav', 'aria-label': 'Secciones de la página' });
    var links = {};
    found.forEach(function (f) {
      var a = el('a', { href: '#' + f.id, 'data-label': f.label, 'aria-label': f.label });
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var calm = root.classList.contains('mas-calm') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
        f.node.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      });
      nav.appendChild(a); links[f.id] = a;
    });
    document.body.appendChild(nav);

    var more = el('button', { id: 'sec-more', type: 'button', 'aria-label': 'Secciones de la página', 'aria-expanded': 'false' }, '<span class="sec-cur">' + found[0].label + '</span><i class="fas fa-ellipsis-vertical" aria-hidden="true"></i>');
    document.body.appendChild(more);
    var curLabel = more.querySelector('.sec-cur');
    function setOpen(o) { nav.classList.toggle('sec-open', o); more.setAttribute('aria-expanded', o ? 'true' : 'false'); }
    more.addEventListener('click', function (e) { e.stopPropagation(); setOpen(true); });
    nav.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) setOpen(false); });
    document.addEventListener('click', function (e) { if (nav.classList.contains('sec-open') && !nav.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

    var arq = document.getElementById('arquitectura') || (found[1] && found[1].node) || found[0].node;
    var ticking = false;
    function vis() {
      ticking = false;

      var on = arq.getBoundingClientRect().top <= 110;
      nav.classList.toggle('sec-show', on);
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(vis); } }
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    vis();

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      if (!nav.classList.contains('sec-show')) return;
      var t = e.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      var modal = document.getElementById('olmosModalContainer');
      if (modal && !modal.classList.contains('hidden')) return;
      var cur = 0;
      found.forEach(function (f, i) { if (f.node.getBoundingClientRect().top <= window.innerHeight * 0.4) cur = i; });
      var down = e.key === 'ArrowDown', y = window.pageYOffset, h = window.innerHeight;
      function absTop(n) { return n.getBoundingClientRect().top + y; }
      var tgt;
      if (down) {
        if (cur + 1 >= found.length) return;
        tgt = absTop(found[cur + 1].node);
      } else if (found[cur].node.getBoundingClientRect().top < -40) {
        tgt = absTop(found[cur].node);
      } else {
        if (cur - 1 < 0) return;
        tgt = absTop(found[cur - 1].node);
      }
      var dist = tgt - y;
      if (Math.abs(dist) < 2) return;
      e.preventDefault();
    
      var amt = Math.abs(dist) > h * 0.85 ? (dist > 0 ? 1 : -1) * h * 0.85 : dist;
      var calm = root.classList.contains('mas-calm') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      window.scrollBy({ top: amt, left: 0, behavior: calm ? 'auto' : 'smooth' });
    });

    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        found.forEach(function (f) { if (f.id === en.target.id) curLabel.textContent = f.label; });
        Object.keys(links).forEach(function (k) { links[k].classList.toggle('is-on', k === en.target.id); if (k === en.target.id) links[k].setAttribute('aria-current', 'true'); else links[k].removeAttribute('aria-current'); });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    found.forEach(function (f) { io.observe(f.node); });
  }

  function heroCopy() {
    var S;
    try { S = heroSlides; } catch (e) { return; }
    if (!S || !S.length) return;
    var T = [
      ['Movilidad urbana · ZMG', 'Cada calle cuenta. Ahora también se mide.', 'Contamos autos, camiones, bicicletas y peatones con visión artificial, lo cruzamos con el Código Urbano y te decimos qué intervenir primero.', 'Descubre cómo funciona', 'De los datos a mejores ciudades'],
      ['Fase 1 · Estadísticas', 'El pulso de la ciudad, en números', 'Sube un video o una foto y obtén el conteo de peatones y vehículos que aparecen en cada imagen.', 'Ver las estadísticas', 'Qué se ve en tu calle, imagen por imagen'],
      ['Fase 2 · Normativa', 'Del hallazgo a la norma, sin buscar entre PDFs', 'Cada dato se contrasta con el Código Urbano, la Ley de Movilidad, la Ley de Inclusión y el Reglamento de Zonificación.', 'Consultar la normativa', 'Qué dice la ley sobre tu calle'],
      ['Fase 3 · Recomendaciones', 'Propuestas que sí se pueden defender', 'Recomendaciones de intervención con su fundamento normativo, listas para llevar a una mesa de decisión.', 'Ver las recomendaciones', 'Qué conviene hacer y con qué respaldo'],
      ['Fase 4 · Toma de Decisiones', 'Decide qué obra va primero', 'Ordena las intervenciones por impacto y planea la inversión desde un solo panel ejecutivo.', 'Abrir el panel', 'Dónde invertir primero, con datos'],
      ['Asistente · URBIN IA', 'Pregúntale a URBIN, tu analista urbano con IA', 'Resuelve dudas de COS, CUS y normativa, explora el mapa, analiza tus archivos y consulta datos del INEGI en lenguaje natural.', 'Hablar con URBIN', 'Pregunta en lenguaje natural, con fuentes']
    ];
    S.forEach(function (sl, i) { var t = T[i]; if (!t) return; sl.eyebrow = t[0]; sl.title = t[1]; sl.desc = t[2]; sl.cta = t[3]; sl.sub = t[4] || ''; });
    var dots = [].slice.call(document.querySelectorAll('#hero-dots .hero-dot'));
    dots.forEach(function (d, i) { if (S[i]) d.setAttribute('aria-label', 'Ver slide ' + (i + 1) + ' de ' + S.length + ': ' + S[i].cta); });
    var cur = 0;
    dots.forEach(function (d, i) { if (d.classList.contains('is-active')) cur = i; });
    var map = { 'hero-eyebrow': 'eyebrow', 'hero-title': 'title', 'hero-desc': 'desc', 'hero-cta': 'cta' };
    Object.keys(map).forEach(function (id) { var n = document.getElementById(id); if (n && S[cur]) n.textContent = S[cur][map[id]]; });

    var ttl = document.getElementById('hero-title'), desc = document.getElementById('hero-desc');
    if (ttl && desc && desc.parentNode && !document.getElementById('hero-sub')) {
      document.head.appendChild(el('style', {}, '#hero-sub{font-size:clamp(15px,1.7vw,20px);font-weight:700;line-height:1.3;color:#fff;margin:0 0 10px;padding-left:10px;border-left:3px solid #D7150E}'));
      var sub = el('p', { id: 'hero-sub' });
      desc.parentNode.insertBefore(sub, desc);
      var sync = function () {
        var t = (ttl.textContent || '').trim(), s = '';
        for (var i = 0; i < S.length; i++) { if (S[i].title === t) { s = S[i].sub || ''; break; } }
        sub.textContent = s;
        sub.style.display = s ? '' : 'none';
      };
      try { new MutationObserver(sync).observe(ttl, { childList: true, characterData: true, subtree: true }); } catch (e) {}
      sync();
    }
  }

  function urbinNames() {
    [].forEach.call(document.querySelectorAll('h3'), function (h) {
      [].forEach.call(h.childNodes, function (n) { if (n.nodeType === 3 && /YOLO/i.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/YOLO/gi, 'URBIN'); });
    });
    var live = document.getElementById('liveFeedImg');
    if (live) live.setAttribute('alt', 'Transmisión en vivo con URBIN');
  }

  function excelFix() {
    function load(ok, fail) {
      if (window.XLSX) return ok();
      var sc = document.createElement('script');
      sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      sc.onload = ok; sc.onerror = fail;
      document.head.appendChild(sc);
    }
    function label(k) {
      var n = { vehiculos: 'Vehículos particulares', transporte_publico: 'Transporte público', camiones: 'Transporte de carga' };
      if (n[k]) return n[k];
      k = String(k).replace(/_/g, ' '); return k.charAt(0).toUpperCase() + k.slice(1);
    }
    function save(blob, name) {
      var u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    }
    window.descargarExcelDirecto = function (conteoObj) {
      var data = conteoObj, g, lat = null, lon = null;
      if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) { data = null; } }
      try { g = ultimoConteoGlobal; } catch (e) {}
      if (!data || typeof data !== 'object' || !Object.keys(data).length) data = g;
      if (!data || typeof data !== 'object' || !Object.keys(data).length) { alert('No hay datos de conteo disponibles para exportar.'); return; }
      try { lat = selectedLat; lon = selectedLng; } catch (e) {}
      var total = 0, rows = [['Clase', 'Cantidad']];
      Object.keys(data).forEach(function (k) {
        var v = data[k], n = Number(v);
        if (v !== null && typeof v === 'object') rows.push([label(k), JSON.stringify(v)]);
        else if (isFinite(n) && v !== '') { total += n; rows.push([label(k), n]); }
        else rows.push([label(k), String(v)]);
      });
      rows.push(['Total', total]);
      var info = [['Campo', 'Valor'], ['Fecha y hora', new Date().toLocaleString('es-MX')], ['Latitud', lat === null || lat === undefined ? 'No seleccionada' : lat], ['Longitud', lon === null || lon === undefined ? 'No seleccionada' : lon], ['Fuente', 'URBIN']];
      var name = 'URBIN_Reporte_Estadistico';
      load(function () {
        try {
          var wb = XLSX.utils.book_new(), a = XLSX.utils.aoa_to_sheet(rows), b = XLSX.utils.aoa_to_sheet(info);
          a['!cols'] = [{ wch: 26 }, { wch: 14 }]; b['!cols'] = [{ wch: 18 }, { wch: 30 }];
          XLSX.utils.book_append_sheet(wb, a, 'Conteo');
          XLSX.utils.book_append_sheet(wb, b, 'Captura');
          var out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
          save(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), name + '.xlsx');
        } catch (e) { alert('No se pudo generar el Excel.'); }
      }, function () {
        // Sin la librería (por ejemplo, sin internet): el .xlsx lo genera el motor; CSV solo si tampoco responde.
        fetch('/api/ub-exportar_excel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ conteo: data, lat: lat, lon: lon }) })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
          .then(function (blob) { save(blob, name + '.xlsx'); })
          .catch(guardarCsv);
      });
      function guardarCsv() {
        var csv = '\ufeff' + rows.concat([[], ['Fecha y hora', info[1][1]], ['Latitud', info[2][1]], ['Longitud', info[3][1]]]).map(function (r) {
          return r.map(function (c) { return '"' + String(c === undefined ? '' : c).replace(/"/g, '""') + '"'; }).join(',');
        }).join('\r\n');
        save(new Blob([csv], { type: 'text/csv;charset=utf-8' }), name + '.csv');
      }
    };
  }

  function printFix() {
    var st = document.createElement('style');
    st.textContent = '@media print{[data-ph]{display:none!important}html body #sec-more,html body #sec-nav,html body #back-to-top{display:none!important}' +
      '#modal-export-dictamen[data-pm]{position:static!important;display:block!important;inset:auto!important;width:auto!important;height:auto!important;max-height:none!important;overflow:visible!important;background:none!important;padding:0!important;backdrop-filter:none!important}' +
      '#modal-export-dictamen[data-pm] *{max-height:none!important;box-shadow:none!important}' +
      '#modal-export-dictamen[data-pm]>div{position:static!important;overflow:visible!important;margin:0 auto!important;max-width:100%!important;break-inside:avoid}' +
      '#modal-export-dictamen .no-print,#modal-export-dictamen button{display:none!important}' +
      'html,body{height:auto!important;overflow:visible!important;background:#fff!important}@page{margin:12mm}}';
    document.head.appendChild(st);
    function before() {
      var m = document.getElementById('modal-export-dictamen');
      if (!m || m.classList.contains('hidden') || !m.offsetParent && getComputedStyle(m).position !== 'fixed') return;
      m.setAttribute('data-pm', '1');
      for (var n = m; n && n !== document.body; n = n.parentNode) {
        if (!n.parentNode) break;
        Array.prototype.forEach.call(n.parentNode.children, function (s) {
          if (s !== n && !/^(SCRIPT|STYLE|LINK)$/.test(s.tagName)) s.setAttribute('data-ph', '1');
        });
      }
    }
    function after() {
      Array.prototype.forEach.call(document.querySelectorAll('[data-ph]'), function (e) { e.removeAttribute('data-ph'); });
      var m = document.getElementById('modal-export-dictamen'); if (m) m.removeAttribute('data-pm');
    }
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
  }

  function layoutFix() {
    document.head.appendChild(el('style', {}, 'html,body{max-width:100%;overflow-x:clip}#olmosModalContainer,#olmosModalContainer>div{max-width:100vw;overflow-x:hidden}#olmosModalContainer img,#olmosModalContainer canvas,#olmosModalContainer video,#olmosModalContainer table{max-width:100%}#olmosModalContainer .map-tools-bar{flex-wrap:wrap}'));
    function wrap() {
      [].forEach.call(document.querySelectorAll('#olmosModalContainer button'), function (b) {
        if (b.textContent.trim() === 'Zapotlanejo' && b.parentNode && !b.parentNode.getAttribute('data-wrapfix')) {
          b.parentNode.setAttribute('data-wrapfix', '1');
          b.parentNode.style.flexWrap = 'wrap'; b.parentNode.style.rowGap = '4px';
        }
      });
    }
    wrap();
    watch(wrap);
  }

  function toolsBar() {
    /* La barra de herramientas queda dentro del mapa (esquina superior izquierda). */
  }

  function tabsFix() {
    function t(b) { return (b.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
    function run() {
      [].forEach.call(document.querySelectorAll('#olmosModalContainer button, #olmosModalContainer a'), function (b) {
        if (t(b) !== 'chat' || !b.parentNode || b.parentNode.getAttribute('data-tabsfix')) return;
        b.parentNode.setAttribute('data-tabsfix', '1');
        [].forEach.call(b.parentNode.children, function (s) {
          var x = t(s);
          if (x === 'aforo' || x === 'inegi') s.style.display = 'none';
          else if (x === 'chat' || x === 'mapa') s.style.flex = '1 1 0';
        });
      });
    }
    run();
    watch(run);
  }

  function robotIcon() {
    function run() {
      var box = document.getElementById('olmosModalContainer'); if (!box) return;
      if (box.querySelector('[data-robot]')) return;
      [].forEach.call(box.querySelectorAll('*'), function (n) {
        if (n.children.length || !/^URBIN\s*[·•|-]\s*IA$/i.test((n.textContent || '').trim())) return;
        var blk = n.parentNode, ic = blk && blk.previousElementSibling;
        if (!ic || ic.getAttribute('data-robot')) return;
        ic.setAttribute('data-robot', '1');
        ic.innerHTML = '<i class="fa-solid fa-robot" aria-hidden="true" style="font-size:22px;color:#fff"></i>';
        ic.style.display = 'flex'; ic.style.alignItems = 'center'; ic.style.justifyContent = 'center';
      });
    }
    run();
    watch(run);
  }

  function filesFix() {
    var TXT = ['md', 'csv', 'json', 'xml', 'html', 'htm', 'rtf', 'dxf', 'svg', 'ifc', 'gml', 'geojson', 'kml', 'log', 'tsv'];
    var EXTRA = TXT.concat(['docx', 'doc', 'dwg', 'odt']);
    function toTxt(name, text) { return new File([text], name + '.txt', { type: 'text/plain' }); }
    function mammothLoad(ok, fail) {
      if (window.mammoth) return ok();
      var sc = document.createElement('script');
      sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js';
      sc.onload = ok; sc.onerror = fail; document.head.appendChild(sc);
    }
    function patch() {
      var orig = window.handleFile;
      if (typeof orig !== 'function' || orig.__mas) return false;
      var wrapped = function (file) {
        if (!file) return;
        var ext = (file.name.split('.').pop() || '').toLowerCase();
        if (EXTRA.indexOf(ext) < 0) return orig(file);
        if (ext === 'dwg' || ext === 'doc' || ext === 'odt') {
          alert(ext === 'dwg'
            ? 'Los archivos DWG no se pueden leer directamente. Exporta el plano a PDF, imagen (PNG/JPG) o DXF y súbelo de nuevo.'
            : 'Este formato de documento no se puede leer directamente. Guárdalo como DOCX, PDF o TXT y súbelo de nuevo.');
          var fi = document.getElementById('file-input'); if (fi) fi.value = '';
          return;
        }
        if (file.size > 4 * 1024 * 1024) { alert('El archivo debe pesar 4 MB o menos.'); return; }
        if (ext === 'docx') {
          mammothLoad(function () {
            var fr = new FileReader();
            fr.onload = function () {
              window.mammoth.extractRawText({ arrayBuffer: fr.result }).then(function (r) {
                orig(toTxt(file.name, r.value || ''));
              }, function () { alert('No se pudo leer el documento DOCX.'); });
            };
            fr.readAsArrayBuffer(file);
          }, function () { alert('No se pudo cargar el lector de DOCX. Guarda el documento como PDF o TXT.'); });
          return;
        }
        var r = new FileReader();
        r.onload = function () {
          var t = String(r.result || '');
          if (ext === 'rtf') t = t.replace(/\\par[d]?/g, '\n').replace(/\\'[0-9a-f]{2}/gi, '').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');
          orig(toTxt(file.name, t));
        };
        r.readAsText(file);
      };
      wrapped.__mas = true;
      window.handleFile = wrapped;
      return true;
    }
    function ui() {
      var fi = document.getElementById('file-input');
      if (fi) fi.setAttribute('accept', 'image/*,video/*,.pdf,.txt,.' + EXTRA.join(',.'));
      var dz = document.getElementById('drop-zone');
      if (dz && !dz.querySelector('.mas-fmt')) {
        var h = el('p', { class: 'mas-fmt', style: 'font-size:10px;opacity:.7;margin:4px 0 0;text-align:center' }, 'Imágenes, video, PDF, TXT, DOCX, planos (PDF, DXF, SVG) y más');
        dz.appendChild(h);
      }
    }
    patch(); ui();
    watch(function () { patch(); ui(); });
  }

  function attachFix() {
    document.head.appendChild(el('style', {}, '.mas-clip{display:none;flex:0 0 auto;align-items:center;justify-content:center;width:40px;height:40px;min-width:40px;border:0;border-radius:12px;background:#f1f5f9;color:#D7150E;font-size:18px;cursor:pointer}.mas-chip{display:none;align-items:center;gap:6px;margin:0 0 6px;padding:5px 8px;border-radius:10px;background:#fee2e2;color:#991b1b;font-size:12px;font-weight:600;max-width:100%}.mas-chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.mas-chip button{border:0;background:none;color:inherit;font-size:14px;line-height:1;padding:2px 4px;cursor:pointer}@media(max-width:767px){.mas-clip{display:inline-flex}.mas-chip.on{display:flex}}'));
    var last = null;
    function build() {
      var inp = document.getElementById('chat-input');
      if (!inp || !inp.parentNode || inp.parentNode.querySelector('.mas-clip')) return;
      var b = el('button', { type: 'button', class: 'mas-clip', 'aria-label': 'Adjuntar archivo o medio', title: 'Adjuntar' }, '<i class="fas fa-paperclip" aria-hidden="true"></i>');
      b.addEventListener('click', function (e) {
        e.preventDefault();
        var fi = document.getElementById('file-input'); if (fi) fi.click();
      });
      inp.parentNode.insertBefore(b, inp);
      var form = inp.closest('form') || inp.parentNode;
      if (!document.getElementById('mas-chip')) {
        var c = el('div', { id: 'mas-chip', class: 'mas-chip' }, '<i class="fas fa-paperclip" aria-hidden="true"></i><span></span><button type="button" aria-label="Quitar adjunto">✕</button>');
        c.querySelector('button').addEventListener('click', function () { try { limpiarArchivoSeleccionado(); } catch (e) {} paint(); });
        form.parentNode.insertBefore(c, form);
      }
    }
    function paint() {
      var c = document.getElementById('mas-chip'); if (!c) return;
      var f = null; try { f = currentFile; } catch (e) {}
      var key = f ? f.name + f.size : '';
      if (key === last) return;
      last = key;
      c.classList.toggle('on', !!f);
      c.querySelector('span').textContent = f ? f.name : '';
    }
    build(); paint();
    watch(function () { build(); paint(); });
    
    ['change', 'drop', 'click'].forEach(function (ev) {
      document.addEventListener(ev, function () { setTimeout(paint, 80); }, true);
    });
  }

  function init() {
    load(); apply();
    try { heroCopy(); } catch (e) {}
    window.addEventListener('load', function () { setTimeout(function () { try { sectionNav(); } catch (e) {} }, 800); });
    [urbinNames, a11yFixes, brandMeta, prefsPanel, howItWorks, glossary, selfDestruct, excelFix, printFix, layoutFix, toolsBar, tabsFix, robotIcon, filesFix, attachFix].forEach(function (fn) { try { fn(); } catch (e) { if (window.console) console.warn('mas:', fn.name, e); } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
}
