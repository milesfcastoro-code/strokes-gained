// Looks a golf course up online: its pars, yardages, rating and slope. Used by the phone and the desktop.
//
// The list is OpenGolfAPI, which is free and needs no account. The only things ever sent to it are the words typed into
// the search box, a state's two letters, and which course was picked. Never a location, a name, an email, a round or a
// score: "near me" downloads the whole state's list and works out what's close right here.
//
// Nothing that comes back is trusted. Whatever doesn't look like golf is left out, and Miles checks the rest before
// it's saved.

const SERVICE = 'https://api.opengolfapi.org/api/v1';
/** Its licence (ODbL) asks for this to be shown wherever its data is. */
export const CREDIT = 'Course data: OpenGolfAPI and © OpenStreetMap contributors (ODbL)';

const PATIENCE = 12_000;
const PAGE = 500; // the most courses it gives at once

export const STATES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'Washington, DC',
  FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
  ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska',
  NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio',
  OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas',
  UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

// ---------------------------------------------------------------- asking

async function ask(path) {
  let response;
  try {
    response = await fetch(`${SERVICE}${path}`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(PATIENCE) });
    if (response.ok) return await response.json();
  } catch {
    throw new Error("Couldn't reach the course list. Check your signal and try again, or type the course in yourself.");
  }
  throw new Error(response.status === 429
    ? "The course list won't take any more searches today. Try again tomorrow, or type the course in yourself."
    : "The course list isn't working right now. Try again later, or type the course in yourself.");
}

/** Courses matching some words: [{ id, name, place }]. */
export async function searchCourses(words) {
  const wanted = words.replace(/\s+/g, ' ').trim().slice(0, 60);
  if (wanted.length < 3) throw new Error('Type at least three letters of its name.');
  return coursesIn(await ask(`/courses/search?q=${encodeURIComponent(wanted)}&limit=25`));
}

/** The courses in a state closest to a spot: [{ id, name, place, miles }]. The spot stays here. */
export async function coursesNear(state, { latitude, longitude }, most = 8) {
  if (!(state in STATES)) throw new Error('Pick your state first.');
  const first = await ask(`/courses/state/${state}?limit=${PAGE}&offset=0`);
  const all = coursesIn(first);
  for (let offset = PAGE; offset < Math.min(first.total ?? 0, 4 * PAGE); offset += PAGE) {
    all.push(...coursesIn(await ask(`/courses/state/${state}?limit=${PAGE}&offset=${offset}`)));
  }
  return all.filter((c) => c.at)
    .map(({ at, ...course }) => ({ ...course, miles: milesBetween(at, { latitude, longitude }) }))
    .sort((a, b) => a.miles - b.miles)
    .slice(0, most);
}

/** One course's tees, longest first. See readTees. */
export async function courseTees(id) {
  const path = `/courses/${encodeURIComponent(id)}`;
  const [tees, holes] = await Promise.all([ask(`${path}/tees`), ask(`${path}/holes`)]);
  return readTees(tees, holes);
}

// ---------------------------------------------------------------- making sense of the answer

const words = (value, most) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, most) : '');
const within = (value, low, high) => (typeof value === 'number' && value >= low && value <= high ? value : null);
const whole = (value, low, high) => (Number.isInteger(value) ? within(value, low, high) : null);
const listIn = (value) => (Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : []);
const sum = (list, value) => list.reduce((total, item) => total + value(item), 0);

function coursesIn(answer) {
  return listIn(answer?.courses).map((c) => {
    const id = words(c.id, 60), name = words(c.course_name ?? c.name, 60);
    if (!/^[\w-]+$/.test(id) || !name) return null;
    const latitude = within(c.lat, -90, 90), longitude = within(c.lng, -180, 180);
    return { id, name, place: [words(c.city, 40), words(c.state, 20)].filter(Boolean).join(', '), at: latitude !== null && longitude !== null && { latitude, longitude } };
  }).filter(Boolean);
}

const key = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * [{ key, name, women, rating, slope, par, yards, holes: [{ number, par, yards, index }] }]
 *
 * par and yards are what the rating was worked out for. They should agree with the holes, and doubts() says when they
 * don't. index is the hole's handicap number, 1 the hardest.
 */
