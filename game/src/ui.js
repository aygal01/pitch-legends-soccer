// Pitch Legends — menu and mode selection.
// One job: the title screen — mode buttons, difficulty picker, controls —
// clickable with the mouse and navigable with the keyboard.

import { VIEW_W, VIEW_H, COLORS } from './constants.js';
import { TEAMS } from './teams.js';

export class Menu {
  constructor(match, sound) {
    this.match = match;
    this.sound = sound;
    this.selected = 0;          // highlighted menu row (keyboard)
    this.difficultyIndex = 1;   // Amateur / Semi-Pro / Pro
    this.buttons = [];          // rebuilt each frame: {x,y,w,h,action}
  }

  get difficultyKey() { return ['amateur', 'semipro', 'pro'][this.difficultyIndex]; }

  handleInput(input) {
    if (this.match.mode !== 'menu') return;
    const rows = ['match', 'shootout', 'practice'];
    if (input.wasPressed('ArrowDown', 's', 'S')) { this.selected = (this.selected + 1) % rows.length; this.sound.click(); }
    if (input.wasPressed('ArrowUp', 'w', 'W')) { this.selected = (this.selected - 1 + rows.length) % rows.length; this.sound.click(); }
    if (input.wasPressed('ArrowLeft', 'a', 'A')) { this.difficultyIndex = (this.difficultyIndex + 2) % 3; this.sound.click(); }
    if (input.wasPressed('ArrowRight', 'd', 'D')) { this.difficultyIndex = (this.difficultyIndex + 1) % 3; this.sound.click(); }
    if (input.wasPressed('Enter', ' ')) this.activate(rows[this.selected]);
    if (input.mouseClicked) {
      for (const b of this.buttons) {
        if (input.mouseX >= b.x && input.mouseX <= b.x + b.w && input.mouseY >= b.y && input.mouseY <= b.y + b.h) {
          this.activate(b.action);
          break;
        }
      }
    }
  }

  activate(action) {
    this.sound.ensure();
    this.sound.stopMusic();
    this.sound.click();
    if (action === 'match') this.match.startMatch(this.difficultyKey);
    else if (action === 'shootout') this.match.startShootout(this.difficultyKey);
    else if (action === 'practice') this.match.startPractice();
    else if (action.startsWith('diff:')) this.difficultyIndex = Number(action.slice(5));
  }

  draw(ctx) {
    const match = this.match;
    this.buttons = [];
    // Backdrop: dark green with a faint pitch.
    ctx.fillStyle = '#0b1f14';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(190, 130, 900, 460);
    ctx.beginPath();
    ctx.moveTo(640, 130); ctx.lineTo(640, 590);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(640, 360, 80, 0, Math.PI * 2);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 74px sans-serif';
    ctx.fillText('PITCH LEGENDS', VIEW_W / 2, 218);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('5-a-side soccer — two halves, one winner', VIEW_W / 2, 256);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText(`${TEAMS.home.name}  vs  ${TEAMS.away.name}   •   ${TEAMS.home.motto}`, VIEW_W / 2, 284);

    const rows = [
      { action: 'match', title: 'PLAY A MATCH', sub: 'Two 45-minute halves against the CPU' },
      { action: 'shootout', title: 'PENALTY SHOOTOUT', sub: 'Five kicks each — score, then save' },
      { action: 'practice', title: 'PRACTICE', sub: 'Free shooting against the keeper, no clock' },
    ];
    rows.forEach((row, i) => {
      const y = 330 + i * 62;
      const sel = this.selected === i;
      ctx.fillStyle = sel ? 'rgba(255,210,62,0.92)' : 'rgba(255,255,255,0.10)';
      ctx.fillRect(VIEW_W / 2 - 240, y, 480, 50);
      ctx.strokeStyle = sel ? '#ffd23e' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(VIEW_W / 2 - 240, y, 480, 50);
      ctx.fillStyle = sel ? '#12210f' : '#ffffff';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText(row.title, VIEW_W / 2, y + 21);
      ctx.font = '12px sans-serif';
      ctx.fillStyle = sel ? '#3a2f00' : '#cfe8d4';
      ctx.fillText(row.sub, VIEW_W / 2, y + 40);
      this.buttons.push({ x: VIEW_W / 2 - 240, y, w: 480, h: 50, action: row.action });
    });

    // Difficulty picker.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('CPU DIFFICULTY  (← → to change)', VIEW_W / 2, 556);
    ['Amateur', 'Semi-Pro', 'Pro'].forEach((label, i) => {
      const x = VIEW_W / 2 - 150 + i * 150;
      const sel = this.difficultyIndex === i;
      ctx.fillStyle = sel ? COLORS.gold : 'rgba(255,255,255,0.12)';
      ctx.fillRect(x - 65, 570, 130, 34);
      ctx.fillStyle = sel ? '#12210f' : '#ffffff';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(label, x, 592);
      this.buttons.push({ x: x - 65, y: 570, w: 130, h: 34, action: `diff:${i}` });
    });

    ctx.fillStyle = '#9fc7a8';
    ctx.font = '13px sans-serif';
    ctx.fillText('WASD / arrows move   •   X pass   •   hold C to shoot   •   Z tackle   •   Shift sprint   •   Q switch player   •   P pause', VIEW_W / 2, 640);
    ctx.fillText('Click a button or press Enter. Sound: M to mute.', VIEW_W / 2, 664);
  }
}
