// STARFALL CHART — keyboard and mouse: one live set of held keys, the mouse in
// screen pixels, and a queue of clicks the game consumes one per frame.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, inside: false },
    clicks: [], // {x, y} in canvas CSS pixels, consumed by the game loop
    onFirstGesture: null,
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (input.onFirstGesture) input.onFirstGesture();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouse.inside = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clicks.push({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    if (input.onFirstGesture) input.onFirstGesture();
  });
  return input;
}

/** True while the key is held. */
export function keyDown(input, code) {
  return input.keys.has(code);
}

/** Take and clear the click queue. */
export function takeClicks(input) {
  const clicks = input.clicks;
  input.clicks = [];
  return clicks;
}
