import { FEET_LIES, LIES, inYards } from './expected.js';
import { isEligible, PENALTIES, penaltyStrokes, plannedHoles } from './scoring.js';
const RECOVERY_FROM = 30;
const LONG_PUTT = 60;
const BALL_GONE = ['water', 'ob', 'drop'];
const LONG_SHOT = 380;
const HOLE_YARDS = { 3: [50, 300], 4: [200, 600], 5: [400, 750], 6: [500, 950] };
const isDistance = (d) => typeof d === 'number' && Number.isFinite(d) && d > 0;
export function findProblems(round) {
  const problems = [];
  const add = (hole, message) => problems.push({ hole: hole?.number ?? null, message });
  if (!(round.date >= '2000')) problems.push({ hole: null, about: 'date', message: 'The round needs the date it was played.' });
  if (!round.holes.length) add(null, 'No holes have been entered yet.');
  const seen = new Set();
  for (const hole of round.holes) {
    if (seen.has(hole.number)) add(hole, 'This hole is in the round twice.');
    seen.add(hole.number);
    if (![3, 4, 5, 6].includes(hole.par)) add(hole, 'Par is missing.');
    if (hole.outcome === 'unknown') {
      if (!Number.isInteger(hole.score) || hole.score < 1) add(hole, 'An unknown hole still needs its score from the card.');
      continue;
    }
    if (hole.outcome !== 'holed' && hole.outcome !== 'conceded') continue;
    if (!hole.shots.length) {
      add(hole, 'No shots entered. Add them, or mark the hole unknown.');
      continue;
    }
    hole.shots.forEach((shot, i) => {
      if (!LIES.includes(shot.lie) && shot.penalty) add(hole, `Shot ${i + 1} has a penalty but no lie. Fill the shot in, or if the penalty belongs to another shot, pick it there and remove this one.`);
      else if (!LIES.includes(shot.lie)) add(hole, `Shot ${i + 1} has no lie.`);
      else if (!isDistance(shot.distance)) add(hole, `Shot ${i + 1} needs a distance above zero.`);
      if (shot.penalty && !PENALTIES[shot.penalty.type]?.strokes.includes(shot.penalty.strokes)) {
        add(hole, `Shot ${i + 1} has a penalty that isn't one of the choices.`);
      }
    });
    if (hole.outcome === 'conceded') {
      const spot = hole.finish;
      if (!spot || !LIES.includes(spot.lie) || !isDistance(spot.distance)) {
        add(hole, 'Say where the ball lay when the hole was conceded or picked up.');
      }
    }
  }
  return problems;
}
export function findWarnings(round) {
  const warnings = [];
  for (const hole of round.holes) {
    if (hole.outcome === 'unknown') continue;
    const add = (check, message) => warnings.push({ check, hole: hole.number, message });
    if (hole.outcome !== 'holed' && hole.outcome !== 'conceded') {
      add('C5', "Isn't finished. Mark it holed, conceded or picked up, or unknown; otherwise it's left out of strokes gained.");
    }
    if (hole.shots[0] && hole.shots[0].lie !== 'tee') add('C4', "The first shot isn't from the tee.");
    const oddLength = hole.shots[0]?.lie === 'tee' && isDistance(hole.shots[0].distance) && !fitsPar(hole.shots[0].distance, hole.par);
    if (oddLength) add('C9', `${hole.shots[0].distance} yards is an unusual length for a par ${hole.par}. Was a digit missed or added?`);
    const spots = hole.outcome === 'conceded' && hole.finish ? [...hole.shots, hole.finish] : hole.shots;
    spots.forEach((spot, i) => {
      if (!LIES.includes(spot.lie) || !isDistance(spot.distance)) return;
      const which = i < hole.shots.length ? `Shot ${i + 1}` : 'The last spot';
      if (FEET_LIES.includes(spot.lie) && spot.distance > LONG_PUTT) {
        add('C3', `${which} is marked ${spot.lie}, ${Math.round(spot.distance)} feet from the hole. Is that right, or was it yards from another lie?`);
      }
      if (spot.lie === 'recovery' && spot.distance < RECOVERY_FROM) {
        add('C7', `${which} is marked recovery from ${spot.distance} yards. Is that right? Broadie only counts recovery shots from ${RECOVERY_FROM} yards out.`);
      }
      const before = spots[i - 1];
      if (!before || !LIES.includes(before.lie) || !isDistance(before.distance)) return;
      const sameSpot = spot.lie === before.lie && spot.distance === before.distance;
      const penalised = penaltyStrokes(before) > 0;
      if (sameSpot && !penalised) {
        add('C2', `Shot ${i} ended at the same spot it started from, with no penalty. If it was out of bounds or lost, add the penalty.`);
        return;
      }
      const farther = inYards(spot.lie, spot.distance) > inYards(before.lie, before.distance);
      if (farther && !penalised && before.lie !== 'recovery') {
        add('C2', `Shot ${i} finished farther from the hole than it started.`);
      }
      const covered = inYards(before.lie, before.distance) - inYards(spot.lie, spot.distance);
      if (covered > LONG_SHOT && !(oddLength && i === 1)) {
        add('C9', `Shot ${i} went ${Math.round(covered)} yards. Was a digit missed or added, there or on the next shot?`);
      }
      if (before.penalty?.type === 'ob' && !sameSpot) {
        const next = i < hole.shots.length ? `shot ${i + 1} starts` : 'the ball was picked up';
        add('C8', `Shot ${i} is marked OB or lost, replayed, but ${next} somewhere else. Give it the same lie and distance, or pick the penalty that fits.`);
      }
      const reTee = sameSpot && ['water', 'ob'].includes(before.penalty.type);
      if (spot.lie === 'tee' && !reTee) {
        add('C4', `Shot ${i + 1} is marked tee, but it isn't a re-tee after a penalty. Is that the right lie?`);
      }
    });
    const last = hole.shots.at(-1);
    if (hole.outcome === 'holed' && BALL_GONE.includes(last?.penalty?.type)) {
      add('C8', `Shot ${hole.shots.length} was holed, so it can't have gone in water, out of bounds or been lost. Move the penalty to the shot that caused it.`);
    }
    if (hole.outcome === 'holed' && LIES.includes(last?.lie) && isDistance(last.distance) && inYards(last.lie, last.distance) > LONG_SHOT && !(oddLength && hole.shots.length === 1)) {
      add('C9', `Shot ${hole.shots.length} was holed from ${Math.round(inYards(last.lie, last.distance))} yards. Was a digit added, or a shot left out?`);
    }
  }
  const entered = new Set(round.holes.map((hole) => hole.number));
  for (const number of round.holes.length ? plannedHoles(round) : []) {
    if (!entered.has(number)) {
      warnings.push({ check: 'C5', hole: number, message: "Nothing is entered past the tee, so it's left out of your score and strokes gained." });
    }
  }
  return warnings;
}
const fitsPar = (yards, par) => !HOLE_YARDS[par] || (yards >= HOLE_YARDS[par][0] && yards <= HOLE_YARDS[par][1]);
export function whyNotEligible(round) {
  if (isEligible(round)) return [];
  const outcomes = new Map(round.holes.map((hole) => [hole.number, hole.outcome]));
  const unknown = plannedHoles(round).filter((n) => outcomes.get(n) === 'unknown');
  const unfinished = plannedHoles(round).filter((n) => !outcomes.get(n));
  const reasons = [];
  if (round.holesPlanned !== 18) reasons.push(`it's a ${round.holesPlanned}-hole round`);
  if (unfinished.length) reasons.push(`${holeNames(unfinished)} ${unfinished.length === 1 ? "wasn't" : "weren't"} finished`);
  if (unknown.length) reasons.push(`${holeNames(unknown)} ${unknown.length === 1 ? 'is' : 'are'} marked unknown`);
  return reasons.length ? reasons : ["it isn't marked complete"];
}
export const holeNames = (numbers) =>
  numbers.length === 1 ? `hole ${numbers[0]}` : `holes ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`;
export { holeScore } from './scoring.js';
export function recoveryReviewList(round) {
  const list = [];
  for (const hole of round.holes) {
    if (hole.outcome !== 'holed' && hole.outcome !== 'conceded') continue;
    hole.shots.forEach((shot, i) => {
      const next = hole.shots[i + 1] ?? (hole.outcome === 'conceded' ? hole.finish : null);
      const start = inYards(shot.lie, shot.distance);
      const left = next ? inYards(next.lie, next.distance) : 0;
      if (start >= RECOVERY_FROM && shot.lie !== 'recovery' && penaltyStrokes(shot) === 0 && left > 0.6 * start) {
        list.push({ hole: hole.number, shot: i + 1, lie: shot.lie, startYards: start, leftYards: left });
      }
    });
  }
  return list;
}
