// Pitch Legends — rendering.
// One job: draw everything — the stadium, the marked pitch, the players,
// the ball with its shadow, the scoreboard, the crowd and the overlays.

import { VIEW_W, VIEW_H, PITCH, GOAL_LEFT_X, GOAL_RIGHT_X, GOAL_TOP, GOAL_BOTTOM, PLAYER_RADIUS, BALL_RADIUS, COLORS, clamp } from './constants.js';
import { TEAMS } from './teams.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.time = 0;
    this.confetti = [];
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = VIEW_W * dpr;
    this.canvas.height = VIEW_H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  spawnConfetti(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.confetti.push({
        x, y,
        vx: (Math.random() - 0.5) * 320, vy: -Math.random() * 320 - 60,
        life: 1.4 + Math.random() * 0.8,
        color: ['#ffd23e', '#e8442e', '#2471d8', '#ffffff', '#2f9e4f'][i % 5],
        size: 4 + Math.random() * 5,
      });
    }
  }

  draw(match, input) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    this.drawStands(ctx, match);
    this.drawPitch(ctx);
    this.drawGoals(ctx);
    if (match.mode !== 'menu') {
      this.drawPlayers(ctx, match);
      this.drawBall(ctx, match);
    }
    this.drawConfetti(ctx);
    this.drawHud(ctx, match);
    this.drawOverlays(ctx, match, input);
  }

  drawStands(ctx, match) {
    ctx.fillStyle = COLORS.stand;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Crowd dots in the stands, bouncing when the crowd roars.
    const roar = match.crowdRoar || 0;
    for (let y = 18; y < 92; y += 16) {
      for (let x = 14; x < VIEW_W; x += 16) {
        const wobble = roar > 0 ? Math.abs(Math.sin(this.time * 9 + x * 0.13 + y * 0.21)) * 7 * roar : 0;
        ctx.fillStyle = COLORS.crowdDot[(x * 7 + y * 13) % COLORS.crowdDot.length];
        ctx.fillRect(x, y - wobble, 7, 7);
      }
    }
    for (let y = VIEW_H - 88; y < VIEW_H - 12; y += 16) {
      for (let x = 14; x < VIEW_W; x += 16) {
        const wobble = roar > 0 ? Math.abs(Math.sin(this.time * 9 + x * 0.17 + y * 0.11)) * 7 * roar : 0;
        ctx.fillStyle = COLORS.crowdDot[(x * 11 + y * 5) % COLORS.crowdDot.length];
        ctx.fillRect(x, y - wobble, 7, 7);
      }
    }
    ctx.fillStyle = COLORS.standRoof;
    ctx.fillRect(0, 0, VIEW_W, 6);
    ctx.fillRect(0, VIEW_H - 6, VIEW_W, 6);
    // Advertising boards around the pitch.
    ctx.fillStyle = '#f8f8f2';
    ctx.fillRect(PITCH.x - 8, PITCH.y - 14, PITCH.w + 16, 10);
    ctx.fillRect(PITCH.x - 8, PITCH.y + PITCH.h + 4, PITCH.w + 16, 10);
    ctx.fillStyle = '#123a22';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PITCH LEGENDS  •  EMBER FC  •  AZURE ROVERS  •  MAKE.FUN BOUNTY', PITCH.x + PITCH.w / 2, PITCH.y - 6);
    ctx.fillText('PLAY THE BEAUTIFUL GAME  •  5-A-SIDE  •  TWO HALVES  •  NO OFFSIDES, ALL FUN', PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h + 12);
  }

  drawPitch(ctx) {
    // Mowed stripes.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
      ctx.fillRect(PITCH.x + (PITCH.w / 10) * i, PITCH.y, PITCH.w / 10, PITCH.h);
    }
    ctx.strokeStyle = COLORS.line;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.centreY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.w / 2, PITCH.centreY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 150;
      ctx.strokeRect(bx, PITCH.centreY - 130, 150, 260);
      const sx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 62;
      ctx.strokeRect(sx, PITCH.centreY - 78, 62, 156);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(side === 0 ? PITCH.x + 108 : PITCH.x + PITCH.w - 108, PITCH.centreY, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      const cx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawGoals(ctx) {
    for (const [gx, dir] of [[GOAL_LEFT_X, -1], [GOAL_RIGHT_X, 1]]) {
      // Net box sticking out past the goal line.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), GOAL_TOP, PITCH.goalDepth, GOAL_BOTTOM - GOAL_TOP);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(Math.min(gx, gx + dir * PITCH.goalDepth), GOAL_TOP, PITCH.goalDepth, GOAL_BOTTOM - GOAL_TOP);
      // Netting.
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let y = GOAL_TOP + 12; y < GOAL_BOTTOM; y += 12) {
        ctx.beginPath();
        ctx.moveTo(Math.min(gx, gx + dir * PITCH.goalDepth), y);
        ctx.lineTo(Math.max(gx, gx + dir * PITCH.goalDepth), y);
        ctx.stroke();
      }
      // Posts.
      ctx.fillStyle = '#ffffff';
      for (const py of [GOAL_TOP, GOAL_BOTTOM]) {
        ctx.beginPath();
        ctx.arc(gx, py, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawPlayers(ctx, match) {
    const controlled = match.controlled;
    for (const p of match.players) {
      const isControlled = p === controlled && match.phase === 'play';
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 9, PLAYER_RADIUS, PLAYER_RADIUS * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      // Control ring + stamina arc for the human's player.
      if (isControlled) {
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = p.stamina < 20 ? '#ff5a3c' : '#7CFC9A';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_RADIUS + 12, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
        ctx.stroke();
      }
      // Body: kit shirt, head, direction tick.
      ctx.fillStyle = p.team.kit;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.team.trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = p.team.skin;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(p.facing) * 4, p.y + Math.sin(p.facing) * 4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Facing tick.
      ctx.strokeStyle = p.team.trim;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.facing) * (PLAYER_RADIUS - 2), p.y + Math.sin(p.facing) * (PLAYER_RADIUS - 2));
      ctx.lineTo(p.x + Math.cos(p.facing) * (PLAYER_RADIUS + 6), p.y + Math.sin(p.facing) * (PLAYER_RADIUS + 6));
      ctx.stroke();
      // Shirt number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.number), p.x, p.y + 0.5);
      // Name tag for the human's player.
      if (isControlled) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        const label = `${p.name}  •  ${p.role}`;
        const w = ctx.measureText(label).width + 12;
        ctx.fillRect(p.x - w / 2, p.y - PLAYER_RADIUS - 30, w, 16);
        ctx.fillStyle = '#ffffff';
        ctx.font = '10px sans-serif';
        ctx.fillText(label, p.x, p.y - PLAYER_RADIUS - 22);
      }
      if (p.flash > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawBall(ctx, match) {
    const b = match.ball;
    // Ground shadow stays on the turf while a shot rises.
    const shadowScale = 1 - Math.min(0.45, b.z / 160);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 5, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z * 0.55;
    ctx.fillStyle = COLORS.ball;
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.ballPanel;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    // Rotating pentagon patch so the ball reads at speed.
    ctx.fillStyle = COLORS.ballPanel;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(b.spin) * 3.5, by + Math.sin(b.spin) * 3.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x - Math.cos(b.spin) * 3.5, by - Math.sin(b.spin) * 3.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawConfetti(ctx) {
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= 1 / 60;
      c.vy += 420 * (1 / 60);
      c.x += c.vx * (1 / 60);
      c.y += c.vy * (1 / 60);
      if (c.life <= 0) { this.confetti.splice(i, 1); continue; }
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
    }
  }

  drawHud(ctx, match) {
    if (match.mode === 'menu') return;
    const cx = VIEW_W / 2;
    // Scoreboard.
    ctx.fillStyle = COLORS.hudBg;
    const w = 460, h = 46;
    ctx.fillRect(cx - w / 2, 8, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - w / 2, 8, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAMS.home.kit;
    ctx.fillRect(cx - w / 2 + 8, 16, 14, 14);
    ctx.fillStyle = TEAMS.away.kit;
    ctx.fillRect(cx + w / 2 - 22, 16, 14, 14);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(`${TEAMS.home.short}  ${match.score.home}  —  ${match.score.away}  ${TEAMS.away.short}`, cx, 26);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#cfe8d4';
    const clock = match.mode === 'shootout'
      ? `SHOOTOUT  •  ROUND ${match.so ? match.so.round : 1}`
      : match.mode === 'practice'
        ? `PRACTICE  •  GOALS ${match.score.home}`
        : `${match.clockText()}  •  ${match.halfLabel()}`;
    ctx.fillText(clock, cx, 44);
    // Difficulty chip + mute hint, on dark pills so they read over the crowd.
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    const leftLabel = `Pitch Legends  •  ${match.difficulty ? match.difficulty.label : ''}`;
    const leftW = ctx.measureText(leftLabel).width + 16;
    ctx.fillStyle = COLORS.hudBg;
    ctx.fillRect(8, 12, leftW, 22);
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText(leftLabel, 16, 27);
    ctx.textAlign = 'right';
    const rightLabel = 'P pause  •  M mute';
    const rightW = ctx.measureText(rightLabel).width + 16;
    ctx.fillStyle = COLORS.hudBg;
    ctx.fillRect(VIEW_W - 8 - rightW, 12, rightW, 22);
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText(rightLabel, VIEW_W - 16, 27);
    // Controls hint during play.
    if (match.phase === 'play') {
      ctx.textAlign = 'center';
      ctx.font = '11px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText('WASD move  •  X pass  •  hold C shoot  •  Z tackle  •  Shift sprint  •  Q switch  •  click to pass', cx, VIEW_H - 12);
    }
    // Shot-charge meter.
    if (match.charging && match.carrier === match.controlled) {
      const bw = 180, bx = cx - bw / 2, by = VIEW_H - 44;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(bx - 4, by - 4, bw + 8, 18);
      ctx.fillStyle = match.charge > 0.75 ? '#ff5a3c' : '#ffd23e';
      ctx.fillRect(bx, by, bw * match.charge, 10);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('SHOT POWER', cx, by - 10);
    }
    // Transient message line — hidden under the big overlays, which show
    // the same news in large type (goal banner, half/full-time screens).
    if (match.messageTimer > 0 && match.message && !['goal', 'halftime', 'fulltime', 'shootout-done'].includes(match.phase)) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(match.message, cx, 66);
    }
  }

  drawOverlays(ctx, match, input) {
    if (match.phase === 'goal') {
      // Big GOAL! banner with a flash.
      const a = clamp(match.goalFlash, 0, 1);
      ctx.fillStyle = `rgba(255,210,62,${0.16 * a})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 92px sans-serif';
      ctx.fillStyle = '#ffd23e';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 8;
      const label = match.goalScorer === 'home' ? 'GOAL!' : 'GOAL!';
      ctx.strokeText(label, VIEW_W / 2, VIEW_H / 2 - 40);
      ctx.fillText(label, VIEW_W / 2, VIEW_H / 2 - 40);
      ctx.font = 'bold 26px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(match.message, VIEW_W / 2, VIEW_H / 2 + 34);
      if (this.confetti.length < 40) this.spawnConfetti(VIEW_W / 2, VIEW_H / 2 - 60, 60);
    }
    if (match.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 54px sans-serif';
      ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
      ctx.font = '16px sans-serif';
      ctx.fillText('Press P to resume  •  Esc for the menu', VIEW_W / 2, VIEW_H / 2 + 34);
    }
    if (match.phase === 'halftime') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText('HALF TIME', VIEW_W / 2, VIEW_H / 2 - 60);
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(`${TEAMS.home.name} ${match.score.home} — ${match.score.away} ${TEAMS.away.name}`, VIEW_W / 2, VIEW_H / 2);
      ctx.font = '16px sans-serif';
      ctx.fillText('Second half: teams swap ends. Press Enter to kick off.', VIEW_W / 2, VIEW_H / 2 + 44);
    }
    if (match.phase === 'fulltime') {
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 52px sans-serif';
      ctx.fillText('FULL TIME', VIEW_W / 2, 170);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(`${TEAMS.home.name} ${match.score.home} — ${match.score.away} ${TEAMS.away.name}`, VIEW_W / 2, 230);
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = '#cfe8d4';
      ctx.fillText(match.resultText(), VIEW_W / 2, 272);
      const s = match.stats;
      const totalPoss = Math.max(1, s.possession.home + s.possession.away);
      const homePoss = Math.round((s.possession.home / totalPoss) * 100);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`Shots   ${s.shots.home} — ${s.shots.away}`, VIEW_W / 2, 320);
      ctx.fillText(`Saves   ${s.saves.home} — ${s.saves.away}`, VIEW_W / 2, 346);
      ctx.fillText(`Possession   ${homePoss}% — ${100 - homePoss}%`, VIEW_W / 2, 372);
      ctx.font = '15px sans-serif';
      ctx.fillStyle = '#ffd23e';
      ctx.fillText('Press Enter to play again, or Esc for the menu.', VIEW_W / 2, 430);
    }
    if (match.phase === 'shootout-done') {
      const so = match.so;
      ctx.fillStyle = 'rgba(0,0,0,0.62)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 48px sans-serif';
      ctx.fillText('SHOOTOUT OVER', VIEW_W / 2, 180);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 32px sans-serif';
      ctx.fillText(`${TEAMS.home.name} ${so.score.home} — ${so.score.away} ${TEAMS.away.name}`, VIEW_W / 2, 240);
      ctx.font = '20px sans-serif';
      ctx.fillStyle = '#cfe8d4';
      ctx.fillText(so.result, VIEW_W / 2, 286);
      ctx.fillStyle = '#ffd23e';
      ctx.font = '15px sans-serif';
      ctx.fillText('Press Enter to go again, or Esc for the menu.', VIEW_W / 2, 340);
    }
    if (match.phase === 'aim') {
      const so = match.so;
      const goalX = match.goalXFor('away');
      // Aim marker inside the goal.
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(goalX, so.aimY, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(goalX - 18, so.aimY); ctx.lineTo(goalX + 18, so.aimY);
      ctx.moveTo(goalX, so.aimY - 18); ctx.lineTo(goalX, so.aimY + 18);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('YOUR KICK — aim with mouse or ↑ ↓, press C to shoot', VIEW_W / 2, 96);
      ctx.font = '15px sans-serif';
      ctx.fillText(`Power ${Math.round(so.power * 100)}%  •  Round ${so.round}  •  ${TEAMS.home.short} ${so.score.home} — ${so.score.away} ${TEAMS.away.short}`, VIEW_W / 2, 122);
      const bw = 220, bx = VIEW_W / 2 - bw / 2, by = 140;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(bx - 4, by - 4, bw + 8, 18);
      ctx.fillStyle = '#ffd23e';
      ctx.fillRect(bx, by, bw * so.power, 10);
    }
    if (match.phase === 'gk') {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('SAVE IT! Move with WASD / arrows — Space to dive', VIEW_W / 2, 96);
      ctx.font = '15px sans-serif';
      ctx.fillText(`Round ${match.so.round}  •  ${TEAMS.home.short} ${match.so.score.home} — ${match.so.score.away} ${TEAMS.away.short}`, VIEW_W / 2, 122);
    }
    if (match.phase === 'kickoff') {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(match.half === 1 ? 'KICK OFF' : 'SECOND HALF — KICK OFF', VIEW_W / 2, 96);
    }
  }
}
