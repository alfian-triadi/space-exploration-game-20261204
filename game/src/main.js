// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
// Clicking sets an autopilot waypoint; the ship steers to it until the player thrusts.
//
// ?seed=N fixes the starfield and the asteroid belt. ?shot=start|play|discover|survey
// (with &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, SHIP, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld, EVENT_CACHE, EVENT_DISCOVER, EVENT_HIT, EVENT_OVER, nearestSite } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, true);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    worldReset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all 8 sites of the Ember Reach.');
  }

  function worldReset() {
    // Fresh world, same seed: the system is the same every run.
    const fresh = createWorld(createRandom(seed));
    for (const key of Object.keys(fresh)) world[key] = fresh[key];
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
    if (world.over === 'complete') audio.win();
    announce(world.over === 'complete'
      ? `Survey complete. Score ${world.score}.`
      : `Game over. Score ${world.score}. Best ${best}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_DISCOVER) audio.discover();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_CACHE) audio.cache();
    if (events & EVENT_OVER) endGame();
  }

  /** Thrust from keys, or from the autopilot when a waypoint is set and no key is held. */
  function readThrust() {
    const keys = input.direction();
    if (keys.x !== 0 || keys.y !== 0) {
      world.waypoint = null;
      return keys;
    }
    if (!world.waypoint) return { x: 0, y: 0 };
    const ship = world.ship;
    const dx = world.waypoint.x - ship.x;
    const dy = world.waypoint.y - ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 36) {
      world.waypoint = null;
      return { x: 0, y: 0 };
    }
    const desiredSpeed = Math.min(SHIP.maxSpeed * 0.85, 50 + distance * 0.3);
    const desiredVx = (dx / distance) * desiredSpeed;
    const desiredVy = (dy / distance) * desiredSpeed;
    const ax = desiredVx - ship.vx;
    const ay = desiredVy - ship.vy;
    const length = Math.hypot(ax, ay);
    if (length < 8) return { x: 0, y: 0 };
    return { x: ax / length, y: ay / length };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopThrust();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    const click = input.takeClick();
    if (click && screen === SCREEN_PLAY) {
      audio.unlock();
      const rect = canvas.getBoundingClientRect();
      const viewWidth = rect.width;
      const viewHeight = rect.height;
      const camX = Math.min(Math.max(world.ship.x - viewWidth / 2, 0), 6000 - viewWidth);
      const camY = Math.min(Math.max(world.ship.y - viewHeight / 2, 0), 6000 - viewHeight);
      world.waypoint = { x: camX + click.x, y: camY + click.y };
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title drifts: asteroids orbit, the comet loops, the starfield twinkles.
      stepWorld(world, STEP, { thrustX: 0, thrustY: 0, scan: false, waypoint: null });
      return;
    }
    const thrust = readThrust();
    const events = stepWorld(world, STEP, {
      thrustX: thrust.x,
      thrustY: thrust.y,
      scan: input.scanHeld(),
      waypoint: world.waypoint,
    });
    if (world.ship.thrusting) audio.startThrust();
    else audio.stopThrust();
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      audio.stopThrust();
    }
    renderer.draw(world, screen, best, audio.isMuted());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starfall Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
