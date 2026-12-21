import { levelName } from '../../engine/expected.js';
import { CATEGORIES } from '../../engine/index.js';
import { beforeAndAfter, conditions, form, parTrend, PARS, penaltyTrend, ROLLING, trend } from '../../engine/stats.js';
import { icons } from '../art.js';
import { showsAverage, trendChart } from '../charts.js';
import { capital, card, chart, diverging, dot, early, empty, gain, html, parEarly, peek, plural, sg, shortDate, today, toPar, yesNo } from '../ui.js';
import { changeMarks, trendLegend } from './overview.js';
export function trends({ book, notes, filtered }, show = 'total', par = 3) {
  const points = trend(book);
  const changes = notes.filter((n) => n.kind === 'change').sort((a, b) => b.date.localeCompare(a.date));
  const pick = (p) => (show === 'total' ? { value: p.total, rolling: p.rolling.total } : { value: p.byCategory[show], rolling: p.rolling.byCategory[show] });
  return html`<div class="grid" data-row="rounds-over-time">
    ${card('Strokes gained over time', html`
      ${points.length > 0 && html`<div class="chart-head"><div class="switch" role="group" aria-label="Which part of your game">${[['total', 'Everything'], ...Object.entries(CATEGORIES)].map(([id, name]) => html`<button data-do="showTrend" data-which="${id}" aria-pressed="${yesNo(show === id)}">${id !== 'total' && dot(id)}${name}</button>`)}</div>
      ${trendLegend(points.length)}</div>`}${points.length ? chart(trendChart, { points: points.map((p) => ({ ...p, ...pick(p) })), changes: changeMarks(notes, points), zero: levelName(book.level), height: 320 }, 'Strokes gained over time') : empty('No full rounds yet', filtered ? 'None match the filters.' : 'Full 18-hole rounds show up here.')}`, { sub: 'Full 18-hole rounds. Flags mark the changes you noted below.', piece: 'chart' })}</div>
    <div class="grid" data-row="pars-over-time">${card('Par 3s, 4s and 5s over time', parOverTime(book, notes, par, filtered), { sub: 'Strokes gained a hole on each kind of hole, in full 18-hole rounds', piece: 'chart' })}</div>
    <div class="grid" data-row="penalties-over-time">${card('Penalties over time', penaltiesOverTime(book, notes, filtered), { sub: 'Penalty strokes in each full 18-hole round. Flags mark the changes you noted below.', piece: 'chart' })}</div>
    <div class="grid" data-row="conditions">
    ${card('Conditions', conditionsTable(conditions(book)), { sub: 'Strokes gained per full round', wide: 7, piece: 'table' })}
    <div class="w5 stack">
    ${card('Form', formPicture(form(book)), { sub: 'Your last 5 full rounds against the 10 before', piece: 'form' })}
    ${card('Changes', html`
      <form data-form="change" class="inline"><label>Date<input type="date" name="date" value="${today()}" required></label><label class="grow">What changed<input name="text" placeholder="New putter" maxlength="120" required></label><button class="button primary">Add</button></form>
      ${changes.length ? html`<ul class="changes">${changes.map((n) => changeRow(n, book))}</ul>` : html`<p class="footnote">Nothing noted yet. Add a new club, a swing change or a new practice focus, and it's flagged on the chart above.</p>`}`, { sub: 'What you changed and when, so you can see whether it helped', piece: 'changes' })}
    </div>
  </div>`;
}
function parOverTime(book, notes, par, filtered) {
  const points = parTrend(book, par);
  const end = points.at(-1);
  const any = points.length > 0 || PARS.some((n) => parTrend(book, n).length);
  return html`${any && html`<div class="chart-head"><div class="switch" role="group" aria-label="Which par">${PARS.map((n) => html`<button data-do="showParTrend" data-par="${n}" aria-pressed="${yesNo(n === par)}">Par ${n}s</button>`)}</div>
    ${points.length > 0 && trendLegend(points.length)}</div>`}${points.length
      ? html`${chart(trendChart, { points: points.map((p) => ({ ...p, value: p.perHole, rolling: p.rolling.perHole, unit: ' a hole', about: `${plural(p.holes, `par ${par}`)}, ${toPar(p.toPar)}` })), changes: changeMarks(notes, points), zero: levelName(book.level) }, `Par ${par}s over time`)}
        <p class="footnote">Average of the last ${plural(end.rolling.rounds, 'round')} with a par ${par}: ${peek(sg(end.rolling.perHole), `Par ${par}s, last ${plural(end.rolling.rounds, 'round')}`, end.rolling.shots)} a hole, over ${plural(end.rolling.holes, 'hole')}${parEarly(end.rolling)}</p>`
      : empty(`No par ${par}s yet`, filtered ? 'None in the full rounds that match the filters.' : `Full 18-hole rounds with a par ${par} show up here.`)}`;
}
function penaltiesOverTime(book, notes, filtered) {
  const points = penaltyTrend(book);
  const strokes = (n) => (n === 1 ? 'penalty stroke' : 'penalty strokes');
  return html`${points.length > 0 && html`<p class="legend"><span><i class="key loss"></i>Penalty strokes</span>${showsAverage(points.length) && html`<span><i class="key average"></i>Average of the last 10</span>`}</p>`}
    ${points.length
      ? chart(trendChart, { points: points.map((p) => ({ ...p, value: p.strokes, rolling: p.rolling.strokes, unit: ` ${strokes(p.strokes)}`, about: `${p.holes.made} of ${p.holes.tried} holes penalty-free` })), changes: changeMarks(notes, points), height: 260, counts: true }, 'Penalty strokes in each full round')
      : empty('No full rounds yet', filtered ? 'None match the filters.' : 'Full 18-hole rounds show up here.')}`;
}
function changeRow(note, book) {
  const { ready, before, after } = beforeAndAfter(book, note.date);
  return html`<li><span class="when">${shortDate(note.date)}</span><div><b>${note.text}</b><small>${ready
    ? html`${ROLLING} rounds before: ${sg(before.total)}. ${ROLLING} rounds after: ${sg(after.total)}.`
    : `A fair comparison needs ${ROLLING} full rounds on each side. You have ${before.rounds} before and ${after.rounds} since.`}</small></div>
    <button class="quiet" data-do="removeNote" data-id="${note.id}" aria-label="Remove ${note.text}">${icons.close}</button></li>`;
}
function formPicture({ lately, before }) {
  if (!before.rounds) return empty(lately.rounds ? 'Nothing to compare with yet' : 'No full rounds yet', `This needs at least 6 full rounds. You have ${lately.rounds}.`);
  const rows = [['total', 'Everything'], ...Object.entries(CATEGORIES)].map(([id, name]) => ({ id, name, then: id === 'total' ? before.total : before.byCategory[id], now: id === 'total' ? lately.total : lately.byCategory[id] }));
  const ends = rows.flatMap((r) => [r.then, r.now, 0]);
  const low = Math.min(...ends), span = Math.max(...ends) - low || 1;
  const at = (v) => ((v - low) / span) * 92 + 4;
  return html`<div class="form">${rows.map((r, i) => html`<div class="form-row" data-fade style="--i:${i}" tabindex="0" data-tip="${gain(r.now - r.then)}|${r.name}|${gain(r.then)} before, ${gain(r.now)} lately">
      <span>${r.id !== 'total' && dot(r.id)}${r.name}</span>
      <span class="rail"><u style="left:${at(0)}%"></u><s style="left:${Math.min(at(r.then), at(r.now))}%;width:${Math.abs(at(r.now) - at(r.then))}%"></s><i class="then" style="left:${at(r.then)}%"></i><i class="now" style="left:${at(r.now)}%"></i></span>
      <span class="n">${sg(r.now - r.then)}</span></div>`)}</div>
    <p class="legend"><span><i class="key then"></i>${plural(before.rounds, 'round')} before</span><span><i class="key now"></i>Last ${lately.rounds}</span></p>`;
}
const TAGS = { wind: 'Wind', ground: 'Ground', roundType: 'Kind of round' };
function conditionsTable(groups) {
  const rows = groups.flatMap((g) => g.rows);
  const most = Math.max(0.1, ...rows.map((r) => Math.abs(r.total ?? 0)));
  if (!rows.some((r) => r.rounds)) return empty('No full rounds yet', 'Full 18-hole rounds show up here.');
  return html`<table class="buckets stacks conditions"><thead><tr><th></th><th class="n">A round</th><th></th>${Object.entries(CATEGORIES).map(([c, name]) => html`<th class="n" aria-label="${name}">${dot(c)}</th>`)}<th class="n">Rounds</th></tr></thead>
    ${groups.map((g) => html`<tbody><tr class="group"><th colspan="8">${TAGS[g.tag]}</th></tr>${g.rows.map((r) => html`<tr class="${r.rounds < 5 ? 'thin' : ''}"><th scope="row">${capital(r.value)}</th>${r.rounds
      ? html`<td class="n main" data-label="A round">${peek(sg(r.total), `${TAGS[g.tag]}: ${r.value}`, r.shots, r.rounds)}</td><td class="bars">${diverging(r.total, most)}</td>${Object.entries(CATEGORIES).map(([c, name]) => html`<td class="n part ${c}" data-label="${name}">${sg(r.byCategory[c])}</td>`)}<td class="n many" data-label="Rounds">${r.rounds}${early(r.rounds < 5)}</td>`
      : html`<td colspan="6" class="dash">No rounds yet</td><td class="n many" data-label="Rounds">0</td>`}</tr>`)}</tbody>`)}</table>
    <p class="legend">${Object.entries(CATEGORIES).map(([c, name]) => html`<span>${dot(c)}${name}</span>`)}</p>
    <p class="footnote">Rows marked early have fewer than 5 rounds. Harder days cost everyone strokes, so a lower number in strong wind isn't all you.</p>`;
}
