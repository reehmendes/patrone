const SCENES = [
  {
    copy: 'FUNDADA EM <strong>1913</strong> NA RUA CORONEL VEIGA, ENTRE A NEBLINA DA SERRA IMPERIAL.',
    image: './assets/cena1.webp',
  },
  {
    copy: 'NO CALOR DOS <strong>TACHOS DE COBRE</strong>, A MOLDAGEM MANUAL PRESERVA UMA RECEITA CENTENÁRIA.',
    image: './assets/cena2.webp',
  },
  {
    copy: 'DAS <strong>BARRAS DE PISTACHE</strong> AOS BOMBONS FINOS E FRUTAS BANHADAS NO CHOCOLATE ARTESANAL.',
    image: './assets/cena3.webp',
  },
  {
    copy: 'TRADIÇÃO VIVA NO <strong>FESTIVAL DO CHOCOLATE</strong> E NAS RUAS DA CIDADE IMPERIAL DE PETRÓPOLIS.',
    image: './assets/cena4.webp',
  },
  {
    copy: '<strong>PASSAPORTE IMPERIAL</strong> · TER–SEX 8H ÀS 17H · SÁB 8H ÀS 16H · VISITE A FÁBRICA EM PETRÓPOLIS.',
    image: './assets/cena5.webp',
    hasCta: true,
  },
];

const MAX_PROGRESS = SCENES.length - 1; // 0.0 -> 4.0

const stillLayer = document.getElementById('still-layer');
const stillImg = document.getElementById('still-img');
const videos = Array.from(document.querySelectorAll('.scrub-video'));
const lightFlash = document.getElementById('light-flash');
const narrativeEl = document.getElementById('narrative');
const copyEl = document.getElementById('scene-copy');
const ctaEl = document.getElementById('scene-cta');
const railFill = document.getElementById('rail-fill');
const scrollHint = document.getElementById('scroll-hint');
const btnEnter = document.getElementById('btn-enter');
const btnHome = document.getElementById('btn-home');
const btnAudio = document.getElementById('btn-audio');

let isIntro = true;
let isAutoEntering = false;
let hasUserScrolled = false;

// Linha do tempo contínua (0.0 a 4.0) com inércia sedosa
let targetProgress = 0;
let smoothProgress = 0;
let scrollVelocity = 0;
let activeSceneIndex = 0;
let activeSegIndex = -1;
let snapTimer = null;

const preloaderFill = document.getElementById('preloader-fill');
const preloaderPct = document.getElementById('preloader-pct');

// Pré-carrega as 5 imagens WebP + o 1º vídeo com barra de progresso real
(function runPreloader() {
  const totalAssets = SCENES.length + 1; // 5 imagens WebP + transicao1.mp4
  let loaded = 0;
  let finished = false;

  function markLoaded() {
    loaded = Math.min(totalAssets, loaded + 1);
    const pct = Math.round((loaded / totalAssets) * 100);
    if (preloaderFill) preloaderFill.style.width = `${pct}%`;
    if (preloaderPct) preloaderPct.textContent = `${pct}%`;
    if (loaded >= totalAssets) finishPreloader();
  }

  function finishPreloader() {
    if (finished) return;
    finished = true;
    if (preloaderFill) preloaderFill.style.width = '100%';
    if (preloaderPct) preloaderPct.textContent = '100%';
    setTimeout(() => {
      document.body.classList.remove('is-loading');
    }, 320);
  }

  SCENES.forEach((s) => {
    const img = new Image();
    img.onload = markLoaded;
    img.onerror = markLoaded;
    img.src = s.image;
  });

  const firstVideo = videos[0];
  if (firstVideo) {
    if (firstVideo.readyState >= 3) {
      markLoaded();
    } else {
      const done = () => {
        firstVideo.removeEventListener('canplay', done);
        firstVideo.removeEventListener('loadeddata', done);
        firstVideo.removeEventListener('error', done);
        markLoaded();
      };
      firstVideo.addEventListener('canplay', done);
      firstVideo.addEventListener('loadeddata', done);
      firstVideo.addEventListener('error', done);
    }
  } else {
    markLoaded();
  }

  // Segurança: libera em no máximo 3.2s mesmo em 3G/4G lento
  setTimeout(finishPreloader, 3200);
})();

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function setCaptionForScene(idx) {
  const scene = SCENES[idx];
  if (activeSceneIndex !== idx || !copyEl.innerHTML) {
    activeSceneIndex = idx;
    copyEl.innerHTML = scene.copy;
    ctaEl.hidden = !scene.hasCta;
    stillImg.src = scene.image;
  }
}

// Ímã gentil: se o usuário parar bem próximo de uma cena, assenta suavemente no quadro 2K exato
function scheduleSoftSnap() {
  clearTimeout(snapTimer);
  snapTimer = setTimeout(() => {
    if (isIntro || isAutoEntering) return;
    const nearest = Math.round(targetProgress);
    if (Math.abs(targetProgress - nearest) < 0.22) {
      targetProgress = nearest;
    }
  }, 550);
}

