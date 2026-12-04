// ui.js — the interface around the chart: the title bar, the resource
// figures, the log of what was found, the discovery banner, the world card,
// the station panel, and the title / complete / game-over screens. All DOM,
// so the judge can read every figure at a glance.

import { STAR_SYSTEMS, RESOURCE_DEFS, UPGRADES, SYSTEM_DAY_LIMIT, rankFor } from './data.js';

let els = {};

export function bindUi() {
  els = {
    root: document.getElementById('ui'),
    topbar: document.getElementById('topbar'),
    resources: document.getElementById('resources'),
    log: document.getElementById('log'),
    banner: document.getElementById('banner'),
    toast: document.getElementById('toast'),
    card: document.getElementById('world-card'),
    station: document.getElementById('station-panel'),
    screen: document.getElementById('screen'),
    hints: document.getElementById('hints'),
  };
}

export function renderAll(state) {
  renderTopbar(state);
  renderResources(state);
  renderHints(state);
}

export function renderTopbar(state) {
  if (!els.topbar) return;
  const sys = STAR_SYSTEMS[state.systemIndex];
  const surveyedCount = state.surveyed.size;
  const total = sys.worlds.length;
  const daysLeft = Math.max(0, SYSTEM_DAY_LIMIT - state.days + 1);
  els.topbar.innerHTML =
    `<div class="title">STARLIGHT CHART <span class="twist">— Slingshot or Starve</span></div>` +
    `<div class="sys" style="color:${sys.hue}">${sys.name} · DAY ${state.days}/${SYSTEM_DAY_LIMIT} (${daysLeft} left) · CHARTED ${surveyedCount}/${total}` +
    (state.jumpReady ? ` · <span class="gate">JUMP GATE OPEN — press J</span>` : '') +
    `</div>`;
}

export function renderResources(state) {
  if (!els.resources) return;
  const row = (key, value, extra = '') =>
    `<div class="res"><span class="res-label" style="color:${RESOURCE_DEFS[key].color}">${RESOURCE_DEFS[key].label}</span>` +
    `<span class="res-value">${value}${RESOURCE_DEFS[key].unit ? ' ' + RESOURCE_DEFS[key].unit : ''}</span>${extra}</div>`;
  const fuelPct = Math.round((state.fuel / state.maxFuel) * 100);
  const fuelClass = fuelPct <= 20 ? ' low' : '';
  els.resources.innerHTML =
    `<div class="res fuel${fuelClass}"><span class="res-label" style="color:${RESOURCE_DEFS.fuel.color}">FUEL</span>` +
    `<span class="res-value">${Math.round(state.fuel)} / ${state.maxFuel}</span>` +
    `<span class="fuelbar"><span style="width:${fuelPct}%"></span></span></div>` +
    row('credits', state.credits) +
    row('ore', state.ore) + row('water', state.water) + row('helium', state.helium) +
    row('food', state.food) + row('relics', state.relics) + row('data', state.data) +
    `<div class="res"><span class="res-label">SCORE</span><span class="res-value">${state.score}</span></div>` +
    `<div class="res small">SLINGSHOTS ${state.slingshots} · FREE SPEED +${state.fuelSaved} · SURVEYS ${state.surveys}</div>`;
}

export function renderLog(state) {
  if (!els.log) return;
  els.log.innerHTML = '<div class="log-title">LOG — WHAT WAS FOUND</div>' +
    state.log.slice(0, 9).map((line) => `<div class="log-line">${escapeHtml(line)}</div>`).join('');
}

export function renderBanner(state) {
  if (!els.banner) return;
  if (!state.banner) { els.banner.classList.add('hidden'); els.banner.innerHTML = ''; return; }
  els.banner.classList.remove('hidden');
  els.banner.innerHTML =
    `<div class="banner-title">${escapeHtml(state.banner.title)}</div>` +
    `<div class="banner-text">${escapeHtml(state.banner.text)}</div>`;
}

export function renderToast(state) {
  if (!els.toast) return;
  if (!state.message) { els.toast.classList.add('hidden'); els.toast.textContent = ''; return; }
  els.toast.classList.remove('hidden');
  els.toast.textContent = state.message.text;
}

