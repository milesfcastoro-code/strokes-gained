// The phone logger: what's on the screen, and what each tap does. It shows and collects; every strokes gained number
// comes from engine/ (SPEC.md R4).

import { courseTees, coursesNear, doubts, lengthOf, mergeCourse, readRating, searchCourses, swapNines } from '../engine/find-course.js';
import { courseOfRound, ratingToKeep, readIndex } from '../engine/handicap.js';
import { findWarnings, levelOf, scoreRound } from '../engine/index.js';
import { pictureOfCard } from './card.js';
import { finish as finishMotion, glide, reveal } from '../shared/motion.js';
import { exportName, makeExport, onlyRound, readExport } from './backup.js';
import { keyOf, post, readConnection, SheetError, sendWaiting, waitingOf } from './google-sheet.js';
import { PACE_RANGE, settingsFrom } from './carry-over.js';
import { blankCourse, courseId, sameHoles, withHole } from './courses.js';
import { copyApp, isInstalled, isPhone, protectStorage, takeOver, useUpdate } from './offline.js';
import * as log from './round.js';
import { screen, tourCards } from './screens.js';
import { DEFAULT_SETTINGS, latest, openStore } from './store.js';
import { draw } from './ui.js';
import { GROUNDS, movedTo, prettyDate, ROUND_TYPES, WINDS } from './words.js';

// What fades in as it's scrolled to on Home and a saved round: each block below the band, and each row in a list.
const FADING = ':scope > :not(.band, .bar, .band-bar), .list > *, .bars > div';

const app = document.getElementById('app');
const store = openStore();

const state = {
  screen: 'home',
  sheet: null,       // { name, ... } when one is up
  toast: '',
  settings: DEFAULT_SETTINGS,
  rounds: [],        // newest version of each, latest played first
  versions: [],      // every saved version of every round, for the Google Sheet
  courses: [],       // newest version of each
  drafts: [],        // rounds not saved yet, and unfinished edits
  draft: null,       // the one on the screen
  edit: null,        // { what: 'shot', 'insert' or 'finish', number, index, entry, tags }: the shot being changed
  newHole: null,     // { par, yards, straight }, for a hole the course doesn't have yet
  tour: null,        // the walk-through: { at, from: 'first' or 'settings', cards }
  setup: null,       // the round setup screen
  asked: [],         // tags the review screen is asking for
  openRound: null,
  openCourse: null,
  find: null,        // the course search: { from, words, results, picked, message }
  found: null,       // a course it found, being checked before it's saved
  trouble: null,     // what to say while saving isn't working
  offline: null,     // { ready, update }: see copyApp
  replaced: false,   // the app has been opened somewhere else, so this copy has stopped
  paceProblem: '',   // why the pace typed in Settings can't be used
  indexProblem: '',  // why the official index typed on Handicap can't be used
  reveal: false,     // a round has just been saved: bring its numbers in once
  inBrowser: isPhone() && !isInstalled(),
  moved: movedTo(), // at the old web address: where the app is now
  // The Google Sheet backup (google-sheet.js). connection: { address, code, sheet } or null. sent: the saved versions
  // the Sheet has said it has. problem: why the last send didn't go, { kind, message }. form: what's typed to connect.
  google: { connection: null, sent: new Set(), at: null, sending: false, checking: false, problem: null, form: { address: '', code: '', problem: '' } },
};

// ---------------------------------------------------------------- showing

// A second tap meant for the old screen must not press something on the new one.
const SETTLE = 300;
let shownKey = '';
let shownAt = 0;

// The round card's picture, made as soon as the card is on the screen. An iPhone only opens the share sheet while the
// tap that asks for it is fresh, and making the picture takes a moment, so Save image mustn't have to wait for it.
let cardPicture = null; // { key, file }: file is null until it's made
// The card names the level it was scored against, and takes the page's colours, so a new level or switching dark mode
// on or off makes a new picture.
const cardKey = () => `${state.openRound.id} v${state.openRound.version} ${levelOf(state.settings.level)} ${state.settings.dark ? 'dark' : 'light'}`;

function readyCard() {
  const card = state.screen === 'round' && state.openRound && app.querySelector('.roundcard');
  const key = card && cardKey();
  if (!card || cardPicture?.key === key) return;
  const making = { key, file: null };
  cardPicture = making;
  pictureOfCard(card).then(
    (png) => { making.file = new File([png], `${state.openRound.id}.png`, { type: 'image/png' }); },
    () => { if (cardPicture === making) cardPicture = null; }, // made again on the tap instead
  );
}

function show() {
  state.lastExport = state.settings.lastExport && log.localDate(new Date(state.settings.lastExport));
  state.toExport = state.rounds.filter((r) => !(state.settings.lastExport >= r.savedAt)).length;
  draw(app, screen(state));
  if (!state.replaced && state.screen !== 'cantOpen') noteWhatsOpen();
  const key = [...app.querySelectorAll('[data-key]')].map((el) => el.dataset.key).join();
  if (key !== shownKey) shownAt = performance.now();
  shownKey = key;
  // Only after a round is saved, never on a screen used during one (DESIGN.md section 4).
  if (state.reveal && state.screen === 'round') {
    state.reveal = false;
    reveal(app.querySelector('main.screen'));
  }
  // Home and a saved round: what's further down fades in as it's scrolled to, and again each time it comes back
  // (Miles, 12 December). A fade only, so nothing slides under a thumb; never on a screen used during a round.
  if (state.screen === 'home' || state.screen === 'round') glide(app.querySelector('main.screen'), FADING);
  readyCard();
}
// A tap finishes anything still moving at once, and then does what it was meant to.
app.addEventListener('pointerdown', () => finishMotion(), { capture: true });

