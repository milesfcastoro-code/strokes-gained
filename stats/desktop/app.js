import { readIndex } from '../engine/handicap.js';
import { DEFAULT_LEVEL, IdentityError, levelOf } from '../engine/index.js';
import { group, openBook } from '../engine/stats.js';
import { finish as finishCounting, reveal } from '../shared/motion.js';
import { icons } from './art.js';
import { DEFAULT_GEAR, DEFAULT_HOURS, GEAR } from './drills.js';
import { bag } from './pages/bag.js';
import { handicap } from './pages/handicap.js';
import { lore } from './pages/lore.js';
import { overview } from './pages/overview.js';
import { roundList, roundPage } from './pages/rounds.js';
import { stats } from './pages/stats.js';
import { training } from './pages/training.js';
import { trends } from './pages/trends.js';
import { savePicture } from './round-card.js';
import { capital, chartAt, distanceOf, dot, forgetCharts, forgetShots, html, levelPicker, LIE_NAMES, plural, sg, shortDate, shotsBehind, today, yesNo } from './ui.js';
export const at = (id) => document.getElementById(id);
const page = at('page'), bar = at('bar'), band = at('band'), drawer = at('drawer'), tip = at('tip'), alarmBox = at('alarm');
const NAV = [['', 'Overview'], ['rounds', 'Rounds'], ['stats', 'Stats'], ['bag', 'Bag'], ['trends', 'Trends'], ['training', 'Training'], ['handicap', 'Handicap'], ['courses', 'Courses'], ['lore', 'Clubhouse Lore']];
const TITLES = { '': 'Overview', rounds: 'Rounds', stats: 'Stats', bag: 'Bag', trends: 'Trends', training: 'Training', handicap: 'Handicap', courses: 'Courses', lore: 'Clubhouse Lore', add: 'Add rounds' };
const FILTERED = ['', 'rounds', 'stats', 'trends'];
const ROUND_TYPES = ['tournament', 'casual', 'practice'];
const NO_FILTERS = { when: '', types: [], course: '' };
let home = null;
let data = { rounds: [], notes: [], courses: [], lastPhoneFile: null };
let filters = { ...NO_FILTERS };
let trendShown = 'total';
let parShown = 3;
let penaltyBy = 'part';
let brought = null;
const NO_GUESSES = { guesses: {}, turn: 0, fresh: null };
let quiz = { ...NO_GUESSES };
const LORE_SHUT = { fact: 0, wins: false, week: 0 };
let loreUp = { ...LORE_SHUT };
let allLeaks = false;
let allFindings = false;
let hours, gear;
let session;
let level;
let levelPicked = false;
export const keep = (name, value) => home.settings.set(name, value);
function readSettings() {
  const setting = (name, fallback) => home.settings.get(name) ?? fallback;
  hours = setting('hours', DEFAULT_HOURS);
  session = Number(setting('session', 0)) || 0;
  gear = setting('gear', home.yours.gear ?? DEFAULT_GEAR).filter((g) => g in GEAR);
  levelPicked = setting('level', null) !== null;
  level = levelOf(setting('level', data.level ?? DEFAULT_LEVEL));
}
export function alarm(error) {
  const which = error.round ? `The round at ${error.round.course || 'an unnamed course'} on ${error.round.date}: ` : '';
  alarmBox.hidden = false;
  alarmBox.innerHTML = html`<b>${error instanceof IdentityError ? "Stop: strokes gained doesn't add up" : 'Something went wrong on this page'}</b><p>${which}${error.message} ${home?.words.fault}</p>`;
}
window.addEventListener('error', (event) => alarm(event.error ?? new Error(event.message)));
window.addEventListener('unhandledrejection', (event) => alarm(event.reason instanceof Error ? event.reason : new Error(event.reason)));
export async function load() {
  const loaded = await home.load();
  data = { ...loaded, courses: [...loaded.courses].sort((a, b) => a.course.localeCompare(b.course)), notes: loaded.notes.filter((n) => !n.archived) };
  if (!levelPicked) level = levelOf(data.level ?? DEFAULT_LEVEL);
}
export function startOver() {
  filters = { ...NO_FILTERS };
  [trendShown, parShown, penaltyBy, quiz, loreUp, allLeaks, allFindings] = ['total', 3, 'part', { ...NO_GUESSES }, { ...LORE_SHUT }, false, false];
  readSettings();
}
export const route = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
function since(when) {
  if (/^\d{4}$/.test(when)) return { from: `${when}-01-01`, to: `${when}-12-31` };
  if (!when) return {};
  const from = new Date();
  from.setDate(from.getDate() - Number(when.slice(1)));
  return { from: [from.getFullYear(), from.getMonth() + 1, from.getDate()].map((n) => String(n).padStart(2, '0')).join('-') };
}
const menu = (name) => {
  const other = modeNow() === 'dark' ? 'Day' : 'Night';
  return html`<nav class="menu" aria-label="Pages"><a class="wordmark" href="#/" aria-label="Strokes gained, the Overview">${icons.mark}<span>Strokes gained</span></a>
  <ul>${NAV.filter(([id]) => id in pages()).map(([id, words]) => html`<li><a href="#/${id}" ${id === name ? html`aria-current="page"` : ''}>${words}</a></li>`)}</ul>
  <div class="add"><button class="mode" data-do="mode" aria-label="Switch to ${other.toLowerCase()}" title="Switch to ${other.toLowerCase()}">${other}</button><a class="button bright" href="#/add" ${name === 'add' ? html`aria-current="page"` : ''}>${icons.plus}<span>Add rounds</span></a>${data.lastPhoneFile && html`<small><span class="long">Last from the </span><span class="phone">phone</span>: ${shortDate(today(new Date(data.lastPhoneFile)))}</small>`}</div></nav>`;
};
let asked = null;
const modeNow = () => asked ?? document.documentElement.dataset.mode;
const darkMac = matchMedia('(prefers-color-scheme: dark)');
darkMac.addEventListener('change', () => {
  if (!home || asked || home.settings.get('mode')) return;
  document.documentElement.dataset.mode = darkMac.matches ? 'dark' : 'light';
  draw({ keepPlace: true });
});
let revealed = null;
const numbersShown = () => new Map([...document.querySelectorAll('[data-count][data-key]')].map((n) => [n.dataset.key, n.dataset.count]));
function finishMotion() {
  finishCounting();
  home?.look?.finish();
}
const pages = () => ({
  '': overview,
  rounds: (app, detail) => (detail ? roundPage(app, detail) : roundList(app)),
  stats,
  bag,
  trends: (app) => trends(app, trendShown, parShown),
  training,
  handicap,
  lore,
  ...home.pages,
});
export function draw({ keepPlace = false } = {}) {
  const [where, detail] = route();
  const name = where in pages() ? where : '';
  const place = keepPlace ? window.scrollY : 0;
  const before = numbersShown();
  finishMotion();
  hideTip();
  if (!keepPlace) closeDrawer();
  forgetShots();
  forgetCharts();
  let body, top = '';
  const { rounds } = data;
  try {
    const everything = openBook(rounds, { level });
    const book = openBook(rounds, { ...since(filters.when), types: filters.types, course: filters.course, level });
    const filtered = book.entries.length < everything.entries.length;
    const app = { ...data, ...home.extra?.(), words: home.words, yours: home.yours, panels: home.panels ?? {}, level, quiz, lore: loreUp, penaltyBy, book, everything, allRounds: rounds, filtered, hours, session, gear, brought, allLeaks, allFindings, removed: rounds.filter((r) => r.archived).length };
    body = home.first?.(name, app) ?? pages()[name](app, detail);
    if (body?.body !== undefined) ({ band: top, body } = body);
    alarmBox.hidden = true;
  } catch (error) {
    alarm(error);
    bar.innerHTML = html`<div class="wrap">${menu(name)}</div>`;
    band.replaceChildren();
    page.replaceChildren();
    return;
  }
  const inside = (Boolean(detail) && name !== 'stats' && name !== 'bag') || name === 'lore' || home.inside?.(name);
  bar.innerHTML = html`<div class="wrap">${menu(name)}</div>`;
  band.innerHTML = html`${home.notice?.(name)}<div class="wrap">${!inside && html`<div class="head"><div class="title"><h1>${TITLES[name]}</h1>${levelPicker(level)}</div>${FILTERED.includes(name) && filterRow()}</div>`}${top}</div>`;
  page.innerHTML = html`${body}`;
  document.title = name ? `${TITLES[name]} · Strokes gained` : 'Strokes gained';
  const here = name === 'lore' ? name : location.hash, again = revealed === here;
  revealed = here;
  home.look?.dress({ page: name, again });
  drawCharts();
  window.scrollTo(0, place);
  home.look?.settle({ page: name, again, here, up: showFact });
  if (!again) return;
  for (const number of document.querySelectorAll('[data-count][data-key]')) {
    const was = before.get(number.dataset.key);
    if (was !== undefined && was !== number.dataset.count) number.dataset.from = was;
  }
  reveal(document.body, { moved: true });
}
function filterRow() {
  const { rounds } = data;
  const years = [...new Set(rounds.filter((r) => !r.archived).map((r) => r.date.slice(0, 4)))].sort().reverse();
  const courses = [...new Set(rounds.filter((r) => !r.archived).map((r) => r.course).filter(Boolean))].sort();
  const option = (value, words, now) => html`<option value="${value}" ${value === now ? html`selected` : ''}>${words}</option>`;
  return html`<div class="filters">
    <select data-do="filter" name="when" aria-label="Dates">${option('', 'All dates', filters.when)}${option('d30', 'Last 30 days', filters.when)}${option('d90', 'Last 90 days', filters.when)}${years.map((y) => option(y, y, filters.when))}</select>
    <div class="switch" role="group" aria-label="Kinds of round">${ROUND_TYPES.map((t) => html`<button data-do="type" data-which="${t}" aria-pressed="${yesNo(filters.types.includes(t))}">${capital(t)}</button>`)}</div>
    <select data-do="filter" name="course" aria-label="Course">${option('', 'All courses', filters.course)}${courses.map((c) => option(c, c, filters.course))}</select>
  </div>`;
}
function more(slides) {
  const past = slides.scrollLeft > 2, ahead = slides.scrollLeft < slides.scrollWidth - slides.clientWidth - 2;
  slides.dataset.more = [past && 'left', ahead && 'right'].filter(Boolean).join(' ');
}
function drawCharts() {
  for (const box of document.querySelectorAll('.chart')) {
    const { draw: drawOne, data } = chartAt(Number(box.dataset.chart));
    box.innerHTML = drawOne(data, Math.max(240, Math.floor(box.clientWidth)));
    const { shown, of } = box.querySelector('.shown')?.dataset ?? {};
    const words = box.parentElement.querySelector('.latest-of');
    if (words) words.textContent = shown < Number(of) ? `, latest ${shown} of ${of}` : '';
    const slides = box.querySelector('.slides');
    if (slides) { slides.scrollLeft = slides.scrollWidth; more(slides); slides.addEventListener('scroll', () => more(slides), { passive: true }); }
  }
}
let resizing, wide = Math.round(document.body.getBoundingClientRect().width);
new ResizeObserver(([{ contentRect }]) => {
  if (Math.round(contentRect.width) === wide) return;
  wide = Math.round(contentRect.width);
  clearTimeout(resizing);
  resizing = setTimeout(drawCharts, 80);
}).observe(document.body);
let lastY = scrollY, travel = 0, looking = false;
const showBar = () => bar.classList.remove('away');
addEventListener('scroll', () => {
  if (looking) return;
  looking = true;
  requestAnimationFrame(() => {
    looking = false;
    const y = scrollY, moved = y - lastY;
    lastY = y;
    bar.classList.toggle('lifted', y > 2);
    if (y <= bar.offsetHeight || moved < 0) { travel = 0; showBar(); return; }
    travel += moved;
    if (travel > 12 && !bar.contains(document.activeElement)) bar.classList.add('away');
  });
}, { passive: true });
addEventListener('pointermove', (event) => { if (event.clientY < 16) showBar(); }, { passive: true });
bar.addEventListener('focusin', showBar);
addEventListener('wheel', (event) => { if (event.deltaY < -1) showBar(); }, { passive: true });
addEventListener('keydown', (event) => { if (['PageUp', 'ArrowUp', 'Home'].includes(event.key) && !event.target.closest?.('input, select, textarea')) showBar(); });
let cameFrom = null;
function openDrawer(n) {
  const { title, shots, rounds: over } = shotsBehind(n);
  const g = group(shots);
  const sorted = [...shots].sort((a, b) => b.date.localeCompare(a.date) || a.roundId.localeCompare(b.roundId) || a.hole - b.hole || a.number - b.number);
  let last = '';
  cameFrom = document.activeElement;
  drawer.hidden = false;
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-label', title);
  drawer.innerHTML = html`<header><h2>${title}</h2><button class="quiet" data-do="closeDrawer" aria-label="Close">${icons.close}</button></header>
    <p class="sum"><b>${sg(g.total)}</b><span>${plural(g.count, 'shot')}${over > 1 ? html`, or ${sg(g.total / over)} a round over ${over} rounds` : g.count > 1 ? html`, ${sg(g.average)} each` : ''}</span></p>
    <ol>${sorted.map((s) => {
      const heading = s.roundId !== last;
      last = s.roundId;
      return html`${heading && html`<li class="heading"><a href="#/rounds/${s.roundId}">${s.course || 'Round'}, ${shortDate(s.date)}</a></li>`}
        <li>${dot(s.category)}<span><b>Hole ${s.hole}, shot ${s.number}</b><small>${LIE_NAMES[s.lie]}${s.thick ? ' (thick)' : ''}, ${distanceOf(s)} ${s.holed ? 'and holed' : `to ${LIE_NAMES[s.next.lie].toLowerCase()}, ${distanceOf(s.next)}`}${s.penalty ? `, ${plural(s.penalty.strokes, 'penalty stroke')}` : ''}</small></span>${sg(s.strokesGained)}</li>`;
    })}</ol>`;
  drawer.querySelector('button').focus();
}
function closeDrawer() {
  if (drawer.hidden) return;
  drawer.hidden = true;
  if (cameFrom?.isConnected) cameFrom.focus();
}
let told = [];
function showTip(mark, x, y) {
  const [first, ...rest] = mark.dataset.tip.split('|');
  if (tip.hidden || tip.dataset.says !== mark.dataset.tip) {
    tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: first }), ...rest.map((words) => Object.assign(document.createElement('span'), { textContent: words })));
    tip.dataset.says = mark.dataset.tip;
    tip.hidden = false;
    pickOut(mark);
  }
  const box = tip.getBoundingClientRect();
  const stick = told.find((e) => e.classList.contains('stick'))?.getBoundingClientRect();
  const under = stick ? told.some((e) => e.dataset.grow === 'down') : y - box.height - 14 < 8;
  const at = stick ? [stick.x + stick.width / 2, under ? stick.bottom + 7 : stick.top - box.height - 7] : [x, under ? y + 18 : y - box.height - 14];
  const left = Math.max(8, Math.min(document.documentElement.clientWidth - box.width - 8, at[0] - box.width / 2));
  tip.style.left = `${left}px`;
  tip.style.top = `${at[1]}px`;
  tip.style.setProperty('--point', `${Math.max(12, Math.min(box.width - 12, at[0] - left))}px`);
  tip.classList.toggle('over', !under);
}
function pickOut(mark) {
  for (const e of told) e.classList.remove('told');
  told = mark?.dataset.bar === undefined ? [] : [...mark.closest('svg').querySelectorAll(`[data-of="${mark.dataset.bar}"]`)];
  for (const e of told) e.classList.add('told');
}
const hideTip = () => { if (tip.hidden) return; tip.hidden = true; pickOut(null); };
let pointer = null;
function tipAt(x, y, at = document.elementFromPoint(x, y)) {
  const mark = at?.closest?.('[data-tip]');
  if (mark) showTip(mark, x, y);
  else hideTip();
}
document.addEventListener('pointermove', (event) => { pointer = [event.clientX, event.clientY]; tipAt(...pointer, event.target); });
addEventListener('scroll', () => {
  if (tip.hidden) return;
  if (pointer) return tipAt(...pointer);
  const mark = document.activeElement.closest('[data-tip]');
  if (!mark) return hideTip();
  const box = mark.getBoundingClientRect();
  showTip(mark, box.x + box.width / 2, box.y);
}, { passive: true, capture: true });
document.addEventListener('focusin', (event) => {
  const mark = event.target.closest?.('[data-tip]');
  if (!mark || !mark.matches(':focus-visible')) return;
  const box = mark.getBoundingClientRect();
  pointer = null;
  showTip(mark, box.x + box.width / 2, box.y);
});
document.addEventListener('focusout', hideTip);
document.addEventListener('keydown', (event) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key], bar = event.target.closest?.('.hit[data-bar]');
  if (!step || !bar) return;
  event.preventDefault();
  const all = [...bar.closest('svg').querySelectorAll('.hit[data-bar]')], next = all[all.indexOf(bar) + step];
  if (!next) return;
  [bar.tabIndex, next.tabIndex] = [-1, 0];
  next.focus();
});
const newId = (date) => `note-${date}-${Math.random().toString(36).slice(2, 8)}`;
async function saveNote(note, { id = newId(note.date), baseVersion = 0 } = {}) {
  await home.saveNote(id, note, baseVersion);
  await load();
  draw({ keepPlace: true });
}
function drawAnd(next) {
  draw({ keepPlace: true });
  document.querySelector(next)?.focus({ preventScroll: true });
}
function showFact(to) {
  loreUp.fact = to;
  document.querySelectorAll('.fact').forEach((fact, i) => {
    fact.classList.toggle('on', i === to);
    fact.inert = i !== to;
    if (i === to) fact.removeAttribute('aria-hidden'); else fact.setAttribute('aria-hidden', 'true');
  });
  document.querySelectorAll('.dates button').forEach((day, i) => (i === to ? day.setAttribute('aria-current', 'true') : day.removeAttribute('aria-current')));
}
async function bringIn(file) {
  if (!file) return;
  try {
    brought = await home.bringIn(file);
    await load();
  } catch (error) {
    brought = { error: error.message };
  }
  draw({ keepPlace: true });
}
const forms = {
  change: ({ date, text }) => saveNote({ kind: 'change', date, text: text.trim() }),
  practice: ({ date, result }, form) => saveNote({ kind: 'practice', date, drill: form.dataset.drill, result: Number(result) }),
  index({ date, index }) {
    const read = readIndex(index);
    if (read === undefined || read === null) return home.words.indexLike;
    return saveNote({ kind: 'index', date, index: read });
  },
};
const doing = {
  mode: () => {
    asked = modeNow() === 'dark' ? 'light' : 'dark';
    keep('mode', asked);
    const turnOver = () => { document.documentElement.dataset.mode = asked; draw({ keepPlace: true }); };
    if (home.look) home.look.turn(asked, turnOver); else turnOver();
  },
  go: ({ to }) => { location.hash = to; },
  peek: ({ n }) => openDrawer(Number(n)),
  guess: ({ question, pick }) => { quiz = { ...quiz, guesses: { ...quiz.guesses, [question]: Number(pick) }, fresh: question }; drawAnd(`[data-question="${question}"] .reveal`); quiz.fresh = null; },
  askAgain: ({ question }) => { const { [question]: _, ...rest } = quiz.guesses; quiz = { ...quiz, guesses: rest, fresh: question }; drawAnd(`.option[data-question="${question}"]`); quiz.fresh = null; },
  moreGuesses: () => { quiz = { ...NO_GUESSES, turn: quiz.turn + 1 }; drawAnd('.option'); },
  week: ({ by }, button) => {
    loreUp = { ...loreUp, week: Number(by) ? loreUp.week + Number(by) : 0, fact: 0 };
    const again = button.matches('[data-by="0"]') ? '[data-by="-1"]' : `[data-by="${by}"]`;
    if (!home.look?.week?.(Number(by), () => drawAnd(again))) drawAnd(again);
  },
  fact: ({ to }, button) => {
    const from = loreUp.fact;
    if (Number(to) === from) return;
    if (!home.look?.leaf({ from, to: Number(to) })) showFact(Number(to));
    if (button.matches('.next')) document.querySelector('.fact.on .next')?.focus({ preventScroll: true });
  },
  allWins: (_, button) => { loreUp.wins = !loreUp.wins; button.closest('.card').classList.toggle('open', loreUp.wins); button.setAttribute('aria-expanded', yesNo(loreUp.wins)); },
  closeDrawer,
  allLeaks: (_, button) => { allLeaks = !allLeaks; button.closest('.card').classList.toggle('open', allLeaks); button.setAttribute('aria-expanded', yesNo(allLeaks)); },
  allFindings: (_, button) => { allFindings = !allFindings; button.closest('.card').classList.toggle('open', allFindings); button.setAttribute('aria-expanded', yesNo(allFindings)); },
  clearFilters: () => { filters = { ...NO_FILTERS }; draw(); },
  type: ({ which }) => { filters.types = filters.types.includes(which) ? filters.types.filter((t) => t !== which) : [...filters.types, which]; draw({ keepPlace: true }); },
  showTrend: ({ which }) => { trendShown = which; draw({ keepPlace: true }); },
  showParTrend: ({ par }) => { parShown = Number(par); draw({ keepPlace: true }); },
  showPenaltyBy: ({ which }) => { penaltyBy = which; draw({ keepPlace: true }); },
  hours: ({ by }) => { hours = Math.max(1, Math.min(14, hours + Number(by))); keep('hours', hours); draw({ keepPlace: true }); },
  session: ({ to }) => { session = Number(to); keep('session', session); draw({ keepPlace: true }); },
  removeNote: ({ id }) => {
    const { id: _, version, savedAt, ...note } = data.notes.find((n) => n.id === id);
    return saveNote({ ...note, archived: true }, { id, baseVersion: version });
  },
  savePicture: async ({ id }, button) => {
    button.disabled = true;
    try {
      await savePicture(document.querySelector('.roundcard'), `${id}.png`);
      at('saved').textContent = 'Saved to your Downloads folder.';
    } finally {
      button.disabled = false;
    }
  },
};
const changing = {
  filter: (_, control) => { filters[control.name] = control.value; draw({ keepPlace: true }); },
  level: (_, control) => { level = levelOf(control.value); levelPicked = true; keep('level', level); draw({ keepPlace: true }); },
  gear: (_, box) => { gear = box.checked ? [...gear, box.value] : gear.filter((g) => g !== box.value); keep('gear', gear); draw({ keepPlace: true }); },
  pickFile: (_, input) => bringIn(input.files[0]),
};
document.addEventListener('pointerdown', () => finishMotion(), { capture: true });
document.addEventListener('keydown', () => finishMotion(), { capture: true });
document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-do]');
  const what = target && (doing[target.dataset.do] ?? home.doing?.[target.dataset.do]);
  if (what && !event.target.closest('a')) return what(target.dataset, target);
  if (!drawer.hidden && !event.target.closest('#drawer')) closeDrawer();
});
document.addEventListener('change', (event) => {
  const { do: what } = event.target.dataset;
  (changing[what] ?? home.changing?.[what])?.(event.target.dataset, event.target);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') { closeDrawer(); hideTip(); }
  const mark = event.target.closest?.('.hit[data-do]');
  if (mark && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); doing[mark.dataset.do](mark.dataset, mark); }
});
document.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = forms[event.target.dataset.form] ?? home.forms[event.target.dataset.form];
  Promise.resolve(form(Object.fromEntries(new FormData(event.target)), event.target))
    .then((problem) => { if (typeof problem === 'string') at('problem').textContent = problem; })
    .catch(alarm);
});
for (const kind of ['dragover', 'drop']) document.addEventListener(kind, (event) => {
  const box = event.target.closest?.('#drop');
  event.preventDefault();
  if (kind === 'drop' && box) bringIn(event.dataTransfer.files[0]);
});
let shown = route()[0];
function moved() {
  brought = null;
  home.moved?.();
  const stay = shown === 'lore' && route()[0] === 'lore';
  shown = route()[0];
  if (shown === 'lore') loreUp = stay ? { ...LORE_SHUT, week: loreUp.week, fact: loreUp.fact } : { ...LORE_SHUT };
  const picking = document.activeElement?.matches('.months button');
  draw({ keepPlace: stay });
  if (!stay) return;
  if (picking) document.querySelector('.months [aria-pressed="true"]')?.focus({ preventScroll: true });
}
export const settled = () => !document.querySelector('form :focus') && !home.busy?.();
const refresh = async () => { if (document.visibilityState === 'visible' && settled()) { await load(); draw({ keepPlace: true }); } };
export async function start(where) {
  home = where;
  readSettings();
  await home.look?.ready;
  window.addEventListener('hashchange', moved);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pageshow', (event) => { if (event.persisted) refresh(); });
  try {
    await load();
    draw();
    home.opened?.();
  } catch (error) {
    alarm(error);
  }
  document.body.dataset.ready = 'yes';
}
