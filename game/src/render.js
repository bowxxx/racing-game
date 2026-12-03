// render.js — all canvas drawing: circuit, cars, effects, HUD, menus and results.

import { drawCar, PLAYER_CARS } from './cars.js';
import { formatTime, playerPosition } from './race.js';
import { pointAt, TRACKS } from './track.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

function pathSamples(ctx, track) {
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
}

function drawGround(ctx, track, cam) {
  const th = track.theme;
  const vw = VIEW_W / cam.zoom;
  const vh = VIEW_H / cam.zoom;
  const x0 = cam.x - vw / 2 - 80;
  const y0 = cam.y - vh / 2 - 80;
  const grad = ctx.createLinearGradient(x0, y0, x0 + vw, y0 + vh);
  grad.addColorStop(0, th.ground);
  grad.addColorStop(1, th.ground2);
  ctx.fillStyle = grad;
  ctx.fillRect(x0, y0, vw + 160, vh + 160);
  // mowing stripes / desert bands, aligned to the world
  ctx.save();
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = '#ffffff';
  const band = 150;
  const start = Math.floor(x0 / band) * band;
  for (let x = start; x < x0 + vw + band; x += band * 2) {
    ctx.fillRect(x, y0, band, vh + 160);
  }
  ctx.restore();
  // a lagoon / salt pan / harbour basin tucked inside the circuit
  const b = track.bounds;
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  ctx.fillStyle = th.water;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(cx - 120, cy + 40, 330, 190, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx - 190, cy - 10, 210, 92, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawDecor(ctx, track, cam, time) {
  const th = track.theme;
  const vw = VIEW_W / cam.zoom + 220;
  const vh = VIEW_H / cam.zoom + 220;
  for (const d of track.decor) {
    if (Math.abs(d.x - cam.x) > vw / 2 || Math.abs(d.y - cam.y) > vh / 2) continue;
    if (th.decor === 'lamps') {
      const glow = ctx.createRadialGradient(d.x, d.y, 2, d.x, d.y, d.r * 1.7);
      glow.addColorStop(0, 'rgba(120,225,255,0.32)');
      glow.addColorStop(1, 'rgba(120,225,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = d.kind > 0.5 ? '#37e0ff' : '#ff3d81';
      ctx.beginPath(); ctx.arc(d.x, d.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(10,14,28,0.8)';
      ctx.fillRect(d.x - 2, d.y, 4, 16);
    } else if (th.decor === 'cacti' && d.kind > 0.45) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(d.x + 7, d.y + 9, d.r * 0.8, d.r * 0.34, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3f7d3a';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.x, d.y + d.r * 0.7);
      ctx.lineTo(d.x, d.y - d.r * 0.7);
      ctx.moveTo(d.x, d.y - d.r * 0.15);
      ctx.lineTo(d.x - d.r * 0.55, d.y - d.r * 0.15);
      ctx.lineTo(d.x - d.r * 0.55, d.y - d.r * 0.55);
      ctx.moveTo(d.x, d.y + d.r * 0.1);
      ctx.lineTo(d.x + d.r * 0.55, d.y + d.r * 0.1);
      ctx.lineTo(d.x + d.r * 0.55, d.y - d.r * 0.35);
      ctx.stroke();
    } else {
      // tree / palm canopy with a trunk shadow
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.ellipse(d.x + 8, d.y + 11, d.r, d.r * 0.42, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.tree;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = th.treeTop;
      ctx.beginPath(); ctx.arc(d.x - d.r * 0.24, d.y - d.r * 0.26, d.r * 0.68, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(d.x - d.r * 0.4, d.y - d.r * 0.45, d.r * 0.3, 0, Math.PI * 2); ctx.fill();
    }
  }
  void time;
}

function drawTrackSurface(ctx, track) {
  const th = track.theme;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // run-off apron
  pathSamples(ctx, track);
  ctx.strokeStyle = th.sand;
  ctx.lineWidth = track.width + 54;
  ctx.stroke();
  // red/white kerbs
  pathSamples(ctx, track);
  ctx.strokeStyle = th.kerbA;
  ctx.lineWidth = track.width + 26;
  ctx.stroke();
  pathSamples(ctx, track);
  ctx.strokeStyle = th.kerbB;
  ctx.lineWidth = track.width + 26;
  ctx.setLineDash([52, 52]);
  ctx.stroke();
  ctx.setLineDash([]);
  // asphalt
  pathSamples(ctx, track);
  ctx.strokeStyle = th.asphalt;
  ctx.lineWidth = track.width;
  ctx.stroke();
  // subtle racing-line sheen
  pathSamples(ctx, track);
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = track.width * 0.52;
  ctx.stroke();
  // edge lines
  for (const side of [-1, 1]) {
    ctx.beginPath();
    track.samples.forEach((p, i) => {
      const nx = Math.cos(p.angle + Math.PI / 2) * side * (track.width / 2 - 5);
      const ny = Math.sin(p.angle + Math.PI / 2) * side * (track.width / 2 - 5);
      if (i === 0) ctx.moveTo(p.x + nx, p.y + ny);
      else ctx.lineTo(p.x + nx, p.y + ny);
    });
    ctx.closePath();
    ctx.strokeStyle = th.asphaltEdge;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.85;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // centre dashes
  pathSamples(ctx, track);
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 4;
  ctx.setLineDash([30, 42]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStartFinish(ctx, track) {
  const start = pointAt(track, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const half = track.width / 2;
  const cell = 15;
  for (let row = 0; row < 2; row++) {
    for (let y = -half, i = 0; y < half; y += cell, i++) {
      ctx.fillStyle = (i + row) % 2 ? '#111318' : '#ffffff';
      ctx.fillRect(-cell + row * cell, y, cell, Math.min(cell, half - y));
    }
  }
  // grid slots behind the line
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    for (const side of [-1, 1]) {
      ctx.strokeRect(-44 - row * 52 - 27, side * 40 - 17, 54, 34);
    }
  }
  ctx.restore();
  // gantry banner over the line
  const nx = Math.cos(start.angle + Math.PI / 2);
  const ny = Math.sin(start.angle + Math.PI / 2);
  for (const side of [-1, 1]) {
    const gx = start.x + nx * (half + 34) * side;
    const gy = start.y + ny * (half + 34) * side;
    ctx.fillStyle = '#141824';
    ctx.beginPath(); ctx.arc(gx, gy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = track.theme.accent;
    ctx.beginPath(); ctx.arc(gx, gy, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function drawEffects(ctx, race) {
  for (const s of race.skids) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = `rgba(8,8,12,${Math.min(0.5, s.life * 0.14)})`;
    ctx.beginPath();
    ctx.ellipse(0, -11, 13, 3.4, 0, 0, Math.PI * 2);
    ctx.ellipse(0, 11, 13, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const p of race.particles) {
    ctx.fillStyle = p.dust
      ? `rgba(216,178,116,${Math.min(0.42, p.life)})`
      : `rgba(235,240,248,${Math.min(0.4, p.life * 0.8)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1.6 - p.life), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHeadlights(ctx, race) {
  if (race.track.theme.decor !== 'lamps') return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const car of race.cars) {
    const grad = ctx.createRadialGradient(car.x, car.y, 8, car.x + Math.cos(car.angle) * 130, car.y + Math.sin(car.angle) * 130, 145);
    grad.addColorStop(0, 'rgba(255,244,190,0.13)');
    grad.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y);
    ctx.arc(car.x, car.y, 155, car.angle - 0.3, car.angle + 0.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawWorld(ctx, state) {
  const { track, race, camera, time } = state;
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawGround(ctx, track, camera);
  drawDecor(ctx, track, camera, time);
  drawTrackSurface(ctx, track);
  drawStartFinish(ctx, track);
  if (race) {
    drawEffects(ctx, race);
    drawHeadlights(ctx, race);
    const sorted = [...race.cars].sort((a, b) => a.y - b.y);
    for (const car of sorted) {
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.angle);
      drawCar(ctx, car, time);
      ctx.restore();
      if (car.isPlayer && state.screen !== 'menu') {
        const bob = Math.sin(time * 5) * 3;
        ctx.fillStyle = '#ffd94d';
        ctx.beginPath();
        ctx.moveTo(car.x, car.y - 34 + bob);
        ctx.lineTo(car.x - 9, car.y - 47 + bob);
        ctx.lineTo(car.x + 9, car.y - 47 + bob);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h, fill = 'rgba(9,12,24,0.72)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawMinimap(ctx, state, x, y, w, h) {
  const { track, race } = state;
  panel(ctx, x, y, w, h, 'rgba(9,12,24,0.62)');
  const b = track.bounds;
  const scale = Math.min((w - 26) / (b.maxX - b.minX), (h - 26) / (b.maxY - b.minY));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + h / 2 - ((b.minY + b.maxY) / 2) * scale;
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    const px = ox + p.x * scale;
    const py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = track.theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  const start = pointAt(track, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + start.x * scale - 4, oy + start.y * scale - 4, 8, 8);
  if (race) {
    for (const car of race.cars) {
      ctx.fillStyle = car.isPlayer ? '#ffd94d' : car.def.body;
      ctx.beginPath();
      ctx.arc(ox + car.x * scale, oy + car.y * scale, car.isPlayer ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
}

function drawStandings(ctx, race, x, y) {
  panel(ctx, x, y, 196, 34 + race.standings.length * 23);
  text(ctx, 'STANDINGS', x + 14, y + 19, 13, '#9fb4d8');
  race.standings.forEach((car, i) => {
    const yy = y + 45 + i * 23;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,217,77,0.18)';
      ctx.fillRect(x + 6, yy - 10, 184, 20);
    }
    ctx.fillStyle = car.def.body;
    ctx.fillRect(x + 14, yy - 6, 12, 12);
    text(ctx, `${i + 1}. ${car.name}`, x + 34, yy, 14.5, car.isPlayer ? '#ffd94d' : '#eef3ff');
  });
}

export function drawHud(ctx, state) {
  const { race, track, time } = state;
  const player = race.player;
  const pos = playerPosition(race);

  // lap / position / timing, top-left
  panel(ctx, 22, 20, 252, 104);
  text(ctx, `LAP ${player.lap}/${track.laps}`, 40, 48, 31, '#ffffff');
  text(ctx, `POS ${pos}/8`, 40, 86, 24, '#ffd94d');
  text(ctx, formatTime(race.time), 258, 48, 22, '#cfe0ff', 'right', 700);
  text(ctx, `BEST ${formatTime(player.bestLap)}`, 258, 86, 16, '#9fb4d8', 'right', 700);
  text(ctx, track.name.toUpperCase(), 40, 112, 12.5, '#8fa5c8');

  drawMinimap(ctx, state, VIEW_W - 252, 20, 230, 168);
  drawStandings(ctx, race, 22, VIEW_H - 252);

  // speedometer + nitro, bottom-right
  const kmh = Math.round(Math.abs(player.speed) * 0.62);
  panel(ctx, VIEW_W - 262, VIEW_H - 150, 240, 128);
  text(ctx, String(kmh), VIEW_W - 128, VIEW_H - 102, 58, '#ffffff', 'right', 900);
  text(ctx, 'km/h', VIEW_W - 120, VIEW_H - 88, 16, '#9fb4d8', 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(VIEW_W - 240, VIEW_H - 52, 196, 14, 7); ctx.fill();
  const nitroGrad = ctx.createLinearGradient(VIEW_W - 240, 0, VIEW_W - 44, 0);
  nitroGrad.addColorStop(0, '#37e0ff');
  nitroGrad.addColorStop(1, '#7c3aed');
  ctx.fillStyle = nitroGrad;
  ctx.beginPath(); ctx.roundRect(VIEW_W - 240, VIEW_H - 52, 196 * (player.nitro / 100), 14, 7); ctx.fill();
  text(ctx, 'NITRO  SHIFT', VIEW_W - 240, VIEW_H - 66, 12, '#9fb4d8');
  if (player.driftCharge > 0.1) {
    text(ctx, 'DRIFT!', VIEW_W - 44, VIEW_H - 66, 15, '#ffd94d', 'right', 900);
  }

  // off-track warning + first-seconds controls
  if (player.offroad && Math.abs(player.speed) > 90) {
    text(ctx, 'OFF TRACK', VIEW_W / 2, 64, 25, '#ff7847', 'center', 900);
  }
  if (race.time < 7 && state.screen === 'race') {
    panel(ctx, VIEW_W / 2 - 330, VIEW_H - 58, 660, 40, 'rgba(9,12,24,0.55)');
    text(ctx, 'W drive · S brake · A D steer · SPACE drift · SHIFT nitro · P pause',
      VIEW_W / 2, VIEW_H - 38, 17, '#e8efff', 'center', 700);
  }

  // speed streaks at the frame edges
  const speedRatio = Math.abs(player.speed) / 560;
  if (speedRatio > 0.55) {
    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${(speedRatio - 0.55) * 0.5})`;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 22; i++) {
      const ang = (i / 22) * Math.PI * 2 + Math.sin(time * 3 + i) * 0.05;
      const r0 = 470 + ((i * 53) % 90);
      const r1 = r0 + 60 + speedRatio * 90;
      ctx.beginPath();
      ctx.moveTo(VIEW_W / 2 + Math.cos(ang) * r0 * 1.25, VIEW_H / 2 + Math.sin(ang) * r0 * 0.72);
      ctx.lineTo(VIEW_W / 2 + Math.cos(ang) * r1 * 1.25, VIEW_H / 2 + Math.sin(ang) * r1 * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  ctx.fillStyle = 'rgba(5,8,18,0.28)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 3; i++) {
    const lit = state.countdown <= 3 - i;
    ctx.fillStyle = lit ? '#ff3b47' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 72 + i * 72, 196, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  const label = state.countdown > 0 ? String(Math.max(1, n)) : 'GO!';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  text(ctx, label, VIEW_W / 2, 330, 138, label === 'GO!' ? '#5ee06e' : '#ffffff', 'center', 900);
  ctx.restore();
  text(ctx, `${state.track.name} · ${state.track.laps} laps · finish first`,
    VIEW_W / 2, 432, 25, '#e8efff', 'center', 700);
}

function miniTrack(ctx, track, x, y, w, h, color) {
  const b = track.bounds;
  const scale = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY));
  const ox = x + w / 2 - ((b.minX + b.maxX) / 2) * scale;
  const oy = y + h / 2 - ((b.minY + b.maxY) / 2) * scale;
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    const px = ox + p.x * scale;
    const py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

export function drawMenu(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 520, VIEW_H);
  grad.addColorStop(0, 'rgba(7,10,24,0.94)');
  grad.addColorStop(1, 'rgba(7,10,24,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 520, VIEW_H);
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(516, 0, 4, VIEW_H);

  text(ctx, 'VELVET', 48, 76, 64, '#ffffff', 'left', 900);
  text(ctx, 'APEX', 48, 140, 64, '#ffd94d', 'left', 900);
  text(ctx, 'GRAND PRIX RACING · 8 CARS · 3 LAPS', 50, 184, 16, '#9fb4d8');

  state.zones = [];
  text(ctx, 'CHOOSE YOUR CIRCUIT', 48, 226, 15, '#8fa5c8');
  state.tracks.forEach((track, i) => {
    const y = 248 + i * 92;
    const selected = i === state.trackIndex;
    ctx.fillStyle = selected ? 'rgba(255,217,77,0.16)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.roundRect(44, y, 432, 80, 12); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = selected ? 2.5 : 1.2;
    ctx.stroke();
    miniTrack(ctx, track, 58, y + 8, 112, 64, selected ? '#ffd94d' : '#cfe0ff');
    text(ctx, track.name, 190, y + 30, 24, '#ffffff');
    text(ctx, track.place, 190, y + 56, 15, '#9fb4d8', 'left', 600);
    state.zones.push({ id: `track-${i}`, x: 44, y, w: 432, h: 80 });
  });

  text(ctx, 'CHOOSE YOUR CAR', 48, 548, 15, '#8fa5c8');
  PLAYER_CARS.forEach((car, i) => {
    const x = 44 + i * 148;
    const selected = i === state.carIndex;
    ctx.fillStyle = selected ? 'rgba(255,217,77,0.16)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.roundRect(x, 566, 136, 74, 12); ctx.fill();
    ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = selected ? 2.5 : 1.2;
    ctx.stroke();
    ctx.save();
    ctx.translate(x + 68, 592);
    ctx.scale(0.92, 0.92);
    drawCar(ctx, { def: car, steerInput: 0, x: 0, braking: false, boosting: false }, 0);
    ctx.restore();
    text(ctx, car.name, x + 68, 626, 16, '#ffffff', 'center');
    state.zones.push({ id: `car-${i}`, x, y: 566, w: 136, h: 74 });
  });

  const pulse = 0.5 + Math.sin(state.time * 4) * 0.5;
  ctx.fillStyle = `rgb(${232 + pulse * 23},${57 + pulse * 30},${70})`;
  ctx.beginPath(); ctx.roundRect(620, VIEW_H - 104, 300, 64, 16); ctx.fill();
  text(ctx, 'START RACE  ▶', 770, VIEW_H - 72, 29, '#ffffff', 'center', 900);
  state.zones.push({ id: 'start', x: 620, y: VIEW_H - 104, w: 300, h: 64 });
  text(ctx, 'W drive · S brake · A D steer · SPACE drift · SHIFT nitro',
    770, VIEW_H - 24, 16, '#dbe7ff', 'center', 700);
  text(ctx, '1-3 track · A/D car · ENTER start · M mute',
    48, VIEW_H - 24, 14, '#7e93b8', 'left', 600);
}

export function drawFinish(ctx, state) {
  const race = state.race;
  const pos = playerPosition(race);
  ctx.fillStyle = 'rgba(5,8,18,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 300, 74, 600, 500, 'rgba(9,12,24,0.92)');
  const headline = pos === 1 ? '🏆 YOU WIN!' : `FINISHED ${pos}${pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th'}`;
  text(ctx, headline, VIEW_W / 2, 132, 52, pos === 1 ? '#ffd94d' : '#ffffff', 'center', 900);
  text(ctx, `${state.track.name} · your time ${formatTime(race.player.finishTime)} · best lap ${formatTime(race.player.bestLap)}`,
    VIEW_W / 2, 180, 19, '#cfe0ff', 'center', 700);
  race.standings.forEach((car, i) => {
    const y = 232 + i * 36;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,217,77,0.16)';
      ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 262, y - 16, 524, 32, 8); ctx.fill();
    }
    ctx.fillStyle = car.def.body;
    ctx.fillRect(VIEW_W / 2 - 244, y - 8, 16, 16);
    text(ctx, `${i + 1}.  ${car.name}`, VIEW_W / 2 - 214, y, 21,
      car.isPlayer ? '#ffd94d' : '#eef3ff');
    const gap = car.finished
      ? (i === 0 ? formatTime(car.finishTime) : `+${(car.finishTime - race.standings[0].finishTime).toFixed(1)}s`)
      : 'racing…';
    text(ctx, gap, VIEW_W / 2 + 244, y, 19, '#9fb4d8', 'right', 700);
  });
  state.zones = [
    { id: 'again', x: VIEW_W / 2 - 262, y: 500, w: 248, h: 52 },
    { id: 'menu', x: VIEW_W / 2 + 14, y: 500, w: 248, h: 52 },
  ];
  ctx.fillStyle = '#e33f4e';
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 262, 500, 248, 52, 13); ctx.fill();
  text(ctx, 'RACE AGAIN', VIEW_W / 2 - 138, 527, 22, '#ffffff', 'center', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 + 14, 500, 248, 52, 13); ctx.fill();
  text(ctx, 'CHANGE TRACK', VIEW_W / 2 + 138, 527, 22, '#ffffff', 'center', 900);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(5,8,18,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 24, 64, '#ffffff', 'center', 900);
  text(ctx, 'P or ESC to resume · R restart race', VIEW_W / 2, VIEW_H / 2 + 34, 21, '#cfe0ff', 'center', 700);
}

export { TRACKS };

