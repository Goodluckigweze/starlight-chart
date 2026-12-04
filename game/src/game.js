// game.js — the campaign itself: state, the loop, surveying, scanning,
// docking, slingshots, discoveries, the jump gate, and the score.
// The game is three charts, each with a station and six worlds. Survey the
// keystone world to open the jump gate; survey the farthest world for a
// deep-chart bonus; finish Chart III to complete the campaign.

import {
  STAR_SYSTEMS, DISCOVERIES, UPGRADES, DEEP_BONUS, DAY_SECONDS,
  SYSTEM_DAY_LIMIT, RESOURCE_DEFS, rankFor,
} from './data.js';
import { newShip, stepShip, thrustFuelCost, gravityRadius } from './ship.js';
import * as audio from './audio.js';
import { renderFrame } from './render.js';
import * as ui from './ui.js';

export const SCREENS = { TITLE: 'title', PLAY: 'play', COMPLETE: 'complete', OVER: 'over' };

export function newGameState() {
  return {
    screen: SCREENS.TITLE,
    systemIndex: 0,
    days: 1,
    dayClock: 0, // seconds of flying banked toward the next day
    fuel: 100,
    maxFuel: 100,
    credits: 30,
    ore: 0, water: 0, helium: 0, food: 0, relics: 0, data: 0,
    ship: null,
    surveyed: new Set(),
    revealed: new Set(), // world ids the scanner has shown
    discovered: new Set(), // discovery ids already fired
    flags: {}, // discovery effects: foodDouble, relicDouble, waterDouble, scanDouble, stormImmune, depotWorldId, markedRichest
    upgrades: {}, // upgrade id -> true
    log: [],
    targetId: null,
    scan: null, // { x, y, r, max } expanding pulse, or null
    scanCooldown: 0,
    banner: null, // { title, text, until } discovery banner
    selectedId: null, // world whose detail card is open
    stationOpen: false,
    paused: false,
    slingshots: 0,
    lastSlingshot: null, // { worldId, until } — the assist arc render.js draws
    fuelSaved: 0,
    surveys: 0,
    deepBonuses: 0,
    score: 0,
    finalRank: null,
    keystoneDone: false,
    jumpReady: false,
    message: null, // { text, until } small toast
    time: 0,
  };
}

export function currentSystem(state) {
  return STAR_SYSTEMS[state.systemIndex];
}

export function systemWorlds(state) {
  const sys = currentSystem(state);
  return [sys.station, ...sys.worlds];
}

export function worldById(state, id) {
  return systemWorlds(state).find((w) => w.id === id) || null;
}

export function scanRange(state) {
  let range = 420;
  if (state.flags.scanDouble) range *= 2;
  if (state.upgrades.scanner) range *= 2;
  return range;
}

// ---- the log: every find is written down, newest first ----

export function addLog(state, text) {
  state.log.unshift(`DAY ${state.days} — ${text}`);
  if (state.log.length > 40) state.log.length = 40;
  ui.renderLog(state);
}

// ---- starting and moving between charts ----

export function startCampaign(state) {
  state.screen = SCREENS.PLAY;
  enterSystem(state, 0);
  addLog(state, 'Campaign begun. Chart the Ember Reach — survey its keystone, KILN, to open the jump gate.');
  addLog(state, 'Fuel is life. A planet\'s pull is free: slingshot or starve.');
  ui.showScreen(state);
}

export function enterSystem(state, index) {
  state.systemIndex = index;
  state.days = 1;
  state.dayClock = 0;
  state.ship = newShip(currentSystem(state).station);
  state.surveyed = new Set();
  state.revealed = new Set([currentSystem(state).station.id]);
  state.scan = null;
  state.scanCooldown = 0;
  state.targetId = null;
  state.selectedId = null;
  state.stationOpen = false;
  state.keystoneDone = false;
  state.jumpReady = false;
  state.banner = null;
  ui.showScreen(state);
  ui.renderAll(state);
}

// ---- the loop ----

