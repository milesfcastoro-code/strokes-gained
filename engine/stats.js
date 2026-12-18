// Every number on the desktop: SPEC.md section 6, worked out over many rounds. Screens only show what comes from here (R4).
//
// Not exported from index.js; the phone imports the few parts it uses straight from this file (logger/screens.js).
//
//   const book = openBook(rounds, { from, to, types, course, level });   level: what strokes gained is measured against
//
//   book = { entries, eligible, shots, level }
//   entry = { id, round, result, eligible, shots }      one round, oldest first; result is scoreRound()'s
//   shot  = what scoreRound() gives each shot, plus where it finished and which round it was in
//
// Most numbers come as a group: the shots behind a number, so that the page can list them.
//
//   group = { shots, count, rounds, total, average, thin }     average and total are strokes gained
//
// The groups on the Stats tabs also carry perRound: strokes gained a full round (R29), or null with no full round.

import { DEFAULT_LEVEL, expectedStrokes, inYards, makeChance } from './expected.js';
import { CATEGORIES, isEligible, LEAK_BUCKETS, MISSES, PENALTIES, penaltyStrokes, scoreRound } from './scoring.js';

export { makeChance };

/** A bucket with fewer shots than this is marked "early" (SPEC.md section 6). */
export const ENOUGH_SHOTS = 20;
/** Rounds in a rolling average, and on each side of a before-and-after comparison. */
export const ROLLING = 10;
/** A shot that loses more than this is a big miss. */
export const BIG_MISS = -0.5;
const LATELY = 5; // rounds that count as current form

export const PUTT_BANDS = [[0, '0-5 ft'], [5, '5-10 ft'], [10, '10-20 ft'], [20, '20-35 ft'], [35, '35+ ft']];
export const APPROACH_BANDS = [[40, '40-100'], [100, '100-150'], [150, '150-200'], [200, '200+']];
export const AROUND_BANDS = [[0, '0-10'], [10, '10-20'], [20, '20-40']];
export const APPROACH_LIES = { tee: 'Tee (par 3)', fairway: 'Fairway', rough: 'Rough', thick: 'Thick rough', sand: 'Sand', recovery: 'Recovery' };
export const AROUND_LIES = { fringe: 'Fringe', fairway: 'Fairway', rough: 'Rough', thick: 'Thick rough', sand: 'Sand', recovery: 'Recovery' };
export const CLUBS = { driver: 'Driver', '3-wood': '3-wood', other: 'Other or untagged' };

const sum = (list, value = (x) => x) => list.reduce((total, item) => total + value(item), 0);
const mean = (list, value = (x) => x) => (list.length ? sum(list, value) / list.length : null);
const bandOf = (value, bands) => bands.filter(([start]) => value >= start).at(-1)?.[0];
const share = (made, tried) => ({ made, tried, rate: tried ? made / tried : null });

// ---------------------------------------------------------------- opening the rounds

/** Rounds removed from stats are left out; everything else is scored. Throws, naming the round, if one can't be (C6). */
export function openBook(rounds, { from = '', to = '', types = [], course = '', level = DEFAULT_LEVEL } = {}) {
  const entries = rounds
    .filter((round) => !round.archived)
    .filter((round) => (!from || round.date >= from) && (!to || round.date <= to))
    .filter((round) => (!types.length || types.includes(round.roundType)) && (!course || round.course === course))
    .sort((a, b) => order(a).localeCompare(order(b)))
    .map((round) => openRound(round, level));
  return { entries, eligible: entries.filter((entry) => entry.eligible), shots: entries.flatMap((entry) => entry.shots), level };
}

const order = (round) => `${round.date} ${round.startedAt ?? round.savedAt ?? ''} ${round.id}`;

function openRound(round, level) {
  let result;
  try {
    result = scoreRound(round, level);
  } catch (error) {
    error.round = round;
    throw error;
  }
  const shots = result.holes.flatMap((hole, h) => hole.shots.map((shot, i) => {
    const spot = hole.shots[i + 1] ?? (hole.outcome === 'conceded' ? round.holes[h].finish : null);
    return {
      ...shot,
      roundId: round.id, date: round.date, course: round.course, par: hole.par,
      next: spot && { lie: spot.lie, distance: spot.distance },
      holed: !spot,
      leftYards: spot ? inYards(spot.lie, spot.distance) : 0,
    };
  }));
  return { id: round.id, round, result, eligible: isEligible(round), shots };
}

/**
 * Just the last 10 eligible rounds: how Miles is playing now. earlier: the eligible rounds before them, kept only so
 * that the latest round can be set against the 10 before it (threePuttsLately); nothing else counts them.
 */
export function lately(book) {
  const entries = book.eligible.slice(-ROLLING);
  const earlier = [...(book.earlier ?? []), ...book.eligible.slice(0, -ROLLING)];
  return { entries, eligible: entries, earlier, shots: entries.flatMap((entry) => entry.shots), level: book.level };
}

export function group(shots) {
  const total = sum(shots, (s) => s.strokesGained);
  return {
    shots,
    count: shots.length,
    rounds: new Set(shots.map((s) => s.roundId)).size,
    total,
    average: shots.length ? total / shots.length : null,
    thin: shots.length < ENOUGH_SHOTS,
  };
}

/**
 * Strokes gained a round (R29): the shots that were in full rounds, over how many full rounds there are, so that a
 * bucket's figure is its share of the per-round total, as in the leak table. Shots in other rounds still count per shot.
 * null when there's no full round.
 */
export function perFullRound(book, shots) {
  if (!book.eligible.length) return null;
  const full = new Set(book.eligible.map((e) => e.id));
  return sum(shots.filter((s) => full.has(s.roundId)), (s) => s.strokesGained) / book.eligible.length;
}

/** A group, with its strokes gained a full round as well. */
const counted = (book, shots) => ({ ...group(shots), perRound: perFullRound(book, shots) });

const inCategory = (book, category) => book.shots.filter((s) => s.category === category);

/** Every logged hole in the book that was finished, with its shots and the round it was in. */
const holesOf = (entries) => entries.flatMap((entry) => entry.result.holes
  .filter((hole) => hole.counted)
  .map((hole) => ({ ...hole, roundId: entry.id, shots: entry.shots.filter((s) => s.hole === hole.number) })));

