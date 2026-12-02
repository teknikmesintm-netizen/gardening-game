// Golden Sprout — keyboard and mouse input. The canvas reports clicks in its
// own 1280x720 coordinates whatever size it is shown at, and keys are tracked
// both as held-down and as just-pressed (edge) sets the main loop drains.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';

export function createInput(canvas) {
  const input = {
    keysDown: new Set(),
    keysPressed: new Set(),
    clicks: [],
    mouse: { x: 0, y: 0 },
  };

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  }

  window.addEventListener('keydown', (event) => {
    const gameKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
    if (gameKeys.includes(event.code)) event.preventDefault();
    if (!event.repeat) input.keysPressed.add(event.code);
    input.keysDown.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keysDown.delete(event.code);
  });
  canvas.addEventListener('mousemove', (event) => {
    input.mouse = canvasPoint(event.clientX, event.clientY);
  });
  canvas.addEventListener('click', (event) => {
    input.clicks.push(canvasPoint(event.clientX, event.clientY));
  });

  input.wasPressed = (code) => input.keysPressed.has(code);
  input.isDown = (code) => input.keysDown.has(code);
  input.endFrame = () => input.keysPressed.clear();
  input.takeClicks = () => input.clicks.splice(0, input.clicks.length);
  return input;
}
