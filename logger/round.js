// A round being logged on the phone: what each tap does to it. No screens, no saving and no strokes gained here.
//
//   draft = {
//     id, baseVersion,              baseVersion: the saved version being edited, 0 for a new round
//     course, tees, date, roundType, wind, ground, matchPlay, holesPlanned, startingHole, note,
//     puttUnit, feetPerPace,        set when the round starts and kept, so every putt in it converts the same way (R11)
//     holes: { 5: hole, ... },      only the ones visited
//     at: 5,                        the hole on the screen
//     entry: { lie, typed, thick }  the spot being typed in
//     undo: [...]                   what to put back, latest last
//   }
//   hole = { number, par, yards, straight, shots, outcome, finish, score, nextPenalty }
//
// Shots have the shape described at the top of engine/scoring.js. Every function that changes a draft returns a new
// one and leaves the old alone, so what's on the screen and what's saved can never be half of each.

import {
  categoryOf, FEET_LIES, findProblems, findWarnings, holeScore, inYards, LIES, PENALTIES, penaltyStrokes, plannedHoles,
} from '../engine/index.js';

const DETAILS = ['course', 'tees', 'date', 'roundType', 'wind', 'ground', 'matchPlay', 'holesPlanned', 'startingHole'];
const MOST_UNDOS = 100;

export const BLANK_ENTRY = Object.freeze({ lie: '', typed: '', thick: false });

/** Today where Miles is, as 2026-12-10. The date a round starts is the one it keeps (R27). */
export const localDate = (now = new Date()) =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

// ---------------------------------------------------------------- starting and opening

export function newRound(details, { feetPerPace, now = new Date(), random = Math.random().toString(36).slice(2, 8) }) {
  const draft = {
    baseVersion: 0,
    course: '', tees: '', date: localDate(now), roundType: '', wind: '', ground: '',
    matchPlay: false, holesPlanned: 18, startingHole: 1, note: '',
    ...details,
    startedAt: now.toISOString(),
    puttUnit: 'paces', feetPerPace,
    holes: {}, entry: BLANK_ENTRY, undo: [],
  };
  draft.id = `round-${draft.date}-${random}`;
  draft.at = plannedHoles(draft)[0];
  return draft;
}

/** Open a saved round for editing. */
export function fromRound(round) {
  const draft = {
    id: round.id, baseVersion: round.version, note: round.note ?? '', startedAt: round.startedAt,
    puttUnit: round.puttUnit ?? 'feet', feetPerPace: round.feetPerPace ?? 3,
    entry: BLANK_ENTRY, undo: [],
    holes: Object.fromEntries(round.holes.map((hole) => [hole.number, { ...blankHole(hole.number), ...structuredClone(hole) }])),
  };
  for (const key of DETAILS) draft[key] = round[key] ?? (key === 'matchPlay' ? false : '');
  draft.at = plannedHoles(draft)[0];
  return draft;
}

/** The round the engine scores and the phone saves. */
export function toRound(draft) {
  const order = plannedHoles(draft);
  const holes = order.map((n) => draft.holes[n]).filter(isStarted).map(toHole);
  const round = { id: draft.id };
  for (const key of DETAILS) round[key] = draft[key];
  return {
    ...round,
    puttUnit: draft.puttUnit,
    ...(draft.puttUnit === 'paces' && { feetPerPace: draft.feetPerPace }),
    note: draft.note,
    startedAt: draft.startedAt,
    complete: holes.length === order.length && holes.every((hole) => hole.outcome !== null),
    holes,
  };
}

function toHole({ number, par, yards, straight, outcome, shots, finish, score }) {
  const hole = { number, par, yards: shots[0]?.lie === 'tee' ? shots[0].distance : yards, outcome, shots };
  if (straight !== null) hole.straight = straight;
  if (outcome === 'conceded') hole.finish = finish;
  // An unknown hole is only its score (R23). Any shots logged before it was lost stay in the draft, in case.
  if (outcome === 'unknown') Object.assign(hole, { shots: [], score });
  return hole;
}

// ---------------------------------------------------------------- holes

const blankHole = (number) => ({ number, par: null, yards: null, straight: null, shots: [], outcome: null, finish: null, score: null, nextPenalty: null });

export const isStarted = (hole) => Boolean(hole) && (hole.shots.length > 0 || hole.outcome !== null);

