// Pitch Legends — the match.
// One job: the match state machine — kickoff, play, goals, halves, full
// time, penalty shootouts and practice — plus passing, shooting, switching
// and the stats the full-time screen shows.

import { PITCH, GOAL_LEFT_X, GOAL_RIGHT_X, GOAL_TOP, GOAL_BOTTOM, HALF_SECONDS, MATCH_MINUTES_PER_HALF, PLAYER_RADIUS, DIFFICULTY, clamp, dist, angleTo, lerp } from './constants.js';
import { TEAMS, SQUADS, kickoffSpots } from './teams.js';
import { Ball } from './ball.js';
import { Player } from './players.js';

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.mode = 'menu';          // menu | match | shootout | practice
    this.phase = 'menu';         // menu | kickoff | play | goal | halftime | fulltime | aim | gk | shootout-done
    this.phaseTimer = 0;
    this.difficultyKey = 'semipro';
    this.difficulty = null;
    this.players = [];
    this.ball = new Ball();
    this.carrier = null;
    this.controlled = null;      // the human's player
    this.score = { home: 0, away: 0 };
    this.half = 1;
    this.clock = 0;              // seconds into the current half
    this.paused = false;
    this.swapEnds = false;       // second half: teams attack the other way
    this.goalFlash = 0;
    this.goalScorer = null;
    this.crowdRoar = 0;          // 0..1, drives the crowd animation
    this.stats = { shots: { home: 0, away: 0 }, saves: { home: 0, away: 0 }, possession: { home: 0, away: 0 } };
    this.message = '';
    this.messageTimer = 0;
    // Shootout state
    this.so = null;
    // Shot charging (human)
    this.charge = 0;
    this.charging = false;
    this.stealTimer = 0;
  }

  // ---- helpers ----------------------------------------------------------
  goalXFor(teamId) {
    const homeRight = !this.swapEnds;
    if (teamId === 'home') return homeRight ? GOAL_RIGHT_X : GOAL_LEFT_X;
    return homeRight ? GOAL_LEFT_X : GOAL_RIGHT_X;
  }
  attackDirFor(teamId) {
    return this.goalXFor(teamId) === GOAL_RIGHT_X ? 1 : -1;
  }
  teamPlayers(teamId) { return this.players.filter((p) => p.teamId === teamId); }

  setDifficulty(key) {
    this.difficultyKey = key;
    this.difficulty = DIFFICULTY[key];
  }

  buildSquads() {
    this.players = [];
    for (const teamId of ['home', 'away']) {
      const attackRight = this.attackDirFor(teamId) === 1;
      SQUADS[teamId].forEach((def) => {
        const fx = attackRight ? def.fx : 1 - def.fx;
        const x = PITCH.x + PITCH.w * fx;
        const y = PITCH.y + PITCH.h * def.fy;
        this.players.push(new Player(teamId, def, x, y));
      });
    }
  }

  // ---- mode entry -------------------------------------------------------
  startMatch(difficultyKey) {
    this.difficultyKey = difficultyKey;
    this.difficulty = DIFFICULTY[difficultyKey];
    this.mode = 'match';
    this.score = { home: 0, away: 0 };
    this.half = 1;
    this.clock = 0;
    this.swapEnds = false;
    this.stats = { shots: { home: 0, away: 0 }, saves: { home: 0, away: 0 }, possession: { home: 0, away: 0 } };
    this.buildSquads();
    this.kickoff('home');
  }

  startShootout(difficultyKey) {
    this.difficultyKey = difficultyKey;
    this.difficulty = DIFFICULTY[difficultyKey];
    this.mode = 'shootout';
    this.so = {
      round: 1, turn: 'human', humanKicks: 0, cpuKicks: 0,
      score: { home: 0, away: 0 }, result: '', power: 0.5, powerDir: 1,
      aimX: GOAL_RIGHT_X, aimY: PITCH.centreY, resolveTimer: 0, done: false,
    };
    this.score = { home: 0, away: 0 };
    this.buildSquads();
    this.setupShootoutKick();
  }

  startPractice() {
    this.mode = 'practice';
    this.phase = 'play';
    this.score = { home: 0, away: 0 };
    this.buildSquads();
    this.ball.reset(PITCH.x + PITCH.w / 2, PITCH.centreY);
    this.controlled = this.teamPlayers('home').find((p) => p.role === 'FW');
    this.controlled.hasBall = true;
    this.carrier = this.controlled;
    this.ball.lastTouch = 'home';
    this.message = 'Practice — dribble, pass and shoot at the keeper. R resets the ball.';
    this.messageTimer = 4;
  }

  backToMenu() {
    this.mode = 'menu';
    this.phase = 'menu';
    this.paused = false;
    this.so = null;
    this.players = [];
    this.ball.reset(PITCH.x + PITCH.w / 2, PITCH.centreY);
  }

  // ---- kickoff / restarts ----------------------------------------------
  kickoff(teamId) {
    this.phase = 'kickoff';
    this.phaseTimer = 1.1;
    this.carrier = null;
    const attackRight = this.attackDirFor(teamId) === 1;
    const spots = kickoffSpots(attackRight);
    const kickTeam = this.teamPlayers(teamId);
    const otherTeam = this.teamPlayers(teamId === 'home' ? 'away' : 'home');
    kickTeam.forEach((p, i) => {
      const s = spots[Math.min(i, spots.length - 1)];
      p.x = PITCH.x + PITCH.w * s.x;
      p.y = PITCH.y + PITCH.h * s.y;
      p.vx = 0; p.vy = 0; p.hasBall = false; p.stamina = 100;
    });
    otherTeam.forEach((p) => {
      p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0; p.hasBall = false;
    });
    // Mirror the other team's formation across the centre line.
    otherTeam.forEach((p) => {
      const def = SQUADS[p.teamId].find((d) => d.number === p.number);
      const fx = this.attackDirFor(p.teamId) === 1 ? def.fx : 1 - def.fx;
      p.x = PITCH.x + PITCH.w * fx;
      p.y = PITCH.y + PITCH.h * def.fy;
    });
    this.ball.reset(PITCH.x + PITCH.w / 2, PITCH.centreY);
    this.ball.lastTouch = teamId;
    const taker = kickTeam.find((p) => p.role === 'FW') || kickTeam[0];
    this.controlled = teamId === 'home' ? taker : this.nearestToBall('home');
    this.carrier = taker;
    taker.hasBall = true;
    this.sound.whistle('kickoff');
  }

  nearestToBall(teamId) {
    return this.teamPlayers(teamId)
      .sort((a, b) => dist(a.x, a.y, this.ball.x, this.ball.y) - dist(b.x, b.y, this.ball.x, this.ball.y))[0];
  }

  switchPlayer() {
    if (this.mode === 'shootout') return;
    const mates = this.teamPlayers('home').filter((p) => p !== this.controlled);
    const next = mates.sort((a, b) => dist(a.x, a.y, this.ball.x, this.ball.y) - dist(b.x, b.y, this.ball.x, this.ball.y))[0];
    if (next) { this.controlled = next; this.sound.click(); }
  }

  // ---- human actions ----------------------------------------------------
  humanPass(targetPoint) {
    const me = this.controlled;
    if (!me || this.carrier !== me) return;
    const mates = this.teamPlayers('home').filter((p) => p !== me);
    let best = null, bestScore = -1;
    for (const m of mates) {
      let score = 0;
      if (targetPoint) {
        // Pass toward the clicked point: prefer the mate nearest that point.
        score = 1000 - dist(m.x, m.y, targetPoint.x, targetPoint.y);
      } else {
        // Pass to the mate most open and furthest upfield.
        const a = angleTo(me.x, me.y, m.x, m.y);
        const facingScore = Math.cos(a - me.facing);
        const forward = (m.x - me.x) * this.attackDirFor('home');
        const nearestFoe = Math.min(...this.teamPlayers('away').map((f) => dist(m.x, m.y, f.x, f.y)));
        score = facingScore * 220 + forward * 0.6 + Math.min(nearestFoe, 120);
      }
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (!best) return;
    const lead = 0.18;
    const tx = best.x + best.vx * lead, ty = best.y + best.vy * lead;
    const a = angleTo(me.x, me.y, tx, ty);
    const power = clamp(dist(me.x, me.y, tx, ty) * 2.6, 300, 560);
    this.ball.kick(a, power, me);
    me.hasBall = false;
    this.carrier = null;
    this.sound.pass();
  }

  humanShoot() {
    const me = this.controlled;
    if (!me || this.carrier !== me) return;
    const goalX = this.goalXFor('home');
    const d = dist(me.x, me.y, goalX, PITCH.centreY);
    const charge = this.charge; // 0..1 while holding shoot
    const power = 640 + charge * 320;
    // Aim: corners open up with charge; a rushed shot stays central.
    const spread = 34 + charge * 34;
    const aimY = clamp(PITCH.centreY + (me.y < PITCH.centreY ? -spread : spread) * (0.5 + Math.random() * 0.5), GOAL_TOP + 12, GOAL_BOTTOM - 12);
    const a = angleTo(me.x, me.y, goalX, aimY) + (Math.random() - 0.5) * 0.05;
    this.ball.kick(a, power, me);
    me.hasBall = false;
    this.carrier = null;
    this.stats.shots.home++;
    this.sound.kick(0.7 + charge * 0.5);
    this.charge = 0;
  }

  cpuPass(player, diff) {
    const mates = this.teamPlayers(player.teamId).filter((p) => p !== player);
    const goalX = this.goalXFor(player.teamId);
    let best = mates[0], bestScore = -1;
    for (const m of mates) {
      const forward = (m.x - player.x) * this.attackDirFor(player.teamId);
      const openness = Math.min(...this.teamPlayers('home').map((f) => dist(m.x, m.y, f.x, f.y)));
      const s = forward * 0.8 + Math.min(openness, 120) + Math.random() * 40;
      if (s > bestScore) { bestScore = s; best = m; }
    }
    const a = angleTo(player.x, player.y, best.x, best.y) + (Math.random() - 0.5) * (diff.passError / 100);
    const power = clamp(dist(player.x, player.y, best.x, best.y) * 2.6, 300, 560);
    this.ball.kick(a, power, player);
    player.hasBall = false;
    this.carrier = null;
    this.sound.pass();
  }

  cpuShoot(player, diff) {
    const goalX = this.goalXFor(player.teamId);
    const aimY = clamp(PITCH.centreY + (Math.random() - 0.5) * (GOAL_BOTTOM - GOAL_TOP - 40) * (1 - diff.shotError / 60), GOAL_TOP + 10, GOAL_BOTTOM - 10);
    const a = angleTo(player.x, player.y, goalX, aimY) + (Math.random() - 0.5) * (diff.shotError / 160);
    this.ball.kick(a, 680 + Math.random() * 160, player);
    player.hasBall = false;
    this.carrier = null;
    this.stats.shots[player.teamId]++;
    this.sound.kick(0.9);
  }

  // ---- goals ------------------------------------------------------------
  onGoal(side) {
    // Map the goal mouth crossed to the team that attacked that end.
    const scorer = this.goalXFor('home') === (side === 'right' ? GOAL_RIGHT_X : GOAL_LEFT_X) ? 'home' : 'away';
    this.score[scorer]++;
    this.goalScorer = scorer;
    this.goalFlash = 1;
    this.crowdRoar = 1;
    this.phase = 'goal';
    this.phaseTimer = 3.0;
    this.carrier = null;
    this.players.forEach((p) => { p.hasBall = false; });
    this.sound.cheer(true);
    this.sound.whistle('goal');
    this.message = scorer === 'home' ? `GOAL! ${TEAMS.home.name} score!` : `Goal — ${TEAMS.away.name}.`;
    this.messageTimer = 3;
  }

  endHalf() {
    if (this.half === 1) {
      this.half = 2;
      this.swapEnds = true;
      this.clock = 0;
      this.phase = 'halftime';
      this.phaseTimer = 0;
      this.sound.whistle('half');
    } else {
      this.phase = 'fulltime';
      this.phaseTimer = 0;
      this.sound.whistle('full');
      if (this.score.home > this.score.away) this.sound.cheer(true);
    }
  }

  // ---- shootout ---------------------------------------------------------
  setupShootoutKick() {
    const so = this.so;
    const spotX = this.goalXFor('away') - this.attackDirFor('home') * 300;
    this.ball.reset(spotX, PITCH.centreY);
    this.ball.lastTouch = 'home';
    this.carrier = null;
    this.players.forEach((p) => { p.hasBall = false; p.vx = 0; p.vy = 0; });
    const gk = this.teamPlayers('away').find((p) => p.role === 'GK');
    gk.x = this.goalXFor('away') - this.attackDirFor('away') * 24;
    gk.y = PITCH.centreY;
    const shooter = this.teamPlayers('home').find((p) => p.number === 10);
    shooter.x = spotX - this.attackDirFor('home') * 26;
    shooter.y = PITCH.centreY;
    this.controlled = shooter;
    if (so.turn === 'human') {
      this.phase = 'aim';
      so.aimY = PITCH.centreY;
      so.power = 0.5; so.powerDir = 1;
    } else {
      this.phase = 'gk';
      const myGk = this.teamPlayers('home').find((p) => p.role === 'GK');
      myGk.x = this.goalXFor('home') + (this.attackDirFor('home') === 1 ? -24 : 24);
      myGk.y = PITCH.centreY;
      this.controlled = myGk;
      // The CPU shooter takes its kick after a short beat.
      so.resolveTimer = 0.9;
      this.ball.x = this.goalXFor('away') - this.attackDirFor('away') * 300;
      this.ball.y = PITCH.centreY;
      const cpuShooter = this.teamPlayers('away').find((p) => p.number === 11);
      cpuShooter.x = this.ball.x - this.attackDirFor('away') * 26;
      cpuShooter.y = PITCH.centreY;
    }
  }

  resolveShootoutKick(scored) {
    const so = this.so;
    if (so.turn === 'human') { so.humanKicks++; if (scored) { so.score.home++; this.score.home++; } }
    else { so.cpuKicks++; if (scored) { so.score.away++; this.score.away++; } }
    const hLeft = 5 - so.humanKicks, aLeft = 5 - so.cpuKicks;
    const h = so.score.home, a = so.score.away;
    let over = false;
    // Early decision: one side can no longer be caught.
    if (h > a + aLeft) over = true;
    if (a > h + hLeft) over = true;
    // After five kicks each, a lead ends it; a tie goes to sudden death.
    if (so.humanKicks >= 5 && so.cpuKicks >= 5 && h !== a) over = true;
    if (over) {
      const result = h > a ? 'Ember FC win the shootout!' : h < a ? 'Azure Rovers win the shootout.' : 'Dead level.';
      so.result = result;
      so.done = true;
      this.phase = 'shootout-done';
      if (h > a) this.sound.cheer(true);
      return;
    }
    so.turn = so.turn === 'human' ? 'cpu' : 'human';
    if (so.humanKicks >= 5 && so.cpuKicks >= 5 && h === a) so.round++;
    this.setupShootoutKick();
  }

  // ---- per-frame update -------------------------------------------------
  update(dt, input) {
    if (this.messageTimer > 0) this.messageTimer -= dt;
    if (this.goalFlash > 0) this.goalFlash -= dt * 0.5;
    if (this.crowdRoar > 0) this.crowdRoar = Math.max(0, this.crowdRoar - dt * 0.25);
    if (this.mode === 'menu') return;

    if (input.wasPressed('p', 'Escape') && (this.mode === 'match' || this.mode === 'practice')) {
      if (this.phase === 'play' || this.paused) { this.paused = !this.paused; this.sound.click(); }
    }
    if (input.wasPressed('m', 'M')) this.sound.setMuted(!this.sound.muted);
    if (this.paused) { input.endFrame(); return; }

    if (this.phase === 'kickoff') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this.phase = 'play';
      return;
    }
    if (this.phase === 'goal') {
      this.ball.update(dt, () => {}, () => {});
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.mode === 'match' && this.clock >= HALF_SECONDS) this.endHalf();
        else if (this.mode === 'practice') { this.phase = 'play'; this.ball.reset(PITCH.x + PITCH.w / 2, PITCH.centreY); this.controlled = this.teamPlayers('home').find((p) => p.role === 'FW'); this.carrier = this.controlled; this.controlled.hasBall = true; }
        else this.kickoff(this.goalScorer === 'home' ? 'away' : 'home');
      }
      return;
    }
    if (this.phase === 'halftime') {
      if (input.wasPressed('Enter', ' ') || input.mouseClicked) {
        this.buildSquads();
        this.kickoff('away');
      }
      return;
    }
    if (this.phase === 'fulltime' || this.phase === 'shootout-done') return;
    if (this.phase === 'aim') { this.updateShootoutAim(dt, input); return; }
    if (this.phase === 'gk') { this.updateShootoutGk(dt, input); return; }

    // ---- play ----
    if (this.phase !== 'play') return;
    if (this.mode === 'match') {
      this.clock += dt;
      if (this.clock >= HALF_SECONDS) { this.clock = HALF_SECONDS; }
    }

    const human = this.controlled;
    const mv = input.moveVector();
    if (human && this.carrier !== human && this.mode !== 'shootout') {
      // Auto-switch to the closest mate when the ball is loose.
      if (!this.carrier && this.ball.isLoose()) {
        const near = this.nearestToBall('home');
        if (near !== human && dist(near.x, near.y, this.ball.x, this.ball.y) < 130) this.controlled = near;
      }
    }
    if (human) {
      const sprint = input.held('Shift');
      human.drive(mv.x, mv.y, sprint, dt);
      if (input.wasPressed('q', 'Q', 'Tab')) this.switchPlayer();
      if (input.wasPressed('z', 'Z')) {
        if (human.tackle(this.ball, this.carrier)) this.sound.kick(0.5);
      }
      if (input.wasPressed('x', 'X') || input.mouseClicked) {
        const pt = input.mouseClicked ? { x: input.mouseX, y: input.mouseY } : null;
        this.humanPass(pt);
      }
      // Shoot: hold C / Space to charge, release to strike.
      if (input.held('c', 'C', ' ') && this.carrier === human) {
        this.charging = true;
        this.charge = Math.min(1, this.charge + dt * 1.4);
      } else if (this.charging && this.carrier === human) {
        this.charging = false;
        this.humanShoot();
      } else if (this.charging) { this.charging = false; this.charge = 0; }
    }
    if (input.wasPressed('r', 'R') && this.mode === 'practice') {
      this.ball.reset(PITCH.x + PITCH.w / 2, PITCH.centreY);
      this.carrier = null;
    }

    // CPU brains for everyone except the human.
    for (const p of this.players) {
      if (p === this.controlled) continue;
      p.think(dt, this);
    }
    // Human player integrates too; CPU players integrate inside think via steer.
    for (const p of this.players) p.integrate(dt);

    // Dribbling: the carrier drags the ball along.
    if (this.carrier) {
      const c = this.carrier;
      const bx = c.x + Math.cos(c.facing) * (PLAYER_RADIUS + 9);
      const by = c.y + Math.sin(c.facing) * (PLAYER_RADIUS + 9);
      this.ball.x = bx; this.ball.y = by;
      this.ball.vx = c.vx; this.ball.vy = c.vy;
      this.ball.z = 0;
      this.stats.possession[c.teamId] += dt;
      // Walking the ball over the goal line counts, same as a shot.
      const inMouth = by > GOAL_TOP && by < GOAL_BOTTOM;
      const targetGoal = this.goalXFor(c.teamId);
      if (inMouth && ((targetGoal === GOAL_LEFT_X && bx <= GOAL_LEFT_X) || (targetGoal === GOAL_RIGHT_X && bx >= GOAL_RIGHT_X))) {
        this.onGoal(targetGoal === GOAL_RIGHT_X ? 'right' : 'left');
        return;
      }
    } else {
      // Loose ball: someone close enough picks it up.
      const result = this.ball.update(dt, (side) => this.onGoal(side), () => this.sound.bounce());
      if (result === 'goal') return;
      if (this.ball.z === 0) {
        for (const p of this.players) {
          const d = dist(p.x, p.y, this.ball.x, this.ball.y);
          const fast = this.ball.speed() > 300;
          if (fast && p.role === 'GK' && p.teamId !== this.ball.lastTouch && d < 36) {
            // The keeper smothers a shot — a save.
            this.ball.reset(this.ball.x, this.ball.y);
            p.hasBall = true;
            this.carrier = p;
            this.stats.saves[p.teamId]++;
            this.sound.kick(0.4);
            if (p.teamId === 'away') this.sound.groan();
            break;
          }
          if (!fast && d < PLAYER_RADIUS + 12) {
            p.hasBall = true;
            this.carrier = p;
            this.ball.lastTouch = p.teamId;
            break;
          }
        }
      }
    }

    // A CPU defender leaning on the human carrier can win it back.
    if (this.carrier && this.carrier.teamId === 'home' && this.carrier === this.controlled) {
      this.stealTimer -= dt;
      if (this.stealTimer <= 0) {
        this.stealTimer = 0.55;
        for (const f of this.teamPlayers('away')) {
          if (dist(f.x, f.y, this.carrier.x, this.carrier.y) < 26 && Math.random() < 0.22 * this.difficulty.cpuReact) {
            f.tackle(this.ball, this.carrier);
            this.sound.kick(0.4);
            break;
          }
        }
      }
    }

    // Separate overlapping players (soft push-apart).
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], b = this.players[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < PLAYER_RADIUS * 2) {
          const push = (PLAYER_RADIUS * 2 - d) / 2;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }

    // Half-time / full-time check (only while actually playing).
    if (this.mode === 'match' && this.clock >= HALF_SECONDS && this.phase === 'play') {
      this.endHalf();
    }
  }

  updateShootoutAim(dt, input) {
    const so = this.so;
    so.power += so.powerDir * dt * 1.6;
    if (so.power >= 1) { so.power = 1; so.powerDir = -1; }
    if (so.power <= 0.25) { so.power = 0.25; so.powerDir = 1; }
    // Aim with mouse or arrow keys.
    if (input.mouseClicked || input.mousePressed) {
      so.aimY = clamp(input.mouseY, GOAL_TOP + 14, GOAL_BOTTOM - 14);
    }
    if (input.held('ArrowUp', 'w', 'W')) so.aimY = clamp(so.aimY - 260 * dt, GOAL_TOP + 14, GOAL_BOTTOM - 14);
    if (input.held('ArrowDown', 's', 'S')) so.aimY = clamp(so.aimY + 260 * dt, GOAL_TOP + 14, GOAL_BOTTOM - 14);
    if (input.wasPressed('c', 'C', ' ', 'Enter')) {
      const shooter = this.controlled;
      const goalX = this.goalXFor('away');
      const power = 640 + so.power * 300;
      const a = angleTo(shooter.x, shooter.y, goalX, so.aimY);
      this.ball.kick(a, power, shooter);
      shooter.hasBall = false;
      this.carrier = null;
      this.stats.shots.home++;
      this.sound.kick(1);
      // The CPU keeper dives toward a guessed spot.
      const gk = this.teamPlayers('away').find((p) => p.role === 'GK');
      const guess = clamp(so.aimY + (Math.random() - 0.5) * 130 * (1.4 - this.difficulty.gkReach * 0.6), GOAL_TOP, GOAL_BOTTOM);
      gk.aiTarget = { x: gk.x, y: guess };
      so.resolveTimer = 1.5;
      this.phase = 'shootout-flight';
    }
  }

  updateShootoutGk(dt, input) {
    const so = this.so;
    const gk = this.controlled;
    const mv = input.moveVector();
    gk.drive(mv.x, mv.y, false, dt);
    gk.integrate(dt);
    // Dive: a 0.3s burst up or down the goal line.
    if (input.wasPressed(' ', 'c', 'C')) {
      so.diveDir = gk.y < PITCH.centreY ? -1 : 1;
      so.diveT = 0.3;
    }
    if (so.diveT > 0) {
      so.diveT -= dt;
      gk.y = clamp(gk.y + so.diveDir * 430 * dt, GOAL_TOP - 10, GOAL_BOTTOM + 10);
    }
    so.resolveTimer -= dt;
    if (so.resolveTimer <= 0) {
      const shooter = this.teamPlayers('away').find((p) => p.number === 11);
      const goalX = this.goalXFor('home');
      const err = this.difficulty.shotError;
      const aimY = clamp(PITCH.centreY + (Math.random() - 0.5) * 150 + (Math.random() - 0.5) * err * 2, GOAL_TOP + 8, GOAL_BOTTOM - 8);
      const a = angleTo(shooter.x, shooter.y, goalX, aimY);
      this.ball.kick(a, 700 + Math.random() * 120, shooter);
      this.stats.shots.away++;
      this.sound.kick(1);
      so.resolveTimer = 1.5;
      this.phase = 'shootout-flight';
    }
  }

  // Called by the main loop while a shootout kick is in flight.
  updateShootoutFlight(dt) {
    const so = this.so;
    const gkTeam = so.turn === 'human' ? 'away' : 'home';
    const gk = this.teamPlayers(gkTeam).find((p) => p.role === 'GK');
    if (gk && gk.aiTarget) gk.steer(gk.aiTarget.x, gk.aiTarget.y, 430 * this.difficulty.gkReach, dt);
    gk.integrate(dt);
    const result = this.ball.update(dt, () => {}, () => this.sound.bounce());
    // A save: the keeper gets a glove on a ball that is still moving.
    if (this.ball.z === 0 && dist(gk.x, gk.y, this.ball.x, this.ball.y) < 30 && this.ball.speed() > 80) {
      this.ball.vx *= -0.25; this.ball.vy *= -0.25;
      this.stats.saves[gkTeam]++;
      this.sound.kick(0.4);
      if (so.turn === 'human') this.sound.groan();
    }
    so.resolveTimer -= dt;
    if (result === 'goal') {
      const scored = true;
      this.sound.cheer(so.turn === 'human');
      this.crowdRoar = 1;
      this.resolveShootoutKick(scored);
      return;
    }
    if (so.resolveTimer <= 0) {
      // The ball died without crossing the line: saved or off target.
      if (so.turn === 'cpu') this.sound.cheer(false);
      this.resolveShootoutKick(false);
    }
  }

  // ---- display helpers --------------------------------------------------
  clockText() {
    const total = this.clock / HALF_SECONDS * MATCH_MINUTES_PER_HALF + (this.half - 1) * MATCH_MINUTES_PER_HALF;
    const m = Math.floor(total);
    const s = Math.floor((total - m) * 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  halfLabel() {
    if (this.phase === 'halftime') return 'HALF TIME';
    if (this.phase === 'fulltime') return 'FULL TIME';
    return this.half === 1 ? '1ST HALF' : '2ND HALF';
  }

  resultText() {
    if (this.score.home > this.score.away) return `${TEAMS.home.name} win!`;
    if (this.score.home < this.score.away) return `${TEAMS.away.name} win.`;
    return 'Honours even — a draw.';
  }
}
