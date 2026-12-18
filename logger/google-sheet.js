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
import { GROUNDS, REPORT, ROUND_TYPES, WINDS } from './words.js';

const APP = 'strokes-gained';
/** Round versions sent at a time. The Sheet's script takes up to 25. */
export const BATCH = 10;
/** How long Google gets to answer before it's treated as no signal. */
const PATIENCE = 30_000;

// A web app's address, as Deploy gives it: https://script.google.com/macros/s/<id>/exec, or with /a/macros/<domain>
// for a school or work account. The code is sgk_ and 32 of 0 to 9 and a to f.
const ADDRESS = /https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]{20,}\/exec(?=sgk_|[^\w-]|$)/i;
const CODE = /sgk_[0-9a-f]{32}(?![0-9a-z])/;
const SQUASHED_CODE = /sgk_[0-9a-f]{32}(?![0-9a-f])/;
const BARE_CODE = /^[0-9a-f]{32}$/;

const squash = (text) => String(text ?? '').replace(/\s+/g, '');

/**
 * The address and code as pasted, checked: { connection } or { problem } in words. Pasting is forgiven: spaces and
 * line breaks, words around them (the whole line from the script's log), the code without its sgk_, and the address
 * and code pasted together into either box. When one can't be found, the problem says what the box has instead.
 */
export function readConnection(address, code) {
  const [addressBox, codeBox] = [String(address ?? ''), String(code ?? '')];
  const both = `${addressBox} ${codeBox}`;
  const where = both.match(ADDRESS)?.[0];
  if (!where) return { problem: addressProblem(squash(addressBox)) };
  // The code, looked for in what's left: as pasted, then with any spaces or line breaks taken out of it.
  const rest = both.replace(where, ' ').toLowerCase();
  const bare = squash(codeBox).toLowerCase();
  const key = rest.match(CODE)?.[0] ?? squash(rest).match(SQUASHED_CODE)?.[0] ?? (BARE_CODE.test(bare) ? `sgk_${bare}` : null);
  if (!key) return { problem: codeProblem(squash(codeBox)) };
  return { connection: { address: where, code: key } };
}

function addressProblem(box) {
  if (box === '') return 'The web app address box is empty. Paste the address there: it starts with https://script.google.com/macros/s/ and ends with /exec.';
  if (/^https:\/\/script\.google\.com\/.*\/dev$/.test(box)) return "That's the test address, which only works on the computer you set the Sheet up on. Use the one from Deploy, which ends in /exec.";
  if (/^AKfy[\w-]{20,}$/.test(box)) return "That's the deployment ID. Copy the Web app URL instead, the one under it starting https://script.google.com/macros/s/.";
  if (/^sgk_/i.test(box)) return 'The address box has the code in it. Paste the web app address there, and the code in the box under it.';
  return "That doesn't look like the web app address. It starts with https://script.google.com/macros/s/ and ends with /exec.";
}

function codeProblem(box) {
  const lower = box.toLowerCase();
  if (box === '') return 'The connection code box is empty. Paste the code there: it starts with sgk_.';
  if (lower.includes('script.google.com')) return "The code box has the web address in it, not the code. Copy the code again (it starts with sgk_), wait a few seconds, then paste.";
  const after = /sgk_([0-9a-z]*)/.exec(lower)?.[1];
  if (after !== undefined && /[g-z]/.test(after)) return 'The code after sgk_ has a letter a code never has (only 0 to 9 and a to f), so it was probably typed or pasted wrong.';
  if (after !== undefined) return `The code after sgk_ has ${after.length} letters and numbers, but it needs 32, so ${after.length < 32 ? 'part of it is missing' : 'something extra got in'}.`;
  return "That doesn't look like the connection code. It starts with sgk_ and has 32 letters and numbers after it.";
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

/**
 * Why a send didn't work. kind: 'signal' (nothing came back: tried again later by itself), 'code' (Google said no),
 * or 'google'. offline: for 'signal', whether the phone itself says it has no signal. With a signal and still no
 * answer, the likeliest reason is the web app's "Who has access" not being Anyone: Google then sends the phone to its
 * sign-in page, which the phone isn't allowed to read (13 December 2026, on Miles's phone).
 */
export class SheetError extends Error {
  constructor(kind, message, { offline = false } = {}) {
    super(message);
    this.kind = kind;
    this.offline = offline;
  }
}

const WHY = {
  'wrong code': ['code', 'Google turned the connection code away. Check it, then connect again.'],
  'not from the app': ['google', "The Sheet's script didn't recognise the app."],
  damaged: ['google', `The Sheet's script couldn't read what was sent. ${REPORT}`],
  unreadable: ['google', `The Sheet's script couldn't read what was sent. ${REPORT}`],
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
    const offline = globalThis.navigator?.onLine === false;
    throw new SheetError('signal', offline ? 'No signal right now.' : "Couldn't reach your Google Sheet.", { offline });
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
    const [kind, message] = WHY[answer?.why] ?? ['google', `The Sheet's script said no. ${REPORT}`];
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
    if (batch.some((round) => !sent.has(keyOf(round)))) throw new SheetError('google', `The Sheet's script didn't take every round sent. ${REPORT}`);
  }
  return { sent: confirmed, sheet };
}