let toastTimer;
function say(message) {
  state.toast = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    state.toast = '';
    show();
  }, 4000);
}

const go = (name, more = {}) => Object.assign(state, { screen: name, sheet: null, edit: null }, more);
const sheet = (name, more = {}) => { state.sheet = { name, ...more }; };

// ---------------------------------------------------------------- keeping

/** Change the round on the screen, and save it. */
function keep(changed) {
  if (state.replaced) return undefined;
  // rev counts the saves, to tell which of two copies is newer.
  const draft = { ...changed, rev: (changed.rev ?? 0) + 1, savedAt: new Date().toISOString() };
  state.draft = draft;
  state.drafts = [draft, ...state.drafts.filter((d) => d.id !== draft.id)];
  return saveDraft(draft);
}

// Rounds whose latest change hasn't been written down yet, because saving isn't working.
const unsaved = new Map();
let retry;
// Unfinished rounds being saved as finished ones right now, by id: each is over once that save has worked or failed.
const finishing = new Map();

async function saveDraft(draft) {
  // Written behind that save, it would put back what the save cleared away, and the saved round would come back as
  // unfinished. So wait for it: if it worked there's nothing left to write, and if it didn't, this is still needed.
  if (finishing.has(draft.id)) {
    await finishing.get(draft.id);
    if (!state.drafts.some((d) => d.id === draft.id)) return;
  }
  clearTimeout(retry);
  try {
    await store.saveDraft(draft);
    if (!(unsaved.get(draft.id)?.rev > draft.rev)) unsaved.delete(draft.id);
    if (!unsaved.size) state.trouble = null;
  } catch (error) {
    if (!state.drafts.some((d) => d.id === draft.id)) return; // it's been saved as a round since
    unsaved.set(draft.id, draft);
    state.trouble = error.copied
      ? "Your phone's storage isn't working properly. This round is in a backup copy for now, and the app keeps trying. Don't close it."
      : "Not saving. Your phone won't store anything, so closing the app would lose this round. The app keeps trying.";
  }
  if (unsaved.size) retry = setTimeout(saveAgain, 3000);
}

async function saveAgain() {
  if (state.replaced) return;
  for (const id of [...unsaved.keys()]) {
    // Looked at again for each one: while the last was being written, this one may have been written, saved or changed.
    // A change made since is the one to write, or this would land on top of it.
    const waiting = unsaved.get(id);
    const now = state.drafts.find((d) => d.id === id);
    if (waiting) await saveDraft(now?.rev > waiting.rev ? now : waiting);
  }
  show();
}

// Which round is on the screen. Phones close an app whenever they like, and it should come back where it was.
let onScreen = null;

function noteWhatsOpen() {
  const id = state.draft && state.screen !== 'home' ? state.draft.id : null;
  if (id === onScreen) return;
  onScreen = id;
  store.saveOnScreen(id).catch(() => {}); // it'll open on the home screen instead
}

const byDate = (a, b) => (a.date === b.date ? (a.savedAt < b.savedAt ? 1 : -1) : a.date < b.date ? 1 : -1);

/** Save a version of a round, then start it on its way to the Google Sheet. { sending } is how that went, never waited for here. */
async function keepRound(round, { finishesDraft }) {
  const saving = !finishesDraft ? store.addRound(round) : store.saveRound(round).then(() => {
    state.drafts = state.drafts.filter((d) => d.id !== round.id);
    unsaved.delete(round.id);
    if (!unsaved.size) state.trouble = null;
  });
  if (finishesDraft) finishing.set(round.id, saving.catch(() => {}).then(() => finishing.delete(round.id)));
  await saving;
  state.rounds = latest([...state.rounds, round]).sort(byDate);
  if (!state.versions.some((v) => keyOf(v) === keyOf(round))) state.versions.push(round);
  return { sending: backUp() };
}

// ---------------------------------------------------------------- the Google Sheet (google-sheet.js, SPEC.md R33)

// One send at a time. Anything saved while one is going is sent straight after it.
let backingUp = null;
let backUpAgain = false;

/**
 * Send whatever saved versions the Sheet doesn't have yet. It never holds anything up and never throws; what came of
 * it shows in Settings. asked: Send now was tapped, so it tries even after Google turned the code away.
 * Resolves to the problem, or null once everything is in.
 */
function backUp({ asked = false } = {}) {
  if (backingUp) {
    backUpAgain = true;
    return backingUp;
  }
  backingUp = (async () => {
    await new Promise((resolve) => setTimeout(resolve)); // after the screen that saved it has moved on
    let first = true;
    do {
      backUpAgain = false;
      await sendOnce(asked && first);
      first = false;
    } while (backUpAgain && !state.google.problem);
    backingUp = null;
    if (!state.replaced) show();
    return state.google.problem;
  })();
  return backingUp;
}

