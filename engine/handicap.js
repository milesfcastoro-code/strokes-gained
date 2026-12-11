// An estimate of a Handicap Index, from the World Handicap System's published rules. Used by the phone and the desktop.
//
// It's an estimate, not the official number: that's GHIN's. It leaves out the daily playing conditions adjustment, which
// needs everyone's scores, and it only knows the rounds logged here.
//
// Below zero is a plus handicap: -2.1 is written +2.1.
//
// The rules, by number: 3.1 net double bogey, 5.1 the differential, 5.2 how many count, 5.8 the caps, 5.9 exceptional
// scores, 6.1 the course handicap.

import { scoreHole } from './scoring.js';

const FULL = 20;          // scores that count toward an index
const FEWEST = 3;         // and the fewest there can be
const HIGHEST = 54;
/** A round this many yards from the rated length is pointed out. */
const YARDS_OFF = 100;

// 5.2a: with this many scores, the lowest `use` are averaged, then adjusted.
const COUNTS = [
  { scores: 3, use: 1, adjust: -2 }, { scores: 4, use: 1, adjust: -1 }, { scores: 5, use: 1, adjust: 0 }, { scores: 6, use: 2, adjust: -1 },
  { scores: 7, use: 2, adjust: 0 }, { scores: 9, use: 3, adjust: 0 }, { scores: 12, use: 4, adjust: 0 }, { scores: 15, use: 5, adjust: 0 },
  { scores: 17, use: 6, adjust: 0 }, { scores: 19, use: 7, adjust: 0 }, { scores: 20, use: 8, adjust: 0 },
];
export const countsFor = (scores) => COUNTS.filter((c) => scores >= c.scores).at(-1) ?? null;

const sum = (list, value) => list.reduce((total, item) => total + value(item), 0);
/** To a tenth, with halves going up. `+ 0` so that it's never minus zero. */
const tenth = (n) => Math.round(Number((n * 10).toFixed(6))) / 10 + 0;

// ---------------------------------------------------------------- courses

const slug = ({ course = '', tees = '' }) => `${course} ${tees}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const courseOfRound = (round, courses) => courses.find((c) => slug(c) === slug(round)) ?? null;

/** What a round was rated: as it was when it was saved, or failing that, what its course says now. */
export function ratingOf(round, courses) {
  const from = round.rating && round.slope ? round : courseOfRound(round, courses);
  return from?.rating && from?.slope ? { rating: from.rating, slope: from.slope, yards: from.ratedYards ?? null } : null;
}

/** What to keep with a round when it's saved, so that changing the course later never changes it. */
export const ratingToKeep = (course) => (course?.rating && course?.slope
  ? { rating: course.rating, slope: course.slope, ...(course.ratedYards && { ratedYards: course.ratedYards }) } : {});

/** 6.1: strokes an index gets on a course. Below zero gives them back. */
export const courseHandicap = (index, { rating, slope, par }) => Math.round(Number((index * (slope / 113) + (rating - par)).toFixed(6))) + 0;

/** Strokes on one hole, from its handicap number. A plus handicap gives back on the easiest holes first. */
export function strokesOn(handicap, holeIndex) {
  const whole = Math.trunc(handicap / 18) + 0, rest = handicap % 18;
  if (rest > 0) return whole + (holeIndex <= rest ? 1 : 0);
  if (rest < 0) return whole - (holeIndex > 18 + rest ? 1 : 0);
  return whole;
}

// ---------------------------------------------------------------- one round

/** Why a round can't count, in words that follow "because", or null. */
export function whyNot(round, courses) {
  if (round.roundType === 'practice') return "it's a practice round";
  if (round.holesPlanned !== 18) return `it's a ${round.holesPlanned}-hole round`;
  if (round.holes.length !== 18 || round.holes.some((h) => !h.outcome)) return "it isn't finished";
  if (!ratingOf(round, courses)) return 'its course has no rating and slope yet';
  return null;
}

/** What each hole counts for. A conceded or picked-up hole counts what it would most likely have taken. */
function holeScores(round) {
  return round.holes.map((hole) => {
    const scored = scoreHole(hole);
    const score = hole.outcome === 'conceded' ? scored.strokes + Math.max(1, Math.round(scored.eFinish)) : scored.score;
    return { number: hole.number, par: hole.par, score };
  });
}

/** 3.1: the score with each hole capped at net double bogey, or par plus five for someone with no index yet. */
function adjustedScore(round, course, rated, index) {
  const holes = holeScores(round);
  const numbers = new Map((course?.holes ?? []).map((h) => [h.number, h.index]));
  const strokes = index === null ? 0 : courseHandicap(index, { ...rated, par: sum(holes, (h) => h.par) });
  const knowsHoles = holes.every((h) => numbers.get(h.number));
  return sum(holes, (h) => Math.min(h.score, index === null ? h.par + 5 : h.par + 2 + (knowsHoles ? strokesOn(strokes, numbers.get(h.number)) : 0)));
}

// ---------------------------------------------------------------- the index

/**
 * Work it out from every round. official: the index on GHIN, if it's been typed in; only used to cap bad holes.
 *
 *   { index, counts, rows, history }
 *
 * index is null until there are three. rows are newest first, one for each round:
 *   { round, score, differential, used, why, yardsOff }     why: what kept it out, or null
 */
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
    // 5.9: a score far better than usual brings the last 20 down.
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

/** The ones that count, of the last 20. */
function lowest(scores) {
  const recent = scores.slice(-FULL);
  return [...recent].sort((a, b) => tenth(a.exact) + a.cut - (tenth(b.exact) + b.cut)).slice(0, countsFor(recent.length)?.use ?? 0);
}

function indexFrom(scores, history, date) {
  const counts = countsFor(Math.min(scores.length, FULL));
  if (!counts) return null;
  let index = sum(lowest(scores), (s) => tenth(s.exact) + s.cut) / counts.use + counts.adjust;
  // 5.8: it can't climb far above the year's best. Only once there's a full 20.
  const year = new Date(`${date}T12:00:00Z`);
  year.setUTCDate(year.getUTCDate() - 365);
  const best = Math.min(...history.filter((h) => h.full && h.date >= year.toISOString().slice(0, 10)).map((h) => h.index));
  if (scores.length >= FULL && index > best + 3) index = Math.min(best + 3 + (index - best - 3) / 2, best + 5);
  return Math.min(HIGHEST, tenth(index));
}

// ---------------------------------------------------------------- as it's written

/** -2.1 as +2.1, and 4 as 4.0. */
export const indexText = (index) => (index === null ? '–' : `${index < 0 ? '+' : ''}${Math.abs(index).toFixed(1)}`);
/** Strokes as they're said: -3 is +3. */
export const strokesText = (strokes) => `${strokes < 0 ? '+' : ''}${Math.abs(strokes)}`;

/** An index as typed, "+2.1" or "8.4": a number, null for nothing, or undefined if it isn't one. */
export function readIndex(text) {
  const typed = String(text ?? '').trim().replace('−', '-');
  if (typed === '') return null;
  const found = /^([+-]?)(\d{1,2}(?:\.\d)?)$/.exec(typed);
  const value = found && Number(found[2]) * (found[1] ? -1 : 1) + 0;
  return found && value <= HIGHEST && value >= -10 ? value : undefined;
}

export { FEWEST };
