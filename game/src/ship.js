// ship.js — how the ship moves: thrust, drift, and the slingshot.
// Space has no brakes. Thrust costs fuel; a planet's pull is free.
// A slingshot is a close pass through a world's gravity well: dive inside
// world radius + 40 at 60 speed or better and the assist pays +25 speed
// on exit, free — the heart of "Slingshot or Starve".

export const THRUST_ACCEL = 150;      // px per second squared
export const MAX_SPEED = 280;          // px per second
export const THRUST_FUEL_PER_SEC = 5; // fuel units burned while thrusting
export const DRAG_PER_SEC = 0.02;     // almost none — drift is real
export const SLINGSHOT_MIN_SPEED = 60; // too slow and the well just tugs

// A fresh ship, parked beside the station of the given system.
export function newShip(station) {
  return {
    x: station.x + 90, y: station.y, vx: 0, vy: 0,
    angle: 0, thrusting: false, flame: 0,
    slingshot: null, // { worldId, entrySpeed, closest } while inside a gravity well
  };
}

// Gravity well radius: a world's pull reaches well past its surface.
export function gravityRadius(world) {
  return world.r + 130;
}

// One physics step. `thrust` is {x, y} unit thrust direction or null.
// Returns events the game loop turns into log lines and sounds:
//   { type: 'slingshot', world, gain } when a pass pays out.
export function stepShip(ship, worlds, thrust, dt, fuelLeft) {
  const events = [];
  ship.thrusting = false;
  if (thrust && fuelLeft > 0) {
    const len = Math.hypot(thrust.x, thrust.y) || 1;
    ship.vx += (thrust.x / len) * THRUST_ACCEL * dt;
    ship.vy += (thrust.y / len) * THRUST_ACCEL * dt;
    ship.angle = Math.atan2(thrust.y, thrust.x);
    ship.thrusting = true;
    ship.flame = 1;
  } else {
    ship.flame = Math.max(0, ship.flame - dt * 4);
  }

  // Gravity: every world tugs a little when you are inside its well.
  for (const world of worlds) {
    const dx = world.x - ship.x;
    const dy = world.y - ship.y;
    const dist = Math.hypot(dx, dy) || 1;
    const well = gravityRadius(world);
    if (dist < well && dist > world.r + 4) {
      const pull = 90 * (1 - dist / well);
      ship.vx += (dx / dist) * pull * dt;
      ship.vy += (dy / dist) * pull * dt;
    }
    // Slingshot accounting: entering a well records your speed and your
    // closest approach. Planets here are static, so a pure-gravity flyby
    // can never leave you faster than you entered — exit-minus-entry would
    // pay nothing, ever. The assist is coded instead: a close pass
    // (inside world radius + 40) at entry speed 60 or better earns a
    // +25 gravity-assist boost on exit, logged as free speed. That is
    // what makes "Slingshot or Starve" true in code.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < well) {
      if (!ship.slingshot || ship.slingshot.worldId !== world.id) {
        ship.slingshot = { worldId: world.id, entrySpeed: speed, closest: dist };
      } else if (dist < ship.slingshot.closest) {
        ship.slingshot.closest = dist;
      }
    } else if (ship.slingshot && ship.slingshot.worldId === world.id) {
      const pass = ship.slingshot;
      if (pass.entrySpeed >= SLINGSHOT_MIN_SPEED && pass.closest < world.r + 40) {
        const boost = 25;
        const sp = Math.hypot(ship.vx, ship.vy) || 1;
        ship.vx = (ship.vx / sp) * (sp + boost);
        ship.vy = (ship.vy / sp) * (sp + boost);
        events.push({ type: 'slingshot', world, gain: boost });
      }
      ship.slingshot = null;
    }
  }

  // Drift: velocity persists; only a whisper of drag.
  const drag = Math.max(0, 1 - DRAG_PER_SEC * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The chart has edges. Bounce softly, don't vanish.
  const W = 2320, H = 1520;
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > W - 20) { ship.x = W - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > H - 20) { ship.y = H - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }
  return events;
}

// Fuel a second of thrust costs, after the ion-burn upgrade.
export function thrustFuelCost(hasIonBurn) {
  return hasIonBurn ? THRUST_FUEL_PER_SEC * 0.75 : THRUST_FUEL_PER_SEC;
}

// Point the ship at a world: the autopilot heading (mouse click target).
export function headingTo(ship, target) {
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len, dist: len };
}
