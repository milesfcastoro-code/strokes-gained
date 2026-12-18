// Everything the app remembers, kept on the phone: settings, unfinished rounds, and every version of every saved round
// and course (SPEC.md R30 and R31). None of it needs a signal.
//
// It's kept in the phone's database, which says when something has really been written down. Unfinished rounds are kept
// twice: each is also copied to a second, simpler place the instant it changes, before the database has answered. When
// the app opens, whichever copy of a round is newer is the one it carries on with.
//
// Saved rounds and courses are only ever added to. Nothing here can change or remove one.

export const DEFAULT_SETTINGS = { feetPerPace: 3, clubEveryShot: false, simplified: false, sgDuringRound: true, level: 'tour', dark: false, lastExport: null, state: '', officialIndex: '', tourSeen: false };

/** Newest version of each thing, from a list of all versions. */
export function latest(versions) {
  const newest = new Map();
  for (const item of versions) if (!(newest.get(item.id)?.version >= item.version)) newest.set(item.id, item);
  return [...newest.values()];
}

const DATABASE = 'strokes-gained';
// Going up a number is how the shape of the database changes. Copy the old data somewhere safe first (R31).
const DATABASE_VERSION = 1;
const KEYS = { drafts: 'id', rounds: ['id', 'version'], courses: ['id', 'version'] };
const EVERYTHING = [...Object.keys(KEYS), 'settings'];
// Two more things in the settings store, each under its own name. Adding them changes nothing about how rounds are kept.
const GOOGLE = 'google sheet';
const GOOGLE_SENT = 'google sheet sent';

// How long the database gets to answer before it's treated as broken.
const PATIENCE = 8000;

/** patience is only ever changed by the tests. */
export function openStore({ patience = PATIENCE } = {}) {
  let connection = null;
  let queue = Promise.resolve();

  function connect() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        for (const [name, keyPath] of Object.entries(KEYS)) request.result.createObjectStore(name, { keyPath });
        request.result.createObjectStore('settings');
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const database = request.result;
        database.onversionchange = () => database.close();
        database.onclose = () => { connection = null; };
        resolve(database);
      };
    });
  }

  /** One transaction: all of it happens, or none of it. Finishes once it's written down for good. */
  async function once(names, mode, doing) {
    const opening = connection ??= connect();
    const database = await inTime(opening, patience);
    return inTime(new Promise((resolve, reject) => {
      const transaction = database.transaction(names, mode, { durability: 'strict' });
      let result;
      let refusal;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(refusal ?? transaction.error ?? new Error("The phone's storage stopped partway."));
      doing((name) => transaction.objectStore(name), (value) => { result = value; }, (why) => {
        refusal = why;
        transaction.abort();
      });
    }), patience);
  }

  /** Phones drop the connection while an app is in the background, so when something fails, connect again and retry. */
  function work(names, mode, doing) {
    const job = async () => {
      try {
        return await once(names, mode, doing);
      } catch (error) {
        if (error instanceof Refused) throw error;
        connection = null;
        return once(names, mode, doing);
      }
    };
    // One at a time, in order, so an older save that had to retry can't land on top of a newer one.
    const result = queue.then(job);
    queue = result.catch(() => {});
    return result;
  }

  /** Add a version of a round or course. Adding the very same thing twice is harmless; replacing one is refused. */
  function addVersion(store, refuse, item) {
    const look = store.get([item.id, item.version]);
    look.onsuccess = () => {
      if (!look.result) store.add(item);
      else if (JSON.stringify(look.result) !== JSON.stringify(item)) refuse(new Refused(`Version ${item.version} of this is already saved, and saved versions never change.`));
    };
  }

  return {
    async load() {
      const kept = await work(EVERYTHING, 'readonly', (store, done) => {
        const found = { settings: { ...DEFAULT_SETTINGS } };
        for (const name of Object.keys(KEYS)) {
          const request = store(name).getAll();
          request.onsuccess = () => { found[name] = request.result; };
        }
        const settings = store('settings').get('settings');
        settings.onsuccess = () => Object.assign(found.settings, settings.result);
        const onScreen = store('settings').get('on screen');
        onScreen.onsuccess = () => { found.onScreen = onScreen.result ?? null; };
        // The Google Sheet: kept beside the settings, not in them, so an export file never carries the address or code.
        const google = store('settings').get(GOOGLE);
        google.onsuccess = () => { found.google = google.result ?? null; };
        const sent = store('settings').get(GOOGLE_SENT);
        sent.onsuccess = () => { found.googleSent = sent.result ?? { keys: [], at: null }; };
        done(found);
      });
      kept.drafts = newestDrafts(kept, secondCopies.all());
      return kept;
    },

    saveSettings: (settings) => work(['settings'], 'readwrite', (store) => store('settings').put(settings, 'settings')),

    /** The Google Sheet's address and code, or null when it isn't connected (google-sheet.js). */
    saveGoogle: (connection) => work(['settings'], 'readwrite', (store) => store('settings').put(connection, GOOGLE)),

    /** Which saved versions the Google Sheet has said it has: { keys: ['round-... v2', ...], at }. */
    saveGoogleSent: (sent) => work(['settings'], 'readwrite', (store) => store('settings').put(sent, GOOGLE_SENT)),

    /** The unfinished round on the screen, or null. */
    saveOnScreen: (id) => work(['settings'], 'readwrite', (store) => store('settings').put(id, 'on screen')),

    /** Whether a second copy could be made is on the error if the first can't be. */
    async saveDraft(draft) {
      const copied = secondCopies.put(draft);
      try {
        await work(['drafts'], 'readwrite', (store) => store('drafts').put(draft));
      } catch (error) {
        throw Object.assign(new Error(error.message), { copied });
      }
    },

    /** A new version of a round. Its draft is finished with, in the same transaction, so there's never neither or both. */
    async saveRound(round) {
      await work(['rounds', 'drafts'], 'readwrite', (store, _, refuse) => {
        addVersion(store('rounds'), refuse, round);
        store('drafts').delete(round.id);
      });
      secondCopies.remove(round.id);
    },

    /** A new version of a round, leaving any unfinished edit of it alone. */
    addRound: (round) => work(['rounds'], 'readwrite', (store, _, refuse) => addVersion(store('rounds'), refuse, round)),

    saveCourse: (course) => work(['courses'], 'readwrite', (store, _, refuse) => addVersion(store('courses'), refuse, course)),

    /** Everything in an export file that isn't here yet: all of it, or none. */
    async bringIn({ rounds, courses, drafts }) {
      for (const draft of drafts) secondCopies.put(draft);
      await work(['rounds', 'courses', 'drafts'], 'readwrite', (store, _, refuse) => {
        for (const round of rounds) addVersion(store('rounds'), refuse, round);
        for (const course of courses) addVersion(store('courses'), refuse, course);
        for (const draft of drafts) store('drafts').put(draft);
      });
    },
  };
}

/** Saying no on purpose, which trying again won't change. */
class Refused extends Error {}

function inTime(promise, ms) {
  let timer;
  const tooLong = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("The phone's storage isn't answering.")), ms);
  });
  return Promise.race([promise, tooLong]).finally(() => clearTimeout(timer));
}

// ---------------------------------------------------------------- the second copy of each unfinished round

const PREFIX = 'strokes-gained-draft:';

const secondCopies = {
  put(draft) {
    try {
      localStorage.setItem(PREFIX + draft.id, JSON.stringify(draft));
      return true;
    } catch {
      return false;
    }
  },
  remove(id) {
    try {
      localStorage.removeItem(PREFIX + id);
    } catch { /* it'll be recognised as finished with when the app next opens */ }
  },
  all() {
    const found = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith(PREFIX)) found.push(readable(localStorage.getItem(key)));
      }
    } catch { /* the first copies are still there */ }
    return found.filter(Boolean);
  },
};

function readable(text) {
  try {
    const draft = JSON.parse(text);
    return draft?.id && draft.holes ? draft : null;
  } catch {
    return null;
  }
}

/** Each unfinished round, from whichever copy has had more done to it. */
export function newestDrafts({ drafts, rounds }, copies) {
  const newest = new Map(drafts.map((draft) => [draft.id, draft]));
  for (const copy of copies) {
    const here = newest.get(copy.id);
    // With no first copy, either it never got written or the round has been saved since. The saved round says which.
    const finished = !here && rounds.some((round) => round.id === copy.id && round.version > copy.baseVersion);
    if (!finished && !(here?.rev >= copy.rev)) newest.set(copy.id, copy);
  }
  return [...newest.values()].sort((a, b) => ((a.savedAt ?? '') < (b.savedAt ?? '') ? 1 : -1));
}
