// Every screen, as markup. A screen is worked out from the app's state and nothing else; taps are handled in app.js,
// which finds out what was tapped from data-do. SPEC.md section 7.

import { CREDIT, lengthOf, STATES } from '../engine/find-course.js';
import { courseHandicap, courseOfRound, FEWEST, handicap as workOut, indexText, readIndex, strokesText } from '../engine/handicap.js';
import {
  CATEGORIES, FEET_LIES, findProblems, findWarnings, holeNames, IdentityError, isEstimate, LEVELS, levelOf, MISSES, PENALTIES, plannedHoles,
  recoveryReviewList, scoreRound, versus, whoIs, whyNotEligible,
} from '../engine/index.js';
import { openBook, perRound, roundStory } from '../engine/stats.js';
import { roundCard, storyLine } from '../shared/draw.js';
import { cardColours } from './card.js';
import * as icons from './icons.js';
import { arrow } from './icons.js';
import {
  canHaveMiss, checksFor, currentHole, entryIsFullSwing, entrySpot, holesLeftOut, isFullSwing, isStarted, localDate, nextHoleNumber, phaseOf,
  progress, runningScore, scoreIfHoled, scoreOf, showsSoFar, spotFrom, strokeJustPlayed, strokesSoFar, toRound,
} from './round.js';
import { courseId } from './courses.js';
import { waitingOf } from './google-sheet.js';
import { isAndroid } from './offline.js';
import { html } from './ui.js';
import {
  ALL_CLUBS, capital, CLUB_NAMES, distanceOf, gain, gainClass, GROUNDS, LIE_NAMES, longDate, PENALTY_NAMES, plural, prettyDate, REPORT,
  ROUND_TYPES, scoreName, SOURCES, spotName, statsSite, toPar, WINDS,
} from './words.js';

/**
 * The screens in the site's new look (logger/look.css). The ones used to set up or play a round keep their own. A panel
 * that slides up takes the look of the screen it's over, so it needs no list of its own. Finding a course opens from
 * Courses and from a new round, so it's listed with where it was opened from.
 */
const PAPER = new Set(['home', 'round', 'rounds', 'courses', 'course', 'handicap', 'settings', 'tour', 'find from courses', 'found from courses']);
const onPaper = ({ screen: name, find: f }) => PAPER.has(name === 'find' || name === 'found' ? `${name} from ${f.from}` : name);

/** What to show. key tells one screen from the next, so moving between them starts at the top with fresh buttons. */
export function screen(state) {
  const page = SCREENS[state.screen](state);
  const paper = onPaper(state) ? ' paper' : '';
  const key = state.screen === 'hole' && !state.edit ? `hole-${state.draft.at}-${phaseShown(state.draft)}` : state.screen === 'tour' ? `tour-${state.tour.at}` : state.screen;
  return html`
    ${state.trouble && html`<p class="trouble" role="alert">${state.trouble}</p>`}
    <main class="screen ${page.kind ?? 'scroll'}${paper}" data-key="${key}">${page.body}</main>
    ${state.sheet && html`<div class="shade" data-do="closeSheet"></div><section class="sheet${paper}" role="dialog" aria-modal="true" data-key="sheet-${state.sheet.name}">${SHEETS[state.sheet.name](state)}</section>`}
    ${state.toast && html`<p class="toast" role="status">${state.toast}</p>`}`;
}

// ---------------------------------------------------------------- pieces

const button = (does, label, { kind = '', disabled = false, data = {} } = {}) =>
  html`<button class="${kind}" data-do="${does}" ${attributes(data)} ${disabled && html`disabled`}>${label}</button>`;

const attributes = (data) => Object.entries(data).map(([key, value]) => html`data-${key}="${String(value)}" `);

/** A row of choices where one is picked. */
const choices = (does, options, picked, data = {}) => html`<div class="choices">${(Array.isArray(options) ? options : Object.entries(options)).map(([value, label]) =>
  html`<button data-do="${does}" data-value="${value}" ${attributes(data)} aria-pressed="${String(String(picked) === value)}">${label}</button>`)}</div>`;

const bar = (title, { back = 'home', right = '' } = {}) => html`<header class="bar">
  ${back && html`<button class="plain" data-do="${back}" aria-label="Back">${icons.BACK}</button>`}<h1>${title}</h1>${right}</header>`;

const heading = (title, small = '') => html`<h2>${title}${small && html`<small>${small}</small>`}</h2>`;

// ---------------------------------------------------------------- the level strokes gained is measured against

// A setting, never part of a round (SPEC.md section 12): any round can be seen against any level. The Tour until one is picked.
const levelIn = (settings) => levelOf(settings?.level);
// In order, the Tour first: a list, since an object would put the number-like keys first.
const LEVEL_CHOICES = LEVELS.map((key) => [key, !isEstimate(key) ? "PGA Tour" : key === "0" ? "Scratch" : key]);
/** Under a screen's title: "vs PGA Tour", "vs 10 handicap (estimate)". */
const versusLine = (level) => html`<p class="versus">${versus(level)}</p>`;
const againstWho = (level) => (isEstimate(level) ? `against ${whoIs(level)} (estimate)` : 'against the PGA Tour');
const levelSection = (settings) => html`<section>${heading('Strokes gained against', 'Only a setting: rounds are saved the same either way')}<div class="levels">${choices('setSetting', LEVEL_CHOICES, levelIn(settings), { name: 'level' })}</div>
  <p class="hint">Scratch to 20 are estimates, built from published averages for each handicap. The PGA Tour is the published table.</p></section>`;

/** A score the way a card shows it: circled under par, squared over. */
const mark = (score, par) => html`<b class="mark ${score === null ? '' : { '-2': 'eagle', '-1': 'birdie', 0: '', 1: 'bogey', 2: 'double' }[Math.max(-2, Math.min(2, score - par))]}">${score ?? '–'}</b>`;

const gained = (n) => html`<b class="sg ${gainClass(n)}">${gain(n)}</b>`;

// ---------------------------------------------------------------- 1. home

// The last 10 full rounds, worked out by the engine (SPEC.md R29) once for each set of rounds, not on every tap.
let tenOf = null;
let tenAt = null;
let ten = null;
function lastTen(rounds, level) {
  if (rounds !== tenOf || level !== tenAt) {
    tenOf = rounds;
    tenAt = level;
    try {
      ten = perRound(openBook(rounds, { level }));
    } catch (error) {
      ten = { error, rounds: 0 };
    }
  }
  return ten;
}

