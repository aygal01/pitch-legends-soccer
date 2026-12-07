// Pitch Legends — entry point.
// One job: wire the canvas, input, match, menu and renderer together and
// run the frame loop. Nothing here knows how soccer works; the Match does.

import { VIEW_W, VIEW_H } from './constants.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { Match } from './match.js';
import { Renderer } from './render.js';
import { Menu } from './ui.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

const input = new Input(canvas);
const sound = new SoundEngine();
const match = new Match(sound);
const renderer = new Renderer(canvas);
const menu = new Menu(match, sound);

renderer.resize();
window.addEventListener('resize', () => renderer.resize());
sound.startMusic();

let last = performance.now();
let announced = '';

function setStatus(text) {
  if (text !== announced) {
    announced = text;
    statusEl.textContent = text;
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Esc from a finished or paused game returns to the menu.
  if ((match.phase === 'fulltime' || match.phase === 'shootout-done' || match.paused) && input.wasPressed('Escape')) {
    match.backToMenu();
    sound.startMusic();
  }
  if ((match.phase === 'fulltime' || match.phase === 'shootout-done') && input.wasPressed('Enter')) {
    if (match.mode === 'match') match.startMatch(match.difficultyKey);
    else if (match.mode === 'shootout') match.startShootout(match.difficultyKey);
  }

  if (match.mode === 'menu') {
    menu.handleInput(input);
  } else {
    match.update(dt, input);
    if (match.phase === 'shootout-flight') match.updateShootoutFlight(dt);
  }

  renderer.draw(match, input);
  if (match.mode === 'menu') menu.draw(renderer.ctx);

  // Screen-reader status line.
  if (match.mode === 'menu') setStatus('Pitch Legends menu. Choose Play a Match, Penalty Shootout or Practice.');
  else if (match.phase === 'fulltime') setStatus(`Full time. ${match.score.home} to ${match.score.away}. ${match.resultText()}`);
  else if (match.phase === 'goal') setStatus(match.message);
  else setStatus(`${match.score.home} to ${match.score.away}, ${match.clockText()}, ${match.halfLabel()}.`);

  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Test hook: the automated play-test drives the match through this handle.
// It exposes state only; it adds no cheat, shortcut or hidden mode to the game.
window.__pitchLegends = { match, sound, input, renderer };
