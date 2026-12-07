// Pitch Legends — teams and squads.
// One job: the two original clubs, their kits and their players.
// Every name here is invented; no real club or player is referenced.

import { COLORS } from './constants.js';

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Ember FC',
    short: 'EMB',
    kit: COLORS.homeKit,
    trim: COLORS.homeTrim,
    skin: COLORS.homeSkin,
    motto: 'Burn bright, finish brighter.',
  },
  away: {
    id: 'away',
    name: 'Azure Rovers',
    short: 'AZR',
    kit: COLORS.awayKit,
    trim: COLORS.awayTrim,
    skin: COLORS.awaySkin,
    motto: 'Calm water, sharp finish.',
  },
};

// Squad layout: [role, shirt number, name, home-formation x, y]
// Formation spots are fractions of the pitch (0..1) for a team attacking right;
// the away team mirrors them. GK stays near its own goal.
export const SQUADS = {
  home: [
    { role: 'GK', number: 1, name: 'Tomas Brick', fx: 0.06, fy: 0.50 },
    { role: 'DF', number: 4, name: 'Rolo Vane', fx: 0.24, fy: 0.28 },
    { role: 'DF', number: 5, name: 'Kip Marlowe', fx: 0.24, fy: 0.72 },
    { role: 'FW', number: 9, name: 'Dario Flint', fx: 0.48, fy: 0.36 },
    { role: 'FW', number: 10, name: 'Milo Ashford', fx: 0.48, fy: 0.64 },
  ],
  away: [
    { role: 'GK', number: 1, name: 'Sef Corwin', fx: 0.06, fy: 0.50 },
    { role: 'DF', number: 3, name: 'Nils Barrow', fx: 0.24, fy: 0.28 },
    { role: 'DF', number: 6, name: 'Otto Fenwick', fx: 0.24, fy: 0.72 },
    { role: 'FW', number: 7, name: 'Jasper Quill', fx: 0.48, fy: 0.36 },
    { role: 'FW', number: 11, name: 'Ren Solano', fx: 0.48, fy: 0.64 },
  ],
};

// Kickoff spots (fractions of the pitch) for the team taking kickoff.
export function kickoffSpots(attackingRight) {
  const dir = attackingRight ? 1 : -1;
  return [
    { x: 0.50, y: 0.50 },
    { x: 0.50 - 0.06 * dir, y: 0.42 },
    { x: 0.50 - 0.06 * dir, y: 0.58 },
    { x: 0.42, y: 0.30 },
    { x: 0.42, y: 0.70 },
  ];
}