/** A part of the game's strokes gained as a bar either side of a middle line, and the number. */
function categoryBars(rows, note) {
  const widest = Math.max(1, ...rows.map((r) => Math.abs(r.value)));
  return html`<section class="bars">${rows.map((r) => {
    const width = (Math.abs(r.value) / widest) * 98;
    return html`<div class="${r.key}"><p><i></i>${r.name}<small>${r.small}</small>${gained(r.value)}</p>
      <svg viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true"><path class="zero" d="M100 0V10"/><rect class="${gainClass(r.value)}" data-grow="${r.value < 0 ? 'left' : 'right'}" x="${(r.value < 0 ? 100 - width : 100).toFixed(1)}" y="1" width="${width.toFixed(1)}" height="8" rx="2"/></svg></div>`;
  })}<p class="hint">${note}</p></section>`;
}

function home({ drafts, rounds, courses, settings: s, lastExport, toExport, inBrowser, moved, offline, google, versions }) {
  const open = drafts.filter((draft) => !draft.discarded);
  const recent = rounds.filter((round) => !round.archived).slice(0, 3);
  const level = levelIn(s);
  const form = lastTen(rounds, level);
  return { body: html`
    <header class="band on-band home"><h1>Strokes gained</h1>${versusLine(level)}
      ${form.rounds > 0 ? html`<p class="headline"><b class="sg" data-count="${form.total}" data-kind="gain">${gain(form.total)}</b><small>strokes gained a round, ${form.rounds === 1 ? 'your last full round' : `your last ${form.rounds} full rounds`}</small></p>`
        : !form.error && html`<p class="headline"><small>Once you've saved a full 18-hole round, your strokes gained a round shows here.</small></p>`}</header>
    ${form.error && alarm(form.error, `Your saved rounds are safe and unchanged. ${REPORT}`)}
    ${inBrowser && !moved && html`<section class="note">${heading('Put this on your home screen first')}<p>${homeScreenSteps()} Rounds logged here in the browser won't show up in the app on your home screen.</p></section>`}
    ${offline?.update && html`<button class="row" data-do="useUpdate"><span class="grow"><b>Update ready</b><small>Tap to use it now, or it'll be used next time you open the app</small></span>${icons.GO}</button>`}
    ${open.map((draft) => resumeCard(draft))}
    ${moved && html`<section><button class="row" data-do="moving"><span class="grow"><b>The app has moved to ${moved.app}</b><small>${hasAny({ drafts, rounds, courses }) ? 'Your rounds here are safe. Tap to see how to bring them over.' : 'Tap to see how to open it there.'}</small></span>${icons.GO}</button></section>`}
    ${button('newRound', 'Start a round', { kind: 'big primary' })}
    ${form.rounds > 0 && html`<section>${heading('By part of the game', `Strokes gained a round, ${againstWho(level)}`)}
      ${categoryBars(Object.entries(CATEGORIES).map(([key, name]) => ({ key, name, value: form.byCategory[key], small: '' })), `From ${plural(form.rounds, 'full round')}.${form.rounds < 5 ? ' Early signs: a few rounds swing a lot.' : ''}`)}</section>`}
    ${recent.length ? html`<section>${heading('Latest rounds')}<div class="list">${recent.map((r) => roundRow(r, level))}</div></section>`
      : html`<p class="empty">No rounds yet. Your first one will show up here once it's saved.</p>`}
    <nav class="list">
      ${navRow('rounds', 'Rounds', rounds.length ? plural(rounds.length, 'round') : 'None yet')}
      ${navRow('courses', 'Courses', 'Yardages and ratings')}
      ${navRow('handicap', 'Handicap', handicapLine(rounds, courses, s))}
      ${navRow('settings', 'Settings', sheetNeedsALook(google, versions) ? "The Google Sheet isn't taking rounds" : 'Your pace, clubs, Google Sheet', sheetNeedsALook(google, versions))}
      ${navRow('exportAll', 'Export', toExport ? `${plural(toExport, 'round')} not exported yet` : lastExport ? `Last done ${prettyDate(lastExport.slice(0, 10))}` : 'Send yourself a copy', toExport > 0)}
    </nav>
    ${rounds.length > 0 && html`<p class="hint">More stats on a computer: tap Export, send the file to your computer, and open <b class="site">${statsSite()}</b> there.</p>`}` };
}

/** Whether there's anything of a golfer's on this phone to bring over. */
const hasAny = ({ drafts, rounds, courses }) => [drafts.filter((draft) => !draft.discarded), rounds, courses].some((list) => list.length > 0);

const navRow = (does, label, small, alert = false) =>
  html`<button class="row" data-do="${does}"><span class="grow"><b>${label}</b><small class="${alert ? 'alert' : ''}">${small}</small></span>${icons.GO}</button>`;

function resumeCard(draft) {
  const score = runningScore(draft);
  const editing = draft.baseVersion > 0;
  return html`<button class="resume" data-do="resume" data-id="${draft.id}">
    <span class="grow"><small>${editing ? 'Editing a saved round' : 'Resume'}</small><b>${draft.course || 'Round'}</b>
    <small>${prettyDate(draft.date)}${score.holes > 0 && html`, ${toPar(score.toPar)} after ${plural(score.holes, 'hole')}`}</small></span>
    ${!editing && html`<span class="badge">${draft.at}</span>`}${icons.GO}</button>`;
}

/** The small mark on a round logged in Simplified mode (Miles picked it, 18 December 2026). The round's page says what it means. */
const SIMPLIFIED = html`<i class="sign" role="img" aria-label="Simplified">S</i>`;

function roundRow(round, level) {
  const result = tryScore(round, level).result;
  return html`<button class="row" data-do="openRound" data-id="${round.id}">
    <span class="grow"><b>${round.course || 'Round'}</b><small>${prettyDate(round.date)}${round.tees && `, ${round.tees}`}${round.holesPlanned !== 18 && `, ${round.holesPlanned} holes`}${round.simplified && html` ${SIMPLIFIED}`}</small></span>
    ${result && html`<span class="figure"><b>${result.score}</b><small>${toPar(result.score - result.par)}</small></span>
    <span class="figure">${gained(result.strokesGained)}<small>gained</small></span>`}</button>`;
}

// ---------------------------------------------------------------- 2. round setup

function setup({ setup: s, courses, settings }) {
  const ready = s.course.trim() !== '';
  return { body: html`
    ${bar(s.editing ? 'Round details' : 'New round', { back: s.editing ? 'leaveSetup' : 'home' })}
    <section>${heading('Where are you playing?')}
      ${courses.length > 0 && html`<div class="list">${courses.map((course) => html`<button class="row pick" data-do="pickCourse" data-id="${course.id}" aria-pressed="${String(!s.typing && s.course === course.course && s.tees === course.tees)}">
        <span class="grow"><b>${course.course}</b><small>${[course.tees && `${course.tees} tees`, `${course.holes.length} of 18 holes saved`].filter(Boolean).join(', ')}</small></span></button>`)}
      ${findRow('setup')}<button class="row pick" data-do="typeCourse" aria-pressed="${String(s.typing)}"><span class="grow"><b>Another course</b></span></button></div>`}
      ${!courses.length && html`<div class="list">${findRow('setup')}</div><p class="hint">Or name it yourself, and each hole's par and yardage will be saved as you play it.</p>`}
      ${s.typing && html`<div class="pair"><label>Course<input data-in="course" value="${s.course}" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="40"></label>
      <label>Tees<input data-in="tees" value="${s.tees}" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="20"></label></div>`}
    </section>
    <section>${heading('Round')}${choices('setupSet', ROUND_TYPES, s.roundType, { name: 'roundType' })}</section>
    <section>${heading('Wind')}${choices('setupSet', WINDS, s.wind, { name: 'wind' })}</section>
    <section>${heading('Ground')}${choices('setupSet', GROUNDS, s.ground, { name: 'ground' })}</section>
    <section>${heading('Holes')}${choices('setupSet', { 18: '18 holes', 9: '9 holes' }, s.holesPlanned, { name: 'holesPlanned' })}</section>
    <section>${heading('Starting hole')}<div class="choices">
      ${[1, 10].map((n) => html`<button data-do="setupSet" data-name="startingHole" data-value="${n}" aria-pressed="${String(s.startingHole === n)}">${n}</button>`)}
      <button data-do="pickStart" aria-pressed="${String(![1, 10].includes(s.startingHole))}">${[1, 10].includes(s.startingHole) ? 'Other' : s.startingHole}</button></div></section>
    <section>${heading('Format')}${choices('setupSet', { false: 'Stroke play', true: 'Match play' }, s.matchPlay, { name: 'matchPlay' })}</section>
    <section><label>Date<input type="date" data-in="date" value="${s.date}"></label></section>
    ${!s.editing && settings.simplified === true && html`<p class="hint">Simplified mode is on, so this round asks for the lie and the distance of each shot, and a club only off the tee. You can turn it off in Settings.</p>`}
    ${levelSection(settings)}
    <footer class="dock">${s.editing ? button('saveSetup', 'Done', { kind: 'big primary', disabled: !ready })
      : button('startRound', ready ? `Start on hole ${s.startingHole}` : 'Pick a course', { kind: 'big primary', disabled: !ready })}</footer>` };
}

// ---------------------------------------------------------------- finding a course online

const findRow = (from) => html`<button class="row" data-do="findCourse" data-from="${from}"><span class="grow"><b>Find a course online</b><small>Fills in every hole, the rating and the slope</small></span>${icons.GO}</button>`;

function find({ find: f, settings: s }) {
  if (f.picked) {
    return { body: html`
      ${bar('Which tees?', { back: 'leaveFind' })}
      <p class="hint">${f.picked.name}${f.picked.place && `, ${f.picked.place}`}</p>
      <div class="list">${f.picked.tees.map((t) => html`<button class="row" data-do="pickTee" data-tee="${t.key}"><span class="grow"><b>${t.name}${t.women && " (women's)"}</b>
        <small>${[lengthOf(t) && `${lengthOf(t).toLocaleString('en-US')} yards`, t.rating && t.slope && `rated ${t.rating}, slope ${t.slope}`].filter(Boolean).join(', ') || 'Nothing else known'}</small></span>${icons.GO}</button>`)}</div>
      <p class="credit">${CREDIT}</p>` };
  }
  return { body: html`
    ${bar('Find a course', { back: 'leaveFind' })}
    <section>${heading('By name')}<input data-in="findWords" data-enter="searchCourses" value="${f.words}" aria-label="Course name" placeholder="Pinehurst No. 2" autocomplete="off" autocapitalize="words" autocorrect="off" enterkeyhint="search" maxlength="60">
      ${button('searchCourses', f.busy ? 'Looking' : 'Search', { kind: 'big primary', disabled: Boolean(f.busy) })}</section>
    ${f.message && html`<section class="note bad" role="alert"><p>${f.message}</p></section>`}
    ${f.results && (f.results.length ? html`<section>${heading(plural(f.results.length, 'course'))}<div class="list">${f.results.map((c) => html`<button class="row" data-do="pickFound" data-id="${c.id}" ${f.busy && html`disabled`}><span class="grow"><b>${c.name}</b><small>${[c.place, c.miles !== undefined && `${c.miles < 10 ? c.miles.toFixed(1) : Math.round(c.miles)} miles`].filter(Boolean).join(', ')}</small></span>${icons.GO}</button>`)}</div></section>`
      : html`<p class="empty">Nothing by that name. Try fewer words, or type the course in yourself.</p>`)}
    <section>${heading('Or near you')}<label class="select"><select data-in="state" aria-label="State"><option value="">Pick your state</option>${Object.entries(STATES).map(([code, name]) => html`<option value="${code}" ${s.state === code && html`selected`}>${name}</option>`)}</select></label>
      ${button('nearMe', f.busy ? 'Looking' : 'Courses near me', { kind: 'big', disabled: Boolean(f.busy) || !s.state })}
      <p class="hint">Where you are never leaves your phone. The app gets your state's list and works out what's close by itself.</p></section>
    <p class="credit">${CREDIT}</p>` };
}

/** What was found, to check before it's saved. */
function found({ found: f, courses }) {
  const par = f.holes.reduce((total, h) => total + h.par, 0), yards = f.holes.reduce((total, h) => total + h.yards, 0);
  const had = courseOfRound(f, courses);
  return { body: html`
    ${bar('Does this look right?', { back: 'leaveFound' })}
    ${f.doubts.length > 0 && html`<section class="note warn">${heading('Worth checking')}${f.doubts.map((d) => html`<p>${d}</p>`)}</section>`}
    <section><label>Course<input data-in="foundCourse" value="${f.course}" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="40"></label>
      <div class="trio"><label>Tees<input data-in="foundTees" value="${f.tees}" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="20"></label>
      <label>Rating<input data-in="foundRating" value="${f.rating}" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="4"></label>
      <label>Slope<input data-in="foundSlope" value="${f.slope}" inputmode="numeric" autocomplete="off" enterkeyhint="done" maxlength="3"></label></div></section>
    ${f.holes.length > 0 && html`<section>${heading(`Par ${par}, ${yards.toLocaleString('en-US')} yards`, 'Tap a hole to change it')}
      <div class="list">${f.holes.map((h) => html`<button class="row slim" data-do="foundHole" data-hole="${h.number}"><span class="badge small">${h.number}</span><span class="grow"><b>${h.yards} yards</b></span><small>Par ${h.par}</small>${icons.GO}</button>`)}</div>
      ${f.holes.length === 18 && button('swapNines', 'Swap the front and back nines', { kind: 'plain' })}</section>`}
    ${had && html`<p class="hint">You already have ${had.course}${had.tees && `, ${had.tees} tees`}. Saving updates it. Rounds you've played there don't change.</p>`}
    <footer class="dock">${f.problem && html`<p class="alert" role="alert">${f.problem}</p>`}${button('saveFound', had ? 'Update the course' : 'Save the course', { kind: 'big primary' })}</footer>` };
}

// ---------------------------------------------------------------- handicap

const officialIndex = (s) => readIndex(s.officialIndex) ?? null;

function handicapLine(rounds, courses, s) {
  const { index, scores } = workOut(rounds, courses, { official: officialIndex(s) });
  return index === null ? `${plural(FEWEST - scores, 'more round')} to go` : `${indexText(index)} estimated`;
}

function handicap({ rounds: all, courses, settings: s, indexProblem }) {
  const official = officialIndex(s);
  const { index, counts, scores, rows } = workOut(all, courses, { official });
  const known = official ?? index;
  const rated = courses.filter((c) => c.rating && c.slope && c.holes.length === 18);
  const unrated = rows.some((r) => r.why?.includes('rating'));
  return { body: html`
    ${bar('Handicap')}
    <section class="hero"><div><p class="big">${index === null ? html`${scores}<i> of ${FEWEST}</i>` : indexText(index)}</p><small>${index === null ? `rounds so far. It takes ${FEWEST}.` : 'estimated handicap index'}</small></div>
      ${official !== null && html`<div><p class="big">${indexText(official)}</p><small>official</small></div>`}</section>
    ${counts && html`<p class="hint">${counts.use === 1 ? 'Your best round' : `The best ${counts.use}`} of your last ${Math.min(scores, 20)}${counts.adjust ? `, less ${-counts.adjust} while there are only a few` : ''}.</p>`}
    ${unrated && html`<section class="note warn"><p>Some rounds can't count until their course has a rating and slope. Add them on the course's page.</p></section>`}
    <section>${heading('Your official index', 'From your golf association (GHIN in the US), like 14.2 or +1.3')}<input data-in="officialIndex" value="${s.officialIndex}" aria-label="Official index" autocomplete="off" autocapitalize="off" autocorrect="off" enterkeyhint="done" maxlength="5">${indexProblem && html`<p class="alert" role="alert">${indexProblem}</p>`}<p class="hint">Stays on this phone.</p></section>
    ${known !== null && rated.length > 0 && html`<section>${heading('Strokes you get', 'A plus means you give them')}<div class="list">${rated.map((c) => html`<div class="row"><span class="grow"><b>${c.course}</b><small>${c.tees && `${c.tees} tees`}</small></span><span class="figure"><b>${strokesText(courseHandicap(known, { ...c, par: c.holes.reduce((t, h) => t + h.par, 0) }))}</b></span></div>`)}</div></section>`}
    <section>${heading('Round by round', rows.length ? 'The filled ones count' : '')}${rows.length ? html`<div class="list">${rows.map((r) => html`<button class="row" data-do="openRound" data-id="${r.round.id}"><span class="grow"><b>${r.round.course || 'Round'}</b>
      <small>${prettyDate(r.round.date)}${r.score !== null && `, ${r.score}`}</small>${r.why ? html`<small>Doesn't count because ${r.why}</small>` : r.yardsOff !== null && html`<small>Played ${Math.abs(r.yardsOff)} yards ${r.yardsOff < 0 ? 'shorter' : 'longer'} than it's rated, so this looks a little ${r.yardsOff < 0 ? 'better' : 'worse'} than it was</small>`}</span>
      ${r.differential !== null && html`<span class="diff ${r.used && 'used'}">${indexText(r.differential)}</span>`}</button>`)}</div>` : html`<p class="empty">No rounds yet.</p>`}</section>
    <p class="hint">This is an estimate from the published rules. The official number comes from GHIN, which also adjusts for the day's conditions. Practice and nine-hole rounds are left out.</p>` };
}

