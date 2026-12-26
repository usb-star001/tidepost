// World generation and rules: islands, towns, landmarks, tide, deliveries, hull.
import { WORLD, ISLAND_NAMES, LANDMARK_KINDS, CARGO, BOAT, FOOT, TIDE_PERIOD, DAY_PERIOD, DELIVERIES_TO_WIN } from './config.js';

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export class World {
  constructor(seed = 7) { this.seed = seed; this.reset(); }

  reset() {
    const rng = makeRng(this.seed * 7919 + 13);
    this.time = 0; this.delivered = 0; this.hull = 100; this.over = false; this.won = false;
    this.islands = [];
    let guard = 0;
    while (this.islands.length < WORLD.islands && guard++ < 8000) {
      const r = 90 + rng() * 190;
      const x = 220 + rng() * (WORLD.width - 440), y = 220 + rng() * (WORLD.height - 440);
      if (this.islands.some(i => Math.hypot(i.x - x, i.y - y) < i.r + r + 90)) continue;
      const id = this.islands.length;
      this.islands.push({
        id, x, y, r, name: ISLAND_NAMES[id % ISLAND_NAMES.length],
        hue: 95 + rng() * 55, town: id % 3 !== 2, houses: 3 + Math.floor(rng() * 9),
        trees: 6 + Math.floor(rng() * 16), seed: rng() * 1000,
        landmark: id % 5 === 0 ? LANDMARK_KINDS[(id / 5) % LANDMARK_KINDS.length] : null,
        dockAngle: rng() * Math.PI * 2,
      });
    }
    this.rocks = Array.from({ length: 90 }, () => ({ x: rng() * WORLD.width, y: rng() * WORLD.height, r: 12 + rng() * 26 }));
    this.npcs = Array.from({ length: 14 }, (_, i) => ({
      x: rng() * WORLD.width, y: rng() * WORLD.height, a: rng() * Math.PI * 2,
      speed: 40 + rng() * 50, hue: rng() * 360, name: 'MV ' + ISLAND_NAMES[i * 4 % 60].split(' ')[0],
    }));
    const home = this.islands[0];
    this.player = { x: home.x + home.r + 60, y: home.y, a: 0, vx: 0, vy: 0, mode: 'boat', name: 'You, the postkeeper' };
    this.task = null; this.newTask(rng);
    this.message = 'Deliver the post. The tide rewrites the roads.';
    this.route = [];
    // The storm front: a moving wall of weather that hunts the post boat.
    this.storm = { x: 600, y: 600, a: 0.6, speed: 95, radius: 520 };
    this.deadline = 150; // seconds per delivery before the stamps halve
  }

  newTask(rng = Math.random) {
    const from = this.islands[Math.floor(rng() * this.islands.length)];
    let to = from;
    while (to === from) to = this.islands[Math.floor(rng() * this.islands.length)];
    this.task = { from, to, cargo: CARGO[Math.floor(rng() * CARGO.length)], stage: 'pickup', reward: 20 + Math.floor(Math.hypot(to.x - from.x, to.y - from.y) / 40) };
  }

  tide() { return 0.5 + 0.5 * Math.sin((this.time / TIDE_PERIOD) * Math.PI * 2 - Math.PI / 2); } // 0 low, 1 high
  daylight() { return 0.5 + 0.5 * Math.sin((this.time / DAY_PERIOD) * Math.PI * 2); }
  shoreRadius(island) { return island.r * (1.14 - 0.22 * this.tide()); } // low tide exposes sand roads
  onLand(x, y) { return this.islands.find(i => Math.hypot(i.x - x, i.y - y) < this.shoreRadius(i) * 0.92) || null; }
  nearDock(x, y) { return this.islands.find(i => Math.hypot(i.x - x, i.y - y) < this.shoreRadius(i) + 70) || null; }

  step(dt, input) {
    if (this.over) return;
    this.time += dt;
    const p = this.player;
    // Screen-relative movement: W up-screen, A left, S down, D right, always.
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (input.mouseDown && input.mouseWorld) {
      const dx = input.mouseWorld.x - p.x, dy = input.mouseWorld.y - p.y, d = Math.hypot(dx, dy);
      if (d > 24) { mx = dx / d; my = dy / d; }
    }
    const len = Math.hypot(mx, my) || 1;
    const speed = p.mode === 'boat' ? BOAT.speed : FOOT.speed;
    const accel = p.mode === 'boat' ? 2.2 : 9;
    p.vx += ((mx / len) * speed * (mx || my ? 1 : 0) - p.vx) * Math.min(1, accel * dt);
    p.vy += ((my / len) * speed * (mx || my ? 1 : 0) - p.vy) * Math.min(1, accel * dt);
    if (Math.hypot(p.vx, p.vy) > 12) p.a = Math.atan2(p.vy, p.vx);
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
    const land = this.onLand(nx, ny);
    if (p.mode === 'boat' && land) {
      // Grounding on a sand road at low tide costs hull; bounce off gently.
      if (Math.hypot(p.vx, p.vy) > 150) { this.hull -= 4; this.message = 'Grounded on the sand road! Hull ' + Math.max(0, Math.round(this.hull)) + '%.'; }
      p.vx *= -0.25; p.vy *= -0.25;
    } else if (p.mode === 'foot' && !land && !this.nearDock(nx, ny)) {
      p.vx *= 0.4; p.vy *= 0.4; // wading edge: turn back to shore
    } else { p.x = nx; p.y = ny; }
    p.x = Math.max(30, Math.min(WORLD.width - 30, p.x));
    p.y = Math.max(30, Math.min(WORLD.height - 30, p.y));
    for (const rock of this.rocks) {
      if (p.mode === 'boat' && Math.hypot(rock.x - p.x, rock.y - p.y) < rock.r + 12 && Math.hypot(p.vx, p.vy) > 120) {
        this.hull -= 6; p.vx *= -0.4; p.vy *= -0.4; this.message = 'Reef! Hull ' + Math.max(0, Math.round(this.hull)) + '%.';
      }
    }
    if (input.toggle && this.nearDock(p.x, p.y)) {
      p.mode = p.mode === 'boat' ? 'foot' : 'boat';
      this.message = p.mode === 'foot' ? 'Ashore at ' + this.nearDock(p.x, p.y).name + '. Walk the town, talk, collect.' : 'Back aboard. The tide is ' + (this.tide() > 0.5 ? 'high — deep roads open.' : 'low — sand roads show.');
      input.toggle = false;
    }
    // Task progress: reach the island, on foot or by boat at its dock.
    const target = this.task.stage === 'pickup' ? this.task.from : this.task.to;
    if (Math.hypot(target.x - p.x, target.y - p.y) < this.shoreRadius(target) + 80) {
      if (this.task.stage === 'pickup') {
        this.task.stage = 'deliver';
        this.message = 'Collected ' + this.task.cargo + ' at ' + target.name + '. Sail to ' + this.task.to.name + '.';
        this.route = this.planRoute(p, this.task.to);
      } else {
        this.delivered++; this.hull = Math.min(100, this.hull + 12);
        this.message = 'Delivered ' + this.task.cargo + ' to ' + target.name + '! +' + this.task.reward + ' stamps. (' + this.delivered + '/' + DELIVERIES_TO_WIN + ')';
        if (this.delivered >= DELIVERIES_TO_WIN) { this.won = true; this.over = true; }
        else { this.newTask(); this.route = this.planRoute(p, this.task.from); }
      }
    }
    for (const npc of this.npcs) {
      npc.a += Math.sin(this.time * 0.3 + npc.x * 0.001) * 0.15 * dt;
      npc.x += Math.cos(npc.a) * npc.speed * dt; npc.y += Math.sin(npc.a) * npc.speed * dt;
      if (npc.x < 60 || npc.x > WORLD.width - 60) npc.a = Math.PI - npc.a;
      if (npc.y < 60 || npc.y > WORLD.height - 60) npc.a = -npc.a;
      npc.x = Math.max(40, Math.min(WORLD.width - 40, npc.x));
      npc.y = Math.max(40, Math.min(WORLD.height - 40, npc.y));
    }
    // Storm front chases the player slowly; inside it, hull drains and wind shoves the boat.
    const st = this.storm;
    const desired = Math.atan2(p.y - st.y, p.x - st.x);
    st.a += Math.max(-0.25 * dt, Math.min(0.25 * dt, ((desired - st.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI));
    st.x += Math.cos(st.a) * st.speed * dt; st.y += Math.sin(st.a) * st.speed * dt;
    if (Math.hypot(p.x - st.x, p.y - st.y) < st.radius) {
      this.hull -= 3.2 * dt;
      p.vx += Math.cos(st.a) * 90 * dt; p.vy += Math.sin(st.a) * 90 * dt;
      if (Math.floor(this.time) % 4 === 0) this.message = 'Inside the storm front! Hull draining — sail out of the dark!';
    }
    this.deadline -= dt;
    if (this.deadline <= 0) { this.deadline = 150; this.task.reward = Math.max(5, Math.floor(this.task.reward / 2)); this.message = 'Late! Stamps halved. The storm does not wait.'; }
    if (this.hull <= 0) { this.hull = 0; this.over = true; this.won = false; }
  }

  planRoute(from, to) {
    // Route line through the two nearest waypoint islands, the way the post office charts it.
    const sorted = [...this.islands].sort((a, b) =>
      (Math.hypot(a.x - from.x, a.y - from.y) + Math.hypot(a.x - to.x, a.y - to.y)) -
      (Math.hypot(b.x - from.x, b.y - from.y) + Math.hypot(b.x - to.x, b.y - to.y)));
    const mid = sorted.find(i => i !== to && Math.hypot(i.x - from.x, i.y - from.y) > 500 && Math.hypot(i.x - to.x, i.y - to.y) > 500);
    return mid ? [{ x: from.x, y: from.y }, { x: mid.x, y: mid.y }, { x: to.x, y: to.y }] : [{ x: from.x, y: from.y }, { x: to.x, y: to.y }];
  }
}
