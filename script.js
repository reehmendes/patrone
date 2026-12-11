const SCENES = [
  {
    copy: 'FUNDADA EM <strong>1913</strong> NA RUA CORONEL VEIGA, ENTRE A NEBLINA DA SERRA IMPERIAL.',
    image: './assets/cena1.webp',
    depth: './assets/depth1.webp',
  },
  {
    copy: 'NO CALOR DOS <strong>TACHOS DE COBRE</strong>, A MOLDAGEM MANUAL PRESERVA UMA RECEITA CENTENÁRIA.',
    image: './assets/cena2.webp',
    depth: './assets/depth2.webp',
    hold: { label: 'SEGURE<br/>PARA SERVIR', x: '62%', y: '48%', type: 'pour' },
  },
  {
    copy: 'DAS <strong>BARRAS DE PISTACHE</strong> AOS BOMBONS FINOS E FRUTAS BANHADAS NO CHOCOLATE ARTESANAL.',
    image: './assets/cena3.webp',
    depth: './assets/depth3.webp',
  },
  {
    copy: 'TRADIÇÃO VIVA NO <strong>FESTIVAL DO CHOCOLATE</strong> E NAS RUAS DA CIDADE IMPERIAL DE PETRÓPOLIS.',
    image: './assets/cena4.webp',
    depth: './assets/depth4.webp',
    hold: { label: 'SEGURE', x: '24%', y: '58%', type: 'festival' },
  },
  {
    copy: '<strong>PASSAPORTE IMPERIAL</strong> · TER–SEX 8H ÀS 17H · SÁB 8H ÀS 16H · VISITE A FÁBRICA EM PETRÓPOLIS.',
    image: './assets/cena5.webp',
    depth: './assets/depth5.webp',
    hold: { label: 'SEGURE<br/>CARIMBAR', x: '50%', y: '72%', type: 'stamp' },
    hasCta: true,
  },
];

const MAX_PROGRESS = SCENES.length - 1;

const stillLayer = document.getElementById('still-layer');
const stillImg = document.getElementById('still-img');
const depthCanvas = document.getElementById('depth-canvas');
const dustCanvas = document.getElementById('dust-canvas');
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
const preloaderFill = document.getElementById('preloader-fill');
const preloaderPct = document.getElementById('preloader-pct');
const holdOrb = document.getElementById('hold-orb');
const holdLabel = document.getElementById('hold-label');
const holdRingFill = document.getElementById('hold-ring-fill');
const passportStamp = document.getElementById('passport-stamp');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const depthStage = window.createDepthStage ? window.createDepthStage(depthCanvas) : null;
const atmosphere = window.createLivingAtmosphere ? window.createLivingAtmosphere(dustCanvas) : null;

let isIntro = true;
let isAutoEntering = false;
let hasUserScrolled = false;

let targetProgress = 0;
let smoothProgress = 0;
let scrollVelocity = 0;
let activeSceneIndex = 0;
let activeSegIndex = -1;
let isShowingStill = true;
let snapTimer = null;

// Estado dos gestos "SEGURE" (estilo Santioni Spirits)
let isHolding = false;
let holdStartTime = 0;
let holdPower = 0; // 0.0 -> 1.0 em tempo real (1.1s)
let passportStamped = false;

// Ponteiro suavizado para paralaxe 2.5D (mouse + inclinação celular)
const pointer = { tx: 0, ty: 0, x: 0, y: 0 };

