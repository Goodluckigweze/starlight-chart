// input.js — keyboard and mouse. Thrust on WASD/arrows, SPACE scans, E surveys
// or docks, J takes the jump gate, P pauses, M mutes. Clicking a world sets
// the autopilot; clicking the SCAN button scans. Every action goes through
// the game's own functions — the input layer never touches state directly.

import { setHeldKeys } from './game.js';
import { unlockAudio, setMuted, isMuted } from './audio.js';

const held = new Set();
const THRUST_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'];

export function bindInput(state, canvas, actions) {
  window.__gameActions = actions;

  window.addEventListener('keydown', (ev) => {
    unlockAudio();
    if (ev.code === 'KeyM') { setMuted(!isMuted()); return; }
    if (state.screen !== 'play') {
      if (ev.code === 'Enter' || ev.code === 'Space') actions.startOrRestart();
      return;
    }
    if (ev.code === 'KeyP') {
      state.paused = !state.paused;
      actions.toast(state.paused ? 'PAUSED — press P to fly on' : 'Flying on');
      return;
    }
    if (state.paused) return;
    if (THRUST_KEYS.includes(ev.code)) {
      held.add(ev.code);
      setHeldKeys(held);
      ev.preventDefault();
      return;
    }
    if (ev.repeat) return;
    if (ev.code === 'Space') { actions.scan(); ev.preventDefault(); }
    else if (ev.code === 'KeyE') actions.surveyNearest();
    else if (ev.code === 'KeyJ') actions.jump();
    else if (ev.code === 'KeyR') actions.refuelAtDepot();
    else if (ev.code === 'Escape') actions.closePanels();
  });

  window.addEventListener('keyup', (ev) => {
    if (held.delete(ev.code)) setHeldKeys(held);
  });
  window.addEventListener('blur', () => {
    held.clear();
    setHeldKeys(held);
  });

  // Mouse: click a world to autopilot to it, click a station to dock,
  // click empty space to clear the target. Coordinates are converted from
  // screen space into chart space through the same camera the renderer uses.
  canvas.addEventListener('click', (ev) => {
    unlockAudio();
    if (state.screen !== 'play' || state.paused) return;
    const rect = canvas.getBoundingClientRect();
    const sx = (ev.clientX - rect.left) * (canvas.width / rect.width);
    const sy = (ev.clientY - rect.top) * (canvas.height / rect.height);
    const cam = cameraFor(state, canvas.width, canvas.height);
    const zoom = state.zoom || 1;
    const wx = cam.x + sx / zoom, wy = cam.y + sy / zoom;
    actions.clickChart(wx, wy);
  });

  // The SCAN button lives in the HUD; it is a real button, not a canvas hit.
  const scanBtn = document.getElementById('scan-btn');
  if (scanBtn) scanBtn.addEventListener('click', () => { unlockAudio(); actions.scan(); });
}

// The same camera math as render.js: the chart is bigger than the screen
// and the camera follows the ship, clamped to the chart's edges. Zoom-aware:
// at state.zoom below 1 the chart is zoomed out and a screen pixel covers
// more chart.
function cameraFor(state, W, H) {
  const WORLD_W = 2320, WORLD_H = 1520;
  const zoom = state.zoom || 1;
  const VW = W / zoom, VH = H / zoom;
  if (!state.ship) return { x: 1160 - VW / 2, y: 760 - VH / 2 };
  return {
    x: Math.max(0, Math.min(WORLD_W - VW, state.ship.x - VW / 2)),
    y: Math.max(0, Math.min(WORLD_H - VH, state.ship.y - VH / 2)),
  };
}
