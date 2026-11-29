// Live field: a 2D wave equation solved in the page header.
// u_tt = c^2 (u_xx + u_yy), leapfrog in time, 5-point Laplacian, a sponge layer
// at the edges, a reservoir behind a dam that breaks, and a few islands that
// reflect the waves. Visitors drop stones with a tap, click or drag.
(() => {
  const canvas = document.getElementById("field");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  // the solver works on a coarse grid in `off`; `canvas` shows it smoothly
  // scaled at screen resolution, with islands and walls drawn as vectors
  const stage = canvas.closest(".stage");
  const out = (k) => stage.querySelector(`[data-r="${k}"]`);
  const runBtn = stage.querySelector('[data-act="run"]');
  const damBtn = stage.querySelector('[data-act="dam"]');
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const K = 0.24;          // (c dt / dx)^2, stable below 0.5 in 2D
  const DT = 0.05;         // shown time per step
  const SUB = 2;           // steps per frame
  let nx, ny, u, uo, wall, damp, drain, img, lut, land, shore, time = 0, frame = 0;
  let basin = null, dam = null, isles = [], breached = false, sx = 1, sy = 1, nextRain = 0;
  const off = document.createElement("canvas");
  const octx = off.getContext("2d");
  let running = !reduceMotion, onScreen = true, wakeAt = 0;

  // ---------- colours from the stylesheet ----------
  const hex = (v) => {
    v = v.trim().replace("#", "");
    return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16));
  };
  function readColours() {
    const cs = getComputedStyle(document.documentElement);
    const neg = hex(cs.getPropertyValue("--f-neg"));
    const mid = hex(cs.getPropertyValue("--f-zero"));
    const pos = hex(cs.getPropertyValue("--f-pos"));
    land = hex(cs.getPropertyValue("--f-land"));
    shore = cs.getPropertyValue("--f-shore").trim();
    lut = new Uint8ClampedArray(512 * 3);
    for (let i = 0; i < 512; i++) {
      const t = i / 255.5 - 1; // -1 .. 1
      const a = t < 0 ? neg : pos, w = Math.min(1, Math.abs(t)) ** 0.8;
      for (let c = 0; c < 3; c++) lut[i * 3 + c] = mid[c] + (a[c] - mid[c]) * w;
    }
  }

  // ---------- grid ----------
  function setup() {
    const r = canvas.getBoundingClientRect();
    const cell = r.width < 700 ? 4 : 5;
    nx = Math.max(60, Math.round(r.width / cell));
    ny = Math.max(40, Math.round(r.height / cell));
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    off.width = nx; off.height = ny;
    sx = canvas.width / nx; sy = canvas.height / ny;
    const n = nx * ny;
    u = new Float32Array(n); uo = new Float32Array(n);
    wall = new Uint8Array(n); damp = new Float32Array(n); drain = new Float32Array(n);
    img = octx.createImageData(nx, ny);
    out("grid").textContent = `${nx} × ${ny}`;
    // sponge: stronger friction near the edges absorbs outgoing waves
    const S = 14;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const d = Math.min(x, y, nx - 1 - x, ny - 1 - y);
      damp[y * nx + x] = d >= S ? 0.997 : 0.997 - 0.08 * ((S - d) / S) ** 2;
      drain[y * nx + x] = d >= S ? 1 : 1 - 0.02 * ((S - d) / S) ** 2;
    }
    // islands
    const R = Math.min(nx, ny);
    isles = [[0.36, 0.3, 0.055], [0.53, 0.7, 0.08], [0.64, 0.27, 0.045]].map(([fx, fy, fr]) => [fx * nx, fy * ny, fr * R]);
    for (const [cx, cy, cr] of isles) disc(cx, cy, cr, 1);
    // reservoir: a walled basin on the right, its left wall is the dam
    const bx0 = Math.min(Math.round(nx * 0.78), nx - 40), bx1 = nx - 16, by0 = 16, by1 = ny - 16;
    basin = { bx0, bx1, by0, by1 };
    dam = { x: bx0, y0: by0 + Math.round((by1 - by0) * 0.14), y1: by1 - Math.round((by1 - by0) * 0.14) };
    fill();
    time = 0;
  }
  function disc(cx, cy, r, v) {
    for (let y = Math.max(1, Math.floor(cy - r)); y < Math.min(ny - 1, cy + r); y++)
      for (let x = Math.max(1, Math.floor(cx - r)); x < Math.min(nx - 1, cx + r); x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) wall[y * nx + x] = v;
  }
  function fill() {
    const { bx0, bx1, by0, by1 } = basin;
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      const i = y * nx + x;
      const edge = x === bx0 || x === bx1 || y === by0 || y === by1;
      wall[i] = edge ? 2 : 0;
      u[i] = uo[i] = edge ? 0 : 1;
    }
  }
  function breakDam() {
    for (let y = dam.y0; y <= dam.y1; y++) wall[y * nx + dam.x] = 0;
    breached = true;
    // soften the step at the breach: a sharp jump excites grid-scale ripples
    for (let pass = 0; pass < 6; pass++)
      for (const f of [u, uo])
        for (let y = dam.y0 - 4; y <= dam.y1 + 4; y++)
          for (let x = dam.x - 8; x <= dam.x + 8; x++) {
            const i = y * nx + x;
            if (wall[i] || x < 1 || x >= nx - 1) continue;
            let sum = f[i] * 2, w = 2;
            for (const j of [i - 1, i + 1, i - nx, i + nx]) if (!wall[j]) { sum += f[j]; w++; }
            f[i] = sum / w;
          }
  }
  function refill() {
    // calm the field, fill the basin again, then breach the dam
    u.fill(0); uo.fill(0); fill(); time = 0; breached = false;
    draw();
    setTimeout(breakDam, reduceMotion ? 0 : 500);
  }

  // ---------- physics ----------
  function step() {
    for (let y = 1; y < ny - 1; y++) {
      let i = y * nx + 1;
      for (let x = 1; x < nx - 1; x++, i++) {
        if (wall[i]) { uo[i] = 0; continue; }
        const c = u[i];
        // reflecting walls: a wall cell mirrors the current cell
        const l = wall[i - 1] ? c : u[i - 1], r = wall[i + 1] ? c : u[i + 1];
        const t = wall[i - nx] ? c : u[i - nx], b = wall[i + nx] ? c : u[i + nx];
        // friction damps the velocity (u - u_old), so still water stays still
        // and water leaves the map through the sponge at the edges
        uo[i] = (c + (c - uo[i]) * damp[i] + K * (l + r + t + b - 4 * c)) * drain[i];
      }
    }
    const tmp = u; u = uo; uo = tmp;
    // once the dam is open, the water level relaxes back to rest (seepage),
    // scaling both time levels so the decay adds no oscillation of its own
    if (breached) for (let i = 0; i < u.length; i++) { u[i] *= 0.9988; uo[i] *= 0.9988; }
    time += DT;
  }
  function stone(px, py, amp, rad) {
    const r = canvas.getBoundingClientRect();
    const cx = ((px - r.left) / r.width) * nx, cy = ((py - r.top) / r.height) * ny;
    // a splash that adds no water: a dip ringed by a crest (Ricker wavelet)
    for (let y = Math.max(1, Math.floor(cy - rad * 3)); y < Math.min(ny - 1, cy + rad * 3); y++)
      for (let x = Math.max(1, Math.floor(cx - rad * 3)); x < Math.min(nx - 1, cx + rad * 3); x++) {
        const i = y * nx + x;
        if (wall[i]) continue;
        const q = ((x - cx) ** 2 + (y - cy) ** 2) / (rad * rad);
        const g = amp * (1 - q) * Math.exp(-q);
        u[i] -= g; uo[i] -= g;
      }
  }

  // ---------- drawing: colour by height, light from the upper left ----------
  function draw() {
    const d = img.data;
    let amp = 0;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * nx + x, o = i * 4;
      if (wall[i]) { d[o] = land[0]; d[o + 1] = land[1]; d[o + 2] = land[2]; d[o + 3] = 255; continue; }
      const v = u[i];
      if (Math.abs(v) > amp && v < 0.99) amp = Math.abs(v);
      const k = Math.max(0, Math.min(511, Math.round((v / 0.45 + 1) * 255.5))) * 3;
      const gx = (x > 0 && x < nx - 1) ? u[i + 1] - u[i - 1] : 0;
      const gy = (y > 0 && y < ny - 1) ? u[i + nx] - u[i - nx] : 0;
      const s = 1 + Math.max(-0.35, Math.min(0.35, (gx + gy) * 1.6));
      d[o] = lut[k] * s; d[o + 1] = lut[k + 1] * s; d[o + 2] = lut[k + 2] * s; d[o + 3] = 255;
    }
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    // islands with two contour rings, basin walls, and the dam until it breaks
    const L = `rgb(${land.join(",")})`;
    ctx.lineWidth = Math.max(1, sx * 0.3);
    for (const [cx, cy, cr] of isles) {
      ctx.fillStyle = L;
      ctx.beginPath(); ctx.ellipse(cx * sx, cy * sy, cr * sx, cr * sy, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = shore;
      for (const f of [1, 0.66, 0.33]) {
        ctx.beginPath(); ctx.ellipse((cx + (1 - f) * cr * 0.15) * sx, (cy - (1 - f) * cr * 0.2) * sy, cr * f * sx, cr * f * sy, 0, 0, 7); ctx.stroke();
      }
    }
    const { bx0, bx1, by0, by1 } = basin;
    ctx.strokeStyle = shore; ctx.lineWidth = sx * 1.2; ctx.lineCap = "square";
    ctx.beginPath();
    ctx.moveTo((bx0 + 0.5) * sx, (dam.y0 - 0.5) * sy); ctx.lineTo((bx0 + 0.5) * sx, (by0 + 0.5) * sy);
    ctx.lineTo((bx1 + 0.5) * sx, (by0 + 0.5) * sy); ctx.lineTo((bx1 + 0.5) * sx, (by1 + 0.5) * sy);
    ctx.lineTo((bx0 + 0.5) * sx, (by1 + 0.5) * sy); ctx.lineTo((bx0 + 0.5) * sx, (dam.y1 + 1.5) * sy);
    if (!breached) ctx.lineTo((bx0 + 0.5) * sx, (dam.y0 - 0.5) * sy);
    ctx.stroke();
    if (frame++ % 6 === 0) {
      out("t").textContent = time.toFixed(2);
      out("amp").textContent = amp.toFixed(3);
    }
  }

  function loop() {
    if (!(running && onScreen && !document.hidden)) { looping = false; return; }
    for (let s = 0; s < SUB; s++) step();
    // light rain keeps the open water moving
    const now = performance.now();
    if (now > nextRain) {
      nextRain = now + 700 + Math.random() * 1400;
      const r = canvas.getBoundingClientRect();
      stone(r.left + Math.random() * r.width * 0.75, r.top + Math.random() * r.height, 0.18, 1.6);
    }
    draw();
    requestAnimationFrame(loop);
  }
  let looping = false;
  const kick = () => { if (!looping && running && onScreen && !document.hidden) { looping = true; requestAnimationFrame(loop); } };

  function setRunning(on) {
    running = on;
    runBtn.textContent = on ? "Pause" : "Run";
    runBtn.setAttribute("aria-pressed", String(on));
    kick();
  }

  // ---------- input ----------
  canvas.addEventListener("pointerdown", (e) => {
    stone(e.clientX, e.clientY, 0.9, 2.6);
    if (!running) { setRunning(true); }
    draw();
  });
  canvas.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (!running || now < wakeAt) return;
    wakeAt = now + 30;
    // pressed: a strong drag; hovering with a mouse: a light wake
    if (e.buttons) stone(e.clientX, e.clientY, 0.5, 2.2);
    else if (e.pointerType === "mouse") stone(e.clientX, e.clientY, 0.07, 2.4);
  });
  runBtn.addEventListener("click", () => setRunning(!running));
  damBtn.addEventListener("click", () => { refill(); if (!running) setRunning(true); });

  if ("IntersectionObserver" in window)
    new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; kick(); }).observe(canvas);
  document.addEventListener("visibilitychange", kick);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readColours(); draw(); });
  let lastW = 0, rt;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      const w = canvas.getBoundingClientRect().width;
      if (Math.abs(w - lastW) > 40) { lastW = w; setup(); breakDam(); draw(); }
    }, 200);
  });

  // ---------- start: the dam breaks once on arrival ----------
  readColours();
  setup();
  lastW = canvas.getBoundingClientRect().width;
  draw();
  if (reduceMotion) {
    // no motion until asked: show the full reservoir and a Run button
    setRunning(false);
  } else {
    setRunning(true);
    setTimeout(breakDam, 900);
  }
})();
