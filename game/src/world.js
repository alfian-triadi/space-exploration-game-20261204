// The world: the survey ship, the Ember Reach system, and the rules that move them.
// One fixed step advances physics, fuel, surveys, the comet, the asteroids and the log.
// Events are a bitmask so the loop can react (sound, announcements) without polling state.
import {
  ASTEROID_BELT, FUEL_CACHES, SHIP, SITES, STAR, STEP, SURVEY_SCORE, WIN_DISCOVERIES, WORLD,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVER = 1 << 0;
export const EVENT_SURVEY_START = 1 << 1;
export const EVENT_HIT = 1 << 2;
export const EVENT_CACHE = 1 << 3;
export const EVENT_FUEL_LOW = 1 << 4;
export const EVENT_OVER = 1 << 5;

/** A fresh, unplayed world for the given seeded random source. */
export function createWorld(random) {
  const stars = [];
  for (let index = 0; index < 420; index += 1) {
    stars.push({
      x: random.range(0, WORLD.width),
      y: random.range(0, WORLD.height),
      layer: random.pick([0.25, 0.5, 0.85]),
      size: random.range(0.6, 2.1),
      twinkle: random.range(0, Math.PI * 2),
    });
  }
  const asteroids = [];
  for (let index = 0; index < ASTEROID_BELT.count; index += 1) {
    const angle = random.range(0, Math.PI * 2);
    const radius = random.range(ASTEROID_BELT.inner, ASTEROID_BELT.outer);
    const speed = random.range(6, 16) * (random.next() < 0.5 ? -1 : 1);
    asteroids.push({
      x: STAR.x + Math.cos(angle) * radius,
      y: STAR.y + Math.sin(angle) * radius,
      angle: random.range(0, Math.PI * 2),
      radius: random.range(14, 34),
      orbitRadius: radius,
      orbitAngle: angle,
      orbitSpeed: speed / radius,
      spin: random.range(-0.4, 0.4),
      crags: [random.range(0.7, 1), random.range(0.7, 1), random.range(0.7, 1), random.range(0.7, 1)],
    });
  }
  const world = {
    random,
    stars,
    asteroids,
    time: 0,
    ship: freshShip(),
    sites: SITES.map((site) => ({ ...site, yield: { ...site.yield }, surveyed: false })),
    caches: FUEL_CACHES.map((cache) => ({ ...cache, taken: false })),
    cometAngle: 0.6,
    log: [],
    resources: { helium: 0, titanium: 0, xenocrystal: 0, data: 0 },
    discoveries: 0,
    score: 0,
    survey: null,
    scanPulse: null,
    waypoint: null,
    over: null,
    fuelLowWarned: false,
  };
  logEntry(world, 'Survey launched. Chart all 8 sites of the Ember Reach.');
  logEntry(world, 'Solar scoop refuels near the star. Watch the asteroids.');
  return world;
}

function freshShip() {
  return {
    x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false,
  };
}

export function logEntry(world, text) {
  world.log.push({ time: world.time, text });
  if (world.log.length > 40) world.log.shift();
}

export function nearestSite(world, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const site of world.sites) {
    if (site.surveyed) continue;
    const distance = Math.hypot(site.x - world.ship.x, site.y - world.ship.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = site;
    }
  }
  return best;
}

/** The comet's position on its slow loop around the star. */
export function cometPosition(world) {
  const a = 1750;
  const b = 1250;
  return {
    x: STAR.x + Math.cos(world.cometAngle) * a,
    y: STAR.y + Math.sin(world.cometAngle) * b,
  };
}

function finishSurvey(world, site) {
  site.surveyed = true;
  world.discoveries += 1;
  world.score += SURVEY_SCORE;
  for (const [key, amount] of Object.entries(site.yield)) {
    world.resources[key] += amount;
    world.score += amount;
  }
  const gains = Object.entries(site.yield)
    .map(([key, amount]) => `+${amount} ${key === 'helium' ? 'He-3' : key}`)
    .join(', ');
  logEntry(world, `SURVEYED ${site.name} — ${site.blurb}. ${gains}.`);
  world.scanPulse = { x: site.x, y: site.y, t: 0 };
  world.survey = null;
  if (world.discoveries >= WIN_DISCOVERIES) {
    world.over = 'complete';
    logEntry(world, 'SURVEY COMPLETE — the Ember Reach is charted.');
    return EVENT_DISCOVER | EVENT_OVER;
  }
  return EVENT_DISCOVER;
}

/**
 * Advance the world one fixed step. `input` is { thrustX, thrustY, scan, waypoint }.
 * Returns an event bitmask.
 */