// Libera reprodução/scrubbing dos 4 vídeos no Safari (iPad/iPhone) dentro do clique inicial
function unlockVideosForMobile() {
  videos.forEach((v, idx) => {
    if (idx === 0) return; // vídeo 0 toca na entrada
    const p = v.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        v.pause();
        v.currentTime = 0;
      }).catch(() => {});
    }
  });
}

/* ==================== ABERTURA: ACENDER AS LUZES E ENTRAR ==================== */
btnEnter.addEventListener('click', () => {
  if (!isIntro) return;
  isIntro = false;
  isAutoEntering = true;
  document.body.classList.remove('is-intro');
  lightFlash.classList.add('is-igniting');

  enableAudio();
  unlockVideosForMobile();

  // Breve clarão na fachada antes de entrar pela porta para o Ateliê de Cobre
  setTimeout(() => {
    const v0 = videos[0];
    if (!v0) {
      isAutoEntering = false;
      targetProgress = 1;
      return;
    }
    videos.forEach((v, i) => v.classList.toggle('is-active', i === 0));
    activeSegIndex = 0;
    v0.currentTime = 0;
    v0.playbackRate = 1.25;

    const onPlaying = () => {
      v0.removeEventListener('playing', onPlaying);
      stillLayer.classList.add('is-hidden');
      narrativeEl.classList.add('is-hidden');
    };
    v0.addEventListener('playing', onPlaying);

    const finishIntro = () => {
      if (!isAutoEntering) return;
      isAutoEntering = false;
      v0.pause();
      targetProgress = 1;
      smoothProgress = 1;
      setCaptionForScene(1);
      stillLayer.classList.remove('is-hidden');
      narrativeEl.classList.remove('is-hidden');
    };

    v0.onended = finishIntro;
    v0.onerror = finishIntro;
    v0.play().catch(finishIntro);
  }, 480);
});

btnHome.addEventListener('click', () => {
  if (isIntro) return;
  cancelAutoEnter();
  targetProgress = 0;
});

function cancelAutoEnter() {
  if (!isAutoEntering) return;
  isAutoEntering = false;
  videos[0].pause();
  videos[0].onended = null;
}

/* ==================== CONTROLE CONTÍNUO: MOUSE, TOUCH E TECLADO ==================== */
function onUserScrollDelta(delta) {
  if (isIntro) return;
  cancelAutoEnter();
  if (!hasUserScrolled) {
    hasUserScrolled = true;
    scrollHint.classList.add('is-hidden');
  }
  targetProgress = clamp(targetProgress + delta, 0, MAX_PROGRESS);
  scheduleSoftSnap();
}

// Mouse wheel / Trackpad (contínuo e proporcional à força da rolagem)
window.addEventListener(
  'wheel',
  (e) => {
    if (isIntro) return;
    const normalized = clamp(e.deltaY, -140, 140) * 0.00145;
    onUserScrollDelta(normalized);
  },
  { passive: true }
);

// Touch drag contínuo (iPad e Celular)
let lastTouchY = null;
window.addEventListener(
  'touchstart',
  (e) => {
    lastTouchY = e.touches[0].clientY;
  },
  { passive: true }
);

window.addEventListener(
  'touchmove',
  (e) => {
    if (isIntro || lastTouchY === null) return;
    const currentY = e.touches[0].clientY;
    const dy = lastTouchY - currentY;
    lastTouchY = currentY;
    onUserScrollDelta(dy * 0.0028);
  },
  { passive: true }
);

window.addEventListener(
  'touchend',
  () => {
    lastTouchY = null;
    scheduleSoftSnap();
  },
  { passive: true }
);

// Teclado (avança/volta 1 capítulo suavemente)
window.addEventListener('keydown', (e) => {
  if (isIntro) {
    if (e.key === 'Enter' || e.key === ' ') btnEnter.click();
    return;
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === ' ') {
    cancelAutoEnter();
    hasUserScrolled = true;
    scrollHint.classList.add('is-hidden');
    targetProgress = clamp(Math.floor(targetProgress + 0.05) + 1, 0, MAX_PROGRESS);
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
    cancelAutoEnter();
    targetProgress = clamp(Math.ceil(targetProgress - 0.05) - 1, 0, MAX_PROGRESS);
  }
});

/* ==================== LOOP PRINCIPAL 60FPS (LERP + SCRUBBING) ==================== */
let lastFrameTime = performance.now();

function tick(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  if (!isIntro) {
    if (isAutoEntering) {
      // Sincroniza progresso com o vídeo de abertura tocando nativamente
      const v0 = videos[0];
      if (v0.duration > 0) {
        smoothProgress = clamp(v0.currentTime / v0.duration, 0, 1);
        targetProgress = smoothProgress;
      }
      scrollVelocity = 0.45;
    } else {
      // Amortecimento exponencial sedoso (estilo Lenis)
      const prev = smoothProgress;
      const ease = 1 - Math.exp(-7.5 * dt);
      smoothProgress += (targetProgress - smoothProgress) * ease;
      if (Math.abs(targetProgress - smoothProgress) < 0.0005) {
        smoothProgress = targetProgress;
      }
      scrollVelocity = (smoothProgress - prev) / Math.max(dt, 0.001);

      renderTimeline(smoothProgress);
    }

    // Barra lateral contínua (0% a 100%)
    railFill.style.height = `${(smoothProgress / MAX_PROGRESS) * 100}%`;
  }

  requestAnimationFrame(tick);
}

