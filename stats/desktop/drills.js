import { DEFAULT_LEVEL, expectedStrokes, isEstimate, LEAK_BUCKETS, levelName, makeChance, whoIs } from '../engine/index.js';
import { approach, aroundTheGreen, ENOUGH_SHOTS, offTheTee, perRound, putting, traditional } from '../engine/stats.js';
import { feetLeft, range } from './ui.js';
export const GEAR = { green: 'Putting green', range: 'Range', trackman: 'TrackMan or simulator', chipping: 'Chipping area and bunker' };
export const DEFAULT_GEAR = ['green', 'range', 'trackman'];
export const DEFAULT_HOURS = 5;
const PLACES = { green: 'Putting green', range: 'Range', chipping: 'Chipping area' };
const NINE_LENGTHS = [4, 6, 8, 10, 12, 15, 20, 30, 40];
const makes = (feet, putts, level) => Math.round(makeChance(feet, level) * putts);
const nineTotal = (level) => Math.round(NINE_LENGTHS.reduce((total, feet) => total + expectedStrokes('green', feet, level), 0));
const RISES = 'a starting point. It goes up by one each time you meet it twice in a row';
export const DRILLS = [
  {
    id: 'gates', name: 'Start-line gates', art: 'gates', place: 'green', needs: ['green'], leaks: ['putt-5', 'putt-10'],
    why: 'Separates a bad start from a bad read. On a straight putt, a miss through the gate is pace, and a clipped tee is your stroke.',
    steps: ['Find a straight 10-foot putt.', 'Set two tees just wider than the ball, 18 inches in front of it.', 'Roll 20 putts through the gate, with your full routine on every one.'],
    score: 'Putts holed without touching a tee', most: 20, goal: makes(10, 20), source: 'what the Tour makes from 10 feet', baseline: { feet: 10, putts: 20 },
    measures: ['make:putt-5', 'make:putt-10'],
  },
  {
    id: 'read-and-roll', name: 'Read and roll', art: 'readAndRoll', place: 'green', needs: ['green'], leaks: ['putt-10', 'putt-5', 'putt-20'],
    when: { 'putt-20': 'Start line and green reading' },
    why: 'Trains green reading on the length that decides birdies. Saying the read out loud before you putt means you find out whether it was right.',
    steps: ['Pick a hole on a slope and drop five balls around it, each 12 feet away.', 'Before each putt, name the high point and where on the cup it will fall in.', 'Go around twice. After each miss, note whether it missed high or low.'],
    score: 'Putts holed', most: 10, goal: makes(12, 10), source: 'what the Tour makes from 12 feet', baseline: { feet: 12, putts: 10 },
    measures: ['make:putt-10', 'make:putt-5', 'make:putt-20'],
  },
  {
    id: 'short-clock', name: 'Short-putt clock', art: 'shortClock', place: 'green', needs: ['green'], leaks: ['putt-0'],
    why: 'You face more putts inside 5 feet than any other shot, so a small leak here adds up quickly.',
    steps: ['Set four balls around a hole at 4 feet: 12, 3, 6 and 9 o\'clock.', 'Go around five times, so every putt breaks differently from the last.', 'Pick a spot on the back of the cup and watch it until the ball is gone.'],
    score: 'Putts holed', most: 20, goal: makes(4, 20), source: 'what the Tour makes from 4 feet', baseline: { feet: 4, putts: 20 },
    measures: ['make:putt-0'],
  },
  {
    id: 'ladder', name: 'Speed ladder', art: 'ladder', place: 'green', needs: ['green'], leaks: ['putt-35', 'putt-20', 'around-fringe'],
    when: { 'putt-20': 'Speed control' },
    why: 'Three-putts are nearly always about pace. Changing the length every time is closer to the course than hitting the same putt twice.',
    steps: ['Mark 20, 30, 40 and 50 feet from one hole.', 'Putt one ball from each in a random order, three times around.', 'Count a ball that gets to the hole and stops no more than 3 feet past.'],
    score: 'Putts that finish in the zone', most: 12, goal: 8, source: RISES, rises: true,
    measures: ['lag', 'three-putts'],
  },
  {
    id: 'one-ball', name: 'One-ball nine', art: 'nineHoles', place: 'green', needs: ['green'], leaks: [], keeps: 'putting',
    why: 'One ball, no do-overs. It keeps practice honest, and the score is easy to compare from week to week.',
    steps: [`Play nine holes from ${NINE_LENGTHS.slice(0, -1).join(', ')} and ${NINE_LENGTHS.at(-1)} feet, in any order.`, 'Use one ball, and putt everything out.', 'Add up your putts.'],
    score: 'Total putts', most: 27, goal: nineTotal(), lower: true, source: 'the Tour average for those nine putts', baseline: { nine: true },
    measures: ['putting', 'three-putts'],
  },
  {
    id: 'wedge-ladder', name: 'Wedge ladder', art: 'wedgeLadder', place: 'range', needs: ['trackman'], leaks: ['approach-40'], keeps: 'approach',
    why: 'Wedge distances are easy to guess at and easy to measure. Exact carries are how you find out which one is missing.',
    steps: ['Set carries of 50, 60, 70, 80 and 90 yards.', 'Hit four balls at each, never two in a row at the same one.', 'Count the carries that land within 4 yards.'],
    score: 'Carries within 4 yards', most: 20, goal: 12, source: RISES, rises: true,
    measures: ['close:approach-40'],
  },
  {
    id: 'pattern', name: 'Know your pattern', art: 'pattern', place: 'range', needs: ['trackman'], leaks: ['approach-150', 'approach-100', 'approach-200'],
    why: 'Approach shots are about where the whole group lands. Once you know how wide yours is, you know how far from trouble to aim.',
    steps: ['Pick the club you hit most from your leaking distance.', 'Hit 15 balls at one target, and save the numbers.', 'Count the balls that finish within 8% of the distance: 12 yards at 150, 14 at 175.'],
    score: 'Balls inside the circle', most: 15, goal: 9, source: RISES, rises: true,
    measures: ['close:approach-150', 'close:approach-100', 'close:approach-200'],
  },
  {
    id: 'random-nine', name: 'Random nine', art: 'randomNine', place: 'range', needs: ['range'], leaks: ['approach-200', 'approach-150', 'approach-100'], keeps: 'approach',
    why: 'Nine shots, nine clubs, one chance each. It is the closest a range gets to a round.',
    steps: ['Give yourself nine approach yardages, all different.', 'Hit one ball to each, with your full routine.', 'Count the ones that would have hit an average green, about 15 yards either side.'],
    score: 'Greens hit', most: 9, goal: 6, source: 'close to the Tour rate of two greens in three',
    measures: ['greens'],
  },
  {
    id: 'corridor', name: 'Fairway finder', art: 'corridor', place: 'range', needs: ['range'], leaks: ['tee-driver', 'tee-3-wood', 'tee-other'], keeps: 'offTheTee',
    why: 'Puts driver and 3-wood side by side, so you can see what the shorter club really buys you in accuracy.',
    steps: ['Pick two markers about 30 yards apart.', 'Hit seven drivers and seven 3-woods, one after the other in turn.', 'Count the balls that finish between them. Keep a separate tally for each club.'],
    score: 'Balls in the corridor', most: 14, goal: 9, source: 'close to the Tour fairway rate of six in ten',
    measures: ['fairways:driver', 'fairways:3-wood'],
  },
  {
    id: 'landing-spots', name: 'Landing spots', art: 'landingSpots', place: 'range', needs: ['trackman'], leaks: ['around-fairway'], keeps: 'aroundTheGreen',
    why: 'Most poor chips land in the wrong place. Without a chipping area you can\'t practice the roll, but you can still own the carry.',
    steps: ['Take the wedge you chip with most.', 'Carry it 10, 15, 20, 25 and 30 yards, four balls each, in a random order.', 'Count the carries within 2 yards.'],
    score: 'Carries within 2 yards', most: 20, goal: 12, source: RISES, rises: true,
    measures: ['up-and-down:fairway'],
  },
  {
    id: 'fringe', name: 'From the fringe', art: 'fringe', place: 'green', needs: ['green'], leaks: ['around-fringe'],
    why: 'The first foot of longer grass takes speed off the ball. This is where you learn how much.',
    steps: ['Drop three balls just off the edge of the green, in four places.', 'Putt each one to a hole 20 to 40 feet away.', 'Count the ones that stop within 3 feet.'],
    score: 'Balls within 3 feet', most: 12, goal: 8, source: RISES, rises: true,
    measures: ['up-and-down:fringe'],
  },
  {
    id: 'up-and-down', name: 'Up and down nine', art: 'upAndDown', place: 'chipping', needs: ['chipping'], leaks: ['around-rough', 'around-fairway', 'around-recovery'], keeps: 'aroundTheGreen',
    why: 'One ball, one chance, then the putt. It is the whole skill rather than half of it.',
    steps: ['Drop one ball in nine different spots around the green, most of them in the rough.', 'Play each one out until it is holed.', 'Count the ones you get down in two.'],
    score: 'Up and downs', most: 9, goal: 5, source: 'close to the Tour rate of six in ten',
    measures: ['up-and-down', 'up-and-down:rough'],
  },
  {
    id: 'bunker-box', name: 'Bunker box', art: 'bunkerBox', place: 'chipping', needs: ['chipping'], leaks: ['around-sand'],
    why: 'Bunker shots are about hitting the same spot in the sand every time.',
    steps: ['Draw a line in the sand two inches behind the ball.', 'Hit 10 shots, and check that the divot starts on the line.', 'Count the ones that finish within 10 feet.'],
    score: 'Balls within 10 feet', most: 10, goal: 5, source: 'close to the Tour rate of one in two',
    measures: ['up-and-down:sand'],
  },
];
export const whyOf = (drill, yours) => yours?.why?.[drill.id] ?? drill.why;
export const drillById = (id) => DRILLS.find((drill) => drill.id === id);
export const canDo = (drill, gear) => drill.needs.some((need) => gear.includes(need));
export function fits(drill, leak) {
  const { bucket, focus } = typeof leak === 'string' ? { bucket: leak } : leak;
  return drill.leaks.includes(bucket) && (!focus || !drill.when?.[bucket] || drill.when[bucket] === focus);
}
export function drillsFor(leak, gear) {
  const bucket = typeof leak === 'string' ? leak : leak.bucket;
  return DRILLS.filter((drill) => fits(drill, leak) && canDo(drill, gear)).sort((a, b) => a.leaks.indexOf(bucket) - b.leaks.indexOf(bucket));
}
export const resultsFor = (drill, notes) => notes.filter((n) => n.kind === 'practice' && n.drill === drill.id)
  .sort((a, b) => a.date.localeCompare(b.date) || (a.savedAt ?? '').localeCompare(b.savedAt ?? '') || a.id.localeCompare(b.id));
