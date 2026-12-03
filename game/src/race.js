// race.js — race state, car physics, rival AI, laps, positions and timing.

import { PLAYER_CARS, RIVALS } from './cars.js';
import { curveAhead, nearestOnTrack, pointAt } from './track.js';

const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= TAU;
  while (d < -Math.PI) d += TAU;
  return d;
}

function makeCar(def, name, isPlayer, skill) {
  return {
    def, name, isPlayer, skill,
    x: 0, y: 0, vx: 0, vy: 0, angle: 0, speed: 0,
    steerInput: 0, braking: false, boosting: false, drifting: false, offroad: false,
    hint: -1, s: 0, total: 0, lap: 1, finished: false, finishTime: 0,
    lapStart: 0, lastLap: 0, bestLap: 0,
    nitro: 55, driftCharge: 0, boostTime: 0,
    lane: 0, phase: Math.random() * TAU, avoid: 0, bumpCd: 0,
  };
}

export function createRace(track, playerCarIndex) {
  const cars = [];
  const playerDef = PLAYER_CARS[playerCarIndex];
  const player = makeCar(playerDef, 'You', true, 1);
  const rivals = RIVALS.map((r) => makeCar(
    { ...r, topSpeed: 494, accel: 302, grip: 7.2, steer: 2.5 },
    r.name, false, r.skill,
  ));
  // Player starts 6th of 8: a field to hunt down, not a parade.
  const grid = [...rivals.slice(0, 5), player, ...rivals.slice(5)];
  grid.forEach((car, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    const s = -44 - row * 52;
    const p = pointAt(track, s, side * 40);
    car.x = p.x; car.y = p.y; car.angle = p.angle;
    car.s = s; car.total = s;
    car.lane = side * 26;
    const near = nearestOnTrack(track, car.x, car.y);
    car.hint = near.index;
    cars.push(car);
  });
  return {
    track, cars, player,
    time: 0, events: [],
    skids: [], particles: [],
    standings: [...cars],
  };
}

function updateProgress(race, car) {
  const track = race.track;
  const near = nearestOnTrack(track, car.x, car.y, car.hint);
  car.hint = near.index;
  let delta = near.s - ((car.s % track.length) + track.length) % track.length;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  // Ignore impossible jumps (teleports in staged shots set totals directly).
  if (Math.abs(delta) < 260) car.total += delta;
  car.s = near.s;
  car.offroad = near.dist > track.width / 2;
  car.lateral = near.lateral;
  car.nearDist = near.dist;

  const lapNow = Math.min(track.laps, Math.floor(Math.max(0, car.total) / track.length) + 1);
  if (lapNow > car.lap && car.total > 0) {
    car.lastLap = race.time - car.lapStart;
    if (!car.bestLap || car.lastLap < car.bestLap) car.bestLap = car.lastLap;
    car.lapStart = race.time;
    car.lap = lapNow;
    if (car.isPlayer) race.events.push('lap');
  }
  if (!car.finished && car.total >= track.laps * track.length) {
    car.finished = true;
    car.finishTime = race.time;
    if (car.isPlayer) race.events.push('finish');
  }
}

function applyBarrier(race, car) {
  const track = race.track;
  const limit = track.width / 2 + 88;
  if (car.nearDist <= limit) return;
  const centre = pointAt(track, car.s);
  const nx = Math.cos(centre.angle + Math.PI / 2);
  const ny = Math.sin(centre.angle + Math.PI / 2);
  const side = car.lateral >= 0 ? 1 : -1;
  car.x = centre.x + nx * limit * side;
  car.y = centre.y + ny * limit * side;
  const outward = (car.vx * nx + car.vy * ny) * side;
  if (outward > 0) {
    car.vx -= nx * outward * side * 1.35;
    car.vy -= ny * outward * side * 1.35;
    car.vx *= 0.72; car.vy *= 0.72;
    if (car.isPlayer && outward > 60) race.events.push('thud');
  }
}

function updatePlayer(race, dt, input) {
  const car = race.player;
  const def = car.def;
  const steerTarget = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  car.steerInput += (steerTarget - car.steerInput) * Math.min(1, dt * 11);

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  let vf = car.vx * fx + car.vy * fy;
  let vr = car.vx * rx + car.vy * ry;

  const handbrake = input.handbrake && vf > 60;
  const steerAuthority = Math.max(-1, Math.min(1, vf / 150)) / (1 + Math.abs(vf) / 560);
  car.angle += car.steerInput * def.steer * (handbrake ? 1.5 : 1) * steerAuthority * dt;

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const nrx = -nfy;
  const nry = nfx;
  vf = car.vx * nfx + car.vy * nfy;
  vr = car.vx * nrx + car.vy * nry;

  car.boosting = false;
  let top = def.topSpeed;
  if (input.boost && car.nitro > 1 && vf > 40) {
    car.boosting = true;
    car.nitro = Math.max(0, car.nitro - 36 * dt);
    top += 96;
    vf += 330 * dt;
  }
  if (car.boostTime > 0) {
    car.boostTime -= dt;
    car.boosting = true;
    top += 82;
    vf += 300 * dt;
  }

  car.braking = false;
  if (input.throttle) {
    if (vf < top) vf += def.accel * (1 - Math.max(0, vf) / (top * 1.35)) * dt;
  } else if (input.brake) {
    car.braking = vf > 30;
    if (vf > 12) vf -= 430 * dt;
    else if (vf > -128) vf -= 190 * dt;
  }

  const grip = handbrake ? 1.55 : def.grip;
  vr *= Math.exp(-grip * dt);
  const drag = 0.22 + (car.offroad ? 1.15 : 0) + (handbrake ? 0.55 : 0);
  vf *= Math.exp(-drag * dt);
  if (!input.throttle && !input.brake) vf *= Math.exp(-0.32 * dt);

  car.vx = nfx * vf + nrx * vr;
  car.vy = nfy * vf + nry * vr;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = vf;

  car.drifting = Math.abs(vr) > 74 && vf > 185;
  if (car.drifting && handbrake) {
    car.driftCharge = Math.min(1.4, car.driftCharge + dt);
  } else {
    if (car.driftCharge > 0.38) {
      car.boostTime = Math.min(1.25, car.driftCharge * 0.9);
      car.nitro = Math.min(100, car.nitro + 22);
      race.events.push('driftboost');
    }
    car.driftCharge = 0;
  }
  if (!car.offroad && vf > 260 && !car.drifting) {
    car.nitro = Math.min(100, car.nitro + 3.2 * dt);
  }
}

