import * as THREE from 'three';
import './style.css';
import { AudioEffects } from './audio.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { World } from './world.js';
import { WORLD } from './config.js';
import { translate } from './i18n.js';
import { Leaderboard } from './leaderboard.js';

const mount = document.getElementById('scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9aafc2);
scene.fog = new THREE.Fog(0x9aafc2, 1700, 5100);

scene.add(new THREE.HemisphereLight(0xdcecff, 0x4b5560, 2.1));
const sunlight = new THREE.DirectionalLight(0xffe0b0, 3.2);
sunlight.position.set(WORLD / 2 - 650, 1050, WORLD / 2 + 500);
sunlight.target.position.set(WORLD / 2, 0, WORLD / 2);
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
sunlight.shadow.camera.left = -1100;
sunlight.shadow.camera.right = 1100;
sunlight.shadow.camera.top = 1100;
sunlight.shadow.camera.bottom = -1100;
sunlight.shadow.bias = -0.00015;
scene.add(sunlight);
scene.add(sunlight.target);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, .5, 8000);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
mount.appendChild(renderer.domElement);

let game;
try {
  const world = new World(scene);
  const leaderboard = new Leaderboard();
  const ui = new UI(world, leaderboard);
  const audio = new AudioEffects();
  game = new Game({ scene, camera, world, ui, audio });
  ui.showMenu();

  const updateDeviceLayout = () => {
    const shortSide = Math.min(innerWidth, innerHeight);
    const longSide = Math.max(innerWidth, innerHeight);
    const compactTouchViewport = shortSide <= 500 && longSide <= 950;
    const mobile = matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 || compactTouchViewport;
    ui.setDeviceLayout({
      mobile,
      landscape: innerWidth > innerHeight,
      playing: game.state === 'playing'
    });
  };

  const start = () => {
    ui.hideError();
    audio.unlock();
    game.start();
    updateDeviceLayout();
  };
  document.getElementById('start-btn').addEventListener('click', start);
  document.getElementById('restart-btn').addEventListener('click', start);
  document.getElementById('menu-btn').addEventListener('click', () => {
    game.returnToMenu();
    updateDeviceLayout();
  });
  document.querySelectorAll('[data-language]').forEach(button => {
    button.addEventListener('click', () => ui.setLanguage(button.dataset.language));
  });
  document.getElementById('leaderboard-open').addEventListener('click', () => ui.openLeaderboard());
  document.getElementById('leaderboard-open-over').addEventListener('click', () => ui.openLeaderboard());
  document.getElementById('leaderboard-close').addEventListener('click', () => ui.closeLeaderboard());
  document.querySelectorAll('[data-leaderboard-category]').forEach(button => {
    button.addEventListener('click', () => ui.setLeaderboardCategory(button.dataset.leaderboardCategory));
  });
  document.getElementById('submit-score-btn').addEventListener('click', () => ui.submitScore(game));

  const touchControls = document.getElementById('touch-controls');
  const activeTouchPointers = new Map();
  const touchKeyCounts = new Map();
  const releaseTouchPointer = pointerId => {
    const code = activeTouchPointers.get(pointerId);
    if (!code) return;
    activeTouchPointers.delete(pointerId);
    const remaining = (touchKeyCounts.get(code) ?? 1) - 1;
    if (remaining > 0) touchKeyCounts.set(code, remaining);
    else {
      touchKeyCounts.delete(code);
      game.handleKeyUp({ code });
    }
  };
  touchControls.addEventListener('pointerdown', event => {
    const button = event.target.closest('button[data-control], button[data-action]');
    if (!button) return;
    event.preventDefault();
    const code = button.dataset.control ?? button.dataset.action;
    if (!code) return;
    if (button.dataset.action) {
      game.handleKeyDown({ code, repeat: false, preventDefault() {} });
      game.handleKeyUp({ code });
      return;
    }
    if (activeTouchPointers.has(event.pointerId)) return;
    activeTouchPointers.set(event.pointerId, code);
    const count = touchKeyCounts.get(code) ?? 0;
    touchKeyCounts.set(code, count + 1);
    if (count === 0) game.handleKeyDown({ code, repeat: false, preventDefault() {} });
    button.setPointerCapture(event.pointerId);
  });
  touchControls.addEventListener('pointerup', event => releaseTouchPointer(event.pointerId));
  touchControls.addEventListener('pointercancel', event => releaseTouchPointer(event.pointerId));
  touchControls.addEventListener('lostpointercapture', event => releaseTouchPointer(event.pointerId));

  window.addEventListener('keydown', event => {
    if (event.code === 'Escape' && !document.getElementById('leaderboard').classList.contains('hidden')) {
      ui.closeLeaderboard();
      return;
    }
    game.handleKeyDown(event);
    updateDeviceLayout();
  });
  window.addEventListener('keyup', event => game.handleKeyUp(event));
  window.addEventListener('blur', () => {
    game.clearKeys();
    activeTouchPointers.clear();
    touchKeyCounts.clear();
  });
  window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setSize(innerWidth, innerHeight);
    updateDeviceLayout();
  });
  updateDeviceLayout();
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .catch(error => console.error('Service worker registration failed:', error));
  }

  const clock = new THREE.Clock();
  let previousState = game.state;
  const animate = () => {
    requestAnimationFrame(animate);
    game.update(Math.min(clock.getDelta(), .05));
    if (game.state !== previousState) {
      previousState = game.state;
      updateDeviceLayout();
    }
    sunlight.target.position.set(game.player.x, 0, game.player.z);
    sunlight.position.set(game.player.x - 650, 1050, game.player.z + 500);
    sunlight.target.updateMatrixWorld();
    renderer.render(scene, camera);
  };
  animate();
} catch (error) {
  const language = document.documentElement.lang === 'en' ? 'en' : 'pt';
  document.getElementById('error-message').textContent =
    translate(language, 'initError', { message: error.message });
  document.getElementById('error-message').classList.remove('hidden');
  throw error;
}