export function startingGoal(drill, level = DEFAULT_LEVEL) {
  if (!drill.baseline || !isEstimate(level)) return { goal: drill.goal, source: drill.source };
  const { feet, putts, nine } = drill.baseline;
  if (nine) return { goal: nineTotal(level), source: `${whoIs(level)}'s average for those nine putts (an estimate)` };
  return { goal: makes(feet, putts, level), source: `what ${whoIs(level)} makes from ${feet} feet (an estimate)` };
}
export const meets = (drill, result, goal) => (drill.lower ? result <= goal : result >= goal);
export function goalFor(drill, results, level = DEFAULT_LEVEL) {
  const { goal: start, source } = startingGoal(drill, level);
  let goal = start, run = 0;
  const marked = results.map((result) => {
    const met = meets(drill, result.result, goal);
    const row = { ...result, goal, met };
    run = met ? run + 1 : 0;
    if (drill.rises && run === 2 && goal < drill.most) [goal, run] = [goal + 1, 0];
    return row;
  });
  return { goal, start, source, raised: goal - start, toGo: drill.rises && goal < drill.most ? 2 - run : null, results: marked };
}
const APPROACH = ['approach-40', 'approach-100', 'approach-150', 'approach-200'];
const LIES = { fringe: 'the fringe', fairway: 'the fairway', rough: 'the rough', sand: 'sand' };
export function onCourse(drill, book) {
  const sample = (g, word = 'shot') => ({ count: g.count, rounds: g.rounds, thin: g.thin, word, shots: g.shots });
  return (drill.measures ?? []).map((measure) => {
    const [kind, which] = measure.split(':');
    if (kind === 'make') {
      const band = putting(book).bands.find((b) => b.label === LEAK_BUCKETS[which].label);
      return { label: `Holed from ${range(band.label)}`, value: band.tried ? `${band.made} of ${band.tried}` : 'None yet', compare: band.tried ? `${isEstimate(book.level) ? levelName(book.level) : 'Tour'}: about ${Math.round(band.tour * band.tried)}${isEstimate(book.level) ? ' (estimate)' : ''}` : null,
        gained: band.count ? band.average : null, per: 'a putt', ...sample(band, 'putt') };
    }
    if (kind === 'lag') {
      const { lag } = putting(book);
      const missed = lag.missed;
      return { label: 'Long putts finish', value: missed.length ? `${feetLeft(lag.averageLeftFeet)} away on average` : 'None yet', compare: 'First putts from 30 ft or more that missed',
        ...sample({ count: missed.length, rounds: new Set(missed.map((s) => s.roundId)).size, thin: missed.length < ENOUGH_SHOTS, shots: missed }, 'putt') };
    }
    if (kind === 'three-putts') {
      const { threePutts } = putting(book);
      return { label: 'Three-putts', value: book.eligible.length ? `${threePutts.perRound.toFixed(1)} a round` : 'None yet', compare: `${threePutts.count} in all`,
        count: book.eligible.length, rounds: 0, thin: false, word: 'full round', shots: threePutts.shots };
    }
    if (kind === 'putting') {
      const average = perRound(book);
      return { label: 'Putting', value: average.rounds ? `${traditional(book).puttsPerRound.toFixed(1)} putts a round` : 'None yet', gained: average.rounds ? average.byCategory.putting : null, per: 'a round',
        count: average.rounds, rounds: 0, thin: false, word: 'full round', shots: average.shots.filter((s) => s.category === 'putting') };
    }
    if (kind === 'close') {
      const band = approach(book).bands[APPROACH.indexOf(which)];
      return { label: `Approaches from ${range(band.label)} yds`, value: band.count ? `${feetLeft(band.averageLeftFeet)} away on average` : 'None yet',
        gained: band.count ? band.average : null, per: 'a shot', ...sample(band) };
    }
    if (kind === 'greens') {
      const { greens } = traditional(book);
      return { label: 'Greens in regulation', value: greens.tried ? `${greens.made} of ${greens.tried}` : 'None yet', count: greens.tried, rounds: book.entries.length, thin: false, word: 'hole', shots: [] };
    }
    if (kind === 'fairways') {
      const club = offTheTee(book).clubs.find((c) => c.club === which);
      return { label: `Fairways with ${which === 'driver' ? 'driver' : '3-wood'}`, value: club.fairways.tried ? `${club.fairways.made} of ${club.fairways.tried}` : 'None yet',
        gained: club.count ? club.average : null, per: 'a drive', ...sample({ ...club, shots: club.fairways.shots, count: club.fairways.tried, thin: club.fairways.tried < ENOUGH_SHOTS }, 'drive') };
    }
    const around = aroundTheGreen(book);
    const row = which ? around.lies.find((l) => l.lie === which) : { ...around.all, upAndDown: around.upAndDown, averageLeftFeet: around.averageLeftFeet };
    return { label: `Up and down${which ? ` from ${LIES[which]}` : ''}`, value: row.upAndDown.tried ? `${row.upAndDown.made} of ${row.upAndDown.tried}` : 'None yet',
      compare: row.count ? `Finishing ${feetLeft(row.averageLeftFeet)} away on average` : null, gained: row.count ? row.average : null, per: 'a shot', ...sample(row) };
  });
}
const toFive = (minutes) => Math.round(minutes / 5) * 5;
const total = (list, value) => list.reduce((sum, item) => sum + value(item), 0);
function splitMinutes(minutes, items, least = 15) {
  let some = [...items].sort((a, b) => b.weight - a.weight);
  while (some.length && minutes / some.length < least) some = some.slice(0, -1);
  if (!some.length) return [];
  const weights = total(some, (s) => s.weight);
  const spare = minutes - least * some.length;
  const shares = some.map((s) => ({ ...s, minutes: least + toFive((spare * s.weight) / weights) }));
  shares[0].minutes += minutes - total(shares, (s) => s.minutes);
  return shares;
}
export function weekPlan(leaks, { hours = DEFAULT_HOURS, gear = DEFAULT_GEAR } = {}) {
  const minutes = toFive(hours * 60);
  const losing = leaks.filter((leak) => leak.perRound < 0);
  const stuck = losing.filter((leak) => !drillsFor(leak, gear).length);
  const weights = new Map(), served = new Map();
  for (const leak of losing) {
    const these = drillsFor(leak, gear);
    for (const drill of these) {
      weights.set(drill, (weights.get(drill) ?? 0) - leak.perRound / these.length);
      served.set(drill, [...(served.get(drill) ?? []), leak]);
    }
  }
  const wanted = [...weights].map(([drill, weight]) => ({ drill, weight })).sort((a, b) => b.weight - a.weight).slice(0, hours <= 3 ? 3 : 5);
  const forLeaks = wanted.length ? toFive(minutes * (hours <= 3 ? 1 : hours <= 6 ? 0.75 : 0.6)) : 0;
  const chosen = splitMinutes(forLeaks, wanted);
  const covered = new Set(chosen.map(({ drill }) => categoryOfDrill(drill)));
  const upkeep = DRILLS.filter((drill) => drill.keeps && canDo(drill, gear) && !chosen.some((c) => c.drill === drill));
  let keep = ['approach', 'offTheTee', 'putting', 'aroundTheGreen'].filter((c) => !covered.has(c)).map((c) => upkeep.find((d) => d.keeps === c)).filter(Boolean);
  if (!keep.length) keep = upkeep.slice(0, 1);
  const kept = splitMinutes(minutes - forLeaks, keep.map((drill) => ({ drill, weight: 1 })));
  const blocks = [...chosen, ...kept];
  const missing = minutes - total(blocks, (b) => b.minutes);
  if (blocks.length) blocks[0].minutes += missing;
  const sessions = sessionsOf(blocks, hours);
  const drills = blocks.map(({ drill, minutes: those }) => ({
    drill, minutes: those, sessions: sessions.filter((s) => s.blocks.some((b) => b.drill === drill)).length,
    leaks: chosen.some((c) => c.drill === drill) ? served.get(drill) : [], keeps: chosen.some((c) => c.drill === drill) ? null : drill.keeps,
  }));
  return { sessions, minutes: total(blocks, (b) => b.minutes), stuck, drills };
}
const categoryOfDrill = (drill) => drill.keeps ?? { putt: 'putting', approach: 'approach', tee: 'offTheTee', around: 'aroundTheGreen' }[drill.leaks[0].split('-')[0]];
function sessionsOf(blocks, hours) {
  const places = Object.keys(PLACES).map((place) => ({ place, blocks: blocks.filter((b) => b.drill.place === place) })).filter((p) => p.blocks.length);
  if (!places.length) return [];
  for (const p of places) Object.assign(p, { minutes: total(p.blocks, (b) => b.minutes), count: 1 });
  const wanted = Math.max(places.length, Math.min(7, Math.round(hours / 1.25)));
  for (let n = places.length; n < wanted; n++) places.reduce((a, b) => (b.minutes / b.count > a.minutes / a.count ? b : a)).count += 1;
  return places.flatMap(({ place, blocks: here, count }) => {
    const sessions = Array.from({ length: count }, () => ({ place, name: PLACES[place], minutes: 0, blocks: [] }));
    const pieces = here.flatMap(({ drill, minutes }) => {
      const parts = Math.max(1, Math.min(count, Math.floor(minutes / 20)));
      const each = Math.floor(minutes / parts / 5) * 5;
      return Array.from({ length: parts }, (_, i) => ({ drill, minutes: i ? each : minutes - each * (parts - 1) }));
    }).sort((a, b) => b.minutes - a.minutes);
    for (const piece of pieces) {
      const free = sessions.filter((s) => !s.blocks.some((b) => b.drill === piece.drill));
      const into = (free.length ? free : sessions).reduce((a, b) => (b.minutes < a.minutes ? b : a));
      into.blocks.push(piece);
      into.minutes += piece.minutes;
    }
    return sessions.filter((s) => s.blocks.length);
  });
}
