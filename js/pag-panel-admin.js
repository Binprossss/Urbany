        // ---- Todo se pinta con textContent (nada de innerHTML con datos del servidor) ----
        (function () {
            const $ = (id) => document.getElementById(id);
            function mostrar(tipo, texto) {
                const clases = { ok: 'border-green-200 bg-green-50 text-green-800', error: 'border-red-200 bg-red-50 text-red-800', info: 'border-gray-200 bg-gray-50 text-gray-700' };
                $('motor-aviso').className = 'rounded border p-4 text-sm mt-4 font-semibold ' + clases[tipo];
                $('motor-aviso').textContent = texto;
            }
            async function llamar(cuerpo) {
                try {
                    const r = await fetch('/api/ub-sesion', cuerpo ? { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) } : { cache: 'no-store' });
                    return { status: r.status, ok: r.ok, d: await r.json().catch(() => ({})) };
                } catch (_) { return { status: 0, ok: false, d: { detail: 'No se pudo contactar al sitio.' } }; }
            }
            const estado = (d) => d.motor ? mostrar('ok', 'CUDA conectado: ' + d.motor) : mostrar('info', 'Sin CUDA conectado.');
            llamar().then((x) => { if (x.ok && !x.d.activa) location.replace('login.html'); else if (x.ok) estado(x.d); else mostrar('error', x.d.detail || 'El panel solo funciona en el sitio publicado en Vercel.'); });
            $('motor-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                mostrar('info', 'Conectando…');
                const x = await llamar({ accion: 'conectar', codigo: $('m-codigo').value });
                if (x.status === 401) return location.replace('login.html');
                if (!x.ok) return mostrar('error', x.d.detail || 'Error.');
                $('m-codigo').value = '';
                mostrar('ok', ['CUDA conectado: ' + x.d.motor].concat(x.d.avisos || []).join(' · '));
            });
            $('m-salir').addEventListener('click', async () => {
                const x = await llamar({ accion: 'salir' });
                if (!x.ok) return mostrar('error', x.d.detail || 'No se pudo cerrar la sesión.');
                location.replace('login.html');
            });
        })();
    