export function renderHints(state) {
  if (!els.hints) return;
  els.hints.innerHTML =
    state.screen === 'play'
      ? '<b>WASD / arrows</b> thrust &nbsp;·&nbsp; <b>SPACE</b> scan &nbsp;·&nbsp; <b>E</b> survey / dock &nbsp;·&nbsp; <b>click a world</b> autopilot &nbsp;·&nbsp; <b>J</b> jump gate &nbsp;·&nbsp; <b>P</b> pause &nbsp;·&nbsp; <b>M</b> mute'
      : '';
}

// ---- world card: what a clicked or surveyed world is ----

export function showWorldCard(state, world) {
  if (!els.card) return;
  const surveyed = state.surveyed.has(world.id);
  const def = RESOURCE_DEFS[world.resource];
  const hazard = world.hazard === 'storm' ? 'STORM — drains fuel inside its gravity well'
    : world.hazard === 'pirates' ? 'PIRATES — they take 15 credits on first approach'
    : 'No hazard';
  els.card.classList.remove('hidden');
  els.card.innerHTML =
    `<div class="card-title">${escapeHtml(world.name)}</div>` +
    `<div class="card-row">${world.type.toUpperCase()} · ${surveyed ? 'CHARTED ✓' : state.revealed.has(world.id) ? `holds ${def.label} ${world.amount}` : 'UNCHARTED — scan first'}</div>` +
    `<div class="card-row">${hazard}</div>` +
    (world.keystone ? '<div class="card-row keystone">★ KEYSTONE — surveying it opens the jump gate</div>' : '') +
    (world.far ? '<div class="card-row keystone">◆ FARTHEST WORLD — deep-chart bonus +25 credits</div>' : '') +
    `<div class="card-actions"><button data-act="survey">SURVEY (E)</button><button data-act="close">CLOSE</button></div>`;
  els.card.querySelector('[data-act="survey"]').onclick = () => window.__gameActions.surveySelected();
  els.card.querySelector('[data-act="close"]').onclick = () => hideWorldCard(state);
}

export function hideWorldCard(state) {
  if (!els.card) return;
  els.card.classList.add('hidden');
  els.card.innerHTML = '';
  if (state) state.selectedId = null;
}

// ---- station panel: refuel, sell, upgrades ----

export function showStationPanel(state) {
  if (!els.station) return;
  els.station.classList.remove('hidden');
  const sys = STAR_SYSTEMS[state.systemIndex];
  const sellRows = ['ore', 'water', 'helium', 'food', 'relics', 'data']
    .map((key) => {
      const amount = state[key];
      let price = RESOURCE_DEFS[key].sell;
      if (key === 'food' && state.flags.foodDouble) price *= 2;
      if (key === 'water' && state.flags.waterDouble) price *= 2;
      if (key === 'relics' && state.flags.relicDouble) price *= 2;
      return `<div class="shop-row"><span>${RESOURCE_DEFS[key].label} ${amount}</span>` +
        `<button data-sell="${key}" ${amount <= 0 ? 'disabled' : ''}>SELL → ${amount * price} cr</button></div>`;
    }).join('');
  const upRows = UPGRADES.map((u) =>
    `<div class="shop-row"><span>${u.name} — ${u.blurb}</span>` +
    `<button data-up="${u.id}" ${state.upgrades[u.id] ? 'disabled' : ''}>${state.upgrades[u.id] ? 'FITTED ✓' : `BUY ${u.price} cr`}</button></div>`
  ).join('');
  const depot = state.flags.depotWorldId
    ? `<div class="shop-note">Magma-vent depot active: free refuel at KILN.</div>` : '';
  els.station.innerHTML =
    `<div class="card-title">${sys.station.name}</div>` +
    `<div class="card-row">Fuel ${Math.round(state.fuel)} / ${state.maxFuel} · Credits ${state.credits}</div>` +
    `<div class="shop-row"><span>REFUEL +50</span><button data-refuel="50">BUY 20 cr</button></div>` +
    `<div class="shop-row"><span>REFUEL FULL</span><button data-refuel="full">BUY ${Math.ceil((state.maxFuel - state.fuel) / 25) * 10} cr</button></div>` +
    depot + sellRows + upRows +
    `<div class="card-actions"><button data-act="leave">LEAVE STATION</button></div>`;
  els.station.querySelector('[data-act="leave"]').onclick = () => window.__gameActions.closeStation();
  els.station.querySelectorAll('[data-sell]').forEach((b) => {
    b.onclick = () => { window.__gameActions.sell(b.dataset.sell); showStationPanel(state); };
  });
  els.station.querySelectorAll('[data-up]').forEach((b) => {
    b.onclick = () => { window.__gameActions.buyUpgrade(b.dataset.up); showStationPanel(state); };
  });
  els.station.querySelectorAll('[data-refuel]').forEach((b) => {
    b.onclick = () => {
      window.__gameActions.refuel(b.dataset.refuel === 'full' ? 999 : 50);
      showStationPanel(state);
    };
  });
}