// ---------------------------------------------------------------- 3, 4 and 5. a hole

const phaseShown = (draft) => phaseOf(currentHole(draft));

function hole(state) {
  if (state.edit) return editShot(state);
  return { setup: newHole, tee, play, done }[phaseShown(state.draft)](state);
}

function holeHeader(draft, settings) {
  const h = currentHole(draft);
  const score = runningScore(draft);
  const soFar = showsSoFar(draft, settings);
  // Match play: until a hole has a score, a conceded hole is all there is, so a dash stands in for the score (Miles).
  const onlyConceded = !score.holes && soFar && plannedHoles(draft).some((n) => draft.holes[n]?.outcome === 'conceded');
  const figure = html`<b>${onlyConceded ? '–' : toPar(score.toPar)}</b><small>thru ${score.holes}</small>`;
  return html`<header class="hole">
    <button class="spot" data-do="card" aria-label="Hole ${h.number}. Open the card"><span class="badge">${h.number}</span>
    <span><b>${h.par ? `Par ${h.par}` : 'New hole'}</b><small>${h.yards ? `${h.yards} yards` : 'Not saved yet'}</small></span></button>
    ${(score.holes > 0 || onlyConceded) && (soFar
    ? html`<button class="figure" data-do="soFar" aria-label="${onlyConceded ? 'No score yet' : `${toPar(score.toPar)} thru ${score.holes}`}. Open the round so far">${figure}</button>`
    : html`<span class="figure">${figure}</span>`)}
  </header>${h.par && strip(currentHole(draft))}`;
}

/** The hole as a line from the tee to the flag, with a dot where each shot was played from. */
function strip(h) {
  const dots = progress(h);
  const x = (left) => 10 + (1 - left) * 340;
  const reached = h.outcome === 'holed' ? 0 : dots.at(-1)?.left ?? 1;
  return html`<svg class="strip" viewBox="0 0 370 26" aria-hidden="true">
    <path class="line" d="M10 17H350"/><path class="played" d="M10 17H${x(reached).toFixed(1)}"/>
    <path class="pin" d="M350 18V3l11 4-11 4"/>
    ${dots.map((dot) => html`<circle class="${dot.lie}" cx="${x(dot.left).toFixed(1)}" cy="17" r="6"/>`)}</svg>`;
}

const tools = (draft, ...extra) => html`<div class="tools">
  <button data-do="undo" ${!draft.undo.length && html`disabled`}>${icons.UNDO}<span>Undo</span></button>${extra}
  <button data-do="menu">${icons.MORE}<span>More</span></button></div>`;

function newHole({ draft, newHole: typed, settings }) {
  const ready = typed.par && Number(typed.yards) > 0;
  return { kind: 'fixed', body: html`
    ${holeHeader(draft, settings)}
    <p class="ask"><b>First time on this hole</b><small>Saved for next time</small></p>
    <div class="block"><h2>Par</h2>${choices('newHoleSet', { 3: '3', 4: '4', 5: '5' }, typed.par, { name: 'par' })}</div>
    <div class="block">${typed.par === 3 || draft.simplified ? '' : html`<h2>Straight hole?</h2>${choices('newHoleSet', { true: 'Straight', false: 'Dogleg' }, typed.straight, { name: 'straight' })}`}</div>
    ${readout(typed.yards, 'yards from your tees')}
    ${keypad({ lie: 'tee' })}
    <div class="acts">${button('saveHole', ready ? 'Save the hole' : typed.par ? 'How long is it?' : 'What par is it?', { kind: 'go', disabled: !ready })}</div>
    ${tools(draft)}` };
}

function tee({ draft, settings }) {
  const h = currentHole(draft);
  const club = draft.entry.club ?? '';
  return { kind: 'fixed tee', body: html`
    ${holeHeader(draft, settings)}
    <button class="teebox art" data-do="changeHole">${holeArt(h)}<span><b>${h.yards}</b>yards<small>Tap if the tee<br>has moved</small></span></button>
    ${h.par >= 4 && h.straight === null && !draft.simplified && html`<div class="block"><h2>Is it a straight hole?</h2>${choices('setStraight', { true: 'Straight', false: 'Dogleg' }, null)}</div>`}
    ${h.par >= 4 || (settings.clubEveryShot && !draft.simplified) ? html`<div class="block"><h2>Club <small>if you like</small></h2>
      ${settings.clubEveryShot && !draft.simplified ? html`<div class="choices"><button data-do="clubs" aria-pressed="${String(club !== '')}">${club ? capital(club) : 'Pick a club'}</button></div>` : choices('club', CLUB_NAMES, club)}</div>` : ''}
    <div class="acts">${button('teeOff', 'Tee shot played', { kind: 'go' })}</div>
    ${tools(draft)}` };
}

/** The hole, roughly, as a yardage book draws one: tee at the bottom, flag at the top, and a bend if it's a dogleg. */
function holeArt({ par, straight }) {
  const shape = par === 3 ? 'short' : straight === false ? 'bend' : 'straight';
  const { fairway, green: [x, y], sand, trees } = {
    short: { fairway: '', green: [112, 92], sand: [[62, 122, 22, 12], [160, 72, 15, 20]], trees: [[40, 60], [30, 190], [176, 170], [64, 34], [170, 250]] },
    straight: { fairway: 'M104 286C98 232 116 196 108 128', green: [108, 72], sand: [[62, 92, 16, 11], [152, 196, 13, 20]], trees: [[40, 134], [58, 176], [172, 120], [52, 44], [174, 262], [166, 46]] },
    bend: { fairway: 'M96 286C90 232 78 190 102 164S140 128 142 108', green: [144, 70], sand: [[104, 84, 13, 11], [140, 206, 17, 13]], trees: [[38, 150], [56, 108], [176, 176], [172, 258], [50, 50], [84, 40]] },
  }[shape];
  const ring = (size) => html`<ellipse cx="${x}" cy="${y}" rx="${46 * size}" ry="${36 * size}"/>`;
  return html`<svg viewBox="0 0 200 340" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
    ${trees.map(([cx, cy]) => html`<circle class="tree" cx="${cx}" cy="${cy}" r="11"/><circle class="tree" cx="${cx + 11}" cy="${cy + 8}" r="8"/>`)}
    ${fairway && html`<path class="mown" d="${fairway}"/>`}
    <g class="fill">${ring(1)}</g>${sand.map(([cx, cy, rx, ry]) => html`<ellipse class="bunker" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`)}
    <g class="ring">${ring(1)}${ring(0.66)}${ring(0.34)}</g>
    <rect class="teeing" x="${par === 3 ? 92 : shape === 'bend' ? 80 : 88}" y="298" width="32" height="18" rx="5"/>
    <path class="pin" d="M${x} ${y}V${y - 44}"/><path class="cloth" d="M${x + 1} ${y - 44}l22 7-22 8z"/></svg>`;
}

