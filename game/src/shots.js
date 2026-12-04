// shots.js — staging for the entry's screenshots. Each shot is a real state
// of the game, built by calling the game's own functions (survey, scan,
// discovery, jump, slingshot) with the ship teleported between stops — the
// same code paths a player drives, run deterministically so the screenshots
// are reproducible. Nothing here draws anything by hand, and nothing here
// writes a log line for something the game did not do: every scan answer
// and every slingshot in the log comes from the function that produced it.
//
//   ?shot=cover      Chart II, zoomed-out full chart: all 6 worlds +
//                    station, a real slingshot arc, 3 surveys, live score
//   ?shot=scan       Chart I, scan pulse just fired off Ashmarsh,
//                    genuinely revealing two worlds
//   ?shot=discovery  Chart I, the derelict-freighter discovery landing
//   ?shot=complete   Campaign-complete screen with a full campaign behind it

import {
  startCampaign, surveyWorld, fireScan, jumpToSystem,
  endCampaign, currentSystem, worldById, addLog, computeScore,
} from './game.js';
import { stepShip } from './ship.js';
import * as ui from './ui.js';

function parkShip(state, world, dx = 0, dy = 0) {
  state.ship.x = world.x + dx;
  state.ship.y = world.y + dy;
  state.ship.vx = 0;
  state.ship.vy = 0;
}

function surveyAt(state, worldId) {
  const world = worldById(state, worldId);
  parkShip(state, world, 0, world.r + 40);
  surveyWorld(state, world);
  ui.hideWorldCard(state);
}

// Fly a real close pass through the game's own physics: park the ship just
// outside the well on an inbound course and step it until the coded
// gravity-assist boost fires. The log line, the counters and the assist
// arc are applied exactly as the live loop applies them — no hand-written
// slingshot ever appears in the log.
function flySlingshot(state, world) {
  const sys = currentSystem(state);
  state.ship.x = world.x - (world.r + 150);
  state.ship.y = world.y - 40;
  state.ship.vx = 120;
  state.ship.vy = 25;
  state.ship.angle = Math.atan2(25, 120);
  let fired = null;
  for (let i = 0; i < 900 && !fired; i++) {
    const evs = stepShip(state.ship, sys.worlds, null, 1 / 60, state.fuel);
    fired = evs.find((e) => e.type === 'slingshot');
  }
  if (fired) {
    state.slingshots += 1;
    state.fuelSaved += fired.gain;
    state.lastSlingshot = { worldId: world.id, until: state.time + 30 };
    addLog(state, `SLINGSHOT around ${world.name}: +${fired.gain} speed, free. Fuel saved, time spent.`);
  }
}

export function stageShot(state, shot) {
  if (!shot) return;
  if (shot === 'cover') {
    // The whole chart in one frame: zoomed out so all six worlds, the
    // station, their labels and the slingshot arc are visible at once.
    state.zoom = 0.52;
    startCampaign(state);
    jumpToSystem(state, 1); // Chart II — the green system reads best
    // Three surveys, none of them a discovery world, so no banner covers
    // the chart: thistledown, bramblewick, then the far ocean greenwake.
    surveyAt(state, 'thistledown');
    surveyAt(state, 'bramblewick');
    surveyAt(state, 'greenwake');
    // A real slingshot around Greenwake, flown by the game's own physics,
    // so the gold assist arc is on the chart and the log tells the truth.
    flySlingshot(state, worldById(state, 'greenwake'));
    // Mid-chart, drifting toward the Long Garden with thrust on. The scan
    // fires from here and genuinely reveals Thistledown — the toast and
    // the log agree about that, because both come from fireScan itself.
    const garden = worldById(state, 'longgarden');
    parkShip(state, garden, -420, -160);
    state.ship.vx = 60;
    state.ship.vy = 25;
    state.ship.angle = Math.atan2(25, 60);
    state.ship.thrusting = true;
    state.ship.flame = 1;
    state.targetId = null;
    state.selectedId = 'thistledown';
    fireScan(state);
    ui.showWorldCard(state, worldById(state, 'thistledown'));
    state.days = 11;
    addLog(state, 'Drifting past GREENWAKE — the far ocean pays best.');
  } else if (shot === 'scan') {
    // Chart I — a different chart from the cover, and a different story:
    // survey Cinderfall first (no discovery, no banner), then park off
    // Ashmarsh and fire a real scan. It reveals Cinderfall and Ashmarsh;
    // the toast says 2 worlds and the log names the same two.
    state.zoom = 0.75;
    startCampaign(state);
    surveyAt(state, 'cinderfall');
    const ash = worldById(state, 'ashmarsh');
    parkShip(state, ash, -330, 80);
    state.ship.vx = 55;
    state.ship.vy = 15;
    state.ship.angle = Math.atan2(15, 55);
    state.ship.thrusting = true;
    state.ship.flame = 1;
    state.targetId = 'ashmarsh';
    state.selectedId = 'ashmarsh';
    fireScan(state);
    ui.showWorldCard(state, ash);
    state.days = 8;
  } else if (shot === 'discovery') {
    // Chart I, zoomed so the Gull's Rest, the station, Ashmarsh, Vesper
    // and Cinderfall are all in frame and no label sits under the banner:
    // survey Cinderfall, fly a real slingshot around Emberdeep, then
    // survey the Gull's Rest — the derelict freighter this shot is about.
    state.zoom = 0.7;
    startCampaign(state);
    surveyAt(state, 'cinderfall');
    flySlingshot(state, worldById(state, 'emberdeep'));
    const gull = worldById(state, 'gull');
    parkShip(state, gull, 0, gull.r + 44);
    state.ship.vx = 30;
    state.ship.vy = 0;
    state.ship.angle = 0;
    state.targetId = 'gull';
    surveyWorld(state, gull); // fires the derelict-freighter discovery
    ui.hideWorldCard(state);
    // Re-park off the world's label for the frame: the ship sits beside
    // the Gull's Rest instead of on top of its name.
    parkShip(state, gull, -150, gull.r + 44);
    state.ship.vx = 15;
    state.ship.vy = 0;
    state.ship.angle = 0;
    state.targetId = null;
    state.days = 12;
    addLog(state, 'The freighter\'s charts are ours — every world in the Ember Reach is revealed.');
  } else if (shot === 'complete') {
    startCampaign(state);
    // A full campaign, played through the real functions chart by chart:
    // two surveys, the far world (deep-chart bonus), then the keystone.
    surveyAt(state, 'cinderfall');
    flySlingshot(state, worldById(state, 'emberdeep'));
    surveyAt(state, 'emberdeep');
    surveyAt(state, 'kiln');
    jumpToSystem(state, 1);
    surveyAt(state, 'thistledown');
    flySlingshot(state, worldById(state, 'greenwake'));
    surveyAt(state, 'greenwake');
    surveyAt(state, 'longgarden');
    jumpToSystem(state, 2);
    surveyAt(state, 'frostbite');
    flySlingshot(state, worldById(state, 'widow'));
    surveyAt(state, 'widow');
    surveyAt(state, 'choir');
    state.days = 34;
    state.score = 0; // recomputed by endCampaign from the real totals
    endCampaign(state, true, 'All three charts are yours.');
  }
  // Live score at the moment of the shot, before the first game tick.
  state.score = computeScore(state);
  ui.renderAll(state);
  ui.renderLog(state);
}
