// main.js — game state, main loop, menus, countdown and screenshot staging.

import { RaceAudio } from './audio.js';
import { Input } from './input.js';
import { createRace, updateRace } from './race.js';
import {
  drawCountdown, drawFinish, drawHud, drawMenu, drawPaused, drawWorld, VIEW_H, VIEW_W,
} from './render.js';
import { buildTrack, pointAt, TRACKS } from './track.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input(canvas);
const audio = new RaceAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  screen: 'menu',
  tracks: TRACKS.map(buildTrack),
  trackIndex: 0,
  carIndex: 0,
  track: null,
  race: null,
  camera: { x: 1200, y: 760, zoom: 0.5 },
  countdown: 0,
  lastCount: 99,
  time: 0,
  zones: [],
  finishDelay: 0,
};
state.track = state.tracks[0];
state.race = createRace(state.track, state.carIndex);

function overviewCamera() {
  const b = state.track.bounds;
  const zoom = Math.min(730 / (b.maxX - b.minX + 260), 650 / (b.maxY - b.minY + 260));
  state.camera.zoom = zoom;
  state.camera.x = (b.minX + b.maxX) / 2 - (905 - VIEW_W / 2) / zoom;
  state.camera.y = (b.minY + b.maxY) / 2;
}

function refreshPreview() {
  state.track = state.tracks[state.trackIndex];
  state.race = createRace(state.track, state.carIndex);
  overviewCamera();
}

function startRace() {
  audio.ensure();
  state.track = state.tracks[state.trackIndex];
  state.race = createRace(state.track, state.carIndex);
  state.screen = 'countdown';
  state.countdown = 3.25;
  state.lastCount = 99;
  state.finishDelay = 0;
  const p = state.race.player;
  state.camera = { x: p.x, y: p.y, zoom: 1.02 };
  statusEl.textContent = `Race starting at ${state.track.name}. Three laps.`;
}

function zoneAt(x, y) {
  return state.zones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
}

function handleMenu() {
  if (input.justPressed('1')) { state.trackIndex = 0; refreshPreview(); }
  if (input.justPressed('2')) { state.trackIndex = 1; refreshPreview(); }
  if (input.justPressed('3')) { state.trackIndex = 2; refreshPreview(); }
  if (input.justPressed('arrowleft', 'a')) {
    state.carIndex = (state.carIndex + 2) % 3;
    refreshPreview();
  }
  if (input.justPressed('arrowright', 'd')) {
    state.carIndex = (state.carIndex + 1) % 3;
    refreshPreview();
  }
  if (input.mouse.clicked) {
    audio.ensure();
    const zone = zoneAt(input.mouse.x, input.mouse.y);
    if (zone?.id.startsWith('track-')) {
      state.trackIndex = Number(zone.id.slice(6));
      refreshPreview();
    } else if (zone?.id.startsWith('car-')) {
      state.carIndex = Number(zone.id.slice(4));
      refreshPreview();
    } else if (zone?.id === 'start') {
      startRace();
    }
  }
  if (input.justPressed('enter')) startRace();
}

function consumeEvents() {
  for (const event of state.race.events) {
    if (event === 'thud') audio.thud();
    if (event === 'lap') audio.beep(880, 0.18, 0.1);
    if (event === 'driftboost') audio.beep(1320, 0.14, 0.08);
    if (event === 'finish') audio.fanfare();
  }
  state.race.events.length = 0;
}

function followCamera(dt, zoomTarget) {
  const p = state.race.player;
  const tx = p.x + p.vx * 0.34;
  const ty = p.y + p.vy * 0.34;
  const k = Math.min(1, dt * 4.2);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;
  state.camera.zoom += (zoomTarget - state.camera.zoom) * Math.min(1, dt * 2.2);
}

function update(dt) {
  state.time += dt;
  if (input.justPressed('m')) {
    audio.muted = !audio.muted;
    statusEl.textContent = audio.muted ? 'Sound muted.' : 'Sound on.';
  }
  if (state.screen === 'menu') {
    handleMenu();
    audio.setEngine(0, false, false, false);
    return;
  }
  if (state.screen === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    if (n !== state.lastCount && n >= 1 && n <= 3) {
      state.lastCount = n;
      audio.beep(440, 0.18, 0.12);
    }
    followCamera(dt, 0.94);
    audio.setEngine(0.12 + (input.throttle ? 0.22 : 0), input.throttle, false, true);
    if (state.countdown <= 0) {
      state.screen = 'race';
      audio.beep(880, 0.42, 0.14);
      statusEl.textContent = 'Go!';
    }
    return;
  }
  if (state.screen === 'race') {
    if (input.justPressed('p', 'escape')) {
      state.screen = 'paused';
      return;
    }
    if (input.justPressed('r')) {
      startRace();
      return;
    }
    // fixed-ish substeps keep the physics stable at any refresh rate
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let i = 0; i < steps; i++) updateRace(state.race, dt / steps, input);
    consumeEvents();
    const p = state.race.player;
    followCamera(dt, 0.94 - Math.min(0.24, Math.abs(p.speed) / 2400));
    audio.setEngine(Math.abs(p.speed) / 560, input.throttle, p.drifting, true);
    if (p.finished) {
      state.finishDelay += dt;
      if (state.finishDelay > 1.15) {
        state.screen = 'finish';
        statusEl.textContent = 'Race finished.';
      }
    }
    return;
  }
  if (state.screen === 'paused') {
    if (input.justPressed('p', 'escape')) state.screen = 'race';
    if (input.justPressed('r')) startRace();
    audio.setEngine(0, false, false, false);
    return;
  }
  if (state.screen === 'finish') {
    audio.setEngine(0, false, false, false);
    if (input.justPressed('enter', 'r')) startRace();
    if (input.justPressed('escape')) {
      state.screen = 'menu';
      refreshPreview();
    }
    if (input.mouse.clicked) {
      const zone = zoneAt(input.mouse.x, input.mouse.y);
      if (zone?.id === 'again') startRace();
      if (zone?.id === 'menu') {
        state.screen = 'menu';
        refreshPreview();
      }
    }
  }
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, state);
  if (state.screen === 'menu') drawMenu(ctx, state);
  else {
    drawHud(ctx, state);
    if (state.screen === 'countdown') drawCountdown(ctx, state);
    if (state.screen === 'paused') drawPaused(ctx);
    if (state.screen === 'finish') drawFinish(ctx, state);
  }
}

