// cars.js — car definitions (silhouettes, colours, handling) and car drawing.

export const PLAYER_CARS = [
  {
    id: 'falcon', name: 'Falcon GT', blurb: 'Balanced · forgiving grip',
    body: '#e33f4e', trim: '#ffd94d', canopy: '#1b2436',
    topSpeed: 468, accel: 262, grip: 7.4, steer: 2.55, shape: 'gt',
  },
  {
    id: 'viper', name: 'Viper S', blurb: 'Fastest · nervous rear end',
    body: '#7c3aed', trim: '#37e0ff', canopy: '#140f2e',
    topSpeed: 502, accel: 284, grip: 6.1, steer: 2.75, shape: 'wedge',
  },
  {
    id: 'badger', name: 'Badger R', blurb: 'Huge grip · brakes late',
    body: '#f59e0b', trim: '#20242e', canopy: '#2a1d08',
    topSpeed: 442, accel: 252, grip: 8.8, steer: 2.4, shape: 'rally',
  },
];

export const RIVALS = [
  { name: 'Mara Voss', body: '#2563eb', trim: '#ffffff', canopy: '#101c33', shape: 'gt', skill: 0.985 },
  { name: 'Kenji Sato', body: '#f8fafc', trim: '#e33f4e', canopy: '#1b2436', shape: 'wedge', skill: 0.975 },
  { name: 'Lena Ortiz', body: '#10b981', trim: '#fef08a', canopy: '#0c2a20', shape: 'rally', skill: 0.962 },
  { name: 'Tomas Rey', body: '#111827', trim: '#f59e0b', canopy: '#000000', shape: 'wedge', skill: 0.95 },
  { name: 'Ivy Chen', body: '#ec4899', trim: '#ffffff', canopy: '#33101f', shape: 'gt', skill: 0.938 },
  { name: 'Omar Haddad', body: '#06b6d4', trim: '#0f172a', canopy: '#082f3a', shape: 'rally', skill: 0.925 },
  { name: 'Nina Petrova', body: '#a3e635', trim: '#1a2e05', canopy: '#16240a', shape: 'gt', skill: 0.912 },
];

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draws one car centred at the origin, nose pointing +x. Length ~52, width ~27.
export function drawCar(ctx, car, time) {
  const def = car.def;
  const steerVis = (car.steerInput || 0) * 0.42;
  ctx.save();

  // soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(2, 5, 29, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // wheels (front pair steers)
  ctx.fillStyle = '#101216';
  const wheel = (x, y, steer) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steer);
    rounded(ctx, -7, -4.5, 14, 9, 3);
    ctx.fill();
    ctx.fillStyle = '#3a4152';
    ctx.fillRect(-2, -4.5, 4, 9);
    ctx.restore();
    ctx.fillStyle = '#101216';
  };
  wheel(16, -13, steerVis);
  wheel(16, 13, steerVis);
  wheel(-17, -13, 0);
  wheel(-17, 13, 0);

  // body by silhouette
  ctx.fillStyle = def.body;
  ctx.beginPath();
  if (def.shape === 'wedge') {
    ctx.moveTo(28, 0);
    ctx.lineTo(16, -10);
    ctx.lineTo(-8, -12);
    ctx.lineTo(-26, -11);
    ctx.lineTo(-26, 11);
    ctx.lineTo(-8, 12);
    ctx.lineTo(16, 10);
  } else if (def.shape === 'rally') {
    ctx.moveTo(26, -6);
    ctx.lineTo(20, -13);
    ctx.lineTo(-20, -13);
    ctx.lineTo(-27, -7);
    ctx.lineTo(-27, 7);
    ctx.lineTo(-20, 13);
    ctx.lineTo(20, 13);
    ctx.lineTo(26, 6);
  } else {
    ctx.moveTo(27, -4);
    ctx.quadraticCurveTo(27, -12, 14, -12.5);
    ctx.lineTo(-16, -12.5);
    ctx.quadraticCurveTo(-27, -11, -27, 0);
    ctx.quadraticCurveTo(-27, 11, -16, 12.5);
    ctx.lineTo(14, 12.5);
    ctx.quadraticCurveTo(27, 12, 27, 4);
  }
  ctx.closePath();
  ctx.fill();

  // sheen
  const grad = ctx.createLinearGradient(0, -14, 0, 14);
  grad.addColorStop(0, 'rgba(255,255,255,0.34)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.02)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fill();

  // racing stripes
  ctx.fillStyle = def.trim;
  ctx.fillRect(-25, -4.6, 49, 3.4);
  ctx.fillRect(-25, 1.2, 49, 3.4);

  // canopy + windscreen
  ctx.fillStyle = def.canopy;
  ctx.beginPath();
  ctx.ellipse(-2, 0, 12.5, 8.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,235,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(4.5, 0, 5.2, 7.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(6.4, -3, 2.4, 3.4, 0.5, 0, Math.PI * 2);
  ctx.fill();

  // nose intake + headlights
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rounded(ctx, 19, -5, 7, 10, 3);
  ctx.fill();
  ctx.fillStyle = '#fff6c9';
  ctx.beginPath(); ctx.ellipse(25, -8.4, 3.4, 2.1, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(25, 8.4, 3.4, 2.1, -0.3, 0, Math.PI * 2); ctx.fill();

  // rear wing
  ctx.fillStyle = 'rgba(12,14,20,0.92)';
  rounded(ctx, -29, -14, 6, 28, 2);
  ctx.fill();
  ctx.fillStyle = def.trim;
  ctx.fillRect(-29, -14, 2.4, 28);

  // brake glow
  if (car.braking) {
    ctx.fillStyle = 'rgba(255,45,45,0.95)';
    ctx.beginPath(); ctx.ellipse(-27.5, -7, 2.6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-27.5, 7, 2.6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  }

  // boost flames
  if (car.boosting) {
    const flick = 8 + Math.sin(time * 47 + car.x) * 4;
    for (const oy of [-6, 6]) {
      const flame = ctx.createLinearGradient(-28, oy, -28 - flick - 16, oy);
      flame.addColorStop(0, 'rgba(255,240,170,0.95)');
      flame.addColorStop(0.45, 'rgba(255,140,40,0.85)');
      flame.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-28, oy - 3.2);
      ctx.lineTo(-28 - flick - 16, oy);
      ctx.lineTo(-28, oy + 3.2);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}
