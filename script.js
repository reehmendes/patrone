const SCENES = [
  {
    kicker: 'CAPÍTULO 01 · O LIMIAR',
    title: 'Chocolates Patrone',
    copy: 'Fundada em <strong>1913</strong> na Rua Coronel Veiga, entre as montanhas e a neblina de Petrópolis.',
    image: './assets/cena1.jpg',
    transitionToNext: './assets/transicao1.mp4',
  },
  {
    kicker: 'CAPÍTULO 02 · A MANUFATURA',
    title: 'O Ateliê de Cobre',
    copy: 'No calor dos <strong>tachos de cobre</strong>, a moldagem manual preserva uma receita centenária através das gerações.',
    image: './assets/cena2.jpg',
    transitionToNext: './assets/transicao2.mp4',
  },
  {
    kicker: 'CAPÍTULO 03 · CLÁSSICOS & NOVIDADES',
    title: 'A Alquimia dos Sabores',
    copy: 'Das <strong>barras recheadas de pistache</strong> aos bombons finos, damascos e castanhas banhadas no chocolate artesanal.',
    image: './assets/cena3.jpg',
    transitionToNext: './assets/transicao3.mp4',
  },
  {
    kicker: 'CAPÍTULO 04 · CIDADE IMPERIAL',
    title: 'Festival do Chocolate',
    copy: 'Tradição viva nas ruas de <strong>Petrópolis</strong>, celebrando o Festival do Chocolate, a Páscoa e o Natal Imperial.',
    image: './assets/cena4.jpg',
    transitionToNext: './assets/transicao4.mp4',
  },
  {
    kicker: 'CAPÍTULO 05 · O CONVITE',
    title: 'Passaporte Imperial',
    copy: '<strong>Ter–Sex 8h às 17h · Sáb 8h às 16h</strong>. Visite nossa loja histórica, carimbe seu passaporte ou peça online.',
    image: './assets/cena5.jpg',
    transitionToNext: null,
    hasCta: true,
  },
];

// Referências do DOM
const stillImg = document.getElementById('still-img');
const videoLayer = document.getElementById('video-layer');
const videoEl = document.getElementById('transition-video');
const lightFlash = document.getElementById('light-flash');
const kickerEl = document.getElementById('scene-kicker');
const counterEl = document.getElementById('scene-counter');
const titleEl = document.getElementById('scene-title');
const copyEl = document.getElementById('scene-copy');
const ctaEl = document.getElementById('scene-cta');
const railFill = document.getElementById('rail-fill');
const scrollCue = document.getElementById('scroll-cue');
const navButtons = Array.from(document.querySelectorAll('.chapter-switcher button'));
const btnEnter = document.getElementById('btn-enter');
const btnHome = document.getElementById('btn-home');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnFilm = document.getElementById('btn-film');
const btnFilmLabel = document.getElementById('btn-film-label');
const btnAudio = document.getElementById('btn-audio');

let current = 0;
let isIntro = true;
let isTransitioning = false;
let filmMode = false;
let wheelLock = 0;

// Pré-carrega as 5 imagens 2K em memória para troca instantânea
SCENES.forEach((s) => {
  const pre = new Image();
  pre.src = s.image;
});