/** Go to a hole. Until it's started, its par and yardage follow the saved course. */
export function goTo(draft, number, course = null) {
  const hole = draft.holes[number] ?? blankHole(number);
  const usual = course?.holes.find((h) => h.number === number);
  const fresh = isStarted(hole) || hole.adjusted || !usual
    ? hole
    : { ...hole, par: usual.par, yards: usual.yards, straight: usual.straight ?? null };
  return { ...draft, at: number, entry: number === draft.at ? draft.entry : BLANK_ENTRY, holes: { ...draft.holes, [number]: fresh } };
}

export const currentHole = (draft) => draft.holes[draft.at];

/** 'setup' needs its par and yardage, 'tee' is waiting for the tee shot, 'play' is under way, 'done' has an outcome. */
export function phaseOf(hole) {
  if (hole.outcome !== null) return 'done';
  if (hole.shots.length) return 'play';
  return hole.par && hole.yards ? 'tee' : 'setup';
}

/** The hole after this one, or null at the end of the round. */
export function nextHoleNumber(draft) {
  const order = plannedHoles(draft);
  return order[order.indexOf(draft.at) + 1] ?? null;
}

/** Par, yardage and whether it's straight. Changing the yardage of a hole that's been started changes its tee shot. */
export function setHole(draft, number, { par, yards, straight }) {
  return change(draft, number, 'hole details', (hole) => {
    if (par) hole.par = par;
    if (straight !== undefined) hole.straight = straight;
    if (yards) {
      hole.yards = yards;
      if (hole.shots[0]?.lie === 'tee') hole.shots[0].distance = yards;
    }
    hole.adjusted = true;
  });
}

// ---------------------------------------------------------------- the spot being typed

/** Type into the spot. Not undoable: there's a delete key. */
export function type(draft, changes) {
  const entry = { ...draft.entry, ...changes };
  if (entry.lie !== 'rough') entry.thick = false;
  // Paces may have decimals; yards are whole (R10, R11).
  if (!FEET_LIES.includes(entry.lie)) entry.typed = entry.typed.split('.')[0];
  return { ...draft, entry };
}

const MOST_DIGITS = 4;

/** One key of the number pad: a digit, a point or 'back'. */
export function pressKey(typed, key, lie) {
  if (key === 'back') return typed.slice(0, -1);
  const decimals = FEET_LIES.includes(lie);
  if (key === '.') return decimals && !typed.includes('.') ? `${typed || '0'}.` : typed;
  if (typed.includes('.') && typed.split('.')[1].length >= 1) return typed;
  if (typed === '0') return key;
  return typed.replace('.', '').length >= MOST_DIGITS ? typed : typed + key;
}

/** What's typed, as where a shot starts. null until there's a lie and a distance above zero. */
export function spotFrom(entry, { puttUnit, feetPerPace }) {
  const value = Number(entry.typed);
  if (!LIES.includes(entry.lie) || !(value > 0)) return null;
  const inPaces = FEET_LIES.includes(entry.lie) && puttUnit === 'paces';
  return {
    lie: entry.lie,
    distance: inPaces ? Math.round(value * feetPerPace * 100) / 100 : value,
    ...(inPaces && { paces: value }),
    ...(entry.thick && entry.lie === 'rough' && { thick: true }),
  };
}

/** The other way round, for changing a spot that's already logged. */
export const entryFrom = (spot) => ({ lie: spot.lie, typed: String(spot.paces ?? spot.distance), thick: spot.thick ?? false });

export const entrySpot = (draft) => spotFrom(draft.entry, draft);

// ---------------------------------------------------------------- playing a hole

const last = (hole) => hole.shots.at(-1);

export function teeOff(draft, club = '') {
  return change(draft, draft.at, 'tee shot', (hole) => {
    if (!hole.par || !hole.yards) throw new Error('This hole needs its par and yardage first');
    addShot(hole, { lie: 'tee', distance: hole.yards, ...(club && { club }) });
  });
}

/** Next: the spot typed in is where the next shot starts. */
export function next(draft) {
  const spot = entrySpot(draft);
  if (!spot) throw new Error('That spot needs a lie and a distance');
  const after = change(draft, draft.at, 'shot', (hole) => addShot(hole, spot));
  // A putt that misses nearly always leaves another, so Green is picked already.
  return spot.lie === 'green' ? { ...after, entry: { ...BLANK_ENTRY, lie: 'green' } } : after;
}

/** Holed. With a spot typed in, the ball was holed from there, so that's one more shot. Otherwise the shot just played went in. */
export function holed(draft) {
  const spot = entrySpot(draft);
  return change(draft, draft.at, 'holed', (hole) => {
    if (spot) addShot(hole, spot);
    else settlePenalty(hole);
    hole.outcome = 'holed';
  });
}

