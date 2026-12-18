import { CATEGORIES } from '../../engine/index.js';
import { byPar, lately, leakTable, perRound, practiceFocus, trend } from '../../engine/stats.js';
import { drillArt, icons } from '../art.js';
import { showsAverage, sparkline, trendChart } from '../charts.js';
import { drillsFor } from '../drills.js';
import { insights } from '../insights.js';
import { tidbitCard } from './lore.js';
import { against, card, chart, counting, diverging, dot, early, empty, html, parEarly, peek, plural, range, remember, sg, shortDate, simplifiedMark, toPar, withBand, yesNo } from '../ui.js';
export const CATEGORY_PAGE = { offTheTee: 'tee', approach: 'approach', aroundTheGreen: 'around', putting: 'putting' };
export const changeMarks = (notes, points) => notes.filter((n) => n.kind === 'change').map((n) => ({ date: n.date, text: n.text, at: points.filter((p) => p.date < n.date).length }));
export const trendLegend = (count) => html`<p class="legend"><span><i class="key gain"></i>Gained</span><span><i class="key loss"></i>Lost</span>${showsAverage(count) && html`<span><i class="key average"></i>Average of the last 10</span>`}</p>`;
export const leakName = ({ category, label }) => ({
  offTheTee: label === 'Driver' || label === '3-wood' ? `${label} off the tee` : 'Other clubs off the tee',
  approach: `Approaches from ${range(label)}`,
  aroundTheGreen: `Short game from ${label === 'Recovery' ? 'trouble' : label === 'Fringe' ? 'the fringe' : label.toLowerCase()}`,
  putting: `Putts from ${range(label)}`,
})[category];
export function leakList(leaks, rounds, { first = Infinity } = {}) {
  const most = Math.max(...leaks.map((l) => Math.abs(l.perRound)));
  return html`<div class="leaks" role="table" aria-label="Strokes gained per round, worst first">${leaks.map((l, i) => html`
    <button class="leak ${l.thin ? 'thin' : ''} ${i >= first ? 'more' : ''}" data-do="peek" data-n="${remember(leakName(l), l.shots, rounds)}">
      <span class="name">${dot(l.category)}${leakName(l)}</span>${diverging(l.perRound, most)}<span class="num">${sg(l.perRound)}</span><small>${plural(l.count, 'shot')}${early(l.thin)}</small>
    </button>`)}</div>`;
}
export function trainThis(leak, gear) {
  const [drill] = drillsFor(leak, gear);
  return drill
    ? html`<a class="train" href="#/training/${drill.id}">${drillArt[drill.art]()}<span><b>${drill.name}</b><small>${leak.focus}</small></span>${icons.go}</a>`
    : html`<p class="footnote">${leak.focus ? `${leak.focus}. ` : ''}No drill for this one with what you have to practice with.</p>`;
}
function practiceLine(leak, gear) {
  const [drill] = drillsFor(leak, gear);
  return html`<li><p><b>${leakName(leak)}</b><span>${sg(leak.perRound)} a round</span></p>
    ${drill ? html`<a class="more" href="#/training/${drill.id}">${drill.name} ${icons.go}</a>` : html`<small>${leak.focus ? `${leak.focus}. ` : ''}No drill for this one with what you have to practice with.</small>`}</li>`;
}
const SHOWN = 6;
const SAID = 5;
export function overview({ book, everything, notes, filtered, gear, allLeaks, allFindings, yours, words }) {
  if (!book.entries.length) {
    return filtered
      ? empty('No rounds match those filters', 'Widen the dates, or pick another course or kind of round.', html`<button class="button" data-do="clearFilters">Clear the filters</button>`)
      : empty('Your first round goes here', words.firstRound, html`<a class="button primary" href="#/add">Add a round</a>`);
  }
  const now = lately(book);
  const average = perRound(book);
  const points = trend(book);
  const leaks = leakTable(now);
  const focus = practiceFocus(now);
  const latest = book.entries.at(-1);
  const said = insights(now, yours);
  const top = html`<div class="hero">
    <div class="figure">
      <p>Strokes gained per round</p>
      <b>${average.rounds ? peek(counting(average.total, 'average'), 'Strokes gained per round', average.shots, average.rounds) : '–'}</b>
      <p>${average.rounds ? `Your last ${average.rounds === 1 ? 'full round' : `${average.rounds} full rounds`}, against ${against(book.level)}` : 'Needs a full 18-hole round'}</p>
      ${average.rounds > 0 && average.rounds < 5 && html`<p class="caution">With only ${plural(average.rounds, 'full round')}, these are early signs.</p>`}
    </div>
    <div class="trend"><div class="trend-head"><h2>Round by round</h2>${trendLegend(points.length)}</div>
      ${points.length ? chart(trendChart, { points: points.map((p) => ({ ...p, value: p.total, rolling: p.rolling.total })), changes: changeMarks(notes, points), height: 230 }, 'Strokes gained in each full round. Click one to open it.')
        : html`<p>Full 18-hole rounds show up here.</p>`}</div>
  </div>`;
  const body = html`
    <div class="tiles parts">${Object.entries(CATEGORIES).map(([c, name]) => html`
      <a class="tile ${c}" href="#/stats/${CATEGORY_PAGE[c]}">
        <span class="label">${name}</span><b>${average.rounds ? counting(average.byCategory[c], c) : '–'}</b><small>a round</small>
        ${sparkline(points.slice(-10).map((p) => p.byCategory[c]))}
      </a>`)}</div>
    <div class="grid">
      ${card('Where the strokes go', leaks.length ? html`${leakList(leaks, now.eligible.length, { first: SHOWN })}
          ${leaks.length > SHOWN && html`<button class="more" data-do="allLeaks" aria-expanded="${yesNo(allLeaks)}"><span class="closed-words">Show all ${leaks.length}</span><span class="open-words">Just the top ${SHOWN}</span>${icons.go}</button>`}
          <p class="total">Adds up to ${sg(average.total)} a round</p>`
        : empty('No full rounds yet', 'This needs a full 18-hole round.'), { sub: 'Strokes gained per round, worst first. Early ones have fewer than 20 shots.', wide: 7, kind: allLeaks ? 'open' : '' })}
      <div class="w5 stack">
        ${said.length > 0 && card('What stands out', html`<ul class="findings">${said.map(({ text, shots, thin }, i) => html`<li class="${i >= SAID ? 'later' : ''}">${peek(html`${text}${early(thin)}`, text, shots)}</li>`)}</ul>
          ${said.length > SAID && html`<button class="more" data-do="allFindings" aria-expanded="${yesNo(allFindings)}"><span class="closed-words">Show all ${said.length}</span><span class="open-words">Just the top ${SAID}</span>${icons.go}</button>`}`,
          { kind: allFindings ? 'open' : '' })}
        ${card('Practice next', focus.length ? html`<ul class="practice">${focus.map((l) => practiceLine(l, gear))}</ul><a class="more" href="#/training">This week's plan ${icons.go}</a>`
          : empty('Nothing leaking yet', 'Once a full round is in, your two biggest leaks show up here.'))}
        ${parCard(now)}
        ${card('Latest round', html`<a class="latest" href="#/rounds/${latest.id}"><span><b>${latest.round.course || 'Round'}</b><small>${shortDate(latest.round.date)}${latest.round.tees ? `, ${latest.round.tees} tees` : ''}${simplifiedMark(latest.round)}</small></span>
          <b class="score">${latest.result.score}</b><small>${toPar(latest.result.score - latest.result.par)}</small>${sg(latest.result.strokesGained)}</a>`)}
      </div>
      ${tidbitCard(lately(everything), everything)}
    </div>`;
  return withBand(top, body);
}
function parCard(now) {
  const rounds = now.eligible.length;
  const pars = byPar(now);
  return card('By par', rounds ? html`<table class="buckets pars"><tbody>${pars.map((p) => html`<tr><th scope="row">Par ${p.par}s</th>${p.holes
      ? html`<td class="n">${peek(p.scored.average === null ? '–' : p.scored.average.toFixed(2), `Par ${p.par}s, holed`, p.scored.shots)}</td><td class="n">${peek(sg(p.perHole), `Par ${p.par}s`, p.shots)}</td><td class="n">${plural(p.holes, 'hole')}${parEarly(p)}</td>`
      : html`<td colspan="3" class="dash">None yet</td>`}</tr>`)}</tbody></table>
    <a class="more" href="#/stats/scoring">More by par ${icons.go}</a>`
    : empty('No full rounds yet', 'Your par 3s, 4s and 5s show up here after a full round.'),
  { sub: rounds > 0 && `Average score and strokes gained a hole, ${rounds === 1 ? 'your last full round' : `last ${rounds} full rounds`}` });
}
