import { CATEGORIES } from '../engine/index.js';
import { approach, aroundTheGreen, bigMisses, ENOUGH_HOLES, ENOUGH_SHOTS, group, offTheTee, pace, penalties, perRound, practiceLeaks, putting } from '../engine/stats.js';
import { estimated, feetLeft, key, marked, player, plural, range, strokes, unmarked } from './ui.js';
const NAMES = { offTheTee: 'Tee shots', approach: 'Approach play', aroundTheGreen: 'The short game around the green', putting: 'Putting' };
const VERBS = { offTheTee: 'cost', approach: 'costs', aroundTheGreen: 'costs', putting: 'costs' };
const WIN = { offTheTee: 'win', approach: 'wins', aroundTheGreen: 'wins', putting: 'wins' };
const OTHER_SIDE = { left: 'right', right: 'left' };
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const gainsOrLoses = (n) => (n < 0 ? 'loses' : 'gains');
const gainOrLose = (n) => (n < 0 ? 'lose' : 'gain');
export function insights(book, yours = {}) {
  const { byCategory, rounds } = perRound(book);
  if (!rounds) return [];
  const first = [], findings = [], last = [];
  const say = (list, text, shots = [], thin = shots.length < ENOUGH_SHOTS) => list.push({ text: unmarked(text), said: marked(text), shots, thin, weight: Math.abs(group(shots).total) / rounds });
  const inCategory = (category) => book.eligible.flatMap((e) => e.shots).filter((s) => s.category === category);
  const sorted = Object.keys(CATEGORIES).map((c) => [c, byCategory[c]]).sort((a, b) => a[1] - b[1]);
  const [worst, lost] = sorted[0], [best, won] = sorted.at(-1);
  const otherLosses = sorted.slice(1).filter(([, v]) => v < 0).reduce((sum, [, v]) => sum + v, 0);
  if (lost < 0) {
    const most = lost < otherLosses && otherLosses < 0 ? ', more than everything else you lose put together' : '';
    say(first, `${NAMES[worst]} ${VERBS[worst]} you ${key(`${strokes(lost)} strokes`)} a round${most}.`, inCategory(worst), false);
  }
  if (won > 0) say(first, `${NAMES[best]} ${WIN[best]} you ${key(`${strokes(won)} strokes`)} a round.`, inCategory(best), false);
  const putts = putting(book);
  const short = putts.bands.filter((b) => b.tried >= 5).map((b) => ({ ...b, missing: b.tour * b.tried - b.made })).filter((b) => b.missing >= 1 && b.missing / b.tried >= 0.1).sort((a, b) => b.missing - a.missing)[0];
  if (short) {
    const should = Math.round(short.tour * short.tried);
    say(findings, `You've holed ${key(`${short.made} of ${short.tried}`)} putts from ${short.label.replace('-', ' to ').replace('35+ ft', '35 feet or more').replace(' ft', ' feet')}. ${player(book.level)} would expect about ${key(should)}${estimated(book.level)}.`, short.shots);
  }
  const { upAndDown } = aroundTheGreen(book);
  if (upAndDown.tried >= 8 && upAndDown.rate < 0.5) say(findings, `You've got up and down ${key(`${upAndDown.made} ${upAndDown.made === 1 ? 'time' : 'times'} in ${upAndDown.tried}`)}.`, upAndDown.shots);
  const approaches = approach(book);
  const lean = approaches.misses.lean.strongest;
  if (lean) {
    const other = lean.of - lean.count;
    const where = approaches.bands.map((b) => {
      const line = b.misses.lean[lean.line];
      return { label: b.label, count: line.way === lean.way ? line.count : line.of - line.count };
    }).sort((a, b) => b.count - a.count)[0];
    const most = where.count >= 3 && where.count * 2 >= lean.count && where.count < lean.count ? ` Most of the ${lean.way} ones, ${key(`${where.count} of ${lean.count}`)}, are from ${range(where.label)} yards.`
      : where.count === lean.count && lean.count >= 3 ? ` All the ${lean.way} ones are from ${range(where.label)} yards.` : '';
    say(findings, lean.line === 'depth'
      ? `When you miss an approach, it finishes ${lean.way} ${key(times(lean.count))} and ${lean.way === 'short' ? 'long' : 'short'} ${key(other ? times(other) : 'never')}.${most} Try one ${lean.way === 'short' ? 'more' : 'less'} club.`
      : `Of your approaches that miss to the side, ${key(`${lean.count} of ${lean.of}`)} go ${lean.way}.${most} Favour the ${OTHER_SIDE[lean.way]} side of greens when there's trouble on the ${lean.way}.`,
    lean.shots, lean.of < ENOUGH_SHOTS);
  }
  const tee = offTheTee(book);
  if (tee.fairways.tried >= 5) {
    const side = tee.misses.lean.side;
    const leaning = side.pattern ? ` Of your tee shots that miss to the side, ${key(`${side.count} of ${side.of}`)} go ${side.way}, so favour the ${OTHER_SIDE[side.way]} side when there's trouble on the ${side.way}.` : '';
    say(findings, `You've hit ${key(`${tee.fairways.made} of ${tee.fairways.tried}`)} fairways off the tee.${leaning}`, side.pattern ? side.shots : tee.fairways.shots,
      tee.fairways.tried < ENOUGH_SHOTS || (side.pattern && side.of < ENOUGH_SHOTS));
  }
  const [driver, threeWood] = ['driver', '3-wood'].map((club) => tee.clubs.find((c) => c.club === club));
  if (driver.count >= 5 && threeWood.count >= 1) {
    const enough = !driver.thin && !threeWood.thin;
    say(findings, `Driver ${gainsOrLoses(driver.average)} you ${key(`${strokes(driver.average)} a drive`)} over ${driver.count}. 3-wood ${gainsOrLoses(threeWood.average)} ${key(`${strokes(threeWood.average)} a shot`)} over ${threeWood.count}. ${enough ? '3-wood tends to be picked on tighter holes, so compare like holes before deciding.' : 'Too few to compare yet, and 3-wood tends to be picked on tighter holes.'}`,
      [...driver.shots, ...threeWood.shots], !enough);
  }
  const wedges = approaches.bands[0];
  if (wedges.count) {
    say(findings, `Wedges from 40 to 100 yards ${gainOrLose(wedges.average)} you ${key(`${strokes(wedges.average)} a shot`)} over ${plural(wedges.count, 'shot')}, finishing ${key(feetLeft(wedges.averageLeftFeet))} away on average.${yours.wedges?.finding(wedges.average) ?? ''}`, wedges.shots);
  }
  const pens = penalties(book);
  if (pens.all.count && pens.all.perRound !== null) {
    const top = (rows) => [...rows].sort((a, b) => b.count - a.count)[0];
    const kind = top(pens.kinds), part = top(pens.by.part);
    const kindWords = { water: 'water or unplayable', ob: 'OB or lost and replayed', drop: 'OB or lost with a drop', other: 'other penalties' }[kind.kind];
    const n = pens.all.count, penaltyWord = n === 1 ? 'penalty' : 'penalties';
    const detail = n === 1 ? `It was ${kindWords}, ${NAMES[part.key].toLowerCase().replace('the short game around the green', 'around the green')}.`
      : `${kind.count} of the ${n} ${kind.count === 1 ? 'was' : 'were'} ${kindWords}, and ${part.count} came from ${NAMES[part.key].toLowerCase().replace('the short game around the green', 'around the green')}.`;
    say(findings, `${n} ${penaltyWord} ${pens.all.perRound < 0 ? 'cost' : 'gained'} you ${key(`${strokes(pens.all.perRound)} strokes`)} a round. ${detail}`, pens.all.shots, pens.holes.tried < ENOUGH_HOLES);
  }
  if (!pens.all.count && pens.holes.tried) say(last, `No penalties in ${key(plural(pens.holes.tried, 'hole'))}.`, [], false);
  if (putts.threePutts.count === 0 && !pace(book).poor) {
    const readNotPace = practiceLeaks(book).some((l) => l.bucket === 'putt-20');
    say(last, `No three-putts. From 30 feet or more you leave it ${key(`${Math.round(putts.lag.averageLeftFeet)} feet`)} away on average, so your pace looks good so far.${readNotPace ? " That's why your plan works on the read and the start line from 20 to 35 feet, not on speed." : ''}`, putts.lag.shots);
  }
  const big = bigMisses(book);
  if (big.count) {
    const part = Math.round(big.shareOfLoss * 100);
    say(last, `Big misses, the shots that lose more than half a stroke, are ${key(`${part}%`)} of everything you lose. ${part < 50 ? 'The rest is ordinary shots.' : 'Cutting those out matters most.'}`, big.shots, false);
  }
  findings.sort((a, b) => b.weight - a.weight);
  return [...first, ...findings, ...last].map(({ weight, ...rest }) => rest);
}
