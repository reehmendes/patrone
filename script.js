const SCENES = [
  {
    copy: 'FUNDADA EM <strong>1913</strong> NA RUA CORONEL VEIGA, ENTRE A NEBLINA DA SERRA IMPERIAL.',
    image: './assets/cena1.jpg',
    transitionToNext: './assets/transicao1.mp4',
  },
  {
    copy: 'NO CALOR DOS <strong>TACHOS DE COBRE</strong>, A MOLDAGEM MANUAL PRESERVA UMA RECEITA CENTENÁRIA.',
    image: './assets/cena2.jpg',
    transitionToNext: './assets/transicao2.mp4',
  },
  {
    copy: 'DAS <strong>BARRAS DE PISTACHE</strong> AOS BOMBONS FINOS E FRUTAS BANHADAS NO CHOCOLATE ARTESANAL.',
    image: './assets/cena3.jpg',
    transitionToNext: './assets/transicao3.mp4',
  },
  {
    copy: 'TRADIÇÃO VIVA NO <strong>FESTIVAL DO CHOCOLATE</strong> E NAS RUAS DA CIDADE IMPERIAL DE PETRÓPOLIS.',
    image: './assets/cena4.jpg',
    transitionToNext: './assets/transicao4.mp4',
  },
  {
    copy: '<strong>PASSAPORTE IMPERIAL</strong> · TER–SEX 8H ÀS 17H · SÁB 8H ÀS 16H · VISITE A FÁBRICA EM PETRÓPOLIS.',
    image: './assets/cena5.jpg',
    transitionToNext: null,
    hasCta: true,
  },
];

const stillImg = document.getElementById('still-img');
const videoLayer = document.getElementById('video-layer');
const videoEl = document.getElementById('transition-video');
const lightFlash = document.getElementById('light-flash');
const copyEl = document.getElementById('scene-copy');
const ctaEl = document.getElementById('scene-cta');
const railFill = document.getElementById('rail-fill');
const scrollHint = document.getElementById('scroll-hint');
const btnEnter = document.getElementById('btn-enter');
const btnHome = document.getElementById('btn-home');
const btnAudio = document.getElementById('btn-audio');

let current = 0;
let isIntro = true;
let isTransitioning = false;
let hasScrolledOnce = false;
let wheelLock = 0;

// Pré-carrega as 5 imagens 2K em memória
SCENES.forEach((s) => {
  const pre = new Image();
  pre.src = s.image;
});

function updateUI(index) {
  const scene = SCENES[index];
  copyEl.innerHTML = scene.copy;
  ctaEl.hidden = !scene.hasCta;
  railFill.style.height = `${((index + 1) / SCENES.length) * 100}%`;

  if (hasScrolledOnce || index === SCENES.length - 1) {
    scrollHint.classList.add('is-hidden');
  }
}

function finishToScene(targetIndex) {
  current = targetIndex;
  stillImg.src = SCENES[targetIndex].image;
  updateUI(targetIndex);

  videoLayer.classList.remove('is-playing');
  document.body.classList.remove('is-transitioning');
  isTransitioning = false;

  setTimeout(() => {
    if (!isTransitioning) videoEl.pause();
  }, 380);
}

function goToScene(targetIndex, { useVideo = true } = {}) {
  if (targetIndex < 0 || targetIndex >= SCENES.length) return;
  if (targetIndex === current && !isIntro) return;

  if (isTransitioning) {
    videoEl.onended = null;
    videoEl.onerror = null;
    finishToScene(targetIndex);
    return;
  }

  const isForwardStep = targetIndex === current + 1;
  const clipSrc = isForwardStep ? SCENES[current].transitionToNext : null;

  if (useVideo && clipSrc) {
    isTransitioning = true;
    document.body.classList.add('is-transitioning');

    stillImg.src = SCENES[current].image;
    videoEl.src = clipSrc;
    videoEl.currentTime = 0;
    videoEl.playbackRate = 1.25;

    const onReady = () => {
      videoEl.removeEventListener('playing', onReady);
      videoLayer.classList.add('is-playing');
      stillImg.src = SCENES[targetIndex].image;
    };
    videoEl.addEventListener('playing', onReady);

    videoEl.onended = () => finishToScene(targetIndex);
    videoEl.onerror = () => finishToScene(targetIndex);

    videoEl.play().catch(() => finishToScene(targetIndex));
  } else {
    isTransitioning = true;
    document.body.classList.add('is-transitioning');
    stillImg.style.opacity = '0.25';
    setTimeout(() => {
      stillImg.src = SCENES[targetIndex].image;
      stillImg.style.opacity = '1';
      finishToScene(targetIndex);
    }, 260);
  }
}

/* ==================== ABERTURA: ACENDER AS LUZES E ENTRAR ==================== */
btnEnter.addEventListener('click', () => {
  if (!isIntro) return;
  isIntro = false;
  document.body.classList.remove('is-intro');
  lightFlash.classList.add('is-igniting');
  enableAudio();

  setTimeout(() => {
    goToScene(1, { useVideo: true });
  }, 550);
});

btnHome.addEventListener('click', () => {
  if (isIntro) return;
  goToScene(0, { useVideo: false });
});

/* ==================== GESTOS NATURAIS: SCROLL, SWIPE E TECLADO ==================== */
window.addEventListener(
  'wheel',
  (e) => {
    if (isIntro) return;
    const now = Date.now();
    if (now - wheelLock < 650 || Math.abs(e.deltaY) < 18) return;
    wheelLock = now;
    hasScrolledOnce = true;
    scrollHint.classList.add('is-hidden');
    if (e.deltaY > 0) goToScene(current + 1, { useVideo: true });
    else goToScene(current - 1, { useVideo: false });
  },
  { passive: true }
);

window.addEventListener('keydown', (e) => {
  if (isIntro) {
    if (e.key === 'Enter' || e.key === ' ') btnEnter.click();
    return;
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === ' ') {
    hasScrolledOnce = true;
    scrollHint.classList.add('is-hidden');
    goToScene(current + 1, { useVideo: true });
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
    goToScene(current - 1, { useVideo: false });
  }
});

let touchStartY = 0;
window.addEventListener(
  'touchstart',
  (e) => {
    touchStartY = e.touches[0].clientY;
  },
  { passive: true }
);

window.addEventListener(
  'touchend',
  (e) => {
    if (isIntro) return;
    const dy = touchStartY - e.changedTouches[0].clientY;
    if (Math.abs(dy) < 42) return;
    hasScrolledOnce = true;
    scrollHint.classList.add('is-hidden');
    if (dy > 0) goToScene(current + 1, { useVideo: true });
    else goToScene(current - 1, { useVideo: false });
  },
  { passive: true }
);

/* ==================== PARALAXE 2.5D COM O MOUSE ==================== */
if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  window.addEventListener('pointermove', (e) => {
    if (isIntro || isTransitioning || e.pointerType !== 'mouse') return;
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

/* ==================== POEIRA DOURADA SUTIL ==================== */
(function initDust() {
  const canvas = document.getElementById('dust-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let motes = [];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const spawn = (anywhere) => ({
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : h + 10,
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
    for (const m of motes) {
      m.y -= m.vy;
      m.x += m.vx + Math.sin(t * 0.0005 + m.phase) * 0.14;
      if (m.y < -12) Object.assign(m, spawn(false));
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

updateUI(0);