export function readTees(teesAnswer, holesAnswer) {
  const raw = listIn(holesAnswer?.holes);
  const indexes = raw.map((h) => whole(h.handicap_index, 1, 18));
  const indexed = raw.length === 18 && new Set(indexes).size === 18 && !indexes.includes(null);

  return listIn(teesAnswer?.tees).map((t) => {
    const name = words(t.tee_name, 20);
    if (!name) return null;
    const women = /^f/i.test(words(t.gender, 10));
    const holes = raw.map((h, i) => {
      const yardages = h.yardages && typeof h.yardages === 'object' ? h.yardages : {};
      const yards = Object.entries(yardages).find(([tee]) => key(tee) === key(name))?.[1];
      return { number: whole(h.number, 1, 18), par: whole(h.par, 3, 6), yards: whole(yards, 40, 800), ...(indexed && { index: indexes[i] }) };
    }).filter((h) => h.number && h.par && h.yards).sort((a, b) => a.number - b.number);
    const once = holes.filter((h, i) => h.number !== holes[i - 1]?.number);
    return {
      key: `${key(name)}-${women ? 'women' : 'men'}`, name, women,
      rating: within(t.course_rating, 25, 85), slope: whole(t.slope, 55, 155),
      par: whole(t.par, 27, 80), yards: whole(t.yardage, 1000, 9000),
      holes: once,
    };
  }).filter((tee) => tee && (tee.holes.length || tee.rating))
    .sort((a, b) => Number(a.women) - Number(b.women) || lengthOf(b) - lengthOf(a));
}

/** The yards from a set of tees: what the holes add up to, or failing that, what's said. */
export const lengthOf = (tee) => (tee.holes.length ? sum(tee.holes, (h) => h.yards) : tee.yards ?? 0);

/** What doesn't add up about a set of tees, in words. A redesigned course often keeps its old rating for years. */
export function doubts(tee) {
  const said = [];
  if (tee.holes.length !== 18 && tee.holes.length !== 9) {
    said.push(tee.holes.length ? `Only ${tee.holes.length} holes have a yardage. You can fill in the rest as you play.` : "It doesn't have this tee's yardages. You can fill them in as you play.");
  }
  if (!tee.rating || !tee.slope) return [...said, "It doesn't have a rating and slope for these tees. They're on the scorecard."];
  const par = sum(tee.holes, (h) => h.par), yards = lengthOf(tee);
  if (tee.holes.length === 18 && ((tee.par && tee.par !== par) || (tee.yards && Math.abs(tee.yards - yards) >= 100))) {
    said.push(`The rating and slope look out of date. They're for par ${tee.par ?? 'unknown'} and ${(tee.yards ?? 0).toLocaleString('en-US')} yards, but these holes are par ${par} and ${yards.toLocaleString('en-US')}. Check them against the scorecard.`);
  }
  return said;
}

/** A course's nines the other way around: hole 10 becomes 1. Only for a full 18. */
export function swapNines(holes) {
  if (holes.length !== 18) return holes;
  return holes.map((h) => ({ ...h, number: ((h.number + 8) % 18) + 1 })).sort((a, b) => a.number - b.number);
}

/**
 * A saved course with what was found put into it. found: { course, tees, rating, slope, ratedYards, holes }.
 * What Miles has said about a hole being straight stays, as long as it's still the same par.
 */
export function mergeCourse(saved, found) {
  const known = new Map((saved?.holes ?? []).map((h) => [h.number, h]));
  const holes = found.holes.map((h) => {
    const old = known.get(h.number);
    return old?.straight !== undefined && old.par === h.par ? { ...h, straight: old.straight } : h;
  });
  const merged = { ...saved, ...found, holes: [...holes, ...[...known.values()].filter((h) => !found.holes.some((f) => f.number === h.number))].sort((a, b) => a.number - b.number) };
  for (const detail of ['rating', 'slope', 'ratedYards']) if (merged[detail] === null || merged[detail] === undefined) delete merged[detail];
  return merged;
}

/** A rating and slope as typed, or what's wrong with them. Both or neither. */
export function readRating(rating, slope) {
  const typed = [String(rating ?? '').trim(), String(slope ?? '').trim()];
  if (typed.every((t) => t === '')) return { rating: null, slope: null };
  const r = within(Number(typed[0]), 25, 85), s = whole(Number(typed[1]), 55, 155);
  if (typed[0] === '' || r === null) return { problem: 'The rating is a number like 74.6.' };
  if (typed[1] === '' || s === null) return { problem: 'The slope is a whole number from 55 to 155.' };
  return { rating: Math.round(r * 10) / 10, slope: s };
}

function milesBetween(a, b) {
  const rad = (degrees) => (degrees * Math.PI) / 180;
  const half = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * 3959 * Math.asin(Math.sqrt(half));
}