/**
 * 4. Where is it now? The miss pad is about the shot just played; the club, under the distance, is for the shot about
 * to be played from there, and is saved on that shot (Miles, 13 December 2026).
 */
function play({ draft, settings }) {
  const h = currentHole(draft);
  const { simplified } = draft; // asks only for the lie and the distance: no tags (R72)
  const shot = h.shots.at(-1);
  const { entry } = draft;
  const ready = Boolean(entrySpot(draft));
  const dropping = shot.penalty && shot.penalty.type !== 'other';
  const full = isFullSwing(shot, h.par);
  const tag = simplified ? (entry.lie === 'green' ? feetPad(entry) : '') : full ? missPad(shot.miss, 'Last shot') : shot.lie === 'green' ? puttPad(shot.puttMiss) : '';
  // With the setting off, a drive not tagged on the tee can still be, labelled as the tee shot's (Miles's choice).
  const teeClub = !simplified && !settings.clubEveryShot && full && shot.lie === 'tee' && h.par >= 4 && !shot.club;
  // The space is kept while the distance is typed, so the number doesn't jump when the button comes in.
  const hitting = !simplified && settings.clubEveryShot && html`<div class="hitting">${entryIsFullSwing(draft)
    ? html`<button class="chip" data-do="clubs">Hitting: ${entry.club ? capital(entry.club) : 'club?'}</button>` : html`<span class="chip-space"></span>`}</div>`;
  return { kind: 'fixed', body: html`
    ${holeHeader(draft, settings)}
    <p class="ask ${dropping || h.nextPenalty ? 'pending' : ''}"><b><i>Shot ${strokesSoFar(h) + 1}</i> ${dropping ? 'Where did you drop?' : 'Where is it now?'}</b>
      ${dropping || h.nextPenalty ? html`<small>+${(h.nextPenalty ?? shot.penalty).strokes} ${h.nextPenalty ? 'on this shot' : 'penalty'}</small>`
        : teeClub ? html`<button class="chip" data-do="clubs" data-played="true">Tee shot: club?</button>`
          : html`<small>From ${shot.lie === 'tee' ? 'the tee' : `${spotName(shot).toLowerCase()}, ${distanceOf(shot).split(',')[0]}`}</small>`}</p>
    ${lieButtons(entry, { thick: !simplified })}
    <div class="middle ${tag ? '' : 'alone'}"><div class="spot-side">${spotReadout(entry, draft)}${hitting}</div>${tag}</div>
    ${keypad(entry)}
    <div class="acts"><button class="holed" data-do="holed" ${dropping && !ready && html`disabled`}>${icons.FLAG}<span>Holed<small>for ${scoreIfHoled(draft)}</small></span></button>
      ${button('next', ready ? 'Next' : !entry.lie ? 'Pick the lie' : 'How far?', { kind: 'go', disabled: !ready })}</div>
    ${tools(draft, html`<button data-do="penalties">${icons.PENALTY}<span>Penalty</span></button>`,
    draft.matchPlay && html`<button data-do="conceding"><span>Conceded</span></button>`)}` };
}

const LIE_ORDER = ['fairway', 'rough', 'sand', 'recovery', 'fringe', 'green'];

function lieButtons(entry, { withTee = false, thick = true } = {}) {
  const order = withTee ? ['tee', ...LIE_ORDER] : LIE_ORDER;
  return html`<div class="lies ${withTee ? 'seven' : ''}">${order.map((lie) => {
    const on = entry.lie === lie;
    return html`<button class="lie ${lie}" data-do="lie" data-lie="${lie}" aria-pressed="${String(on)}"><span>${lie === 'rough' && entry.thick ? 'Thick' : LIE_NAMES[lie]}${
      lie === 'rough' && on && thick && html`<small>${entry.thick ? 'Tap for normal' : 'Tap for thick'}</small>`}</span></button>`;
  })}</div>`;
}

const readout = (typed, unit, small = '') => html`<div class="readout ${typed ? '' : 'blank'}"><b>${typed || '0'}</b><span>${unit}${small && html`<small>${small}</small>`}</span></div>`;

function spotReadout(entry, round) {
  if (!FEET_LIES.includes(entry.lie)) return readout(entry.typed, 'yards');
  if (entry.feet) return readout(entry.typed, 'feet');
  const spot = spotFrom(entry, round);
  return round.puttUnit === 'paces' ? readout(entry.typed, 'paces', spot ? `${Math.round(spot.distance * 10) / 10} feet` : '') : readout(entry.typed, 'feet');
}

function keypad(entry) {
  const decimals = FEET_LIES.includes(entry.lie);
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'back'];
  return html`<div class="keypad">${keys.map((key) => html`<button data-do="key" data-key-pressed="${key}" ${key === '.' && !decimals && html`disabled`} aria-label="${key === 'back' ? 'Delete' : key === '.' ? 'Point' : key}" class="${key === '.' ? 'point' : ''}">${key === 'back' ? icons.ERASE : key}</button>`)}</div>`;
}

const PAD_ORDER = ['long left', 'long', 'long right', 'left', 'on target', 'right', 'short left', 'short', 'short right'];

/** The nine ways to miss. which names the shot it's about, where the screen also asks about another one. */
function missPad(picked, which = '') {
  const words = which ? `${which}: ${picked || 'miss?'}` : picked ? capital(picked) : 'Miss?';
  return html`<div class="tag"><p>${words}</p><div class="nine">${PAD_ORDER.filter((d) => MISSES.includes(d)).map((direction) =>
    html`<button data-do="miss" data-value="${direction}" aria-pressed="${String(picked === direction)}" aria-label="${capital(direction)}">${arrow(direction)}</button>`)}</div></div>`;
}

const puttPad = (picked) => html`<div class="tag"><p>Missed putt?</p><div class="two">${['short', 'long'].map((way) =>
  html`<button data-do="puttMiss" data-value="${way}" aria-pressed="${String(picked === way)}">${capital(way)}</button>`)}</div></div>`;

/** Short putts in one tap: the ball is on the green, this many feet away (Simplified mode). */
const feetPad = (entry) => html`<div class="tag"><p>On the green, feet</p><div class="nine feet">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) =>
  html`<button data-do="feet" data-value="${n}" aria-pressed="${String(Boolean(entry.feet) && entry.typed === String(n))}" aria-label="${n} ${n === 1 ? 'foot' : 'feet'}, on the green">${n}</button>`)}</div></div>`;

function done({ draft, settings }) {
  const h = currentHole(draft);
  const score = scoreOf(h);
  const next = nextHoleNumber(draft);
  const editing = draft.baseVersion > 0;
  const checks = h.outcome === 'unknown' ? [] : checksFor(draft, h.number);
  return { body: html`
    ${holeHeader(draft, settings)}
    <section class="finish">${score === null ? html`<p class="big">Conceded</p><small>No score on this hole</small>`
      : html`<p class="big">${mark(score, h.par)}</p><p><b>${h.outcome === 'unknown' ? 'Unknown hole' : scoreName(score, h.par)}</b>${h.outcome === 'unknown' && html`<small>Counts on your card, not in strokes gained</small>`}</p>`}</section>
    ${checks.length > 0 && html`<section class="note warn">${heading('Worth a second look')}${checks.map((c) => html`<p>${c.message}</p>`)}</section>`}
    ${h.outcome !== 'unknown' && html`<section>${heading('Shots', 'Tap one to change it')}<ol class="list">${h.shots.map((shot, i) => shotRow(shot, i))}
      ${h.finish && html`<li><button class="row" data-do="editFinish"><span class="dot ${h.finish.lie}"></span><span class="grow"><b>${spotName(h.finish)}</b><small>${distanceOf(h.finish)}. Conceded or picked up here.</small></span>${icons.GO}</button></li>`}</ol></section>`}
    <div class="quiet">${button('reopen', 'Not finished yet', { kind: 'plain' })}${button('changeHole', 'Change par or yardage', { kind: 'plain' })}</div>
    <footer class="dock">${editing ? button('review', 'Done with this hole', { kind: 'big primary' }) : next ? button('nextHole', `Hole ${next}`, { kind: 'big primary' }) : button('review', 'Check the round', { kind: 'big primary' })}
      ${tools(draft, html`<button data-do="card">${icons.FLAG}<span>Card</span></button>`)}</footer>` };
}

function shotRow(shot, i) {
  const small = [distanceOf(shot), shot.club && capital(shot.club), shot.miss, shot.puttMiss && `missed ${shot.puttMiss}`].filter(Boolean).join(', ');
  return html`<li><button class="row" data-do="editShot" data-index="${i}"><span class="count">${i + 1}</span><span class="dot ${shot.lie}"></span>
    <span class="grow"><b>${spotName(shot)}</b><small>${small}</small>${shot.penalty && html`<small class="alert">+${shot.penalty.strokes} ${PENALTY_NAMES[shot.penalty.type].toLowerCase()}</small>`}</span>${icons.GO}</button></li>`;
}

// ---------------------------------------------------------------- changing a shot