function renderTimeline(progress) {
  const nearest = Math.round(progress);
  const distToNearest = Math.abs(progress - nearest);
  const isAtStill = distToNearest < 0.035;

  // Atualiza legenda e imagem 2K quando perto de uma cena
  if (distToNearest < 0.18) {
    setCaptionForScene(nearest);
    narrativeEl.classList.remove('is-hidden');
  } else {
    narrativeEl.classList.add('is-hidden');
  }

  if (isAtStill) {
    stillLayer.classList.remove('is-hidden');
  } else {
    stillLayer.classList.add('is-hidden');
  }

  // Determina qual dos 4 vídeos (0..3) corresponde ao trecho atual
  const seg = Math.min(videos.length - 1, Math.max(0, Math.floor(progress)));
  const frac = clamp(progress - seg, 0, 1);

  if (activeSegIndex !== seg) {
    activeSegIndex = seg;
    videos.forEach((v, i) => {
      v.classList.toggle('is-active', i === seg);
      if (i !== seg && !v.paused) v.pause();
    });
  }

  const vid = videos[seg];
  if (vid && vid.readyState >= 1 && vid.duration > 0) {
    const desiredTime = clamp(frac * vid.duration, 0, Math.max(0, vid.duration - 0.04));
    // Só atualiza o frame se houver diferença real e o decoder não estiver ocupado
    if (!vid.seeking && Math.abs(vid.currentTime - desiredTime) > 0.025) {
      vid.currentTime = desiredTime;
    }
  }
}

requestAnimationFrame(tick);

/* ==================== PARALAXE 2.5D COM O MOUSE ==================== */
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  window.addEventListener('pointermove', (e) => {
    if (isIntro || isAutoEntering || e.pointerType !== 'mouse') return;
    const nx = e.clientX / window.innerWidth - 0.5;
    const ny = e.clientY / window.innerHeight - 0.5;
    stillImg.style.transform = `scale(1.075) translate(${(-nx * 18).toFixed(1)}px, ${(-ny * 12).toFixed(1)}px)`;
  });
}

/* ==================== ÁUDIO AMBIENTE PROCEDURAL (Web Audio) ==================== */
let audioCtx = null;
let masterGain = null;
let audioOn = false;

function buildAudio() {
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0;
  masterGain.connect(audioCtx.destination);

  const len = audioCtx.sampleRate * 4;
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 2.8;
  }
  const noise = audioCtx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 380;
  const ng = audioCtx.createGain();
  ng.gain.value = 0.14;
  noise.connect(filter).connect(ng).connect(masterGain);
  noise.start();

  [110, 164.81, 220].forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = audioCtx.createGain();
    g.gain.value = 0.02 / (i + 1);
    osc.connect(g).connect(masterGain);
    osc.start();
  });
}

function enableAudio() {
  if (!audioCtx) buildAudio();
  audioCtx.resume();
  masterGain.gain.setTargetAtTime(0.55, audioCtx.currentTime, 0.9);
  audioOn = true;
  btnAudio.setAttribute('aria-pressed', 'true');
}

function disableAudio() {
  if (!audioCtx || !masterGain) return;
  masterGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.35);
  audioOn = false;
  btnAudio.setAttribute('aria-pressed', 'false');
}

btnAudio.addEventListener('click', () => {
  if (audioOn) disableAudio();
  else enableAudio();
});

/* ==================== POEIRA DOURADA REATIVA À VELOCIDADE DO SCROLL ==================== */
(function initDust() {
  const canvas = document.getElementById('dust-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let motes = [];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const spawn = (anywhere, atTop = false) => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : atTop ? -10 : h + 10,
    r: Math.pow(Math.random(), 2.8) * 2.2 + 0.4,
    vy: Math.random() * 0.22 + 0.06,
    vx: (Math.random() - 0.5) * 0.14,
    phase: Math.random() * Math.PI * 2,
    a: Math.random() * 0.5 + 0.2,
  });

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(60, Math.max(24, Math.round((w * h) / 26000)));
    motes = Array.from({ length: count }, () => spawn(true));
  }

  function frame(t) {
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const boost = clamp(scrollVelocity * 3.2, -5, 5);
    for (const m of motes) {
      m.y -= m.vy + boost * (0.4 + m.r * 0.35);
      m.x += m.vx + Math.sin(t * 0.0005 + m.phase) * 0.14;
      if (m.y < -14) Object.assign(m, spawn(false, false));
      else if (m.y > h + 14) Object.assign(m, spawn(false, true));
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
    if (!reduced) requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);
})();

setCaptionForScene(0);
