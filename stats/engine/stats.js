import { DEFAULT_LEVEL, expectedStrokes, inYards, makeChance } from './expected.js';
import { CATEGORIES, isEligible, LEAK_BUCKETS, MISSES, PENALTIES, penaltyStrokes, scoreRound } from './scoring.js';
export { makeChance };
export const ENOUGH_SHOTS = 20;
export const ROLLING = 10;
export const BIG_MISS = -0.5;
const LATELY = 5;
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
export function perFullRound(book, shots) {
  if (!book.eligible.length) return null;
  const full = new Set(book.eligible.map((e) => e.id));
  return sum(shots.filter((s) => full.has(s.roundId)), (s) => s.strokesGained) / book.eligible.length;
}
const counted = (book, shots) => ({ ...group(shots), perRound: perFullRound(book, shots) });
const inCategory = (book, category) => book.shots.filter((s) => s.category === category);
const holesOf = (entries) => entries.flatMap((entry) => entry.result.holes
  .filter((hole) => hole.counted)
  .map((hole) => ({ ...hole, roundId: entry.id, shots: entry.shots.filter((s) => s.hole === hole.number) })));
const averageOf = (entries) => ({
  rounds: entries.length,
  total: mean(entries, (e) => e.result.strokesGained),
  byCategory: Object.fromEntries(Object.keys(CATEGORIES).map((c) => [c, mean(entries, (e) => e.result.byCategory[c].strokesGained)])),
  shots: entries.flatMap((e) => e.shots),
});
export const perRound = (book) => averageOf(book.eligible.slice(-ROLLING));
export const trend = (book) => book.eligible.map((entry, i, all) => ({
  id: entry.id,
  date: entry.round.date,
  course: entry.round.course,
  total: entry.result.strokesGained,
  byCategory: Object.fromEntries(Object.keys(CATEGORIES).map((c) => [c, entry.result.byCategory[c].strokesGained])),
  rolling: averageOf(all.slice(Math.max(0, i + 1 - ROLLING), i + 1)),
}));
export function form(book) {
  const lately = book.eligible.slice(-LATELY);
  const before = book.eligible.slice(0, -LATELY).slice(-ROLLING);
  return { lately: averageOf(lately), before: averageOf(before) };
}
export const conditions = (book) => ['wind', 'ground', 'roundType'].map((tag) => {
  const values = { wind: ['calm', 'moderate', 'strong'], ground: ['firm', 'normal', 'soft'], roundType: ['tournament', 'casual', 'practice'] }[tag];
  return { tag, rows: values.map((value) => ({ value, ...averageOf(book.eligible.filter((e) => e.round[tag] === value)) })) };
});
export function beforeAndAfter(book, date) {
  const before = book.eligible.filter((e) => e.round.date < date).slice(-ROLLING);
  const after = book.eligible.filter((e) => e.round.date >= date).slice(0, ROLLING);
  return { ready: before.length === ROLLING && after.length === ROLLING, before: averageOf(before), after: averageOf(after) };
}
export function roundStory(entry) {
  let total = 0;
  return entry.result.holes.filter((h) => h.counted).map((h) => ({ hole: h.number, par: h.par, score: h.score, gained: h.strokesGained, total: (total += h.strokesGained) }));
}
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
export function scoreBreakdown(entry) {
  const holes = entry.result.holes.filter((h) => h.counted);
  const tour = sum(holes, (h) => h.eTee);
  const steps = Object.keys(CATEGORIES).map((category) => ({ category, cost: -entry.result.byCategory[category].strokesGained }));
  return { tour, steps, yours: sum(holes, (h) => h.strokes + h.eFinish), holes: holes.length };
}
const isFirstPutt = (shot, all) => !all.some((s) => s.roundId === shot.roundId && s.hole === shot.hole && s.lie === 'green' && s.number < shot.number);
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
const puttMissesOf = (putts) => {
  const tagged = putts.filter((s) => s.puttMiss);
  return { tagged: tagged.length, shots: tagged, lean: leanOf(tagged, 'puttMiss') };
};
export const LEAN = { least: 6, share: 2 / 3 };
const WAYS = { depth: ['short', 'long'], side: ['left', 'right'] };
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
export const TOUR_DRIVING = { fairways: 0.63, missCost: 0.35 };
export const TOUR_HIT = (1 - TOUR_DRIVING.fairways) * TOUR_DRIVING.missCost;
export const CLOSE_CALL = 0.1;
export const MORE_YARDS = [5, 10, 15, 20];
export const MORE_FAIRWAYS = [0.05, 0.1, 0.15, 0.2];
export const AT_THE_GREEN = 30;
function driveHoles(book) {
  const holes = new Map();
  for (const s of inCategory(book, 'offTheTee')) {
    const key = `${s.roundId} ${s.hole}`;
    if (!holes.has(key)) holes.set(key, []);
    holes.get(key).push(s);
  }
  return [...holes.values()].map((shots) => ({ roundId: shots[0].roundId, shots, hit: hitFairway(shots[0]), strokesGained: sum(shots, (s) => s.strokesGained) }));
}
function drivesARound(book, holes) {
  if (!book.eligible.length) return null;
  const full = new Set(book.eligible.map((e) => e.id));
  return holes.filter((h) => full.has(h.roundId)).length / book.eligible.length;
}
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
function longer(shot, yards, level) {
  if (penaltyStrokes(shot) > 0 || shot.holed || inYards(shot.next.lie, shot.next.distance) <= AT_THE_GREEN || shot.next.lie === 'green' || shot.next.lie === 'fringe') return 0;
  const left = shot.next.distance, nearer = Math.max(left - yards, AT_THE_GREEN);
  return expectedStrokes(shot.next.lie, left, level) - expectedStrokes(shot.next.lie, nearer, level);
}
export function whatMoreIsWorth(book) {
  const level = book.level ?? DEFAULT_LEVEL;
  const holes = driveHoles(book);
  const hits = holes.filter((h) => h.hit), misses = holes.filter((h) => !h.hit);
  const rate = holes.length ? hits.length / holes.length : null;
  const n = drivesARound(book, holes);
  const at = (some, yards) => mean(some, (h) => h.strokesGained + sum(h.shots, (s) => longer(s, yards, level)));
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
export function inRegulation(hole) {
  const allowed = hole.par - 2;
  let strokes = 0;
  for (const s of hole.shots) {
    if (s.lie === 'green') return strokes <= allowed;
    strokes += 1 + penaltyStrokes(s);
  }
  return strokes <= allowed;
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
export const ENOUGH_HOLES = 20;
export const PARS = [3, 4, 5];
export const RESULTS = [
  { key: 'eagle', label: 'Eagle or better', is: (n) => n <= -2 },
  { key: 'birdie', label: 'Birdie', is: (n) => n === -1 },
  { key: 'par', label: 'Par', is: (n) => n === 0 },
  { key: 'bogey', label: 'Bogey', is: (n) => n === 1 },
  { key: 'double', label: 'Double or worse', is: (n) => n >= 2 },
];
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
export const byPar = (book) => PARS.map((par) => onPar(book.entries, par));
export const roundByPar = (entry) => PARS.map((par) => {
  const numbers = (outcome) => entry.result.holes.filter((h) => h.par === par && h.outcome === outcome).map((h) => h.number);
  return { ...onPar([entry], par), conceded: numbers('conceded'), unknown: numbers('unknown') };
}).filter((p) => p.holes || p.unknown.length);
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
export const PENALTY_KINDS = Object.fromEntries(Object.entries(PENALTIES).map(([kind, { label }]) => [kind, label]));
export const PENALTY_BANDS = [[0, 'Inside 40'], [40, '40-100'], [100, '100-150'], [150, '150-200'], [200, '200-300'], [300, '300+']];
export const PENALTY_LIES = { tee: 'Tee', fairway: 'Fairway', rough: 'Rough', sand: 'Sand', recovery: 'Recovery', fringe: 'Fringe', green: 'Green' };
const PENALTY_CLUBS = ['driver', '3-wood', '5-wood', 'hybrid', '3-iron', '4-iron', '5-iron', '6-iron', '7-iron', '8-iron', '9-iron', 'PW', 'GW', 'SW', 'LW', 'other', 'untagged'];
const hasPenalty = (shot) => penaltyStrokes(shot) > 0;
function penaltyGroup(book, shots) {
  return { shots, count: shots.length, strokes: sum(shots, penaltyStrokes), total: sum(shots, (s) => s.strokesGained), average: mean(shots, (s) => s.strokesGained), perRound: perFullRound(book, shots) };
}
function penaltyRows(book, keys, keyOf) {
  return keys.map(([key, label]) => {
    const played = book.shots.filter((s) => keyOf(s) === key);
    const here = penaltyGroup(book, played.filter(hasPenalty));
    return { key, label, played: played.length, playedShots: played, rate: played.length ? here.count / played.length : null, thin: played.length < ENOUGH_SHOTS, ...here };
  }).filter((row) => row.played);
}
const penaltyHoles = (entries) => entries.flatMap((entry) => entry.result.holes
  .map((hole, at) => ({ hole, at }))
  .filter(({ hole }) => hole.counted)
  .map(({ hole, at }) => {
    const shots = entry.shots.filter((s) => s.hole === hole.number);
    return { ...hole, roundId: entry.id, at, shots, free: !shots.some(hasPenalty), penalties: shots.filter(hasPenalty) };
  }));
export const PENALTY_THIRDS = [[0, 'Holes 1-6'], [6, 'Holes 7-12'], [12, 'Holes 13-18']];
export const PENALTY_WAYS = ['on target', 'left', 'right', 'short', 'long'];
const wentWay = (shot, way) => (way === 'on target' ? shot.miss === 'on target' : MISSES.includes(shot.miss) && shot.miss.split(' ').includes(way));
function nextHoles(book) {
  const all = holesOf(book.entries);
  const after = book.entries.flatMap((entry) => entry.result.holes.map((hole, i) => ({ hole, next: entry.result.holes[i + 1], entry }))
    .filter(({ hole, next }) => hole.counted && next?.counted && hole.shots.some(hasPenalty))
    .map(({ next, entry }) => ({ ...next, shots: entry.shots.filter((s) => s.hole === next.number) })));
  const average = mean(after, (h) => h.strokesGained), usual = mean(all, (h) => h.strokesGained);
  return { holes: after.length, average, usual, difference: average === null ? null : average - usual, thin: after.length < ENOUGH_HOLES, shots: after.flatMap((h) => h.shots) };
}
const freeHoles = (holes) => ({ ...share(holes.filter((h) => h.free).length, holes.length), shots: holes.flatMap((h) => h.shots) });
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
export function leakTable(book) {
  const rounds = book.eligible.length;
  const shots = book.eligible.flatMap((e) => e.shots);
  return Object.entries(LEAK_BUCKETS).map(([bucket, { category, label }]) => {
    const here = group(shots.filter((s) => s.bucket === bucket));
    return { bucket, category, label, ...here, shotsPerRound: rounds ? here.count / rounds : 0, perRound: rounds ? here.total / rounds : 0 };
  }).filter((row) => row.count).sort((a, b) => a.perRound - b.perRound);
}
export const FOCUS = {
  'putt-0': 'Start line and stroke',
  'putt-5': 'Start line and green reading',
  'putt-10': 'Start line and green reading',
  'putt-20': 'Speed control',
  'putt-35': 'Speed control',
};
export const POOR_PACE = { threePuttsPerRound: 1, leftFeet: 4, least: 5, earlierRounds: 5 };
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
export function pace(book) {
  const { threePutts, lag } = putting(book);
  const missed = lag.missed.length;
  const judged = missed >= POOR_PACE.least;
  const threePutting = (threePutts.perRound ?? 0) >= POOR_PACE.threePuttsPerRound;
  const leaving = judged && lag.averageLeftFeet > POOR_PACE.leftFeet;
  const threePuttsUp = threePuttsLately(book);
  return { poor: threePutting || leaving || threePuttsUp.up || !judged, judged, threePuttsPerRound: threePutts.perRound, leftFeet: lag.averageLeftFeet, missed, threePuttsUp };
}
export function focusFor(leak, { poor = true } = {}) {
  if (leak.category === 'approach') return 'Dispersion and club choice';
  if (leak.category === 'aroundTheGreen') return `Technique from ${{ fringe: 'the fringe', fairway: 'a fairway lie', rough: 'the rough', sand: 'sand', recovery: 'trouble' }[leak.bucket.replace('around-', '')]}`;
  if (leak.bucket === 'putt-20' && !poor) return 'Start line and green reading';
  if (leak.category === 'putting') return FOCUS[leak.bucket];
  const lost = sum(leak.shots, (s) => Math.min(0, s.strokesGained));
  const lostToBigMisses = sum(leak.shots.filter((s) => s.strokesGained < BIG_MISS), (s) => s.strokesGained);
  return lostToBigMisses < lost / 2 ? 'Strategy: club down, aim away from trouble' : null;
}
export function practiceLeaks(book) {
  const howPaceLooks = pace(book);
  return leakTable(book).filter((row) => row.perRound < 0).map((row) => ({
    ...row, focus: focusFor(row, howPaceLooks), ...(row.bucket === 'putt-20' && { pace: howPaceLooks }),
  }));
}
export const practiceFocus = (book) => practiceLeaks(book).slice(0, 2);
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
