/* ==================== MOTOR WEBGL 2.5D (DEPTH PARALLAX REAL) ==================== */
window.createDepthStage = function createDepthStage(canvas) {
  const gl =
    canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false }) ||
    canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) return null;

  const vsSrc = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const fsSrc = `
    precision mediump float;
    uniform sampler2D uImg;
    uniform sampler2D uDepth;
    uniform vec2 uOffset;
    uniform vec2 uCoverScale;
    varying vec2 vUv;

    void main() {
      // Mapeamento object-fit: cover + leve overscan (1.06) para evitar bordas no deslocamento
      vec2 baseUv = (vUv - 0.5) * uCoverScale / 1.065 + 0.5;
      float depth = texture2D(uDepth, baseUv).r;
      // Frente (depth ~ 1) se desloca mais do que o fundo (depth ~ 0)
      vec2 displaced = baseUv - uOffset * (depth - 0.35);
      displaced = clamp(displaced, 0.002, 0.998);
      gl_FragColor = texture2D(uImg, displaced);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uImg = gl.getUniformLocation(prog, 'uImg');
  const uDepth = gl.getUniformLocation(prog, 'uDepth');
  const uOffset = gl.getUniformLocation(prog, 'uOffset');
  const uCoverScale = gl.getUniformLocation(prog, 'uCoverScale');
  gl.uniform1i(uImg, 0);
  gl.uniform1i(uDepth, 1);

  const imgTextures = [];
  const depthTextures = [];
  let currentScene = 0;

  function makeTexture(unit) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  function loadPair(index, imgUrl, depthUrl, onImageLoaded) {
    const imgTex = makeTexture(0);
    const depthTex = makeTexture(1);
    imgTextures[index] = { tex: imgTex, ready: false };
    depthTextures[index] = { tex: depthTex, ready: false };

    const im = new Image();
    im.onload = () => {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, imgTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      imgTextures[index].ready = true;
      if (onImageLoaded) onImageLoaded();
    };
    im.onerror = () => {
      if (onImageLoaded) onImageLoaded();
    };
    im.src = imgUrl;

    const dm = new Image();
    dm.onload = () => {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, depthTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, dm);
      depthTextures[index].ready = true;
    };
    dm.src = depthUrl;
  }

  let coverScale = [1, 1];
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);

    const viewAspect = w / h;
    const imgAspect = 16 / 9;
    if (viewAspect > imgAspect) {
      coverScale = [1, imgAspect / viewAspect];
    } else {
      coverScale = [viewAspect / imgAspect, 1];
    }
  }

  resize();
  window.addEventListener('resize', resize);

  function setScene(index) {
    currentScene = index;
  }

  function render(ox, oy) {
    const imgEntry = imgTextures[currentScene];
    const depEntry = depthTextures[currentScene];
    if (!imgEntry || !imgEntry.ready || !depEntry || !depEntry.ready) return false;

    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, imgEntry.tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, depEntry.tex);

    gl.uniform2f(uOffset, ox, oy);
    gl.uniform2f(uCoverScale, coverScale[0], coverScale[1]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return true;
  }

  return { loadPair, setScene, render };
};

/* ==================== ATMOSFERA VIVA ESPECÍFICA POR CENA ==================== */
window.createLivingAtmosphere = function createLivingAtmosphere(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { render() {} };

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = 0;
  let h = 0;
  let motes = [];
  let steamPuffs = [];
  let mistBanks = [];

  const spawnMote = (anywhere, atTop = false) => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : atTop ? -10 : h + 10,
    r: Math.pow(Math.random(), 2.6) * 2.3 + 0.4,
    vy: Math.random() * 0.22 + 0.06,
    vx: (Math.random() - 0.5) * 0.14,
    phase: Math.random() * Math.PI * 2,
    a: Math.random() * 0.52 + 0.18,
  });

  const spawnSteam = (anywhere) => ({
    x: w * (0.81 + Math.random() * 0.13),
    y: anywhere ? h * (0.22 + Math.random() * 0.34) : h * (0.48 + Math.random() * 0.07),
    r: 18 + Math.random() * 34,
    vy: 0.28 + Math.random() * 0.32,
    vx: (Math.random() - 0.5) * 0.18,
    phase: Math.random() * Math.PI * 2,
    life: anywhere ? Math.random() : 0,
  });

  const spawnMist = (i) => ({
    x: (i / 4) * w * 1.3 - w * 0.15,
    y: h * (0.12 + (i % 3) * 0.1),
    rx: w * (0.28 + (i % 2) * 0.12),
    ry: h * 0.13,
    speed: 0.16 + (i % 3) * 0.08,
    alpha: 0.09 + (i % 2) * 0.05,
  });

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(62, Math.max(24, Math.round((w * h) / 24000)));
    motes = Array.from({ length: count }, () => spawnMote(true));
    steamPuffs = Array.from({ length: 16 }, () => spawnSteam(true));
    mistBanks = Array.from({ length: 5 }, (_, i) => spawnMist(i));
  }

  resize();
  window.addEventListener('resize', resize);

  function drawGlow(nx, ny, radiusPx, r, g, b, alpha) {
    const cx = nx * w;
    const cy = ny * h;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radiusPx);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
    grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${alpha * 0.35})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSparkle(nx, ny, size, alpha) {
    const cx = nx * w;
    const cy = ny * h;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = `rgba(255, 236, 180, ${alpha})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.lineTo(size, 0);
    ctx.moveTo(0, -size);
    ctx.lineTo(0, size);
    ctx.stroke();
    ctx.restore();
    drawGlow(nx, ny, size * 2.2, 255, 224, 150, alpha * 0.45);
  }

  function render(t, sceneIndex, scrollVelocity, isTransitioning, holdPower = 0) {
    ctx.clearRect(0, 0, w, h);

    // 1. Efeitos atmosféricos específicos quando a cena está em foco
    if (!isTransitioning) {
      if (sceneIndex === 0) {
        // Cena 1: Névoa da serra deslizando nas montanhas + brilho quente das janelas e poste
        ctx.globalCompositeOperation = 'screen';
        for (const m of mistBanks) {
          m.x += m.speed;
          if (m.x - m.rx > w) m.x = -m.rx;
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.scale(1, m.ry / m.rx);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, m.rx);
          g.addColorStop(0, `rgba(245, 240, 230, ${m.alpha})`);
          g.addColorStop(1, 'rgba(245, 240, 230, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, m.rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        const lampPulse = 0.24 + 0.08 * Math.sin(t * 0.0024);
        drawGlow(0.215, 0.56, Math.min(w, h) * 0.14, 255, 210, 125, lampPulse);
        drawGlow(0.41, 0.69, Math.min(w, h) * 0.16, 255, 200, 115, 0.12 + 0.04 * Math.sin(t * 0.0017));
        drawGlow(0.57, 0.69, Math.min(w, h) * 0.16, 255, 200, 115, 0.12 + 0.04 * Math.cos(t * 0.0015));
      } else if (sceneIndex === 1) {
        // Cena 2: Raios de sol suaves das janelas + vapor subindo dos tachos de cobre
        ctx.globalCompositeOperation = 'screen';
        const sunPulse = 0.08 + 0.03 * Math.sin(t * 0.0012);
        ctx.save();
        const rayGrad = ctx.createLinearGradient(w * 0.1, h * 0.2, w * 0.52, h * 0.78);
        rayGrad.addColorStop(0, `rgba(255, 224, 155, ${sunPulse})`);
        rayGrad.addColorStop(1, 'rgba(255, 224, 155, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(w * 0.06, h * 0.22);
        ctx.lineTo(w * 0.36, h * 0.16);
        ctx.lineTo(w * 0.62, h * 0.85);
        ctx.lineTo(w * 0.22, h * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        for (const p of steamPuffs) {
          p.y -= p.vy * (1 + holdPower * 1.4);
          p.x += p.vx + Math.sin(t * 0.0015 + p.phase) * 0.25;
          p.life += 0.0055 * (1 + holdPower * 0.9);
          if (p.life >= 1 || p.y < h * 0.12) Object.assign(p, spawnSteam(false));
          const fade = Math.sin(p.life * Math.PI) * (0.14 + holdPower * 0.14);
          const r = p.r * (0.7 + p.life * 0.9);
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          g.addColorStop(0, `rgba(255, 245, 232, ${fade})`);
          g.addColorStop(1, 'rgba(255, 245, 232, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        }

        // HOLD & POUR na Cena 2: fio vivo de chocolate quente escorrendo da jarra para o molde!
        if (holdPower > 0.02) {
          const sx = w * 0.625;
          const sy = h * 0.565;
          const ex = w * 0.618;
          const ey = h * 0.685;

          // Brilho dourado aquecendo o centro do ateliê
          ctx.globalCompositeOperation = 'lighter';
          drawGlow(0.62, 0.62, Math.min(w, h) * (0.2 + holdPower * 0.18), 255, 198, 112, holdPower * 0.24);

          // Fluxo contínuo de chocolate derretido
          ctx.globalCompositeOperation = 'source-over';
          ctx.save();
          const streamGrad = ctx.createLinearGradient(sx, sy, ex, ey);
          streamGrad.addColorStop(0, `rgba(110, 52, 24, ${0.88 * holdPower})`);
          streamGrad.addColorStop(0.5, `rgba(168, 92, 42, ${0.95 * holdPower})`);
          streamGrad.addColorStop(1, `rgba(82, 34, 16, ${0.9 * holdPower})`);
          ctx.strokeStyle = streamGrad;
          ctx.lineWidth = 4 + holdPower * 5.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          const wobble = Math.sin(t * 0.014) * 3.5 * holdPower;
          ctx.quadraticCurveTo(sx + wobble, (sy + ey) * 0.5, ex, ey);
          ctx.stroke();

          // Fio de brilho especular no chocolate líquido
          ctx.strokeStyle = `rgba(255, 224, 168, ${0.55 * holdPower})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sx - 1.5, sy + 2);
          ctx.quadraticCurveTo(sx - 1.5 + wobble * 0.8, (sy + ey) * 0.5, ex - 1, ey - 2);
          ctx.stroke();

          // Ondinhas no molde onde o chocolate cai
          const rippleR = (8 + ((t * 0.04) % 18)) * holdPower;
          ctx.strokeStyle = `rgba(255, 214, 145, ${(1 - rippleR / 26) * 0.55 * holdPower})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(ex, ey, rippleR * 1.6, rippleR * 0.55, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (sceneIndex === 2) {
        // Cena 3: Brilhos dourados cintilando na barra de pistache, bombons e balança
        ctx.globalCompositeOperation = 'lighter';
        const pts = [
          [0.24, 0.58, 0.0],
          [0.37, 0.53, 1.4],
          [0.19, 0.34, 2.7],
          [0.49, 0.56, 3.8],
          [0.64, 0.68, 5.1],
        ];
        pts.forEach(([px, py, ph]) => {
          const s = Math.max(0, Math.sin(t * 0.0022 + ph));
          const sparkle = Math.pow(s, 3);
          if (sparkle > 0.04) drawSparkle(px, py, 7 + sparkle * 10, sparkle * 0.72);
        });
      } else if (sceneIndex === 3) {
        // Cena 4: Lanternas e postes do Festival pulsando suavemente
        ctx.globalCompositeOperation = 'lighter';
        const lamps = [
          [0.08, 0.42, 0.0],
          [0.92, 0.43, 1.1],
          [0.24, 0.47, 2.2],
          [0.52, 0.50, 3.3],
          [0.78, 0.48, 4.4],
        ];
        lamps.forEach(([lx, ly, ph]) => {
          const pulse = (0.14 + 0.07 * Math.sin(t * 0.0026 + ph)) * (1 + holdPower * 1.4);
          drawGlow(lx, ly, Math.min(w, h) * (0.11 + holdPower * 0.07), 255, 206, 118, pulse);
        });

        // HOLD na Cena 4 (estilo AntiGravity do Santioni): espiral de linhas cinéticas e faíscas douradas!
        if (holdPower > 0.02) {
          const cx = w * 0.68;
          const cy = h * 0.58;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * 0.0016);
          const rays = 18;
          for (let i = 0; i < rays; i++) {
            const ang = (i / rays) * Math.PI * 2;
            const r1 = 55 + ((t * 0.09 + i * 24) % 160);
            const r2 = r1 + 38 + holdPower * 42;
            ctx.strokeStyle = `rgba(255, 224, 155, ${0.32 * holdPower})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
            ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (sceneIndex === 4) {
        // Cena 5: Luminárias pendentes aconchegantes + brilho no sininho de latão
        ctx.globalCompositeOperation = 'lighter';
        const p1 = 0.16 + 0.05 * Math.sin(t * 0.0018);
        const p2 = 0.16 + 0.05 * Math.cos(t * 0.0016);
        drawGlow(0.35, 0.25, Math.min(w, h) * 0.18, 255, 214, 130, p1);
        drawGlow(0.55, 0.23, Math.min(w, h) * 0.2, 255, 214, 130, p2);
        const bell = Math.pow(Math.max(0, Math.sin(t * 0.0019 + 1.2)), 4);
        if (bell > 0.05) drawSparkle(0.56, 0.76, 6 + bell * 8, bell * 0.65);
      }
    }

    // 2. Poeira dourada contínua reativa ao scroll e ao gesto HOLD
    ctx.globalCompositeOperation = 'lighter';
    const boost = Math.max(-5, Math.min(5, scrollVelocity * 3.2)) + holdPower * 2.4;
    for (const m of motes) {
      m.y -= m.vy + boost * (0.4 + m.r * 0.35);
      m.x += m.vx + Math.sin(t * 0.0005 + m.phase) * 0.14;
      if (m.y < -14) Object.assign(m, spawnMote(false, false));
      else if (m.y > h + 14) Object.assign(m, spawnMote(false, true));
      const twinkle = 0.6 + 0.4 * Math.sin(t * 0.002 + m.phase * 3);
      const radius = m.r * 4.5;
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, radius);
      g.addColorStop(0, `rgba(255, 228, 165, ${m.a * twinkle})`);
      g.addColorStop(0.3, `rgba(212, 169, 98, ${m.a * twinkle * 0.4})`);
      g.addColorStop(1, 'rgba(212, 169, 98, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return { render };
};
