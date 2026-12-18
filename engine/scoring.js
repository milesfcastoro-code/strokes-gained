// Strokes gained per shot, hole, category and leak bucket. SPEC.md sections 2, 3, 5 and 6.
//
// A round is plain data:
//
//   round = {
//     id, version, savedAt, course, tees, date, roundType, wind, ground,   R27
//     holesPlanned: 18 or 9, startingHole, complete,
//     puttUnit, feetPerPace, note, warnings, archived,
//     rating, slope, ratedYards,   as the course was rated when the round was saved (R41)
//     simplified,                  true when logged in the phone's Simplified mode (R72); no tags on its shots
//     matchPlay, startedAt,        phone rounds only; startedAt is how a phone round is told apart (R31)
//     holes: [hole, ...]
//   }
//   hole = {
//     number, par, yards, straight,   straight: the phone's "straight hole?" answer, for drive length
//     outcome: 'holed' | 'conceded' | 'unknown' | null,   null: never finished (C5)
//     shots: [shot, ...],          in the order played; empty for an unknown hole
//     finish: { lie, distance },   conceded / picked up only: where the ball lay (R24)
//     score                        unknown only: the score from the card (R23)
//   }
//   shot = {
//     lie, distance,               where it started: yards, or feet on green and fringe
//     paces,                       what was typed, when green or fringe was paced (R11)
//     penalty: { type, strokes },  only if this shot caused one (R20)
//     club, thick, miss, puttMiss  optional tags (R8)
//   }

import { DEFAULT_LEVEL, expectedStrokes, inYards, LIES } from './expected.js';

export const CATEGORIES = {
  offTheTee: 'Off the tee',
  approach: 'Approach',
  aroundTheGreen: 'Around the green',
  putting: 'Putting',
};

/** Every leak bucket (section 6, Level 3). Each shot lands in exactly one. */
export const LEAK_BUCKETS = {
  'tee-driver': { category: 'offTheTee', label: 'Driver' },
  'tee-3-wood': { category: 'offTheTee', label: '3-wood' },
  'tee-other': { category: 'offTheTee', label: 'Other or untagged club' },
  'approach-40': { category: 'approach', label: '40-100 yards' },
  'approach-100': { category: 'approach', label: '100-150 yards' },
  'approach-150': { category: 'approach', label: '150-200 yards' },
  'approach-200': { category: 'approach', label: '200+ yards' },
  'around-fringe': { category: 'aroundTheGreen', label: 'Fringe' },
  'around-fairway': { category: 'aroundTheGreen', label: 'Fairway' },
  'around-rough': { category: 'aroundTheGreen', label: 'Rough' },
  'around-sand': { category: 'aroundTheGreen', label: 'Sand' },
  'around-recovery': { category: 'aroundTheGreen', label: 'Recovery' },
  'putt-0': { category: 'putting', label: '0-5 ft' },
  'putt-5': { category: 'putting', label: '5-10 ft' },
  'putt-10': { category: 'putting', label: '10-20 ft' },
  'putt-20': { category: 'putting', label: '20-35 ft' },
  'putt-35': { category: 'putting', label: '35+ ft' },
};

/** Penalties the Penalty button offers, with the strokes each may carry (R20). */
export const PENALTIES = {
  water: { label: 'Water or unplayable', strokes: [1] },
  ob: { label: 'OB or lost ball, replayed', strokes: [1] },
  drop: { label: 'OB or lost ball, drop local rule', strokes: [2] },
  other: { label: 'Other penalty', strokes: [1, 2] },
};

/** Where a full swing can finish, for the miss tag (R8). */
export const MISSES = ['on target', 'left', 'right', 'short', 'long', 'short left', 'short right', 'long left', 'long right'];

// How close two totals must be to count as equal; covers computer rounding only.
const TOLERANCE = 1e-9;

/** Where a shot counts. Decided in the order R34, R35, R36, R37. */
export function categoryOf(shot, par) {
  if (shot.lie === 'tee' && par >= 4) return 'offTheTee';
  if (shot.lie === 'green') return 'putting';
  if (shot.lie === 'fringe' || inYards(shot.lie, shot.distance) < 40) return 'aroundTheGreen';
  return 'approach';
}

/** Bands include their lower number and stop just short of the upper. */
function bandStart(value, starts) {
  return starts.filter((start) => value >= start).at(-1);
}

export function leakBucketOf(shot, par) {
  switch (categoryOf(shot, par)) {
    case 'offTheTee':
      return shot.club === 'driver' || shot.club === '3-wood' ? `tee-${shot.club}` : 'tee-other';
    case 'putting':
      return `putt-${bandStart(shot.distance, [0, 5, 10, 20, 35])}`;
    case 'approach':
      return `approach-${bandStart(shot.distance, [40, 100, 150, 200])}`;
    default:
      // A par 3 shorter than 40 yards is the only way a tee shot gets here; a tee is a fairway lie.
      return `around-${shot.lie === 'tee' ? 'fairway' : shot.lie}`;
  }
}

export function penaltyStrokes(shot) {
  return shot.penalty ? shot.penalty.strokes : 0;
}

/** Score on the card: shots plus penalties. null when there isn't one (R24). */
export function holeScore(hole) {
  if (hole.outcome === 'unknown') return hole.score;
  if (hole.outcome === 'holed') return strokesTaken(hole);
  return null;
}

function strokesTaken(hole) {
  return hole.shots.length + hole.shots.reduce((sum, shot) => sum + penaltyStrokes(shot), 0);
}

/**
 * Score one hole. Unknown and unfinished holes come back with counted: false and no shots,
 * so they stay out of all strokes gained (R23, C5).
 * Throws if a hole's data can't be scored; findProblems() in checks.js says why in plain words first.
 */
