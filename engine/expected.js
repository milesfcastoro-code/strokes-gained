// Expected strokes to hole out: the PGA Tour average from a lie and distance, or a handicap level's estimate.
// SPEC.md R2, R5 and section 12. The numbers come from baseline/; none are typed in here.

import baseline from '../baseline/pga-tour-baseline.json' with { type: 'json' };
import handicaps from '../baseline/handicap-levels.json' with { type: 'json' };

export const FEET_LIES = ['fringe', 'green'];
export const YARD_LIES = ['tee', 'fairway', 'rough', 'sand', 'recovery'];
export const LIES = [...YARD_LIES, ...FEET_LIES];

/** 'feet' on the green and fringe, 'yards' everywhere else (R10). */
export function unitFor(lie) {
  if (FEET_LIES.includes(lie)) return 'feet';
  if (YARD_LIES.includes(lie)) return 'yards';
  throw new Error(`Unknown lie: ${lie}`);
}

/** Distance in yards, whatever unit the lie is logged in. */
export function inYards(lie, distance) {
  return unitFor(lie) === 'feet' ? distance / 3 : distance;
}

// ---------------------------------------------------------------- levels (SPEC.md section 12)

/** What strokes gained can be measured against. The Tour is the default; the others are estimates. */
export const LEVELS = ['tour', ...Object.keys(handicaps.levels)];
export const DEFAULT_LEVEL = 'tour';

/** A level picked anywhere (a setting, a page address), made safe: anything unknown is the Tour. */
export function levelOf(value) {
  const key = String(value ?? DEFAULT_LEVEL);
  return LEVELS.includes(key) ? key : DEFAULT_LEVEL;
}
export const isEstimate = (level) => levelOf(level) !== DEFAULT_LEVEL;
/** "PGA Tour", "Scratch", "10 handicap". */
export const levelName = (level) => (isEstimate(level) ? handicaps.levels[levelOf(level)].label : 'PGA Tour');
/** A page header: "vs PGA Tour", "vs scratch (estimate)", "vs 10 handicap (estimate)". */
export const versus = (level) => (isEstimate(level) ? `vs ${levelName(level).replace('Scratch', 'scratch')} (estimate)` : 'vs PGA Tour');
/** In a sentence: "the Tour", "a scratch golfer", "a 10 handicap". */
export const whoIs = (level) => (!isEstimate(level) ? 'the Tour' : levelOf(level) === '0' ? 'a scratch golfer' : `a ${levelName(level)}`);

function knownLevel(level) {
  const key = String(level);
  if (!LEVELS.includes(key)) throw new Error(`Unknown level: ${level}`);
  return key;
}

/**
 * E: expected strokes to hole out.
 * distance is in feet for green and fringe, yards for everything else. level: one of LEVELS; the Tour if left out.
 */
export function expectedStrokes(lie, distance, level = DEFAULT_LEVEL) {
  const unit = unitFor(lie);
  if (typeof distance !== 'number' || !Number.isFinite(distance) || distance <= 0) {
    throw new Error(`Distance must be a number above zero (got ${distance} from the ${lie})`);
  }
  const key = knownLevel(level);
  const tour = unit === 'feet' ? expectedPutts(distance) : expectedLongGame(lie, distance);
  if (key === DEFAULT_LEVEL) return tour;
  const table = handicaps.levels[key];
  return unit === 'feet' ? tour + extraPutts(table.putting, distance) : levelLongGame(table, lie, distance);
}

// A level off the green: its own value at the Tour table's rows, a straight line between them. Past either end of its
// rows (under 10 yards, over 600, a tee shot under 100) it keeps the extra it has over the Tour at that end.
function levelLongGame(table, lie, yards) {
  const column = handicaps.longGame.columns.indexOf(lie);
  const rows = table.longGame.rows.filter((row) => row[column] !== null).map((row) => [row[0], row[column]]);
  const [firstYards, firstValue] = rows[0];
  const [lastYards, lastValue] = rows[rows.length - 1];
  if (yards < firstYards) return expectedLongGame(lie, yards) + firstValue - expectedLongGame(lie, firstYards);
  if (yards > lastYards) return expectedLongGame(lie, yards) + lastValue - expectedLongGame(lie, lastYards);
  const i = rows.findIndex(([rowYards]) => rowYards >= yards);
  const [highYards, highValue] = rows[i];
  if (highYards === yards) return highValue;
  const [lowYards, lowValue] = rows[i - 1];
  return lowValue + ((highValue - lowValue) * (yards - lowYards)) / (highYards - lowYards);
}