// Pré-carregador editorial + carregamento dos pares (imagem + mapa de profundidade WebGL)
(function runPreloader() {
  const totalAssets = SCENES.length + 1;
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
    setTimeout(() => document.body.classList.remove('is-loading'), 300);
  }

  SCENES.forEach((s, i) => {
    if (depthStage) {
      depthStage.loadPair(i, s.image, s.depth, markLoaded);
    } else {
      const img = new Image();
      img.onload = markLoaded;
      img.onerror = markLoaded;
      img.src = s.image;
    }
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
    if (depthStage) depthStage.setScene(idx);
    updateHoldOrb(idx);
  }
}

function updateHoldOrb(idx) {
  const scene = SCENES[idx];
  if (!scene.hold || (scene.hold.type === 'stamp' && passportStamped)) {
    holdOrb.classList.add('is-hidden');
  } else {
    holdOrb.style.left = scene.hold.x;
    holdOrb.style.top = scene.hold.y;
    holdLabel.innerHTML = scene.hold.label;
    if (isShowingStill && !isIntro) holdOrb.classList.remove('is-hidden');
  }
  passportStamp.classList.toggle('is-stamped', idx === 4 && passportStamped);
}

// Eventos do botão circular SEGURE (mouse + toque iPad/celular)
function startHold(e) {
  e.preventDefault();
  e.stopPropagation();
  if (isIntro || !isShowingStill || !SCENES[activeSceneIndex].hold) return;
  isHolding = true;
  holdStartTime = performance.now() - holdPower * 1100;
  holdOrb.classList.add('is-holding');
}

function endHold() {
  if (!isHolding) return;
  isHolding = false;
  holdOrb.classList.remove('is-holding');
}

holdOrb.addEventListener('pointerdown', startHold);
window.addEventListener('pointerup', endHold);
window.addEventListener('pointercancel', endHold);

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

function unlockVideosForMobile() {
  videos.forEach((v, idx) => {
    if (idx === 0) return;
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
      isShowingStill = false;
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
      isShowingStill = true;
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

window.addEventListener(
  'wheel',
  (e) => {
    if (isIntro) return;
    const normalized = clamp(e.deltaY, -140, 140) * 0.00145;
    onUserScrollDelta(normalized);
  },
  { passive: true }
);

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

// Mouse + giroscópio para paralaxe 2.5D
if (!reducedMotion) {
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  window.addEventListener(
    'deviceorientation',
    (e) => {
      if (e.gamma == null || e.beta == null) return;
      pointer.tx = clamp(e.gamma / 28, -1, 1);
      pointer.ty = clamp((e.beta - 45) / 28, -1, 1);
    },
    { passive: true }
  );
}

/* ==================== LOOP PRINCIPAL 60FPS (2.5D VIVO + SCRUBBING) ==================== */
let lastFrameTime = performance.now();

function tick(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  // Suaviza ponteiro + respiração automática contínua (a cena NUNCA congela!)
  const pEase = 1 - Math.exp(-5 * dt);
  pointer.x += (pointer.tx - pointer.x) * pEase;
  pointer.y += (pointer.ty - pointer.y) * pEase;

  const breatheX = reducedMotion ? 0 : Math.sin(now * 0.00062) * 0.42;
  const breatheY = reducedMotion ? 0 : Math.cos(now * 0.00046) * 0.3;
  const ox = (pointer.x * 0.72 + breatheX) * 0.032;
  const oy = (pointer.y * 0.72 + breatheY) * 0.022;

  // Renderiza profundidade 2.5D real em WebGL sempre que a cena parada estiver visível
  if (depthStage && isShowingStill) {
    const rendered = depthStage.render(ox, oy);
    if (rendered && !depthCanvas.classList.contains('is-ready')) {
      depthCanvas.classList.add('is-ready');
    }
  }

  // Caixa narrativa flutua em plano 2.5D independente (efeito Santioni)
  if (!isIntro && isShowingStill && !reducedMotion) {
    const cx = (-pointer.x * 7 - breatheX * 3).toFixed(1);
    const cy = (-pointer.y * 5 - breatheY * 2).toFixed(1);
    narrativeEl.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
  }

  if (!isIntro) {
    if (isAutoEntering) {
      const v0 = videos[0];
      if (v0.duration > 0) {
        smoothProgress = clamp(v0.currentTime / v0.duration, 0, 1);
        targetProgress = smoothProgress;
      }
      scrollVelocity = 0.45;
    } else {
      const prev = smoothProgress;
      const ease = 1 - Math.exp(-7.5 * dt);
      smoothProgress += (targetProgress - smoothProgress) * ease;
      if (Math.abs(targetProgress - smoothProgress) < 0.0005) {
        smoothProgress = targetProgress;
      }
      scrollVelocity = (smoothProgress - prev) / Math.max(dt, 0.001);
      renderTimeline(smoothProgress);
    }
    railFill.style.height = `${(smoothProgress / MAX_PROGRESS) * 100}%`;
  }

  // Atualiza progresso do gesto SEGURE em tempo real (exatos 1.1s em qualquer dispositivo)
  if (isHolding && isShowingStill) {
    holdPower = clamp((now - holdStartTime) / 1100, 0, 1);
  } else {
    holdPower = Math.max(0, holdPower - dt * 2.2);
  }

  // Atualiza anel de progresso do botão SEGURE
  if (holdRingFill) {
    holdRingFill.style.strokeDashoffset = `${352 * (1 - holdPower)}`;
  }

  // Cena 5: ao segurar até 92%, carimba o Passaporte Imperial!
  const currentHold = SCENES[activeSceneIndex]?.hold;
  if (currentHold?.type === 'stamp' && !passportStamped && holdPower > 0.92) {
    passportStamped = true;
    endHold();
    holdOrb.classList.add('is-hidden');
    passportStamp.classList.add('is-stamped');
    playStampThump();
  }

  // Mostra/esconde o botão SEGURE conforme a cena está parada ou em transição
  if (!isIntro && isShowingStill && currentHold && !(currentHold.type === 'stamp' && passportStamped)) {
    holdOrb.classList.remove('is-hidden');
  } else {
    holdOrb.classList.add('is-hidden');
  }

  // Atmosfera viva específica da cena + resposta ao gesto SEGURE
  if (atmosphere) {
    atmosphere.render(now, activeSceneIndex, scrollVelocity, !isShowingStill, holdPower);
  }

  requestAnimationFrame(tick);
}

function renderTimeline(progress) {
  const nearest = Math.round(progress);
  const distToNearest = Math.abs(progress - nearest);
  const atStill = distToNearest < 0.035;
  isShowingStill = atStill;

  if (distToNearest < 0.18) {
    setCaptionForScene(nearest);
    narrativeEl.classList.remove('is-hidden');
  } else {
    narrativeEl.classList.add('is-hidden');
  }

  if (atStill) stillLayer.classList.remove('is-hidden');
  else stillLayer.classList.add('is-hidden');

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
    if (!vid.seeking && Math.abs(vid.currentTime - desiredTime) > 0.025) {
      vid.currentTime = desiredTime;
    }
  }
}

requestAnimationFrame(tick);

/* ==================== ÁUDIO AMBIENTE PROCEDURAL ==================== */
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

// Som tátil sutil de carimbo no Passaporte Imperial
function playStampThump() {
  if (!audioOn || !audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
  g.gain.setValueAtTime(0.28, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(g).connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.17);
}

btnAudio.addEventListener('click', () => {
  if (audioOn) disableAudio();
  else enableAudio();
});

setCaptionForScene(0);