// ---------------------------------------------------------------- level 1: where the strokes go

const averageOf = (entries) => ({
  rounds: entries.length,
  total: mean(entries, (e) => e.result.strokesGained),
  byCategory: Object.fromEntries(Object.keys(CATEGORIES).map((c) => [c, mean(entries, (e) => e.result.byCategory[c].strokesGained)])),
  shots: entries.flatMap((e) => e.shots),
});

/** Strokes gained per round, over the last 10 eligible rounds. */
export const perRound = (book) => averageOf(book.eligible.slice(-ROLLING));

/** Each eligible round, with the rolling average as it stood after it. */
export const trend = (book) => book.eligible.map((entry, i, all) => ({
  id: entry.id,
  date: entry.round.date,
  course: entry.round.course,
  total: entry.result.strokesGained,
  byCategory: Object.fromEntries(Object.keys(CATEGORIES).map((c) => [c, entry.result.byCategory[c].strokesGained])),
  rolling: averageOf(all.slice(Math.max(0, i + 1 - ROLLING), i + 1)),
}));

/** The last 5 eligible rounds against the 10 before them. */
export function form(book) {
  const lately = book.eligible.slice(-LATELY);
  const before = book.eligible.slice(0, -LATELY).slice(-ROLLING);
  return { lately: averageOf(lately), before: averageOf(before) };
}

/** Strokes gained per eligible round by wind, ground and kind of round. */
export const conditions = (book) => ['wind', 'ground', 'roundType'].map((tag) => {
  const values = { wind: ['calm', 'moderate', 'strong'], ground: ['firm', 'normal', 'soft'], roundType: ['tournament', 'casual', 'practice'] }[tag];
  return { tag, rows: values.map((value) => ({ value, ...averageOf(book.eligible.filter((e) => e.round[tag] === value)) })) };
});

/** Eligible rounds on each side of a date: ready once there are 10 of each. A round on the day itself counts as after. */
export function beforeAndAfter(book, date) {
  const before = book.eligible.filter((e) => e.round.date < date).slice(-ROLLING);
  const after = book.eligible.filter((e) => e.round.date >= date).slice(0, ROLLING);
  return { ready: before.length === ROLLING && after.length === ROLLING, before: averageOf(before), after: averageOf(after) };
}

// ---------------------------------------------------------------- one round

/** Strokes gained building up hole by hole, in the order the holes were played. */
export function roundStory(entry) {
  let total = 0;
  return entry.result.holes.filter((h) => h.counted).map((h) => ({ hole: h.number, par: h.par, score: h.score, gained: h.strokesGained, total: (total += h.strokesGained) }));
}

/**
 * The scorecard, nine holes to a row, in the order they were played. score and par are over the same holes, those
 * with a card score (holed or unknown, R23); scored says how many that is, since a conceded hole has none (R24).
 */
export const nines = ({ result }) => [result.holes.slice(0, 9), result.holes.slice(9)].filter((holes) => holes.length).map((holes) => {
  const withScore = holes.filter((h) => h.score !== null);
  return {
    holes,
    yards: sum(holes, (h) => h.yards ?? 0),
    par: sum(withScore, (h) => h.par),
    score: sum(withScore, (h) => h.score),
    scored: withScore.length,
    strokesGained: sum(holes.filter((h) => h.counted), (h) => h.strokesGained),
  };
});

/** From the Tour's expected score to Miles's, on the holes that count. yours is the card score, unless a hole was conceded. */
export function scoreBreakdown(entry) {
  const holes = entry.result.holes.filter((h) => h.counted);
  const tour = sum(holes, (h) => h.eTee);
  const steps = Object.keys(CATEGORIES).map((category) => ({ category, cost: -entry.result.byCategory[category].strokesGained }));
  return { tour, steps, yours: sum(holes, (h) => h.strokes + h.eFinish), holes: holes.length };
}

// ---------------------------------------------------------------- level 2: why

const isFirstPutt = (shot, all) => !all.some((s) => s.roundId === shot.roundId && s.hole === shot.hole && s.lie === 'green' && s.number < shot.number);

/** Holes holed with three putts or more from the green. A conceded hole has no card score (R24), so it's never one. */
const threePutted = (entries) => holesOf(entries).filter((h) => h.outcome === 'holed' && h.shots.filter((s) => s.lie === 'green').length >= 3);

export function putting(book) {
  const putts = inCategory(book, 'putting');
  const short = putts.filter((s) => s.distance < 6);
  const lags = putts.filter((s) => s.distance >= 30 && isFirstPutt(s, putts));
  const missedLags = lags.filter((s) => !s.holed);
  const tagged = missedLags.filter((s) => s.puttMiss);
  return {
    all: counted(book, putts),
    bands: PUTT_BANDS.map(([start, label]) => {
      const some = putts.filter((s) => bandOf(s.distance, PUTT_BANDS) === start);
      return { label, ...counted(book, some), ...share(some.filter((s) => s.holed).length, some.length), tour: mean(some, (s) => makeChance(s.distance, book.level ?? DEFAULT_LEVEL)), misses: puttMissesOf(some) };
    }),
    misses: puttMissesOf(putts),
    inside6: { ...share(short.filter((s) => s.holed).length, short.length), tour: mean(short, (s) => makeChance(s.distance, book.level ?? DEFAULT_LEVEL)), shots: short },
    threePutts: {
      perRound: book.eligible.length ? threePutted(book.eligible).length / book.eligible.length : null,
      count: threePutted(book.entries).length,
      shots: threePutted(book.entries).flatMap((h) => h.shots.filter((s) => s.lie === 'green')),
    },
    // averageLeftFeet is over the missed ones only, so pages show missed (not count) beside it.
    lag: {
      shots: lags, count: lags.length, missed: missedLags, averageLeftFeet: mean(missedLags, (s) => s.leftYards * 3),
      short: share(tagged.filter((s) => s.puttMiss === 'short').length, tagged.length),
    },
  };
}

const lieRow = (shot) => (shot.lie === 'rough' && shot.thick ? 'thick' : shot.lie);
const missesOf = (shots) => {
  const tagged = shots.filter((s) => MISSES.includes(s.miss));
  return { tagged: tagged.length, shots: tagged, counts: Object.fromEntries(MISSES.map((m) => [m, tagged.filter((s) => s.miss === m).length])), lean: leanOf(tagged) };
};

