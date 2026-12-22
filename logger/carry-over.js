// What a copy of the app that has never been used takes from an export file besides its rounds: the settings in it, so
// moving to a new phone or a new address brings everything over (SPEC.md R32). Any other copy keeps its own.

import { LEVELS } from '../engine/index.js';
import { STATES } from '../engine/find-course.js';
import { readIndex } from '../engine/handicap.js';
import { DEFAULT_SETTINGS } from './store.js';

/** Feet in one pace: the least and the most it can be. */
export const PACE_RANGE = [1, 6];

const yesOrNo = (value) => typeof value === 'boolean';

// Each setting that comes over, and what it's allowed to be: a file can hold anything. When the last export was and
// whether the walk-through has been seen are about the phone the file came from, so they don't come. The Google Sheet's
// address and code are never in a file.
const FITS = {
  feetPerPace: (value) => typeof value === 'number' && value >= PACE_RANGE[0] && value <= PACE_RANGE[1],
  clubEveryShot: yesOrNo,
  simplified: yesOrNo,
  sgDuringRound: yesOrNo,
  dark: yesOrNo,
  level: (value) => ['string', 'number'].includes(typeof value) && LEVELS.includes(String(value)),
  state: (value) => value === '' || (typeof value === 'string' && Object.hasOwn(STATES, value)),
  officialIndex: (value) => typeof value === 'string' && readIndex(value) !== undefined,
};

/** kept is what store.load() gives. Skipping the walk-through or exporting nothing yet isn't using it. */
const neverUsed = (kept) => ![kept.rounds, kept.drafts, kept.courses].some((list) => list.length)
  && Object.keys(FITS).every((name) => kept.settings[name] === DEFAULT_SETTINGS[name]);

/** The settings to take from an export file already read by readExport, and nothing at all unless this copy is brand new. */
export function settingsFrom(text, kept) {
  if (!neverUsed(kept)) return {};
  const found = JSON.parse(text).settings ?? {};
  return Object.fromEntries(Object.entries(FITS)
    .filter(([name, fits]) => Object.hasOwn(found, name) && fits(found[name]) && found[name] !== DEFAULT_SETTINGS[name])
    .map(([name]) => [name, found[name]]));
}