// A level on the green and fringe: its extra putts over the Tour, a straight line between lengths, none at 0 ft.
function extraPutts({ feet, extraPutts: extra }, distance) {
  if (distance <= feet[0]) return (extra[0] * distance) / feet[0];
  if (distance >= feet[feet.length - 1]) return extra[extra.length - 1];
  const i = feet.findIndex((f) => f >= distance);
  return extra[i - 1] + ((extra[i] - extra[i - 1]) * (distance - feet[i - 1])) / (feet[i] - feet[i - 1]);
}

// ---------------------------------------------------------------- off the green

function tableFor(lie) {
  const column = baseline.longGame.columns.indexOf(lie);
  return baseline.longGame.rows
    .filter((row) => row[column] !== null)
    .map((row) => [row[0], row[column]]);
}

const TABLES = Object.fromEntries(YARD_LIES.map((lie) => [lie, tableFor(lie)]));

function expectedLongGame(lie, yards) {
  const table = TABLES[lie];
  const [firstYards, firstValue] = table[0];
  const [lastYards, lastValue] = table[table.length - 1];

  if (yards < firstYards) {
    // The tee column starts at 100 yards; below that, a fixed gap above the fairway.
    if (lie === 'tee') {
      return expectedLongGame('fairway', yards) + baseline.longGame.teeUnder100.addToFairway;
    }
    return firstValue - baseline.longGame.under10SlopePerYard[lie] * (firstYards - yards);
  }
  if (yards > lastYards) {
    return lastValue + baseline.longGame.over600SlopePerYard[lie] * (yards - lastYards);
  }

  // Straight line between the two rows either side.
  const i = table.findIndex(([rowYards]) => rowYards >= yards);
  const [highYards, highValue] = table[i];
  if (highYards === yards) return highValue;
  const [lowYards, lowValue] = table[i - 1];
  return lowValue + ((highValue - lowValue) * (yards - lowYards)) / (highYards - lowYards);
}

// ---------------------------------------------------------------- putting

function expectedPutts(feet) {
  const longest = baseline.putting.longestPlottedFeet;
  if (feet > longest) {
    return puttingModel(longest) + baseline.putting.over60SlopePerFoot * (feet - longest);
  }
  return puttingModel(feet);
}

// Broadie equation A3: 1 x P(one putt) + 2 x P(two) + 3 x P(three or more).
function puttingModel(feet) {
  const yards = feet / 3;
  const p1 = onePuttChance(yards);
  const p3 = threePuttChance(yards);
  return p1 + 2 * (1 - p1 - p3) + 3 * p3;
}

/**
 * The chance of holing a putt from this many feet: the Tour's, or a level's estimate. A level holes from d feet as
 * often as the Tour does from d x its stretch (baseline/handicap-levels.json, makeStretch).
 */
export function makeChance(feet, level = DEFAULT_LEVEL) {
  const key = knownLevel(level);
  const stretch = key === DEFAULT_LEVEL ? 1 : handicaps.levels[key].makeStretch;
  return onePuttChance((feet * stretch) / 3);
}

// Broadie equation A1: the putt is on line, and rolls far enough but not too far.
function onePuttChance(yards) {
  const m = baseline.putting.onePutt;
  const widestAngle = (Math.atan(m.holeRadiusInches / 36 / yards) * 180) / Math.PI;
  const spread = m.sigmaDistance * (yards + m.targetPastHoleYards);
  const onLine = 2 * normalCdf(widestAngle / m.sigmaAngleDegrees) - 1;
  const goodPace =
    normalCdf((m.holeoutWindowYards - m.targetPastHoleYards) / spread) -
    normalCdf(-m.targetPastHoleYards / spread);
  return onLine * goodPace;
}

// Broadie equation A2.
function threePuttChance(yards) {
  const { a0, a1, a2, a3 } = baseline.putting.threePutt;
  return 1 / (1 + Math.exp(a0 + a1 * yards + a2 * yards * yards)) + a3;
}

// Chance that a standard normal value falls below z.
function normalCdf(z) {
  if (z < 0) return 1 - normalCdf(-z);
  if (z > 8) return 1;
  let term = z;
  let sum = z;
  for (let k = 1; term > 1e-17 * sum; k++) {
    term *= (z * z) / (2 * k + 1);
    sum += term;
  }
  return 0.5 + (sum * Math.exp((-z * z) / 2)) / Math.sqrt(2 * Math.PI);
}