function updateUI(index) {
  const scene = SCENES[index];
  kickerEl.textContent = scene.kicker;
  counterEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(SCENES.length).padStart(2, '0')}`;
  titleEl.textContent = scene.title;
  copyEl.innerHTML = scene.copy;
  ctaEl.hidden = !scene.hasCta;

  navButtons.forEach((btn, i) => btn.classList.toggle('is-active', i === index));
  railFill.style.height = `${((index + 1) / SCENES.length) * 100}%`;

  btnPrev.disabled = index === 0;
  btnNext.disabled = index === SCENES.length - 1;
  scrollCue.textContent =
    index === SCENES.length - 1 ? 'FIM DA JORNADA · REPLAY NO TOPO' : 'ROLE OU DESLIZE PARA AVANÇAR';
}

function finishToScene(targetIndex) {
  current = targetIndex;
  stillImg.src = SCENES[targetIndex].image;
  updateUI(targetIndex);

  videoLayer.classList.remove('is-playing');
  document.body.classList.remove('is-transitioning');
  isTransitioning = false;

  setTimeout(() => {
    if (!isTransitioning) {
      videoEl.pause();
    }
  }, 380);

  if (filmMode) {
    if (current < SCENES.length - 1) {
      setTimeout(() => {
        if (filmMode) goToScene(current + 1);
      }, 900);
    } else {
      stopFilmMode();
    }
  }
}

function goToScene(targetIndex, { useVideo = true } = {}) {
  if (targetIndex < 0 || targetIndex >= SCENES.length) return;
  if (targetIndex === current && !isIntro) return;

  // Se já estiver em transição e o usuário insistir, pula suavemente para o destino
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

    // Já prepara o texto e indicador do próximo capítulo para o pouso
    stillImg.src = SCENES[current].image;

    videoEl.src = clipSrc;
    videoEl.currentTime = 0;
    videoEl.playbackRate = filmMode ? 1.0 : 1.25;

    const onReady = () => {
      videoEl.removeEventListener('playing', onReady);
      videoLayer.classList.add('is-playing');
      // Troca a imagem por baixo já para o quadro final, garantindo pouso sem piscada
      stillImg.src = SCENES[targetIndex].image;
    };
    videoEl.addEventListener('playing', onReady);

    videoEl.onended = () => finishToScene(targetIndex);
    videoEl.onerror = () => finishToScene(targetIndex);

    videoEl.play().catch(() => {
      // Fallback elegante caso algum navegador bloqueie o vídeo
      finishToScene(targetIndex);
    });
  } else {
    // Troca editorial limpa ao voltar ou pular capítulos pelo menu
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

function stopFilmMode() {
  filmMode = false;
  btnFilm.classList.remove('is-active');
  btnFilmLabel.textContent = 'FILME';
}

/* ==================== ABERTURA: ACENDER AS LUZES E ENTRAR ==================== */
btnEnter.addEventListener('click', () => {
  if (!isIntro) return;
  isIntro = false;
  document.body.classList.remove('is-intro');

  // Ativa o clarão dourado quente e o som ambiente
  lightFlash.classList.add('is-igniting');
  enableAudio();

  // Breve respiro para ver a fachada acender antes de entrar pela porta para a Cena 2
  setTimeout(() => {
    goToScene(1, { useVideo: true });
  }, 550);
});

btnHome.addEventListener('click', () => {
  stopFilmMode();
  if (isIntro) return;
  goToScene(0, { useVideo: false });
});

/* ==================== CONTROLES DE NAVEGAÇÃO ==================== */
navButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    stopFilmMode();
    if (isIntro) {
      isIntro = false;
      document.body.classList.remove('is-intro');
    }
    const target = Number(btn.dataset.goto);
    goToScene(target, { useVideo: target === current + 1 });
  });
});

btnNext.addEventListener('click', () => {
  stopFilmMode();
  goToScene(current + 1, { useVideo: true });
});

btnPrev.addEventListener('click', () => {
  stopFilmMode();
  goToScene(current - 1, { useVideo: false });
});

btnFilm.addEventListener('click', () => {
  if (filmMode) {
    stopFilmMode();
    return;
  }
  filmMode = true;
  btnFilm.classList.add('is-active');
  btnFilmLabel.textContent = 'PARAR';
  if (isIntro) {
    isIntro = false;
    document.body.classList.remove('is-intro');
  }
  if (current === SCENES.length - 1) {
    current = 0;
    stillImg.src = SCENES[0].image;
    updateUI(0);
  }
  goToScene(current + 1, { useVideo: true });
});

/* ==================== SCROLL (MOUSE), TECLADO E SWIPE (iPad/Celular) ==================== */
window.addEventListener(
  'wheel',
  (e) => {
    if (isIntro) return;
    const now = Date.now();
    if (now - wheelLock < 650 || Math.abs(e.deltaY) < 18) return;
    wheelLock = now;
    stopFilmMode();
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
    stopFilmMode();
    goToScene(current + 1, { useVideo: true });
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
    stopFilmMode();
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
    stopFilmMode();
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

  // Ruído morno filtrado (som suave de ateliê/serra)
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

  // Acorde quente suave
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

/* ==================== POEIRA DOURADA SUTIL (CANVAS 2D) ==================== */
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
    const count = Math.min(65, Math.max(24, Math.round((w * h) / 24000)));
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

// Estado inicial
updateUI(0);
