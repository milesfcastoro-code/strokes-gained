// The Google Sheet backup (SPEC.md R33). Every saved version of every round on the phone goes into Miles's own Sheet,
// once: a new save, an edit, removing a round from stats and bringing it back each add a row; old rows never change.
//
// What's waiting to go is worked out, never kept: it's every saved version the Sheet hasn't said it has. So nothing
// can drop off a list, and a round saved with no signal simply goes the next time there's one. If an answer is lost
// on a weak signal, the same round is sent again; the Sheet's script (sheet/google-script.js) sees it already has
// that version and adds nothing, so there's still one row.
//
// The address and code that reach the Sheet are typed into Settings and kept only on the phone, never in the app's
// published files and never in an export file.

import { scoreRound } from '../engine/index.js';
import { GROUNDS, ROUND_TYPES, WINDS } from './words.js';

const APP = 'strokes-gained';
/** Round versions sent at a time. The Sheet's script takes up to 25. */
export const BATCH = 10;
/** How long Google gets to answer before it's treated as no signal. */
const PATIENCE = 30_000;

// A web app's address, as Deploy gives it: https://script.google.com/macros/s/<id>/exec, or with /a/macros/<domain>
// for a school or work account.
const ADDRESS = /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]{20,}\/exec$/;
const CODE = /^sgk_[0-9a-f]{32}$/;

/** The address and code as typed, checked: { connection } or { problem } in words. */
export function readConnection(address, code) {
  const where = String(address ?? '').trim();
  const key = String(code ?? '').trim().toLowerCase();
  if (/^https:\/\/script\.google\.com\/.*\/dev$/.test(where)) return { problem: "That's the test address, which only works on the Mac. Use the one from Deploy, which ends in /exec." };
  if (!ADDRESS.test(where)) return { problem: 'That doesn\'t look like the web app address. It starts with https://script.google.com/macros/s/ and ends with /exec.' };
  if (!CODE.test(key)) return { problem: 'That doesn\'t look like the connection code. It starts with sgk_ and has 32 letters and numbers after it.' };
  return { connection: { address: where, code: key } };
}

export const keyOf = ({ id, version }) => `${id} v${version}`;

/** Saved versions the Sheet hasn't said it has, oldest first. */
export function waitingOf(versions, sent) {
  return versions.filter((round) => !sent.has(keyOf(round)))
    .sort((a, b) => ((a.savedAt ?? '') === (b.savedAt ?? '') ? (a.id === b.id ? a.version - b.version : a.id < b.id ? -1 : 1) : (a.savedAt ?? '') < (b.savedAt ?? '') ? -1 : 1));
}

const thousandths = (n) => Math.round(n * 1000) / 1000;

/**
 * One row's worth: the round's details, its score and strokes gained against the PGA Tour, all from the engine
 * (R4), and the whole round as it's saved. The level picked in Settings doesn't change it (it's only a setting, R66).
 */
export function entryFor(round) {
  let scored = null;
  try {
    scored = scoreRound(round);
  } catch { /* backed up all the same, with its numbers left empty; the round's own screen says what's wrong */ }
  const hasScore = scored !== null && scored.holesWithScore > 0;
  const gained = (pick) => (scored === null ? null : thousandths(pick(scored)));
  return {
    id: round.id,
    version: round.version,
    savedAt: round.savedAt ?? '',
    date: round.date ?? '',
    course: round.course ?? '',
    tees: round.tees ?? '',
    roundType: ROUND_TYPES[round.roundType] ?? round.roundType ?? '',
    wind: WINDS[round.wind] ?? round.wind ?? '',
    ground: GROUNDS[round.ground] ?? round.ground ?? '',
    holes: round.holesPlanned ?? null,
    complete: round.complete === true,
    removed: round.archived === true,
    score: hasScore ? scored.score : null,
    toPar: hasScore ? scored.score - scored.par : null,
    holesScored: scored === null ? null : scored.holesWithScore,
    strokesGained: gained((s) => s.strokesGained),
    offTheTee: gained((s) => s.byCategory.offTheTee.strokesGained),
    approach: gained((s) => s.byCategory.approach.strokesGained),
    aroundTheGreen: gained((s) => s.byCategory.aroundTheGreen.strokesGained),
    putting: gained((s) => s.byCategory.putting.strokesGained),
    note: round.note ?? '',
    round,
  };
}

/** Why a send didn't work. kind: 'signal' (try again later by itself), 'code' (Google said no), or 'google'. */
export class SheetError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

const WHY = {
  'wrong code': ['code', 'Google turned the connection code away. Check it, then connect again.'],
  'not from the app': ['google', "The Sheet's script didn't recognise the app."],
  damaged: ['google', "The Sheet's script couldn't read what was sent. Tell Claude."],
  unreadable: ['google', "The Sheet's script couldn't read what was sent. Tell Claude."],
};

/** Send one request to the Sheet's script and read its answer. */
export async function post({ address, code }, body, { fetch = globalThis.fetch, patience = PATIENCE } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), patience);
  let text;
  try {
    // Plain text, so the browser sends it straight away rather than asking Google first, which it can't answer.
    const response = await fetch(address, {
      method: 'POST', body: JSON.stringify({ app: APP, code, ...body }), headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: controller.signal,
    });
    text = await response.text();
  } catch {
    throw new SheetError('signal', 'No signal, or Google took too long to answer.');
  } finally {
    clearTimeout(timer);
  }
  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    throw new SheetError('google', "Google didn't answer as the Sheet's script would. Check the script is deployed as a web app, for Anyone.");
  }
  if (!answer?.ok) {
    const [kind, message] = WHY[answer?.why] ?? ['google', "The Sheet's script said no. Tell Claude."];
    throw new SheetError(kind, message);
  }
  return answer;
}

/**
 * Send everything waiting, a few at a time, marking each version the Sheet says it has (added now, or already there).
 * remember(sent, sheetName) is told after each batch, so a send cut off partway still keeps what got through.
 * Returns { sent: how many the Sheet confirmed, sheet: its name }; throws a SheetError when a batch doesn't go.
 */
export async function sendWaiting({ connection, versions, sent, remember, send = post }) {
  const waiting = waitingOf(versions, sent);
  let confirmed = 0;
  let sheet = connection.sheet ?? '';
  for (let at = 0; at < waiting.length; at += BATCH) {
    const batch = waiting.slice(at, at + BATCH);
    const answer = await send(connection, { entries: batch.map(entryFor) });
    const asked = new Set(batch.map(keyOf));
    for (const result of Array.isArray(answer.results) ? answer.results : []) {
      const key = keyOf(result);
      if (asked.has(key) && !sent.has(key)) {
        sent.add(key);
        confirmed += 1;
      }
    }
    sheet = answer.sheet ?? sheet;
    await remember(sent, sheet);
    if (batch.some((round) => !sent.has(keyOf(round)))) throw new SheetError('google', "The Sheet's script didn't take every round sent. Tell Claude.");
  }
  return { sent: confirmed, sheet };
}
