// Pitch Legends — players.
// One job: a footballer — movement, stamina, dribbling, tackling and the
// CPU brain that drives every non-human player (including goalkeepers).

import { PITCH, GOAL_LEFT_X, GOAL_RIGHT_X, GOAL_TOP, GOAL_BOTTOM, PLAYER_RADIUS, clamp, dist, angleTo, lerp } from './constants.js';
import { TEAMS } from './teams.js';

const BASE_SPEED = 205;
const SPRINT_MULT = 1.38;

export class Player {
  constructor(teamId, def, x, y) {
    this.teamId = teamId;
    this.team = TEAMS[teamId];
    this.role = def.role;
    this.number = def.number;
    this.name = def.name;
    this.homeX = x; this.homeY = y;   // formation anchor
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.facing = teamId === 'home' ? 0 : Math.PI;
    this.stamina = 100;
    this.sprinting = false;
    this.tackleCooldown = 0;
    this.lunge = 0;              // tackle lunge timer (visual + burst)
    this.aiTimer = 0;            // CPU re-think timer
    this.aiTarget = null;        // {x, y} the CPU is steering toward
    this.hasBall = false;
    this.flash = 0;              // hit flash timer
  }

  get attackDir() { return this.teamId === 'home' ? 1 : -1; }
  get goalX() { return this.teamId === 'home' ? GOAL_RIGHT_X : GOAL_LEFT_X; }
  get ownGoalX() { return this.teamId === 'home' ? GOAL_LEFT_X : GOAL_RIGHT_X; }

  speedCap(difficulty) {
    const mult = this.role === 'GK' ? 0.92 : 1;
    return BASE_SPEED * mult * (difficulty ? difficulty.cpuSpeed : 1);
  }

  // Move toward (tx, ty) at up to `cap` px/s; returns true when arrived.
  steer(tx, ty, cap, dt) {
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { this.vx *= 0.8; this.vy *= 0.8; return true; }
    const sp = Math.min(cap, d / Math.max(dt, 0.001));
    this.vx = (dx / d) * sp;
    this.vy = (dy / d) * sp;
    this.facing = Math.atan2(this.vy, this.vx);
    return false;
  }

  // Human-controlled movement: direction vector, sprint flag, stamina.
  drive(mx, my, sprint, dt) {
    this.sprinting = sprint && this.stamina > 8 && (mx !== 0 || my !== 0);
    let cap = BASE_SPEED * (this.sprinting ? SPRINT_MULT : 1);
    if (this.stamina < 15) cap *= 0.82;
    if (this.lunge > 0) cap *= 1.5;
    this.vx = mx * cap;
    this.vy = my * cap;
    if (mx !== 0 || my !== 0) this.facing = Math.atan2(my, mx);
    if (this.sprinting) this.stamina = Math.max(0, this.stamina - 26 * dt);
    else this.stamina = Math.min(100, this.stamina + 13 * dt);
  }

  integrate(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Stay on the pitch: a little room behind the goal line so a keeper
    // can fetch a ball from the net, but never up into the stands.
    this.x = clamp(this.x, PITCH.x - 34, PITCH.x + PITCH.w + 34);
    this.y = clamp(this.y, PITCH.y - 8, PITCH.y + PITCH.h + 8);
    if (this.tackleCooldown > 0) this.tackleCooldown -= dt;
    if (this.lunge > 0) this.lunge -= dt;
    if (this.flash > 0) this.flash -= dt;
  }

  // Tackle: a short lunge. If an opposing ball-carrier is in reach, the
  // ball pops loose. Returns true when a tackle was attempted.
  tackle(ball, carrier) {
    if (this.tackleCooldown > 0 || this.lunge > 0) return false;
    this.tackleCooldown = 0.9;
    this.lunge = 0.22;
    if (carrier && carrier.teamId !== this.teamId) {
      const d = dist(this.x, this.y, carrier.x, carrier.y);
      if (d < PLAYER_RADIUS + 26) {
        const a = angleTo(carrier.x, carrier.y, this.x, this.y) + (Math.random() - 0.5) * 0.9;
        ball.kick(a, 260 + Math.random() * 120, this);
        carrier.hasBall = false;
        ball.lastTouch = this.teamId;
        return true;
      }
    }
    return false;
  }

