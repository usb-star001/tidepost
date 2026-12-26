// Keyboard and mouse input. Movement keys are screen-relative by construction.
export function makeInput(canvas, world, view) {
  const input = { up: false, down: false, left: false, right: false, toggle: false, mouseDown: false, mouseWorld: null, started: false, restart: false };
  const keys = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
  addEventListener('keydown', (e) => {
    if (keys[e.code]) { input[keys[e.code]] = true; e.preventDefault(); }
    if (e.code === 'KeyE') input.toggle = true;
    if (e.code === 'Enter' || e.code === 'Space') input.started = true;
    if (e.code === 'KeyR') input.restart = true;
  });
  addEventListener('keyup', (e) => { if (keys[e.code]) input[keys[e.code]] = false; });
  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / rect.width * view.width;
    const sy = (e.clientY - rect.top) / rect.height * view.height;
    const camX = Math.max(0, Math.min(5200 - view.width, world.player.x - view.width / 2));
    const camY = Math.max(0, Math.min(3400 - view.height, world.player.y - view.height / 2));
    return { x: sx + camX, y: sy + camY };
  }
  canvas.addEventListener('pointerdown', (e) => { input.mouseDown = true; input.started = true; input.mouseWorld = toWorld(e); });
  canvas.addEventListener('pointermove', (e) => { if (input.mouseDown) input.mouseWorld = toWorld(e); });
  addEventListener('pointerup', () => { input.mouseDown = false; });
  return input;
}
