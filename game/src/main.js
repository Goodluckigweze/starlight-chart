// main.js — boot. Builds the state, binds the UI and the input, wires the
// actions the buttons and keys call, starts the loop, and stages a
// screenshot scene when the URL asks for one (?shot=cover|scan|discovery|
// complete). The game itself lives in game.js; this file only starts it.

import {
  newGameState, startCampaign, startLoop, fireScan, surveyWorld,
  nearestWorld, tryJump, openStation, closeStation, refuel, sellCargo,
  buyUpgrade, freeRefuelAtDepot, restartCampaign, endCampaign, toast,
  worldById, currentSystem, SCREENS,
} from './game.js';
import { bindUi, showScreen, showWorldCard, hideWorldCard, hideStationPanel } from './ui.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('chart');
const state = newGameState();
// Debug hook for play-testing: the live state, read-only from the console.
window.__starlightState = state;

// The actions the UI and the input layer call. Kept in one object so the
// buttons, the keys and the mouse all drive the same code.
const actions = {
  start() {
    if (state.screen === SCREENS.TITLE) startCampaign(state);
  },
  startOrRestart() {
    if (state.screen === SCREENS.TITLE) startCampaign(state);
    else if (state.screen === SCREENS.COMPLETE || state.screen === SCREENS.OVER) restartCampaign(state);
  },
  restart() { restartCampaign(state); },
  scan() { fireScan(state); },
  surveyNearest() {
    const world = nearestWorld(state, 70);
    if (!world) { toast(state, 'Nothing in survey range — fly up to a world first'); return; }
    if (world.type === 'station') openStation(state);
    else surveyWorld(state, world);
  },
  surveySelected() {
    const world = state.selectedId ? worldById(state, state.selectedId) : null;
    if (world) surveyWorld(state, world);
  },
  jump() { tryJump(state); },
  refuelAtDepot() { freeRefuelAtDepot(state); },
  closeStation() { closeStation(state); },
  refuel(amount) { refuel(state, amount); },
  sell(resource) { sellCargo(state, resource); },
  buyUpgrade(id) { buyUpgrade(state, id); },
  closePanels() {
    hideWorldCard(state);
    hideStationPanel(state);
    if (state.stationOpen) closeStation(state);
  },
  toast(text) { toast(state, text); },
  clickChart(wx, wy) {
    // Nearest place within a click's reach gets selected; a far click
    // clears the target. A station click docks.
    let best = null, bestD = 110;
    const sys = currentSystem(state);
    for (const place of [sys.station, ...sys.worlds]) {
      const d = Math.hypot(place.x - wx, place.y - wy);
      if (d < place.r + 60 && d < bestD + place.r) { best = place; bestD = d; }
    }
    if (best) {
      state.targetId = best.id;
      state.selectedId = best.id;
      if (best.type === 'station') openStation(state);
      else showWorldCard(state, best);
    } else {
      // Empty space cancels the autopilot but leaves the info card open.
      state.targetId = null;
    }
  },
};

bindUi();
showScreen(state);
bindInput(state, canvas, actions);
startLoop(state, canvas);

// Screenshot staging: ?shot=cover&seed=7 — deterministic scenes of the
// real game, for the entry's screenshots.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  // Start the campaign first so the staging has a game to stage.
  if (state.screen === SCREENS.TITLE) startCampaign(state);
  stageShot(state, shot);
}

// Console errors are the game's own smoke alarm: surface them loudly.
window.addEventListener('error', (ev) => {
  console.error('[starlight-chart] uncaught:', ev.message);
});