/** Missed putts the phone tagged short or long (Miles, 14 December 2026), and which way they lean. Only the short or long line. */
const puttMissesOf = (putts) => {
  const tagged = putts.filter((s) => s.puttMiss);
  return { tagged: tagged.length, shots: tagged, lean: leanOf(tagged, 'puttMiss') };
};

/** A miss counts this many times one way, out of all its misses on that line, to be a pattern. */
export const LEAN = { least: 6, share: 2 / 3 };
const WAYS = { depth: ['short', 'long'], side: ['left', 'right'] };

/**
 * Which way the tagged misses lean. "Short left" counts as short and as left. Each line (short or long, left or right)
 * is a pattern once it has at least 6 misses and two thirds or more go one way. strongest: the line with the bigger
 * share, or null when neither is a pattern. tag: the shot's field holding the miss, puttMiss for putts.
 *
 *   { depth: { way, count, of, share, shots, pattern }, side: { ... }, strongest }
 */
export function leanOf(tagged, tag = 'miss') {
  const lines = Object.fromEntries(Object.entries(WAYS).map(([line, [a, b]]) => {
    const has = (way) => tagged.filter((s) => s[tag].split(' ').includes(way));
    const [one, other] = [has(a), has(b)];
    const [way, some] = one.length >= other.length ? [a, one] : [b, other];
    const of = one.length + other.length;
    const share = of ? some.length / of : null;
    return [line, { line, way, count: some.length, of, share, shots: some, pattern: of >= LEAN.least && share >= LEAN.share }];
  }));
  const patterns = Object.values(lines).filter((l) => l.pattern).sort((a, b) => b.share - a.share || b.count - a.count);
  return { ...lines, strongest: patterns[0] ?? null };
}

export function approach(book) {
  const shots = inCategory(book, 'approach');
  const inBand = (start) => shots.filter((s) => bandOf(s.distance, APPROACH_BANDS) === start);
  return {
    all: counted(book, shots),
    misses: missesOf(shots),
    bands: APPROACH_BANDS.map(([start, label]) => ({ label, ...counted(book, inBand(start)), averageLeftFeet: mean(inBand(start), (s) => s.leftYards * 3), misses: missesOf(inBand(start)) })),
    grid: Object.entries(APPROACH_LIES).map(([lie, label]) => ({
      lie, label, cells: APPROACH_BANDS.map(([start, band]) => ({ band, ...group(inBand(start).filter((s) => lieRow(s) === lie)) })),
    })),
  };
}

const clubOf = (shot) => (shot.club === 'driver' || shot.club === '3-wood' ? shot.club : 'other');
const IN_PLAY = ['fairway', 'green', 'fringe'];
const isBigDriveMiss = (shot) => penaltyStrokes(shot) > 0 || shot.next?.lie === 'recovery';
const hitFairway = (shot) => penaltyStrokes(shot) === 0 && (shot.holed || IN_PLAY.includes(shot.next.lie));
const firstDrives = (shots) => shots.filter((s) => s.number === 1);

/**
 * missedFairways (Miles, 13 December 2026): the same drives as fairways, the ones that missed. Their strokes gained a
 * full round, and a drive (every round), with the ones that hit beside them. A drive that cost a penalty or found
 * trouble missed, and its strokes gained already carries the penalty.
 */
export function offTheTee(book) {
  const shots = inCategory(book, 'offTheTee');
  const straight = new Set(book.entries.flatMap((e) => e.round.holes.filter((h) => h.straight === true).map((h) => `${e.id} ${h.number}`)));
  const fairways = (some) => {
    const drives = firstDrives(some);
    return { ...share(drives.filter(hitFairway).length, drives.length), shots: drives };
  };
  const drives = firstDrives(shots);
  return {
    all: counted(book, shots),
    misses: missesOf(shots),
    fairways: fairways(shots),
    missedFairways: { ...counted(book, drives.filter((s) => !hitFairway(s))), hit: group(drives.filter(hitFairway)) },
    bigMisses: { ...share(shots.filter(isBigDriveMiss).length, shots.length), shots: shots.filter(isBigDriveMiss) },
    clubs: Object.entries(CLUBS).map(([club, label]) => {
      const some = shots.filter((s) => clubOf(s) === club);
      const measured = some.filter((s) => straight.has(`${s.roundId} ${s.hole}`) && penaltyStrokes(s) === 0);
      return { club, label, ...counted(book, some), fairways: fairways(some), yards: mean(measured, (s) => s.distance - s.leftYards), measured: measured.length };
    }),
  };
}

// ---------------------------------------------------------------- length or accuracy (Miles, 13 December 2026)

/**
 * The Tour's driving, the two numbers the split below rests on. Both cover the years the baseline does (2003 to 2010),
 * so that a Tour drive averages 0 against it, as the split needs.
 *   fairways: the share of par-4 and par-5 tee shots that found the fairway, 63%: 63.4, 63.5, 63.4 and 62.3% in 2006
 *     to 2009. Wiseman, Habibullah and Friar (2011), "The importance of driving distance and driving accuracy on the
 *     PGA and Champions Tours", The Sport Journal, Table 1.
 *   missCost: a missed fairway's cost, 0.35 strokes: the average hole score after missing the fairway minus after
 *     hitting it, penalties and the shorter roll in the rough included; 0.32 to 0.37 each year from 1992 to 2018, with
 *     no trend. Broadie (2019), "Components of Superior Professional Golf Scoring From 1983 to 2018", section 6, page 14.
 */
export const TOUR_DRIVING = { fairways: 0.63, missCost: 0.35 };
/** What a Tour drive that finds the fairway gains: the Tour averages 0, so its hits make up for its misses. */
export const TOUR_HIT = (1 - TOUR_DRIVING.fairways) * TOUR_DRIVING.missCost;
/** Strokes a round: when length and accuracy are closer than this, neither is the strength. */
export const CLOSE_CALL = 0.1;
/** The steps in the what-if table: more yards on every drive, and more of the fairways hit (0.05 is 5 more in 100). */
export const MORE_YARDS = [5, 10, 15, 20];
export const MORE_FAIRWAYS = [0.05, 0.1, 0.15, 0.2];
/** Yards: a drive that finishes this close already gets no closer with more length. */
export const AT_THE_GREEN = 30;

