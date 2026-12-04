// render.js — everything the eye sees on the chart: the starfield, the
// worlds, the ship with its thrust flame and drift, the slingshot arcs, the
// scan pulse, and the autopilot line. The HUD panels are DOM (see ui.js);
// this file draws only the canvas.

import { STAR_SYSTEMS } from './data.js';
import { gravityRadius } from './ship.js';

// A fixed starfield, seeded so every run paints the same sky.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARS = (() => {
  const rnd = mulberry32(20261204);
  const stars = [];
  for (let i = 0; i < 650; i++) {
    stars.push({
      x: rnd() * 2320, y: rnd() * 1520,
      r: 0.5 + rnd() * 1.6, tw: rnd() * Math.PI * 2,
      c: rnd() < 0.12 ? '#ffd9a0' : rnd() < 0.2 ? '#a0c8ff' : '#ffffff',
    });
  }
  return stars;
})();

const NEBULAE = [
  { x: 500, y: 300, r: 320, c: 'rgba(120, 70, 180, 0.10)' },
  { x: 1900, y: 1100, r: 380, c: 'rgba(40, 110, 160, 0.10)' },
  { x: 1200, y: 1300, r: 280, c: 'rgba(200, 90, 60, 0.08)' },
  { x: 1500, y: 560, r: 300, c: 'rgba(150, 80, 200, 0.09)' },
  { x: 320, y: 1180, r: 260, c: 'rgba(40, 160, 140, 0.09)' },
];

export function renderFrame(state, canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, W, H);

  // Camera follows the ship; on the title screen it drifts over the chart.
  // state.zoom (1 in play, below 1 for a zoomed-out chart shot) shrinks the
  // chart so more named worlds fit in one frame.
  const zoom = state.zoom || 1;
  viewZoom = zoom;
  const cam = cameraFor(state, W, H, zoom);
  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);

  drawNebulae(ctx);
  drawStars(ctx, state.time);
  drawGrid(ctx);
  if (state.screen !== 'title') drawSystems(state, ctx);
  if (state.ship) drawShip(state, ctx);
  if (state.scan) drawScanPulse(state, ctx);
  if (state.screen !== 'title') drawSlingshotArc(state, ctx);
  ctx.restore();

  // Vignette so the panels read against the sky.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function cameraFor(state, W, H, zoom = 1) {
  const WORLD_W = 2320, WORLD_H = 1520;
  // The viewport in chart units shrinks as the camera zooms out.
  const VW = W / zoom, VH = H / zoom;
  if (!state.ship || state.screen === 'title') {
    return { x: 1160 - VW / 2 + Math.sin(state.time * 0.05) * 60, y: 760 - VH / 2 };
  }
  const x = Math.max(0, Math.min(WORLD_W - VW, state.ship.x - VW / 2));
  const y = Math.max(0, Math.min(WORLD_H - VH, state.ship.y - VH / 2));
  return { x, y };
}

// The zoom renderFrame is using, so label type stays legible when the
// chart is zoomed out (drawWorld divides its font sizes by it).
let viewZoom = 1;

