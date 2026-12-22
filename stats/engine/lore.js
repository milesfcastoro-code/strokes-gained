import { DEFAULT_LEVEL, expectedStrokes, makeChance as chance } from './expected.js';
import { penaltyStrokes } from './scoring.js';
import { approach, APPROACH_BANDS, aroundTheGreen, ENOUGH_SHOTS, inRegulation, LEAN, offTheTee, traditional } from './stats.js';
const sum = (list, value = (x) => x) => list.reduce((total, item) => total + value(item), 0);
const mean = (list, value = (x) => x) => (list.length ? sum(list, value) / list.length : null);
const holesIn = (entries) => entries.flatMap((e) => e.result.holes.filter((h) => h.counted).map((h) => ({
  ...h, course: e.round.course, date: e.round.date, roundId: e.id, shots: e.shots.filter((s) => s.hole === h.number),
})));
const signed = (best, h) => (h.strokesGained > best.strokesGained ? h : best);
const E = (lie, distance, level = DEFAULT_LEVEL) => expectedStrokes(lie, distance, level);
const makeChance = (feet, level = DEFAULT_LEVEL) => chance(feet, level);
const fromGreen = (feet, level) => (feet <= 0 ? 0 : E('green', feet, level));
function solve(f, target, low, high) {
  if (f(low) > target || f(high) < target) return null;
  for (let i = 0; i < 100; i++) {
    const middle = (low + high) / 2;
    if (f(middle) < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}
export const closer = (feet, by, level) => fromGreen(feet, level) - fromGreen(feet - by, level);
export const breakEven = (lie, yards, level) => solve((feet) => E('green', feet, level), E(lie, yards, level) - 1, 0.1, 300);
export const sameAs = (lie, yards, otherLie, level) => solve((y) => E(otherLie, y, level), E(lie, yards, level), 1, 600);
export const evenMoney = (level) => solve((feet) => -makeChance(feet, level), -0.5, 1, 60);
export const twoPuttLength = (level) => solve((feet) => E('green', feet, level), 2, 1, 150);
export const shotValue = (from, to, level) => E(from.lie, from.distance, level) - (to ? E(to.lie, to.distance, level) : 0) - 1;
export function worth(level = DEFAULT_LEVEL) {
  const E = (lie, distance) => expectedStrokes(lie, distance, level);
  const makeChance = (feet) => chance(feet, level);
  const breakEven = (lie, yards) => breakEvenAt(lie, yards, level);
  const closer = (feet, by) => closerAt(feet, by, level);
  const sameAs = (lie, yards, otherLie) => sameAsAt(lie, yards, otherLie, level);
  const shotValue = (from, to) => shotValueAt(from, to, level);
  const evenMoney = () => evenMoneyAt(level);
  const twoPuttLength = () => twoPuttLengthAt(level);
  const wedge = 75, iron = 175, by = 2;
  const wedgeLeave = breakEven('fairway', wedge), ironLeave = breakEven('fairway', iron);
  const wedgeWorth = closer(wedgeLeave, by), ironWorth = closer(ironLeave, by);
  const par4 = { lie: 'tee', distance: 420 };
  return {
    wedgesAndIrons: { wedge, iron, by, wedgeLeave, ironLeave, wedgeWorth, ironWorth, times: wedgeWorth / ironWorth },
    breakEvens: [50, 100, 150, 200].map((yards) => ({ yards, feet: breakEven('fairway', yards) })),
    rough: { yards: 150, fairway: sameAs('rough', 150, 'fairway'), extra: sameAs('rough', 150, 'fairway') - 150, shorter: 100, shorterFairway: sameAs('rough', 100, 'fairway') },
    bunker: { yards: 20, sand: E('sand', 20), rough: E('rough', 20), fairway: E('fairway', 20) },
    evenMoney: { feet: evenMoney(), short: 3, shortChance: makeChance(3), long: 15, longChance: makeChance(15) },
    twoPutts: { feet: twoPuttLength() },
    shortMiss: {
      feet: 3, left: 1, cost: -shotValue({ lie: 'green', distance: 3 }, { lie: 'green', distance: 1 }),
      hole: par4.distance, out: 150,
      trees: -shotValue(par4, { lie: 'recovery', distance: 150 }), rough: -shotValue(par4, { lie: 'rough', distance: 150 }),
    },
    goForIt: { from: 250, bunker: 20, layUp: 100, afterBunker: E('sand', 20), afterLayUp: E('fairway', 100), better: E('fairway', 100) - E('sand', 20) },
    parValues: [[3, 180], [4, 420], [5, 540]].map(([par, yards]) => ({ par, yards, expected: E('tee', yards), underPar: par - E('tee', yards) })),
    parThree: {
      yards: 180, middle: 40,
      toMiddle: shotValue({ lie: 'tee', distance: 180 }, { lie: 'green', distance: 40 }),
      bunker: 10, inBunker: shotValue({ lie: 'tee', distance: 180 }, { lie: 'sand', distance: 10 }),
      inRough: shotValue({ lie: 'tee', distance: 180 }, { lie: 'rough', distance: 10 }),
    },
    lag: {
      from: 40, close: 3, far: 6,
      toClose: shotValue({ lie: 'green', distance: 40 }, { lie: 'green', distance: 3 }),
      toFar: shotValue({ lie: 'green', distance: 40 }, { lie: 'green', distance: 6 }),
    },
    fairwayBunker: { yards: 150, fairway: E('fairway', 150), rough: E('rough', 150), sand: E('sand', 150) },
    holeOuts: {
      approach: 150, fromApproach: shotValue({ lie: 'fairway', distance: 150 }, null),
      ace: 180, fromAce: shotValue({ lie: 'tee', distance: 180 }, null),
      chip: 20, fromChip: shotValue({ lie: 'rough', distance: 20 }, null),
    },
    perTenYards: { from: 100, to: 200, cost: (E('fairway', 200) - E('fairway', 100)) / 10 },
    putts: [8, 30, 60].map((feet) => ({ feet, expected: E('green', feet) })),
    makes: [5, 10, 20].map((feet) => ({ feet, chance: makeChance(feet) })),
    fiveFeet: { by: 5, near: 8, far: 40, nearWorth: closer(8, 5), farWorth: closer(40, 5) },
    layUpCloser: { far: 100, near: 50, saves: E('fairway', 100) - E('fairway', 50) },
    longerDrive: { hole: 450, drive: 280, by: 20, worth: E('fairway', 450 - 280) - E('fairway', 450 - 300) },
    water: { hole: 400, out: 150, cost: 2 + E('rough', 150) - E('tee', 400) },
    chip: { yards: 20, rough: breakEven('rough', 20), fairway: breakEven('fairway', 20) },
    sandLeave: { short: 10, long: 30, shortFeet: breakEven('sand', 10), longFeet: breakEven('sand', 30) },
    teeShots: [150, 200].map((yards) => ({ yards, feet: breakEven('tee', yards) })),
    trouble: { yards: 150, fairway: sameAs('recovery', 150, 'fairway') },
    sandOrShort: { sandYards: 20, sand: E('sand', 20), fairwayYards: 50, fairway: E('fairway', 50) },
    longerHole: { from: 400, to: 450, more: E('tee', 450) - E('tee', 400) },
  };
}
export function yourApproaches(book, by = 2) {
  const rounds = book.eligible.length;
  const shots = book.eligible.flatMap((e) => e.shots).filter((s) => s.category === 'approach' && s.next?.lie === 'green');
  return {
    rounds, by,
    bands: APPROACH_BANDS.map(([start], i) => {
      const end = APPROACH_BANDS[i + 1]?.[0] ?? Infinity;
      const here = shots.filter((s) => s.distance >= start && s.distance < end);
      const total = sum(here, (s) => closer(s.next.distance, by, book.level));
      return {
        label: APPROACH_BANDS[i][1], shots: here, count: here.length, thin: here.length < ENOUGH_SHOTS,
        averageFeet: mean(here, (s) => s.next.distance),
        perShot: here.length ? total / here.length : null,
        perRound: rounds ? total / rounds : null,
      };
    }),
  };
}
export function yourDrives(book, longer = 10) {
  const rounds = book.eligible.length;
  const drives = book.eligible.flatMap((e) => e.shots)
    .filter((s) => s.category === 'offTheTee' && !s.penalty && ['fairway', 'rough'].includes(s.next?.lie) && s.next.distance > longer);
  const inRough = drives.filter((s) => s.next.lie === 'rough');
  const roughCost = (s) => E('rough', s.next.distance, book.level) - E('fairway', s.next.distance, book.level);
  const gain = (s) => E(s.next.lie, s.next.distance, book.level) - E(s.next.lie, s.next.distance - longer, book.level);
  return {
    rounds, longer, shots: drives, count: drives.length, thin: drives.length < ENOUGH_SHOTS,
    rough: { shots: inRough, count: inRough.length, perMiss: mean(inRough, roughCost), perRound: rounds ? sum(inRough, roughCost) / rounds : null },
    longerPerDrive: mean(drives, gain),
    longerPerRound: rounds ? sum(drives, gain) / rounds : null,
  };
}
export function yourPars(book) {
  const holes = book.entries.flatMap((e) => e.result.holes.filter((h) => h.counted));
  return [3, 4, 5].map((par) => {
    const some = holes.filter((h) => h.par === par);
    return { par, holes: some.length, perHole: mean(some, (h) => h.strokesGained) };
  });
}
export function bestHole(book) {
  const holes = holesIn(book.entries);
  return holes.length ? holes.reduce(signed) : null;
}
export function costliestHole(book) {
  const holes = holesIn(book.entries);
  return holes.length ? holes.reduce((worst, h) => (h.strokesGained < worst.strokesGained ? h : worst)) : null;
}
export function tourOnYourCourses(book) {
  const rounds = book.eligible.filter((e) => e.result.holesWithScore === 18 && e.result.holesCounted === 18);
  if (!rounds.length) return null;
  return { rounds: rounds.length, tour: mean(rounds, (e) => sum(e.result.holes, (h) => h.eTee)), yours: mean(rounds, (e) => e.result.score) };
}
export function yourNines(book) {
  const rounds = book.eligible.filter((e) => e.result.holes.length === 18);
  if (!rounds.length) return null;
  const nine = (e, i) => sum(e.result.holes.slice(i * 9, i * 9 + 9).filter((h) => h.counted), (h) => h.strokesGained);
  return { rounds: rounds.length, first: mean(rounds, (e) => nine(e, 0)), second: mean(rounds, (e) => nine(e, 1)) };
}
export function afterBogeys(book) {
  const pairs = book.entries.flatMap((e) => e.result.holes.slice(1).map((next, i) => [e.result.holes[i], next]))
    .filter(([before, next]) => before.counted && next.counted && before.score !== null);
  const after = pairs.filter(([before]) => before.score > before.par);
  const others = pairs.filter(([before]) => before.score <= before.par);
  return {
    holes: after.length, after: mean(after, ([, next]) => next.strokesGained), otherwise: mean(others, ([, next]) => next.strokesGained),
    birdies: after.filter(([, next]) => next.score !== null && next.score < next.par).length,
  };
}
export function bogeyFree(book) {
  let best = null;
  for (const e of book.entries) {
    let run = 0;
    for (const h of e.result.holes) {
      run = h.counted && h.score !== null && h.score <= h.par ? run + 1 : 0;
      if (run && (!best || run > best.holes)) best = { holes: run, last: h.number, course: e.round.course, date: e.round.date, roundId: e.id };
    }
  }
  return best;
}
export function regulationPutts(book) {
  const holes = holesIn(book.entries).filter((h) => h.outcome === 'holed' && inRegulation(h));
  const putts = holes.map((h) => h.shots.find((s) => s.lie === 'green')).filter(Boolean);
  return {
    greens: holes.length, shots: putts, count: putts.length,
    averageFeet: mean(putts, (s) => s.distance), made: putts.filter((s) => s.holed).length, tour: mean(putts, (s) => makeChance(s.distance, book.level)),
  };
}
export function shotSplit(book, margin = 0.05) {
  return { count: book.shots.length, margin, gained: book.shots.filter((s) => s.strokesGained > margin).length, lost: book.shots.filter((s) => s.strokesGained < -margin).length };
}
export function penaltyCost(book) {
  const shots = book.shots.filter((s) => penaltyStrokes(s) > 0);
  return { shots, count: shots.length, strokes: sum(shots, penaltyStrokes), lost: -sum(shots, (s) => s.strokesGained), rounds: book.entries.length };
}
export function withTourPutting(book) {
  const rounds = book.eligible.filter((e) => e.result.holesWithScore === 18);
  if (!rounds.length) return null;
  return {
    rounds: rounds.length,
    score: mean(rounds, (e) => e.result.score),
    withTour: mean(rounds, (e) => e.result.score + e.result.byCategory.putting.strokesGained),
    putting: mean(rounds, (e) => e.result.byCategory.putting.strokesGained),
  };
}
export function longestPutt(book) {
  const holed = book.shots.filter((s) => s.lie === 'green' && s.holed);
  if (!holed.length) return null;
  const shot = holed.reduce((best, s) => (s.distance > best.distance ? s : best));
  return { shot, feet: shot.distance, tour: makeChance(shot.distance, book.level) };
}
export function bestShot(book) {
  if (!book.shots.length) return null;
  return book.shots.reduce((best, s) => (s.strokesGained > best.strokesGained ? s : best));
}
const whole = (book) => book.eligible.filter((e) => e.result.holesWithScore === 18 && e.result.holesCounted === 18);
const onGreen = (hole) => hole.shots.filter((s) => s.lie === 'green');
export function puttsARound(book) {
  const rounds = whole(book);
  if (!rounds.length) return null;
  const holed = holesIn(rounds).filter((h) => h.outcome === 'holed' && onGreen(h).length);
  return {
    rounds: rounds.length,
    shots: holed.flatMap(onGreen),
    yours: sum(holed, (h) => onGreen(h).length) / rounds.length,
    tour: sum(holed, (h) => E('green', onGreen(h)[0].distance, book.level)) / rounds.length,
  };
}
export function firstPutts(book) {
  const shots = holesIn(book.entries).map((h) => onGreen(h)[0]).filter(Boolean);
  return { shots, count: shots.length, averageFeet: mean(shots, (s) => s.distance) };
}
export function holedFeet(book) {
  const rounds = book.eligible;
  const shots = rounds.flatMap((e) => e.shots).filter((s) => s.lie === 'green' && s.holed);
  return rounds.length ? { rounds: rounds.length, shots, perRound: sum(shots, (s) => s.distance) / rounds.length } : null;
}
export function yourCounts(book) {
  const t = traditional(book);
  return { fairways: t.fairways, greens: t.greens, scrambling: t.scrambling, results: t.results, holes: t.results[0]?.of ?? 0 };
}
export const bunkerSaves = (book) => aroundTheGreen(book).lies.find((row) => row.lie === 'sand').upAndDown;
export function driverDistance(book) {
  const { yards, measured, shots } = offTheTee(book).clubs.find((c) => c.club === 'driver');
  return { yards, measured, shots };
}
export function fairwayOrRough(book) {
  const { shots } = approach(book).all;
  const from = (lie) => {
    const some = shots.filter((s) => s.lie === lie);
    return { count: some.length, perShot: mean(some, (s) => s.strokesGained) };
  };
  return { shots: shots.filter((s) => s.lie === 'fairway' || s.lie === 'rough'), fairway: from('fairway'), rough: from('rough') };
}
export function approachLean(book) {
  const { depth } = approach(book).misses.lean;
  return depth.of >= LEAN.least ? depth : null;
}
export function lowestRound(book) {
  const rounds = whole(book);
  if (!rounds.length) return null;
  const best = rounds.reduce((low, e) => (e.result.score <= low.result.score ? e : low));
  return { score: best.result.score, toPar: best.result.score - best.result.par, course: best.round.course, date: best.round.date, shots: best.shots };
}
function underPar(book) {
  const [round] = whole(book);
  if (!round) return null;
  const holes = holesIn([round]).filter((h) => h.score < h.par);
  return holes.length ? { count: holes.length, shots: holes.flatMap((h) => h.shots) } : null;
}
function longRun(book) {
  const run = bogeyFree(book);
  if (!run || run.holes < 2) return null;
  const holes = holesIn(book.entries), last = holes.findIndex((h) => h.number === run.last);
  return { ...run, shots: holes.slice(last - run.holes + 1, last + 1).flatMap((h) => h.shots) };
}
const RECORDS = {
  'lowest-round': [lowestRound, (r) => -r.score],
  'under-par': [underPar, (r) => r.count],
  'bogey-free': [longRun, (r) => r.holes],
  'longest-putt': [longestPutt, (r) => r.feet],
  'best-hole': [(book) => { const hole = bestHole(book); return hole?.strokesGained > 0 ? hole : null; }, (r) => r.strokesGained],
  'best-shot': [(book) => { const shot = bestShot(book); return shot?.strokesGained > 0 ? shot : null; }, (r) => r.strokesGained],
};
export function records(book) {
  return Object.entries(RECORDS).flatMap(([id, [bestOf, size]]) => {
    let now = null, before = null, matched = 0;
    for (const e of book.entries) {
      const best = bestOf({ entries: [e], eligible: e.eligible ? [e] : [], shots: e.shots, level: book.level });
      if (!best) continue;
      if (now && size(best) <= size(now.best)) { matched += size(best) === size(now.best) ? 1 : 0; continue; }
      [before, matched] = [now, 0];
      now = { best, course: e.round.course, date: e.round.date, roundId: e.id };
    }
    return now ? [{ id, ...now, before, matched, fresh: Boolean(before) && now.roundId === book.entries.at(-1).id }] : [];
  });
}
const breakEvenAt = (...a) => breakEven(...a), closerAt = (...a) => closer(...a), sameAsAt = (...a) => sameAs(...a);
const shotValueAt = (...a) => shotValue(...a), evenMoneyAt = (...a) => evenMoney(...a), twoPuttLengthAt = (...a) => twoPuttLength(...a);
