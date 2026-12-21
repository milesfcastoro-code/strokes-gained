import { BAG_LIES, bag as workOut, CLUB_LABELS, COMBINE_CLUBS, TRACKMAN_DAYS } from '../../engine/bag.js';
import { ENOUGH_SHOTS } from '../../engine/stats.js';
import { missSummary, simplifiedNote } from '../miss-summary.js';
import { MISS_NOTE, missPad, padEarly } from './stats.js';
import { card, earlyKey, empty, howTo, html, peek, plural, ring, shortDate, today, withBand } from '../ui.js';
const FROM = { all: 'from every lie', tee: 'from the tee', fairway: 'from the fairway', rough: 'from the rough', sand: 'from sand' };
let names = {};
const nameOf = (club) => names[club] ?? CLUB_LABELS[club];
const yards = (n) => (n === null || n === undefined ? '–' : String(Math.round(n)));
const signed = (n) => (Math.round(n) < 0 ? `−${-Math.round(n)}` : String(Math.round(n)));
const dash = html`<span class="dash">–</span>`;
function side(t) {
  if (t.side === null) return dash;
  const off = Math.round(Math.abs(t.side));
  const words = off === 0 ? 'On line' : `${off} ${off === 1 ? 'yd' : 'yds'} ${t.side < 0 ? 'left' : 'right'}`;
  return html`${words}${t.sided.lean && html`<small>Mostly ${t.sided.way}, ${t.sided.count} of ${t.sided.of}</small>`}`;
}
const courseSteps = html`<ol class="how-to">
  <li>On the phone, open Settings and turn on <b>Club on every full swing</b>.</li>
  <li>Every full swing then asks which club. Skipping it is fine.</li>
  <li>Tag the miss as you already do. Each club's heat pad and distance fill in from those tags.</li>
</ol>`;
function tiles(b, hasTrackman) {
  const { trackman: t, headline: h, course } = b;
  const driver = t.clubs.find((c) => c.club === 'driver');
  const tile = (label, value, note) => html`<div class="tile"><span class="label">${label}</span><b>${value}</b><small>${note}</small></div>`;
  const onCourse = tile('On the course', course.tagged || '–', course.any ? html`Tagged ${FROM[b.lie]}\u00a0· ${course.count} with a distance${ring(courseEarly(b), 'tagged shots')}` : 'No shots with a club yet');
  if (!hasTrackman) return html`<div class="tiles plain-tiles" data-piece="figures">${tile('Clubs', b.rows.length || '–', `With a shot ${FROM[b.lie]}`)}${onCourse}</div>`;
  return html`<div class="tiles plain-tiles" data-piece="figures">
    ${tile('Clubs on TrackMan', h.clubs || '–', t.sessions ? `${plural(t.shots, 'shot')}, ${plural(t.sessions, 'session')} since ${shortDate(t.from)}` : t.latestEver ? `Last session ${shortDate(t.latestEver)}, over ${TRACKMAN_DAYS} days ago` : 'No sessions yet')}
    ${tile('Driver carry', driver?.carry != null ? html`${yards(driver.carry)}<i> yds</i>` : '–', driver ? html`${plural(driver.count, 'shot')} on TrackMan${ring(driver.thin)}` : 'No driver on TrackMan yet')}
    ${tile('Biggest gap', h.biggestGap ? html`${signed(h.biggestGap.yards)}<i> yds</i>` : '–', h.biggestGap ? `${nameOf(h.biggestGap.from)} to ${nameOf(h.biggestGap.to)}, by carry` : 'Needs two clubs on TrackMan')}
    ${onCourse}
  </div>`;
}
const courseEarly = (b) => b.course.tagged > 0 && b.course.tagged < ENOUGH_SHOTS;
const tilesEarly = (b) => Boolean(b.trackman.clubs.find((c) => c.club === 'driver')?.thin) || courseEarly(b);
function gapCell(t) {
  if (!t.inBag) return html`${dash}<small>not in your bag</small>`;
  if (!t.gap) return dash;
  if (t.gap.yards === null) return html`${dash}<small>no ${nameOf(t.gap.to)} yet</small>`;
  return html`${signed(t.gap.yards)}<small>to ${nameOf(t.gap.to)}</small>`;
}
const lieTabs = (lie, key) => html`<nav class="tabs" data-piece="tabs" aria-label="Lie">${Object.entries(BAG_LIES).map(([id, name]) => html`<a href="#/bag${id === 'all' ? '' : `/${id}`}" ${id === lie ? html`aria-current="page"` : ''}>${name}</a>`)}${key && earlyKey()}</nav>`;
const scaleEnd = (rows) => {
  const longest = Math.max(0, ...rows.flatMap((r) => [r.trackman?.carry, r.trackman?.total, r.course.count ? r.course.yards : null]).filter((n) => n != null));
  return Math.max(100, Math.ceil((longest + 10) / 50) * 50);
};
function reach(r, end, from, i) {
  const t = r.trackman, c = r.course;
  const carry = t?.carry ?? null, total = t?.total ?? null, about = c.count ? c.yards : null;
  const at = (n) => `${Math.min(100, (n / end) * 100).toFixed(2)}%`;
  const reaches = total ?? carry;
  const tip = [r.label,
    carry !== null && `TrackMan: carry ${yards(carry)}${total !== null ? `, total ${yards(total)}` : ''}, ${plural(t.count, 'shot')}`,
    about !== null && `On the course, ${from}: about ${yards(about)}, ${plural(c.count, 'shot')}`].filter(Boolean).join('|');
  return html`<td class="reach" ${carry !== null || about !== null ? html`data-tip="${tip}"` : ''}><div class="lane" aria-hidden="true">
    ${carry !== null && html`<span class="bar" data-grow="right" style="width:${at(reaches)}"><i style="width:${((carry / reaches) * 100).toFixed(2)}%"></i></span>`}
    ${about !== null && html`<b class="ring" data-fade="2" style="left:${at(about)};--i:${i}"></b>`}</div></td>`;
}
const reachKey = (hasTrackman) => html`<span class="reach-key">${hasTrackman && html`<span><i class="carry"></i>Carry</span><span><i class="total"></i>To total</span>`}<span><i class="ring"></i>On the course</span></span>`;
function table(b, { withTrackman, withCourse, hasTrackman }) {
  const from = FROM[b.lie];
  const end = scaleEnd(b.rows);
  const marks = Array.from({ length: Math.floor(end / 100) + 1 }, (_, i) => i * 100);
  return html`<table class="buckets bag-table ${withTrackman ? 'stacks' : ''}" data-from="TrackMan, off the mat" style="--step:${((50 / end) * 100).toFixed(3)}%">
    <thead>
      <tr class="groups"><th class="key">${reachKey(hasTrackman)}</th><th class="reach"></th>${withTrackman && html`<th colspan="5" scope="colgroup">TrackMan, off the mat</th>`}${withCourse && html`<th colspan="2" scope="colgroup">On the course, ${from}</th>`}</tr>
      <tr><th>Club</th><th class="reach"><div class="scale" aria-hidden="true">${marks.map((m) => html`<span style="left:${((m / end) * 100).toFixed(2)}%">${m}</span>`)}</div></th>${withTrackman && html`<th class="n start">Carry</th><th class="n">Total</th><th class="n">Gap to next</th><th>Left or right</th><th class="n">Shots</th>`}${withCourse && html`<th class="n start">About</th><th class="n">Shots</th>`}</tr>
    </thead>
    <tbody>${b.rows.map((r, i) => {
      const t = r.trackman, c = r.course;
      const number = (n) => (n === null || n === undefined ? dash : yards(n));
      const main = (n) => (n === null || n === undefined ? dash : html`<span class="num">${yards(n)}</span>`);
      return html`<tr class="${t ? '' : 'no-mat'} ${withCourse && c.count ? '' : 'no-course'}" data-from="On the course, ${from}"><th scope="row">${r.label}</th>${reach(r, end, from, Math.min(i, 14))}
        ${withTrackman && (t ? html`<td class="n start main" data-label="Carry">${main(t.carry)}</td><td class="n mat" data-label="Total">${number(t.total)}</td><td class="n mat" data-label="Gap to next">${gapCell(t)}</td><td class="side mat" data-label="Left or right">${side(t)}</td><td class="n mat" data-label="Shots">${t.count}${ring(t.thin)}${t.partial > 0 && html`<small>${t.partial} partial left out</small>`}</td>`
          : html`<td class="n start main" data-label="Carry">${dash}</td><td class="n mat" data-label="Total">${dash}</td><td class="n mat" data-label="Gap to next">${dash}</td><td class="side mat" data-label="Left or right">${dash}</td><td class="n mat" data-label="Shots">${dash}</td>`)}
        ${withCourse && html`<td class="n start about" data-label="About">${c.count ? peek(main(c.yards), `${r.label} ${from}, about ${yards(c.yards)} yards`, c.shots) : dash}</td><td class="n times" data-label="Shots">${c.count ? html`${c.count}${ring(c.thin)}` : dash}</td>`}</tr>`;
    })}</tbody></table>`;
}
function pads(b) {
  const tagged = b.rows.filter((r) => r.misses.tagged);
  if (!tagged.length) return empty(`No tagged shots ${FROM[b.lie]} yet`, 'Tag the miss after a full swing on the phone, with the club, and it shows up here.');
  return html`<div class="pads bag-pads">${tagged.map((r) => {
    const lean = r.misses.lean.strongest;
    return html`<div>${missPad(r.misses, r.label, 'bag')}${lean && html`<p class="lean">Mostly ${lean.way}, ${lean.count} of ${lean.of}</p>`}</div>`;
  })}</div>
  ${missSummary(b.course.misses, { items: tagged, by: 'By club', none: 'No club has a pattern of its own yet.', notes: [padNote(b.lie)] })}`;
}
const padNote = (lie) => `From your miss tags ${FROM[lie]}. ${MISS_NOTE}`;
export function bag({ everything, trackman = [], yours = {} }, detail) {
  const hasTrackman = Boolean(yours.trackman);
  names = yours.bag?.names ?? {};
  const lie = detail in BAG_LIES ? detail : 'all';
  const b = workOut(everything, trackman, { lie, today: today(), inBag: yours.bag?.clubs ?? null, names });
  const withTrackman = b.trackman.clubs.length > 0, withCourse = b.course.any;
  if (!b.rows.length && !b.trackman.latestEver) {
    return html`<section class="card" data-piece="intro"><p>Bag shows how far each club goes and where it finishes. It fills in from ${hasTrackman && 'TrackMan sessions and from '}rounds logged with a club on each full swing.</p></section>
      <div class="grid" data-row="steps">
        ${hasTrackman && card('From TrackMan', yours.trackman.steps, { sub: 'Carry, total, the gap to the next club, and left or right.', wide: 6, piece: 'steps' })}
        ${card('From the course', courseSteps, { sub: 'Where each club finishes, and about how far it goes from each lie.', wide: hasTrackman ? 6 : 12, piece: 'steps' })}
      </div>`;
  }
  const t = b.trackman;
  const noDistances = withCourse && !b.rows.some((r) => r.course.count);
  const hasNumbers = withTrackman || b.rows.some((r) => r.course.count);
  const notes = [
    withTrackman && `TrackMan: ${plural(t.sessions, 'session')} since ${shortDate(t.from)}, ${t.normalized === 'normalized' ? 'normalized to standard conditions' : t.normalized === 'mixed' ? 'some normalized to standard conditions and some as measured' : 'as measured'}.${t.older ? ` ${plural(t.older, 'older session')} left out.` : ''} The gap is carry against the next club down in your bag. Wedges count full swings only: shots carrying at least 85% of that wedge's second-longest, so one flyer can't move the line.`,
    t.combines > 0 && `${t.combines === 1 ? 'The Combine counts its' : `The ${t.combines} Combines count their`} targets as your clubs: ${Object.entries(COMBINE_CLUBS).map(([target, club]) => (target === 'Drive' ? `the drive with the ${nameOf(club).toLowerCase()}` : `${target} yards ${nameOf(club)}`)).join(', ')}.${t.partialTargets ? ` The ${t.partialTargets} shots at the 60 to 100 yard targets are partial wedges and are left out.` : ''}`,
    withCourse && 'On the course, distance is worked out from where each shot started and finished, using its miss tag, so any one shot can be a few yards out. Drives count only on holes marked straight, which the phone asks on the tee. Recovery shots and shots with a penalty are left out.',
  ].filter(Boolean);
  const tableEarly = b.rows.some((r) => r.trackman?.thin || (r.course.count > 0 && r.course.thin));
  const padsEarly = b.rows.some((r) => padEarly(r.misses));
  return withBand(html`${tiles(b, hasTrackman)}${lieTabs(lie, tilesEarly(b))}`, html`
    ${hasNumbers && html`<div class="grid" data-row="bag">${card('Your bag', html`${table(b, { withTrackman, withCourse, hasTrackman })}${howTo([...notes, 'Early means fewer than 20 shots, so it can still move a lot.'], 'Where these numbers come from')}`, { sub: 'Yards', wide: 12, piece: 'table', early: tableEarly ? 'shots' : undefined })}</div>`}
    ${withCourse && html`<div class="grid" data-row="finishes">${card('Where it finishes on the course', html`${pads(b)}${simplifiedNote(everything.entries)}${!b.course.misses.tagged && howTo([padNote(lie)])}`, { sub: `Your miss tags ${FROM[lie]}`, wide: 12, piece: 'misses', early: padsEarly ? 'tagged shots' : undefined })}</div>`}
    ${((!withTrackman && hasTrackman) || !withCourse || noDistances) && html`<div class="grid" data-row="steps">
      ${!withTrackman && hasTrackman && card('Add TrackMan', html`${t.latestEver ? html`<p class="footnote first">Your last session, ${shortDate(t.latestEver)}, is more than ${TRACKMAN_DAYS} days old, so it's left out.</p>` : ''}${yours.trackman.steps}`, { sub: 'Carry, total, the gap to the next club, and left or right come from TrackMan.', wide: noDistances || !withCourse ? 6 : 12, piece: 'steps' })}
      ${!withCourse && card('Add the course', courseSteps, { sub: 'Where each club finishes, and about how far it goes from each lie.', wide: withTrackman || !hasTrackman ? 12 : 6, piece: 'steps' })}
      ${noDistances && card('Distances on the course', html`<p>None yet ${FROM[lie]}. With a club on every full swing, approaches fill this in. Drives need holes marked straight, which the phone asks on the tee.</p>`, { wide: withTrackman || !hasTrackman ? 12 : 6, piece: 'steps' })}
    </div>`}`);
}