/**
 * Each par 4 and 5 with a tee shot: its tee shots, a re-tee going with the drive it replays, whether the drive found the
 * fairway (as Fairways hit counts it), and the strokes gained of its tee shots together.
 */
function driveHoles(book) {
  const holes = new Map();
  for (const s of inCategory(book, 'offTheTee')) {
    const key = `${s.roundId} ${s.hole}`;
    if (!holes.has(key)) holes.set(key, []);
    holes.get(key).push(s);
  }
  return [...holes.values()].map((shots) => ({ roundId: shots[0].roundId, shots, hit: hitFairway(shots[0]), strokesGained: sum(shots, (s) => s.strokesGained) }));
}

/** The drives in full rounds, a round: what turns a drive's worth into a round's (R29). null with no full round. */
function drivesARound(book, holes) {
  if (!book.eligible.length) return null;
  const full = new Set(book.eligible.map((e) => e.id));
  return holes.filter((h) => full.has(h.roundId)).length / book.eligible.length;
}

/**
 * Where strokes gained off the tee comes from: length, or accuracy. Always against the PGA Tour, whatever level is
 * picked, since only the Tour has published driving numbers (R68).
 *
 * When a drive of Miles's and a Tour drive both find the fairway, only how far they went tells them apart, so length is
 * what his hits gain over the Tour's (TOUR_HIT). Accuracy is the rest: what his misses cost against what the Tour's do.
 * It splits again into how often he misses (his fairway rate against the Tour's, at the Tour's miss cost) and what a
 * miss costs him (his average hit minus his average miss, against the Tour's 0.35, on the drives he missed). On each
 * hole the three add up to its tee shots' strokes gained, so a round's add up to All tee shots a round.
 *
 *   { level, drives, rounds, thin, penalties, fairways: { made, tried, rate, tour },
 *     hit, miss: averages a drive; missCost: { yours, tour } (null without a hit and a miss),
 *     length, accuracy, often, cost, total: { perRound, perDrive, shots }    perRound null with no full round
 *     strength: 'length' | 'accuracy' | 'even' | null }                       null until a drive finds the fairway
 */
export function lengthOrAccuracy(book) {
  const tour = (book.level ?? DEFAULT_LEVEL) === DEFAULT_LEVEL ? book : openBook(book.entries.map((e) => e.round));
  const holes = driveHoles(tour);
  const hits = holes.filter((h) => h.hit), misses = holes.filter((h) => !h.hit);
  const hit = mean(hits, (h) => h.strokesGained), miss = mean(misses, (h) => h.strokesGained);
  const { fairways: tourRate, missCost: tourCost } = TOUR_DRIVING;
  const parts = (h) => (h.hit
    ? { length: h.strokesGained - TOUR_HIT, often: (1 - tourRate) * tourCost, cost: 0 }
    : { length: hit - TOUR_HIT, often: -tourRate * tourCost, cost: tourCost - (hit - h.strokesGained) });
  const full = new Set(tour.eligible.map((e) => e.id));
  // Each part over every drive; behind: the drives it's measured on, for the page to list.
  const part = (name, behind) => {
    const shots = behind.flatMap((h) => h.shots);
    if (hit === null) return { perRound: null, perDrive: null, shots };
    const values = holes.map((h) => ({ h, value: name === 'accuracy' ? parts(h).often + parts(h).cost : parts(h)[name] }));
    return {
      perRound: tour.eligible.length ? sum(values.filter(({ h }) => full.has(h.roundId)), (v) => v.value) / tour.eligible.length : null,
      perDrive: mean(values, (v) => v.value),
      shots,
    };
  };
  const length = part('length', hits), accuracy = part('accuracy', misses);
  const strength = length.perRound === null ? null
    : Math.abs(length.perRound - accuracy.perRound) < CLOSE_CALL ? 'even' : length.perRound > accuracy.perRound ? 'length' : 'accuracy';
  return {
    level: DEFAULT_LEVEL,
    drives: holes.length,
    rounds: new Set(holes.map((h) => h.roundId)).size,
    thin: holes.length < ENOUGH_SHOTS,
    penalties: holes.filter((h) => h.shots.some((s) => penaltyStrokes(s) > 0)).length,
    fairways: { ...share(hits.length, holes.length), tour: tourRate, shots: holes.map((h) => h.shots[0]) },
    hit, miss,
    missCost: { yours: hit !== null && miss !== null ? hit - miss : null, tour: tourCost },
    length,
    accuracy,
    often: part('often', holes),
    cost: part('cost', misses),
    total: { perRound: perFullRound(tour, holes.flatMap((h) => h.shots)), perDrive: mean(holes, (h) => h.strokesGained), shots: holes.flatMap((h) => h.shots) },
    strength,
  };
}

/** Strokes gained a tee shot would have had finishing `yards` closer, in the same lie, but no closer than AT_THE_GREEN. */
function longer(shot, yards, level) {
  if (penaltyStrokes(shot) > 0 || shot.holed || inYards(shot.next.lie, shot.next.distance) <= AT_THE_GREEN || shot.next.lie === 'green' || shot.next.lie === 'fringe') return 0;
  const left = shot.next.distance, nearer = Math.max(left - yards, AT_THE_GREEN);
  return expectedStrokes(shot.next.lie, left, level) - expectedStrokes(shot.next.lie, nearer, level);
}

/**
 * What more would be worth, in strokes a round, against the level picked. Rows: the fairway rate now and up to 20 more
 * in every 100 drives (never past all of them). Columns: length now and up to 20 yards more on every drive.
 *
 *   More length: every tee shot finishes that many yards closer, in the same lie, but no closer than 30 yards; one that
 *   cost a penalty, or finished that close already, gains nothing.
 *   More fairways: each turns an average miss into an average hit, at the length of that column.
 *
 *   { rate, drivesARound, thin, perFairway, perYard, yardsForAFairway,
 *     rows: [{ more, rate, cells: [{ yards, perRound }] }] }     perRound null with no full round
 * perFairway: one more fairway a round; perYard: one more yard a drive; yardsForAFairway: the yards worth as much.
 */
