    function toggleMobileMenu() {
      var m = document.getElementById('mobile-nav-menu'), b = document.getElementById('mobile-nav-btn');
      if (!m) return;
      var oculto = m.classList.toggle('hidden');
      if (b) b.setAttribute('aria-expanded', oculto ? 'false' : 'true');
    }
    function leerCoords(latId, lonId) {
      var lat = document.getElementById(latId).value.trim(), lon = document.getElementById(lonId).value.trim();
      if (lat === '' && lon === '') return { ok: true, none: true };
      if (lat === '' || lon === '') return { ok: false, error: 'Completa latitud y longitud, o deja ambas vacías.' };
      var a = Number(lat), o = Number(lon);
      if (!isFinite(a) || !isFinite(o) || a < -90 || a > 90 || o < -180 || o > 180) {
        return { ok: false, error: 'Coordenadas fuera de rango: latitud entre -90 y 90, longitud entre -180 y 180.' };
      }
      return { ok: true, lat: a, lon: o };
    }

    var NORM_PRESETS = {
      ppdu: '¿Qué plan de desarrollo urbano aplica en este punto y qué dice sobre mi terreno?',
      zonificacion: '¿Qué zona tiene este terreno y qué usos se permiten?',
      coef: '¿Cuánto puedo construir y qué altura puedo tener en este terreno?'
    };
    document.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.getElementById('norm-question').value = NORM_PRESETS[btn.dataset.preset];
        var c = leerCoords('norm-lat', 'norm-lon');
        if (c.none) {
          var out = document.getElementById('norm-result');
          out.classList.remove('hidden');
          out.textContent = 'Ingresa latitud y longitud para consultar GIS y PPDU en un punto concreto, o pulsa Consultar para una respuesta general.';
          document.getElementById('norm-lat').focus();
        } else {
          document.getElementById('norm-form').requestSubmit();
        }
      });
    });

  