let lastTick = 0;
export function startLoop(state, canvas) {
  function tick(now) {
    const dt = Math.min(0.05, (now - lastTick) / 1000 || 0.016);
    lastTick = now;
    if (state.screen === SCREENS.PLAY && !state.paused) stepGame(state, dt);
    renderFrame(state, canvas);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function stepGame(state, dt) {
  state.time += dt;
  const sys = currentSystem(state);

  // The mission clock: a day passes every few seconds of flying, and the
  // chart closes at the day limit — late charts are left behind.
  state.dayClock += dt;
  if (state.dayClock >= DAY_SECONDS) {
    state.dayClock -= DAY_SECONDS;
    state.days += 1;
    if (state.days > SYSTEM_DAY_LIMIT) {
      closeSystemLate(state);
      return;
    }
  }

  // Thrust from keys (or autopilot toward the clicked target). The
  // autopilot flies even with a world card open — the card is the map, not
  // a pause — but never while the station panel is up.
  let thrust = inputThrust(state);
  if (!thrust && state.targetId && !state.stationOpen) {
    const target = worldById(state, state.targetId);
    if (target) {
      const dx = target.x - state.ship.x;
      const dy = target.y - state.ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist > target.r + 60) thrust = { x: dx / dist, y: dy / dist };
      else state.targetId = null;
    }
  }
  if (thrust && state.fuel > 0) {
    state.fuel = Math.max(0, state.fuel - thrustFuelCost(!!state.upgrades.ion) * dt);
  }
  const events = stepShip(state.ship, sys.worlds, thrust, dt, state.fuel);
  for (const ev of events) {
    if (ev.type === 'slingshot') {
      state.slingshots += 1;
      state.fuelSaved += ev.gain;
      state.lastSlingshot = { worldId: ev.world.id, until: state.time + 30 };
      addLog(state, `SLINGSHOT around ${ev.world.name}: +${ev.gain} speed, free. Fuel saved, time spent.`);
      toast(state, `SLINGSHOT +${ev.gain} — free speed off ${ev.world.name}`);
      audio.playSlingshotWhoosh();
    }
  }

  // Storms drain fuel while you sit inside one — unless the cellar or
  // plating protects you.
  for (const world of sys.worlds) {
    if (world.hazard !== 'storm') continue;
    const dist = Math.hypot(world.x - state.ship.x, world.y - state.ship.y);
    if (dist < gravityRadius(world)) {
      if (state.flags.stormImmune) break;
      const drain = state.upgrades.plating ? 0.5 : 1;
      state.fuel = Math.max(0, state.fuel - drain * dt);
    }
  }

  // Scan pulse expands; the scan answers when it reaches a world.
  if (state.scan) {
    state.scan.r += 700 * dt;
    if (state.scan.r >= state.scan.max) state.scan = null;
  }
  if (state.scanCooldown > 0) state.scanCooldown -= dt;

  // Adrift: no fuel, no speed, nowhere near a depot or station.
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (state.fuel <= 0 && speed < 6) {
    const nearHelp = systemWorlds(state).some((w) => {
      const d = Math.hypot(w.x - state.ship.x, w.y - state.ship.y);
      return d < w.r + 90 && (w.type === 'station' || state.flags.depotWorldId === w.id);
    });
    if (!nearHelp) {
      if (state.credits >= 20) {
        state.credits -= 20;
        state.fuel = 40;
        state.ship.x = sys.station.x + 90;
        state.ship.y = sys.station.y;
        state.ship.vx = 0; state.ship.vy = 0;
        addLog(state, 'ADRIFT — rescue tug hauled you to Pyrelight. −20 credits, +40 fuel. Never again.');
        toast(state, 'RESCUED — 20 credits for the tug');
        audio.playAlarm();
      } else {
        endCampaign(state, false, 'Out of fuel, out of credits, out of chart.');
        return;
      }
    }
  }

  // Banner and toast expiry.
  if (state.banner && state.time > state.banner.until) {
    state.banner = null;
    ui.renderBanner(state);
  }
  if (state.message && state.time > state.message.until) {
    state.message = null;
    ui.renderToast(state);
  }
  // The score is live during play: the resource panel shows a real figure
  // in every screenshot, not 0. computeScore's days-left bonus applies
  // only when the screen is COMPLETE, so calling it here is safe.
  state.score = computeScore(state);
  ui.renderAll(state);
}

// Keys held this frame, filled by input.js.
let heldKeys = new Set();
export function setHeldKeys(keys) { heldKeys = keys; }
function inputThrust(state) {
  // The station panel stops the ship; an open world card does not — the
  // card is how you read the world you are flying to.
  if (state.stationOpen) return null;
  let x = 0, y = 0;
  if (heldKeys.has('ArrowLeft') || heldKeys.has('KeyA')) x -= 1;
  if (heldKeys.has('ArrowRight') || heldKeys.has('KeyD')) x += 1;
  if (heldKeys.has('ArrowUp') || heldKeys.has('KeyW')) y -= 1;
  if (heldKeys.has('ArrowDown') || heldKeys.has('KeyS')) y += 1;
  if (x === 0 && y === 0) return null;
  return { x, y };
}

function closeSystemLate(state) {
  addLog(state, `Day ${SYSTEM_DAY_LIMIT} passed — ${currentSystem(state).name} closes behind you. What you charted is what you keep.`);
  if (state.systemIndex < STAR_SYSTEMS.length - 1) {
    jumpToSystem(state, state.systemIndex + 1, true);
  } else {
    endCampaign(state, true, 'The last chart closed with you still flying.');
  }
}

export function toast(state, text) {
  state.message = { text, until: state.time + 3.5 };
  ui.renderToast(state);
}

// ---- scanning: the scan answers ----

export function fireScan(state) {
  if (state.screen !== SCREENS.PLAY || state.paused) return;
  if (state.scanCooldown > 0) {
    toast(state, `Scanner recharging — ${Math.ceil(state.scanCooldown)}s`);
    return;
  }
  if (state.fuel < 2) { toast(state, 'Not enough fuel to run the scanner'); return; }
  state.fuel -= 2;
  state.days += 0; // a scan costs fuel, not days — the clock is the price
  const range = scanRange(state);
  state.scan = { x: state.ship.x, y: state.ship.y, r: 10, max: range };
  state.scanCooldown = 2;
  audio.playScanPing();
  const sys = currentSystem(state);
  const found = sys.worlds.filter((w) => {
    const d = Math.hypot(w.x - state.ship.x, w.y - state.ship.y);
    return d <= range && !state.revealed.has(w.id);
  });
  for (const w of found) state.revealed.add(w.id);
  if (found.length > 0) {
    const names = found.map((w) => `${w.name} (${RESOURCE_DEFS[w.resource].label} ${w.amount})`).join(', ');
    addLog(state, `SCAN answers: ${names}.`);
    toast(state, `SCAN: ${found.length} world${found.length > 1 ? 's' : ''} revealed`);
  } else {
    addLog(state, 'SCAN answers: nothing new in range. Fly further out — the map rewards going further.');
    toast(state, 'SCAN: nothing new in range');
  }
  ui.renderAll(state);
}

// ---- surveying: landing the find ----

export function nearestWorld(state, maxDist) {
  let best = null, bestD = Infinity;
  for (const w of systemWorlds(state)) {
    const d = Math.hypot(w.x - state.ship.x, w.y - state.ship.y) - w.r;
    if (d < bestD) { bestD = d; best = w; }
  }
  return bestD <= maxDist ? best : null;
}

export function surveyWorld(state, world) {
  if (state.screen !== SCREENS.PLAY || state.paused) return;
  if (world.type === 'station') { openStation(state); return; }
  if (state.surveyed.has(world.id)) {
    toast(state, `${world.name} is already charted — the find is spent`);
    return;
  }
  const dist = Math.hypot(world.x - state.ship.x, world.y - state.ship.y);
  if (dist > world.r + 70) {
    toast(state, `Too far from ${world.name} to survey — fly closer`);
    return;
  }
  state.surveyed.add(world.id);
  state.surveys += 1;
  state.days += 2; // a survey takes two days on the ground
  const def = RESOURCE_DEFS[world.resource];
  let amount = world.amount;
  if (world.far) amount += 6; // the map rewards going further
  state[world.resource] += amount;
  let line = `Surveyed ${world.name}: +${amount} ${def.label}.`;
  if (world.far) {
    state.credits += DEEP_BONUS;
    state.deepBonuses += 1;
    line += ` Deep-chart bonus +${DEEP_BONUS} credits — the far worlds pay best.`;
  }
  addLog(state, line);
  audio.playDockClunk();

  // Pirates take their cut the first time you come close.
  if (world.hazard === 'pirates' && !state.discovered.has(`pirates-${world.id}`)) {
    state.discovered.add(`pirates-${world.id}`);
    const loss = Math.min(state.credits, 15);
    state.credits -= loss;
    addLog(state, `PIRATES off ${world.name}: −${loss} credits in "docking fees". Chart it once and they leave you alone.`);
    toast(state, `PIRATES took ${loss} credits`);
    audio.playAlarm();
  }

  // The discovery, if this world keeps one.
  if (world.discovery && !state.discovered.has(world.discovery)) {
    fireDiscovery(state, world.discovery);
  }
  if (world.keystone) {
    state.keystoneDone = true;
    state.jumpReady = true;
    addLog(state, `KEYSTONE CHARTED — ${world.name} opens the jump gate. The next chart is yours when you take it.`);
    toast(state, 'JUMP GATE OPEN — press J or click JUMP');
    audio.playDiscoveryChime();
  }
  state.selectedId = world.id;
  state.score = computeScore(state); // live score: staging reads it before the first tick
  ui.renderAll(state);
  ui.showWorldCard(state, world);
}

function fireDiscovery(state, id) {
  const disc = DISCOVERIES[id];
  state.discovered.add(id);
  state.banner = { title: `DISCOVERY — ${disc.name}`, text: disc.text, until: state.time + 7 };
  addLog(state, `DISCOVERY — ${disc.name}: ${disc.text}`);
  audio.playDiscoveryChime();
  switch (disc.effect) {
    case 'revealSystem':
      for (const w of currentSystem(state).worlds) state.revealed.add(w.id);
      break;
    case 'depot': {
      const kiln = currentSystem(state).worlds.find((w) => w.discovery === id);
      if (kiln) state.flags.depotWorldId = kiln.id;
      break;
    }
    case 'foodDouble': state.flags.foodDouble = true; break;
    case 'relicDouble': state.flags.relicDouble = true; break;
    case 'waterDouble': state.flags.waterDouble = true; break;
    case 'scanDouble': state.flags.scanDouble = true; break;
    case 'stormImmune': state.flags.stormImmune = true; break;
    case 'credits40': state.credits += 40; break;
    case 'relics2': state.relics += 2; break;
    case 'food30': state.food += 30; break;
    case 'data50': state.data += 50; break;
    case 'markRichest': {
      const next = STAR_SYSTEMS[state.systemIndex + 1];
      if (next) {
        const richest = [...next.worlds].sort((a, b) => b.amount - a.amount)[0];
        state.flags.markedRichest = { system: next.id, world: richest.id };
      }
      break;
    }
  }
  ui.renderBanner(state);
  ui.renderAll(state);
}

// ---- stations: fuel, selling, upgrades ----

export function openStation(state) {
  state.stationOpen = true;
  audio.playDockClunk();
  ui.showStationPanel(state);
  ui.renderAll(state);
}

export function closeStation(state) {
  state.stationOpen = false;
  ui.hideStationPanel(state);
  ui.renderAll(state);
}

export function refuel(state, amount) {
  const cost = Math.ceil(amount / 25) * 10;
  if (state.credits < cost) { toast(state, `Refuel costs ${cost} credits — you have ${state.credits}`); return false; }
  if (state.fuel >= state.maxFuel) { toast(state, 'Tanks are already full'); return false; }
  const real = Math.min(amount, state.maxFuel - state.fuel);
  state.credits -= Math.ceil(real / 25) * 10;
  state.fuel += real;
  addLog(state, `Refuelled +${Math.round(real)} fuel for ${Math.ceil(real / 25) * 10} credits.`);
  audio.playBuyBlip();
  ui.renderAll(state);
  return true;
}

export function freeRefuelAtDepot(state) {
  const depotId = state.flags.depotWorldId;
  if (!depotId) return false;
  const depot = worldById(state, depotId);
  if (!depot) return false;
  const dist = Math.hypot(depot.x - state.ship.x, depot.y - state.ship.y);
  if (dist > depot.r + 70) { toast(state, 'Too far from the depot to skim fuel'); return false; }
  state.fuel = state.maxFuel;
  addLog(state, `Skimmed fuel free at ${depot.name}'s magma vents. Tanks full, credits untouched.`);
  toast(state, 'FREE REFUEL — magma vents');
  audio.playBuyBlip();
  ui.renderAll(state);
  return true;
}

export function sellCargo(state, resource) {
  const amount = state[resource];
  if (amount <= 0) { toast(state, `No ${RESOURCE_DEFS[resource].label} to sell`); return; }
  let price = RESOURCE_DEFS[resource].sell;
  if (resource === 'food' && state.flags.foodDouble) price *= 2;
  if (resource === 'water' && state.flags.waterDouble) price *= 2;
  if (resource === 'relics' && state.flags.relicDouble) price *= 2;
  const earned = amount * price;
  state[resource] = 0;
  state.credits += earned;
  addLog(state, `Sold ${amount} ${RESOURCE_DEFS[resource].label} for ${earned} credits.`);
  audio.playBuyBlip();
  ui.renderAll(state);
}

export function buyUpgrade(state, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up) return;
  if (state.upgrades[id]) { toast(state, `${up.name} is already fitted`); return; }
  if (state.credits < up.price) { toast(state, `${up.name} costs ${up.price} credits — you have ${state.credits}`); return; }
  state.credits -= up.price;
  state.upgrades[id] = true;
  if (id === 'tanks') { state.maxFuel = 150; state.fuel = Math.min(state.fuel + 50, 150); }
  addLog(state, `Fitted ${up.name} for ${up.price} credits. ${up.blurb}`);
  toast(state, `${up.name} fitted`);
  audio.playBuyBlip();
  ui.renderAll(state);
}

