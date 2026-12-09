(() => {
  'use strict';

  // --- Referencias del DOM ---
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const hudHearts = document.getElementById('hud-hearts');
  const hudBiome = document.getElementById('hud-biome');
  const hudBoost = document.getElementById('hud-boost');
  const hudBoostTime = document.getElementById('hud-boost-time');
  const hudCombo = document.getElementById('hud-combo');
  const hudBananas = document.getElementById('hud-bananas');
  const hudScore = document.getElementById('hud-score');
  const hudBest = document.getElementById('hud-best');

  const screenStart = document.getElementById('screen-start');
  const screenPause = document.getElementById('screen-pause');
  const screenGameOver = document.getElementById('screen-gameover');

  const btnPlay = document.getElementById('btn-play');
  const btnRetry = document.getElementById('btn-retry');
  const btnResume = document.getElementById('btn-resume');
  const btnRestartPause = document.getElementById('btn-restart-pause');
  const btnMusic = document.getElementById('btn-music');
  const btnSound = document.getElementById('btn-sound');
  const btnPause = document.getElementById('btn-pause');
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const btnMusicM = document.getElementById('btn-music-m');
  const btnSoundM = document.getElementById('btn-sound-m');
  const btnPauseM = document.getElementById('btn-pause-m');
  const btnFullscreenM = document.getElementById('btn-fullscreen-m');
  const rotateOverlay = document.getElementById('rotate-overlay');
  const btnForceLandscape = document.getElementById('btn-force-landscape');
  const touchControls = document.getElementById('touch-controls');
  const touchJumpBtn = document.getElementById('touch-jump');
  const touchDownBtn = document.getElementById('touch-down');
  const stageWrap = document.getElementById('stage-wrap');

  const gameoverTag = document.getElementById('gameover-tag');
  const gameoverTitle = document.getElementById('gameover-title');
  const finalScore = document.getElementById('final-score');
  const finalBananas = document.getElementById('final-bananas');
  const finalDistance = document.getElementById('final-distance');
  const finalBest = document.getElementById('final-best');

  // --- Constantes del mundo (960x540) ---
  const W = 960;
  const H = 540;
  const GROUND_Y = 474; // Alineado al sendero de piedra de los fondos
  const GRAVITY = 2100;
  const JUMP_VEL = -865;
  const DOUBLE_JUMP_VEL = -765;
  const FAST_FALL_VEL = 980;
  const BASE_SPEED = 335;
  const MAX_SPEED = 690;
  const STORAGE_KEY = 'nano_banana_dash_best_v1';

  // --- Biomas (Día → Atardecer Dorado → Selva Bioluminiscente) ---
  const BIOMES = [
    { id: 'day', label: '☀️ Selva Tropical', banner: '☀️ SELVA TROPICAL', accent: '#ffe46b' },
    { id: 'sunset', label: '🌅 Atardecer Dorado', banner: '🌅 ATARDECER DORADO', accent: '#ff9d4d' },
    { id: 'night', label: '🌌 Selva Neón', banner: '🌌 SELVA BIOLUMINISCENTE', accent: '#38e8ff' },
  ];
  const BIOME_STEP_SCORE = 260;

  // --- Carga de assets generados con Nano Banana 3 (RGBA nativo) ---
  const assets = {
    bgDay: new Image(),
    bgSunset: new Image(),
    bgNight: new Image(),
    fgParallax: new Image(),
    monkeyRun: Array.from({ length: 6 }, () => new Image()),
    monkeyJump: new Image(),
    monkeyFall: new Image(),
    monkeySpin: new Image(),
    monkeyHurt: new Image(),
    tiki: new Image(),
    tikiWasp: new Image(),
    bananaGold: new Image(),
    bananaCyan: new Image(),
    heart: new Image(),
  };

  // Mosaicos sin costuras generados en memoria para los 3 biomas + parallax
  const seamlessBgs = [null, null, null];
  let seamlessBgW = W - 140;
  let seamlessFgCanvas = null;
  let seamlessFgW = W - 100;

  function buildSeamlessTile(img, overlap, targetW = W, targetH = H) {
    const tileW = targetW - overlap;
    const scaled = document.createElement('canvas');
    scaled.width = targetW;
    scaled.height = targetH;
    const scCtx = scaled.getContext('2d');
    scCtx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, targetW, targetH);

    const off = document.createElement('canvas');
    off.width = tileW;
    off.height = targetH;
    const octx = off.getContext('2d');
    octx.drawImage(scaled, 0, 0, tileW, targetH, 0, 0, tileW, targetH);

    // Fundido suave del extremo derecho sobre el extremo izquierdo
    const strip = document.createElement('canvas');
    strip.width = overlap;
    strip.height = targetH;
    const sctx = strip.getContext('2d');
    sctx.drawImage(scaled, tileW, 0, overlap, targetH, 0, 0, overlap, targetH);

    sctx.globalCompositeOperation = 'destination-in';
    const mask = sctx.createLinearGradient(0, 0, overlap, 0);
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    sctx.fillStyle = mask;
    sctx.fillRect(0, 0, overlap, targetH);

    // También atenuar el borde izquierdo base donde entra el strip para evitar doble densidad en RGBA
    const baseMask = document.createElement('canvas');
    baseMask.width = overlap;
    baseMask.height = targetH;
    const bmCtx = baseMask.getContext('2d');
    bmCtx.drawImage(scaled, 0, 0, overlap, targetH, 0, 0, overlap, targetH);
    bmCtx.globalCompositeOperation = 'destination-in';
    const invMask = bmCtx.createLinearGradient(0, 0, overlap, 0);
    invMask.addColorStop(0, 'rgba(0,0,0,0)');
    invMask.addColorStop(1, 'rgba(0,0,0,1)');
    bmCtx.fillStyle = invMask;
    bmCtx.fillRect(0, 0, overlap, targetH);

    octx.clearRect(0, 0, overlap, targetH);
    octx.drawImage(baseMask, 0, 0);
    octx.drawImage(strip, 0, 0);

    return { canvas: off, width: tileW };
  }

  function loadImg(img, src, onDone) {
    img.onload = () => {
      if (onDone) onDone(img);
    };
    img.src = src;
  }

  loadImg(assets.bgDay, 'assets/bg.jpg', (img) => {
    const res = buildSeamlessTile(img, 140);
    seamlessBgs[0] = res.canvas;
    seamlessBgW = res.width;
  });
  loadImg(assets.bgSunset, 'assets/bg_sunset.jpg', (img) => {
    seamlessBgs[1] = buildSeamlessTile(img, 140).canvas;
  });
  loadImg(assets.bgNight, 'assets/bg_night.jpg', (img) => {
    seamlessBgs[2] = buildSeamlessTile(img, 140).canvas;
  });
  loadImg(assets.fgParallax, 'assets/fg_parallax.png', (img) => {
    const res = buildSeamlessTile(img, 100);
    seamlessFgCanvas = res.canvas;
    seamlessFgW = res.width;
  });

  for (let i = 0; i < 6; i++) {
    loadImg(assets.monkeyRun[i], `assets/monkey_run_${i}.png`);
  }
  loadImg(assets.monkeyJump, 'assets/monkey_jump.png');
  loadImg(assets.monkeyFall, 'assets/monkey_fall.png');
  loadImg(assets.monkeySpin, 'assets/monkey_spin.png');
  loadImg(assets.monkeyHurt, 'assets/monkey_hurt.png');
  loadImg(assets.tiki, 'assets/tiki.png');
  loadImg(assets.tikiWasp, 'assets/tiki_wasp.png');
  loadImg(assets.bananaGold, 'assets/banana_gold.png');
  loadImg(assets.bananaCyan, 'assets/banana_cyan.png');
  loadImg(assets.heart, 'assets/heart.png');

  // --- Música de fondo (Flow Music: Canopy Bounce optimizado para móvil) ---
  const bgMusic = new Audio('assets/music_web.wav');
  bgMusic.loop = true;
  bgMusic.volume = 0.34;
  let musicEnabled = true;

  function syncMusic() {
    if (!musicEnabled) {
      bgMusic.pause();
      return;
    }
    if (state.mode === 'playing') {
      bgMusic.volume = 0.34;
      bgMusic.play().catch(() => {});
    } else if (state.mode === 'paused') {
      bgMusic.pause();
    } else if (state.mode === 'gameover') {
      bgMusic.volume = 0.14;
    }
  }

  // --- Sintetizador de efectos Web Audio ---
  let audioCtx = null;
  let sfxEnabled = true;

  function ensureAudio() {
    if (!sfxEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone({ freq = 440, endFreq = null, duration = 0.12, type = 'triangle', volume = 0.14, delay = 0 }) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  const sfx = {
    jump() {
      playTone({ freq: 300, endFreq: 590, duration: 0.13, type: 'triangle', volume: 0.14 });
    },
    doubleJump() {
      playTone({ freq: 500, endFreq: 900, duration: 0.15, type: 'sine', volume: 0.14 });
      playTone({ freq: 700, endFreq: 1120, duration: 0.12, type: 'triangle', volume: 0.09, delay: 0.04 });
    },
    banana(combo) {
      const step = Math.min(combo, 12);
      const base = 587 * Math.pow(2, step / 18);
      playTone({ freq: base, endFreq: base * 1.25, duration: 0.1, type: 'sine', volume: 0.13 });
      playTone({ freq: base * 1.5, duration: 0.11, type: 'triangle', volume: 0.08, delay: 0.045 });
    },
    powerup() {
      [523, 659, 784, 1046].forEach((f, i) => {
        playTone({ freq: f, duration: 0.14, type: 'triangle', volume: 0.13, delay: i * 0.055 });
      });
    },
    heart() {
      [440, 554, 659, 880].forEach((f, i) => {
        playTone({ freq: f, duration: 0.13, type: 'sine', volume: 0.14, delay: i * 0.05 });
      });
    },
    biome() {
      [392, 494, 587, 784].forEach((f, i) => {
        playTone({ freq: f, duration: 0.18, type: 'sine', volume: 0.08, delay: i * 0.06 });
      });
    },
    hit() {
      playTone({ freq: 185, endFreq: 68, duration: 0.24, type: 'sawtooth', volume: 0.16 });
      playTone({ freq: 120, endFreq: 48, duration: 0.22, type: 'square', volume: 0.09, delay: 0.02 });
    },
    gameover() {
      [392, 349, 311, 261].forEach((f, i) => {
        playTone({ freq: f, duration: 0.18, type: 'triangle', volume: 0.13, delay: i * 0.1 });
      });
    },
  };

  // --- Persistencia de récord ---
  function readBestScore() {
    try {
      return Number(localStorage.getItem(STORAGE_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  }

  function saveBestScore(val) {
    try {
      localStorage.setItem(STORAGE_KEY, String(val));
    } catch {
      // Ignorar si está restringido
    }
  }

  // --- Estado del juego ---
  const state = {
    mode: 'start', // 'start' | 'playing' | 'paused' | 'gameover'
    time: 0,
    speed: BASE_SPEED,
    distance: 0,
    score: 0,
    bananas: 0,
    best: readBestScore(),
    hearts: 3,
    maxHearts: 3,
    combo: 0,
    comboTimer: 0,
    magnetTimer: 0,
    bgScroll: 0,
    fgScroll: 0,
    biomeIndex: 0,
    prevBiomeIndex: 0,
    biomeBlend: 1, // 0 -> 1 crossfade
    biomeBannerText: '',
    biomeBannerColor: '#ffe46b',
    biomeBannerTimer: 0,
    shakeTime: 0,
    shakePower: 0,
    nextObstacleIn: 1.3,
    nextBananaIn: 0.55,
    heartCooldown: 12,
    jumpHeld: false,
    jumpBuffer: 0,
    player: {
      x: 168,
      y: GROUND_Y,
      vy: 0,
      w: 108,
      h: 112,
      grounded: true,
      jumpsLeft: 2,
      coyoteTimer: 0,
      invulnTimer: 0,
      hurtTimer: 0,
      scaleX: 1,
      scaleY: 1,
      spinAngle: 0,
      spinning: false,
      runFrameFloat: 0,
      stepDustTimer: 0,
    },
    obstacles: [],
    items: [],
    particles: [],
    popups: [],
    fireflies: [],
  };

  // Luciérnagas ambientales
  for (let i = 0; i < 28; i++) {
    state.fireflies.push({
      x: Math.random() * W,
      y: 65 + Math.random() * (GROUND_Y - 120),
      r: 1.6 + Math.random() * 2.6,
      phase: Math.random() * Math.PI * 2,
      tint: Math.random() > 0.35 ? 'gold' : 'cyan',
    });
  }

  // Inicializar iconos de corazones en el HUD
  const heartImgs = [];
  for (let i = 0; i < state.maxHearts; i++) {
    const img = document.createElement('img');
    img.src = 'assets/heart.png';
    img.alt = 'Vida';
    img.className = 'heart-img';
    hudHearts.appendChild(img);
    heartImgs.push(img);
  }

  // --- Partículas y popups ---
  function spawnParticles(x, y, count, opts = {}) {
    const {
      color = '#ffe066',
      speedMin = 60,
      speedMax = 210,
      sizeMin = 3,
      sizeMax = 7,
      lifeMin = 0.25,
      lifeMax = 0.55,
      upward = true,
    } = opts;

    for (let i = 0; i < count; i++) {
      const angle = upward
        ? -Math.PI + Math.random() * Math.PI
        : Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - (upward ? 45 : 0),
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        life,
        maxLife: life,
        color,
      });
    }
  }

  function addPopup(x, y, text, color = '#ffe375', scale = 1) {
    state.popups.push({
      x,
      y,
      text,
      color,
      scale,
      life: 0.82,
      maxLife: 0.82,
    });
  }

  // --- Reinicio y control de pantallas ---
  function resetRun() {
    state.speed = BASE_SPEED;
    state.distance = 0;
    state.score = 0;
    state.bananas = 0;
    state.hearts = state.maxHearts;
    state.combo = 0;
    state.comboTimer = 0;
    state.magnetTimer = 0;
    state.biomeIndex = 0;
    state.prevBiomeIndex = 0;
    state.biomeBlend = 1;
    state.biomeBannerTimer = 0;
    state.shakeTime = 0;
    state.nextObstacleIn = 1.35;
    state.nextBananaIn = 0.5;
    state.heartCooldown = 10;
    state.jumpHeld = false;
    state.jumpBuffer = 0;

    const p = state.player;
    p.y = GROUND_Y;
    p.vy = 0;
    p.grounded = true;
    p.jumpsLeft = 2;
    p.coyoteTimer = 0;
    p.invulnTimer = 0;
    p.hurtTimer = 0;
    p.scaleX = 1;
    p.scaleY = 1;
    p.spinAngle = 0;
    p.spinning = false;
    p.runFrameFloat = 0;

    state.obstacles = [];
    state.items = [];
    state.particles = [];
    state.popups = [];

    // Arco de bienvenida
    spawnBananaArc(W + 100, GROUND_Y - 64, 4, 56, 48, false);
    updateHud();
  }

  // --- Detección de dispositivo táctil y orientación móvil horizontal ---
  const isTouchDevice = () =>
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0;

  let portraitBlocked = false;

  function isMobilePortrait() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Bloquear en vertical cuando la pantalla es estrecha estilo teléfono (<= 900px) y más alta que ancha
    return h > w && w <= 900 && (isTouchDevice() || w <= 540);
  }

  function updateOrientationAndLayout() {
    const portrait = isMobilePortrait();
    portraitBlocked = portrait;
    rotateOverlay.hidden = !portrait;

    // Modo inmersivo automático en teléfonos horizontales
    const mobileLandscape = !portrait && isTouchDevice() && window.innerHeight <= 540;
    document.body.classList.toggle('immersive', mobileLandscape);

    // Pausar automáticamente si el jugador gira el teléfono a vertical en medio de una partida
    if (portrait && state.mode === 'playing') {
      togglePause();
    }

    syncTouchControlsVisibility();
  }

  function syncTouchControlsVisibility() {
    const showTouch = state.mode === 'playing' && !portraitBlocked && (isTouchDevice() || window.innerHeight <= 520);
    touchControls.hidden = !showTouch;
  }

  async function requestLandscapeFullscreen() {
    try {
      const target = document.documentElement;
      if (!document.fullscreenElement && target.requestFullscreen) {
        await target.requestFullscreen();
      } else if (!document.webkitFullscreenElement && target.webkitRequestFullscreen) {
        target.webkitRequestFullscreen();
      }
    } catch {
      // Algunos navegadores móviles (como iOS Safari) no permiten fullscreen programático
    }
    try {
      if (screen.orientation && screen.orientation.lock) {
        await screen.orientation.lock('landscape');
      }
    } catch {
      // Ignorar si el navegador requiere giro físico del usuario
    }
    updateOrientationAndLayout();
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        await requestLandscapeFullscreen();
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch {
      // Ignorar si no está soportado
    }
  }

  window.addEventListener('resize', updateOrientationAndLayout);
  window.addEventListener('orientationchange', () => setTimeout(updateOrientationAndLayout, 120));
  document.addEventListener('fullscreenchange', updateOrientationAndLayout);

  function setPauseButtonsState(disabled, paused) {
    const icon = paused ? '▶️' : '⏸️';
    btnPause.disabled = disabled;
    btnPause.textContent = icon;
    if (btnPauseM) {
      btnPauseM.disabled = disabled;
      btnPauseM.textContent = icon;
    }
  }

  function startGame() {
    if (portraitBlocked) return;
    ensureAudio();
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    if (isTouchDevice() && screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
    resetRun();
    state.mode = 'playing';
    screenStart.hidden = true;
    screenPause.hidden = true;
    screenGameOver.hidden = true;
    hud.hidden = false;
    setPauseButtonsState(false, false);
    syncTouchControlsVisibility();
    syncMusic();
  }

  function togglePause() {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      screenPause.hidden = false;
      setPauseButtonsState(false, true);
      syncTouchControlsVisibility();
      syncMusic();
    } else if (state.mode === 'paused' && !portraitBlocked) {
      state.mode = 'playing';
      screenPause.hidden = true;
      setPauseButtonsState(false, false);
      lastFrame = performance.now();
      syncTouchControlsVisibility();
      syncMusic();
    }
  }

  function triggerGameOver() {
    state.mode = 'gameover';
    setPauseButtonsState(true, false);
    syncTouchControlsVisibility();
    sfx.gameover();
    syncMusic();

    const totalScore = Math.floor(state.score);
    const isNewBest = totalScore > state.best;
    if (isNewBest) {
      state.best = totalScore;
      saveBestScore(state.best);
    }

    gameoverTag.className = isNewBest ? 'card-tag record' : 'card-tag danger';
    gameoverTag.textContent = isNewBest ? '🏆 ¡Nuevo Récord!' : '💥 ¡Fin de la carrera!';
    gameoverTitle.textContent = isNewBest
      ? '¡Rey de las Nano Bananas!'
      : totalScore >= 450
        ? '¡Gran carrera!'
        : '¡Inténtalo de nuevo!';

    finalScore.textContent = totalScore.toLocaleString('es');
    finalBananas.textContent = state.bananas;
    finalDistance.textContent = `${Math.floor(state.distance)} m`;
    finalBest.textContent = state.best.toLocaleString('es');

    updateHud();
    screenGameOver.hidden = false;
  }

  function updateHud() {
    for (let i = 0; i < state.maxHearts; i++) {
      heartImgs[i].classList.toggle('empty', i >= state.hearts);
    }

    hudBiome.textContent = BIOMES[state.biomeIndex].label;
    hudBananas.textContent = state.bananas;
    hudScore.textContent = Math.floor(state.score).toLocaleString('es');
    hudBest.textContent = Math.max(state.best, Math.floor(state.score)).toLocaleString('es');

    const mult = getComboMultiplier();
    if (mult > 1 && state.comboTimer > 0) {
      hudCombo.hidden = false;
      hudCombo.textContent = `x${mult} COMBO`;
    } else {
      hudCombo.hidden = true;
    }

    if (state.magnetTimer > 0) {
      hudBoost.hidden = false;
      hudBoostTime.textContent = `${state.magnetTimer.toFixed(1)}s`;
    } else {
      hudBoost.hidden = true;
    }
  }

  function getComboMultiplier() {
    if (state.combo >= 16) return 5;
    if (state.combo >= 10) return 4;
    if (state.combo >= 5) return 3;
    if (state.combo >= 2) return 2;
    return 1;
  }

  // --- Entradas del jugador ---
  function requestJump() {
    if (state.mode === 'start' || state.mode === 'gameover') {
      startGame();
      return;
    }
    if (state.mode !== 'playing') return;

    state.jumpHeld = true;
    state.jumpBuffer = 0.12;
    tryConsumeJump();
  }

  function releaseJump() {
    state.jumpHeld = false;
    const p = state.player;
    if (p.vy < -690) {
      p.vy = -690;
    }
  }

  function triggerFastFall() {
    if (state.mode !== 'playing') return;
    const p = state.player;
    if (!p.grounded && p.vy < FAST_FALL_VEL) {
      p.vy = FAST_FALL_VEL;
      p.scaleX = 0.85;
      p.scaleY = 1.2;
    }
  }

  function tryConsumeJump() {
    const p = state.player;
    if (state.jumpBuffer <= 0) return;

    if (p.grounded || p.coyoteTimer > 0) {
      p.vy = JUMP_VEL;
      p.grounded = false;
      p.coyoteTimer = 0;
      p.jumpsLeft = 1;
      p.scaleX = 0.86;
      p.scaleY = 1.18;
      p.spinning = false;
      p.spinAngle = 0;
      state.jumpBuffer = 0;
      sfx.jump();
      spawnParticles(p.x, GROUND_Y - 4, 8, {
        color: '#c9e29c',
        speedMin: 40,
        speedMax: 140,
        sizeMin: 3,
        sizeMax: 6,
      });
    } else if (p.jumpsLeft > 0) {
      p.vy = DOUBLE_JUMP_VEL;
      p.jumpsLeft = 0;
      p.scaleX = 0.9;
      p.scaleY = 1.12;
      p.spinning = true;
      p.spinAngle = 0;
      state.jumpBuffer = 0;
      sfx.doubleJump();
      spawnParticles(p.x, p.y - 38, 14, {
        color: '#38e8ff',
        speedMin: 60,
        speedMax: 210,
        sizeMin: 3,
        sizeMax: 6.5,
        upward: false,
      });
    }
  }

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(e.code)) {
      e.preventDefault();
    }
    if (e.repeat) return;

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      requestJump();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      triggerFastFall();
    } else if (e.code === 'Enter' && (state.mode === 'start' || state.mode === 'gameover')) {
      startGame();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state.mode === 'playing' || state.mode === 'paused') togglePause();
    } else if (e.code === 'KeyM') {
      toggleSfx();
    } else if (e.code === 'KeyN') {
      toggleMusic();
    } else if (e.code === 'KeyF') {
      toggleFullscreen();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      releaseJump();
    }
  });

  // Control táctil y swipe hacia abajo sobre el canvas
  let touchStartY = null;
  let swipedDown = false;

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    touchStartY = e.clientY;
    swipedDown = false;
    requestJump();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (touchStartY !== null && !swipedDown && e.clientY - touchStartY > 36) {
      swipedDown = true;
      triggerFastFall();
    }
  });

  window.addEventListener('pointerup', () => {
    touchStartY = null;
    swipedDown = false;
    releaseJump();
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Botones táctiles dedicados (Saltar / Caída rápida)
  touchJumpBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    touchJumpBtn.classList.add('pressed');
    requestJump();
  });
  touchJumpBtn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    touchJumpBtn.classList.remove('pressed');
    releaseJump();
  });
  touchJumpBtn.addEventListener('pointercancel', () => {
    touchJumpBtn.classList.remove('pressed');
    releaseJump();
  });

  touchDownBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    touchDownBtn.classList.add('pressed');
    triggerFastFall();
  });
  touchDownBtn.addEventListener('pointerup', () => touchDownBtn.classList.remove('pressed'));
  touchDownBtn.addEventListener('pointercancel', () => touchDownBtn.classList.remove('pressed'));

  function toggleSfx() {
    sfxEnabled = !sfxEnabled;
    const icon = sfxEnabled ? '🔊' : '🔇';
    btnSound.textContent = icon;
    btnSound.classList.toggle('off', !sfxEnabled);
    if (btnSoundM) {
      btnSoundM.textContent = icon;
      btnSoundM.classList.toggle('off', !sfxEnabled);
    }
  }

  function toggleMusic() {
    musicEnabled = !musicEnabled;
    btnMusic.classList.toggle('off', !musicEnabled);
    if (btnMusicM) btnMusicM.classList.toggle('off', !musicEnabled);
    syncMusic();
  }

  btnPlay.addEventListener('click', startGame);
  btnRetry.addEventListener('click', startGame);
  btnResume.addEventListener('click', togglePause);
  btnRestartPause.addEventListener('click', startGame);
  btnPause.addEventListener('click', togglePause);
  btnSound.addEventListener('click', toggleSfx);
  btnMusic.addEventListener('click', toggleMusic);
  btnFullscreen.addEventListener('click', toggleFullscreen);
  if (btnPauseM) btnPauseM.addEventListener('click', togglePause);
  if (btnSoundM) btnSoundM.addEventListener('click', toggleSfx);
  if (btnMusicM) btnMusicM.addEventListener('click', toggleMusic);
  if (btnFullscreenM) btnFullscreenM.addEventListener('click', toggleFullscreen);
  if (btnForceLandscape) btnForceLandscape.addEventListener('click', requestLandscapeFullscreen);

  // --- Generación de obstáculos (Tiki y Avispa Tiki Voladora) y Coleccionables ---
  function spawnBananaArc(startX, baseY, count, spacing, arcHeight, includeSpecial = false) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const yOffset = Math.sin(t * Math.PI) * arcHeight;
      const isCyan = includeSpecial && i === Math.floor(count / 2);
      state.items.push({
        x: startX + i * spacing,
        y: baseY - yOffset,
        baseY: baseY - yOffset,
        r: isCyan ? 26 : 23,
        kind: isCyan ? 'cyan' : 'gold',
        phase: i * 0.5 + Math.random() * 0.6,
      });
    }
  }

  function spawnObstaclePattern() {
    const progress = Math.min(1, state.distance / 720);
    const roll = Math.random();

    if (roll < 0.38) {
      // Tiki clásico en el suelo con arco de bananas
      const h = 76 + Math.random() * 14;
      const w = h * 0.9;
      state.obstacles.push({
        x: W + 70,
        y: GROUND_Y,
        w,
        h,
        kind: 'tiki',
      });
      if (Math.random() < 0.85) {
        spawnBananaArc(W + 10, GROUND_Y - h - 52, 3, 56, 42, Math.random() < 0.16);
      }
    } else if (roll < 0.64) {
      // ¡Avispa Tiki Voladora! (nueva enemiga aérea generada con Nano Banana 3)
      const isLow = Math.random() < 0.45;
      const flyY = isLow ? GROUND_Y - 58 : GROUND_Y - 138;
      state.obstacles.push({
        x: W + 90,
        y: flyY,
        baseY: flyY,
        w: 76,
        h: 76,
        kind: 'wasp',
        speedExtra: 65 + Math.random() * 55,
        phase: Math.random() * Math.PI * 2,
      });
      // Guía de bananas: arriba si vuela bajo, abajo si vuela alto
      if (isLow) {
        spawnBananaArc(W + 30, GROUND_Y - 175, 3, 52, 34, Math.random() < 0.22);
      } else {
        spawnBananaArc(W + 30, GROUND_Y - 42, 3, 54, 0, Math.random() < 0.18);
      }
    } else if (roll < 0.84) {
      // Tiki alto
      const h = 100 + Math.random() * 12;
      const w = h * 0.9;
      state.obstacles.push({
        x: W + 80,
        y: GROUND_Y,
        w,
        h,
        kind: 'tiki',
      });
      spawnBananaArc(W + 25, GROUND_Y - h - 62, 3, 54, 40, Math.random() < 0.24);
    } else if (progress > 0.08) {
      // Pareja de tikis pequeños juntos
      const h = 66;
      const w = 60;
      state.obstacles.push({ x: W + 70, y: GROUND_Y, w, h, kind: 'tiki' });
      state.obstacles.push({ x: W + 132, y: GROUND_Y, w: w * 0.92, h: h * 0.92, kind: 'tiki' });
      spawnBananaArc(W + 52, GROUND_Y - 134, 4, 48, 42, Math.random() < 0.28);
    } else {
      // Tiki inicial con línea segura
      state.obstacles.push({ x: W + 70, y: GROUND_Y, w: 64, h: 72, kind: 'tiki' });
      spawnBananaArc(W + 20, GROUND_Y - 126, 3, 54, 34, false);
    }
  }

  function spawnStandaloneItems() {
    // Si le faltan vidas y pasó el enfriamiento, ofrecer un Corazón de Selva
    if (state.hearts < state.maxHearts && state.heartCooldown <= 0 && Math.random() < 0.55) {
      state.heartCooldown = 14;
      state.items.push({
        x: W + 80,
        y: GROUND_Y - 145,
        baseY: GROUND_Y - 145,
        r: 25,
        kind: 'heart',
        phase: Math.random() * Math.PI * 2,
      });
      return;
    }

    const pattern = Math.random();
    const specialChance = state.magnetTimer <= 0 ? 0.18 : 0.05;
    if (pattern < 0.48) {
      spawnBananaArc(W + 60, GROUND_Y - 48, 4, 52, 0, Math.random() < specialChance);
    } else if (pattern < 0.82) {
      spawnBananaArc(W + 60, GROUND_Y - 165, 4, 54, 48, Math.random() < specialChance + 0.12);
    } else {
      for (let i = 0; i < 4; i++) {
        state.items.push({
          x: W + 60 + i * 54,
          y: GROUND_Y - 50 - i * 38,
          baseY: GROUND_Y - 50 - i * 38,
          r: 23,
          kind: i === 3 && Math.random() < 0.35 ? 'cyan' : 'gold',
          phase: i * 0.6,
        });
      }
    }
  }

  // --- Bucle de actualización ---
  function update(dt) {
    state.time += dt;

    // Luciérnagas siempre activas
    for (const f of state.fireflies) {
      f.x -= (state.mode === 'playing' ? state.speed * 0.18 : 22) * dt;
      f.y += Math.sin(state.time * 1.9 + f.phase) * 14 * dt;
      if (f.x < -12) {
        f.x = W + 12;
        f.y = 65 + Math.random() * (GROUND_Y - 130);
      }
    }

    if (state.mode === 'start') {
      state.bgScroll = (state.bgScroll + 56 * dt) % seamlessBgW;
      state.fgScroll = (state.fgScroll + 92 * dt) % seamlessFgW;
      state.player.runFrameFloat = (state.player.runFrameFloat + dt * 10) % 6;
      return;
    }

    if (state.mode !== 'playing') return;

    // Velocidad, distancia, puntuación y scroll parallax
    state.speed = Math.min(MAX_SPEED, BASE_SPEED + state.distance * 0.28);
    const dx = state.speed * dt;
    state.distance += dx / 36;
    state.score += dx * 0.045;
    state.bgScroll = (state.bgScroll + dx * 0.56) % seamlessBgW;
    state.fgScroll = (state.fgScroll + dx * 1.24) % seamlessFgW;

    // Transición dinámica de biomas (Día -> Atardecer -> Noche Neón)
    const targetBiome = Math.floor(state.score / BIOME_STEP_SCORE) % BIOMES.length;
    if (targetBiome !== state.biomeIndex) {
      state.prevBiomeIndex = state.biomeIndex;
      state.biomeIndex = targetBiome;
      state.biomeBlend = 0;
      state.biomeBannerText = BIOMES[targetBiome].banner;
      state.biomeBannerColor = BIOMES[targetBiome].accent;
      state.biomeBannerTimer = 2.6;
      sfx.biome();
    }
    if (state.biomeBlend < 1) {
      state.biomeBlend = Math.min(1, state.biomeBlend + dt * 0.55);
    }
    if (state.biomeBannerTimer > 0) {
      state.biomeBannerTimer = Math.max(0, state.biomeBannerTimer - dt);
    }

    // Temporizadores
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.magnetTimer > 0) {
      state.magnetTimer = Math.max(0, state.magnetTimer - dt);
    }
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }
    if (state.heartCooldown > 0) {
      state.heartCooldown = Math.max(0, state.heartCooldown - dt);
    }

    // Jugador
    const p = state.player;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    if (state.jumpBuffer > 0) state.jumpBuffer = Math.max(0, state.jumpBuffer - dt);

    if (p.grounded) {
      p.coyoteTimer = 0.09;
      // Velocidad del ciclo de 6 frames proporcional a la velocidad real
      const runFps = 11.5 + (state.speed - BASE_SPEED) * 0.018;
      p.runFrameFloat = (p.runFrameFloat + dt * runFps) % 6;
      p.stepDustTimer -= dt;
      if (p.stepDustTimer <= 0) {
        p.stepDustTimer = 0.16;
        spawnParticles(p.x - 16, GROUND_Y - 3, 2, {
          color: state.biomeIndex === 2 ? '#59f0d8' : '#d2c28f',
          speedMin: 20,
          speedMax: 75,
          sizeMin: 2.5,
          sizeMax: 4.5,
          lifeMin: 0.18,
          lifeMax: 0.34,
        });
      }
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      p.vy += GRAVITY * dt;
      p.y += p.vy * dt;

      if (p.spinning) {
        p.spinAngle += dt * Math.PI * 5.2;
        if (p.spinAngle >= Math.PI * 2) {
          p.spinAngle = 0;
          p.spinning = false;
        }
      }

      if (p.y >= GROUND_Y) {
        p.y = GROUND_Y;
        p.vy = 0;
        p.grounded = true;
        p.jumpsLeft = 2;
        p.spinning = false;
        p.spinAngle = 0;
        p.scaleX = 1.18;
        p.scaleY = 0.84;
        spawnParticles(p.x, GROUND_Y - 3, 7, {
          color: state.biomeIndex === 2 ? '#59f0d8' : '#b8d88a',
          speedMin: 35,
          speedMax: 120,
          sizeMin: 3,
          sizeMax: 5.5,
        });
      }
    }

    tryConsumeJump();

    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

    // Spawners
    state.nextObstacleIn -= dt;
    if (state.nextObstacleIn <= 0) {
      spawnObstaclePattern();
      const speedFactor = (state.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED);
      const minGap = 1.15 - speedFactor * 0.4;
      const maxGap = 1.85 - speedFactor * 0.52;
      state.nextObstacleIn = minGap + Math.random() * (maxGap - minGap);
    }

    state.nextBananaIn -= dt;
    if (state.nextBananaIn <= 0) {
      spawnStandaloneItems();
      state.nextBananaIn = 1.4 + Math.random() * 1.05;
    }

    // Hitbox indulgente del mono
    const pBox = {
      x: p.x - p.w * 0.25,
      y: p.y - p.h * 0.82,
      w: p.w * 0.5,
      h: p.h * 0.74,
    };

    // Obstáculos (Tiki suelo y Avispa Tiki aérea)
    for (let i = state.obstacles.length - 1; i >= 0; i--) {
      const o = state.obstacles[i];
      if (o.kind === 'wasp') {
        o.x -= (state.speed + o.speedExtra) * dt;
        o.y = o.baseY + Math.sin(state.time * 7.5 + o.phase) * 14;
      } else {
        o.x -= dx;
      }

      const oBox = o.kind === 'wasp'
        ? { x: o.x - o.w * 0.34, y: o.y - o.h * 0.78, w: o.w * 0.64, h: o.h * 0.64 }
        : { x: o.x - o.w * 0.33, y: o.y - o.h * 0.8, w: o.w * 0.66, h: o.h * 0.76 };

      if (p.invulnTimer <= 0 && rectsOverlap(pBox, oBox)) {
        handlePlayerHit();
      }

      if (o.x < -150) {
        state.obstacles.splice(i, 1);
      }
    }

    // Coleccionables
    const pCenterX = p.x;
    const pCenterY = p.y - p.h * 0.52;

    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      it.x -= dx;
      it.y = it.baseY + Math.sin(state.time * 5 + it.phase) * 7;

      if (state.magnetTimer > 0 && it.kind !== 'heart') {
        const distX = pCenterX - it.x;
        const distY = pCenterY - it.y;
        const dist = Math.hypot(distX, distY);
        if (dist < 275 && dist > 1) {
          const pull = 720 * dt;
          it.x += (distX / dist) * pull;
          it.baseY += (distY / dist) * pull;
          it.y = it.baseY;
        }
      }

      const d = Math.hypot(pCenterX - it.x, pCenterY - it.y);
      if (d < it.r + 42) {
        collectItem(it);
        state.items.splice(i, 1);
        continue;
      }

      if (it.x < -90) {
        state.items.splice(i, 1);
      }
    }

    // Partículas
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 420 * dt;
    }

    // Popups
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        state.popups.splice(i, 1);
        continue;
      }
      pop.y -= 55 * dt;
    }

    updateHud();
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function collectItem(it) {
    if (it.kind === 'heart') {
      sfx.heart();
      if (state.hearts < state.maxHearts) {
        state.hearts += 1;
        addPopup(it.x, it.y - 14, '❤️ +1 VIDA', '#ff6e8b', 1.2);
      } else {
        state.score += 100;
        addPopup(it.x, it.y - 14, '❤️ BONUS +100', '#ff6e8b', 1.15);
      }
      spawnParticles(it.x, it.y, 16, {
        color: '#ff5e7e',
        speedMin: 60,
        speedMax: 220,
        sizeMin: 3,
        sizeMax: 7,
        upward: false,
      });
      return;
    }

    state.bananas += 1;
    state.combo += 1;
    state.comboTimer = 2.6;
    const mult = getComboMultiplier();

    if (it.kind === 'cyan') {
      const pts = 35 * mult;
      state.score += pts;
      state.magnetTimer = 5.5;
      sfx.powerup();
      addPopup(it.x, it.y - 14, `⚡ IMÁN +${pts}`, '#4ef2ff', 1.2);
      spawnParticles(it.x, it.y, 18, {
        color: '#38e8ff',
        speedMin: 70,
        speedMax: 240,
        sizeMin: 3,
        sizeMax: 7,
        upward: false,
      });
    } else {
      const pts = 10 * mult;
      state.score += pts;
      sfx.banana(state.combo);
      addPopup(it.x, it.y - 10, mult > 1 ? `+${pts} (x${mult})` : `+${pts}`, '#ffe46b', mult > 1 ? 1.08 : 0.96);
      spawnParticles(it.x, it.y, 10, {
        color: '#ffd24c',
        speedMin: 55,
        speedMax: 185,
        sizeMin: 3,
        sizeMax: 6,
        upward: false,
      });
    }
  }

  function handlePlayerHit() {
    const p = state.player;
    state.hearts -= 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.shakeTime = 0.28;
    state.shakePower = 11;
    p.invulnTimer = 1.45;
    p.hurtTimer = 0.5;
    p.vy = -440;
    p.grounded = false;
    p.spinning = false;
    sfx.hit();

    spawnParticles(p.x, p.y - 48, 18, {
      color: '#ff7066',
      speedMin: 80,
      speedMax: 240,
      sizeMin: 4,
      sizeMax: 8,
      upward: false,
    });
    addPopup(p.x, p.y - 102, '¡OUCH!', '#ff8780', 1.22);

    if (state.hearts <= 0) {
      triggerGameOver();
    }
  }

  // --- Renderizado por capas ---
  function render() {
    ctx.save();

    if (state.shakeTime > 0) {
      const mag = state.shakePower * (state.shakeTime / 0.28);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    drawBackground();
    drawFireflies();
    drawItems();
    drawObstacles();
    drawPlayer();
    drawParticles();
    drawForegroundParallax();
    drawPopups();
    drawBiomeBanner();

    ctx.restore();
  }

  function drawTiledLayer(tileCanvas, tileW, scroll, alpha = 1) {
    if (!tileCanvas || alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    const offsetX = -(scroll % tileW);
    for (let x = offsetX; x < W; x += tileW) {
      ctx.drawImage(tileCanvas, Math.floor(x), 0, tileW + 1, H);
    }
    ctx.restore();
  }

  function drawBackground() {
    const curTile = seamlessBgs[state.biomeIndex] || seamlessBgs[0];
    const prevTile = seamlessBgs[state.prevBiomeIndex] || curTile;

    if (curTile) {
      if (state.biomeBlend < 1 && prevTile && prevTile !== curTile) {
        drawTiledLayer(prevTile, seamlessBgW, state.bgScroll, 1);
        drawTiledLayer(curTile, seamlessBgW, state.bgScroll, state.biomeBlend);
      } else {
        drawTiledLayer(curTile, seamlessBgW, state.bgScroll, 1);
      }
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#1e4b34');
      grad.addColorStop(1, '#10261a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    if (state.magnetTimer > 0) {
      const pulse = 0.14 + Math.sin(state.time * 8) * 0.04;
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65);
      g.addColorStop(0, 'rgba(56, 232, 255, 0)');
      g.addColorStop(1, `rgba(56, 232, 255, ${pulse})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawForegroundParallax() {
    if (!seamlessFgCanvas) return;
    drawTiledLayer(seamlessFgCanvas, seamlessFgW, state.fgScroll, 0.94);
  }

  function drawFireflies() {
    ctx.save();
    for (const f of state.fireflies) {
      const alpha = (state.biomeIndex === 2 ? 0.55 : 0.32) + 0.42 * Math.sin(state.time * 3 + f.phase);
      const isCyan = state.biomeIndex === 2 ? f.tint === 'cyan' || Math.sin(f.phase) > 0 : f.tint === 'cyan';
      ctx.fillStyle = isCyan
        ? `rgba(72, 244, 255, ${alpha})`
        : state.biomeIndex === 1
          ? `rgba(255, 190, 92, ${alpha})`
          : `rgba(255, 236, 140, ${alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawItems() {
    for (const it of state.items) {
      ctx.save();
      ctx.translate(it.x, it.y);
      const rot = it.kind === 'heart'
        ? Math.sin(state.time * 5 + it.phase) * 0.1
        : Math.sin(state.time * 4.2 + it.phase) * 0.14;
      ctx.rotate(rot);

      // Aura luminosa sutil
      const glowR = it.r * 1.65;
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
      if (it.kind === 'cyan') {
        glow.addColorStop(0, 'rgba(56, 232, 255, 0.65)');
        glow.addColorStop(1, 'rgba(56, 232, 255, 0)');
      } else if (it.kind === 'heart') {
        glow.addColorStop(0, 'rgba(255, 94, 126, 0.62)');
        glow.addColorStop(1, 'rgba(255, 94, 126, 0)');
      } else {
        glow.addColorStop(0, 'rgba(255, 214, 72, 0.52)');
        glow.addColorStop(1, 'rgba(255, 214, 72, 0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      const img = it.kind === 'cyan'
        ? assets.bananaCyan
        : it.kind === 'heart'
          ? assets.heart
          : assets.bananaGold;

      const size = it.r * 2.15;
      if (img.complete && img.naturalWidth > 0) {
        const aspect = img.naturalWidth / img.naturalHeight;
        const drawH = size;
        const drawW = drawH * aspect;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        ctx.fillStyle = it.kind === 'cyan' ? '#38e8ff' : '#ffd24c';
        ctx.beginPath();
        ctx.arc(0, 0, it.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawObstacles() {
    for (const o of state.obstacles) {
      // Sombra en el sendero
      const heightOffGround = Math.max(0, GROUND_Y - o.y);
      const shadowScale = Math.max(0.3, 1 - heightOffGround / 270);
      ctx.save();
      ctx.fillStyle = `rgba(10, 22, 12, ${0.42 * shadowScale})`;
      ctx.beginPath();
      ctx.ellipse(o.x, GROUND_Y + 3, o.w * 0.44 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(o.x, o.y);

      if (o.kind === 'wasp') {
        // Sutil vibración de aleteo y ligera inclinación al volar
        const buzzTilt = Math.sin(state.time * 28 + o.phase) * 0.06;
        ctx.translate(0, -o.h * 0.5);
        ctx.rotate(buzzTilt);
        if (assets.tikiWasp.complete && assets.tikiWasp.naturalWidth > 0) {
          const aspect = assets.tikiWasp.naturalWidth / assets.tikiWasp.naturalHeight;
          const dw = o.h * aspect;
          ctx.drawImage(assets.tikiWasp, -dw / 2, -o.h / 2, dw, o.h);
        }
      } else {
        if (assets.tiki.complete && assets.tiki.naturalWidth > 0) {
          ctx.drawImage(assets.tiki, -o.w / 2, -o.h, o.w, o.h);
        }
      }
      ctx.restore();
    }
  }

  function getCurrentMonkeySprite() {
    const p = state.player;
    if (p.hurtTimer > 0 && assets.monkeyHurt.complete && assets.monkeyHurt.naturalWidth > 0) {
      return { img: assets.monkeyHurt, mode: 'hurt' };
    }
    if (!p.grounded) {
      if (p.spinning && assets.monkeySpin.complete && assets.monkeySpin.naturalWidth > 0) {
        return { img: assets.monkeySpin, mode: 'spin' };
      }
      if (p.vy < -70 && assets.monkeyJump.complete && assets.monkeyJump.naturalWidth > 0) {
        return { img: assets.monkeyJump, mode: 'jump' };
      }
      if (assets.monkeyFall.complete && assets.monkeyFall.naturalWidth > 0) {
        return { img: assets.monkeyFall, mode: 'fall' };
      }
    }
    const idx = Math.floor(p.runFrameFloat) % 6;
    const runImg = assets.monkeyRun[idx];
    if (runImg && runImg.complete && runImg.naturalWidth > 0) {
      return { img: runImg, mode: 'run' };
    }
    return { img: assets.monkeyRun[0], mode: 'run' };
  }

  function drawPlayer() {
    const p = state.player;

    // Sombra dinámica en el suelo
    const heightOffGround = Math.max(0, GROUND_Y - p.y);
    const shadowScale = Math.max(0.32, 1 - heightOffGround / 310);
    ctx.save();
    ctx.fillStyle = `rgba(10, 22, 12, ${0.46 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(p.x - 2, GROUND_Y + 4, 42 * shadowScale, 9 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Halo del imán
    if (state.magnetTimer > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(56, 232, 255, ${0.38 + 0.25 * Math.sin(state.time * 10)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.h * 0.5, 64 + Math.sin(state.time * 8) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const isBlinking = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0;
    const { img, mode } = getCurrentMonkeySprite();

    ctx.save();
    if (isBlinking) ctx.globalAlpha = 0.48;

    ctx.translate(p.x, p.y);
    ctx.translate(0, -p.h * 0.5);

    if (mode === 'spin') {
      ctx.rotate(p.spinAngle);
    } else if (mode === 'jump') {
      ctx.rotate(-0.06);
    } else if (mode === 'fall') {
      ctx.rotate(0.08);
    } else if (mode === 'hurt') {
      ctx.rotate(-0.14);
    }

    ctx.scale(p.scaleX, p.scaleY);

    if (img && img.complete && img.naturalWidth > 0) {
      const targetH = mode === 'jump' ? p.h * 1.12 : mode === 'spin' ? p.h * 1.02 : p.h;
      const drawW = targetH * (img.naturalWidth / img.naturalHeight);
      ctx.drawImage(img, -drawW / 2, -targetH / 2, drawW, targetH);
    } else {
      ctx.fillStyle = '#c47b35';
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    for (const pt of state.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPopups() {
    ctx.save();
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(20 * pop.scale)}px 'Segoe UI', system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(18, 28, 16, 0.85)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  function drawBiomeBanner() {
    if (state.biomeBannerTimer <= 0) return;
    const t = state.biomeBannerTimer;
    const alpha = t > 2.2 ? (2.6 - t) / 0.4 : t < 0.5 ? t / 0.5 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.font = `900 28px 'Segoe UI', system-ui, sans-serif`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(8, 18, 14, 0.86)';
    ctx.strokeText(state.biomeBannerText, W / 2, 118);
    ctx.fillStyle = state.biomeBannerColor;
    ctx.fillText(state.biomeBannerText, W / 2, 118);
    ctx.restore();
  }

  // --- Loop principal ---
  let lastFrame = performance.now();

  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  hudBest.textContent = state.best.toLocaleString('es');
  updateOrientationAndLayout();
  requestAnimationFrame(loop);
})();
