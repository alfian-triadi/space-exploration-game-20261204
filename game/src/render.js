// Everything on screen: the starfield and the system, the ship, the HUD (fuel, hull,
// resources, discoveries, clock, log, minimap) and the title / pause / end screens.
// All art is drawn with canvas primitives; the game ships no image files.
import { RESOURCE_LABELS, SHIP, STAR, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = "'Courier New', ui-monospace, monospace";

/** Deterministic surface marks for a site, from its index: same marks every run. */
function surfaceMarks(index, count) {
  const marks = [];
  let seed = (index + 1) * 2654435761;
  for (let i = 0; i < count; i += 1) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const a = (seed / 4294967296) * Math.PI * 2;
    seed = (seed * 1103515245 + 12345) >>> 0;
    const r = (seed / 4294967296) * 0.62;
    seed = (seed * 1103515245 + 12345) >>> 0;
    const size = 0.08 + (seed / 4294967296) * 0.16;
    marks.push({ a, r, size });
  }
  return marks;
}

function formatClock(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function cameraFor(world, width, height) {
    const x = Math.min(Math.max(world.ship.x - width / 2, 0), WORLD.width - width);
    const y = Math.min(Math.max(world.ship.y - height / 2, 0), WORLD.height - height);
    return { x, y };
  }

  function drawStarfield(world, camera, width, height) {
    const gradient = ctx.createRadialGradient(
      width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * 0.7,
    );
    gradient.addColorStop(0, '#0a1226');
    gradient.addColorStop(1, '#04060d');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    for (const star of world.stars) {
      const sx = ((star.x - camera.x * star.layer) % WORLD.width + WORLD.width) % WORLD.width;
      const sy = ((star.y - camera.y * star.layer) % WORLD.height + WORLD.height) % WORLD.height;
      if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(world.time * 1.5 + star.twinkle);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.size > 1.6 ? '#cfe4ff' : '#8fa8c8';
      ctx.fillRect(sx, sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(camera) {
    const sx = STAR.x - camera.x;
    const sy = STAR.y - camera.y;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, STAR.radius * 2.4);
    glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
    glow.addColorStop(0.35, 'rgba(255, 170, 60, 0.22)');
    glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, STAR.radius * 2.4, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(sx - 40, sy - 40, 10, sx, sy, STAR.radius);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.6, '#ffb347');
    body.addColorStop(1, '#e07b1f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, STAR.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 140, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, STAR.scoopRange, 0, Math.PI * 2);
    ctx.setLineDash([6, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 220, 140, 0.9)';
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('SOLARA — solar scoop zone', sx, sy + STAR.scoopRange + 18);
  }

  function drawPlanet(site, index, camera) {
    const sx = site.x - camera.x;
    const sy = site.y - camera.y;
    const body = ctx.createRadialGradient(sx - site.radius * 0.35, sy - site.radius * 0.35, 4, sx, sy, site.radius);
    body.addColorStop(0, site.color);
    body.addColorStop(1, site.detail);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface bands and craters, fixed per site so it reads as one place.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (const mark of surfaceMarks(index, 5)) {
      const mx = sx + Math.cos(mark.a) * site.radius * mark.r;
      const my = sy + Math.sin(mark.a) * site.radius * mark.r;
      ctx.beginPath();
      ctx.arc(mx, my, site.radius * mark.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius * 0.62, 0.4, 2.4);
    ctx.stroke();
    // Ring for surveyed sites, pulsing marker for unsurveyed ones.
    if (site.surveyed) {
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7dffb0';
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('✓ SURVEYED', sx, sy - site.radius - 18);
    } else {
      const pulse = 1 + 0.12 * Math.sin(worldTime * 3);
      ctx.strokeStyle = 'rgba(255, 214, 110, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, (site.radius + 12) * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(site.name.toUpperCase(), sx, sy + site.radius + 22);
    ctx.fillStyle = 'rgba(232, 241, 255, 0.65)';
    ctx.font = `12px ${FONT}`;
    ctx.fillText(site.blurb, sx, sy + site.radius + 40);
  }

  function drawStation(site, camera) {
    const sx = site.x - camera.x;
    const sy = site.y - camera.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(0.5);
    ctx.fillStyle = '#3a4152';
    ctx.fillRect(-34, -10, 68, 20);
    ctx.fillStyle = '#e8c85a';
    ctx.fillRect(-12, -16, 24, 32);
    ctx.fillStyle = '#20242e';
    ctx.fillRect(-46, -4, 12, 8);
    ctx.fillRect(34, -4, 12, 8);
    ctx.restore();
    const blink = Math.sin(worldTime * 4) > 0;
    ctx.fillStyle = blink ? '#ff5a4e' : '#7a1f18';
    ctx.beginPath();
    ctx.arc(sx + 20, sy - 18, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (site.surveyed) {
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 58, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(site.name.toUpperCase(), sx, sy + 74);
    ctx.fillStyle = 'rgba(232, 241, 255, 0.65)';
    ctx.font = `12px ${FONT}`;
    ctx.fillText(site.blurb, sx, sy + 92);
  }

  function drawComet(site, camera) {
    const sx = site.x - camera.x;
    const sy = site.y - camera.y;
    const tail = ctx.createLinearGradient(sx, sy, sx - 110, sy - 60);
    tail.addColorStop(0, 'rgba(216, 228, 234, 0.5)');
    tail.addColorStop(1, 'rgba(216, 228, 234, 0)');
    ctx.strokeStyle = tail;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 110, sy - 60);
    ctx.stroke();
    ctx.fillStyle = '#eef6fa';
    ctx.beginPath();
    ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9fb4c0';
    ctx.beginPath();
    ctx.arc(sx - 8, sy - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    if (site.surveyed) {
      ctx.strokeStyle = '#7dffb0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(site.name.toUpperCase(), sx, sy + site.radius + 22);
  }

  function drawAsteroids(world, camera) {
    ctx.fillStyle = '#6d6a63';
    ctx.strokeStyle = '#3f3d38';
    ctx.lineWidth = 1.5;
    for (const rock of world.asteroids) {
      const sx = rock.x - camera.x;
      const sy = rock.y - camera.y;
      if (sx < -50 || sx > canvas.width + 50 || sy < -50 || sy > canvas.height + 50) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rock.angle);
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        const r = rock.radius * rock.crags[i % 4];
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCaches(world, camera) {
    for (const cache of world.caches) {
      if (cache.taken) continue;
      const sx = cache.x - camera.x;
      const sy = cache.y - camera.y;
      const bob = Math.sin(worldTime * 2 + cache.x) * 4;
      ctx.fillStyle = '#20242e';
      ctx.strokeStyle = '#ffd66e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy + bob, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd66e';
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('F', sx, sy + bob + 5);
      ctx.fillStyle = 'rgba(255, 214, 110, 0.85)';
      ctx.font = `11px ${FONT}`;
      ctx.fillText('FUEL CACHE', sx, sy + bob + 32);
    }
  }

  function drawShip(world, camera) {
    const ship = world.ship;
    const sx = ship.x - camera.x;
    const sy = ship.y - camera.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flame = 16 + Math.random() * 10;
      const gradient = ctx.createLinearGradient(0, 12, 0, 12 + flame);
      gradient.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      gradient.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flame);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    // The Kestrel: a dart silhouette with a cyan canopy, readable at a glance.
    ctx.fillStyle = '#dfe8f2';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 12);
    ctx.lineTo(5, 8);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#37c8e8';
    ctx.beginPath();
    ctx.arc(0, -4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(55, 200, 232, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, SHIP.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Survey progress ring while a survey runs.
    if (world.survey) {
      const site = world.survey.site;
      ctx.fillStyle = '#0a1226';
      ctx.fillRect(sx - 90, sy - 64, 180, 26);
      ctx.strokeStyle = '#37c8e8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx - 90, sy - 64, 180, 26);
      ctx.fillStyle = '#37c8e8';
      ctx.fillRect(sx - 88, sy - 62, 176 * Math.min(1, world.survey.progress), 22);
      ctx.fillStyle = '#e8f1ff';
      ctx.font = `bold 12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`SURVEYING ${site.name.toUpperCase()} ${Math.round(world.survey.progress * 100)}%`, sx, sy - 70);
    }
    // Scan pulse.
    if (world.scanPulse) {
      const t = world.scanPulse.t;
      const px = world.scanPulse.x - camera.x;
      const py = world.scanPulse.y - camera.y;
      ctx.strokeStyle = `rgba(55, 200, 232, ${Math.max(0, 0.9 - t)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 20 + t * 320, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawWaypoint(world, camera) {
    if (!world.waypoint) return;
    const wx = world.waypoint.x - camera.x;
    const wy = world.waypoint.y - camera.y;
    ctx.strokeStyle = 'rgba(125, 255, 176, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(world.ship.x - camera.x, world.ship.y - camera.y);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(wx, wy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - 14, wy);
    ctx.lineTo(wx + 14, wy);
    ctx.moveTo(wx, wy - 14);
    ctx.lineTo(wx, wy + 14);
    ctx.stroke();
  }

  function panel(x, y, width, height) {
    ctx.fillStyle = 'rgba(7, 12, 24, 0.78)';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = 'rgba(55, 200, 232, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, width, height);
  }

  function bar(x, y, width, value, max, color, label) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, width, 12);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width * Math.max(0, Math.min(1, value / max)), 12);
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 5);
  }

  function drawHud(world, width, height, muted) {
    const ship = world.ship;
    panel(14, 14, 320, 132);
    ctx.textAlign = 'left';
    bar(28, 52, 292, ship.fuel, SHIP.fuelMax, ship.fuel < 20 ? '#ff5a4e' : '#ffd66e', `FUEL ${Math.round(ship.fuel)}`);
    bar(28, 88, 292, ship.hull, SHIP.hullMax, ship.hull < 35 ? '#ff5a4e' : '#7dffb0', `HULL ${Math.round(ship.hull)}`);
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(`SSV KESTREL`, 28, 34);
    ctx.fillStyle = 'rgba(232, 241, 255, 0.7)';
    ctx.font = `12px ${FONT}`;
    ctx.fillText(`SITES ${world.discoveries}/${world.sites.length}   TIME ${formatClock(world.time)}   SCORE ${world.score}`, 28, 126);

    panel(14, 158, 320, 108);
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('CARGO', 28, 178);
    ctx.font = `13px ${FONT}`;
    let rowY = 200;
    for (const [key, label] of Object.entries(RESOURCE_LABELS)) {
      ctx.fillStyle = 'rgba(232, 241, 255, 0.85)';
      ctx.fillText(label, 28, rowY);
      ctx.textAlign = 'right';
      ctx.fillText(String(world.resources[key]), 320, rowY);
      ctx.textAlign = 'left';
      rowY += 20;
    }

    // Discovery log, bottom-left.
    const entries = world.log.slice(-5);
    const logHeight = 30 + entries.length * 19;
    panel(14, height - 14 - logHeight, 660, logHeight);
    ctx.fillStyle = '#37c8e8';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('DISCOVERY LOG', 28, height - 14 - logHeight + 18);
    ctx.font = `13px ${FONT}`;
    entries.forEach((entry, index) => {
      ctx.fillStyle = index === entries.length - 1 ? '#e8f1ff' : 'rgba(232, 241, 255, 0.6)';
      ctx.fillText(`[${formatClock(entry.time)}] ${entry.text}`, 28, height - 14 - logHeight + 40 + index * 19);
    });

    // Minimap, top-right.
    const mapSize = 168;
    const mapX = width - 14 - mapSize;
    const mapY = 14;
    panel(mapX - 6, mapY - 6, mapSize + 12, mapSize + 12);
    const scale = mapSize / WORLD.width;
    ctx.fillStyle = '#04060d';
    ctx.fillRect(mapX, mapY, mapSize, mapSize);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(mapX + STAR.x * scale, mapY + STAR.y * scale, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const site of world.sites) {
      ctx.fillStyle = site.surveyed ? '#7dffb0' : site.color;
      ctx.beginPath();
      ctx.arc(mapX + site.x * scale, mapY + site.y * scale, site.surveyed ? 3 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd66e';
    for (const cache of world.caches) {
      if (!cache.taken) ctx.fillRect(mapX + cache.x * scale - 2, mapY + cache.y * scale - 2, 4, 4);
    }
    ctx.fillStyle = '#ffffff';
    const shipAngle = world.ship.angle;
    ctx.save();
    ctx.translate(mapX + world.ship.x * scale, mapY + world.ship.y * scale);
    ctx.rotate(shipAngle + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(232, 241, 255, 0.7)';
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('EMBER REACH', mapX + mapSize / 2, mapY + mapSize + 24);

    // Context hint, top-centre (the log owns the bottom-left).
    const nearest = world.sites.find((site) => !site.surveyed
      && Math.hypot(site.x - ship.x, site.y - ship.y) < SHIP.surveyRange);
    let hint = 'WASD / ARROWS thrust  ·  SPACE scan  ·  CLICK set course  ·  P pause  ·  M mute';
    if (world.survey) hint = `Surveying ${world.survey.site.name} — hold position…`;
    else if (nearest) hint = `SPACE — survey ${nearest.name}  (+${Object.values(nearest.yield).reduce((a, b) => a + b, 0)} cargo)`;
    else if (world.waypoint) hint = 'Autopilot en route — click anywhere to change course';
    ctx.font = `13px ${FONT}`;
    const hintWidth = ctx.measureText(hint).width;
    panel(width / 2 - hintWidth / 2 - 14, 14, hintWidth + 28, 26);
    ctx.fillStyle = '#e8f1ff';
    ctx.textAlign = 'center';
    ctx.fillText(hint, width / 2, 32);
    if (muted) {
      ctx.fillStyle = 'rgba(232, 241, 255, 0.6)';
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText('MUTED (M)', width - 20, height - 48);
    }
  }

  function overlay(width, height) {
    ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
    ctx.fillRect(0, 0, width, height);
  }

  function centredPanel(width, height, panelWidth, panelHeight) {
    const x = (width - panelWidth) / 2;
    const y = (height - panelHeight) / 2;
    panel(x, y, panelWidth, panelHeight);
    return { x, y };
  }

  function drawTitle(world, width, height, best) {
    overlay(width, height);
    const { x, y } = centredPanel(width, height, 640, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd66e';
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText('STARFALL SURVEY', width / 2, y + 78);
    ctx.fillStyle = '#37c8e8';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('CHART THE EMBER REACH', width / 2, y + 112);
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Pilot the survey ship SSV Kestrel across a living star system.', width / 2, y + 158);
    ctx.fillText('Survey all 8 sites — planets, a derelict station, a comet —', width / 2, y + 182);
    ctx.fillText('before your fuel runs dry. Asteroids dent the hull.', width / 2, y + 206);
    ctx.fillStyle = 'rgba(232, 241, 255, 0.75)';
    ctx.font = `14px ${FONT}`;
    ctx.fillText('WASD / ARROWS — thrust      SPACE — scan & survey', width / 2, y + 252);
    ctx.fillText('CLICK — set autopilot course      P — pause      M — mute', width / 2, y + 276);
    ctx.fillText('Scoop fuel near the star Solara. Grab fuel caches on the way.', width / 2, y + 300);
    ctx.fillStyle = '#7dffb0';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', width / 2, y + 348);
    if (best > 0) {
      ctx.fillStyle = 'rgba(232, 241, 255, 0.7)';
      ctx.font = `13px ${FONT}`;
      ctx.fillText(`Best score: ${best}`, width / 2, y + 384);
    }
  }

  function drawPaused(width, height) {
    overlay(width, height);
    const { y } = centredPanel(width, height, 420, 170);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText('PAUSED', width / 2, y + 70);
    ctx.fillStyle = 'rgba(232, 241, 255, 0.75)';
    ctx.font = `15px ${FONT}`;
    ctx.fillText('P or ESC to resume', width / 2, y + 112);
  }

  function drawOver(world, width, height, best) {
    overlay(width, height);
    const complete = world.over === 'complete';
    const { y } = centredPanel(width, height, 700, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = complete ? '#7dffb0' : '#ff5a4e';
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText(complete ? 'SURVEY COMPLETE' : world.over === 'stranded' ? 'ADRIFT — OUT OF FUEL' : 'HULL BREACHED', width / 2, y + 70);
    ctx.fillStyle = '#e8f1ff';
    ctx.font = `16px ${FONT}`;
    if (complete) {
      ctx.fillText('The Ember Reach is charted.', width / 2, y + 112);
      ctx.fillText('Every site surveyed, every find logged.', width / 2, y + 138);
    } else if (world.over === 'stranded') {
      ctx.fillText('The Kestrel drifts in the dark, tanks dry, the survey unfinished.', width / 2, y + 112);
    } else {
      ctx.fillText('An asteroid tore the Kestrel apart. The survey ends here.', width / 2, y + 112);
    }
    ctx.fillStyle = 'rgba(232, 241, 255, 0.85)';
    ctx.font = `15px ${FONT}`;
    const cargo = Object.entries(world.resources)
      .map(([key, amount]) => `${RESOURCE_LABELS[key]} ${amount}`).join('   ');
    ctx.fillText(`Sites surveyed: ${world.discoveries} / ${world.sites.length}`, width / 2, y + 182);
    ctx.fillText(cargo, width / 2, y + 210);
    ctx.fillText(`Time ${formatClock(world.time)}`, width / 2, y + 238);
    ctx.fillStyle = '#ffd66e';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`SCORE ${world.score}`, width / 2, y + 282);
    if (best > 0) {
      ctx.fillStyle = 'rgba(232, 241, 255, 0.7)';
      ctx.font = `13px ${FONT}`;
      ctx.fillText(`Best score: ${best}`, width / 2, y + 312);
    }
    ctx.fillStyle = '#7dffb0';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', width / 2, y + 356);
  }

  let worldTime = 0;

  return {
    resize,
    draw(world, screen, best, muted) {
      worldTime = world.time;
      resize();
      const width = canvas.getBoundingClientRect().width;
      const height = canvas.getBoundingClientRect().height;
      const camera = cameraFor(world, width, height);
      drawStarfield(world, camera, width, height);
      drawStar(camera);
      world.sites.forEach((site, index) => {
        if (site.kind === 'planet') drawPlanet(site, index, camera);
        else if (site.kind === 'station') drawStation(site, camera);
        else drawComet(site, camera);
      });
      drawAsteroids(world, camera);
      drawCaches(world, camera);
      drawWaypoint(world, camera);
      drawShip(world, camera);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(world, width, height, muted);
      if (screen === SCREEN_TITLE) drawTitle(world, width, height, best);
      else if (screen === SCREEN_PAUSED) drawPaused(width, height);
      else if (screen === SCREEN_OVER) drawOver(world, width, height, best);
    },
  };
}
