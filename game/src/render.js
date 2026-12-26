// Rendering: sea, sand roads, islands, towns, landmarks, boats, HUD, minimap, title/end screens.
import { VIEW, WORLD, ROUTES_TOTAL, DELIVERIES_TO_WIN } from './config.js';

export const SCREEN_TITLE = 'title', SCREEN_PLAY = 'play', SCREEN_OVER = 'over';

function rngFrom(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export function draw(ctx, world, screen) {
  const p = world.player;
  const camX = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
  const camY = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
  const day = world.daylight(), tide = world.tide();
  // Sea gradient shifts with daylight and tide.
  const sea = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sea.addColorStop(0, mix('#0d4a66', '#7fd4e8', day * 0.75));
  sea.addColorStop(1, mix('#07293d', '#2e8fb8', day * 0.7));
  ctx.fillStyle = sea; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawWaves(ctx, world, camX, camY);
  drawRoute(ctx, world, camX, camY);
  for (const rock of world.rocks) drawRock(ctx, rock, camX, camY, tide);
  for (const island of world.islands) drawIsland(ctx, world, island, camX, camY);
  for (const npc of world.npcs) drawBoat(ctx, npc.x - camX, npc.y - camY, npc.a, npc.hue, 0.8, npc.name);
  if (p.mode === 'boat') drawBoat(ctx, p.x - camX, p.y - camY, p.a, 18, 1.55, 'TIDEPOST');
  else drawWalker(ctx, p.x - camX, p.y - camY, p.a, world.time);
  drawStorm(ctx, world, camX, camY);
  drawTargetBeacon(ctx, world, camX, camY);
  if (day < 0.55) { ctx.fillStyle = `rgba(6,16,48,${(0.55 - day) * 0.85})`; ctx.fillRect(0, 0, VIEW.width, VIEW.height); drawStars(ctx, world); }
  drawHud(ctx, world);
  drawMinimap(ctx, world);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (screen === SCREEN_OVER) drawEnd(ctx, world);
}

function mix(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

function drawWaves(ctx, world, camX, camY) {
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2;
  const rng = rngFrom(42);
  for (let i = 0; i < 130; i++) {
    const x = rng() * WORLD.width, y = rng() * WORLD.height;
    const sx = x - camX + Math.sin(world.time * 0.8 + i) * 8, sy = y - camY;
    if (sx < -40 || sy < -20 || sx > VIEW.width + 40 || sy > VIEW.height + 20) continue;
    ctx.beginPath(); ctx.arc(sx, sy, 14 + (i % 5) * 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
}

function drawRoute(ctx, world, camX, camY) {
  if (!world.route.length) return;
  ctx.save(); ctx.strokeStyle = 'rgba(255,214,90,0.95)'; ctx.lineWidth = 7; ctx.setLineDash([22, 14]);
  ctx.lineDashOffset = -world.time * 55; ctx.beginPath();
  world.route.forEach((pt, i) => i ? ctx.lineTo(pt.x - camX, pt.y - camY) : ctx.moveTo(pt.x - camX, pt.y - camY));
  ctx.stroke(); ctx.setLineDash([]);
  // Arrowheads along the route so the way reads at thumbnail size.
  ctx.fillStyle = '#ffd65a';
  for (let s = 0; s < world.route.length - 1; s++) {
    const a = world.route[s], b = world.route[s + 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    for (let t = 140; t < d; t += 240) {
      const x = a.x + Math.cos(ang) * t - camX, y = a.y + Math.sin(ang) * t - camY;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -11); ctx.lineTo(-10, 11); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  ctx.restore();
}

function drawStorm(ctx, world, camX, camY) {
  const st = world.storm, x = st.x - camX, y = st.y - camY;
  const grad = ctx.createRadialGradient(x, y, 60, x, y, st.radius);
  grad.addColorStop(0, 'rgba(18,24,52,0.78)');
  grad.addColorStop(0.75, 'rgba(24,34,72,0.5)');
  grad.addColorStop(1, 'rgba(24,34,72,0)');
  ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, y, st.radius, 0, Math.PI * 2); ctx.fill();
  const rng = rngFrom(7);
  ctx.strokeStyle = 'rgba(190,220,255,0.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 70; i++) {
    const a = rng() * Math.PI * 2, d = rng() * st.radius * 0.92;
    const rx = x + Math.cos(a) * d, ry = y + Math.sin(a) * d + ((world.time * 260 + i * 37) % 60);
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 22); ctx.stroke();
  }
  if (x > -200 && x < VIEW.width + 200 && y > -200 && y < VIEW.height + 200) label(ctx, 'STORM FRONT — it hunts the post', x, y - 40, '#cfe6ff', 17);
}

function drawRock(ctx, rock, camX, camY, tide) {
  const x = rock.x - camX, y = rock.y - camY;
  if (x < -60 || y < -60 || x > VIEW.width + 60 || y > VIEW.height + 60) return;
  ctx.fillStyle = tide > 0.65 ? 'rgba(90,100,110,0.55)' : '#6b7683';
  ctx.beginPath(); ctx.ellipse(x, y, rock.r, rock.r * 0.7, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(x - rock.r * 0.3, y - rock.r * 0.25, rock.r * 0.4, rock.r * 0.22, 0.4, 0, Math.PI * 2); ctx.fill();
}

function drawIsland(ctx, world, island, camX, camY) {
  const x = island.x - camX, y = island.y - camY, shore = world.shoreRadius(island);
  if (x < -shore - 80 || y < -shore - 80 || x > VIEW.width + shore + 80 || y > VIEW.height + shore + 80) return;
  const rng = rngFrom(island.seed);
  // Sand road ring exposed at low tide, then grass dome with soft shading.
  const kind = island.id % 4; // forest, autumn, rock, meadow — no two coasts alike
  ctx.fillStyle = ['#e8d29a', '#e2c184', '#b9b3a4', '#ead9a8'][kind]; blob(ctx, x, y, shore, island.seed);
  const hues = [island.hue, 28, 210, 75];
  ctx.fillStyle = `hsl(${hues[kind]},${kind === 2 ? 14 : 52}%,${34 + world.daylight() * 14}%)`; blob(ctx, x, y, island.r * 0.9, island.seed + 5);
  ctx.fillStyle = `hsl(${hues[kind] + 12},${kind === 2 ? 18 : 58}%,${42 + world.daylight() * 14}%)`; blob(ctx, x - island.r * 0.12, y - island.r * 0.14, island.r * 0.62, island.seed + 9);
  for (let i = 0; i < island.trees; i++) {
    const a = rng() * Math.PI * 2, d = rng() * island.r * 0.72;
    drawTree(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.82, 9 + rng() * 10);
  }
  if (island.town) for (let i = 0; i < island.houses; i++) {
    const a = rng() * Math.PI * 2, d = island.r * (0.25 + rng() * 0.45);
    drawHouse(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, rng);
  }
  if (island.landmark) drawLandmark(ctx, island.landmark, x, y - island.r * 0.25, world.time);
  // Dock planks toward open water.
  const dx = Math.cos(island.dockAngle), dy = Math.sin(island.dockAngle);
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 7; ctx.beginPath();
  ctx.moveTo(x + dx * shore * 0.8, y + dy * shore * 0.8); ctx.lineTo(x + dx * (shore + 42), y + dy * (shore + 42)); ctx.stroke();
  label(ctx, island.name, x, y + shore + 20, island.town ? '#fff7dd' : 'rgba(255,247,221,0.75)', island.town ? 17 : 13);
}

function blob(ctx, x, y, r, seed) {
  const rng = rngFrom(seed); ctx.beginPath();
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2, rr = r * (0.86 + rng() * 0.24);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.84;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

function drawTree(ctx, x, y, s) {
  ctx.fillStyle = '#5d4028'; ctx.fillRect(x - 2, y, 4, s * 0.7);
  ctx.fillStyle = '#2e7d46'; ctx.beginPath(); ctx.arc(x, y - s * 0.4, s * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#43a45c'; ctx.beginPath(); ctx.arc(x - s * 0.25, y - s * 0.65, s * 0.45, 0, Math.PI * 2); ctx.fill();
}

function drawHouse(ctx, x, y, rng) {
  const w = 20 + rng() * 14, h = 15 + rng() * 8, hue = [8, 32, 200, 350][Math.floor(rng() * 4)];
  ctx.fillStyle = '#f3e6cf'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = `hsl(${hue},62%,44%)`; ctx.beginPath();
  ctx.moveTo(x - w / 2 - 4, y - h / 2); ctx.lineTo(x, y - h / 2 - 13); ctx.lineTo(x + w / 2 + 4, y - h / 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a'; ctx.fillRect(x - 3, y - 3, 6, 7);
}

function drawLandmark(ctx, kind, x, y, time) {
  ctx.save(); ctx.translate(x, y);
  if (kind === 'lighthouse') {
    ctx.fillStyle = '#f4f1e8'; ctx.fillRect(-9, -62, 18, 62);
    ctx.fillStyle = '#d64541'; ctx.fillRect(-9, -48, 18, 12); ctx.fillRect(-9, -24, 18, 12);
    ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, -68, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,215,106,0.28)'; ctx.beginPath();
    ctx.moveTo(0, -68); ctx.lineTo(Math.cos(time * 0.7) * 190, -68 + Math.sin(time * 0.7) * 60);
    ctx.lineTo(Math.cos(time * 0.7 + 0.22) * 190, -68 + Math.sin(time * 0.7 + 0.22) * 60); ctx.closePath(); ctx.fill();
  } else if (kind === 'windmill') {
    ctx.fillStyle = '#e8ddc8'; ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-7, -52); ctx.lineTo(7, -52); ctx.lineTo(13, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff7dd'; ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) { const a = time * 0.9 + i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(Math.cos(a) * 34, -52 + Math.sin(a) * 34); ctx.stroke(); }
  } else if (kind === 'whale bones') {
    ctx.strokeStyle = '#f0ead8'; ctx.lineWidth = 6;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-34 + i * 17, 8, 30 - Math.abs(i - 2) * 5, Math.PI, 0); ctx.stroke(); }
  } else if (kind === 'crystal spire') {
    ctx.fillStyle = 'rgba(150,220,255,0.9)'; ctx.beginPath();
    ctx.moveTo(-16, 0); ctx.lineTo(0, -78); ctx.lineTo(16, 0); ctx.lineTo(0, -18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.beginPath(); ctx.moveTo(0, -78); ctx.lineTo(16, 0); ctx.lineTo(0, -18); ctx.closePath(); ctx.fill();
  } else if (kind === 'bell tower' || kind === 'observatory' || kind === 'sunken cathedral') {
    ctx.fillStyle = '#cfc4ae'; ctx.fillRect(-13, -58, 26, 58);
    ctx.fillStyle = '#546e8a'; ctx.beginPath(); ctx.moveTo(-17, -58); ctx.lineTo(0, -84); ctx.lineTo(17, -58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(0, -42, 7, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'giant anchor') {
    ctx.strokeStyle = '#3d4a56'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(0, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -8, 30, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -64, 10, 0, Math.PI * 2); ctx.stroke();
  } else if (kind === 'sky lantern tree') {
    drawTree(ctx, 0, 10, 34);
    for (let i = 0; i < 9; i++) { const a = i * 2.4; ctx.fillStyle = i % 2 ? '#ffb84d' : '#ff7a59'; ctx.beginPath(); ctx.arc(Math.cos(a) * 30, -34 + Math.sin(a * 3) * 18, 6, 0, Math.PI * 2); ctx.fill(); }
  } else {
    ctx.fillStyle = '#8a97a5'; for (let i = 0; i < 5; i++) ctx.fillRect(-36 + i * 16, -26 - (i % 2) * 14, 11, 26 + (i % 2) * 14);
  }
  ctx.restore();
  label(ctx, kind, x, y + 24, 'rgba(255,247,221,0.92)', 13);
}

export function drawBoat(ctx, x, y, angle, hue, scale, name) {
  if (x < -90 || y < -90 || x > VIEW.width + 90 || y > VIEW.height + 90) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(-34, 0, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `hsl(${hue},58%,38%)`; ctx.beginPath();
  ctx.moveTo(34, 0); ctx.quadraticCurveTo(10, 17, -26, 13); ctx.lineTo(-32, 0); ctx.lineTo(-26, -13); ctx.quadraticCurveTo(10, -17, 34, 0); ctx.fill();
  ctx.fillStyle = '#f7efdc'; ctx.fillRect(-14, -10, 24, 20);
  ctx.strokeStyle = '#5d4028'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -38); ctx.stroke();
  ctx.fillStyle = '#fff7dd'; ctx.beginPath(); ctx.moveTo(2, -38); ctx.lineTo(2, -4); ctx.lineTo(26, -4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d64541'; ctx.beginPath(); ctx.moveTo(2, -38); ctx.lineTo(18, -33); ctx.lineTo(2, -28); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (name) label(ctx, name, x, y + 34 * scale, '#ffffff', 13);
}

function drawWalker(ctx, x, y, angle, time) {
  const bob = Math.sin(time * 10) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + 14, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d64541'; ctx.beginPath(); ctx.arc(x, y + bob, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(x, y - 13 + bob, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#274b63'; ctx.beginPath(); ctx.arc(x, y - 17 + bob, 8.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#ffd76a'; ctx.fillRect(x + 8, y - 4 + bob, 13, 10); // the mail satchel
  label(ctx, 'postkeeper (on foot)', x, y + 34, '#ffffff', 13);
}

function drawTargetBeacon(ctx, world, camX, camY) {
  const target = world.task.stage === 'pickup' ? world.task.from : world.task.to;
  const x = target.x - camX, y = target.y - camY;
  const pulse = 1 + Math.sin(world.time * 4) * 0.12;
  ctx.strokeStyle = '#ffd65a'; ctx.lineWidth = 4; ctx.beginPath();
  ctx.arc(x, y, world.shoreRadius(target) * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd65a'; ctx.beginPath();
  ctx.moveTo(x, y - world.shoreRadius(target) - 44 + Math.sin(world.time * 4) * 6);
  ctx.lineTo(x - 13, y - world.shoreRadius(target) - 70); ctx.lineTo(x + 13, y - world.shoreRadius(target) - 70);
  ctx.closePath(); ctx.fill();
  label(ctx, (world.task.stage === 'pickup' ? 'COLLECT: ' : 'DELIVER: ') + target.name, x, y - world.shoreRadius(target) - 82, '#ffd65a', 19);
}

function drawStars(ctx, world) {
  const rng = rngFrom(99); ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 90; i++) ctx.fillRect(rng() * VIEW.width, rng() * VIEW.height * 0.6, 2, 2);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(7,32,46,0.82)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,90,0.55)'; ctx.lineWidth = 2; ctx.stroke();
}

function drawHud(ctx, world) {
  panel(ctx, 18, 16, 520, 118);
  ctx.fillStyle = '#ffd65a'; ctx.font = 'bold 30px Georgia'; ctx.textAlign = 'left';
  ctx.fillText('TIDEPOST', 38, 54);
  ctx.fillStyle = '#fff7dd'; ctx.font = '19px Georgia';
  const t = world.task;
  ctx.fillText(`${t.stage === 'pickup' ? 'Collect' : 'Deliver'} ${t.cargo}: ${t.from.name} → ${t.to.name}  (+${t.reward} stamps)`, 38, 84);
  ctx.font = '16px Georgia'; ctx.fillStyle = '#bfe3ef';
  ctx.fillText(world.message, 38, 110);
  panel(ctx, VIEW.width - 330, 16, 312, 118);
  ctx.fillStyle = '#fff7dd'; ctx.font = 'bold 19px Georgia';
  ctx.fillText(`Delivered ${world.delivered}/${DELIVERIES_TO_WIN}   Hull ${Math.round(world.hull)}%`, VIEW.width - 308, 50);
  ctx.font = '16px Georgia'; ctx.fillStyle = '#bfe3ef';
  ctx.fillText(`Tide ${world.tide() > 0.66 ? 'HIGH — deep roads' : world.tide() < 0.34 ? 'LOW — sand roads' : 'turning'} · storm ${Math.round(Math.hypot(world.player.x - world.storm.x, world.player.y - world.storm.y))}m · ${Math.max(0, Math.ceil(world.deadline))}s`, VIEW.width - 308, 78);
  ctx.fillText(`60 islands · 12 landmarks · ${ROUTES_TOTAL.toLocaleString()} routes`, VIEW.width - 308, 104);
  ctx.fillStyle = 'rgba(7,32,46,0.72)'; ctx.beginPath(); ctx.roundRect(18, VIEW.height - 46, 760, 32, 10); ctx.fill();
  ctx.fillStyle = '#fff7dd'; ctx.font = '16px Georgia';
  ctx.fillText('WASD / arrows sail · hold mouse to steer · E dock / go ashore · M map focus · R restart', 34, VIEW.height - 25);
}

function drawMinimap(ctx, world) {
  const w = 250, h = 164, x = VIEW.width - w - 18, y = VIEW.height - h - 18;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#0d4a66'; ctx.fillRect(x + 8, y + 8, w - 16, h - 16);
  const sx = (w - 16) / WORLD.width, sy = (h - 16) / WORLD.height;
  for (const i of world.islands) {
    ctx.fillStyle = i.landmark ? '#ffd65a' : '#7fc97f';
    ctx.beginPath(); ctx.arc(x + 8 + i.x * sx, y + 8 + i.y * sy, Math.max(2, i.r * sx), 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#ffd65a'; ctx.setLineDash([4, 3]); ctx.beginPath();
  world.route.forEach((pt, i) => i ? ctx.lineTo(x + 8 + pt.x * sx, y + 8 + pt.y * sy) : ctx.moveTo(x + 8 + pt.x * sx, y + 8 + pt.y * sy));
  ctx.stroke(); ctx.setLineDash([]);
  const target = world.task.stage === 'pickup' ? world.task.from : world.task.to;
  ctx.fillStyle = '#ff5a4d'; ctx.beginPath(); ctx.arc(x + 8 + target.x * sx, y + 8 + target.y * sy, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + 8 + world.player.x * sx, y + 8 + world.player.y * sy, 4, 0, Math.PI * 2); ctx.fill();
  label(ctx, 'ARCHIPELAGO MAP', x + w / 2, y + 24, '#ffd65a', 13);
}

function label(ctx, text, x, y, color, size) {
  ctx.font = `bold ${size}px Georgia`; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4,24,36,0.72)';
  const w = ctx.measureText(text).width;
  ctx.beginPath(); ctx.roundRect(x - w / 2 - 7, y - size - 3, w + 14, size + 10, 7); ctx.fill();
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(4,24,36,0.45)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 430, 120, 860, 430);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd65a'; ctx.font = 'bold 92px Georgia';
  ctx.fillText('TIDEPOST', VIEW.width / 2, 248);
  ctx.fillStyle = '#fff7dd'; ctx.font = 'italic 30px Georgia';
  ctx.fillText('the tide rewrites the roads', VIEW.width / 2, 300);
  ctx.font = '23px Georgia';
  ctx.fillText('Sail and walk a 60-island archipelago. Collect the post,', VIEW.width / 2, 362);
  ctx.fillText('follow the golden route — the storm front hunts the post.', VIEW.width / 2, 396);
  ctx.fillStyle = '#bfe3ef'; ctx.font = '20px Georgia';
  ctx.fillText('12 landmarks · 1,240 stamped routes · towns, reefs, night sailing', VIEW.width / 2, 446);
  ctx.fillStyle = '#ffd65a'; ctx.font = 'bold 27px Georgia';
  ctx.fillText('Press ENTER or click to set sail', VIEW.width / 2, 506);
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(4,24,36,0.55)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 400, 170, 800, 360);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd65a'; ctx.font = 'bold 64px Georgia';
  ctx.fillText(world.won ? 'THE POST IS DELIVERED' : 'THE TIDE TAKES THE POST', VIEW.width / 2, 282);
  ctx.fillStyle = '#fff7dd'; ctx.font = '26px Georgia';
  ctx.fillText(world.won ? 'Every island lit its lantern for you, postkeeper.' : 'Your hull gave out among the reefs.', VIEW.width / 2, 340);
  ctx.fillText(`Deliveries ${world.delivered}/${DELIVERIES_TO_WIN} · Hull ${Math.round(world.hull)}%`, VIEW.width / 2, 392);
  ctx.fillStyle = '#ffd65a'; ctx.font = 'bold 25px Georgia';
  ctx.fillText('Press R to sail again', VIEW.width / 2, 462);
}
