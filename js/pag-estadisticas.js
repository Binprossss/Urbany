    const crucesData = [
      { s: 0, a_in: 0, a_out: 1, a_mid: 0, p_in: 0, p_out: 0 },
      { s: 2, a_in: 2, a_out: 1, a_mid: 0, p_in: 0, p_out: 0 },
      { s: 5, a_in: 2, a_out: 3, a_mid: 0, p_in: 0, p_out: 0 },
      { s: 8, a_in: 2, a_out: 3, a_mid: 0, p_in: 1, p_out: 0 },
      { s: 9, a_in: 2, a_out: 4, a_mid: 0, p_in: 1, p_out: 0 },
      { s: 19, a_in: 2, a_out: 4, a_mid: 0, p_in: 3, p_out: 0 },
      { s: 20, a_in: 2, a_out: 4, a_mid: 0, p_in: 4, p_out: 0 },
      { s: 25, a_in: 2, a_out: 4, a_mid: 0, p_in: 5, p_out: 0 },
      { s: 29, a_in: 2, a_out: 4, a_mid: 0, p_in: 6, p_out: 0 },
      { s: 30, a_in: 2, a_out: 4, a_mid: 0, p_in: 7, p_out: 1 },
      { s: 31, a_in: 2, a_out: 5, a_mid: 0, p_in: 7, p_out: 1 },
      { s: 35, a_in: 2, a_out: 5, a_mid: 0, p_in: 7, p_out: 2 },
      { s: 36, a_in: 2, a_out: 5, a_mid: 0, p_in: 8, p_out: 2 },
      { s: 40, a_in: 2, a_out: 6, a_mid: 0, p_in: 8, p_out: 2 },
      { s: 43, a_in: 2, a_out: 6, a_mid: 1, p_in: 8, p_out: 2 },
      { s: 49, a_in: 2, a_out: 6, a_mid: 1, p_in: 9, p_out: 2 },
      { s: 56, a_in: 2, a_out: 7, a_mid: 1, p_in: 9, p_out: 2 },
      { s: 58, a_in: 2, a_out: 8, a_mid: 1, p_in: 9, p_out: 2 },
      { s: 60, a_in: 2, a_out: 8, a_mid: 1, p_in: 9, p_out: 2 }
    ];

    const objectsData = [
      { s: 0, auto: 1.2, bici: 0.0, bus: 1.0, cam: 5.2, moto: 0.0, per: 0.0 },
      { s: 1, auto: 1.9, bici: 1.0, bus: 1.0, cam: 3.8, moto: 1.0, per: 0.0 },
      { s: 2, auto: 2.0, bici: 0.0, bus: 1.0, cam: 3.5, moto: 1.0, per: 1.0 },
      { s: 3, auto: 1.0, bici: 0.0, bus: 0.0, cam: 4.1, moto: 1.0, per: 1.0 },
      { s: 4, auto: 1.7, bici: 0.0, bus: 1.0, cam: 3.1, moto: 0.0, per: 0.0 },
      { s: 5, auto: 1.4, bici: 0.0, bus: 1.0, cam: 1.9, moto: 0.0, per: 0.0 },
      { s: 6, auto: 2.3, bici: 0.0, bus: 1.0, cam: 1.2, moto: 0.0, per: 0.0 },
      { s: 7, auto: 4.4, bici: 0.0, bus: 1.0, cam: 2.4, moto: 0.0, per: 0.0 }
    ];

    const lanes = [
      { l: 'Izq 1 (OUT)', v: 2, c: '#10b981' },
      { l: 'Izq 2 (OUT)', v: 3, c: '#059669' },
      { l: 'Der 1 (IN)', v: 9, c: '#facc15' },
      { l: 'Der 2 (IN)', v: 10, c: '#f59e0b' }
    ];

    let animInterval = null;
    let isPlayingCruces = false;

    document.addEventListener('DOMContentLoaded', () => {
      renderCrucesAutos(60);
      renderCrucesPersonas(60);
      renderObjectsChart();
      renderLanesCharts();
    });
    window.addEventListener('pagehide', () => { if (animInterval) clearInterval(animInterval); });

    function toggleCrucesAnim() {
      isPlayingCruces = !isPlayingCruces;
      const btn = document.getElementById('btn-anim-cruces');
      const icon = document.getElementById('icon-anim-cruces');
      const txt = document.getElementById('txt-anim-cruces');
      const slider = document.getElementById('slider-cruces');

      if (isPlayingCruces) {
        icon.className = 'fas fa-pause';
        txt.innerText = 'Pausar';
        btn.setAttribute('aria-label', 'Pausar animación');
        animInterval = setInterval(() => {
          let val = Number(slider.value);
          if (val >= 60) val = 0;
          else val += 1;
          slider.value = val;
          actualizarCrucesPorSegundo(val);
        }, 200);
      } else {
        icon.className = 'fas fa-play';
        txt.innerText = 'Reproducir';
        btn.setAttribute('aria-label', 'Reproducir animación');
        clearInterval(animInterval);
      }
    }

    function actualizarCrucesPorSegundo(seg) {
      document.getElementById('lbl-segundo-cruces').innerText = seg + 's';
      renderCrucesAutos(seg);
      renderCrucesPersonas(seg);
    }

    function renderCrucesAutos(maxSec) {
      const svg = document.getElementById('svg-autos');
      const pts = crucesData.filter(d => d.s <= maxSec);
      const last = pts[pts.length - 1] || crucesData[0];
      document.getElementById('val-autos-in').innerText = last.a_in;
      document.getElementById('val-autos-out').innerText = last.a_out;
      document.getElementById('val-autos-mid').innerText = last.a_mid;

      const w = 540, h = 220, padL = 35, padB = 30, padT = 20, padR = 20;
      const gw = w - padL - padR, gh = h - padT - padB;
      const getX = s => padL + (s / 60) * gw;
      const getY = v => padT + gh - (v / 8) * gh;

      let grid = '';
      [0, 2, 4, 6, 8].forEach(v => {
        const y = getY(v);
        grid += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#2d3748" stroke-dasharray="3,3"/><text x="${padL - 6}" y="${y + 3}" fill="#a0aec0" font-size="9" text-anchor="end" font-family="monospace">${v}</text>`;
      });
      [0, 10, 20, 30, 40, 50, 60].forEach(s => {
        const x = getX(s);
        grid += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${h - padB}" stroke="#1a202c"/><text x="${x}" y="${h - padB + 14}" fill="#a0aec0" font-size="9" text-anchor="middle" font-family="monospace">${s}</text>`;
      });

      const makeStep = key => {
        if (pts.length === 0) return '';
        let d = `M ${getX(pts[0].s)} ${getY(pts[0][key])}`;
        for (let i = 1; i < pts.length; i++) {
          d += ` L ${getX(pts[i].s)} ${getY(pts[i - 1][key])} L ${getX(pts[i].s)} ${getY(pts[i][key])}`;
        }
        return d;
      };

      let dots = pts.map(p => `
        <circle cx="${getX(p.s)}" cy="${getY(p.a_in)}" r="2.5" fill="#38bdf8"/>
        <circle cx="${getX(p.s)}" cy="${getY(p.a_out)}" r="2.5" fill="#f59e0b"/>
        <circle cx="${getX(p.s)}" cy="${getY(p.a_mid)}" r="2.5" fill="#10b981"/>
      `).join('');

      svg.innerHTML = `
        ${grid}
        <path d="${makeStep('a_in')}" fill="none" stroke="#38bdf8" stroke-width="2"/>
        <path d="${makeStep('a_out')}" fill="none" stroke="#f59e0b" stroke-width="2"/>
        <path d="${makeStep('a_mid')}" fill="none" stroke="#10b981" stroke-width="2"/>
        ${dots}
      `;
    }

    function renderCrucesPersonas(maxSec) {
      const svg = document.getElementById('svg-personas');
      const pts = crucesData.filter(d => d.s <= maxSec);
      const last = pts[pts.length - 1] || crucesData[0];
      document.getElementById('val-personas-in').innerText = last.p_in;
      document.getElementById('val-personas-out').innerText = last.p_out;

      const w = 540, h = 220, padL = 35, padB = 30, padT = 20, padR = 20;
      const gw = w - padL - padR, gh = h - padT - padB;
      const getX = s => padL + (s / 60) * gw;
      const getY = v => padT + gh - (v / 10) * gh;

      let grid = '';
      [0, 2, 4, 6, 8, 10].forEach(v => {
        const y = getY(v);
        grid += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#2d3748" stroke-dasharray="3,3"/><text x="${padL - 6}" y="${y + 3}" fill="#a0aec0" font-size="9" text-anchor="end" font-family="monospace">${v}</text>`;
      });
      [0, 10, 20, 30, 40, 50, 60].forEach(s => {
        const x = getX(s);
        grid += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${h - padB}" stroke="#1a202c"/><text x="${x}" y="${h - padB + 14}" fill="#a0aec0" font-size="9" text-anchor="middle" font-family="monospace">${s}</text>`;
      });

      const makeStep = key => {
        if (pts.length === 0) return '';
        let d = `M ${getX(pts[0].s)} ${getY(pts[0][key])}`;
        for (let i = 1; i < pts.length; i++) {
          d += ` L ${getX(pts[i].s)} ${getY(pts[i - 1][key])} L ${getX(pts[i].s)} ${getY(pts[i][key])}`;
        }
        return d;
      };

      let dots = pts.map(p => `
        <circle cx="${getX(p.s)}" cy="${getY(p.p_in)}" r="2.5" fill="#38bdf8"/>
        <circle cx="${getX(p.s)}" cy="${getY(p.p_out)}" r="2.5" fill="#f59e0b"/>
      `).join('');

      svg.innerHTML = `
        ${grid}
        <path d="${makeStep('p_in')}" fill="none" stroke="#38bdf8" stroke-width="2"/>
        <path d="${makeStep('p_out')}" fill="none" stroke="#f59e0b" stroke-width="2"/>
        ${dots}
      `;
    }

    function renderObjectsChart() {
      const svg = document.getElementById('svg-objects');
      const legend = document.getElementById('legend-objects');
      const classes = [
        { k: 'auto', lbl: 'Auto', c: '#f87171', fill: 'rgba(248,113,113,0.2)' },
        { k: 'bici', lbl: 'Bicicleta', c: '#4ade80', fill: 'rgba(74,222,128,0.2)' },
        { k: 'bus', lbl: 'Bus', c: '#c084fc', fill: 'rgba(192,132,252,0.2)' },
        { k: 'cam', lbl: 'Camión', c: '#2dd4bf', fill: 'rgba(45,212,191,0.2)' },
        { k: 'moto', lbl: 'Motocicleta', c: '#fbbf24', fill: 'rgba(251,191,36,0.2)' },
        { k: 'per', lbl: 'Persona', c: '#60a5fa', fill: 'rgba(96,165,250,0.2)' }
      ];

      legend.innerHTML = classes.map(c => `
        <span class="flex items-center gap-1.5 px-2 py-1 rounded bg-black/40 border border-gray-800">
          <span class="w-2.5 h-2.5 rounded-full" style="background:${c.c}"></span> ${c.lbl}
        </span>
      `).join('');

      const w = 800, h = 280, padL = 40, padB = 35, padT = 20, padR = 25;
      const gw = w - padL - padR, gh = h - padT - padB;
      const getX = s => padL + (s / 7) * gw;
      const getY = v => padT + gh - (v / 5.5) * gh;

      let grid = '';
      [0, 1, 2, 3, 4, 5].forEach(v => {
        const y = getY(v);
        grid += `<line x1="${padL}" y1="${y}" x2="${w - padR}" y2="${y}" stroke="#2d3748" stroke-dasharray="3,3"/><text x="${padL - 6}" y="${y + 3}" fill="#a0aec0" font-size="10" text-anchor="end" font-family="monospace">${v}</text>`;
      });
      [0, 1, 2, 3, 4, 5, 6, 7].forEach(s => {
        const x = getX(s);
        grid += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${h - padB}" stroke="#1a202c"/><text x="${x}" y="${h - padB + 16}" fill="#a0aec0" font-size="10" text-anchor="middle" font-family="monospace">${s}s</text>`;
      });

      let paths = classes.map(c => {
        const line = objectsData.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(d.s)} ${getY(d[c.k])}`).join(' ');
        const area = `${line} L ${getX(7)} ${getY(0)} L ${getX(0)} ${getY(0)} Z`;
        const dots = objectsData.map(d => `<circle cx="${getX(d.s)}" cy="${getY(d[c.k])}" r="3" fill="${c.c}"/>`).join('');
        return `<path d="${area}" fill="${c.fill}"/><path d="${line}" fill="none" stroke="${c.c}" stroke-width="2.2"/>${dots}`;
      }).join('');

      svg.innerHTML = grid + paths;
    }

    function laneLabel(x, l) {
      return `<text x="${x + 21}" y="180" fill="#a0aec0" font-size="9" text-anchor="end" transform="rotate(-15, ${x + 21}, 180)">${l}</text>`;
    }

    function renderLanesCharts() {
      const svgBar = document.getElementById('svg-lanes-bar');
      let bars = lanes.map((d, i) => {
        const x = 35 + i * 68 + 10;
        const h = (d.v / 10) * 130;
        const y = 160 - h;
        return `
          <rect x="${x}" y="${y}" width="42" height="${h}" fill="${d.c}" rx="2"/>
          <text x="${x + 21}" y="${y - 4}" fill="#fff" font-size="11" font-weight="bold" text-anchor="middle" font-family="monospace">${d.v}</text>
          ${laneLabel(x, d.l)}
        `;
      }).join('');
      svgBar.innerHTML = `<line x1="30" y1="160" x2="310" y2="160" stroke="#4a5568"/>` + bars;

      const svgComp = document.getElementById('svg-lanes-comp');
      const totIn = lanes.filter(d => /IN\)/.test(d.l)).reduce((a, d) => a + d.v, 0);
      const totOut = lanes.filter(d => /OUT\)/.test(d.l)).reduce((a, d) => a + d.v, 0);
      const groups = [{ l: 'Salida (OUT)', v: totOut, c: '#10b981' }, { l: 'Entrada (IN)', v: totIn, c: '#f59e0b' }];
      const max = Math.max(totIn, totOut, 1);
      let compBars = groups.map((d, i) => {
        const x = 70 + i * 110;
        const h = (d.v / max) * 130;
        const y = 160 - h;
        return `
          <rect x="${x}" y="${y}" width="60" height="${h}" fill="${d.c}" rx="2"/>
          <text x="${x + 30}" y="${y - 4}" fill="#fff" font-size="11" font-weight="bold" text-anchor="middle" font-family="monospace">${d.v}</text>
          <text x="${x + 30}" y="178" fill="#a0aec0" font-size="9" text-anchor="middle">${d.l}</text>
        `;
      }).join('');
      svgComp.innerHTML = `<line x1="30" y1="160" x2="310" y2="160" stroke="#4a5568"/>` + compBars;

      const svgStep = document.getElementById('svg-lanes-step');
      const laneSteps = [
        { s: 0, o1: 0, o2: 0, i1: 0, i2: 0 },
        { s: 5, o1: 0, o2: 0, i1: 3, i2: 2 },
        { s: 12, o1: 0, o2: 0, i1: 4, i2: 2 },
        { s: 15, o1: 1, o2: 0, i1: 5, i2: 3 },
        { s: 20, o1: 1, o2: 2, i1: 8, i2: 5 },
        { s: 25, o1: 2, o2: 3, i1: 9, i2: 8 },
        { s: 30, o1: 2, o2: 3, i1: 9, i2: 10 }
      ];
      const getSX = s => 35 + (s / 30) * 290;
      const getSY = v => 160 - (v / 10) * 130;

      const mkStep = k => laneSteps.map((d, i) => {
        if (i === 0) return `M ${getSX(d.s)} ${getSY(d[k])}`;
        return `L ${getSX(d.s)} ${getSY(laneSteps[i - 1][k])} L ${getSX(d.s)} ${getSY(d[k])}`;
      }).join(' ');

      svgStep.innerHTML = `
        <line x1="35" y1="160" x2="330" y2="160" stroke="#4a5568"/>
        <path d="${mkStep('o1')}" fill="none" stroke="#10b981" stroke-width="2"/>
        <path d="${mkStep('o2')}" fill="none" stroke="#059669" stroke-width="2"/>
        <path d="${mkStep('i1')}" fill="none" stroke="#facc15" stroke-width="2"/>
        <path d="${mkStep('i2')}" fill="none" stroke="#f59e0b" stroke-width="2"/>
        <text x="35" y="176" fill="#a0aec0" font-size="9">0s</text>
        <text x="180" y="176" fill="#a0aec0" font-size="9">15s</text>
        <text x="325" y="176" fill="#a0aec0" font-size="9">30s</text>
      `;
    }

    function toggleMobileMenu() {
      const m = document.getElementById('mobile-nav-menu');
      const b = document.getElementById('mobile-nav-btn');
      if (!m) return;
      const oculto = m.classList.toggle('hidden');
      if (b) b.setAttribute('aria-expanded', oculto ? 'false' : 'true');
    }
  
