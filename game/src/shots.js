// The screenshot scenes behind ?shot=start|play|discover|survey. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (thrust toward the
// nearest unsurveyed site, refuel at the star when low, scan when in range), so every
// frame is what a real game looks like and the same seed always gives the same frame.
import { SHIP, STAR, STEP } from './config.js';
import { nearestSite, resetWorld, stepWorld, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const DISCOVER_LIMIT_SECONDS = 180;
const SURVEY_LIMIT_SECONDS = 900;

/** Steer toward `target` with a simple proportional controller, braking near it. */
function steerToward(world, target) {
  const ship = world.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 30) return { x: 0, y: 0 };
  const desiredSpeed = Math.min(SHIP.maxSpeed * 0.9, 60 + distance * 0.35);
  const desiredVx = (dx / distance) * desiredSpeed;
  const desiredVy = (dy / distance) * desiredSpeed;
  const ax = desiredVx - ship.vx;
  const ay = desiredVy - ship.vy;
  const length = Math.hypot(ax, ay);
  if (length < 8) return { x: 0, y: 0 };
  return { x: ax / length, y: ay / length };
}

/** The autopilot's input for one step: refuel, then chase the nearest unsurveyed site. */
function autopilot(world) {
  const ship = world.ship;
  const starDistance = Math.hypot(ship.x - STAR.x, ship.y - STAR.y);
  let target;
  if (ship.fuel < 28 && starDistance > STAR.scoopRange * 0.55) {
    target = { x: STAR.x, y: STAR.y - STAR.scoopRange * 0.5 };
  } else if (ship.fuel < 28) {
    target = { x: STAR.x, y: STAR.y };
    return { thrustX: 0, thrustY: 0, scan: false, waypoint: null };
  } else {
    const site = nearestSite(world, Infinity);
    if (!site) return { thrustX: 0, thrustY: 0, scan: false, waypoint: null };
    target = site;
  }
  const thrust = steerToward(world, target);
  const site = nearestSite(world, SHIP.surveyRange);
  return { thrustX: thrust.x, thrustY: thrust.y, scan: Boolean(site), waypoint: null };
}

/** Run the autopilot for up to `limitSeconds`, stopping early when `done(world)` is true. */
function simulate(world, limitSeconds, done) {
  for (let index = 0; index < limitSeconds / STEP; index += 1) {
    const events = stepWorld(world, STEP, autopilot(world));
    if (events & EVENT_OVER) break;
    if (done && done(world)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Unknown names stage the title.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'discover') {
    simulate(world, DISCOVER_LIMIT_SECONDS, (state) => state.discoveries >= 2);
    // Settle a moment after the discovery so the log and the scan ring read clearly.
    for (let index = 0; index < 45; index += 1) stepWorld(world, STEP, { thrustX: 0, thrustY: 0, scan: false, waypoint: null });
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'survey') {
    simulate(world, SURVEY_LIMIT_SECONDS, (state) => state.over === 'complete');
    return { screen: SCREEN_OVER, best: world.score };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) {
    stepWorld(world, STEP, { thrustX: 0, thrustY: 0, scan: false, waypoint: null });
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
