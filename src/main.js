// main.js — bootstrap: renderer, scene, camera, bloom post-processing,
// input handling, screen management and the animation loop.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { buildDiner } from './diner.js';
import { buildSoup } from './soup.js';
import { AudioEngine } from './audio.js';
import { Game } from './game.js';

const $ = (id) => document.getElementById(id);
const damp = THREE.MathUtils.damp;

// ---------------------------------------------------------------- DOM / UI
const LYRICS_TIME = [
  'Is there poop in this soup? I don\u2019t know what to do.',
  'Is there poop in this soup? I hope it\u2019s not true.',
  'Can\u2019t believe my eyes, what\u2019s that I see?',
  'Floating \u2019round in my soup, it\u2019s a mystery.',
];
const LYRICS_SICK = [
  'But if there\u2019s poop in this soup, I\u2019m out of here, I\u2019m through.',
  'I\u2019m findin\u2019 another place to eat, it\u2019s true.',
];

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 4200);
}

const dom = {
  setScore(n) { $('score').textContent = n; },
  setBest(n) { $('bestLine').textContent = 'BEST ' + n; },
  setTimer(sec) {
    const el = $('timer');
    el.textContent = sec;
    el.classList.toggle('urgent', sec <= 10);
  },
  setCombo(combo, mult) {
    const chip = $('comboChip');
    if (combo >= 2) {
      chip.classList.remove('hidden');
      chip.textContent = `COMBO ${combo} · ×${mult}`;
    } else {
      chip.classList.add('hidden');
    }
  },
  setNausea(v) {
    $('gagFill').style.width = v + '%';
    $('gagWrap').classList.toggle('danger', v > 60);
    $('sickVignette').style.opacity = String((v / 100) * 0.85);
  },
  popup(worldPos, text, cls, camera) {
    const v = worldPos.clone().project(camera);
    const el = document.createElement('div');
    el.className = 'popup ' + cls;
    el.textContent = text;
    el.style.left = ((v.x * 0.5 + 0.5) * window.innerWidth) + 'px';
    el.style.top = ((-v.y * 0.5 + 0.5) * window.innerHeight) + 'px';
    $('popupLayer').appendChild(el);
    setTimeout(() => el.remove(), 1000);
  },
  showGameOver(info) {
    $('goTitle').textContent = info.reason === 'sick' ? 'YOU GAGGED!' : 'TIME\u2019S UP!';
    $('goScore').textContent = info.score;
    $('newBest').classList.toggle('hidden', !info.isBest);
    $('goStats').innerHTML =
      `<span>🥕 veggies ×${info.stats.veg}</span>` +
      `<span>🍖 meat ×${info.stats.meat}</span>` +
      `<span>💩 poop ×${info.stats.poop}</span>` +
      `<span>🔥 best combo ${info.bestCombo}</span>`;
    const pool = info.reason === 'sick' ? LYRICS_SICK : LYRICS_TIME;
    $('goLyric').textContent = '\u201C' + pool[(Math.random() * pool.length) | 0] + '\u201D';
    $('hud').classList.add('hidden');
    $('gameoverScreen').classList.remove('hidden');
    document.body.classList.remove('playing');
  },
};

// screen shake + green gag flash
let shakeAmp = 0;
const effects = {
  shake(s) { shakeAmp = Math.max(shakeAmp, s); },
  flash() {
    const el = $('gagFlash');
    el.classList.remove('on');
    void el.offsetWidth; // restart the CSS animation
    el.classList.add('on');
    // vomit splatters across the "visor"
    const layer = $('splatLayer');
    for (let i = 0; i < 12; i++) {
      const s = document.createElement('div');
      const drip = Math.random() < 0.35;
      s.className = 'splat' + (drip ? ' drip' : '');
      const size = 30 + Math.random() * 100;
      s.style.width = (drip ? size * 0.45 : size) + 'px';
      s.style.height = (drip ? size * 1.4 : size) + 'px';
      s.style.left = (4 + Math.random() * 92) + '%';
      s.style.top = (4 + Math.random() * 92) + '%';
      s.style.animationDelay = (Math.random() * 0.18) + 's';
      layer.appendChild(s);
      setTimeout(() => s.remove(), 1600);
    }
  },
};

// ---------------------------------------------------------------- fonts
async function waitForFonts() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('84px Bungee'),
        document.fonts.load('16px Rubik'),
      ]).then(() => document.fonts.ready),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch (e) { /* offline: fall back to system fonts */ }
}

