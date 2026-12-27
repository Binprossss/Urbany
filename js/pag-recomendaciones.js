    function toggleMobileMenu() {
      var m = document.getElementById('mobile-nav-menu'), b = document.getElementById('mobile-nav-btn');
      if (!m) return;
      var oculto = m.classList.toggle('hidden');
      if (b) b.setAttribute('aria-expanded', oculto ? 'false' : 'true');
    }
  