// ---- deterministic screenshot staging (real game rendering, posed race states) ----
function place(car, s, lateral, speed, totalBase, angleOffset = 0) {
  const p = pointAt(state.track, s, lateral);
  car.x = p.x;
  car.y = p.y;
  car.angle = p.angle + angleOffset;
  car.s = ((s % state.track.length) + state.track.length) % state.track.length;
  car.total = totalBase + s;
  car.speed = speed;
  car.vx = Math.cos(car.angle) * speed;
  car.vy = Math.sin(car.angle) * speed;
}

function stageShot() {
  if (shot === 'menu') {
    state.trackIndex = 0;
    state.carIndex = 0;
    refreshPreview();
    state.time = 1.2;
    return;
  }
  if (shot === 'drift') {
    state.trackIndex = 2;
    state.carIndex = 1;
    state.track = state.tracks[2];
    state.race = createRace(state.track, 1);
    const L = state.track.length;
    const base = L * 2;
    const spots = [
      [-150, -30, 392], [-92, 34, 410], [-38, -44, 428],
      [64, 30, 405], [128, -26, 398], [196, 38, 386], [268, -18, 378],
    ];
    state.race.cars.filter((c) => !c.isPlayer).forEach((car, i) => {
      place(car, 1750 + spots[i][0], spots[i][1], spots[i][2], base);
      car.lap = 3;
    });
    const p = state.race.player;
    place(p, 1750, 6, 438, base, 0.34);
    p.lap = 3;
    p.drifting = true;
    p.driftCharge = 0.82;
    p.nitro = 64;
    p.steerInput = 0.8;
    p.bestLap = 20.4;
    state.race.time = 43.8;
    for (let i = 0; i < 46; i++) {
      const back = pointAt(state.track, 1750 - i * 13, 6 - i * 0.55);
      state.race.skids.push({ x: back.x, y: back.y, angle: back.angle + 0.3, life: 5 });
      state.race.particles.push({
        x: back.x + Math.sin(i * 7.3) * 18, y: back.y + Math.cos(i * 5.1) * 18,
        vx: 0, vy: 0, life: 0.8, r: 5 + (i % 5), dust: false,
      });
    }
    state.race.standings = [...state.race.cars].sort((a, b) => b.total - a.total);
    state.screen = 'race';
    state.camera = { x: p.x + 60, y: p.y, zoom: 0.86 };
    state.time = 2.4;
    return;
  }
  if (shot === 'finish') {
    state.trackIndex = 0;
    state.carIndex = 0;
    state.track = state.tracks[0];
    state.race = createRace(state.track, 0);
    const L = state.track.length;
    state.race.cars.forEach((car, i) => {
      place(car, 90 - i * 58, i % 2 ? 36 : -36, 390 - i * 9, L * 3);
      car.lap = 3;
      car.finished = true;
      car.finishTime = 61.8 + (i + 1) * 1.4;
    });
    const p = state.race.player;
    // move the player to the front of the results
    place(p, 150, 0, 452, L * 3);
    p.finished = true;
    p.finishTime = 61.8;
    p.bestLap = 19.6;
    p.boosting = true;
    state.race.time = 61.8;
    state.race.standings = [...state.race.cars].sort((a, b) => a.finishTime - b.finishTime);
    state.screen = 'finish';
    state.camera = { x: p.x, y: p.y, zoom: 0.82 };
    state.time = 3.1;
    return;
  }
  // cover: the pack charging over the start/finish line on lap 2
  state.trackIndex = 0;
  state.carIndex = 0;
  state.track = state.tracks[0];
  state.race = createRace(state.track, 0);
  const L = state.track.length;
  const spots = [
    [118, -34, 446], [62, 38, 438], [-128, 42, 421],
    [-196, -38, 414], [-268, 30, 405], [-342, -28, 397], [-420, 36, 388],
  ];
  state.race.cars.filter((c) => !c.isPlayer).forEach((car, i) => {
    place(car, spots[i][0], spots[i][1], spots[i][2], L);
    car.lap = 2;
  });
  const p = state.race.player;
  place(p, 6, -6, 458, L, 0.05);
  p.lap = 2;
  p.nitro = 71;
  p.bestLap = 20.7;
  p.boosting = true;
  state.race.time = 22.4;
  state.race.standings = [...state.race.cars].sort((a, b) => b.total - a.total);
  state.screen = 'race';
  state.camera = { x: p.x + 90, y: p.y - 10, zoom: 0.84 };
  state.time = 1.7;
}

if (shot) {
  stageShot();
  render();
} else {
  refreshPreview();
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