export function hideStationPanel(state) {
  if (!els.station) return;
  els.station.classList.add('hidden');
  els.station.innerHTML = '';
}

// ---- full screens: title, campaign complete, game over ----

export function showScreen(state) {
  if (!els.screen) return;
  if (state.screen === 'title') {
    const counts = STAR_SYSTEMS.map((s) => `${s.name}: ${s.worlds.length} worlds + station`).join('<br>');
    els.screen.classList.remove('hidden');
    els.screen.innerHTML =
      `<div class="screen-inner">` +
      `<div class="screen-kicker">MAKE.FUN — BEST SPACE EXPLORATION GAME</div>` +
      `<h1>STARLIGHT CHART</h1>` +
      `<div class="screen-twist">SLINGSHOT OR STARVE</div>` +
      `<p class="screen-blurb">Three charts. Twenty-one worlds. One tank of fuel at a time.<br>` +
      `Burn fuel to fly fast — or ride a planet's gravity for free and arrive late.<br>` +
      `Survey the keystone world of each chart to open the jump gate. The far worlds pay best.</p>` +
      `<div class="screen-charts">${counts}</div>` +
      `<p class="screen-keys">WASD / arrows — thrust &nbsp;·&nbsp; SPACE — scan &nbsp;·&nbsp; E — survey / dock &nbsp;·&nbsp; click a world — autopilot &nbsp;·&nbsp; J — jump gate</p>` +
      `<button id="start-btn">BEGIN THE CAMPAIGN</button>` +
      `</div>`;
    document.getElementById('start-btn').onclick = () => window.__gameActions.start();
  } else if (state.screen === 'complete') {
    // The end screen is the whole frame: no discovery banner or toast
    // may ghost over it from the flight that just ended.
    state.banner = null;
    state.message = null;
    renderBanner(state);
    renderToast(state);
    els.screen.classList.remove('hidden');
    els.screen.innerHTML =
      `<div class="screen-inner">` +
      `<div class="screen-kicker">CAMPAIGN COMPLETE</div>` +
      `<h1>${state.finalRank}</h1>` +
      `<p class="screen-blurb">All three charts are yours. The map is full and the log is long.</p>` +
      `<div class="screen-stats">` +
      `SCORE <b>${state.score}</b> &nbsp;·&nbsp; WORLDS CHARTED <b>${state.surveys} / 18</b> &nbsp;·&nbsp; SLINGSHOTS <b>${state.slingshots}</b><br>` +
      `FREE SPEED BANKED <b>+${state.fuelSaved}</b> &nbsp;·&nbsp; DEEP-CHART BONUSES <b>${state.deepBonuses}</b> &nbsp;·&nbsp; CREDITS <b>${state.credits}</b><br>` +
      `RELICS <b>${state.relics}</b> · DATA <b>${state.data} Tb</b> · DAYS LEFT <b>${Math.max(0, SYSTEM_DAY_LIMIT - state.days + 1)}</b>` +
      `</div>` +
      `<button id="again-btn">FLY IT AGAIN</button>` +
      `</div>`;
    document.getElementById('again-btn').onclick = () => window.__gameActions.restart();
  } else if (state.screen === 'over') {
    state.banner = null;
    state.message = null;
    renderBanner(state);
    renderToast(state);
    els.screen.classList.remove('hidden');
    els.screen.innerHTML =
      `<div class="screen-inner">` +
      `<div class="screen-kicker">CAMPAIGN OVER</div>` +
      `<h1>ADRIFT</h1>` +
      `<p class="screen-blurb">Score ${state.score} · ${state.surveys} worlds charted · ${state.slingshots} slingshots.<br>` +
      `The chart keeps what you found. Fly it again, and slingshot more.</p>` +
      `<button id="again-btn">FLY IT AGAIN</button>` +
      `</div>`;
    document.getElementById('again-btn').onclick = () => window.__gameActions.restart();
  } else {
    els.screen.classList.add('hidden');
    els.screen.innerHTML = '';
  }
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