/** The score Holed would give, so the button can say. */
export function scoreIfHoled(draft) {
  const hole = currentHole(draft);
  return strokesSoFar(hole) + (hole.nextPenalty?.strokes ?? 0) + (entrySpot(draft) ? 1 : 0);
}

/**
 * A penalty (R20), on the shot that caused it: the one just played.
 *   water  one stroke. again: stroke and distance, so it's played from the same spot
 *   ob     one stroke, played again from the same spot
 *   drop   two strokes, the local rule
 *   other  one or two strokes. upcoming: on the shot about to be played rather than the one just played
 */
export function penalty(draft, type, { strokes = PENALTIES[type].strokes[0], again = type === 'ob', upcoming = false } = {}) {
  if (!PENALTIES[type].strokes.includes(strokes)) throw new Error(`A ${type} penalty can't be ${strokes} strokes`);
  const given = { type, strokes };
  return change(draft, draft.at, 'penalty', (hole) => {
    if (upcoming) {
      hole.nextPenalty = given;
      return;
    }
    if (last(hole).penalty) throw new Error('That shot already has a penalty');
    const { lie, distance, paces, thick } = last(hole);
    last(hole).penalty = given;
    if (again) addShot(hole, { lie, distance, ...(paces !== undefined && { paces }), ...(thick && { thick }) });
  }, { keepEntry: type === 'other' });
}

function addShot(hole, shot) {
  hole.shots.push(hole.nextPenalty ? { ...shot, penalty: hole.nextPenalty } : shot);
  hole.nextPenalty = null;
}

/** A penalty waiting for a shot that was never played goes on the last one that was, so the stroke isn't lost. */
function settlePenalty(hole) {
  if (!hole.nextPenalty) return;
  if (last(hole).penalty) throw new Error('There is a penalty waiting for the next shot. Log where that shot was played from first');
  last(hole).penalty = hole.nextPenalty;
  hole.nextPenalty = null;
}

/**
 * Conceded, or picked up (R24). The ball lay at the spot typed in or, with notPlayed, at the last spot logged: Next was
 * tapped there, but the shot from it was never played.
 */
export function concede(draft, { notPlayed = false } = {}) {
  const spot = entrySpot(draft);
  return change(draft, draft.at, 'conceded', (hole) => {
    if (notPlayed) {
      if (hole.shots.length < 2) throw new Error("The tee shot can't be taken back");
      const { lie, distance, paces, thick, penalty: waiting } = hole.shots.pop();
      if (waiting) hole.nextPenalty = waiting;
      hole.finish = { lie, distance, ...(paces !== undefined && { paces }), ...(thick && { thick }) };
    } else {
      if (!spot) throw new Error('Say where the ball lay');
      hole.finish = spot;
    }
    settlePenalty(hole);
    hole.outcome = 'conceded';
  });
}

/** Unknown (R23): only its score counts. */
export function markUnknown(draft, score) {
  return change(draft, draft.at, 'unknown hole', (hole) => Object.assign(hole, { outcome: 'unknown', score, nextPenalty: null }));
}

/** Not finished after all: back to logging the hole. */
export function reopen(draft, number) {
  return change(draft, number, 'finished hole', (hole) => Object.assign(hole, { outcome: null, finish: null, score: null }));
}

/** A tag on the shot just played: club, miss or puttMiss. Tapping the one it has takes it off. Undone with the shot. */
export function tagLast(draft, key, value) {
  const hole = structuredClone(currentHole(draft));
  if (last(hole)[key] === value) delete last(hole)[key];
  else last(hole)[key] = value;
  return { ...draft, holes: { ...draft.holes, [draft.at]: hole } };
}

// ---------------------------------------------------------------- changing what's already logged

/** Change one shot. Where a shot ends is where the next one starts, so this moves both. */
export function editShot(draft, number, index, shot) {
  return change(draft, number, 'change', (hole) => {
    if (!hole.shots[index]) throw new Error(`There is no shot ${index + 1} on hole ${number}`);
    hole.shots[index] = tidy(shot, hole);
    if (index === 0 && shot.lie === 'tee') hole.yards = shot.distance;
  }, { keepEntry: true });
}

/** Add a shot that was missed out, before the one at this index. */
export function insertShot(draft, number, index, shot) {
  return change(draft, number, 'added shot', (hole) => hole.shots.splice(index, 0, tidy(shot, hole)), { keepEntry: true });
}

