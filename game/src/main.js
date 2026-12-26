// TIDEPOST entry point: fixed-step loop, screens, screenshot staging.
import { VIEW, STEP } from './config.js';
import { World } from './world.js';
import { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { makeInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const world = new World(seed);
const input = makeInput(canvas, world, VIEW);
let screen = SCREEN_TITLE;

if (params.get('shot')) {
  screen = stageShot(params.get('shot'), world);
  draw(ctx, world, screen);
} else {
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000); last = now;
    while (acc >= STEP) {
      acc -= STEP;
      if (screen === SCREEN_TITLE && input.started) { screen = SCREEN_PLAY; input.started = false; }
      else if (screen === SCREEN_PLAY) {
        world.step(STEP, input);
        if (world.over) screen = SCREEN_OVER;
      } else if (screen === SCREEN_OVER && (input.restart || input.started)) {
        world.reset(); screen = SCREEN_PLAY; input.restart = false; input.started = false;
      }
      if (input.restart && screen === SCREEN_PLAY) { world.reset(); input.restart = false; }
    }
    draw(ctx, world, screen);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
