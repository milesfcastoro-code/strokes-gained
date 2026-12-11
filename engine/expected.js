// Expected strokes to hole out: the PGA Tour average from a lie and distance.
// SPEC.md R2 and R5. The numbers come from baseline/; none are typed in here.

import baseline from '../baseline/pga-tour-baseline.json' with { type: 'json' };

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

/**
 * E: expected strokes to hole out.
 * distance is in feet for green and fringe, yards for everything else.
 */
export function expectedStrokes(lie, distance) {
  const unit = unitFor(lie);
  if (typeof distance !== 'number' || !Number.isFinite(distance) || distance <= 0) {
    throw new Error(`Distance must be a number above zero (got ${distance} from the ${lie})`);
  }
  return unit === 'feet' ? expectedPutts(distance) : expectedLongGame(lie, distance);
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

/** The Tour's chance of holing a putt from this many feet. */
export const makeChance = (feet) => onePuttChance(feet / 3);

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
