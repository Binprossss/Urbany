        document.getElementById('f').addEventListener('submit', async (e) => {
            e.preventDefault();
            const aviso = document.getElementById('aviso');
            const fallo = (t) => { aviso.textContent = t; aviso.classList.remove('hidden'); };
            aviso.classList.add('hidden');
            try {
                const r = await fetch('/api/ub-sesion', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ accion: 'entrar', usuario: document.getElementById('usuario').value.trim(), clave: document.getElementById('clave').value }) });
                const d = await r.json().catch(() => ({}));
                if (r.ok) location.href = 'panel-admin.html';
                else fallo(d.detail || 'El acceso solo funciona en el sitio publicado en Vercel.');
            } catch (_) { fallo('No se pudo contactar al sitio.'); }
        });
    