export function whatMoreIsWorth(book) {
  const level = book.level ?? DEFAULT_LEVEL;
  const holes = driveHoles(book);
  const hits = holes.filter((h) => h.hit), misses = holes.filter((h) => !h.hit);
  const rate = holes.length ? hits.length / holes.length : null;
  const n = drivesARound(book, holes);
  const at = (some, yards) => mean(some, (h) => h.strokesGained + sum(h.shots, (s) => longer(s, yards, level)));
  // A drive's worth at this length and fairway rate. A side with no drives has no average, and never needs one: at a
  // rate of 0 or 1 its share is nothing, and more fairways need a hit to turn a miss into.
  const worth = (yards, fairways) => (fairways > 0 ? fairways * at(hits, yards) : 0) + (fairways < 1 ? (1 - fairways) * at(misses, yards) : 0);
  const now = holes.length ? worth(0, rate) : null;
  const steps = holes.length ? [0, ...MORE_FAIRWAYS.filter((more) => hits.length && rate + more <= 1 + 1e-9)] : [];
  const rows = steps.map((more) => ({
    more,
    rate: rate + more,
    cells: [0, ...MORE_YARDS].map((yards) => ({ yards, perRound: n === null ? null : (worth(yards, rate + more) - now) * n })),
  }));
  const perFairway = hits.length && misses.length ? at(hits, 0) - at(misses, 0) : null;
  const perYard = holes.length ? (worth(10, rate) - now) / 10 : null;
  return {
    rate,
    drives: holes.length,
    drivesARound: n,
    thin: holes.length < ENOUGH_SHOTS,
    level,
    perFairway,
    perYard,
    yardsForAFairway: perFairway > 0 && perYard > 0 && n ? perFairway / (perYard * n) : null,
    rows,
  };
}

export function aroundTheGreen(book) {
  const shots = inCategory(book, 'aroundTheGreen');
  // A tee shot only gets here on a par 3 under 40 yards, and the leak table counts it as fairway.
  const lieOf = (s) => (s.lie === 'tee' ? 'fairway' : lieRow(s));
  const saves = holesOf(book.entries).filter((h) => h.outcome === 'holed').map((hole) => {
    const at = hole.shots.findIndex((s) => s.category === 'aroundTheGreen');
    if (at === -1) return null;
    const rest = hole.shots.slice(at);
    return { lie: lieOf(rest[0]), saved: rest.length + sum(rest, penaltyStrokes) <= 2, shot: rest[0] };
  }).filter(Boolean);
  const upAndDown = (some) => ({ ...share(some.filter((s) => s.saved).length, some.length), shots: some.map((s) => s.shot) });
  const rowOf = (label, some, savesHere) => ({ label, ...counted(book, some), averageLeftFeet: mean(some, (s) => s.leftYards * 3), upAndDown: upAndDown(savesHere) });
  return {
    all: counted(book, shots),
    averageLeftFeet: mean(shots, (s) => s.leftYards * 3),
    upAndDown: upAndDown(saves),
    lies: Object.entries(AROUND_LIES).map(([lie, label]) => ({ lie, ...rowOf(label, shots.filter((s) => lieOf(s) === lie), saves.filter((s) => s.lie === lie)) })),
    bands: AROUND_BANDS.map(([start, label]) => {
      const here = (s) => bandOf(inYards(s.lie, s.distance), AROUND_BANDS) === start;
      return rowOf(label, shots.filter(here), saves.filter((s) => here(s.shot)));
    }),
  };
}

/** For reference. Holes with no card score are left out of everything score-based (R24). */
/** A green in regulation: on the green, or holed, in par minus two strokes or fewer, penalties counted. */
export function inRegulation(hole) {
  const allowed = hole.par - 2;
  let strokes = 0;
  for (const s of hole.shots) {
    if (s.lie === 'green') return strokes <= allowed;
    strokes += 1 + penaltyStrokes(s);
  }
  return strokes <= allowed; // holed from off the green
}

export function traditional(book) {
  const holes = holesOf(book.entries).filter((h) => h.outcome === 'holed');
  const missed = holes.filter((h) => !inRegulation(h));
  const full = book.eligible.filter((e) => e.result.holesWithScore === 18);
  return {
    fairways: offTheTee(book).fairways,
    greens: share(holes.length - missed.length, holes.length),
    scrambling: share(missed.filter((h) => h.score <= h.par).length, missed.length),
    puttsPerRound: mean(book.eligible, (e) => e.shots.filter((s) => s.lie === 'green').length),
    scoring: { average: mean(full, (e) => e.result.score), toPar: mean(full, (e) => e.result.score - e.result.par), rounds: full.length },
    results: RESULTS.map(({ key, label, is }) => ({ key, label, count: holes.filter((h) => is(h.score - h.par)).length, of: holes.length })),
  };
}

// ---------------------------------------------------------------- par 3s, 4s and 5s (Miles, 13 December 2026)

/** A par with fewer holes than this is marked "early": holes, not shots (Miles, 13 December 2026). */
export const ENOUGH_HOLES = 20;
export const PARS = [3, 4, 5];
/** What a hole's score was against its par. */
export const RESULTS = [
  { key: 'eagle', label: 'Eagle or better', is: (n) => n <= -2 },
  { key: 'birdie', label: 'Birdie', is: (n) => n === -1 },
  { key: 'par', label: 'Par', is: (n) => n === 0 },
  { key: 'bogey', label: 'Bogey', is: (n) => n === 1 },
  { key: 'double', label: 'Double or worse', is: (n) => n >= 2 },
];

/**
 * Every hole of one par in some rounds (SPEC.md section 6). Strokes gained is over every hole that counts, holed or
 * conceded; the score figures are over the holed ones only, since a conceded hole has no card score (R24).
 *
 *   { par, holes, rounds, thin, shots, strokesGained, perHole,
 *     byCategory: { offTheTee: { total, perHole, shots }, ... },     add up to strokesGained
 *     scored: { holes, score, par, toPar, average, averageToPar, shots },
 *     results: [{ key, label, count, shots }] }                      add up to scored.holes
 */