function editShot({ draft, edit, settings }) {
  const { entry, tags } = edit;
  const h = draft.holes[edit.number];
  const spot = spotFrom(entry, draft);
  const shot = spot && { ...spot, ...tags };
  const isFinish = edit.what === 'finish';
  const tag = draft.simplified ? (entry.lie === 'green' ? feetPad(entry) : '') : isFinish || !shot ? '' : canHaveMiss(shot, h.par) ? missPad(tags.miss) : shot.lie === 'green' ? puttPad(tags.puttMiss) : '';
  const canClub = !isFinish && shot && ((shot.lie === 'tee' && h.par >= 4) || (!draft.simplified && (settings.clubEveryShot || tags.club)));
  return { kind: 'fixed', body: html`
    <header class="hole"><button class="plain" data-do="cancelEdit" aria-label="Cancel">${icons.BACK}</button>
      <h1>${edit.what === 'insert' ? `New shot ${edit.index + 1}` : isFinish ? 'Conceded here' : `Shot ${edit.index + 1}`}<small>Hole ${edit.number}</small></h1></header>
    <p class="ask"><b>${isFinish ? 'Where did it lie?' : 'Where was it played from?'}</b>${canClub && html`<button class="chip" data-do="clubs">${tags.club ? capital(tags.club) : 'Club?'}</button>`}</p>
    ${lieButtons(entry, { withTee: !isFinish, thick: !draft.simplified })}
    <div class="middle ${tag ? '' : 'alone'}">${spotReadout(entry, draft)}${tag}</div>
    ${keypad(entry)}
    <div class="acts">${button('saveEdit', spot ? (edit.what === 'insert' ? 'Add shot' : 'Save change') : !entry.lie ? 'Pick the lie' : 'How far?', { kind: 'go', disabled: !spot })}</div>
    ${!isFinish && html`<div class="tools words"><button data-do="editPenalty" class="${tags.penalty ? 'on' : ''}">${tags.penalty ? `+${tags.penalty.strokes} penalty` : 'Penalty'}</button>
      ${edit.what === 'shot' && html`<button data-do="insertBefore">Add before</button><button data-do="insertAfter">Add after</button>
      ${(edit.index > 0 || h.shots.length === 1) && html`<button data-do="removeShot">Take out</button>`}`}</div>`}` };
}

// ---------------------------------------------------------------- 6. round review

function review({ draft, asked }) {
  const round = toRound(draft);
  const problems = findProblems(round);
  const warnings = findWarnings(round);
  const { result, error } = problems.length ? {} : tryScore(round);
  // Holes nobody played would be a row each, so they share one.
  const unplayed = warnings.filter((w) => w.check === 'C5' && !round.holes.some((h) => h.number === w.hole)).map((w) => w.hole);
  const recovery = problems.length ? [] : recoveryReviewList(round);
  const leftOut = holesLeftOut(draft);
  const tags = [['roundType', 'Round', ROUND_TYPES], ['wind', 'Wind', WINDS], ['ground', 'Ground', GROUNDS]];
  const missing = tags.filter(([key]) => !draft[key]);
  const goTo = (n, message) => html`<button class="row" data-do="goToHole" data-hole="${n}"><span class="badge small">${n}</span><span class="grow">${message}</span>${icons.GO}</button>`;
  return { body: html`
    ${bar('Check the round', { back: 'leaveReview' })}
    ${error && alarm(error, `Nothing has been saved, and this round can't be until that's fixed. What you logged is kept. ${REPORT}`)}
    ${problems.length > 0 && html`<section class="note bad">${heading('Fix these first')}<div class="list">${problems.map((p) => (p.hole ? goTo(p.hole, p.message) : html`<p>${p.message}</p>`))}</div></section>`}
    ${round.holes.length > 0 && html`<section>${heading('Does this match your card?')}${scorecard(draft, true)}</section>`}
    ${warnings.length + leftOut.length > 0 && html`<section class="note warn">${heading('Worth a second look', 'Fix these, or save anyway and say why in the note')}<div class="list">
      ${leftOut.length > 0 && html`<button class="row" data-do="editDetails"><span class="grow">You logged ${plural(leftOut.length, 'hole')} this round isn't set to play (${leftOut.join(', ')}), so ${leftOut.length === 1 ? "it won't" : "they won't"} be saved. Tap to change the number of holes or the starting hole.</span>${icons.GO}</button>`}
      ${warnings.filter((w) => !unplayed.includes(w.hole)).map((w) => goTo(w.hole, w.message))}
      ${unplayed.length > 0 && goTo(unplayed[0], `${capital(holeNames(unplayed))} ${unplayed.length === 1 ? "isn't" : "aren't"} logged, so ${unplayed.length === 1 ? "it's" : "they're"} left out of your score and strokes gained.`)}</div></section>`}
    ${recovery.length > 0 && html`<section>${heading('Were any of these recovery shots?', 'Only if you had no normal swing at the green before you hit it')}<div class="list">${recovery.map((r) =>
      goTo(r.hole, `Shot ${r.shot}, ${LIE_NAMES[r.lie].toLowerCase()}: ${Math.round(r.startYards)} yards out, ${Math.round(r.leftYards)} left.`))}</div></section>`}
    ${tags.filter(([key]) => asked.includes(key)).map(([key, label, options]) => html`<section>${heading(label)}${choices('tagRound', options, draft[key], { name: key })}</section>`)}
    <section><button class="row" data-do="editDetails"><span class="grow"><b>${draft.course || 'No course'}</b><small>${[prettyDate(draft.date), draft.tees && `${draft.tees} tees`, ...tags.filter(([key]) => draft[key]).map(([key, , options]) => options[draft[key]].toLowerCase()), `${draft.holesPlanned} holes`].filter(Boolean).join(', ')}</small></span>${icons.GO}</button></section>
    <section><label>Note<textarea data-in="note" rows="3" maxlength="1000">${draft.note}</textarea></label></section>
    <footer class="dock">${result && button('saveRound', missing.length ? `Pick the ${missing.map(([, label]) => label.toLowerCase()).join(' and ')} first` : draft.baseVersion ? 'Save the changes' : 'Save the round', { kind: 'big primary', disabled: missing.length > 0 })}</footer>` };
}

const alarm = (error, more) => html`<section class="note bad" role="alert">${heading(error instanceof IdentityError ? "Stop: strokes gained doesn't add up" : "Stop: this can't be scored")}<p>${error.message}</p><p>${more}</p></section>`;

/** A round's strokes gained against a level, or the error if there isn't any because it doesn't add up (C6). */
function tryScore(round, level) {
  try {
    return { result: scoreRound(round, level) };
  } catch (error) {
    return { error };
  }
}

/** The card: nine holes to a row, in the order played. Tapping a hole goes to it. */
function scorecard(draft, tappable) {
  const order = plannedHoles(draft);
  const nines = [order.slice(0, 9), order.slice(9)].filter((nine) => nine.length);
  const played = (n) => (isStarted(draft.holes[n]) ? draft.holes[n] : null);
  const total = (numbers, value) => numbers.map(played).filter((h) => h && scoreOf(h) !== null).reduce((sum, h) => sum + value(h), 0);
  const { score, toPar: against, holes } = runningScore(draft);
  return html`<div class="card">${nines.map((nine) => html`<table><tbody>
    <tr class="numbers">${nine.map((n) => html`<th>${n}</th>`)}<th></th></tr>
    <tr class="pars">${nine.map((n) => html`<td>${draft.holes[n]?.par ?? ''}</td>`)}<td>${total(nine, (h) => h.par) || ''}</td></tr>
    <tr class="scores">${nine.map((n) => {
      const h = played(n);
      const cell = h ? (h.outcome === null ? html`<b class="mark">...</b>` : mark(scoreOf(h), h.par)) : '';
      return html`<td>${tappable ? html`<button data-do="goToHole" data-hole="${n}" aria-label="Hole ${n}">${cell}</button>` : cell}</td>`;
    })}<td><b>${total(nine, scoreOf) || ''}</b></td></tr></tbody></table>`)}
    <p class="sum"><b>${score}</b> ${holes > 0 && html`<span>${toPar(against)} for ${plural(holes, 'hole')}</span>`}</p></div>`;
}

// ---------------------------------------------------------------- a saved round

/** The green band at the top of a screen: back and the title, which stay put, then what the screen is about. */
const band = (title, back, body) => html`<header class="bar band-bar on-band"><button class="plain" data-do="${back}" aria-label="Back">${icons.BACK}</button><h1>${title}</h1></header><section class="band on-band">${body}</section>`;

