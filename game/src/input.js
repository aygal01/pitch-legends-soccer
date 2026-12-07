// Pitch Legends — keyboard and mouse input.
// One job: turn raw DOM events into a clean, per-frame input state the
// match logic reads (held keys, edge-triggered presses, mouse position).

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();   // edge-triggered: cleared once per frame
    this.mouseX = 0;
    this.mouseY = 0;
    this.mousePressed = false;
    this.mouseClicked = false;  // edge-triggered, cleared once per frame
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      this.keys.delete(k);
    });
    window.addEventListener('blur', () => { this.keys.clear(); });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      // Map to the game's logical 1280x720 coordinates, whatever the
      // display size or device pixel ratio.
      this.mouseX = (e.clientX - r.left) * (1280 / r.width);
      this.mouseY = (e.clientY - r.top) * (720 / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.mousePressed = true; this.mouseClicked = true; }
    });
    window.addEventListener('mouseup', () => { this.mousePressed = false; });
  }

  held(...names) { return names.some((n) => this.keys.has(n)); }
  wasPressed(...names) { return names.some((n) => this.pressed.has(n)); }

  // Movement vector from WASD / arrow keys, normalised.
  moveVector() {
    let x = 0, y = 0;
    if (this.held('a', 'ArrowLeft')) x -= 1;
    if (this.held('d', 'ArrowRight')) x += 1;
    if (this.held('w', 'ArrowUp')) y -= 1;
    if (this.held('s', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x, y };
  }

  endFrame() {
    this.pressed.clear();
    this.mouseClicked = false;
  }
}
