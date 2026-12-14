// The export file: everything on the phone, in full (SPEC.md R32). Reading one back in never replaces anything.

const FORMAT = 'strokes-gained-export';

/** kept is what store.load() gives. */
export function makeExport({ settings, drafts, rounds, courses }, now = new Date()) {
  return JSON.stringify({ format: FORMAT, formatVersion: 1, exportedAt: now.toISOString(), settings, drafts, rounds, courses }, null, 2);
}

export const exportName = (now = new Date()) =>
  `strokes-gained-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.json`;

/** Just one round, every version of it. */
export const onlyRound = (kept, id) => ({ ...kept, drafts: [], rounds: kept.rounds.filter((r) => r.id === id), courses: [] });

/** The same thing written with its keys in another order is still the same thing. */
const alike = (value) => JSON.stringify(value, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

/**
 * What an export file has that the phone doesn't. Anything that's different here from in the file stays as it is here,
 * and is counted in `clashes`. A round or course with such a version was changed in both places, so the file's later
 * versions of it, which build on the file's own copy, are left out too, and listed in `clashed` for Miles to sort out;
 * bringing them in would quietly undo the change made here (Miles, 12 December 2026).
 */
export function readExport(text, kept) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("That file can't be read. It may not be an export from this app, or it may be damaged.");
  }
  if (file?.format !== FORMAT) throw new Error("That file isn't an export from this app.");
  if (file.formatVersion !== 1) throw new Error('That file is from a newer version of the app. Update this one first.');

  const found = { drafts: [], rounds: [], courses: [], clashes: 0, clashed: [] };
  for (const kind of ['drafts', 'rounds', 'courses']) {
    const idOf = (item) => (kind === 'drafts' ? item.id : `${item.id} v${item.version}`);
    const here = new Map(kept[kind].map((item) => [idOf(item), item]));
    const changedBoth = new Map();
    for (const item of file[kind] ?? []) {
      if (!isWhole(kind, item)) throw new Error('That file is damaged: something in it is incomplete. Nothing was brought in.');
      const same = here.get(idOf(item));
      if (!same) found[kind].push(item);
      else if (alike(same) !== alike(item)) {
        found.clashes += 1;
        if (kind !== 'drafts') changedBoth.set(item.id, item);
      }
      here.set(idOf(item), same ?? item);
    }
    if (changedBoth.size) {
      found[kind] = found[kind].filter((item) => !changedBoth.has(item.id));
      for (const { id, course, tees, date } of changedBoth.values()) found.clashed.push({ kind: kind === 'rounds' ? 'round' : 'course', id, course, tees, date });
    }
  }
  // An unfinished round that has since been saved here isn't unfinished any more.
  found.drafts = found.drafts.filter((draft) => !kept.rounds.some((round) => round.id === draft.id && round.version > draft.baseVersion));
  return found;
}

function isWhole(kind, item) {
  if (!item || typeof item.id !== 'string') return false;
  if (kind === 'drafts') return Boolean(item.holes) && Number.isInteger(item.at);
  return Number.isInteger(item.version) && Array.isArray(item.holes);
}
