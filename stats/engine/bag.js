import { MISSES, penaltyStrokes } from './scoring.js';
import { ENOUGH_SHOTS, group, LEAN, leanOf } from './stats.js';
export const CLUB_ORDER = ['driver', '3-wood', '5-wood', 'hybrid', '3-iron', '4-iron', '5-iron', '6-iron', '7-iron', '8-iron', '9-iron', 'PW', 'GW', 'SW', 'LW', 'other'];
export const CLUB_LABELS = Object.fromEntries(CLUB_ORDER.map((club) => [club, club === 'other' ? 'Other club off the tee' : club.charAt(0).toUpperCase() + club.slice(1)]));
export const BAG_LIES = { all: 'All lies', tee: 'Tee', fairway: 'Fairway', rough: 'Rough', sand: 'Sand' };
export const TRACKMAN_DAYS = 90;
export const CORNER = 0.7;
export const WEDGES = ['PW', 'GW', 'SW', 'LW'];
export const FULL_SWING = 0.85;
export const COMBINE_CLUBS = { 120: 'GW', 140: 'PW', 160: '8-iron', 180: '7-iron', Drive: 'driver' };
const sum = (list, value = (x) => x) => list.reduce((total, item) => total + value(item), 0);
const mean = (list, value = (x) => x) => (list.length ? sum(list, value) / list.length : null);
const clubOf = (club) => (CLUB_ORDER.includes(club) ? club : 'other');
const inLie = (shot, lie) => lie === 'all' || shot.lie === lie;
const FULL_SWING_LIES = ['tee', 'fairway', 'rough', 'sand'];
const FINISHED_CLOSE = ['green', 'fringe'];
export function courseYards(shot, straight = false) {
  if (!shot.club || penaltyStrokes(shot) > 0 || !FULL_SWING_LIES.includes(shot.lie)) return null;
  if (!['offTheTee', 'approach'].includes(shot.category)) return null;
  const start = shot.distance, left = shot.leftYards;
  let yards;
  if (shot.lie === 'tee' && shot.par >= 4) yards = straight ? start - left : null;
  else if (shot.holed) yards = start;
  else if (shot.miss === 'short') yards = start - left;
  else if (shot.miss === 'long') yards = start + left;
  else if (shot.miss === 'short left' || shot.miss === 'short right') yards = start - CORNER * left;
  else if (shot.miss === 'long left' || shot.miss === 'long right') yards = start + CORNER * left;
  else if (['left', 'right', 'on target'].includes(shot.miss)) yards = start;
  else yards = FINISHED_CLOSE.includes(shot.next?.lie) ? start : null;
  return yards === null || yards <= 0 ? null : yards;
}
function missesOf(shots) {
  const tagged = shots.filter((s) => MISSES.includes(s.miss));
  return { tagged: tagged.length, shots: tagged, counts: Object.fromEntries(MISSES.map((m) => [m, tagged.filter((s) => s.miss === m).length])), lean: leanOf(tagged), thin: tagged.length < ENOUGH_SHOTS };
}
export function onCourse(book, lie = 'all') {
  const straight = new Set(book.entries.flatMap((e) => e.round.holes.filter((h) => h.straight === true).map((h) => `${e.id} ${h.number}`)));
  const clubbed = book.shots.filter((s) => s.club && s.lie !== 'recovery');
  return Object.fromEntries(CLUB_ORDER.map((club) => {
    const mine = clubbed.filter((s) => clubOf(s.club) === club);
    const here = mine.filter((s) => inLie(s, lie));
    const measured = here.map((s) => ({ shot: s, yards: courseYards(s, straight.has(`${s.roundId} ${s.hole}`)) })).filter((m) => m.yards !== null);
    return [club, {
      club,
      any: mine.length > 0,
      distance: { ...group(measured.map((m) => m.shot)), yards: mean(measured, (m) => m.yards) },
      misses: missesOf(here),
    }];
  }));
}
export function daysBefore(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}
export function fromTrackman(sessions, { today, inBag = null }) {
  const from = daysBefore(today, TRACKMAN_DAYS);
  const recent = sessions.filter((s) => !s.archived && s.date >= from && s.date <= today);
  const shots = recent.flatMap((s) => s.shots.map((shot) => ({ ...shot, session: s.id, date: s.date })));
  const clubs = CLUB_ORDER.filter((c) => c !== 'other').map((club) => {
    const every = shots.filter((s) => s.club === club);
    const carries = every.map((s) => s.carry).filter(Number.isFinite).sort((a, b) => b - a);
    const line = FULL_SWING * (carries[1] ?? carries[0]);
    const mine = WEDGES.includes(club) ? every.filter((s) => !Number.isFinite(s.carry) || s.carry >= line) : every;
    const sided = mine.filter((s) => Number.isFinite(s.side) && s.side !== 0);
    const right = sided.filter((s) => s.side > 0).length, left = sided.length - right;
    const [way, most] = right >= left ? ['right', right] : ['left', left];
    const share = sided.length ? most / sided.length : null;
    return {
      club,
      count: mine.length,
      partial: every.length - mine.length,
      sessions: new Set(mine.map((s) => s.session)).size,
      thin: mine.length < ENOUGH_SHOTS,
      carry: mean(mine.filter((s) => Number.isFinite(s.carry)), (s) => s.carry),
      total: mean(mine.filter((s) => Number.isFinite(s.total)), (s) => s.total),
      side: mean(mine.filter((s) => Number.isFinite(s.side)), (s) => s.side),
      sided: { way, count: most, of: sided.length, share, lean: sided.length >= LEAN.least && share >= LEAN.share },
    };
  }).filter((c) => c.count > 0);
  const bagOrder = inBag && CLUB_ORDER.filter((c) => inBag.includes(c));
  clubs.forEach((c, i) => {
    c.inBag = !bagOrder || bagOrder.includes(c.club);
    if (bagOrder) {
      const below = bagOrder[bagOrder.indexOf(c.club) + 1];
      const next = clubs.find((n) => n.club === below);
      c.gap = !c.inBag || !below || c.carry === null ? null : { to: below, yards: next?.carry != null ? c.carry - next.carry : null };
      return;
    }
    const next = clubs.slice(i + 1).find((n) => n.carry !== null);
    c.gap = next && c.carry !== null ? { to: next.club, yards: c.carry - next.carry } : null;
  });
  const kinds = new Set(recent.map((s) => Boolean(s.normalized)));
  const latestEver = sessions.filter((s) => !s.archived).map((s) => s.date).sort().at(-1) ?? null;
  return {
    from,
    clubs,
    sessions: recent.length,
    shots: shots.length,
    latest: recent.map((s) => s.date).sort().at(-1) ?? null,
    latestEver,
    older: sessions.filter((s) => !s.archived && s.date < from).length,
    normalized: !recent.length ? null : kinds.size === 2 ? 'mixed' : kinds.has(true) ? 'normalized' : 'measured',
    combines: recent.filter((s) => s.kind === 'combine').length,
    partialTargets: recent.flatMap((s) => s.leftOut ?? []).reduce((total, l) => total + l.shots, 0),
  };
}
export function bag(book, sessions, { lie = 'all', today, inBag = null, names = {} }) {
  const course = onCourse(book, lie);
  const trackman = fromTrackman(sessions, { today, inBag });
  const rows = CLUB_ORDER.map((club) => ({
    club,
    label: names[club] ?? CLUB_LABELS[club],
    trackman: trackman.clubs.find((c) => c.club === club) ?? null,
    course: course[club].distance,
    misses: course[club].misses,
    onCourse: course[club].any,
  })).filter((r) => r.trackman || r.onCourse);
  const gaps = trackman.clubs.filter((c) => c.gap && c.gap.yards !== null);
  const biggestGap = gaps.reduce((best, c) => (!best || c.gap.yards > best.yards ? { from: c.club, to: c.gap.to, yards: c.gap.yards } : best), null);
  const counted = rows.flatMap((r) => r.course.shots);
  return {
    lie,
    rows,
    trackman,
    course: { ...group(counted), tagged: sum(rows, (r) => r.misses.tagged), misses: missesOf(rows.flatMap((r) => r.misses.shots)), any: rows.some((r) => r.onCourse) },
    headline: { clubs: trackman.clubs.length, driverCarry: trackman.clubs.find((c) => c.club === 'driver')?.carry ?? null, biggestGap },
  };
}