function onPar(entries, par) {
  const holes = holesOf(entries).filter((h) => h.par === par);
  const holed = holes.filter((h) => h.outcome === 'holed');
  const shotsOf = (some) => some.flatMap((h) => h.shots);
  const perHole = (total) => (holes.length ? total / holes.length : null);
  const strokesGained = sum(holes, (h) => h.strokesGained);
  const score = sum(holed, (h) => h.score), parTotal = sum(holed, (h) => h.par);
  return {
    par,
    holes: holes.length,
    rounds: new Set(holes.map((h) => h.roundId)).size,
    thin: holes.length < ENOUGH_HOLES,
    shots: shotsOf(holes),
    strokesGained,
    perHole: perHole(strokesGained),
    byCategory: Object.fromEntries(Object.keys(CATEGORIES).map((c) => {
      const total = sum(holes, (h) => h.byCategory[c].strokesGained);
      return [c, { total, perHole: perHole(total), shots: shotsOf(holes).filter((s) => s.category === c) }];
    })),
    scored: {
      holes: holed.length, score, par: parTotal,
      toPar: holed.length ? score - parTotal : null,
      average: mean(holed, (h) => h.score),
      averageToPar: mean(holed, (h) => h.score - h.par),
      shots: shotsOf(holed),
    },
    results: RESULTS.map(({ key, label, is }) => {
      const some = holed.filter((h) => is(h.score - h.par));
      return { key, label, count: some.length, shots: shotsOf(some) };
    }),
  };
}

/** Par 3s, 4s and 5s over every round in the book. */
export const byPar = (book) => PARS.map((par) => onPar(book.entries, par));

/**
 * One round's par 3s, 4s and 5s, for the line under its scorecard: only the pars it has. conceded and unknown name the
 * holes left out of the score (a conceded one still counts in strokes gained; an unknown one in nothing, R23).
 */
export const roundByPar = (entry) => PARS.map((par) => {
  const numbers = (outcome) => entry.result.holes.filter((h) => h.par === par && h.outcome === outcome).map((h) => h.number);
  return { ...onPar([entry], par), conceded: numbers('conceded'), unknown: numbers('unknown') };
}).filter((p) => p.holes || p.unknown.length);

/**
 * Strokes gained a hole on one par, in each full round that has a hole of it (R29), with the average over the last 10
 * of those rounds as it stood after each: every hole of that par in them, pooled.
 *
 *   [{ id, date, course, holes, perHole, toPar, rolling: { holes, rounds, perHole, thin, shots } }]
 */
export function parTrend(book, par) {
  const played = book.eligible.filter((entry) => entry.result.holes.some((h) => h.counted && h.par === par));
  return played.map((entry, i) => {
    const here = onPar([entry], par);
    const lastTen = onPar(played.slice(Math.max(0, i + 1 - ROLLING), i + 1), par);
    return {
      id: entry.id, date: entry.round.date, course: entry.round.course,
      holes: here.holes, perHole: here.perHole, toPar: here.scored.toPar,
      rolling: { holes: lastTen.holes, rounds: lastTen.rounds, perHole: lastTen.perHole, thin: lastTen.thin, shots: lastTen.shots },
    };
  });
}

// ---------------------------------------------------------------- penalties (Miles, 14 December 2026)

/** The kinds, as the phone's Penalty button offers them (R20). Water and unplayable share one, as do OB and lost ball. */
export const PENALTY_KINDS = Object.fromEntries(Object.entries(PENALTIES).map(([kind, { label }]) => [kind, label]));
/** Distance at the start, in yards (green and fringe feet as yards). */
export const PENALTY_BANDS = [[0, 'Inside 40'], [40, '40-100'], [100, '100-150'], [150, '150-200'], [200, '200-300'], [300, '300+']];
export const PENALTY_LIES = { tee: 'Tee', fairway: 'Fairway', rough: 'Rough', sand: 'Sand', recovery: 'Recovery', fringe: 'Fringe', green: 'Green' };
/** Club tags in bag order, as the phone lists them (logger/words.js), then untagged. */
const PENALTY_CLUBS = ['driver', '3-wood', '5-wood', 'hybrid', '3-iron', '4-iron', '5-iron', '6-iron', '7-iron', '8-iron', '9-iron', 'PW', 'GW', 'SW', 'LW', 'other', 'untagged'];

const hasPenalty = (shot) => penaltyStrokes(shot) > 0;

/**
 * A set of penalty shots: how many, their penalty strokes, and what they cost. The cost is the strokes gained of the
 * shots that caused them, penalty strokes included (R1, R53): it's already inside strokes gained, never added again.
 *
 *   { shots, count, strokes, total, average, perRound }   average: a penalty; perRound: a full round (R29), or null
 */
function penaltyGroup(book, shots) {
  return { shots, count: shots.length, strokes: sum(shots, penaltyStrokes), total: sum(shots, (s) => s.strokesGained), average: mean(shots, (s) => s.strokesGained), perRound: perFullRound(book, shots) };
}

/** Rows of penalties out of the shots played from each place. thin: fewer than 20 shots played from there. */
function penaltyRows(book, keys, keyOf) {
  return keys.map(([key, label]) => {
    const played = book.shots.filter((s) => keyOf(s) === key);
    const here = penaltyGroup(book, played.filter(hasPenalty));
    return { key, label, played: played.length, playedShots: played, rate: played.length ? here.count / played.length : null, thin: played.length < ENOUGH_SHOTS, ...here };
  }).filter((row) => row.played);
}

/**
 * Every logged hole in play order, oldest round first: whether it was penalty-free, and at, its place in the order the
 * round was played (0 for the first hole played), counting unknown holes, which are themselves left out (R23).
 */
const penaltyHoles = (entries) => entries.flatMap((entry) => entry.result.holes
  .map((hole, at) => ({ hole, at }))
  .filter(({ hole }) => hole.counted)
  .map(({ hole, at }) => {
    const shots = entry.shots.filter((s) => s.hole === hole.number);
    return { ...hole, roundId: entry.id, at, shots, free: !shots.some(hasPenalty), penalties: shots.filter(hasPenalty) };
  }));

/** Early and late in a round: by place in the order played (Miles, 14 December 2026). */
export const PENALTY_THIRDS = [[0, 'Holes 1-6'], [6, 'Holes 7-12'], [12, 'Holes 13-18']];
/** Which way, from the miss tag. "Short left" counts as short and as left, as in leanOf. */
export const PENALTY_WAYS = ['on target', 'left', 'right', 'short', 'long'];
const wentWay = (shot, way) => (way === 'on target' ? shot.miss === 'on target' : MISSES.includes(shot.miss) && shot.miss.split(' ').includes(way));

