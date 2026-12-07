// Pitch Legends — shared constants: pitch geometry, timings and palette.
// One job: every magic number the rest of the game agrees on lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Pitch rectangle (top-down), with goals on the left and right ends.
export const PITCH = {
  x: 140, y: 110, w: 1000, h: 500,
  goalMouth: 150,          // height of the goal opening
  goalDepth: 34,           // how far the net sticks out past the line
  centreY: 360,
};
export const GOAL_LEFT_X = PITCH.x;
export const GOAL_RIGHT_X = PITCH.x + PITCH.w;
export const GOAL_TOP = PITCH.centreY - PITCH.goalMouth / 2;
export const GOAL_BOTTOM = PITCH.centreY + PITCH.goalMouth / 2;

// Match clock: each half is this many real seconds; the on-screen clock
// maps it onto a 45:00 half so a full match takes about three minutes.
export const HALF_SECONDS = 90;
export const MATCH_MINUTES_PER_HALF = 45;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

export const COLORS = {
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  grassEdge: '#1d6b34',
  line: 'rgba(255,255,255,0.92)',
  stand: '#173a24',
  standRoof: '#0f2a1a',
  crowdDot: ['#f5d76e', '#e74c3c', '#3498db', '#ecf0f1', '#9b59b6', '#f39c12'],
  homeKit: '#e8442e',       // Ember FC — ember red
  homeTrim: '#ffd23e',
  homeSkin: '#f2c79b',
  awayKit: '#2471d8',       // Azure Rovers — azure blue
  awayTrim: '#ffffff',
  awaySkin: '#8a5a3b',
  ball: '#f8f8f2',
  ballPanel: '#222222',
  hudBg: 'rgba(8, 24, 14, 0.88)',
  hudText: '#ffffff',
  gold: '#ffd23e',
};

export const DIFFICULTY = {
  amateur: { label: 'Amateur', cpuSpeed: 0.86, cpuReact: 0.55, shotError: 46, passError: 30, gkReach: 0.8 },
  semipro: { label: 'Semi-Pro', cpuSpeed: 1.0, cpuReact: 0.8, shotError: 30, passError: 18, gkReach: 1.0 },
  pro: { label: 'Pro', cpuSpeed: 1.13, cpuReact: 1.0, shotError: 16, passError: 9, gkReach: 1.18 },
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }
