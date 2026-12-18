import { broughtIn, whatsNew } from '../desktop/bring-in.js';
import { checkNote } from '../desktop/notes.js';
import { makeExport } from '../logger/backup.js';
import { isId } from '../shared/ids.js';
const DATABASE = 'strokes-gained-stats';
const DATABASE_VERSION = 1;
const KINDS = ['rounds', 'courses', 'notes'];
const PATIENCE = 8000;
const BIGGEST = 20_000_000;
export function memoryShelf({ rounds = [], courses = [], notes = [], about = {} } = {}) {
  let held = { rounds, courses, notes, about };
  return {
    lasts: false,
    all: async () => structuredClone(held),
    add: async (news) => {
      held = { ...Object.fromEntries(KINDS.map((kind) => [kind, [...held[kind], ...(news[kind] ?? [])]])), about: { ...held.about, ...news.about } };
    },
    clear: async () => { held = { rounds: [], courses: [], notes: [], about: {} }; },
  };
}
export function browserShelf({ patience = PATIENCE } = {}) {
  let connection = null;
  const connect = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      for (const kind of KINDS) request.result.createObjectStore(kind, { keyPath: ['id', 'version'] });
      request.result.createObjectStore('about');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      request.result.onclose = () => { connection = null; };
      resolve(request.result);
    };
  });
  async function work(mode, doing) {
    const database = await inTime((connection ??= connect()), patience).catch((error) => { connection = null; throw error; });
    return inTime(new Promise((resolve, reject) => {
      const transaction = database.transaction([...KINDS, 'about'], mode, { durability: 'strict' });
      let refusal;
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(refusal ?? transaction.error ?? new Error("The browser's storage stopped partway."));
      doing((name) => transaction.objectStore(name), (why) => { refusal = why; transaction.abort(); });
    }), patience);
  }
  return {
    lasts: true,
    async all() {
      const held = { about: {} };
      await work('readonly', (store) => {
        for (const kind of KINDS) store(kind).getAll().onsuccess = ({ target }) => { held[kind] = target.result; };
        store('about').openCursor().onsuccess = ({ target: { result: at } }) => { if (at) { held.about[at.key] = at.value; at.continue(); } };
      });
      return held;
    },
    async add(news) {
      try {
        await work('readwrite', (store, refuse) => {
          for (const kind of KINDS) for (const item of news[kind] ?? []) {
            store(kind).get([item.id, item.version]).onsuccess = ({ target }) => {
              if (!target.result) store(kind).add(item);
              else if (alike(target.result) !== alike(item)) refuse(new Error('This was changed in another tab since you opened it. Reload the page and try again. Nothing was changed.'));
            };
          }
          for (const [name, value] of Object.entries(news.about ?? {})) store('about').put(value, name);
        });
      } catch (error) {
        if (error?.name !== 'QuotaExceededError') throw error;
        throw new Error("This browser has no room left to keep that, so nothing was added. What was already here is safe. Free up some space on this computer, then try again.");
      }
    },
    clear: () => work('readwrite', (store) => { for (const name of [...KINDS, 'about']) store(name).clear(); }),
  };
}
function inTime(promise, ms) {
  let timer;
  const tooLong = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("The browser's storage isn't answering.")), ms); });
  return Promise.race([promise, tooLong]).finally(() => clearTimeout(timer));
}
const alike = (value) => JSON.stringify(value, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
function latest(versions) {
  const newest = new Map();
  for (const item of versions) if (!(newest.get(item.id)?.version >= item.version)) newest.set(item.id, item);
  return [...newest.values()];
}
function newNotes(inFile, here) {
  const held = new Map(here.map((note) => [`${note.id} v${note.version}`, note]));
  const changedBoth = new Set(), found = [];
  for (const note of inFile) {
    try {
      if (!isId('note', note?.id) || !Number.isInteger(note.version)) throw new Error();
      checkNote(note);
    } catch {
      throw new Error('That file is damaged: something in it is incomplete. Nothing was brought in.');
    }
    const same = held.get(`${note.id} v${note.version}`);
    if (!same) found.push(note);
    else if (alike(same) !== alike(note)) changedBoth.add(note.id);
  }
  return found.filter((note) => !changedBoth.has(note.id));
}
export async function openKeep({ shelf = null, patience } = {}) {
  if (!shelf) {
    shelf = browserShelf({ patience });
    try {
      await shelf.all();
    } catch {
      shelf = memoryShelf();
    }
  }
  return {
    lasts: shelf.lasts,
    async load() {
      const { rounds, courses, notes, about } = await shelf.all();
      return { rounds: latest(rounds), courses: latest(courses), notes: latest(notes), level: about.level ?? null, lastPhoneFile: about.lastFile ?? null };
    },
    async bringIn(text, now = new Date()) {
      if (text.length > BIGGEST) throw new Error('That file is too big to be an export from the phone.');
      const kept = await shelf.all();
      const found = whatsNew(text, kept);
      const file = JSON.parse(text);
      const notes = newNotes(file.notes ?? [], kept.notes);
      const anything = found.rounds.length + found.courses.length + notes.length > 0;
      const level = file.settings?.level;
      const about = { ...(level && { level }), ...(anything && { lastFile: now.toISOString() }) };
      if (anything || level) await shelf.add({ rounds: found.rounds, courses: found.courses, notes, about });
      return {
        ...broughtIn(found), notes: new Set(notes.map((n) => n.id)).size, settings: file.website ?? null,
        empty: !file.rounds?.length && !file.notes?.length, unfinished: (file.drafts ?? []).filter((d) => !d.discarded).length,
      };
    },
    async saveNote(id, note, baseVersion) {
      if (!isId('note', id)) throw new Error('That is not a valid note ID.');
      const { notes } = await shelf.all();
      const at = Math.max(0, ...notes.filter((n) => n.id === id).map((n) => n.version));
      if (at !== baseVersion) throw new Error('This was changed in another tab since you opened it. Reload the page and try again.');
      await shelf.add({ notes: [{ ...checkNote(note), id, version: at + 1, savedAt: new Date().toISOString() }] });
    },
    async backup(website, now = new Date()) {
      const { rounds, courses, notes, about } = await shelf.all();
      const file = JSON.parse(makeExport({ settings: about.level ? { level: about.level } : {}, drafts: [], rounds, courses }, now));
      return JSON.stringify({ ...file, notes, website }, null, 2);
    },
    clear: () => shelf.clear(),
  };
}