async function sendOnce(asked) {
  const g = state.google;
  if (!g.connection || state.replaced) return;
  if (!asked && g.problem?.kind === 'code') return; // waits for the code to be put right, or Send now
  if (!waitingOf(state.versions, g.sent).length) {
    g.problem = null;
    return;
  }
  const { connection, sent } = g;
  g.sending = true;
  show();
  try {
    const { sheet } = await sendWaiting({ connection, versions: state.versions, sent, remember: (keys) => rememberSent(keys) });
    if (g.connection !== connection) return; // disconnected meanwhile
    g.problem = null;
    if (sheet && sheet !== connection.sheet) {
      g.connection = { ...connection, sheet };
      await store.saveGoogle(g.connection).catch(() => {});
    }
  } catch (error) {
    if (g.connection === connection) g.problem = error instanceof SheetError ? { kind: error.kind, message: error.message, offline: error.offline } : { kind: 'google', message: error.message };
  } finally {
    g.sending = false;
  }
}

/** Note what the Sheet now has. If the phone can't write it down, those are just sent again later: the Sheet adds nothing twice. */
async function rememberSent(keys) {
  if (keys !== state.google.sent) return; // from before a disconnect
  state.google.at = new Date().toISOString();
  await store.saveGoogleSent({ keys: [...keys], at: state.google.at }).catch(() => {});
}

/** What to say once a version just saved has had its chance to go to the Sheet. */
function sheetWords(sentNow, problem) {
  if (sentNow) return "It's in your Google Sheet too.";
  if (!problem || (problem.kind === 'signal' && problem.offline)) return "It goes to your Google Sheet once there's a signal.";
  if (problem.kind === 'signal') return "It couldn't reach your Google Sheet yet, and keeps trying while the app is open.";
  return `It isn't in your Google Sheet yet. ${problem.message}`;
}

/** Once the Sheet has had its chance, add how it went to what was said, if the round is still on the screen. */
function afterSaving(round, sending, said) {
  if (!state.google.connection) return;
  sending.then((problem) => {
    if (state.screen !== 'round' || state.openRound?.id !== round.id) return;
    say(`${said} ${sheetWords(state.google.sent.has(keyOf(round)), problem)}`);
    show();
  });
}

/** Save one hole's usual par, yardage or shape to a course, as a new version. */
async function keepCourseHole(course, number, details) {
  const changed = withHole(course, number, details);
  return sameHoles(course, changed) ? course : keepCourse(changed);
}

/** Save a course as its next version. */
async function keepCourse(course) {
  const saved = { ...course, version: course.version + 1, savedAt: new Date().toISOString() };
  await store.saveCourse(saved);
  state.courses = latest([...state.courses, saved]);
  return saved;
}

const newTour = (from) => ({ at: 0, from, cards: tourCards({ inBrowser: state.inBrowser, moved: state.moved, first: from === 'first' }) });

/** Only a phone that has never been used: nothing saved, no round started, not already seen. A phone with rounds never sees it. */
const tourDue = () => state.settings.tourSeen !== true && ![state.rounds, state.versions, state.drafts, state.courses].some((list) => list.length);

const courseOf = ({ course, tees }) => state.courses.find((c) => c.id === courseId(course, tees)) ?? null;
const savedVersion = (id) => state.rounds.find((round) => round.id === id);

// ---------------------------------------------------------------- going to a hole

function toHole(number) {
  keep(log.goTo(state.draft, number, courseOf(state.draft)));
  go('hole', { newHole: { par: null, yards: '', straight: null } });
}

const BLANK_TAGS = {};
const tagsOf = ({ club, miss, puttMiss, penalty }) => Object.fromEntries(Object.entries({ club, miss, puttMiss, penalty }).filter(([, value]) => value));

function edit(what, index, entry, tags = BLANK_TAGS) {
  state.edit = { what, number: state.draft.at, index, entry, tags };
  state.sheet = null;
}

/** What the lie buttons and number pad are typing into. */
function typeSpot(changes) {
  if (state.edit) state.edit.entry = log.type({ entry: state.edit.entry }, changes).entry;
  else keep(log.type(state.draft, changes));
}
const typing = () => state.edit?.entry ?? state.draft.entry;

function toggleTag(key, value) {
  if (!state.edit) return keep(log.tagLast(state.draft, key, value));
  const { [key]: had, ...tags } = state.edit.tags;
  state.edit.tags = had === value ? tags : { ...tags, [key]: value };
}

// ---------------------------------------------------------------- what each tap does

const VALUES = { true: true, false: false };
/** "18" to 18, "true" to true, anything else as it is. */
const valueOf = (text) => VALUES[text] ?? (/^\d+$/.test(text) ? Number(text) : text);

// A save still being written ignores another tap on its button. Otherwise a double tap works out the same version
// twice, and the second is refused with a message that sounds as if something went wrong.
const once = (action) => {
  let busy = false;
  return async (...args) => {
    if (busy) return;
    busy = true;
    try {
      await action(...args);
    } finally {
      busy = false;
    }
  };
};