export function removeShot(draft, number, index) {
  return change(draft, number, 'removed shot', (hole) => {
    hole.shots.splice(index, 1);
    // A hole with no shots left hasn't been holed.
    if (!hole.shots.length) Object.assign(hole, { outcome: null, finish: null });
  }, { keepEntry: true });
}

export function editFinish(draft, number, finish) {
  return change(draft, number, 'change', (hole) => {
    hole.finish = finish;
  }, { keepEntry: true });
}

/** Drop the tags that don't belong to the shot's lie (R8). */
function tidy(shot, hole) {
  const result = { ...shot };
  if (!canHaveMiss(shot, hole.par)) delete result.miss;
  if (shot.lie !== 'green') delete result.puttMiss;
  if (shot.lie !== 'rough') delete result.thick;
  for (const key of ['club', 'miss', 'puttMiss', 'thick', 'penalty']) if (!result[key]) delete result[key];
  return result;
}

/** Change the round's course, tags or note. Not undoable: each has its own buttons on screen. */
export function setDetails(draft, details) {
  const changed = { ...draft, ...details };
  // If the hole on the screen is no longer part of the round, go to one that is. What was logged on it is kept.
  return plannedHoles(changed).includes(changed.at) ? changed : { ...changed, at: plannedHoles(changed)[0], entry: BLANK_ENTRY };
}

/** Holes that have been logged but aren't among the ones this round is set to play, so they won't be saved. */
export const holesLeftOut = (draft) => {
  const planned = plannedHoles(draft);
  return Object.values(draft.holes).filter((hole) => isStarted(hole) && !planned.includes(hole.number)).map((hole) => hole.number);
};

// ---------------------------------------------------------------- undo

/** Every change to a hole comes through here, so every one can be undone. */
function change(draft, number, what, edit, { keepEntry = false } = {}) {
  const before = draft.holes[number] ?? blankHole(number);
  const hole = structuredClone(before);
  edit(hole);
  // A shot that went in didn't miss.
  if (hole.outcome === 'holed') for (const tag of ['miss', 'puttMiss']) delete last(hole)[tag];
  return {
    ...draft,
    holes: { ...draft.holes, [number]: hole },
    entry: keepEntry ? draft.entry : BLANK_ENTRY,
    undo: [...draft.undo, { number, what, hole: before, entry: draft.entry, at: draft.at }].slice(-MOST_UNDOS),
  };
}

/** Put back whatever the last change did, and go to where it was made, with whatever was typed there. */
export function undo(draft) {
  const step = draft.undo.at(-1);
  if (!step) return draft;
  return { ...draft, holes: { ...draft.holes, [step.number]: step.hole }, entry: step.entry, at: step.at, undo: draft.undo.slice(0, -1) };
}

// ---------------------------------------------------------------- what the screens show

/** Strokes taken so far on a hole, penalties included. */
export const strokesSoFar = (hole) => hole.shots.length + hole.shots.reduce((sum, shot) => sum + penaltyStrokes(shot), 0);

/** The round so far, against par. Conceded holes have no score (R24), so they're left out. */
export function runningScore(draft) {
  const scored = plannedHoles(draft).map((n) => draft.holes[n]).filter((hole) => hole && holeScore(toHole(hole)) !== null);
  const sum = (value) => scored.reduce((total, hole) => total + value(hole), 0);
  const score = sum((hole) => holeScore(toHole(hole)));
  return { score, toPar: score - sum((hole) => hole.par), holes: scored.length };
}

export const scoreOf = (hole) => holeScore(toHole(hole));

/** A full swing is what can have a miss direction and a club (R8): 40 yards or more, and not a recovery. */
export const isFullSwing = (shot, par) => ['offTheTee', 'approach'].includes(categoryOf(shot, par)) && shot.lie !== 'recovery';

export const canHaveMiss = (shot, par) => isFullSwing(shot, par) || (shot.miss !== undefined && !FEET_LIES.includes(shot.lie));

/** The engine's checks for one hole, to show while it's fresh. */
export function checksFor(draft, number) {
  const round = toRound(draft);
  return [...findProblems(round), ...findWarnings(round)].filter((check) => check.hole === number);
}

/** Where each shot started, as a share of the hole still to go: 1 on the tee, 0 at the flag. For drawing it. */
export function progress(hole) {
  const spots = hole.outcome === 'conceded' && hole.finish ? [...hole.shots, hole.finish] : hole.shots;
  const yards = spots.map((spot) => inYards(spot.lie, spot.distance));
  const longest = Math.max(hole.yards ?? 0, ...yards, 1);
  return spots.map((spot, i) => ({ lie: spot.lie, left: yards[i] / longest }));
}
