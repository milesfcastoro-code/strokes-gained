import { CATEGORIES, DEFAULT_LEVEL, isEstimate, whoIs } from '../engine/index.js';
import { afterBogeys, approachLean, bestHole, bestShot, bogeyFree, bunkerSaves, costliestHole, driverDistance, fairwayOrRough, firstPutts, holedFeet, longestPutt, lowestRound, penaltyCost, puttsARound, records, regulationPutts, shotSplit, shotValue, tourOnYourCourses, withTourPutting, worth, yourApproaches, yourCounts, yourDrives, yourNines, yourPars } from '../engine/lore.js';
import { offTheTee, perRound, putting } from '../engine/stats.js';
import HISTORY from './lore.json' with { type: 'json' };
import SEASONS from './seasons.json' with { type: 'json' };
import LEGENDS from './legends.json' with { type: 'json' };
import SHOTS from './famous-shots.json' with { type: 'json' };
import { capital, key, marked, plural, shortDate, unmarked } from './ui.js';
export { HISTORY, LEGENDS, SEASONS, SHOTS };
const WORTH = "What it's worth", YOURS = 'About your game', SEASON = "Pros' seasons", LEGEND = 'Lore and legends';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const strokesText = (n) => (Math.abs(n) >= 0.1 ? n.toFixed(2) : n.toFixed(3));
const feet = (n) => `${Math.round(n)} ${Math.round(n) === 1 ? 'foot' : 'feet'}`;
const percent = (rate) => `${Math.round(rate * 100)}%`;
const range = (label) => (label.endsWith('+') ? `${label.slice(0, -1)} yards or more` : `${label.replace('-', ' to ')} yards`);
const FROM = { tee: 'off the tee', fairway: 'in the fairway', rough: 'in the rough', sand: 'in a bunker', recovery: 'in trouble', fringe: 'on the fringe', green: 'on the green' };
const ordinal = (n) => `${n}${[, 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10] || 'th'}`;
const gainOrLose = (n, mark = String) => `${n < 0 ? 'lose' : 'gain'} ${mark(strokesText(Math.abs(n)))}`;
const gainsOrLoses = (n, mark = String) => `${n < 0 ? 'loses' : 'gains'} ${mark(strokesText(Math.abs(n)))}`;
const holeName = (h) => `the ${h.yards ? `${h.yards}-yard ` : ''}par-${h.par} ${ordinal(h.number)}${h.course ? ` at ${h.course}` : ''}`;
const aNumber = (score, mark = String) => `${/^(8|11$|18$)/.test(String(score)) ? 'an' : 'a'} ${mark(score)}`;
export const aScore = (h) => (h.score === null ? 'a conceded or picked-up hole' : aNumber(h.score));
const andList = (parts) => parts.join(', ').replace(/, ([^,]*)$/, ' and $1');
const spot = ({ lie, distance }) => (lie === 'green' || lie === 'fringe' ? `${feet(distance)} ${FROM[lie]}` : `${Math.round(distance)} yards ${FROM[lie]}`);
const spoken = (sentence) => ({ text: unmarked(sentence), said: marked(sentence) });
const who = (level) => whoIs(level);
const Who = (level) => { const w = who(level); return w.charAt(0).toUpperCase() + w.slice(1); };
const aPlayer = (level) => (isEstimate(level) ? who(level) : 'a Tour player');
const theirs = (level) => (isEstimate(level) ? `${who(level)}'s` : "the Tour's");
export function worthTidbits(level = DEFAULT_LEVEL) {
  const w = worth(level);
  const L = level, tour = !isEstimate(level);
  const wi = w.wedgesAndIrons;
  const [p3, p4, p5] = w.parValues;
  const m = w.shortMiss;
  const { parThree: t, lag, fairwayBunker: fb, holeOuts: ho, perTenYards: ten } = w;
  const [near, mid, far] = w.putts;
  const [m5, m10, m20] = w.makes;
  const { fiveFeet: five, layUpCloser: lay, longerDrive: drive, water, chip, sandLeave: sand, trouble, sandOrShort: either, longerHole } = w;
  const [short3, long3] = w.teeShots;
  const sandWins = either.sand < either.fairway;
  return [
    { id: 'wedges-and-irons', text: `From ${wi.wedge} yards in the fairway, a shot that finishes ${feet(wi.wedgeLeave)} away on the green is exactly ${tour ? 'Tour average' : `average for ${who(L)}`}. From ${wi.iron} yards it's ${feet(wi.ironLeave)}. So ${wi.by} feet closer is worth ${key(`${strokesText(wi.wedgeWorth)} strokes`)} with the wedge and ${key(`${strokesText(wi.ironWorth)}`)} with the iron, about ${wi.times.toFixed(1)} times as much.` },
    { id: 'break-evens', text: `To gain strokes on ${who(L)}, a shot from the fairway that finds the green has to finish inside ${w.breakEvens.map((b, i) => `${feet(b.feet)} from ${b.yards}${i ? '' : ' yards'}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.` },
    { id: 'rough', text: `For ${aPlayer(L)}, ${w.rough.yards} yards in the rough is worth the same as ${Math.round(w.rough.fairway)} in the fairway, and ${w.rough.shorter} in the rough the same as ${Math.round(w.rough.shorterFairway)}. From ${w.rough.yards} out, missing the fairway costs about as much as ${key(`${Math.round(w.rough.extra)} yards`)} of distance.` },
    { id: 'bunker', text: `From ${w.bunker.yards} yards, ${who(L)} takes ${key(`${w.bunker.sand.toFixed(2)} strokes`)} from a bunker and ${key(`${w.bunker.rough.toFixed(2)}`)} from the rough. Around the green, the sand is the ${w.bunker.sand < w.bunker.rough ? 'easier' : 'harder'} miss for them. From the fairway it's ${w.bunker.fairway.toFixed(2)}.` },
    { id: 'even-money', text: `${tour ? 'Tour players hole half their putts' : `${Who(L)} holes half of all putts`} from ${key(feet(w.evenMoney.feet))}. From ${w.evenMoney.short} feet ${tour ? 'they hole' : "it's"} ${percent(w.evenMoney.shortChance)}, and from ${w.evenMoney.long} feet ${percent(w.evenMoney.longChance)}.` },
    { id: 'two-putts', text: `From ${key(feet(w.twoPutts.feet))}, ${who(L)} averages exactly two putts. Any closer and they one-putt more often than they three-putt.` },
    { id: 'short-miss', text: `Missing a ${m.feet}-footer and tapping in costs ${key(`${strokesText(m.cost)} strokes`)}. On a ${m.hole}-yard par 4, a drive that ends up in the trees ${m.out} yards out costs ${key(`${strokesText(m.trees)}`)}, and one in the rough ${strokesText(m.rough)}.` },
    { id: 'go-for-it', text: `From ${w.goForIt.from} yards, a shot that finds a greenside bunker ${w.goForIt.bunker} yards short leaves ${aPlayer(L)} ${w.goForIt.afterBunker.toFixed(2)} strokes to go. A lay-up to ${w.goForIt.layUp} yards in the fairway leaves ${w.goForIt.afterLayUp.toFixed(2)}. ${w.goForIt.better >= 0 ? 'The bunker' : 'The lay-up'} is better by ${key(`${strokesText(Math.abs(w.goForIt.better))}`)}.` },
    { id: 'par-values', text: `${Who(L)} averages ${p3.expected.toFixed(2)} on a ${p3.yards}-yard par 3, ${p4.expected.toFixed(2)} on a ${p4.yards}-yard par 4 and ${p5.expected.toFixed(2)} on a ${p5.yards}-yard par 5. A par 5 of that length plays ${key(`${strokesText(Math.abs(p5.underPar))} ${p5.underPar >= 0 ? 'under' : 'over'} par`)} for them.` },
    { id: 'par-three', text: `On a ${t.yards}-yard par 3, a tee shot to the middle of the green, ${feet(t.middle)} from the pin, ${t.toMiddle < 0 ? `loses just ${strokesText(-t.toMiddle)}` : `gains ${strokesText(t.toMiddle)}`} strokes against ${who(L)}. Short-siding it in a bunker ${t.bunker} yards from the pin costs ${key(`${strokesText(-t.inBunker)}`)}, and in the rough ${key(`${strokesText(-t.inRough)}`)}.` },
    { id: 'lag', text: `From ${lag.from} feet, a first putt that finishes ${lag.close} feet away ${gainsOrLoses(lag.toClose, key)} on ${who(L)}${Math.abs(lag.toClose) < 0.05 ? ', about average' : ''}. One that finishes ${lag.far} feet away ${gainsOrLoses(lag.toFar, key)}.` },
    { id: 'fairway-bunker', text: `At ${fb.yards} yards, ${who(L)} takes ${key(`${fb.sand.toFixed(2)} strokes`)} from a fairway bunker, ${key(`${fb.rough.toFixed(2)}`)} from the rough and ${fb.fairway.toFixed(2)} from the fairway. Away from the green, sand is the ${fb.sand > fb.rough ? 'worse' : 'better'} miss${(fb.sand > fb.rough) === (w.bunker.sand > w.bunker.rough) ? ', and around the green too' : "; around the green it's the other way round"}.` },
    { id: 'hole-outs', text: `Holing out from ${ho.approach} yards in the fairway gains ${key(`${strokesText(ho.fromApproach)} strokes`)} on ${who(L)}. A hole-in-one on a ${ho.ace}-yard par 3 gains ${key(`${strokesText(ho.fromAce)}`)}, and a chip-in from ${ho.chip} yards in the rough ${strokesText(ho.fromChip)}.` },
    { id: 'ten-yards', text: `Between ${ten.from} and ${ten.to} yards in the fairway, every 10 yards farther from the hole costs ${aPlayer(L)} about ${key(`${strokesText(ten.cost)} strokes`)}.` },
    { id: 'putts-by-distance', text: `${Who(L)} averages ${key(`${near.expected.toFixed(2)} putts`)} from ${near.feet} feet, ${mid.expected.toFixed(2)} from ${mid.feet} and ${key(`${far.expected.toFixed(2)}`)} from ${far.feet}.` },
    { id: 'make-rates', text: `${tour ? 'Tour players hole' : `${Who(L)} holes`} ${key(percent(m5.chance))} of putts from ${m5.feet} feet, ${percent(m10.chance)} from ${m10.feet} and ${key(percent(m20.chance))} from ${m20.feet}.` },
    { id: 'five-feet', text: `For ${aPlayer(L)}, getting a putt from ${five.near} feet to ${five.near - five.by} is worth ${key(`${strokesText(five.nearWorth)} strokes`)}. Getting one from ${five.far} feet to ${five.far - five.by} is worth ${key(`${strokesText(five.farWorth)}`)}.` },
    { id: 'lay-up-closer', text: `For ${aPlayer(L)}, laying up to ${lay.near} yards instead of ${lay.far}, both in the fairway, saves ${key(`${strokesText(lay.saves)} strokes`)}.` },
    { id: 'longer-drive', text: `On a ${drive.hole}-yard par 4, a drive of ${drive.drive + drive.by} yards instead of ${drive.drive}, both in the fairway, is worth ${key(`${strokesText(drive.worth)} strokes`)} to ${aPlayer(L)}.` },
    { id: 'water', text: `On a ${water.hole}-yard par 4, a drive into water, dropped in the rough ${water.out} yards out, costs ${key(`${strokesText(water.cost)} strokes`)} against ${who(L)}. Out of bounds off the tee costs a full 2.` },
    { id: 'chip', text: `To gain strokes on ${who(L)}, a ${chip.yards}-yard chip from the rough has to finish inside ${key(feet(chip.rough))}, and one from the fairway inside ${key(feet(chip.fairway))}.` },
    { id: 'sand-break-even', text: `To gain strokes on ${who(L)} from a greenside bunker, a shot has to finish inside ${key(feet(sand.shortFeet))} from ${sand.short} yards, or inside ${key(feet(sand.longFeet))} from ${sand.long} yards.` },
    { id: 'tee-break-even', text: `On a par 3, a tee shot gains strokes on ${who(L)} if it finishes inside ${key(feet(short3.feet))} from ${short3.yards} yards, or inside ${key(feet(long3.feet))} from ${long3.yards}.` },
    { id: 'trouble', text: `For ${aPlayer(L)}, being ${trouble.yards} yards out with only a recovery shot is worth the same as ${key(`${Math.round(trouble.fairway)} yards`)} out in the fairway.` },
    { id: 'sand-or-short', text: `In a bunker ${either.sandYards} yards from the hole, or in the fairway ${either.fairwayYards} yards away? For ${aPlayer(L)} the ${sandWins ? 'bunker' : 'fairway'} is better: ${key(`${Math.min(either.sand, either.fairway).toFixed(2)} strokes`)} to go against ${key(`${Math.max(either.sand, either.fairway).toFixed(2)}`)}.` },
    { id: 'longer-hole', text: `For ${aPlayer(L)}, stretching a par 4 from ${longerHole.from} to ${longerHole.to} yards adds ${key(`${strokesText(longerHole.more)} strokes`)} to the hole.` },
  ].map((t) => ({ ...t, ...spoken(t.text), label: WORTH }));
}
export function yourTidbits(now, book) {
  const said = [];
  const L = book.level ?? DEFAULT_LEVEL;
  const rounds = now.eligible.length;
  const approaches = yourApproaches(now);
  const busiest = [...approaches.bands].sort((a, b) => b.count - a.count)[0];
  if (busiest?.count) {
    const shortest = approaches.bands.find((b) => b.count && b !== busiest && b.label === '40-100');
    said.push({
      id: 'your-approaches',
      shots: busiest.shots,
      text: `Your approaches from ${range(busiest.label)} that find the green finish ${key(feet(busiest.averageFeet))} away on average (${plural(busiest.count, 'shot')}). Finishing ${approaches.by} feet closer on each would be worth ${strokesText(busiest.perShot)} strokes a shot, ${key(strokesText(busiest.perRound))} a round.${shortest ? ` From ${range(shortest.label)} you finish ${feet(shortest.averageFeet)} away (${plural(shortest.count, 'shot')}), where the same ${approaches.by} feet are worth ${strokesText(shortest.perShot)} a shot.` : ''}`,
    });
  }
  const drives = yourDrives(now);
  if (drives.count && drives.rough.count) {
    const often = drives.rough.count / rounds;
    said.push({
      id: 'your-drives',
      shots: drives.shots,
      text: `Each of your drives that finishes in the rough costs about ${key(`${strokesText(drives.rough.perMiss)} strokes`)} against the fairway from the same spot. At ${often.toFixed(1)} a round, that's ${strokesText(drives.rough.perRound)} a round. Hitting every drive ${drives.longer} yards longer would be worth ${key(`${strokesText(drives.longerPerRound)}`)} a round.`,
    });
  }
  const putt = longestPutt(book);
  if (putt) {
    const s = putt.shot;
    said.push({ id: 'longest-putt', shots: [s], text: `Your longest holed putt so far is ${key(feet(putt.feet))}, on hole ${s.hole}${s.course ? ` at ${s.course}` : ''} on ${shortDate(s.date)}. ${Who(L)} holes ${key(percent(putt.tour))} from there.` });
  }
  const best = bestShot(book);
  if (best && best.strokesGained > 0) {
    const to = best.holed ? 'and holed it' : `to ${spot(best.next)}`;
    said.push({ id: 'best-shot', shots: [best], text: `Your best shot so far: from ${spot(best)} ${to}, on hole ${best.hole}${best.course ? ` at ${best.course}` : ''}. It gained ${key(`${strokesText(best.strokesGained)} strokes`)} on ${who(L)}.` });
  }
  const pars = yourPars(book).filter((p) => p.holes);
  if (pars.length) {
    const parts = pars.map((p) => `${p.perHole < 0 ? 'lose' : 'gain'} ${strokesText(Math.abs(p.perHole))} on par ${p.par}s`);
    const holes = pars.reduce((total, p) => total + p.holes, 0);
    said.push({ id: 'your-pars', shots: book.shots, text: `Per hole against ${who(L)}, you ${andList(parts)} (${plural(holes, 'hole')}).` });
  }
  const hole = bestHole(book);
  if (hole && hole.strokesGained > 0) {
    said.push({ id: 'best-hole', shots: hole.shots, text: `Your best hole so far: ${aScore(hole)} on ${holeName(hole)} on ${shortDate(hole.date)}, ${key(`${strokesText(hole.strokesGained)} strokes`)} better than ${who(L)}.` });
  }
  const worst = costliestHole(book);
  if (worst && worst.strokesGained < 0) {
    said.push({ id: 'costliest-hole', shots: worst.shots, text: `Your costliest hole so far: ${aScore(worst)} on ${holeName(worst)} on ${shortDate(worst.date)}, ${key(`${strokesText(-worst.strokesGained)} strokes`)} worse than ${who(L)}.` });
  }
  const tour = withTourPutting(now);
  if (tour) {
    const better = tour.withTour > tour.score;
    said.push({ id: 'tour-putting', shots: now.eligible.flatMap((e) => e.shots).filter((s) => s.category === 'putting'), text: `Over your last ${plural(tour.rounds, 'full round')} you average ${key(`${tour.score.toFixed(1)}`)}. With ${isEstimate(L) ? theirs(L) : 'Tour'} putting from the same spots, you'd average ${key(`${tour.withTour.toFixed(1)}`)}${better ? `, so your putting is beating ${theirs(L)}` : ''}.` });
  }
  const { inside6, lag, threePutts } = putting(book);
  if (inside6.tried) {
    said.push({ id: 'inside-six', shots: inside6.shots, text: `From inside 6 feet you've holed ${key(`${inside6.made} of ${inside6.tried}`)} (${percent(inside6.rate)}). ${Who(L)} would expect to hole ${key(percent(inside6.tour))} of those same putts.` });
  }
  const onYours = tourOnYourCourses(now);
  if (onYours) {
    said.push({ id: 'tour-score', text: `From the tees you've played in your last ${plural(onYours.rounds, 'full round')}, ${aPlayer(L)} would average ${key(`${onYours.tour.toFixed(1)}`)}. You average ${key(`${onYours.yours.toFixed(1)}`)}.` });
  }
  const nines = yourNines(now);
  if (nines) {
    said.push({ id: 'nines', text: `Against ${who(L)}, you ${gainOrLose(nines.first, key)} strokes a round on the first nine you play and ${gainOrLose(nines.second, key)} on the second (${plural(nines.rounds, 'full round')}).` });
  }
  const bounce = afterBogeys(book);
  if (bounce.holes) {
    said.push({ id: 'after-bogeys', text: `On the hole after a bogey or worse, you ${gainOrLose(bounce.after, key)} strokes on ${who(L)} on average (${plural(bounce.holes, 'hole')}). After a par or better you ${gainOrLose(bounce.otherwise, key)}. ${bounce.birdies ? `You've followed a bogey with a birdie ${bounce.birdies === 1 ? 'once' : `${bounce.birdies} times`}.` : "You haven't followed a bogey with a birdie yet."}` });
  }
  const run = bogeyFree(book);
  if (run && run.holes >= 2) {
    said.push({ id: 'bogey-free', text: `Your longest bogey-free stretch so far is ${key(plural(run.holes, 'hole'))}${run.course ? `, at ${run.course}` : ''} on ${shortDate(run.date)}.` });
  }
  const greens = regulationPutts(book);
  if (greens.count) {
    said.push({ id: 'regulation-putts', shots: greens.shots, text: `On greens hit in regulation, your first putt averages ${key(feet(greens.averageFeet))} and you've holed ${key(`${greens.made} of ${greens.count}`)} (${percent(greens.made / greens.count)}). From those same distances ${who(L)} would hole ${percent(greens.tour)}.` });
  }
  const clubs = Object.fromEntries(offTheTee(book).clubs.map((c) => [c.club, c]));
  if (clubs.driver.count && clubs['3-wood'].count) {
    said.push({ id: 'driver-or-wood', shots: [...clubs.driver.shots, ...clubs['3-wood'].shots], text: `Off the tee you ${gainOrLose(clubs.driver.average, key)} strokes a drive with driver (${plural(clubs.driver.count, 'drive')}) and ${gainOrLose(clubs['3-wood'].average, key)} with 3-wood (${clubs['3-wood'].count}). They were hit on different holes, so it isn't a straight comparison.` });
  }
  const split = shotSplit(book);
  if (split.count) {
    said.push({ id: 'shot-split', text: `Of your ${split.count} shots, ${key(percent(split.gained / split.count))} gained more than ${split.margin} strokes on ${who(L)}, ${key(percent(split.lost / split.count))} lost more than ${split.margin}, and the rest were about even.` });
  }
  const penalties = penaltyCost(book);
  if (penalties.rounds) {
    said.push({ id: 'penalties', shots: penalties.shots, text: penalties.count
      ? `You've taken ${key(plural(penalties.strokes, 'penalty stroke'))} in ${plural(penalties.rounds, 'round')}. The shots that caused them cost ${key(`${strokesText(penalties.lost)} strokes`)} against ${who(L)} in all, penalties included.`
      : `No penalty strokes in ${plural(penalties.rounds, 'round')}.` });
  }
  if (lag.missed.length) {
    said.push({ id: 'lag', shots: lag.missed, text: `From 30 feet or more, your first putts that miss finish ${key(feet(lag.averageLeftFeet))} away on average (${plural(lag.missed.length, 'putt')}), ${threePutts.count ? `and you've three-putted ${threePutts.count === 1 ? 'once' : `${threePutts.count} times`} in all` : "and you haven't three-putted yet"}.` });
  }
  said.push(...moreAboutYou(now, book));
  return said.map((t) => ({ ...t, ...spoken(t.text), label: YOURS }));
}
const toParWords = (n) => (n === 0 ? 'even par' : `${Math.abs(n)} ${n < 0 ? 'under' : 'over'} par`);
const RESULT_WORDS = { eagle: ['eagle or better', 'eagles or better'], birdie: ['birdie', 'birdies'], par: ['par', 'pars'], bogey: ['bogey', 'bogeys'], double: ['double or worse', 'doubles or worse'] };
const of = ({ made, tried }) => `${made} of ${tried} (${percent(made / tried)})`;
function moreAboutYou(now, book) {
  const said = [];
  const L = book.level ?? DEFAULT_LEVEL;
  const putts = puttsARound(now);
  if (putts) {
    said.push({ id: 'putts-a-round', shots: putts.shots, text: `Over your last ${plural(putts.rounds, 'full round')} you average ${key(`${putts.yours.toFixed(1)} putts`)}. From the same first-putt distances ${who(L)} would take ${key(`${putts.tour.toFixed(1)}`)}.` });
  }
  const first = firstPutts(book);
  if (first.count) {
    said.push({ id: 'first-putt', shots: first.shots, text: `Your first putt on a green averages ${key(feet(first.averageFeet))} (${plural(first.count, 'hole')}).` });
  }
  const holed = holedFeet(now);
  if (holed?.shots.length) {
    said.push({ id: 'holed-feet', shots: holed.shots, text: `Add up the length of every putt you hole and it comes to ${key(feet(holed.perRound))} a round (last ${plural(holed.rounds, 'full round')}).` });
  }
  const counts = yourCounts(book);
  if (counts.fairways.tried) said.push({ id: 'fairways-hit', shots: counts.fairways.shots, text: `You've hit ${key(of(counts.fairways))} fairways.` });
  if (counts.greens.tried) said.push({ id: 'greens-hit', text: `You've hit ${key(of(counts.greens))} greens in regulation.` });
  if (counts.scrambling.tried) said.push({ id: 'scrambling', text: `After missing a green in regulation, you've still made par or better on ${key(of(counts.scrambling))} holes.` });
  const sand = bunkerSaves(book);
  if (sand.tried) said.push({ id: 'bunker-saves', shots: sand.shots, text: `From greenside sand you've got up and down ${key(`${sand.made} ${sand.made === 1 ? 'time' : 'times'} in ${sand.tried}`)} ${sand.tried === 1 ? 'try' : 'tries'}.` });
  if (counts.holes) {
    const parts = counts.results.filter((r) => r.count || r.key !== 'eagle').map((r) => `${r.count} ${RESULT_WORDS[r.key][r.count === 1 ? 0 : 1]}`);
    said.push({ id: 'results', text: `Over ${plural(counts.holes, 'hole')} you've made ${andList(parts)}.` });
  }
  const driver = driverDistance(book);
  if (driver.measured) said.push({ id: 'driver-distance', shots: driver.shots, text: `On holes marked straight, your driver has averaged ${key(`${Math.round(driver.yards)} yards`)} (${plural(driver.measured, 'drive')}).` });
  const lies = fairwayOrRough(book);
  if (lies.fairway.count && lies.rough.count) {
    said.push({ id: 'fairway-or-rough', shots: lies.shots, text: `Against ${who(L)}, your approaches from the fairway ${gainOrLose(lies.fairway.perShot, key)} strokes a shot (${plural(lies.fairway.count, 'shot')}), and from the rough they ${gainOrLose(lies.rough.perShot, key)} (${lies.rough.count}).` });
  }
  const lean = approachLean(book);
  if (lean) {
    const even = lean.count * 2 === lean.of;
    said.push({ id: 'approach-lean', shots: lean.shots, text: even
      ? `Your ${lean.of} approach misses marked short or long are split evenly, ${key(`${lean.count} each way`)}.`
      : `Of your ${lean.of} approach misses marked short or long, ${key(`${lean.count} (${percent(lean.share)})`)} were ${lean.way}.` });
  }
  const low = lowestRound(book);
  if (low) said.push({ id: 'lowest-round', shots: low.shots, text: `Your lowest full round so far is ${aNumber(low.score, key)}, ${toParWords(low.toPar)}${low.course ? `, at ${low.course}` : ''} on ${shortDate(low.date)}.` });
  return said;
}
const longDay = (date) => `${historyDate({ date: date.slice(5), year: Number(date.slice(0, 4)) })}`;
const LINES = {
  'lowest-round': { name: 'Lowest full round', figure: (r) => String(r.score), about: (r) => toParWords(r.toPar) },
  'under-par': { name: 'Most holes under par in a round', figure: (r) => plural(r.count, 'hole') },
  'bogey-free': { name: 'Longest run without a bogey', figure: (r) => plural(r.holes, 'hole') },
  'longest-putt': { name: 'Longest putt holed', figure: (r) => feet(r.feet), shots: (r) => [r.shot] },
  'best-hole': { name: 'Best hole', figure: (r) => `+${strokesText(r.strokesGained)}`, about: (r) => `${aScore(r)} on the ${r.yards ? `${r.yards}-yard ` : ''}par-${r.par} ${ordinal(r.number)}` },
  'best-shot': { name: 'Best shot', figure: (r) => `+${strokesText(r.strokesGained)}`, about: (r) => fromAndTo({ from: r, to: r.holed ? null : r.next }), shots: (r) => [r] },
};
export const ON_THE_BOARD = ['lowest-round', 'bogey-free', 'longest-putt', 'best-hole', 'best-shot'];
export const honoursBoard = (book) => records(book).map(({ id, best, course, date, before, matched, fresh }) => {
  const { name, figure, about, shots } = LINES[id];
  const since = [before && `Before that, ${figure(before.best)} on ${longDay(before.date)}`, matched && `Matched ${matched === 1 ? 'once' : matched === 2 ? 'twice' : `${matched} times`} since`].filter(Boolean).join('. ');
  return { id, name, figure: figure(best), about: about ? capital(about(best)) : '', course, day: longDay(date), since, fresh, shots: shots?.(best) ?? best.shots ?? [] };
});
export const famousShots = (level = DEFAULT_LEVEL, shots = SHOTS) => shots.map((s) => ({ ...s, gained: shotValue(s.from, s.to, level) }));
export const fromAndTo = ({ from, to }) => `${spot(from)}, ${!to ? 'holed' : to.lie !== 'green' ? `to ${spot(to)}` : `to ${to.distance < 1 ? `${Math.round(to.distance * 12)} inches` : feet(to.distance)}`}`;
export const seasonTidbits = (seasons = SEASONS) => [...seasons].sort((a, b) => b.year - a.year).map((s) => ({ ...s, label: SEASON }));
export const legendTidbits = (legends = LEGENDS) => legends.map((l) => ({ ...l, label: `${LEGEND}: ${l.title}` }));
export const EVENT_MONTHS = { players: 3, masters: 4, colonial: 5, pga: 5, 'us-open': 6, open: 7, 'ryder-cup': 9 };
export const inSeason = (item, month) => !EVENT_MONTHS[item.when] || EVENT_MONTHS[item.when] === month;
const hash = (words) => [...words].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const keyOf = (item) => item.id ?? item.title ?? item.text;
const dayNumber = (date) => { const [y, m, d] = date.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5); };
const shuffled = (list, seed) => list.map((item) => ({ item, key: keyOf(item), place: hash(`${seed} ${keyOf(item)}`) }))
  .sort((a, b) => a.place - b.place || a.key.localeCompare(b.key))
  .map((x) => x.item);
const FIRST_TURN = dayNumber('2026-01-01');
function turns(order, count, date, every = 1) {
  const many = typeof count === 'function' ? count : () => count;
  const last = dayNumber(date);
  const open = Array.from({ length: 12 }, (_, i) => order.filter((item) => inSeason(item, i + 1)).length);
  let at = 0, picked = [];
  for (let day = FIRST_TURN + ((last - FIRST_TURN) % every); day <= last; day += every) {
    const month = new Date(day * 864e5).getUTCMonth() + 1, most = Math.min(many(day), open[month - 1]);
    picked = [];
    while (picked.length < most) {
      const item = order[at++ % order.length];
      if (inSeason(item, month)) picked.push(item);
    }
  }
  return picked;
}
export function dailyFew(date, list, count = 3, seed = '') {
  const open = list.filter((item) => inSeason(item, Number(date.slice(5, 7))));
  if (open.length <= count) return open;
  const order = shuffled(list, seed);
  const events = Array.from({ length: 12 }, (_, i) => order.filter((item) => EVENT_MONTHS[item.when] === i + 1));
  const ofItsOwn = (day) => {
    const at = new Date(day * 864e5), theirs = events[at.getUTCMonth()], days = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 0)).getUTCDate();
    return theirs.filter((_, i) => Math.floor((i * days) / theirs.length) === at.getUTCDate() - 1);
  };
  return [...ofItsOwn(dayNumber(date)), ...turns(order.filter((item) => !EVENT_MONTHS[item.when]), (day) => count - ofItsOwn(day).length, date)];
}
export const everyCalculated = (now, book) => [...yourTidbits(now, book), ...worthTidbits(book.level), ...seasonTidbits(), ...legendTidbits()];
function choices(answer, around, show) {
  const options = [...new Set([...around].sort((a, b) => a - b).map((x) => show(x)))];
  return { options, answer: options.indexOf(show(answer)) };
}
const times = (answer, factors) => factors.map((f) => answer * f);
export function guessQuestions(now, book) {
  const L = book.level ?? DEFAULT_LEVEL, tour = !isEstimate(L);
  const w = worth(L);
  const said = Object.fromEntries(worthTidbits(L).map((t) => [t.id, t.text]));
  const ft = (n) => feet(n);
  const qs = [
    { id: 'break-even', question: `From 150 yards in the fairway, how close does a shot that finds the green have to finish to be exactly ${tour ? 'Tour average' : `average for ${who(L)}`}?`, ...choices(w.breakEvens[2].feet, times(w.breakEvens[2].feet, [0.45, 0.7, 1, 1.5]), ft), explain: said['break-evens'] },
    { id: 'even-money', question: tour ? 'From what length do Tour players hole half their putts?' : `From what length does ${who(L)} hole half of all putts?`, ...choices(w.evenMoney.feet, times(w.evenMoney.feet, [0.5, 1, 1.5, 2]), ft), explain: said['even-money'] },
    { id: 'two-putts', question: tour ? 'From how far do Tour players average exactly two putts?' : `From how far does ${who(L)} average exactly two putts?`, ...choices(w.twoPutts.feet, times(w.twoPutts.feet, [0.5, 0.7, 0.85, 1]), ft), explain: said['two-putts'] },
    { id: 'rough', question: `For ${aPlayer(L)}, 150 yards in the rough is worth the same as how far in the fairway?`, ...choices(w.rough.fairway, [w.rough.fairway, w.rough.fairway + 15, w.rough.fairway + 35, w.rough.fairway + 60], (n) => `${Math.round(n)} yards`), explain: said.rough },
    { id: 'three-footers', question: tour ? 'What share of 3-foot putts do Tour players hole?' : `What share of 3-foot putts does ${who(L)} hole?`, ...choices(w.evenMoney.shortChance, [w.evenMoney.shortChance - 0.15, w.evenMoney.shortChance - 0.07, w.evenMoney.shortChance, Math.min(0.99, w.evenMoney.shortChance + 0.04)], percent), explain: said['even-money'] },
    { id: 'short-miss', question: `How many strokes does missing a 3-footer and tapping in cost against ${who(L)}?`, ...choices(w.shortMiss.cost, times(w.shortMiss.cost, [1, 1.3, 1.6, 2]), strokesText), explain: said['short-miss'] },
    { id: 'par-four', question: `What does ${who(L)} average on a 420-yard par 4?`, ...choices(w.parValues[1].expected, [-0.17, 0, 0.13, 0.28].map((o) => w.parValues[1].expected + o), (n) => n.toFixed(2)), explain: said['par-values'] },
    { id: 'go-for-it', question: `From 250 yards, which leaves ${aPlayer(L)} fewer strokes to go: a greenside bunker 20 yards short, or a lay-up to 100 yards in the fairway?`, options: ['The bunker', 'The lay-up'], answer: w.goForIt.afterBunker < w.goForIt.afterLayUp ? 0 : 1, explain: said['go-for-it'] },
    { id: 'fairway-bunker', question: `At 150 yards, which is the worse miss for ${aPlayer(L)}: a fairway bunker or the rough?`, options: ['The bunker', 'The rough'], answer: w.fairwayBunker.sand > w.fairwayBunker.rough ? 0 : 1, explain: said['fairway-bunker'] },
    { id: 'hole-in-one', question: `How many strokes does a hole-in-one on a 180-yard par 3 gain against ${who(L)}?`, ...choices(w.holeOuts.fromAce, times(w.holeOuts.fromAce, [0.5, 0.75, 1, 1.25]), strokesText), explain: said['hole-outs'] },
    { id: 'lag', question: `From 40 feet, how much does a first putt that finishes 6 feet away lose against ${who(L)}?`, ...choices(-w.lag.toFar, times(-w.lag.toFar, [0.5, 1, 1.5, 2]), strokesText), explain: said.lag },
  ];
  const [, m10] = w.makes;
  const [, mid] = w.putts;
  qs.push(
    { id: 'ten-footers', question: tour ? 'What share of 10-foot putts do Tour players hole?' : `What share of 10-foot putts does ${who(L)} hole?`, ...choices(m10.chance, times(m10.chance, [0.65, 1, 1.35, 1.7]), percent), explain: said['make-rates'] },
    { id: 'thirty-feet', question: `How many putts does ${who(L)} average from ${mid.feet} feet?`, ...choices(mid.expected, [-0.18, 0, 0.17, 0.34].map((o) => mid.expected + o), (n) => n.toFixed(2)), explain: said['putts-by-distance'] },
    { id: 'water', question: `On a 400-yard par 4, how many strokes does a drive into water cost against ${who(L)}, dropping in the rough 150 out?`, ...choices(w.water.cost, times(w.water.cost, [0.6, 1, 1.35, 1.7]), strokesText), explain: said.water },
    { id: 'chip', question: `From 20 yards in the rough, how close does a chip have to finish to be exactly ${tour ? 'Tour average' : `average for ${who(L)}`}?`, ...choices(w.chip.rough, times(w.chip.rough, [0.5, 1, 1.6, 2.3]), ft), explain: said.chip },
    { id: 'trouble', question: `For ${aPlayer(L)}, 150 yards out with only a recovery shot is worth the same as how far in the fairway?`, ...choices(w.trouble.fairway, [-35, 0, 40, 80].map((o) => w.trouble.fairway + o), (n) => `${Math.round(n)} yards`), explain: said.trouble },
    { id: 'longer-drive', question: `On a 450-yard par 4, how many strokes are 20 more yards off the tee worth to ${aPlayer(L)}?`, ...choices(w.longerDrive.worth, times(w.longerDrive.worth, [0.5, 1, 2, 3]), strokesText), explain: said['longer-drive'] },
    { id: 'lay-up-closer', question: `How many strokes does it save ${aPlayer(L)} to lay up to 50 yards instead of 100, both in the fairway?`, ...choices(w.layUpCloser.saves, times(w.layUpCloser.saves, [1, 1.5, 2.2, 3]), strokesText), explain: said['lay-up-closer'] },
    { id: 'sand-or-short', question: `Which leaves ${aPlayer(L)} fewer strokes to go: 20 yards from the hole in a bunker, or 50 yards away in the fairway?`, options: ['The bunker', 'The fairway'], answer: w.sandOrShort.sand < w.sandOrShort.fairway ? 0 : 1, explain: said['sand-or-short'] },
  );
  const average = perRound(now);
  const mine = Object.fromEntries(yourTidbits(now, book).map((t) => [t.id, t.text]));
  if (average.rounds) {
    const putts = puttsARound(now);
    if (putts) qs.push({ id: 'your-putts', question: 'How many putts a round have you been averaging?', ...choices(putts.yours, [-3, -1.5, 0, 2].map((o) => putts.yours + o), (n) => n.toFixed(1)), explain: mine['putts-a-round'] });
    const { fairways, greens } = yourCounts(book);
    const share = (id, question, { made, tried }, offsets, explain) => {
      const rate = made / tried;
      qs.push({ id, question, ...choices(rate, offsets.map((o) => rate + o).filter((r) => r >= 0 && r <= 1), percent), explain });
    };
    if (fairways.tried) share('your-fairways', 'What share of fairways have you hit?', fairways, [-0.14, 0, 0.14, 0.27], mine['fairways-hit']);
    if (greens.tried) share('your-greens', 'What share of greens have you hit in regulation?', greens, [-0.27, -0.13, 0, 0.13], mine['greens-hit']);
    const long = longestPutt(book);
    if (long) qs.push({ id: 'your-longest', question: "How long is the longest putt you've holed?", ...choices(long.feet, times(long.feet, [0.5, 0.75, 1, 1.4]), ft), explain: mine['longest-putt'] });
    const ranked = Object.keys(CATEGORIES).sort((a, b) => average.byCategory[b] - average.byCategory[a]);
    const names = Object.keys(CATEGORIES).map((c) => CATEGORIES[c]);
    const over = `Over your last ${plural(average.rounds, 'full round')}`;
    qs.splice(3, 0, { id: 'your-best', question: `${over}, which part of your game gains you the most against ${who(L)}?`, options: names, answer: Object.keys(CATEGORIES).indexOf(ranked[0]), explain: `${CATEGORIES[ranked[0]]}: ${strokesText(average.byCategory[ranked[0]])} strokes a round.` });
    qs.splice(8, 0, { id: 'your-worst', question: `${over}, which part of your game loses you the most against ${who(L)}?`, options: names, answer: Object.keys(CATEGORIES).indexOf(ranked.at(-1)), explain: `${CATEGORIES[ranked.at(-1)]}: ${strokesText(average.byCategory[ranked.at(-1)])} strokes a round.` });
  }
  const busiest = [...yourApproaches(now).bands].sort((a, b) => b.count - a.count)[0];
  if (mine['your-approaches'] && busiest.count) {
    qs.splice(6, 0, { id: 'your-approach', question: `How far from the hole do your approaches from ${range(busiest.label)} that find the green finish, on average?`, ...choices(busiest.averageFeet, times(busiest.averageFeet, [0.6, 1, 1.45, 1.9]), ft), explain: mine['your-approaches'] });
  }
  return shuffled(qs, 'guess');
}
export function guessesFor(date, turn, questions) {
  const n = dayOfYear(monthDay(date)) + Number(date.slice(0, 4)) + turn;
  return Array.from({ length: Math.min(3, questions.length) }, (_, i) => questions[(n * 3 + i) % questions.length]);
}
const monthDay = (date) => date.slice(5, 10);
const dayOfYear = (md) => { const [m, d] = md.split('-').map(Number); return Math.round((Date.UTC(2001, m - 1, d) - Date.UTC(2001, 0, 1)) / 864e5); };
const apart = (a, b) => { const gap = Math.abs(dayOfYear(a) - dayOfYear(b)); return Math.min(gap, 365 - gap); };
export const historyDate = ({ date, year }) => `${MONTHS[Number(date.slice(0, 2)) - 1]} ${Number(date.slice(3))}, ${year}`;
export const monthName = (month) => MONTHS[month - 1];
export const historyIn = (month, history = HISTORY) => history.filter((h) => h.kind === 'history' && Number(h.date.slice(0, 2)) === month).sort((a, b) => a.date.localeCompare(b.date) || a.year - b.year);
export function historyWeek(date, step = 0, history = HISTORY) {
  const middle = Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) + step * 7 * 864e5;
  const days = Array.from({ length: 7 }, (_, i) => new Date(middle + (i - 3) * 864e5).toISOString().slice(0, 10));
  const order = days.map(monthDay);
  const facts = history.filter((h) => h.kind === 'history' && order.includes(h.date)).sort((a, b) => order.indexOf(a.date) - order.indexOf(b.date) || a.year - b.year);
  const [from, to] = [days[0], days[6]], name = (d) => MONTHS[Number(d.slice(5, 7)) - 1], day = (d) => Number(d.slice(8, 10));
  const words = name(from) === name(to) ? `${name(from)} ${day(from)} to ${day(to)}` : `${name(from)} ${day(from)} to ${name(to)} ${day(to)}`;
  return { from, to, words, facts };
}
export const prosWins = (month = null, history = HISTORY) => history.filter((h) => h.kind === 'pros' && (!month || Number(h.date.slice(0, 2)) === month)).sort((a, b) => b.year - a.year || b.date.localeCompare(a.date));
export function tidbitOfTheDay(date, calculated, history = HISTORY) {
  const md = monthDay(date);
  const n = dayOfYear(md) + Number(date.slice(0, 4));
  const onThisDay = history.filter((h) => h.date === md);
  if (onThisDay.length) {
    const h = onThisDay[n % onThisDay.length];
    return { label: `On this day in ${h.year}`, text: h.text, source: h.source };
  }
  if (calculated.some((t) => inSeason(t, Number(md.slice(0, 2)))) && (n % 2 || !history.length)) {
    const [t] = turns(shuffled(calculated, 'tidbit'), 1, date, 2);
    return { label: t.label, text: t.text, said: t.said, shots: t.shots, source: t.source };
  }
  if (!history.length) return null;
  const nearest = [...history].sort((a, b) => apart(a.date, md) - apart(b.date, md) || a.date.localeCompare(b.date) || a.year - b.year)[0];
  return { label: historyDate(nearest), text: nearest.text, source: nearest.source, dated: true };
}