function drawNebulae(ctx) {
  for (const n of NEBULAE) {
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, n.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStars(ctx, time) {
  for (const s of STARS) {
    const a = 0.5 + 0.5 * Math.sin(time * 1.3 + s.tw);
    ctx.globalAlpha = 0.35 + 0.65 * a;
    ctx.fillStyle = s.c;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGrid(ctx) {
  ctx.strokeStyle = 'rgba(90, 120, 180, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= 2320; x += 160) { ctx.moveTo(x, 0); ctx.lineTo(x, 1520); }
  for (let y = 0; y <= 1520; y += 160) { ctx.moveTo(0, y); ctx.lineTo(2320, y); }
  ctx.stroke();
}

function drawSystems(state, ctx) {
  const sys = STAR_SYSTEMS[state.systemIndex];
  const places = [sys.station, ...sys.worlds];
  for (const place of places) drawWorld(state, ctx, place, sys);
  drawJumpGate(state, ctx, sys);
}

function drawWorld(state, ctx, world, sys) {
  const isStation = world.type === 'station';
  const surveyed = state.surveyed.has(world.id);
  const revealed = state.revealed.has(world.id);
  const selected = state.selectedId === world.id;
  const targeted = state.targetId === world.id;

  // Gravity well, faint — the slingshot's playground.
  if (!isStation) {
    ctx.strokeStyle = 'rgba(140, 180, 255, 0.13)';
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.arc(world.x, world.y, gravityRadius(world), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Body.
  const g = ctx.createRadialGradient(
    world.x - world.r * 0.35, world.y - world.r * 0.35, world.r * 0.1,
    world.x, world.y, world.r,
  );
  g.addColorStop(0, lighten(world.color, 70));
  g.addColorStop(0.55, world.color);
  g.addColorStop(1, darken(world.color, 55));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.r, 0, Math.PI * 2);
  ctx.fill();

  // Surface marks, by what the world IS — bands for giants, lava cracks
  // for volcanic worlds, green growth for gardens, pale streaks for ice,
  // glints for metal, a wreck spar for the derelict. Worlds read as places.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5;
  if (world.type === 'gas giant' || world.type === 'ocean') {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(world.x, world.y + i * world.r * 0.45, world.r * 0.95, world.r * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The giant's storm eye / the ocean's bright shallows.
    ctx.fillStyle = world.type === 'gas giant' ? 'rgba(255, 220, 160, 0.5)' : 'rgba(190, 240, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(world.x + world.r * 0.3, world.y - world.r * 0.15, world.r * 0.2, world.r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (world.type === 'volcanic') {
    ctx.strokeStyle = 'rgba(255, 150, 40, 0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(world.x + Math.cos(a) * world.r * 0.15, world.y + Math.sin(a) * world.r * 0.15);
      ctx.lineTo(world.x + Math.cos(a + 0.5) * world.r * 0.8, world.y + Math.sin(a + 0.5) * world.r * 0.8);
      ctx.stroke();
    }
  } else if (world.type === 'garden' || world.type === 'jungle' || world.type === 'spore moon') {
    ctx.fillStyle = world.type === 'spore moon' ? 'rgba(230, 170, 255, 0.45)' : 'rgba(20, 90, 30, 0.4)';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + world.r;
      ctx.beginPath();
      ctx.arc(world.x + Math.cos(a) * world.r * 0.5, world.y + Math.sin(a) * world.r * 0.5, world.r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (world.type === 'ice') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(world.x - world.r * 0.7, world.y + i * world.r * 0.4);
      ctx.lineTo(world.x + world.r * 0.7, world.y + i * world.r * 0.4 - world.r * 0.2);
      ctx.stroke();
    }
  } else if (world.type === 'metallic') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.9;
      ctx.beginPath();
      ctx.arc(world.x + Math.cos(a) * world.r * 0.45, world.y + Math.sin(a) * world.r * 0.45, world.r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (world.type === 'derelict') {
    ctx.strokeStyle = 'rgba(40, 30, 10, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(world.x - world.r * 0.6, world.y + world.r * 0.2);
    ctx.lineTo(world.x + world.r * 0.5, world.y - world.r * 0.3);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 217, 77, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(world.x - world.r * 0.6, world.y + world.r * 0.2);
    ctx.lineTo(world.x - world.r * 0.3, world.y - world.r * 0.1);
    ctx.stroke();
  } else if (world.type === 'anomaly') {
    ctx.strokeStyle = 'rgba(220, 200, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.r * 0.55, 0.5, Math.PI * 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.r * 0.3, Math.PI * 1.1, Math.PI * 2.1);
    ctx.stroke();
  } else if (world.type === 'ruins') {
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const bx = world.x - world.r * 0.5 + i * world.r * 0.45;
      ctx.strokeRect(bx, world.y - world.r * 0.2, world.r * 0.25, world.r * 0.35);
    }
  } else if (world.type === 'dead star' || world.type === 'lighthouse') {
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(world.x + Math.cos(a) * world.r * 1.05, world.y + Math.sin(a) * world.r * 1.05);
      ctx.lineTo(world.x + Math.cos(a) * world.r * 1.3, world.y + Math.sin(a) * world.r * 1.3);
      ctx.stroke();
    }
  } else if (world.type !== 'station') {
    const spots = Math.round(world.r / 9);
    for (let i = 0; i < spots; i++) {
      const a = (i / spots) * Math.PI * 2 + world.r;
      const sx = world.x + Math.cos(a) * world.r * 0.45;
      const sy = world.y + Math.sin(a) * world.r * 0.45;
      ctx.beginPath();
      ctx.arc(sx, sy, world.r * 0.14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Rings for the big ones.
  if (world.ring) {
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(world.x, world.y, world.r * 1.7, world.r * 0.42, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (isStation) drawStationMark(ctx, world);

  // Keystone star, deep-chart diamond, hazard warning.
  if (world.keystone) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', world.x, world.y - world.r - 26);
  }
  if (world.far) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(world.x, world.y - world.r - 12);
    ctx.lineTo(world.x + 6, world.y - world.r - 4);
    ctx.lineTo(world.x, world.y - world.r + 4);
    ctx.lineTo(world.x - 6, world.y - world.r - 4);
    ctx.closePath();
    ctx.stroke();
  }
  if (world.hazard && !surveyed) {
    ctx.fillStyle = '#ff5a4d';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('⚠', world.x + world.r + 12, world.y - world.r + 4);
  }

  // Selection / target rings.
  if (selected) {
    ctx.strokeStyle = '#7ef0d4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.r + 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (targeted) {
    ctx.strokeStyle = '#ffd94d';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.r + 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (surveyed) {
    ctx.strokeStyle = 'rgba(126, 240, 212, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.x, world.y, world.r + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7ef0d4';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('✓', world.x + world.r - 2, world.y - world.r + 2);
  }

  // Labels: name always; resource once scanned; "UNCHARTED" before that.
  // Type is counter-scaled by the zoom so a zoomed-out chart keeps names
  // readable instead of shrinking them to specks.
  const zs = 1 / viewZoom;
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(14 * zs)}px sans-serif`;
  ctx.fillStyle = '#e8ecf4';
  ctx.fillText(world.name, world.x, world.y + world.r + 20 * zs);
  ctx.font = `${Math.round(12 * zs)}px sans-serif`;
  if (isStation) {
    ctx.fillStyle = '#9fb4d8';
    ctx.fillText('STATION — refuel · sell · upgrades', world.x, world.y + world.r + 36 * zs);
  } else if (revealed) {
    ctx.fillStyle = '#ffd94d';
    const res = surveyed ? 'CHARTED' : `${world.resource.toUpperCase()} ${world.amount}`;
    ctx.fillText(res, world.x, world.y + world.r + 36 * zs);
  } else {
    ctx.fillStyle = '#6a7a96';
    // Zoomed out, the long sublabel runs under the HUD panels and the
    // world card; the short form keeps every label inside the frame.
    ctx.fillText(viewZoom < 0.9 ? 'UNCHARTED' : 'UNCHARTED — scan to reveal', world.x, world.y + world.r + 36 * zs);
  }
}

function drawStationMark(ctx, world) {
  ctx.strokeStyle = '#e8ecf4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.r * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(world.x - world.r, world.y);
  ctx.lineTo(world.x + world.r, world.y);
  ctx.moveTo(world.x, world.y - world.r * 0.7);
  ctx.lineTo(world.x, world.y + world.r * 0.7);
  ctx.stroke();
}

function drawJumpGate(state, ctx, sys) {
  if (!state.jumpReady) return;
  const gx = 2160, gy = 1400;
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.5);
  ctx.strokeStyle = `rgba(255, 217, 77, ${0.5 + 0.4 * pulse})`;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(gx, gy, 46 + pulse * 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JUMP GATE OPEN — press J', gx, gy + 66);
}

function drawSlingshotArc(state, ctx) {
  const arc = state.lastSlingshot;
  if (!arc || state.time > arc.until) return;
  const sys = STAR_SYSTEMS[state.systemIndex];
  const world = [...sys.worlds, sys.station].find((w) => w.id === arc.worldId);
  if (!world) return;
  // The flyby path: a dashed gold arc sweeping around the world, with an
  // arrowhead at the exit and a label naming the free speed it paid.
  const fade = Math.max(0.35, 1 - (state.time - (arc.until - 30)) / 30);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.arc(world.x, world.y, world.r + 55, Math.PI * 0.95, Math.PI * 2.35);
  ctx.stroke();
  ctx.setLineDash([]);
  const tipA = Math.PI * 2.35;
  const tx = world.x + Math.cos(tipA) * (world.r + 55);
  const ty = world.y + Math.sin(tipA) * (world.r + 55);
  // Arrowhead pointing along the arc's direction of travel at its end.
  const dx = -Math.sin(tipA), dy = Math.cos(tipA);
  const px = -dy, py = dx;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(tx + dx * 14, ty + dy * 14);
  ctx.lineTo(tx - dx * 6 + px * 8, ty - dy * 6 + py * 8);
  ctx.lineTo(tx - dx * 6 - px * 8, ty - dy * 6 - py * 8);
  ctx.closePath();
  ctx.fill();
  ctx.font = `bold ${Math.round(13 / viewZoom)}px sans-serif`;
  // Right-aligned ending just left of the world's centre: a world near
  // the right-hand HUD keeps its label inside the frame instead of
  // running under the resource panel.
  ctx.textAlign = 'right';
  ctx.fillText('SLINGSHOT — FREE SPEED', world.x - 20, world.y - world.r - 52 / viewZoom);
  ctx.restore();
}

function drawShip(state, ctx) {
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);

  // Autopilot line to the clicked target.
  if (state.targetId) {
    const target = STAR_SYSTEMS[state.systemIndex].worlds.find((w) => w.id === state.targetId)
      || STAR_SYSTEMS[state.systemIndex].station;
    if (target) {
      ctx.strokeStyle = 'rgba(255, 217, 77, 0.5)';
      ctx.setLineDash([3, 9]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Drift trail: the last seconds of flight, fading.
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.6, 1.6); // the ship reads at a glance, even zoomed out
  if (ship.thrusting && ship.flame > 0) {
    // Twin-engine flames, one per engine.
    for (const ey of [-5, 5]) {
      const fl = 16 + ship.flame * 14 + Math.random() * 6;
      const fg = ctx.createLinearGradient(-12, ey, -12 - fl, ey);
      fg.addColorStop(0, 'rgba(255, 200, 80, 0.95)');
      fg.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-12, ey - 3.5);
      ctx.lineTo(-12 - fl, ey);
      ctx.lineTo(-12, ey + 3.5);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Hull: a swept-wing dart you know at a glance — long nose, wings
  // swept back, twin engine pods glowing cyan at the tail.
  ctx.fillStyle = '#e8ecf4';
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-6, -15);
  ctx.lineTo(-9, -5);
  ctx.lineTo(-16, -4);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-16, 4);
  ctx.lineTo(-9, 5);
  ctx.lineTo(-6, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Twin-engine glow.
  ctx.fillStyle = '#57c8ff';
  ctx.beginPath();
  ctx.arc(-11, -5, 3, 0, Math.PI * 2);
  ctx.arc(-11, 5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(87, 200, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(-11, -5, 5.5, 0, Math.PI * 2);
  ctx.arc(-11, 5, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Speed readout above the ship, on a dark pill so it stays legible
  // over planets and nebulae instead of printing across them.
  if (speed > 30) {
    const label = `${Math.round(speed)} m/s`;
    ctx.font = 'bold 12px sans-serif';
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(5, 7, 15, 0.78)';
    ctx.fillRect(ship.x - w / 2, ship.y - 46, w, 18);
    ctx.fillStyle = 'rgba(232, 236, 244, 0.95)';
    ctx.textAlign = 'center';
    ctx.fillText(label, ship.x, ship.y - 33);
  }
}

function drawScanPulse(state, ctx) {
  const s = state.scan;
  ctx.strokeStyle = `rgba(126, 240, 212, ${Math.max(0, 0.9 - s.r / s.max)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(126, 240, 212, 0.25)';
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r * 0.6, 0, Math.PI * 2);
  ctx.stroke();
}

function lighten(hex, amt) {
  return shade(hex, amt);
}
function darken(hex, amt) {
  return shade(hex, -amt);
}
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}