export function stepWorld(world, dt, input) {
  if (world.over) return EVENT_NONE;
  let events = EVENT_NONE;
  world.time += dt;
  const ship = world.ship;

  // --- thrust: acceleration with drag, fuel burn, and a heading that follows motion ---
  const thrustLength = Math.hypot(input.thrustX, input.thrustY);
  ship.thrusting = false;
  if (thrustLength > 0.01 && ship.fuel > 0) {
    const nx = input.thrustX / thrustLength;
    const ny = input.thrustY / thrustLength;
    ship.vx += nx * SHIP.thrust * dt;
    ship.vy += ny * SHIP.thrust * dt;
    ship.angle = Math.atan2(ny, nx);
    ship.fuel = Math.max(0, ship.fuel - SHIP.burnPerSecond * dt);
    ship.thrusting = true;
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 60) { ship.x = 60; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD.width - 60) { ship.x = WORLD.width - 60; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD.height - 60) { ship.y = WORLD.height - 60; ship.vy = -Math.abs(ship.vy) * 0.4; }

  // --- solar scoop: refuel slowly near the star ---
  const starDistance = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
  if (starDistance < STAR.scoopRange) {
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 14 * dt);
  }

  // --- low fuel warning, once per dip ---
  if (ship.fuel < 20 && !world.fuelLowWarned) {
    world.fuelLowWarned = true;
    logEntry(world, 'Fuel low — scoop at the star or grab a fuel cache.');
    events |= EVENT_FUEL_LOW;
  } else if (ship.fuel > 40) {
    world.fuelLowWarned = false;
  }

  // --- the comet drifts on its loop; the comet site follows it ---
  world.cometAngle += (dt * Math.PI * 2) / 420;
  const comet = world.sites.find((site) => site.id === 'comet');
  const cometPos = cometPosition(world);
  comet.x = cometPos.x;
  comet.y = cometPos.y;

  // --- asteroids orbit and can dent the hull ---
  for (const rock of world.asteroids) {
    rock.orbitAngle += rock.orbitSpeed * dt;
    rock.angle += rock.spin * dt;
    rock.x = STAR.x + Math.cos(rock.orbitAngle) * rock.orbitRadius;
    rock.y = STAR.y + Math.sin(rock.orbitAngle) * rock.orbitRadius;
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const distance = Math.hypot(dx, dy);
    const minDistance = rock.radius + SHIP.radius;
    if (distance < minDistance && distance > 0.01) {
      const nx = dx / distance;
      const ny = dy / distance;
      ship.x = rock.x + nx * minDistance;
      ship.y = rock.y + ny * minDistance;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.7 * into * nx;
        ship.vy -= 1.7 * into * ny;
      }
      ship.hull = Math.max(0, ship.hull - 12);
      logEntry(world, `Hull hit — asteroid impact. Hull ${Math.round(ship.hull)}%.`);
      events |= EVENT_HIT;
      if (ship.hull <= 0) {
        world.over = 'wrecked';
        logEntry(world, 'Hull breached. The Kestrel is lost.');
        return events | EVENT_OVER;
      }
    }
  }

  // --- fuel caches: fly over one to refill ---
  for (const cache of world.caches) {
    if (cache.taken) continue;
    if (Math.hypot(ship.x - cache.x, ship.y - cache.y) < 46) {
      cache.taken = true;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 45);
      logEntry(world, 'Fuel cache recovered. +45 fuel.');
      events |= EVENT_CACHE;
    }
  }

  // --- survey: once started, it runs while the ship stays in range ---
  if (world.survey) {
    const site = world.survey.site;
    const distance = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (distance > SHIP.surveyRange + 30) {
      world.survey = null;
      logEntry(world, `Survey of ${site.name} interrupted.`);
    } else {
      world.survey.progress += dt / SHIP.surveySeconds;
      if (world.survey.progress >= 1) events |= finishSurvey(world, site);
    }
  } else if (input.scan && ship.fuel > 0) {
    const site = nearestSite(world, SHIP.surveyRange);
    if (site) {
      ship.fuel = Math.max(0, ship.fuel - SHIP.scanCost);
      world.survey = { site, progress: 0 };
      events |= EVENT_SURVEY_START;
    } else {
      world.scanPulse = { x: ship.x, y: ship.y, t: 0 };
    }
  }

  // --- scan pulse fades ---
  if (world.scanPulse) {
    world.scanPulse.t += dt;
    if (world.scanPulse.t > 1.2) world.scanPulse = null;
  }

  // --- stranded: out of fuel, barely moving, far from any refuel ---
  if (ship.fuel <= 0 && speed < 12 && starDistance > STAR.scoopRange
    && !world.caches.some((cache) => !cache.taken && Math.hypot(ship.x - cache.x, ship.y - cache.y) < 200)) {
    world.over = 'stranded';
    logEntry(world, 'Out of fuel, adrift. The survey ends here.');
    return events | EVENT_OVER;
  }

  return events;
}

/** Reset the world in place for a fresh run with the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.random);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

export { STEP };