/**
 * Does it compound: strokes gained on the next hole played in the same round after a hole with a penalty, against the
 * average logged hole. An unknown next hole, or none (the round's last hole), is skipped.
 *
 *   { holes, average, usual, difference, thin, shots }    average and usual: strokes gained a hole
 */
function nextHoles(book) {
  const all = holesOf(book.entries);
  const after = book.entries.flatMap((entry) => entry.result.holes.map((hole, i) => ({ hole, next: entry.result.holes[i + 1], entry }))
    .filter(({ hole, next }) => hole.counted && next?.counted && hole.shots.some(hasPenalty))
    .map(({ next, entry }) => ({ ...next, shots: entry.shots.filter((s) => s.hole === next.number) })));
  const average = mean(after, (h) => h.strokesGained), usual = mean(all, (h) => h.strokesGained);
  return { holes: after.length, average, usual, difference: average === null ? null : average - usual, thin: after.length < ENOUGH_HOLES, shots: after.flatMap((h) => h.shots) };
}

/** Penalty-free holes: made of tried, with the holes' shots. */
const freeHoles = (holes) => ({ ...share(holes.filter((h) => h.free).length, holes.length), shots: holes.flatMap((h) => h.shots) });

/**
 * Penalties (SPEC.md section 6, "Penalties"): how often, what kind, from where, what they cost and how well they're
 * avoided. Every rate is out of the shots or holes in the book; per round counts full rounds only (R29).
 *
 *   { level, all: penaltyGroup, strokesPerRound, holes: { made, tried, rate, shots },
 *     run: { since, longest, last },          holes since the last penalty, the longest run, the last penalty shot or null
 *     kinds: [{ kind, label, ...penaltyGroup }],
 *     by: { part, club, lie, distance, way },  rows: { key, label, played, rate, thin, ...penaltyGroup }
 *     untagged: penalty shots with no miss tag,
 *     thirds: [{ key, label, holes, rate, thin, ...penaltyGroup }],   early and late in a round, out of holes played
 *     next: nextHoles(book),
 *     trend: penaltyTrend(book), lately: { ready, now, before } }   penalty-free holes, last 10 full rounds against the 10 before
 */
