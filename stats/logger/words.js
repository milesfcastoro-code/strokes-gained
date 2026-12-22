export const LIE_NAMES = { tee: 'Tee', fairway: 'Fairway', rough: 'Rough', sand: 'Sand', recovery: 'Recovery', fringe: 'Fringe', green: 'Green' };
export const CLUB_NAMES = { driver: 'Driver', '3-wood': '3-wood', other: 'Other' };
export const ALL_CLUBS = ['driver', '3-wood', '5-wood', 'hybrid', '3-iron', '4-iron', '5-iron', '6-iron', '7-iron', '8-iron', '9-iron', 'PW', 'GW', 'SW', 'LW'];
export const ROUND_TYPES = { tournament: 'Tournament', casual: 'Casual', practice: 'Practice' };
export const WINDS = { calm: 'Calm', moderate: 'Moderate', strong: 'Strong' };
export const GROUNDS = { firm: 'Firm', normal: 'Normal', soft: 'Soft' };
export const PENALTY_NAMES = { water: 'Water or unplayable', ob: 'OB or lost, replayed', drop: 'OB or lost, drop rule', other: 'Other penalty' };
export const OUR_ADDRESS = 'strokefolio.com';
export const movedTo = (where = globalThis.location) => (where?.hostname?.endsWith('.github.io') ? { app: OUR_ADDRESS, stats: `${OUR_ADDRESS}/stats` } : null);
export function issuesPage(where = globalThis.location) {
  if (where?.hostname === OUR_ADDRESS) return `${OUR_ADDRESS}/report`;
  const user = /^([\w-]+)\.github\.io$/.exec(where?.hostname ?? '')?.[1];
  const repo = where?.pathname?.split('/')[1];
  return user && repo ? `github.com/${user}/${repo}/issues` : "the project's Issues page on GitHub";
}
export const reportWords = (where) => `Close the app and open it again. If this comes back, take a screenshot and report it at ${issuesPage(where)}.`;
export const REPORT = reportWords();
export function statsSite(where = globalThis.location) {
  if (!where?.href) return 'the stats website';
  const { host, pathname } = new URL('../stats/', where.href);
  return `${host}${pathname}`.replace(/\/$/, '');
}
export const SOURCES = "Strokes gained is measured against PGA Tour averages published by Mark Broadie (2012). The handicap levels are our own estimates, worked out from his amateur research (2008) and the USGA's course rating formulas. This app isn't connected with him, the USGA or the PGA Tour.";
export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const MINUS = '−';
export const toPar = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `${MINUS}${-n}`);
export function gain(n) {
  const text = Math.abs(n).toFixed(2);
  return text === '0.00' ? text : `${n < 0 ? MINUS : '+'}${text}`;
}
export const gainClass = (n) => (Math.abs(n) < 0.005 ? '' : n < 0 ? 'loss' : 'gain');
export function scoreName(score, par) {
  if (score === 1) return 'Hole in one';
  const names = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };
  return names[score - par] ?? `${toPar(score - par)} on the hole`;
}
export function prettyDate(date, now = new Date()) {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return 'No date';
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(y !== now.getFullYear() && { year: 'numeric' }) });
}
export function longDate(date) {
  const [y, m, d] = (date ?? '').split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
}
const tidyNumber = (n) => String(Math.round(n * 10) / 10);
export function distanceOf(spot) {
  if (spot.lie !== 'green' && spot.lie !== 'fringe') return `${tidyNumber(spot.distance)} yards`;
  const feet = `${tidyNumber(spot.distance)} feet`;
  return spot.paces === undefined ? feet : `${tidyNumber(spot.paces)} ${spot.paces === 1 ? 'pace' : 'paces'}, ${feet}`;
}
export const spotName = (spot) => (spot.thick ? 'Thick rough' : LIE_NAMES[spot.lie]);
