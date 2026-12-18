import { scoreHole } from './scoring.js';
const FULL = 20;
const FEWEST = 3;
const HIGHEST = 54;
const YARDS_OFF = 100;
const COUNTS = [
  { scores: 3, use: 1, adjust: -2 }, { scores: 4, use: 1, adjust: -1 }, { scores: 5, use: 1, adjust: 0 }, { scores: 6, use: 2, adjust: -1 },
  { scores: 7, use: 2, adjust: 0 }, { scores: 9, use: 3, adjust: 0 }, { scores: 12, use: 4, adjust: 0 }, { scores: 15, use: 5, adjust: 0 },
  { scores: 17, use: 6, adjust: 0 }, { scores: 19, use: 7, adjust: 0 }, { scores: 20, use: 8, adjust: 0 },
];
export const countsFor = (scores) => COUNTS.filter((c) => scores >= c.scores).at(-1) ?? null;
const sum = (list, value) => list.reduce((total, item) => total + value(item), 0);
const tenth = (n) => Math.round(Number((n * 10).toFixed(6))) / 10 + 0;
const slug = ({ course = '', tees = '' }) => `${course} ${tees}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const courseOfRound = (round, courses) => courses.find((c) => slug(c) === slug(round)) ?? null;
export function ratingOf(round, courses) {
  const from = round.rating && round.slope ? round : courseOfRound(round, courses);
  return from?.rating && from?.slope ? { rating: from.rating, slope: from.slope, yards: from.ratedYards ?? null } : null;
}
export const ratingToKeep = (course) => (course?.rating && course?.slope
  ? { rating: course.rating, slope: course.slope, ...(course.ratedYards && { ratedYards: course.ratedYards }) } : {});
export const courseHandicap = (index, { rating, slope, par }) => Math.round(Number((index * (slope / 113) + (rating - par)).toFixed(6))) + 0;
export function strokesOn(handicap, holeIndex) {
  const whole = Math.trunc(handicap / 18) + 0, rest = handicap % 18;
  if (rest > 0) return whole + (holeIndex <= rest ? 1 : 0);
  if (rest < 0) return whole - (holeIndex > 18 + rest ? 1 : 0);
  return whole;
}
export function whyNot(round, courses) {
  if (round.roundType === 'practice') return "it's a practice round";
  if (round.holesPlanned !== 18) return `it's a ${round.holesPlanned}-hole round`;
  if (round.holes.length !== 18 || round.holes.some((h) => !h.outcome)) return "it isn't finished";
  if (!ratingOf(round, courses)) return 'its course has no rating and slope yet';
  return null;
}
function holeScores(round) {
  return round.holes.map((hole) => {
    const scored = scoreHole(hole);
    const score = hole.outcome === 'conceded' ? scored.strokes + Math.max(1, Math.round(scored.eFinish)) : scored.score;
    return { number: hole.number, par: hole.par, score };
  });
}
function adjustedScore(round, course, rated, index) {
  const holes = holeScores(round);
  const numbers = new Map((course?.holes ?? []).map((h) => [h.number, h.index]));
  const strokes = index === null ? 0 : courseHandicap(index, { ...rated, par: sum(holes, (h) => h.par) });
  const knowsHoles = holes.every((h) => numbers.get(h.number));
  return sum(holes, (h) => Math.min(h.score, index === null ? h.par + 5 : h.par + 2 + (knowsHoles ? strokesOn(strokes, numbers.get(h.number)) : 0)));
}
export function handicap(rounds, courses, { official = null } = {}) {
  const order = (r) => `${r.date} ${r.startedAt ?? r.savedAt ?? ''} ${r.id}`;
  const all = rounds.filter((r) => !r.archived).sort((a, b) => order(a).localeCompare(order(b)));
  const scores = [], history = [];
  let index = null;
  const rows = all.map((round) => {
    const why = whyNot(round, courses);
    const row = { round, why, score: null, differential: null, used: false, yardsOff: null };
    if (why) return row;
    const rated = ratingOf(round, courses);
    const known = official ?? index;
    const score = adjustedScore(round, courseOfRound(round, courses), rated, known);
    const exact = (113 / rated.slope) * (score - rated.rating);
    const yards = sum(round.holes, (h) => h.yards ?? 0);
    Object.assign(row, { score, exact, cut: 0, yardsOff: rated.yards && round.holes.every((h) => h.yards) && Math.abs(yards - rated.yards) >= YARDS_OFF ? yards - rated.yards : null });
    scores.push(row);
    const gap = known === null ? 0 : known - exact;
    if (gap >= 7) for (const s of scores.slice(-FULL)) s.cut -= gap >= 10 ? 2 : 1;
    index = indexFrom(scores, history, round.date);
    if (index !== null) history.push({ date: round.date, index, full: scores.length >= FULL });
    return row;
  });
  for (const s of scores) s.differential = tenth(tenth(s.exact) + s.cut);
  const counts = countsFor(Math.min(scores.length, FULL));
  for (const s of lowest(scores)) s.used = true;
  return { index, counts, scores: scores.length, rows: rows.reverse(), history };
}
function lowest(scores) {
  const recent = scores.slice(-FULL);
  return [...recent].sort((a, b) => tenth(a.exact) + a.cut - (tenth(b.exact) + b.cut)).slice(0, countsFor(recent.length)?.use ?? 0);
}
function indexFrom(scores, history, date) {
  const counts = countsFor(Math.min(scores.length, FULL));
  if (!counts) return null;
  let index = sum(lowest(scores), (s) => tenth(s.exact) + s.cut) / counts.use + counts.adjust;
  const year = new Date(`${date}T12:00:00Z`);
  year.setUTCDate(year.getUTCDate() - 365);
  const best = Math.min(...history.filter((h) => h.full && h.date >= year.toISOString().slice(0, 10)).map((h) => h.index));
  if (scores.length >= FULL && index > best + 3) index = Math.min(best + 3 + (index - best - 3) / 2, best + 5);
  return Math.min(HIGHEST, tenth(index));
}
export const indexText = (index) => (index === null ? '–' : `${index < 0 ? '+' : ''}${Math.abs(index).toFixed(1)}`);
export const strokesText = (strokes) => `${strokes < 0 ? '+' : ''}${Math.abs(strokes)}`;
export function readIndex(text) {
  const typed = String(text ?? '').trim().replace('−', '-');
  if (typed === '') return null;
  const found = /^([+-]?)(\d{1,2}(?:\.\d)?)$/.exec(typed);
  const value = found && Number(found[2]) * (found[1] ? -1 : 1) + 0;
  return found && value <= HIGHEST && value >= -10 ? value : undefined;
}
export { FEWEST };