  // ---- CPU brain -------------------------------------------------------
  // Decides where to run and what to do with the ball, re-thinking on a
  // timer scaled by difficulty (better teams react faster).
  think(dt, game) {
    this.aiTimer -= dt;
    const diff = game.difficulty;
    const ball = game.ball;
    const myTeam = game.players.filter((p) => p.teamId === this.teamId);
    const foes = game.players.filter((p) => p.teamId !== this.teamId);
    const ourBall = ball.lastTouch === this.teamId || (game.carrier && game.carrier.teamId === this.teamId);
    const iAmCarrier = game.carrier === this;
    const goalY = PITCH.centreY;
    // Ends can swap at half-time: always ask the match which goal we attack.
    const goalX = game.goalXFor(this.teamId);
    const ownGoalX = game.goalXFor(this.teamId === 'home' ? 'away' : 'home');
    const attackDir = game.attackDirFor(this.teamId);

    if (this.aiTimer <= 0) {
      this.aiTimer = (0.22 + Math.random() * 0.18) / diff.cpuReact;
      this.aiTarget = null;

      if (this.role === 'GK') {
        // Guard the line: stand between the ball and the goal centre,
        // stepping out when the ball comes close.
        // Step out from the goal line toward the field as the ball nears.
        // (attackDir points upfield, which is also out of our own goal.)
        const t = clamp((ball.x - ownGoalX) / (PITCH.w * 0.45), 0, 1);
        const gx = ownGoalX + attackDir * (26 + t * 40);
        const gy = clamp(lerp(PITCH.centreY, ball.y, 0.55), GOAL_TOP + 8, GOAL_BOTTOM - 8);
        this.aiTarget = { x: gx, y: gy };
        // Rush a loose ball that rolls into the box.
        if (ball.isLoose() && Math.abs(ball.x - ownGoalX) < 190 && ball.y > GOAL_TOP - 60 && ball.y < GOAL_BOTTOM + 60) {
          this.aiTarget = { x: ball.x, y: ball.y };
        }
      } else if (iAmCarrier) {
        // With the ball: dribble at goal, pass if pressed, shoot in range.
        const dGoal = dist(this.x, this.y, goalX, goalY);
        const presser = foes.reduce((best, f) => Math.min(best, dist(this.x, this.y, f.x, f.y)), 9999);
        if (dGoal < 250 && Math.random() < 0.5) {
          game.cpuShoot(this, diff);
        } else if (presser < 46 && Math.random() < 0.75) {
          game.cpuPass(this, diff);
        } else {
          // Dribble toward goal, veering away from the nearest foe.
          const near = foes.reduce((a, b) => (dist(this.x, this.y, a.x, a.y) < dist(this.x, this.y, b.x, b.y) ? a : b));
          let ax = goalX, ay = goalY + (Math.random() - 0.5) * 160;
          if (dist(this.x, this.y, near.x, near.y) < 70) { ay += (this.y < near.y ? -90 : 90); }
          this.aiTarget = { x: ax, y: ay };
        }
      } else if (ourBall) {
        // Support the carrier: spread out ahead of the ball.
        const lane = this.role === 'FW' ? 0.75 : 0.45;
        const tx = this.homeX + (ball.x - this.homeX) * 0.35 + attackDir * 90 * lane;
        const spread = this.number % 2 === 0 ? -70 : 70;
        this.aiTarget = { x: clamp(tx, PITCH.x + 30, PITCH.x + PITCH.w - 30), y: clamp(ball.y + spread, PITCH.y + 30, PITCH.y + PITCH.h - 30) };
      } else {
        // Defending: the closest outfielder chases, the rest hold shape.
        const chasers = myTeam.filter((p) => p.role !== 'GK')
          .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
        if (chasers[0] === this || chasers[1] === this) {
          const lead = 0.12; // cut off where the ball is going
          this.aiTarget = { x: ball.x + ball.vx * lead, y: ball.y + ball.vy * lead };
        } else {
          // Drop goal-side of the ball, near the formation anchor.
          const tx = clamp(this.homeX + (ball.x - this.homeX) * 0.45, PITCH.x + 20, PITCH.x + PITCH.w - 20);
          const ty = clamp(this.homeY + (ball.y - this.homeY) * 0.45, PITCH.y + 20, PITCH.y + PITCH.h - 20);
          this.aiTarget = { x: tx, y: ty };
        }
        // Steal a loose ball on contact is handled by the match loop.
      }
    }

    if (this.aiTarget) {
      const cap = this.speedCap(diff) * (iAmCarrier ? 0.94 : 1);
      this.steer(this.aiTarget.x, this.aiTarget.y, cap, dt);
    }
    if (!this.sprinting) this.stamina = Math.min(100, this.stamina + 13 * dt);
  }
}