// ---------------------------------------------------------------- main
(async function main() {
  await waitForFonts();

  // ----- renderer ---------------------------------------------------------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: $('scene'),
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    $('webglError').classList.remove('hidden');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  // ----- scene / camera ----------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0908);
  scene.fog = new THREE.FogExp2(0x14100c, 0.02);

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 60);
  const CAM_BASE = new THREE.Vector3(0, 1.42, 1.55);
  const CAM_TARGET = new THREE.Vector3(0, 0.9, 0.4);
  camera.position.copy(CAM_BASE);
  camera.lookAt(CAM_TARGET);

  // soft studio reflections for the chrome & ceramic
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  pmrem.dispose();

  // ----- world ---------------------------------------------------------------
  const diner = buildDiner(scene);
  const soup = buildSoup(scene, camera);
  scene.add(camera); // the spoon is parented to the camera (first-person hand)
  camera.add(soup.spoon);

  // ----- post-processing -------------------------------------------------------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.32,  // strength
    0.45,  // radius
    0.85   // threshold
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ----- audio --------------------------------------------------------------------
  const audio = new AudioEngine();
  let musicEl = null;
  audio.loadMusic('Blue Ridge Breakdown.ogg')
    .then((el) => { musicEl = el; })
    .catch(() => toast('Could not load "Blue Ridge Breakdown.ogg" — serving silence instead 😔'));

  // ----- game ------------------------------------------------------------------------
  const game = new Game({ soup, audio, camera, dom, effects });

  // tiny debug hook (handy in the console: __poopSoup.game.score etc.)
  window.__poopSoup = { scene, camera, game, soup, diner, audio };

  // report what a screen-space click would pick (debug/tuning helper)
  window.__poopSoup.pickInfo = (cx, cy) => {
    const nx = (cx / window.innerWidth) * 2 - 1;
    const ny = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(soupPlane, hit)) return null;
    const lp = soup.group.worldToLocal(hit.clone());
    let nearest = null;
    let nd = Infinity;
    for (const it of soup.items) {
      const d = Math.hypot(it.mesh.position.x - lp.x, it.mesh.position.z - lp.z);
      if (d < nd) { nd = d; nearest = { type: it.type, d: +d.toFixed(3), hit: it.def.hit }; }
    }
    return { local: { x: +lp.x.toFixed(3), z: +lp.z.toFixed(3) }, nearest };
  };

  // ----- input ------------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2(0, 0);
  const soupPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -soup.soupWorldY);
  const hitPoint = new THREE.Vector3();
  const localPoint = new THREE.Vector3();

  function setNdcFromEvent(e) {
    ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
  }

  function updateAim() {
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(soupPlane, hitPoint)) {
      localPoint.copy(hitPoint);
      soup.group.worldToLocal(localPoint);
      soup.setSpoonTarget(hitPoint, game.state === 'playing');
    }
  }

  window.addEventListener('pointermove', setNdcFromEvent);

  renderer.domElement.addEventListener('pointerdown', (e) => {
    audio.resume();
    if (game.state !== 'playing') return;
    setNdcFromEvent(e);
    updateAim();
    game.tryScoop(localPoint);
  });

  let muted = false;
  function toggleMute() {
    muted = !muted;
    audio.setMuted(muted);
    $('muteBtn').textContent = muted ? '🔇' : '🔊';
  }
  $('muteBtn').addEventListener('click', (e) => { e.currentTarget.blur(); toggleMute(); });

  // volume slider (title menu), persisted between visits
  const volSlider = $('volSlider');
  const volVal = $('volVal');
  const savedVol = Number(localStorage.getItem('poopSoupVol'));
  if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) audio.setVolume(savedVol);
  volSlider.value = String(Math.round(audio.volume * 100));
  volVal.textContent = volSlider.value + '%';
  volSlider.addEventListener('input', () => {
    const v = Number(volSlider.value) / 100;
    audio.setVolume(v);
    volVal.textContent = volSlider.value + '%';
    localStorage.setItem('poopSoupVol', String(v));
  });

  function startGame() {
    audio.init();
    audio.resume();
    if (musicEl) audio.startMusic(musicEl);
    $('titleScreen').classList.add('hidden');
    $('gameoverScreen').classList.add('hidden');
    $('hud').classList.remove('hidden');
    document.body.classList.add('playing');
    game.start();
  }

  $('startBtn').addEventListener('click', (e) => {
    e.currentTarget.blur();
    audio.uiClick();
    startGame();
  });
  $('againBtn').addEventListener('click', (e) => {
    e.currentTarget.blur();
    audio.uiClick();
    startGame();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') toggleMute();
    if ((e.key === 'Enter' || e.key === ' ') && game.state !== 'playing') {
      e.preventDefault();
      startGame();
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
  });

  // ----- camera motion -----------------------------------------------------------------
  function updateCamera(t, dt) {
    const idle = game.state === 'title' ? 1 : 0.25;
    const px = Math.sin(t * 0.31) * 0.10 * idle + ndc.x * 0.07;
    const py = Math.sin(t * 0.23 + 1.7) * 0.045 * idle + ndc.y * 0.045;
    camera.position.x = damp(camera.position.x, CAM_BASE.x + px, 6, dt);
    camera.position.y = damp(camera.position.y, CAM_BASE.y + py, 6, dt);
    camera.position.z = CAM_BASE.z;

    if (shakeAmp > 0.001) {
      camera.position.x += (Math.random() - 0.5) * 0.055 * shakeAmp;
      camera.position.y += (Math.random() - 0.5) * 0.055 * shakeAmp;
      shakeAmp *= Math.exp(-4.5 * dt);
    }

    camera.lookAt(
      CAM_TARGET.x + ndc.x * 0.03,
      CAM_TARGET.y + ndc.y * 0.02,
      CAM_TARGET.z
    );
    camera.rotateZ(Math.sin(t * 27) * 0.05 * shakeAmp); // gag wobble
  }

  // ----- loop ----------------------------------------------------------------------------
  let last = performance.now();
  let t = 0;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    diner.update(t, dt);
    soup.update(t, dt);
    game.update(dt);
    updateAim();
    updateCamera(t, dt);
    composer.render();
  });
})();