export function penalties(book) {
  const shots = book.shots.filter(hasPenalty);
  const holes = penaltyHoles(book.entries);
  let since = 0, longest = 0, run = 0;
  for (const h of holes) {
    run = h.free ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  since = run;
  const full = book.eligible;
  const fullPenalties = full.flatMap((e) => e.shots).filter(hasPenalty);
  const now = full.slice(-ROLLING), before = full.slice(0, -ROLLING).slice(-ROLLING);
  const sideOf = (entries) => ({ rounds: entries.length, ...freeHoles(penaltyHoles(entries)) });
  const clubOfShot = (s) => (s.club ? (PENALTY_CLUBS.includes(s.club) ? s.club : 'other') : 'untagged');
  return {
    level: book.level ?? DEFAULT_LEVEL,
    all: penaltyGroup(book, shots),
    strokesPerRound: full.length ? sum(fullPenalties, penaltyStrokes) / full.length : null,
    holes: freeHoles(holes),
    run: { since: holes.length ? since : null, longest: holes.length ? longest : null, last: shots.at(-1) ?? null },
    kinds: Object.entries(PENALTY_KINDS).map(([kind, label]) => ({ kind, label, ...penaltyGroup(book, shots.filter((s) => s.penalty.type === kind)) })),
    by: {
      part: penaltyRows(book, Object.entries(CATEGORIES), (s) => s.category),
      club: penaltyRows(book, PENALTY_CLUBS.map((c) => [c, c]), clubOfShot),
      lie: penaltyRows(book, Object.entries(PENALTY_LIES), (s) => s.lie),
      distance: penaltyRows(book, PENALTY_BANDS.map(([start, label]) => [start, label]), (s) => bandOf(inYards(s.lie, s.distance), PENALTY_BANDS)),
      way: PENALTY_WAYS.map((way) => {
        const played = book.shots.filter((s) => wentWay(s, way));
        const here = penaltyGroup(book, played.filter(hasPenalty));
        return { key: way, label: way, played: played.length, playedShots: played, rate: played.length ? here.count / played.length : null, thin: played.length < ENOUGH_SHOTS, ...here };
      }).filter((row) => row.played),
    },
    untagged: shots.filter((s) => !MISSES.includes(s.miss)),
    thirds: PENALTY_THIRDS.map(([start, label]) => {
      const some = holes.filter((h) => bandOf(h.at, PENALTY_THIRDS) === start);
      const here = penaltyGroup(book, some.flatMap((h) => h.penalties));
      return { key: start, label, holes: some.length, rate: some.length ? here.count / some.length : null, thin: some.length < ENOUGH_HOLES, ...here };
    }),
    next: nextHoles(book),
    trend: penaltyTrend(book),
    lately: { ready: now.length === ROLLING && before.length === ROLLING, now: sideOf(now), before: sideOf(before) },
  };
}

/**
 * Each full round (R29), oldest first: its penalty strokes, penalties and penalty-free holes, with the average penalty
 * strokes a round over the last 10 as it stood after it.
 *
 *   [{ id, date, course, strokes, count, cost, holes: { made, tried }, shots, rolling: { rounds, strokes, shots } }]
 */
export function penaltyTrend(book) {
  return book.eligible.map((entry, i, all) => {
    const mine = entry.shots.filter(hasPenalty);
    const lastTen = all.slice(Math.max(0, i + 1 - ROLLING), i + 1);
    const tenShots = lastTen.flatMap((e) => e.shots).filter(hasPenalty);
    const holes = penaltyHoles([entry]);
    return {
      id: entry.id, date: entry.round.date, course: entry.round.course,
      strokes: sum(mine, penaltyStrokes), count: mine.length, cost: sum(mine, (s) => s.strokesGained),
      holes: share(holes.filter((h) => h.free).length, holes.length), shots: mine,
      rolling: { rounds: lastTen.length, strokes: sum(tenShots, penaltyStrokes) / lastTen.length, shots: tenShots },
    };
  });
}

// ---------------------------------------------------------------- level 3: what to work on

/**
 * Strokes lost per round in every leak bucket, worst first. Full 18-hole rounds only, so that they add up to the total
 * strokes gained per round (Miles's choice).
 */
export function leakTable(book) {
  const rounds = book.eligible.length;
  const shots = book.eligible.flatMap((e) => e.shots);
  return Object.entries(LEAK_BUCKETS).map(([bucket, { category, label }]) => {
    const here = group(shots.filter((s) => s.bucket === bucket));
    return { bucket, category, label, ...here, shotsPerRound: rounds ? here.count / rounds : 0, perRound: rounds ? here.total / rounds : 0 };
  }).filter((row) => row.count).sort((a, b) => a.perRound - b.perRound);
}

/** The kinds of shot that a leak calls for working on. */
export const FOCUS = {
  'putt-0': 'Start line and stroke',
  'putt-5': 'Start line and green reading',
  'putt-10': 'Start line and green reading',
  'putt-20': 'Speed control', // unless pace looks fine: see pace()
  'putt-35': 'Speed control',
};

/**
 * Pace looks poor at this many three-putts a round, or when missed long putts finish more than this far away.
 * earlierRounds: full rounds needed before the latest one to say whether its three-putts are up.
 */
export const POOR_PACE = { threePuttsPerRound: 1, leftFeet: 4, least: 5, earlierRounds: 5 };

/**
 * Three-putts in the latest full round against the average over the full rounds before it, up to 10 (Miles,
 * 13 December 2026). Up when the latest round has more than that average, once there are at least 5 earlier full
 * rounds. With a book from lately(), the rounds before the last 10 count as earlier rounds here too.
 *
 *   { up, latest, average, rounds, round, shots }   latest: three-putts in the latest full round (null with none);
 *   average: a round, over the earlier rounds; rounds: how many earlier rounds; shots: the latest round's three-putts
 */
export function threePuttsLately(book) {
  const full = [...(book.earlier ?? []), ...book.eligible];
  const last = full.at(-1);
  const before = full.slice(-1 - ROLLING, -1);
  const latest = last ? threePutted([last]) : [];
  const average = before.length ? threePutted(before).length / before.length : null;
  return {
    up: Boolean(last) && before.length >= POOR_PACE.earlierRounds && latest.length > average,
    latest: last ? latest.length : null,
    average,
    rounds: before.length,
    round: last ? { id: last.id, date: last.round.date, course: last.round.course } : null,
    shots: latest.flatMap((h) => h.shots.filter((s) => s.lie === 'green')),
  };
}

/**
 * Whether pace on the greens looks poor (Miles, 11 and 13 December 2026). Long putts: first putts from 30 feet or more
 * that missed; at least 5 are needed to judge them. Three-putts are per full round. Poor if either test fails, if the
 * latest full round has more three-putts than the rounds before it (threePuttsLately), and also when there aren't yet
 * enough long putts to judge and three-putts don't settle it, so speed control stays the default.
 *
 *   { poor, judged, threePuttsPerRound, leftFeet, missed, threePuttsUp }   threePuttsUp: threePuttsLately()
 */
export function pace(book) {
  const { threePutts, lag } = putting(book);
  const missed = lag.missed.length;
  const judged = missed >= POOR_PACE.least;
  const threePutting = (threePutts.perRound ?? 0) >= POOR_PACE.threePuttsPerRound;
  const leaving = judged && lag.averageLeftFeet > POOR_PACE.leftFeet;
  const threePuttsUp = threePuttsLately(book);
  return { poor: threePutting || leaving || threePuttsUp.up || !judged, judged, threePuttsPerRound: threePutts.perRound, leftFeet: lag.averageLeftFeet, missed, threePuttsUp };
}

/** pace: from pace(). Without it, a 20-35 ft leak gets speed control, as SPEC.md had it before 11 December. */
export function focusFor(leak, { poor = true } = {}) {
  if (leak.category === 'approach') return 'Dispersion and club choice';
  if (leak.category === 'aroundTheGreen') return `Technique from ${{ fringe: 'the fringe', fairway: 'a fairway lie', rough: 'the rough', sand: 'sand', recovery: 'trouble' }[leak.bucket.replace('around-', '')]}`;
  if (leak.bucket === 'putt-20' && !poor) return 'Start line and green reading';
  if (leak.category === 'putting') return FOCUS[leak.bucket];
  const lost = sum(leak.shots, (s) => Math.min(0, s.strokesGained));
  const lostToBigMisses = sum(leak.shots.filter((s) => s.strokesGained < BIG_MISS), (s) => s.strokesGained);
  return lostToBigMisses < lost / 2 ? 'Strategy: club down, aim away from trouble' : null;
}

/**
 * Every bucket losing strokes, worst first, each with its focus. A bucket that gains strokes is never a leak.
 * The 20-35 ft leak, whose focus follows pace, also carries pace(), so that a page can say why.
 */
export function practiceLeaks(book) {
  const howPaceLooks = pace(book);
  return leakTable(book).filter((row) => row.perRound < 0).map((row) => ({
    ...row, focus: focusFor(row, howPaceLooks), ...(row.bucket === 'putt-20' && { pace: howPaceLooks }),
  }));
}

/** The top two leaks. */
export const practiceFocus = (book) => practiceLeaks(book).slice(0, 2);

/** Shots worse than -0.5, and how much of everything lost they account for. */
export function bigMisses(book) {
  const isBig = (s) => s.strokesGained < BIG_MISS;
  const big = book.shots.filter(isBig);
  const lost = (some) => sum(some, (s) => Math.min(0, s.strokesGained));
  return {
    ...group(big),
    perRound: book.eligible.length ? book.eligible.flatMap((e) => e.shots).filter(isBig).length / book.eligible.length : null,
    shareOfLoss: lost(book.shots) ? lost(big) / lost(book.shots) : null,
    byCategory: Object.entries(CATEGORIES).map(([category, label]) => ({ category, label, ...group(big.filter((s) => s.category === category)) })),
    byBucket: Object.entries(LEAK_BUCKETS).map(([bucket, { category, label }]) => ({ bucket, category, label, ...group(big.filter((s) => s.bucket === bucket)) })).filter((row) => row.count),
  };
}
