import { readIndex } from '../engine/handicap.js';
import { DEFAULT_LEVEL, IdentityError, levelOf } from '../engine/index.js';
import { group, openBook } from '../engine/stats.js';
import { finish as finishMotion, reveal } from '../shared/motion.js';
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
const NAV = [['', 'Overview', 'home'], ['rounds', 'Rounds', 'rounds'], ['stats', 'Stats', 'stats'], ['bag', 'Bag', 'bag'], ['trends', 'Trends', 'trends'], ['training', 'Training', 'training'], ['handicap', 'Handicap', 'handicap'], ['courses', 'Courses', 'courses'], ['lore', 'Clubhouse Lore', 'lore']];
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
let quiz = { guesses: {}, turn: 0 };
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
  [trendShown, parShown, penaltyBy, quiz, allLeaks, allFindings] = ['total', 3, 'part', { guesses: {}, turn: 0 }, false, false];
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
  const other = document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark';
  return html`<nav class="menu" aria-label="Pages"><a class="wordmark" href="#/" aria-label="Strokes gained, the Overview">${icons.mark}<span>Strokes gained</span></a>
  <ul>${NAV.filter(([id]) => id in pages()).map(([id, words, icon]) => html`<li><a href="#/${id}" ${id === name ? html`aria-current="page"` : ''}>${icons[icon]}<span>${words}</span></a></li>`)}</ul>
  <div class="add"><button class="mode" data-do="mode" data-to="${other}" aria-label="Switch to ${other} mode" title="Switch to ${other} mode">${other === 'light' ? icons.sun : icons.moon}</button><a class="button bright" href="#/add" ${name === 'add' ? html`aria-current="page"` : ''}>${icons.add}Add rounds</a>${data.lastPhoneFile && html`<small><span class="long">Last from the </span><span class="phone">phone</span>: ${shortDate(today(new Date(data.lastPhoneFile)))}</small>`}</div></nav>`;
};
const darkMac = matchMedia('(prefers-color-scheme: dark)');
darkMac.addEventListener('change', () => {
  if (!home || home.settings.get('mode')) return;
  document.documentElement.dataset.mode = darkMac.matches ? 'dark' : 'light';
  draw({ keepPlace: true });
});
const RISING = ['.card', '.tiles', '.tile', '.parcol', '.parline > div', '.leak', '.findings li', '.practice li', '.latest', 'tbody tr', '.drill', '.session', '.steps li',
  '.on-course li', '.results li', '.history li', '.tidbits li', '.question', '.shotrow', '.counts > div', '.form-row', '.changes li', '.pad',
  '.picks li', '.how-to li', '.train', '.cardview', '.card > :not(header)', '> .footnote'].map((piece) => `main ${piece}`).join(', ');
const ENTERING = 'main .card, main .tiles';
let revealed = null;
const numbersShown = () => new Map([...document.querySelectorAll('[data-count][data-key]')].map((n) => [n.dataset.key, n.dataset.count]));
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
    const app = { ...data, ...home.extra?.(), words: home.words, yours: home.yours, panels: home.panels ?? {}, level, quiz, penaltyBy, book, everything, allRounds: rounds, filtered, hours, session, gear, brought, allLeaks, allFindings, removed: rounds.filter((r) => r.archived).length };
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
  const inside = (Boolean(detail) && name !== 'stats' && name !== 'lore' && name !== 'bag') || home.inside?.(name);
  bar.innerHTML = html`<div class="wrap">${menu(name)}</div>`;
  band.innerHTML = html`<div class="wrap">${home.notice?.(name)}${!inside && html`<div class="head"><div class="title"><h1>${TITLES[name]}</h1>${levelPicker(level)}</div>${FILTERED.includes(name) && filterRow()}</div>`}${top}</div>`;
  page.innerHTML = html`${body}`;
  document.title = name ? `${TITLES[name]} · Strokes gained` : 'Strokes gained';
  drawCharts();
  window.scrollTo(0, place);
  if (revealed !== location.hash) {
    revealed = location.hash;
    reveal(document.body, { glide: RISING, enter: ENTERING });
  } else {
    for (const number of document.querySelectorAll('[data-count][data-key]')) {
      const was = before.get(number.dataset.key);
      if (was !== undefined && was !== number.dataset.count) number.dataset.from = was;
    }
    reveal(document.body, { moved: true, glide: RISING });
  }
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
function drawCharts() {
  for (const box of document.querySelectorAll('.chart')) {
    const { draw: drawOne, data } = chartAt(Number(box.dataset.chart));
    box.innerHTML = drawOne(data, Math.max(280, Math.floor(box.clientWidth)));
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
function showTip(mark, x, y) {
  const [first, ...rest] = mark.dataset.tip.split('|');
  tip.replaceChildren(Object.assign(document.createElement('b'), { textContent: first }), ...rest.map((words) => Object.assign(document.createElement('span'), { textContent: words })));
  tip.hidden = false;
  const box = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(innerWidth - box.width - 8, x - box.width / 2))}px`;
  tip.style.top = `${y - box.height - 14 < 8 ? y + 18 : y - box.height - 14}px`;
}
const hideTip = () => { tip.hidden = true; };
document.addEventListener('pointermove', (event) => {
  const mark = event.target.closest?.('[data-tip]');
  if (mark) showTip(mark, event.clientX, event.clientY);
  else hideTip();
});
document.addEventListener('focusin', (event) => {
  const mark = event.target.closest?.('[data-tip]');
  if (!mark || !mark.matches(':focus-visible')) return;
  const box = mark.getBoundingClientRect();
  showTip(mark, box.x + box.width / 2, box.y);
});
document.addEventListener('focusout', hideTip);
const newId = (date) => `note-${date}-${Math.random().toString(36).slice(2, 8)}`;
async function saveNote(note, { id = newId(note.date), baseVersion = 0 } = {}) {
  await home.saveNote(id, note, baseVersion);
  await load();
  draw({ keepPlace: true });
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
  mode: ({ to }) => {
    keep('mode', to);
    document.documentElement.dataset.mode = to;
    draw({ keepPlace: true });
  },
  go: ({ to }) => { location.hash = to; },
  peek: ({ n }) => openDrawer(Number(n)),
  guess: ({ question, pick }) => { quiz.guesses = { ...quiz.guesses, [question]: Number(pick) }; draw({ keepPlace: true }); },
  moreGuesses: () => { quiz = { guesses: {}, turn: quiz.turn + 1 }; draw({ keepPlace: true }); },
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
  draw({ keepPlace: stay });
}
export const settled = () => !document.querySelector('form :focus') && !home.busy?.();
const refresh = async () => { if (document.visibilityState === 'visible' && settled()) { await load(); draw({ keepPlace: true }); } };
export async function start(where) {
  home = where;
  readSettings();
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