function updateRival(race, car, dt) {
  const track = race.track;
  const look = 104 + Math.max(0, car.speed) * 0.38;
  car.lane += Math.sin(race.time * 0.35 + car.phase) * 9 * dt;
  car.lane = Math.max(-34, Math.min(34, car.lane));

  // Avoid a slower car directly ahead by swinging to the other side.
  car.avoid *= Math.exp(-2.2 * dt);
  for (const other of race.cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = dx * -Math.sin(car.angle) + dy * Math.cos(car.angle);
    if (ahead > 8 && ahead < 92 && Math.abs(side) < 34) {
      car.avoid = side > 0 ? -38 : 38;
    }
  }

  const target = pointAt(track, car.s + look, car.lane + car.avoid);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const diff = angleDiff(car.angle, desired);
  car.steerInput = Math.max(-1, Math.min(1, diff * 2.4));
  car.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff * 4.5 * dt));

  const curve = curveAhead(track, car.s, 360);
  let targetSpeed = car.def.topSpeed * car.skill * Math.max(0.55, Math.min(1, 1.04 - curve * 0.58));
  // Mild rubber-banding keeps the field in the same postcode all race.
  const gap = race.player.total - car.total;
  if (gap > 350) targetSpeed *= 1.09;
  if (gap < -350) targetSpeed *= 0.93;
  if (car.offroad) targetSpeed *= 0.62;

  car.braking = car.speed > targetSpeed + 26;
  const rate = car.speed < targetSpeed ? car.def.accel * 0.92 : 460;
  car.speed += Math.max(-rate * dt, Math.min(rate * dt, targetSpeed - car.speed));

  const slide = Math.max(-1, Math.min(1, diff * 1.6)) * Math.min(70, Math.abs(car.speed) * 0.16);
  car.drifting = Math.abs(slide) > 46 && car.speed > 240;
  car.vx = Math.cos(car.angle) * car.speed + -Math.sin(car.angle) * slide;
  car.vy = Math.sin(car.angle) * car.speed + Math.cos(car.angle) * slide;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.boosting = false;
}

function collide(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 45;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / 2;
      const nx = dx / d;
      const ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
        if (a.bumpCd <= 0) { a.speed *= 0.96; a.bumpCd = 0.35; }
        if (b.bumpCd <= 0) { b.speed *= 0.96; b.bumpCd = 0.35; }
        if ((a.isPlayer || b.isPlayer) && rel < -90) race.events.push('thud');
      }
    }
  }
}

function emitEffects(race, dt) {
  for (const car of race.cars) {
    if (car.drifting || (car.offroad && Math.abs(car.speed) > 150)) {
      const back = 20;
      race.skids.push({
        x: car.x - Math.cos(car.angle) * back,
        y: car.y - Math.sin(car.angle) * back,
        angle: car.angle, life: 5.5,
      });
      if (race.particles.length < 420) {
        race.particles.push({
          x: car.x - Math.cos(car.angle) * 24 + (Math.random() - 0.5) * 16,
          y: car.y - Math.sin(car.angle) * 24 + (Math.random() - 0.5) * 16,
          vx: -car.vx * 0.12 + (Math.random() - 0.5) * 46,
          vy: -car.vy * 0.12 + (Math.random() - 0.5) * 46,
          life: 0.55 + Math.random() * 0.4,
          r: 4 + Math.random() * 8,
          dust: car.offroad,
        });
      }
    }
  }
  for (const s of race.skids) s.life -= dt;
  race.skids = race.skids.filter((s) => s.life > 0).slice(-900);
  for (const p of race.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
}

export function updateRace(race, dt, input) {
  race.time += dt;
  for (const car of race.cars) car.bumpCd = Math.max(0, car.bumpCd - dt);
  updatePlayer(race, dt, input);
  for (const car of race.cars) if (!car.isPlayer) updateRival(race, car, dt);
  collide(race);
  for (const car of race.cars) {
    updateProgress(race, car);
    applyBarrier(race, car);
  }
  emitEffects(race, dt);
  race.standings = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
}

export function playerPosition(race) {
  return race.standings.indexOf(race.player) + 1;
}

export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
