// Pitch Legends — the ball.
// One job: ball physics — friction, wall and post bounces, goal detection,
// and the little hop a struck shot makes (height + shadow).

import { PITCH, GOAL_LEFT_X, GOAL_RIGHT_X, GOAL_TOP, GOAL_BOTTOM, BALL_RADIUS, clamp } from './constants.js';

export class Ball {
  constructor() {
    this.reset(PITCH.x + PITCH.w / 2, PITCH.centreY);
    this.lastTouch = null;   // team id that last touched it
    this.lastKicker = null;  // player who last struck it
  }

  reset(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.z = 0;      // height above the turf (a shot rises)
    this.vz = 0;
    this.spin = 0;
  }

  kick(angle, power, kicker) {
    this.vx = Math.cos(angle) * power;
    this.vy = Math.sin(angle) * power;
    if (power > 620) { this.vz = (power - 620) * 0.55; }
    this.lastKicker = kicker || null;
    if (kicker) this.lastTouch = kicker.teamId;
  }

  update(dt, onGoal, onBounce) {
    const FRICTION = Math.pow(0.62, dt); // rolling resistance
    this.vx *= FRICTION; this.vy *= FRICTION;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: gravity pulls a rising ball back to the turf.
    if (this.z > 0 || this.vz !== 0) {
      this.vz -= 1500 * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) { this.z = 0; this.vz = 0; if (Math.hypot(this.vx, this.vy) > 120 && onBounce) onBounce(); }
    }
    this.spin += Math.hypot(this.vx, this.vy) * dt * 0.02;

    const inMouth = this.y > GOAL_TOP + 2 && this.y < GOAL_BOTTOM - 2;
    // Goal-line crossings inside the mouth are goals; outside it, posts bounce.
    if (this.x - BALL_RADIUS <= GOAL_LEFT_X) {
      if (inMouth && this.z < 26) { onGoal('left'); return 'goal'; }
      if (this.x < GOAL_LEFT_X + BALL_RADIUS) { this.x = GOAL_LEFT_X + BALL_RADIUS; this.vx = Math.abs(this.vx) * 0.55; if (onBounce) onBounce(); }
    }
    if (this.x + BALL_RADIUS >= GOAL_RIGHT_X) {
      if (inMouth && this.z < 26) { onGoal('right'); return 'goal'; }
      if (this.x > GOAL_RIGHT_X - BALL_RADIUS) { this.x = GOAL_RIGHT_X - BALL_RADIUS; this.vx = -Math.abs(this.vx) * 0.55; if (onBounce) onBounce(); }
    }
    // Top and bottom touchlines.
    if (this.y - BALL_RADIUS < PITCH.y) { this.y = PITCH.y + BALL_RADIUS; this.vy = Math.abs(this.vy) * 0.5; }
    if (this.y + BALL_RADIUS > PITCH.y + PITCH.h) { this.y = PITCH.y + PITCH.h - BALL_RADIUS; this.vy = -Math.abs(this.vy) * 0.5; }
    // Goal posts: small solid circles at the mouth corners.
    for (const px of [GOAL_LEFT_X, GOAL_RIGHT_X]) {
      for (const py of [GOAL_TOP, GOAL_BOTTOM]) {
        const dx = this.x - px, dy = this.y - py;
        const d = Math.hypot(dx, dy);
        if (d < BALL_RADIUS + 4 && d > 0.01) {
          const nx = dx / d, ny = dy / d;
          const dot = this.vx * nx + this.vy * ny;
          if (dot < 0) { this.vx -= 2 * dot * nx; this.vy -= 2 * dot * ny; this.vx *= 0.7; this.vy *= 0.7; if (onBounce) onBounce(); }
        }
      }
    }
    return null;
  }

  speed() { return Math.hypot(this.vx, this.vy); }

  // The ball is "loose" when nobody is dribbling it and it is moving slowly.
  isLoose() { return this.speed() < 60 && this.z === 0; }
}