const taps = {
  home: () => go('home', { draft: null }),
  rounds: () => go('rounds'),
  handicap: () => go('handicap', { indexProblem: '' }),
  courses: () => go('courses'),
  settings: () => go('settings', { paceProblem: '' }),

  // ---- the walk-through (SPEC.md R73)
  tourOpen: () => go('tour', { tour: newTour('settings'), paceProblem: '' }),
  tourNext() {
    if (state.tour.at < state.tour.cards.length - 1) state.tour.at += 1;
    else return taps.tourSkip();
    return undefined;
  },
  tourBack() { state.tour.at = Math.max(0, state.tour.at - 1); },
  // Done and Skip are the same: once either is tapped the first time, it never comes back by itself.
  tourSkip() {
    if (state.tour.from !== 'first') return taps.settings();
    const saving = changeSettings({ tourSeen: true });
    go('home', { draft: null });
    return saving;
  },
  closeSheet: () => { state.sheet = null; },

  // ---- starting a round
  newRound() {
    const last = state.rounds[0] && courseOf(state.rounds[0]);
    const course = last ?? state.courses[0];
    go('setup', { setup: {
      course: course?.course ?? '', tees: course?.tees ?? '', typing: !course, date: log.localDate(),
      roundType: '', wind: '', ground: '', holesPlanned: 18, startingHole: 1, matchPlay: false,
    } });
  },
  pickCourse({ id }) {
    const { course, tees } = state.courses.find((c) => c.id === id);
    Object.assign(state.setup, { course, tees, typing: false });
  },
  typeCourse: () => Object.assign(state.setup, { course: '', tees: '', typing: true }),
  setupSet({ name, value }) {
    state.setup[name] = valueOf(value);
    state.sheet = null;
  },
  pickStart: () => sheet('startingHole'),
  startRound() {
    const { typing: _, ...details } = state.setup;
    const known = courseOf(details);
    const draft = log.newRound({ ...details, course: known?.course ?? details.course.trim(), tees: known?.tees ?? details.tees.trim() }, { feetPerPace: state.settings.feetPerPace, simplified: state.settings.simplified === true });
    state.draft = draft;
    protectStorage();
    toHole(draft.at);
  },
  resume({ id }) {
    state.draft = state.drafts.find((d) => d.id === id);
    if (state.draft.baseVersion) return taps.review();
    toHole(state.draft.at);
  },
  editDetails() {
    const { course, tees, date, roundType, wind, ground, holesPlanned, startingHole, matchPlay } = state.draft;
    go('setup', { setup: { course, tees, date, roundType, wind, ground, holesPlanned, startingHole, matchPlay, editing: true, typing: !courseOf(state.draft) } });
  },
  saveSetup() {
    const { typing: _, editing, ...details } = state.setup;
    keep(log.setDetails(state.draft, { ...details, course: details.course.trim(), tees: details.tees.trim() }));
    taps.review();
  },
  leaveSetup: () => taps.review(),

  // ---- finding a course online
  findCourse: ({ from }) => go('find', { find: { from, words: '', results: null, picked: null, message: '' }, found: null }),
  leaveFind() {
    if (state.find.picked) state.find.picked = null;
    else go(state.find.from);
  },
  searchCourses: () => searching(() => searchCourses(state.find.words)),
  nearMe: () => searching(async () => {
    const near = state.settings.state;
    const spot = await whereIAm();
    return coursesNear(near, spot);
  }),
  pickFound: ({ id }) => finding(async () => {
    const course = state.find.results.find((c) => c.id === id);
    const tees = await courseTees(id);
    if (!tees.length) throw new Error(`It doesn't have any tees for ${course.name}. You'll have to type that one in.`);
    return { picked: { ...course, tees } };
  }),
  pickTee({ tee: key }) {
    const tee = state.find.picked.tees.find((t) => t.key === key);
    const { rating, slope, holes } = tee;
    go('found', { found: {
      course: state.find.picked.name, tees: tee.women ? `${tee.name} (women's)` : tee.name,
      rating: String(rating ?? ''), slope: String(slope ?? ''), ratedYards: holes.length === 18 ? lengthOf(tee) : null, holes, doubts: doubts(tee), problem: '',
    } });
  },
  leaveFound: () => go('find'),
  swapNines() { state.found.holes = swapNines(state.found.holes); },
  foundHole({ hole }) {
    const { number, par, yards } = state.found.holes.find((h) => h.number === Number(hole));
    sheet('changeHole', { number, par, yards: String(yards), straight: null, found: true });
  },
  saveFound: once(async () => {
    const { course, tees, ratedYards, holes } = state.found;
    const { rating, slope, problem } = readRating(state.found.rating, state.found.slope);
    const id = courseId(course, tees);
    state.found.problem = !id ? 'Give the course a name.' : problem ?? '';
    if (state.found.problem) return;
    const had = state.courses.find((c) => c.id === id);
    const known = had ?? blankCourse(course, tees);
    const saved = await keepCourse(mergeCourse(known, { course: known.course, tees: known.tees, rating, slope, ratedYards, holes }));
    if (state.find.from === 'setup') {
      Object.assign(state.setup, { course: saved.course, tees: saved.tees, typing: false });
      go('setup');
    } else go('course', { openCourse: saved });
    say(had ? 'Course updated.' : 'Course saved.');
  }),

  // ---- a hole that isn't saved yet
  newHoleSet({ name, value }) { state.newHole[name] = valueOf(value); },
  async saveHole() {
    const { par, yards, straight } = state.newHole;
    const details = { par, yards: Number(yards), straight: par === 3 ? null : straight };
    keep(log.setHole(state.draft, state.draft.at, details));
    const course = courseOf(state.draft) ?? blankCourse(state.draft.course, state.draft.tees);
    await keepCourseHole(course, state.draft.at, details);
  },
  async setStraight({ value }) {
    const straight = valueOf(value);
    keep(log.setHole(state.draft, state.draft.at, { straight }));
    const course = courseOf(state.draft);
    if (course) await keepCourseHole(course, state.draft.at, { straight });
  },
  changeHole() {
    const hole = log.currentHole(state.draft);
    sheet('changeHole', { number: hole.number, par: hole.par, yards: String(hole.yards ?? ''), straight: hole.straight });
  },
  sheetSet({ name, value }) { state.sheet[name] = valueOf(value); },
  async saveHoleChange() {
    const { number, par, yards, straight, course, found } = state.sheet;
    state.sheet = null;
    if (found) {
      state.found.holes = state.found.holes.map((h) => (h.number === number ? { ...h, par, yards: Number(yards) } : h));
      return undefined;
    }
    if (!course) return keep(log.setHole(state.draft, number, { par, yards: Number(yards) }));
    state.openCourse = await keepCourseHole(state.openCourse, number, { par, yards: Number(yards), straight: par === 3 ? null : straight });
  },

  // ---- playing it
  // The club for the shot about to be played, from the tee or from the spot being typed: it goes on that shot.
  club({ value }) { keep(log.chooseClub(state.draft, state.draft.entry.club === value ? '' : value)); },
  teeOff: () => keep(log.teeOff(state.draft)),
  lie({ lie }) {
    const entry = typing();
    const thick = !state.draft.simplified && lie === 'rough' && entry.lie === 'rough' ? !entry.thick : false;
    typeSpot({ lie, thick });
  },
  key({ keyPressed }) {
    if (state.sheet) state.sheet.yards = log.pressKey(state.sheet.yards, keyPressed, 'tee');
    else if (!state.edit && log.phaseOf(log.currentHole(state.draft)) === 'setup') state.newHole.yards = log.pressKey(state.newHole.yards, keyPressed, 'tee');
    else typeSpot({ typed: log.pressKey(typing().feet ? '' : typing().typed, keyPressed, typing().lie) }); // a key starts again after a feet button
  },
  feet: ({ value }) => typeSpot({ lie: 'green', typed: value, feet: true }),
  miss: ({ value }) => toggleTag('miss', value),
  puttMiss: ({ value }) => toggleTag('puttMiss', value),
  // played: the club of the shot just played (a re-tee, a shot played again, or a drive not tagged on the tee).
  // Otherwise it's the club for the shot about to be played.
  clubs: ({ played }) => sheet('clubs', { played: played === 'true' }),
  pickClub({ value }) {
    const played = state.sheet?.played;
    state.sheet = null;
    if (!value) return;
    if (state.edit) state.edit.tags = { ...state.edit.tags, club: value };
    else if (!played) keep(log.chooseClub(state.draft, value));
    else if (log.currentHole(state.draft).shots.at(-1).club !== value) keep(log.tagLast(state.draft, 'club', value));
  },
  next: () => keep(log.next(state.draft)),
  holed: () => keep(log.holed(state.draft)),
  penalties: () => sheet('penalties'),
  otherPenalty: () => sheet('otherPenalty'),
  penalty({ type, strokes, again, upcoming }) {
    const options = { upcoming: upcoming === 'true' };
    if (strokes) options.strokes = Number(strokes);
    if (again) options.again = true;
    const swings = log.currentHole(state.draft).shots.length;
    keep(log.penalty(state.draft, type, options));
    state.sheet = null;
    // A shot played again from the same spot is a swing of its own, logged before it's hit, so its club is asked now.
    // Only when this penalty added it: a later penalty on that shot doesn't ask again.
    const hole = log.currentHole(state.draft);
    if (!state.draft.simplified && hole.shots.length > swings && log.asksClub(hole.shots.at(-1), hole.par, state.settings.clubEveryShot)) sheet('clubs', { played: true });
  },
  conceding: () => sheet('conceding'),
  concede({ notplayed }) {
    keep(log.concede(state.draft, { notPlayed: notplayed === 'true' }));
    state.sheet = null;
  },
  asksScore: () => sheet('asksScore'),
  markUnknown({ score }) {
    keep(log.markUnknown(state.draft, Number(score)));
    state.sheet = null;
  },
  // The round so far, from the score at the top of a hole. Leaving it goes back to the hole, just as it was.
  soFar() {
    if (log.showsSoFar(state.draft, state.settings)) go('soFar');
  },
  leaveSoFar: () => go('hole'),
  undo() {
    const words = log.undoWords(state.draft); // before undoing, while it still knows which hole is on the screen
    keep(log.undo(state.draft));
    go('hole');
    if (words) say(words);
  },

  // ---- a finished hole, and changing one
  menu: () => sheet('menu'),
  card: () => sheet('card'),
  goToHole: ({ hole }) => toHole(Number(hole)),
  nextHole: () => toHole(log.nextHoleNumber(state.draft)),
  reopen: () => keep(log.reopen(state.draft, state.draft.at)),
  editShot({ index }) {
    const shot = log.currentHole(state.draft).shots[index];
    edit('shot', Number(index), log.entryFrom(shot, state.draft), tagsOf(shot));
  },
  editFinish: () => edit('finish', null, log.entryFrom(log.currentHole(state.draft).finish, state.draft)),
  insertBefore: () => edit('insert', state.edit.index, log.BLANK_ENTRY),
  insertAfter: () => edit('insert', state.edit.index + 1, log.BLANK_ENTRY),
  editPenalty: () => sheet('editPenalty'),
  setPenalty({ value }) {
    const { penalty: _, ...tags } = state.edit.tags;
    const [type, strokes] = value.split('-');
    state.edit.tags = value === 'none' ? tags : { ...tags, penalty: { type, strokes: Number(strokes) } };
    state.sheet = null;
  },
  saveEdit() {
    const { what, number, index, entry, tags } = state.edit;
    const spot = log.spotFrom(entry, state.draft);
    if (what === 'finish') keep(log.editFinish(state.draft, number, spot));
    else keep({ shot: log.editShot, insert: log.insertShot }[what](state.draft, number, index, { ...spot, ...tags }));
    state.edit = null;
  },
  removeShot() {
    const { number, index } = state.edit;
    keep(log.removeShot(state.draft, number, index));
    state.edit = null;
    say('Taken out. Undo puts it back.');
  },
  cancelEdit: () => { state.edit = null; },

  // ---- finishing a round
  review() {
    const asked = [['roundType', ROUND_TYPES], ['wind', WINDS], ['ground', GROUNDS]].filter(([key, names]) => !names[state.draft[key]]).map(([key]) => key);
    go('review', { asked });
  },
  tagRound({ name, value }) { keep(log.setDetails(state.draft, { [name]: value })); },
  leaveReview() {
    if (!state.draft.baseVersion) return toHole(state.draft.at);
    taps.home();
  },
  saveRound: once(async () => {
    const before = savedVersion(state.draft.id);
    const logged = log.toRound(state.draft);
    const round = { ...rated(before, logged), warnings: findWarnings(logged), version: (before?.version ?? 0) + 1, savedAt: new Date().toISOString() };
    scoreRound(round); // C6: throws instead of saving if strokes gained doesn't add up
    const { sending } = await keepRound(round, { finishesDraft: true });
    go('round', { draft: null, openRound: round, reveal: true });
    say('Saved.');
    afterSaving(round, sending, 'Saved.');
  }),
  askDiscard: () => sheet('askDiscard'),
  async discard() {
    await keep({ ...state.draft, discarded: new Date().toISOString() });
    taps.home();
  },
  restoreDraft({ id }) {
    const { discarded, ...draft } = state.drafts.find((d) => d.id === id);
    keep(draft);
    taps.home();
  },

  // ---- saved rounds
  openRound: ({ id }) => go('round', { openRound: savedVersion(id) }),
  editRound() {
    const { id } = state.openRound;
    const unfinished = state.drafts.find((d) => d.id === id && !d.discarded);
    keep(unfinished ?? log.fromRound(state.openRound));
    taps.review();
  },
  askRemove: () => sheet('askRemove'),
  removeRound: () => setArchived(true),
  restoreRound: () => setArchived(false),

  // ---- the Google Sheet
  async connectSheet() {
    const g = state.google;
    const { connection, problem } = readConnection(g.form.address, g.form.code);
    g.form.problem = problem ?? '';
    if (problem) return;
    g.checking = true;
    show();
    let checked = null;
    let offline = false;
    try {
      checked = await post(connection, { check: true });
    } catch (error) {
      // With no answer it's kept, and checked by the first send. Anything else means it wouldn't work: not kept.
      if (!(error instanceof SheetError && error.kind === 'signal')) {
        g.form.problem = error.message;
        return;
      }
      ({ offline } = error);
    } finally {
      g.checking = false;
    }
    const kept = { ...connection, sheet: checked?.sheet ?? '', connectedAt: new Date().toISOString() };
    await store.saveGoogle(kept);
    // Everything on the phone goes, even what an earlier connection sent: the Sheet adds nothing it already has.
    await store.saveGoogleSent({ keys: [], at: null });
    Object.assign(g, { connection: kept, sent: new Set(), at: null, problem: null, form: { address: '', code: '', problem: '' } });
    say(checked ? `Connected to ${checked.sheet}.` : offline ? "Kept. There's no signal now, so the connection is checked once there is."
      : "Kept, but your Google Sheet didn't answer. It keeps trying while the app is open.");
    backUp();
  },
  sendSheet: () => backUp({ asked: true }),
  askDisconnect: () => sheet('disconnectSheet'),
  async disconnectSheet() {
    state.sheet = null;
    await store.saveGoogle(null);
    await store.saveGoogleSent({ keys: [], at: null });
    Object.assign(state.google, { connection: null, sent: new Set(), at: null, problem: null });
    say("Disconnected. What's in the Sheet stays there.");
  },

  // ---- courses and settings
  openCourse: ({ id }) => go('course', { openCourse: state.courses.find((c) => c.id === id) }),
  courseHole({ hole }) {
    const number = Number(hole);
    const known = state.openCourse.holes.find((h) => h.number === number);
    sheet('changeHole', { number, par: known?.par ?? null, yards: String(known?.yards ?? ''), straight: known?.straight ?? null, course: true });
  },
  askRating: () => sheet('rating', { rating: String(state.openCourse.rating ?? ''), slope: String(state.openCourse.slope ?? ''), problem: '' }),
  async saveRating() {
    const { rating, slope, problem } = readRating(state.sheet.rating, state.sheet.slope);
    if (problem) {
      state.sheet.problem = problem;
      return;
    }
    const { rating: _, slope: __, ...rest } = state.openCourse;
    state.sheet = null;
    state.openCourse = await keepCourse({ ...rest, ...(rating && { rating, slope }) });
  },
  setSetting: ({ name, value }) => changeSettings({ [name]: valueOf(value) }),

  // ---- the app itself
  useUpdate: () => useUpdate(),
  startAgain: () => location.reload(),

  // ---- the round card, through the share sheet: Save Image puts it in Photos
  async shareCard() {
    // Nearly always ready (readyCard), so nothing is waited for between the tap and the share sheet.
    const ready = cardPicture?.key === cardKey() && cardPicture.file;
    const file = ready || new File([await pictureOfCard(app.querySelector('.roundcard'))], `${state.openRound.id}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch (error) {
        if (error.name !== 'AbortError') throw error; // closed without saving it
      }
      return;
    }
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  },

  // ---- moving to the new address, from the old one only
  moving: () => sheet('moving'),

  // ---- exporting
  exportAll: async () => exportFile(await store.load(), exportName()),
  exportRound: async () => exportFile(onlyRound(await store.load(), state.openRound.id), `${state.openRound.id}.json`, { all: false }),
};

/** A round ready to save, with the rating and slope it was played at. Editing one later doesn't change those, unless it was really played somewhere else. */
function rated(before, logged) {
  const { rating, slope, ratedYards, ...rest } = before ?? {};
  const sameCourse = before && courseOfRound(before, [logged]);
  return { ...rest, ...logged, ...(sameCourse && rating ? ratingToKeep(before) : ratingToKeep(courseOf(logged))) };
}

/** Ask the course list something. What it says, or why it couldn't, goes on the screen. */
async function finding(doing) {
  const { find } = state;
  Object.assign(find, { message: '', busy: true });
  try {
    Object.assign(find, await doing());
  } catch (error) {
    find.message = error.message;
  } finally {
    find.busy = false;
  }
}
const searching = (doing) => finding(async () => {
  Object.assign(state.find, { results: null, picked: null });
  return { results: await doing() };
});

/** Where the phone is. Only ever used on the phone, to sort a list. */
function whereIAm() {
  if (!state.settings.state) throw new Error('Pick your state first.');
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This phone can't say where it is. Search by name instead."));
    navigator.geolocation.getCurrentPosition(({ coords }) => resolve(coords),
      () => reject(new Error("The app isn't allowed to see where you are. Search by name instead.")), { timeout: 15_000, maximumAge: 600_000 });
  });
}

const setArchived = once(async (archived) => {
  const round = { ...state.openRound, archived, version: state.openRound.version + 1, savedAt: new Date().toISOString() };
  const { sending } = await keepRound(round, { finishesDraft: false });
  go('round', { openRound: round });
  // An unfinished edit now follows the version just saved.
  const edit = state.drafts.find((d) => d.id === round.id);
  if (edit) {
    await keep({ ...edit, baseVersion: round.version });
    state.draft = null;
  }
  const said = archived ? 'Removed from your stats.' : 'Back in your stats.';
  say(said);
  afterSaving(round, sending, said);
});

function changeSettings(changes) {
  state.settings = { ...state.settings, ...changes };
  if ('dark' in changes) showLook();
  return store.saveSettings(state.settings);
}

// Dark mode: a switch in Settings, off unless Miles turns it on, whatever the iPhone is set to (SPEC.md section 7).
// logger/index.html reads the note before anything is drawn, so the app opens in the right colour with no white flash;
// the setting, read a moment later, has the last word.
const LOOK_NOTE = 'strokes-gained-look';
const STRIP = { dark: '#08090a', light: '#f3f5f0' }; // the theme colour: the strip at the very top
function showLook() {
  const look = state.settings.dark === true ? 'dark' : 'light';
  if (look === 'dark') document.documentElement.dataset.mode = 'dark';
  else delete document.documentElement.dataset.mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', STRIP[look]);
  // Kept only while it's dark, so with dark mode off the app keeps nothing new on the phone.
  try {
    if (look === 'dark') localStorage.setItem(LOOK_NOTE, 'dark');
    else localStorage.removeItem(LOOK_NOTE);
  } catch {
    // Private browsing can refuse it. The app still opens in the right colour, a moment later.
  }
}

// ---------------------------------------------------------------- export and import

async function exportFile(kept, name, { all = true } = {}) {
  const file = new File([makeExport(kept)], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name === 'AbortError') return; // closed without sending it
      throw error;
    }
  } else {
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }
  if (all) await changeSettings({ lastExport: new Date().toISOString() });
}

async function importFile(file) {
  const text = await file.text();
  const before = await store.load();
  const found = readExport(text, before);
  // Settings first: if the rounds couldn't be written down, bringing the file in again still finds these done.
  const settings = settingsFrom(text, before);
  if (Object.keys(settings).length) await changeSettings(settings);
  await store.bringIn(found);
  await load();
  backUp(); // rounds brought in go to the Sheet too
  // Rounds thrown away before they were saved come over too, but there's nothing to say about them.
  const count = (n, word) => n > 0 && `${n} ${word}${n === 1 ? '' : 's'}`;
  const added = [count(latest(found.rounds).length, 'round'), count(latest(found.courses).length, 'course'), count(found.drafts.filter((draft) => !draft.discarded).length, 'unfinished round')].filter(Boolean);
  const clashed = found.clashed.map((c) => (c.kind === 'course' ? `${c.course}, ${c.tees} tees` : `the round at ${c.course || 'a course with no name'} on ${prettyDate(c.date)}`));
  const left = clashed.length ? ` Changed both here and on your computer, so the file's changes to ${clashed.join('; ')} weren't brought in, and the copy here still counts.`
    : found.clashes ? ` ${found.clashes} differed from what's here, so ${found.clashes === 1 ? 'it was' : 'they were'} left alone.` : '';
  const alsoSettings = Object.keys(settings).length ? (added.length ? ' Your settings came too.' : 'Brought in your settings.') : '';
  say(`${added.length ? `Brought in ${added.join(', ')}.` : alsoSettings ? '' : 'Nothing new in that file.'}${alsoSettings}${left}`);
}

// ---------------------------------------------------------------- boxes that are typed in

const boxes = {
  course: (value) => { state.setup.course = value; },
  tees: (value) => { state.setup.tees = value; },
  date: (value) => { state.setup.date = value; },
  findWords: (value) => { state.find.words = value; },
  state: (value) => changeSettings({ state: value }),
  foundCourse: (value) => { state.found.course = value; },
  foundTees: (value) => { state.found.tees = value; },
  foundRating: (value) => { state.found.rating = value; },
  foundSlope: (value) => { state.found.slope = value; },
  rating: (value) => { state.sheet.rating = value; },
  slope: (value) => { state.sheet.slope = value; },
  sheetAddress: (value) => { state.google.form.address = value; },
  sheetCode: (value) => { state.google.form.code = value; },
  // Like the pace: kept only once the box is left, so the +2 on the way to +2.1 is never saved by itself. A complaint
  // waits for the box to be left too, but goes as soon as what's typed reads as an index.
  officialIndex(value) {
    if (readIndex(value) !== undefined) state.indexProblem = '';
  },
  note: (value) => keep(log.setDetails(state.draft, { note: value })),
  // Checked as it's typed, kept only once the box is left (see 'change' below), so a number on its way to another,
  // like the 2 in 2.95, is never saved by itself.
  feetPerPace(value) {
    state.paceProblem = paceFits(value) ? '' : paceProblem();
  },
};

const paceFits = (value) => value.trim() !== '' && Number(value) >= PACE_RANGE[0] && Number(value) <= PACE_RANGE[1];
const paceProblem = () => `Feet in one pace is between ${PACE_RANGE[0]} and ${PACE_RANGE[1]}, so it's still ${state.settings.feetPerPace}. Nothing was changed.`;

const indexProblem = () => `An index is a number like 14.2 or +1.3${state.settings.officialIndex ? `, so it's still ${state.settings.officialIndex}` : ''}. Nothing was changed.`;

function keepIndex(value) {
  if (readIndex(value) === undefined) {
    state.indexProblem = indexProblem();
    return undefined;
  }
  state.indexProblem = '';
  return changeSettings({ officialIndex: value.trim() });
}

function keepPace(value) {
  if (!paceFits(value)) {
    state.paceProblem = paceProblem();
    return undefined;
  }
  state.paceProblem = '';
  return changeSettings({ feetPerPace: Number(value) });
}

// ---------------------------------------------------------------- listening

let unfinished = 0;

/** Do something, show what came of it, and never fail silently. */
async function attempt(action) {
  unfinished += 1;
  app.setAttribute('aria-busy', 'true');
  try {
    const result = action();
    show();
    if (result instanceof Promise) {
      await result;
      show();
    }
  } catch (error) {
    say(error.message);
    show();
  } finally {
    unfinished -= 1;
    if (!unfinished) app.removeAttribute('aria-busy');
  }
}

app.addEventListener('click', (event) => {
  const target = event.target.closest('[data-do]');
  if (!target || target.disabled || performance.now() - shownAt < SETTLE) return;
  if (finishing.size) return; // a round is being saved as it stands: nothing changes it, or leaves it, until that's over
  state.toast = '';
  attempt(() => taps[target.dataset.do](target.dataset));
});

app.addEventListener('input', (event) => {
  const box = event.target.dataset.in;
  if (boxes[box]) attempt(() => boxes[box](event.target.value));
});

// Return on the keyboard presses the button that goes with the box.
app.addEventListener('keydown', (event) => {
  const does = event.target.dataset?.enter;
  if (event.key !== 'Enter' || !does) return;
  event.target.blur();
  attempt(() => taps[does]({}));
});

app.addEventListener('change', (event) => {
  if (event.target.dataset.in === 'feetPerPace') return attempt(() => keepPace(event.target.value));
  if (event.target.dataset.in === 'officialIndex') return attempt(() => keepIndex(event.target.value));
  if (event.target.dataset.in !== 'import' || !event.target.files.length) return;
  const [file] = event.target.files;
  attempt(() => importFile(file));
});

async function load() {
  const kept = await store.load();
  onScreen = kept.onScreen;
  Object.assign(state, { settings: kept.settings, drafts: kept.drafts, rounds: latest(kept.rounds).sort(byDate), courses: latest(kept.courses), versions: kept.rounds });
  Object.assign(state.google, { connection: kept.google, sent: new Set(kept.googleSent.keys), at: kept.googleSent.at });
  showLook();
}

/** Get everything that's been kept, and carry on from where the app was closed. */
async function start() {
  try {
    await takeOver(() => {
      state.replaced = true;
      go('elsewhere');
      show();
    });
    await load();
  } catch (error) {
    go('cantOpen', { why: error.message });
    return show();
  }
  const id = onScreen;
  if (state.drafts.some((draft) => draft.id === id && !draft.discarded)) taps.resume({ id });
  else if (tourDue()) go('tour', { tour: newTour('first') });
  show();
  copyApp((offline) => {
    state.offline = offline;
    show();
  });
  backUp();
}

// Anything waiting goes as soon as it can: when the signal comes back, when the app comes back to the front, and every
// minute while it's open. A phone doesn't let a closed app send anything, so that waits for the app to be opened.
addEventListener('online', () => backUp());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) backUp();
});
setInterval(() => {
  if (!document.hidden && state.google.connection && waitingOf(state.versions, state.google.sent).length) backUp();
}, 60_000);

start();
