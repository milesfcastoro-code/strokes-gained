import { at, draw, load, start, startOver } from '../desktop/app.js';
import { look as table } from '../desktop/looks/table/look.js';
import { html } from '../desktop/ui.js';
import { add } from './add.js';
import { openExamples } from './examples.js';
import { openKeep } from './keep.js';
import { saidOf, welcome } from './welcome.js';
import { WORDS } from './words.js';
import { movedTo } from '../logger/words.js';
const PREFIX = 'strokes-gained-stats:';
const mine = await openKeep();
let examples = null;
let picked = {};
let clearing = false, cleared = false;
let empty = true;
const moved = movedTo();
let arrived = '';
const settings = {
  get(name) {
    if (examples && name !== 'mode') return picked[name] ?? null;
    try { return JSON.parse(localStorage.getItem(PREFIX + name)); } catch { return null; }
  },
  set(name, value) {
    if (examples && name !== 'mode') { picked[name] = value; return; }
    try { localStorage.setItem(PREFIX + name, JSON.stringify(value)); } catch {  }
  },
};
const KEPT_SETTINGS = ['level', 'hours', 'gear'];
const here = () => examples ?? mine;
async function look(on) {
  examples = on ? await openExamples() : null;
  picked = {};
  startOver();
  await load();
  if (location.hash.replace(/^#\/?/, '')) location.hash = '#/';
  else draw();
}
function download(text, name) {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
const doing = {
  lookAround: () => look(true),
  stopLooking: () => look(false),
  async saveBackup({ said = 'saved' }) {
    const day = new Date().toLocaleDateString('en-CA');
    download(await mine.backup(Object.fromEntries(KEPT_SETTINGS.map((name) => [name, settings.get(name)]).filter(([, value]) => value !== null))), `strokes-gained-backup-${day}.json`);
    at(said).textContent = 'Saved to your downloads.';
  },
  async clearEverything({ sure }) {
    clearing = !sure;
    if (sure) {
      await mine.clear();
      try { for (const name of Object.keys(localStorage)) if (name.startsWith(PREFIX) && name !== `${PREFIX}mode`) localStorage.removeItem(name); } catch {  }
      cleared = true;
      startOver();
      await load();
    }
    draw({ keepPlace: true });
  },
  keepEverything: () => { clearing = false; draw({ keepPlace: true }); },
};
function movedNote() {
  if (!moved) return '';
  const mineHere = !examples && !empty;
  return html`<div class="notice" role="note"><div class="wrap"><p><b>This site is at ${moved.stats} now.</b> ${mineHere && 'Your rounds here are safe. To bring them over, save a backup file, then drop it in the box there.'} <em id="carried" role="status"></em></p><span>${mineHere && html`<button data-do="saveBackup" data-said="carried">Save a backup file</button>`}<a href="https://${moved.stats}/">Open the new site</a></span></div></div>`;
}
function notice(name) {
  const note = movedNote();
  if (examples) {
    return html`<div class="notices">${note}<div class="notice" role="note"><div class="wrap"><p><b>Example rounds.</b> A made-up golfer on made-up courses, to look around in.</p><span><a href="#/add">Add your own file</a><button data-do="stopLooking">Stop looking around</button></span></div></div></div>`;
  }
  if (name === 'add' || empty) return note && html`<div class="notices">${note}</div>`;
  const said = [note, arrived && html`<div class="notice" role="status"><div class="wrap"><p><b>${arrived} added.</b> ${mine.lasts && "They're kept in this browser only."}</p></div></div>`,
    !mine.lasts && html`<div class="notice" role="note"><div class="wrap"><p><b>Nothing will be kept.</b> This browser isn't letting the site store anything, maybe because the window is private. Your rounds are gone from here when you close the page.</p></div></div>`].filter(Boolean);
  return said.length > 0 && html`<div class="notices">${said}</div>`;
}
await start({
  look: table, settings, words: WORDS, yours: { gear: ['green', 'range'] }, pages: { add }, forms: {}, doing, notice,
  async load() {
    const all = await here().load();
    empty = !all.rounds.length;
    return all;
  },
  saveNote: (id, note, baseVersion) => here().saveNote(id, note, baseVersion),
  async bringIn(file) {
    cleared = false;
    if (file.size > 20_000_000) throw new Error('That file is too big to be an export from the phone.');
    const brought = await mine.bringIn(await file.text());
    arrived = saidOf(brought);
    navigator.storage?.persist?.().catch(() => {});
    if (brought.empty) return brought;
    const restored = !examples && KEPT_SETTINGS.filter((name) => brought.settings?.[name] !== undefined && settings.get(name) === null);
    if (examples) [examples, picked] = [null, {}];
    for (const name of restored || []) settings.set(name, brought.settings[name]);
    if (!restored || restored.length) startOver();
    return brought;
  },
  extra: () => ({ examples: Boolean(examples), lasts: mine.lasts, clearing, cleared }),
  inside: (name) => name === '' && empty,
  first: (name, app) => (name === '' && empty ? welcome(app) : null),
  moved: () => { clearing = false; cleared = false; arrived = ''; },
});