export function scoreHole(hole, level = DEFAULT_LEVEL) {
  if (hole.outcome !== 'holed' && hole.outcome !== 'conceded') {
    return { number: hole.number, par: hole.par, yards: hole.yards, outcome: hole.outcome, score: holeScore(hole), counted: false, shots: [] };
  }
  assertScorable(hole);

  // E at the end of the hole: 0 when holed, the spot's baseline value when conceded (R3, R24).
  const eFinish = hole.outcome === 'conceded' ? expectedStrokes(hole.finish.lie, hole.finish.distance, level) : 0;

  const shots = hole.shots.map((shot, i) => {
    const next = hole.shots[i + 1];
    const eStart = expectedStrokes(shot.lie, shot.distance, level);
    const eEnd = next ? expectedStrokes(next.lie, next.distance, level) : eFinish;
    const penalty = penaltyStrokes(shot);
    return {
      ...shot,
      hole: hole.number,
      number: i + 1,
      eStart,
      eEnd,
      penaltyStrokes: penalty,
      strokesGained: eStart - eEnd - 1 - penalty, // R1
      category: categoryOf(shot, hole.par),
      bucket: leakBucketOf(shot, hole.par),
    };
  });

  const strokesGained = sum(shots, (s) => s.strokesGained);
  const eTee = expectedStrokes(hole.shots[0].lie, hole.shots[0].distance, level);
  const strokes = strokesTaken(hole);
  const identityGap = strokesGained - (eTee - strokes - eFinish);

  return {
    number: hole.number,
    par: hole.par,
    yards: hole.yards,
    outcome: hole.outcome,
    score: holeScore(hole),
    strokes,
    counted: true,
    shots,
    strokesGained,
    byCategory: totalBy(shots, 'category', Object.keys(CATEGORIES)),
    eTee,
    eFinish,
    identityHolds: Math.abs(identityGap) < TOLERANCE, // R3
    identityGap,
  };
}

/** Score a whole round against a level (the Tour if left out). Throws IdentityError if strokes gained doesn't add up, on any hole (C6) or overall (R39). */
export function scoreRound(round, level = DEFAULT_LEVEL) {
  const holes = round.holes.map((hole) => scoreHole(hole, level));
  for (const hole of holes) {
    if (hole.counted && !hole.identityHolds) {
      throw new IdentityError(`Strokes gained doesn't add up on hole ${hole.number} (off by ${Number(hole.identityGap.toPrecision(3))}).`);
    }
  }

  const shots = holes.flatMap((h) => h.shots);
  const withScore = holes.filter((h) => h.score !== null);
  const strokesGained = sum(shots, (s) => s.strokesGained);
  const byCategory = totalBy(shots, 'category', Object.keys(CATEGORIES));

  // R39: the categories and the holes must both add up to the total.
  const fromCategories = sum(Object.values(byCategory), (c) => c.strokesGained);
  const fromHoles = sum(holes.filter((h) => h.counted), (h) => h.eTee - h.strokes - h.eFinish);
  const matches = (total) => Math.abs(total - strokesGained) < TOLERANCE;
  if (!matches(fromCategories) || !matches(fromHoles)) {
    throw new IdentityError("The round's strokes gained doesn't add up across its holes and categories.");
  }

  return {
    holes,
    shots,
    strokesGained,
    byCategory,
    byBucket: totalBy(shots, 'bucket', Object.keys(LEAK_BUCKETS)),
    score: sum(withScore, (h) => h.score),
    par: sum(withScore, (h) => h.par),
    holesWithScore: withScore.length,
    holesCounted: holes.filter((h) => h.counted).length,
    eligible: isEligible(round),
  };
}

/** The holes a round sets out to play, in playing order. */
export function plannedHoles({ holesPlanned, startingHole = 1 }) {
  return Array.from({ length: holesPlanned }, (_, i) => ((startingHole - 1 + i) % 18) + 1);
}

/** R29: only complete 18-hole rounds with no unknown holes feed per-round figures. checks.js says why not in words. */
export function isEligible(round) {
  const numbers = new Set(round.holes.map((h) => h.number));
  return (
    round.complete === true &&
    round.holesPlanned === 18 &&
    round.holes.length === 18 &&
    numbers.size === 18 &&
    round.holes.every((h) => h.outcome === 'holed' || h.outcome === 'conceded')
  );
}

/** Strokes gained doesn't add up (C6, R39). Always a bug in this code, never bad data, so whoever calls must stop and say so. */
export class IdentityError extends Error {
  constructor(what) {
    super(`${what} This is a bug in the tracker, not a mistake in your round.`);
    this.name = 'IdentityError';
  }
}

function assertScorable(hole) {
  const where = `Hole ${hole.number}`;
  if (!Number.isInteger(hole.par)) throw new Error(`${where} has no par`);
  if (!hole.shots.length) throw new Error(`${where} has no shots`);
  if (hole.outcome === 'conceded' && !hole.finish) throw new Error(`${where} needs the spot where it was conceded`);
  for (const shot of hole.shots) {
    if (!LIES.includes(shot.lie)) throw new Error(`${where} has a shot with no lie`);
    if (shot.penalty && !PENALTIES[shot.penalty.type]?.strokes.includes(shot.penalty.strokes)) {
      throw new Error(`${where} has a penalty that isn't in SPEC.md R20`);
    }
  }
}

function sum(list, value) {
  return list.reduce((total, item) => total + value(item), 0);
}

function totalBy(shots, key, names) {
  const totals = Object.fromEntries(names.map((name) => [name, { shots: 0, strokesGained: 0 }]));
  for (const shot of shots) {
    totals[shot[key]].shots += 1;
    totals[shot[key]].strokesGained += shot.strokesGained;
  }
  return totals;
}