// ---- the jump gate and the end ----

export function jumpToSystem(state, index, late = false) {
  if (index >= STAR_SYSTEMS.length) { endCampaign(state, true, 'All three charts are yours.'); return; }
  audio.playJumpSwell();
  if (!late) addLog(state, `JUMP — leaving ${currentSystem(state).name} for ${STAR_SYSTEMS[index].name}.`);
  enterSystem(state, index);
  toast(state, STAR_SYSTEMS[index].name);
}

export function tryJump(state) {
  if (!state.jumpReady) {
    toast(state, 'The jump gate is closed — survey this chart\'s keystone world first');
    return;
  }
  jumpToSystem(state, state.systemIndex + 1);
}

export function computeScore(state) {
  const daysLeft = Math.max(0, SYSTEM_DAY_LIMIT - state.days + 1);
  return state.credits
    + state.ore * 2 + state.water * 2 + state.helium * 3 + state.food * 2
    + state.relics * 25 + state.data * 3
    + state.surveys * 15 + state.slingshots * 10 + state.deepBonuses * 25
    + (state.screen === SCREENS.COMPLETE ? daysLeft * 10 : 0);
}

export function endCampaign(state, completed, reason) {
  state.screen = completed ? SCREENS.COMPLETE : SCREENS.OVER;
  state.score = computeScore(state); // after the screen is set: the time bonus counts only on completion
  state.finalRank = completed ? rankFor(state.score) : null;
  state.lastSlingshot = null; // the end screen is the whole frame: no assist arc behind it
  addLog(state, completed
    ? `CAMPAIGN COMPLETE — ${state.finalRank}. Score ${state.score}: ${state.surveys} worlds charted, ${state.slingshots} slingshots, ${state.fuelSaved} free speed banked.`
    : `CAMPAIGN OVER — ${reason}`);
  ui.showScreen(state);
  ui.renderAll(state);
}

export function restartCampaign(state) {
  const fresh = newGameState();
  Object.assign(state, fresh);
  startCampaign(state);
}
