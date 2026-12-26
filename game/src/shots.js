// Screenshot scenes (?shot=title|map|sail|town): real world state, staged by playing the rules.
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';

export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    // Sail a little so the title sits over a living harbour, not an empty sea.
    for (let i = 0; i < 240; i++) world.step(1 / 60, { right: i < 150, down: i >= 150, toggle: false });
    return SCREEN_TITLE;
  }
  if (name === 'town') {
    const island = world.islands.find(i => i.landmark === 'lighthouse') || world.islands[5];
    world.player.x = island.x + 60; world.player.y = island.y + 30; world.player.mode = 'foot';
    world.task.from = island; world.task.to = world.islands[23]; world.task.stage = 'deliver'; world.task.cargo = 'tide charts';
    world.route = world.planRoute(world.player, world.task.to);
    for (let i = 0; i < 60; i++) world.step(1 / 60, { right: i % 60 < 30, toggle: false });
    world.player.mode = 'foot'; world.delivered = 3;
    world.message = 'Ashore at ' + island.name + '. The lighthouse keeper signed for the tide charts.';
    return SCREEN_PLAY;
  }
  if (name === 'end') {
    world.delivered = 12; world.won = true; world.over = true;
    return SCREEN_OVER;
  }
  // sail: mid-route between islands, route line and beacon visible, some deliveries done.
  world.delivered = 5; world.hull = 82;
  const a = world.islands[10], b = world.islands[23];
  world.task.from = a; world.task.to = b; world.task.stage = 'deliver'; world.task.cargo = 'wedding cake';
  world.player.x = a.x + (b.x - a.x) * 0.42; world.player.y = a.y + (b.y - a.y) * 0.42;
  world.player.a = Math.atan2(b.y - a.y, b.x - a.x); world.player.mode = 'boat';
  world.route = [{ x: world.player.x, y: world.player.y }, { x: b.x, y: b.y }];
  world.storm.x = world.player.x - 430; world.storm.y = world.player.y - 190;
  world.message = 'Collected wedding cake at ' + a.name + '. Sail to ' + b.name + ' — storm behind you!';
  for (let i = 0; i < 120; i++) world.step(1 / 60, { right: Math.cos(world.player.a) > 0, left: Math.cos(world.player.a) <= 0, down: Math.sin(world.player.a) > 0, up: Math.sin(world.player.a) <= 0, toggle: false });
  return SCREEN_PLAY;
}