function round({ openRound: saved, settings }) {
  const level = levelIn(settings);
  const { result, error } = tryScore(saved, level);
  if (error) return { body: html`${bar(saved.course || 'Round', { back: 'rounds' })}${alarm(error, `Your saved round is safe and unchanged. ${REPORT}`)}` };
  const story = roundStory({ result });
  const rows = Object.entries(CATEGORIES).map(([key, name]) => ({ key, name, value: result.byCategory[key].strokesGained, small: plural(result.byCategory[key].shots, 'shot') }));
  return { body: html`
    ${band(saved.course || 'Round', 'rounds', html`<div class="headline split"><p><b class="sg" data-count="${result.strokesGained}" data-kind="gain">${gain(result.strokesGained)}</b><small>${isEstimate(level) ? `strokes gained on ${whoIs(level)}'s average (estimate)` : 'strokes gained on the Tour average'}</small></p>
      <p><b>${result.score}</b><small>${toPar(result.score - result.par)}, ${prettyDate(saved.date)}</small></p></div>`)}
    <p class="hint">${standing(saved, result)}</p>
    ${saved.simplified && html`<p class="hint">${SIMPLIFIED} Logged in Simplified mode: every shot's lie and distance, and a club only off the tee, with no miss tags.</p>`}
    ${categoryBars(rows, 'Left of the line is strokes lost, right is gained. One round is a small sample.')}
    ${story.length > 0 && html`<section class="story">${heading('Round story', 'Strokes gained building up hole by hole')}<div class="plot">${storyLine(story)}</div></section>
    <section class="picture"><div class="thumb">${roundCard({ round: saved, result, story, categories: Object.entries(CATEGORIES), date: longDate(saved.date), level }, cardColours())}</div>
      <div class="grow"><b>Round card</b><small>One picture of the round, to save or send</small>${button('shareCard', html`${icons.SHARE}<span>Save image</span>`, { kind: 'big' })}</div></section>`}
    ${saved.note && html`<section class="note"><p>${saved.note}</p></section>`}
    <section>${heading('Hole by hole', 'Tap one to see its shots')}<div class="list">${result.holes.map((h) => holeDetail(h))}</div></section>
    <section class="list">
      ${navRow('editRound', 'Edit this round', 'Every version is kept')}
      ${navRow('exportRound', 'Export this round', 'Just this one')}
      ${saved.archived ? navRow('restoreRound', 'Put it back in my stats', 'Counts again from now on') : navRow('askRemove', 'Remove it from my stats', "You can put it back")}
    </section>` };
}

/** Whether a saved round counts, and where (R29). */
function standing(saved, result) {
  if (saved.archived) return 'Removed from your stats.';
  if (result.eligible) return 'This round counts in your stats.';
  return `Its shots count in your stats, but it's left out of per-round totals and averages because ${whyNotEligible(saved).join(' and ')}.`;
}

// ---------------------------------------------------------------- the round so far

/**
 * A saved round's screen, over the holes finished so far, opened from the score at the top of a hole (Miles,
 * 13 December 2026). Every number is the engine's (R4). A hole not finished yet shows only its number and par.
 */
function soFar({ draft, courses, settings }) {
  const level = levelIn(settings);
  const { result, error } = tryScore(toRound(draft), level);
  if (error) return { body: html`${bar('Round so far', { back: 'leaveSoFar' })}${alarm(error, `What you logged is kept. ${REPORT}`)}` };
  const story = roundStory({ result });
  const rows = Object.entries(CATEGORIES).map(([key, name]) => ({ key, name, value: result.byCategory[key].strokesGained, small: plural(result.byCategory[key].shots, 'shot') }));
  const usual = courses.find((c) => c.id === courseId(draft.course, draft.tees));
  const parOf = (n) => draft.holes[n]?.par ?? usual?.holes.find((h) => h.number === n)?.par;
  return { kind: 'scroll so-far', body: html`
    ${band(draft.course || 'Round so far', 'leaveSoFar', html`<div class="headline ${result.holesWithScore > 0 && 'split'}"><p><b class="sg">${gain(result.strokesGained)}</b><small>strokes gained so far, ${versus(level)}</small></p>
      ${result.holesWithScore > 0 && html`<p><b>${result.score}</b><small>${toPar(result.score - result.par)} thru ${result.holesWithScore}</small></p>`}</div>`)}
    ${categoryBars(rows, 'Left of the line is strokes lost, right is gained. Finished holes only.')}
    ${story.length > 0 && html`<section class="story">${heading('Round story', 'Strokes gained building up hole by hole')}<div class="plot">${storyLine(story)}</div></section>`}
    <section>${heading('Hole by hole', 'Tap one to see its shots')}<div class="list">${plannedHoles(draft).map((n) => {
      const h = result.holes.find((hole) => hole.number === n);
      return h?.outcome ? holeDetail(h) : notFinished(n, parOf(n));
    })}</div></section>` };
}

const notFinished = (n, par) => html`<div class="row flat not-yet"><span class="badge small">${n}</span><span class="grow">${par && html`<small>Par ${par}</small>`}</span></div>`;

function holeDetail(h) {
  const summary = html`<span class="badge small">${h.number}</span><span class="grow"><small>Par ${h.par}</small></span>${mark(h.score, h.par)}`;
  if (!h.counted) return html`<div class="row flat">${summary}<small class="left-out">${h.outcome === 'unknown' ? 'Unknown' : 'Not finished'}</small></div>`;
  return html`<details><summary class="row">${summary}${gained(h.strokesGained)}</summary><ol>${h.shots.map((shot) => html`<li><span class="dot ${shot.lie}"></span>
    <span class="grow">${spotName(shot)}<small>${distanceOf(shot)}${shot.penaltyStrokes > 0 && html`, <span class="alert">+${shot.penaltyStrokes} penalty</span>`}</small></span>
    <small class="cat ${shot.category}"><i></i>${CATEGORIES[shot.category]}</small>${gained(shot.strokesGained)}</li>`)}</ol></details>`;
}

// ---------------------------------------------------------------- rounds, courses and settings

function rounds({ rounds: all, drafts, settings }) {
  const level = levelIn(settings);
  const kept = all.filter((r) => !r.archived);
  const removed = all.filter((r) => r.archived);
  const discarded = drafts.filter((d) => d.discarded && d.baseVersion === 0 && Object.values(d.holes).some(isStarted));
  return { body: html`
    ${bar('Rounds')}${versusLine(level)}
    ${kept.length ? html`<div class="list">${kept.map((r) => roundRow(r, level))}</div>` : html`<p class="empty">${removed.length ? 'No rounds in your stats.' : "No rounds yet. Once you've saved one, it'll be here to look at, change or export."}</p>`}
    ${removed.length > 0 && html`<section>${heading('Removed from your stats')}<div class="list">${removed.map((r) => roundRow(r, level))}</div></section>`}
    ${discarded.length > 0 && html`<section>${heading('Thrown away unfinished', 'Tap one to get it back')}<div class="list">${discarded.map((d) => html`<button class="row" data-do="restoreDraft" data-id="${d.id}"><span class="grow"><b>${d.course || 'Round'}</b><small>${prettyDate(d.date)}</small></span>${icons.GO}</button>`)}</div></section>`}` };
}

function courses({ courses: all }) {
  return { body: html`
    ${bar('Courses')}
    <div class="list">${findRow('courses')}</div>
    ${all.length ? html`<div class="list">${all.map((course) => html`<button class="row" data-do="openCourse" data-id="${course.id}"><span class="grow"><b>${course.course}</b><small>${[course.tees && `${course.tees} tees`, `${course.holes.length} of 18 holes`].filter(Boolean).join(', ')}</small></span>${icons.GO}</button>`)}</div>`
      : html`<p class="empty">No courses yet. Find one, or start a round on a new one and it'll be saved hole by hole as you play.</p>`}
    <p class="hint">Changing a course never changes a round you've already played.</p>` };
}

function course({ openCourse }) {
  const holes = Array.from({ length: 18 }, (_, i) => openCourse.holes.find((h) => h.number === i + 1) ?? { number: i + 1 });
  return { body: html`
    ${bar(openCourse.course, { back: 'courses' })}
    <section class="list">${navRow('askRating', openCourse.rating ? `Rating ${openCourse.rating}, slope ${openCourse.slope}` : 'Rating and slope', openCourse.rating ? 'Tap to change' : 'Needed for your handicap')}</section>
    <p class="hint">${openCourse.tees ? `${openCourse.tees} tees. ` : ''}Tap a hole to change it.</p>
    <div class="list">${holes.map((h) => html`<button class="row slim" data-do="courseHole" data-hole="${h.number}"><span class="badge small">${h.number}</span>
      <span class="grow">${h.yards ? html`<b>${h.yards} yards</b>` : html`<small>Not saved yet</small>`}</span>
      <small>${[h.par && `Par ${h.par}`, h.straight === true && 'straight', h.straight === false && 'dogleg'].filter(Boolean).join(', ')}</small>${icons.GO}</button>`)}</div>` };
}

// ---------------------------------------------------------------- the Google Sheet backup (google-sheet.js)

/** Google said no, rather than there being no signal, and something is waiting. */
const sheetNeedsALook = (g, versions) => Boolean(g.connection && g.problem && g.problem.kind !== 'signal' && waitingOf(versions, g.sent).length);

function lastSent(at) {
  const when = new Date(at);
  return `${prettyDate(localDate(when))} at ${when.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

function sheetSection({ google: g, versions }) {
  if (!g.connection) {
    return html`<section>${heading('Google Sheet backup (advanced)', 'Not connected')}
      <p class="hint">This needs a small script set up in your own Google Sheet, so most golfers can skip it: Export everything, above, does the same job by hand. Once it's connected, every round you save is added to your Sheet. With no signal it waits, and goes later.</p>
      <div class="row flat"><span class="grow"><label>Web app address<input data-in="sheetAddress" value="${g.form.address}" inputmode="url" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next" placeholder="Paste the address here"></label></span></div>
      <div class="row flat"><span class="grow"><label>Connection code<input data-in="sheetCode" value="${g.form.code}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" data-enter="connectSheet" placeholder="Paste the code here"></label></span></div>
      ${g.form.problem && html`<p class="alert" role="alert">${g.form.problem}</p>`}
      ${button('connectSheet', g.checking ? 'Checking...' : 'Connect', { kind: 'big primary', disabled: g.checking })}
      <p class="hint">Both come from setting up the Sheet: the address ends in /exec, and the code starts with sgk_. They stay on this phone, and are never put in an export file.</p></section>`;
  }
  const waiting = waitingOf(versions, g.sent).length;
  const [title, detail] = g.sending ? ['Sending...', 'Adding rounds to the Sheet']
    : waiting === 0 ? ['Up to date', `Everything saved on this phone is in the Sheet.${g.at ? ` Last sent ${lastSent(g.at)}.` : ''}`]
      : [`${plural(waiting, 'save')} waiting to go`, !g.problem ? 'Going in a moment.'
        : g.problem.kind !== 'signal' ? g.problem.message
          : g.problem.offline ? 'No signal right now. They go by themselves once there is one, while the app is open.'
            : "Couldn't reach your Google Sheet. It keeps trying while the app is open. If this stays with a good signal, check that the script's Who has access is Anyone (Deploy, Manage deployments)."];
  return html`<section>${heading('Google Sheet backup (advanced)', g.connection.sheet ? `Connected to ${g.connection.sheet}` : 'Connected')}
    <div class="row flat" role="status"><span class="grow"><b>${title}</b><small class="${sheetNeedsALook(g, versions) ? 'alert' : ''}">${detail}</small></span></div>
    ${waiting > 0 && !g.sending && button('sendSheet', 'Send now', { kind: 'big' })}
    <div class="list">${navRow('askDisconnect', 'Disconnect', "Stops sending. What's in the Sheet stays.")}</div>
    <p class="hint">Saving a round, editing it, and removing it or bringing it back each add a row. Rows already there never change. A round saved with no signal goes the next time the app is open with one.</p></section>`;
}

function settings({ settings: s, offline, paceProblem, moved, google, versions }) {
  return { body: html`
    ${bar('Settings')}
    <section class="list">${navRow('tourOpen', 'How it works', 'A short walk-through of the app')}</section>
    <section>${heading('Your pace')}<div class="row flat"><span class="grow"><label>Feet in one pace<input data-in="feetPerPace" inputmode="decimal" value="${s.feetPerPace}" maxlength="5" enterkeyhint="done"></label></span></div>
      ${paceProblem && html`<p class="alert" role="alert">${paceProblem}</p>`}
      <p class="hint">To measure it, walk 10 normal paces, measure the whole distance in feet, and divide by 10. A change counts from your next round, and never changes rounds you've played.</p></section>
    <section>${heading('Club on every full swing')}${choices('setSetting', { false: 'Off', true: 'On' }, s.clubEveryShot, { name: 'clubEveryShot' })}
      <p class="hint">Asks which club you hit on every full swing, not just drives. You can always skip it.</p></section>
    <section>${heading('Simplified mode')}${choices('setSetting', { false: 'Off', true: 'On' }, s.simplified === true, { name: 'simplified' })}
      <p class="hint">Fewer taps: the lie and the distance of every shot, a club only off the tee, and one-tap feet for short putts. Strokes gained is worked out the same way. No miss tags, so those rounds can't show where you miss. Counts from your next round.</p></section>
    <section>${heading('Strokes gained during a round')}${choices('setSetting', { false: 'Off', true: 'On' }, s.sgDuringRound, { name: 'sgDuringRound' })}
      <p class="hint">Tap the score at the top of a hole to see your round so far. Always hidden on tournament rounds: the Rules of Golf don't allow working out stats from a competition round while you play it.</p></section>
    ${levelSection(s)}
    <section>${heading('Dark mode')}${choices('setSetting', { false: 'Off', true: 'On' }, s.dark === true, { name: 'dark' })}
      <p class="hint">For using the app in the evening. Light is easier to read in sunlight. Rounds are saved the same either way.</p></section>
    <section>${heading('Backups')}<div class="list">${moved && navRow('moving', `Move to ${moved.app}`, "The app's new address, and how to bring your rounds over")}${navRow('exportAll', 'Export everything', 'Send yourself a copy')}
      <label class="row file"><span class="grow"><b>Bring in an export file</b><small>Adds what's missing. Never replaces anything.</small></span>${icons.GO}<input type="file" data-in="import" accept=".json,application/json,text/plain"></label></div>
      <p class="hint">See more on a computer: export everything, send the file to your computer, and open <b class="site">${statsSite()}</b> there. The file is read in that browser and goes nowhere else.</p></section>
    ${sheetSection({ google, versions })}
    <section>${heading('With no signal')}<p class="hint">${offline?.ready ? 'Ready. The app is on this phone, so it opens and saves with no signal.' : "Not ready yet. Keep the app open with a signal until this says it's ready."}</p></section>
    <section>${heading('Your privacy')}<p class="hint">Your rounds stay on this phone unless you export them, or connect your Google Sheet, which then gets your saved rounds and nothing else. Finding a course sends only what you search for, never where you are, who you are or how you played.</p></section>
    <section>${heading('Where the numbers come from')}<p class="hint">${SOURCES}</p></section>
    <p class="hint">Made by Miles C and Claude.</p>` };
}

// ---------------------------------------------------------------- the walk-through (SPEC.md R73)

/** Putting the app on the home screen, in the words for this phone. */
const homeScreenSteps = () => (isAndroid()
  ? 'In Chrome, tap the three dots, then Add to Home screen (or Install app), and open the app from there each time.'
  : 'In Safari, tap Share, then Add to Home Screen, and open the app from there each time.');

/** The same at the app's new address. Typed, not tapped: a link from here would open inside this app, where there's no home screen to add it to. */
const openTheNewOne = ({ app }) => (isAndroid()
  ? html`Open Chrome and type <b class="site">${app}</b>. Tap the three dots, then Add to Home screen (or Install app), and open it from there.`
  : html`Open Safari and type <b class="site">${app}</b>. Tap Share, then Add to Home Screen, and open it from there.`);

/**
 * Which cards, in order. In a phone's browser the first time, just the home screen card: the copy on the home screen
 * keeps its own rounds and settings, so it shows the rest. Opened again from Settings, every card that applies. At the
 * old address, the first time is just where the app is now, and nothing says to put this one on the home screen.
 */
export function tourCards({ inBrowser, moved = null, first }) {
  if (first && moved) return ['moved'];
  if (first && inBrowser) return ['home'];
  return [...(inBrowser && !moved ? ['home'] : []), 'pace', 'course', 'shot', 'simplified'];
}

// What's drawn on a card is the real thing, shown so a tap on it does nothing, except the two boxes that are the point.
const inert = (body) => html`<div class="tourpiece" inert aria-hidden="true">${body}</div>`;

const TOUR = {
  moved: {
    title: 'The app has moved',
    body: ({ moved }) => html`<p>${openTheNewOne(moved)}</p><p>This address only stays open for golfers who already have rounds here.</p>`,
    piece: () => html`<div class="bigicon" aria-hidden="true">${isAndroid() ? icons.MORE : icons.SHARE}</div>`,
  },
  home: {
    title: 'Put it on your home screen',
    body: () => html`<p>${homeScreenSteps()}</p><p>Rounds logged in the browser won't show up in the app on your home screen.</p>`,
    piece: () => html`<div class="bigicon" aria-hidden="true">${isAndroid() ? icons.MORE : icons.SHARE}</div>`,
  },
  pace: {
    title: 'Measure your pace',
    body: () => html`<p>Putts and chips are typed in paces, and the app turns them into feet. Walk 10 normal paces, measure the whole distance in feet, and divide by 10.</p>
      <p>No tape handy? 3 feet is a fair guess. You can change it any time in Settings.</p>`,
    piece: ({ settings: s, paceProblem }) => html`<div class="row flat"><span class="grow"><label>Feet in one pace<input data-in="feetPerPace" inputmode="decimal" value="${s.feetPerPace}" maxlength="5" enterkeyhint="done"></label></span></div>
      ${paceProblem && html`<p class="alert" role="alert">${paceProblem}</p>`}`,
  },
  course: {
    title: 'Find your course',
    body: () => html`<p>Tap Start a round, then Find a course online. It fills in every hole, the rating and the slope.</p>
      <p>Not listed? Type its name, and each hole is saved as you play it.</p>`,
    piece: () => inert(html`<div class="list">${findRow('setup')}</div>`),
  },
  shot: {
    title: 'Log each shot',
    body: () => html`<p>After every shot, tap where the ball is now, and type how far it is from the flag: yards, or paces on the green. Tap Next, or Holed when it goes in.</p>
      <p>Recovery is only for when you had no normal swing at the green, and you decided before you hit.</p>
      <p>Strokes gained is measured against the PGA Tour, so minus numbers are normal. Settings has other levels.</p>`,
    piece: () => inert(lieButtons({ lie: 'fairway' }, { thick: false })),
  },
  simplified: {
    title: 'Simplified mode',
    body: () => html`<p>Fewer taps: the lie and the distance of every shot, a club only off the tee, and one-tap feet buttons for short putts. Strokes gained is worked out the same way.</p>
      <p>You skip the miss tags, so those rounds can't show where you miss. It counts from your next round.</p>`,
    piece: ({ settings: s }) => html`<section>${heading('Simplified mode')}${choices('setSetting', { false: 'Off', true: 'On' }, s.simplified === true, { name: 'simplified' })}</section>
      <p class="hint">You can open this walk-through again from Settings, under How it works.</p>`,
  },
};

function tour(state) {
  const { tour: t } = state;
  const card = TOUR[t.cards[t.at]];
  const last = t.at === t.cards.length - 1;
  return { body: html`
    <header class="tourbar">${t.at > 0 ? html`<button class="plain" data-do="tourBack" aria-label="Back">${icons.BACK}</button>` : html`<span class="plain"></span>`}
      ${t.cards.length > 1 && html`<p class="dots" role="img" aria-label="Card ${t.at + 1} of ${t.cards.length}">${t.cards.map((_, i) => html`<i class="${i === t.at ? 'on' : ''}"></i>`)}</p>`}</header>
    <section class="tourcard"><h1>${card.title}</h1>${card.body(state)}${card.piece(state)}</section>
    <footer class="dock">${card === TOUR.moved ? button('tourSkip', 'Use it here anyway', { kind: 'big' })
      : html`${button('tourNext', last ? 'Done' : 'Next', { kind: 'big primary' })}${button('tourSkip', t.from === 'settings' ? 'Close' : 'Skip the tour', { kind: 'big' })}`}</footer>` };
}

// ---------------------------------------------------------------- when something's wrong

const elsewhere = () => ({ body: html`${bar('Open somewhere else', { back: '' })}
  <p>The app has been opened again in another window, so this one has stopped. Nothing is lost.</p>${button('startAgain', 'Use it here instead', { kind: 'big primary' })}` });

const cantOpen = ({ why }) => ({ body: html`${bar("Can't open your rounds", { back: '' })}
  <section class="note bad"><p>Your phone's storage isn't answering, so your rounds can't be shown. Nothing has been changed or deleted.</p><small>${why}</small></section>
  ${button('startAgain', 'Try again', { kind: 'big primary' })}<p class="hint">If that doesn't work, close the app fully and open it again.</p>` });

// ---------------------------------------------------------------- sheets that slide up over a screen

const sheetTitle = (title, small = '') => html`<h2>${title}${small && html`<small>${small}</small>`}</h2>`;
const option = (does, label, small = '', data = {}, kind = '') => html`<button class="option ${kind}" data-do="${does}" ${attributes(data)}><b>${label}</b>${small && html`<small>${small}</small>`}</button>`;

const SHEETS = {
  // Only at the old web address (SPEC.md R80), from Home and Settings.
  moving: ({ moved, drafts, rounds, courses, google }) => (hasAny({ drafts, rounds, courses })
    ? html`${sheetTitle('Bring your rounds over', `The app is at ${moved.app} now`)}
      <ol class="steps">
        <li><b>Export from here</b><p>Save the file to your phone${isAndroid() ? '' : ': choose Save to Files'}.</p>${button('exportAll', 'Export', { kind: 'big primary' })}</li>
        <li><b>Open the new one</b><p>${openTheNewOne(moved)}</p></li>
        <li><b>Bring the file in</b><p>In the new one, tap Settings, then Bring in an export file, and pick the file.</p></li>
      </ol>
      ${google.connection && html`<p class="hint">Then connect your Google Sheet there too, in Settings. No round is added to it twice.</p>`}
      <p class="hint">Your rounds stay here as well. Check they're all in the new one, then log new rounds there. Keep this app: deleting it can delete the rounds in it.</p>
      ${button('closeSheet', 'Close', { kind: 'big' })}`
    : html`${sheetTitle('Open the new one', `The app is at ${moved.app} now`)}<p>${openTheNewOne(moved)}</p>${button('closeSheet', 'Close', { kind: 'big' })}`),
  penalties: ({ draft }) => {
    const h = currentHole(draft);
    const shot = h.shots.at(-1);
    const strokes = (n) => `+${n}`;
    const here = distanceOf(shot).split(',')[0];
    // Strokes, penalties included, as the top of the screen counts them: after an OB re-tee the re-tee is shot 3.
    const n = strokeJustPlayed(h);
    if (shot.penalty) {
      return html`${sheetTitle('Penalty', `Shot ${n} already has one`)}<p>Log where you played from next before adding another, or undo the one it has.</p>${button('closeSheet', 'All right', { kind: 'big' })}`;
    }
    return html`${sheetTitle('Penalty', `On shot ${n}, from ${shot.lie === 'tee' ? 'the tee' : `${spotName(shot).toLowerCase()}, ${here}`}`)}
      <div class="options">${option('penalty', 'Water or unplayable, dropping', `${strokes(1)}. Then say where you dropped.`, { type: 'water' })}
      ${option('penalty', 'Water or unplayable, same spot again', `${strokes(1)}. Playing again from ${here}.`, { type: 'water', again: true })}
      ${option('penalty', 'OB or lost, same spot again', `${strokes(1)}, so your score goes up two. Playing again from ${here}.`, { type: 'ob' })}
      ${option('penalty', 'OB or lost, drop by the local rule', `${strokes(2)}. Then say where you dropped.`, { type: 'drop' })}
      ${option('otherPenalty', 'Something else', 'Ball moved, wrong ball and so on', {})}</div>`;
  },
  otherPenalty: ({ draft }) => {
    const h = currentHole(draft);
    // Strokes, as the top of the screen counts them, so "the one coming up" has the same number there and here.
    return html`${sheetTitle('Other penalty')}
      ${[1, 2].map((strokes) => html`<div class="pair">
        ${option('penalty', `+${strokes} on shot ${strokeJustPlayed(h)}`, 'The one just played', { type: 'other', strokes })}
        ${option('penalty', `+${strokes} on shot ${strokesSoFar(h) + 1}`, 'The one coming up', { type: 'other', strokes, upcoming: true })}</div>`)}`;
  },
  editPenalty: ({ edit }) => {
    const picked = edit.tags.penalty ? `${edit.tags.penalty.type}-${edit.tags.penalty.strokes}` : 'none';
    const all = [['none', 'No penalty'], ...Object.entries(PENALTIES).flatMap(([type, p]) => p.strokes.map((n) => [`${type}-${n}`, `${PENALTY_NAMES[type]}, +${n}`]))];
    return html`${sheetTitle('Penalty on this shot')}<div class="options">${all.map(([value, label]) => option('setPenalty', label, '', { value }, picked === value ? 'on' : ''))}</div>
      <p class="hint">If it was played again from the same spot, use Add after for that shot.</p>`;
  },
  menu: ({ draft }) => {
    const h = currentHole(draft);
    const editing = draft.baseVersion > 0;
    return html`${sheetTitle('More')}
      <div class="options">${option('card', 'The card', 'Go to any hole, or change one')}
      ${phaseOf(h) !== 'done' && option('asksScore', 'Mark this hole unknown', 'You lost track of it. Only its score counts.')}
      ${phaseShown(draft) === 'play' && option('changeHole', 'Change par or yardage')}
      ${option('review', 'Finish and check the round', 'Then save it')}
      ${option('home', editing ? 'Leave this edit for later' : 'Leave the round for later', "It's kept, ready to resume")}
      ${option('askDiscard', editing ? 'Throw away this edit' : 'Throw away this round', editing ? 'The saved round stays as it was' : '', {}, 'danger')}</div>`;
  },
  disconnectSheet: () => html`${sheetTitle('Disconnect the Google Sheet?')}
    <p>The app stops sending rounds to it. What's in the Sheet stays there, and every round stays on this phone. You can connect again at any time.</p>
    <div class="options">${option('disconnectSheet', 'Disconnect', '', {}, 'danger')}${option('closeSheet', 'Keep it connected')}</div>`,
  card: ({ draft }) => html`${sheetTitle('The card', 'Tap a hole to go to it')}${scorecard(draft, true)}${button('closeSheet', 'Close', { kind: 'big' })}`,
  asksScore: ({ draft }) => {
    const { par } = currentHole(draft);
    return html`${sheetTitle('What did you score?', `Hole ${draft.at}${par ? `, par ${par}` : ''}`)}<div class="grid">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => html`<button data-do="markUnknown" data-score="${n}">${n}</button>`)}</div>
      <p class="hint">What you logged on this hole is left out of strokes gained, so nothing is guessed.</p>`;
  },
  conceding: ({ draft }) => {
    const { shots } = currentHole(draft);
    const shot = shots.at(-1);
    const first = shots.length === 1;
    const typed = entrySpot(draft);
    if (typed) return html`${sheetTitle('Conceded or picked up')}<div class="options">${option('concede', `Ball lay here: ${spotName(typed).toLowerCase()}, ${distanceOf(typed)}`, 'Finishes the hole')}</div>`;
    return html`${sheetTitle('Conceded or picked up', 'Where did the ball lie?')}
      <div class="options">${!first && option('concede', `Where I last logged it: ${spotName(shot).toLowerCase()}, ${distanceOf(shot)}`, "I didn't play that one", { notplayed: true })}
      ${option('closeSheet', first ? 'Log where it lay first' : 'Somewhere else', 'Pick the lie and distance, then tap Conceded again')}</div>`;
  },
  clubs: ({ settings: s, edit, draft, sheet: { played } }) => {
    const list = s.clubEveryShot && !draft.simplified ? ALL_CLUBS : Object.keys(CLUB_NAMES);
    const h = currentHole(draft);
    let title;
    if (edit) title = edit.entry.lie === 'tee' ? 'Club off the tee' : 'Which club?';
    else if (phaseOf(h) === 'tee') title = 'Club off the tee';
    // The shot just played: a re-tee or a shot played again after a penalty, or a drive not tagged on the tee.
    else if (played) title = h.shots.at(-1).lie === 'tee' ? sheetTitle('Club off the tee', `Shot ${strokeJustPlayed(h)}`) : sheetTitle('Club for the shot played again', `Shot ${strokeJustPlayed(h)}`);
    else {
      const from = entrySpot(draft);
      title = sheetTitle('Club for this shot', `Shot ${strokesSoFar(h) + 1}, from ${spotName(from).toLowerCase()}, ${distanceOf(from).split(',')[0]}`);
    }
    return html`${typeof title === 'string' ? sheetTitle(title) : title}<div class="grid ${list.length > 3 ? '' : 'three'}">${list.map((club) => html`<button data-do="pickClub" data-value="${club}">${capital(club)}</button>`)}</div>
      ${button('pickClub', 'Skip it', { kind: 'big' })}`;
  },
  changeHole: ({ sheet }) => html`${sheetTitle(`Hole ${sheet.number}`, sheet.course || sheet.found ? 'Saved for this course' : 'Just for this round')}
    <div class="block"><h2>Par</h2>${choices('sheetSet', { 3: '3', 4: '4', 5: '5' }, sheet.par, { name: 'par' })}</div>
    ${sheet.course && sheet.par !== 3 && html`<div class="block"><h2>Shape</h2>${choices('sheetSet', { true: 'Straight', false: 'Dogleg' }, sheet.straight, { name: 'straight' })}</div>`}
    ${readout(sheet.yards, 'yards')}${keypad({ lie: 'tee' })}${button('saveHoleChange', 'Save', { kind: 'big primary', disabled: !(sheet.par && Number(sheet.yards) > 0) })}`,
  rating: ({ sheet }) => html`${sheetTitle('Rating and slope', 'From the scorecard, for your tees')}
    <div class="pair"><label>Rating<input data-in="rating" value="${sheet.rating}" inputmode="decimal" autocomplete="off" enterkeyhint="done" maxlength="4"></label><label>Slope<input data-in="slope" value="${sheet.slope}" inputmode="numeric" autocomplete="off" enterkeyhint="done" maxlength="3"></label></div>
    ${sheet.problem && html`<p class="alert" role="alert">${sheet.problem}</p>`}${button('saveRating', 'Save', { kind: 'big primary' })}`,
  startingHole: ({ setup: s }) => html`${sheetTitle('Starting hole')}<div class="grid">${plannedHoles({ holesPlanned: 18 }).map((n) => html`<button data-do="setupSet" data-name="startingHole" data-value="${n}" aria-pressed="${String(s.startingHole === n)}">${n}</button>`)}</div>`,
  askDiscard: ({ draft }) => html`${sheetTitle(draft.baseVersion ? 'Throw away this edit?' : 'Throw away this round?', draft.baseVersion ? 'The saved round stays as it was.' : 'You can get it back from Rounds.')}
    ${button('discard', 'Throw it away', { kind: 'big danger' })}${button('closeSheet', 'Keep it', { kind: 'big' })}`,
  askRemove: () => html`${sheetTitle('Remove it from your stats?', 'It stays saved, and you can put it back.')}${button('removeRound', 'Remove it', { kind: 'big danger' })}${button('closeSheet', 'Keep it', { kind: 'big' })}`,
};

const SCREENS = { home, setup, find, found, handicap, hole, soFar, review, round, rounds, courses, course, settings, tour, elsewhere, cantOpen };
