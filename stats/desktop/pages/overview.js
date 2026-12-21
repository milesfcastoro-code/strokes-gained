import { levelName } from '../../engine/expected.js';
import { CATEGORIES } from '../../engine/index.js';
import { byPar, lately, leakTable, perRound, practiceFocus, roundStory, trend } from '../../engine/stats.js';
import { icons } from '../art.js';
import { miniStory, showsAverage, sparkline, trendChart } from '../charts.js';
import { drillsFor } from '../drills.js';
import { insights } from '../insights.js';
import { tidbitCard } from './lore.js';
import { against, card, chart, counting, diverging, dot, empty, html, peek, plural, range, remember, ring, sg, shortDate, simplifiedMark, toPar, withBand, yesNo } from '../ui.js';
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
      <span class="name">${dot(l.category)}${leakName(l)}</span>${diverging(l.perRound, most)}<span class="num">${sg(l.perRound)}</span><small>${plural(l.count, 'shot')}${ring(l.thin)}</small>
    </button>`)}</div>`;
}
function practiceLine(leak, gear) {
  const [drill] = drillsFor(leak, gear);
  return html`<li><p><b>${dot(leak.category)}${leakName(leak)}</b><span>${sg(leak.perRound)} <small>a round</small></span></p>
    ${drill ? html`<a class="more" href="#/training/${drill.id}">${drill.name} ${icons.go}</a>` : html`<small>${leak.focus ? `${leak.focus}. ` : ''}No drill for this one with what you have to practice with.</small>`}</li>`;
}
const SHOWN = 6;
const SAID = 5;
const opener = (what, open, all, top) => html`<p class="after"><button class="more" data-do="${what}" aria-expanded="${yesNo(open)}"><span class="closed-words">Show all ${all}</span><span class="open-words">Just the top ${top}</span>${icons.go}</button></p>`;
const nothingYet = (title, words, action) => withBand(html`<section class="hero blank" data-piece="headline"><div class="figure">${empty(title, words, action)}</div><div class="trend"></div></section>`, '');
export function overview({ book, everything, notes, filtered, gear, allLeaks, allFindings, yours, words }) {
  if (!book.entries.length) {
    return filtered
      ? nothingYet('No rounds match those filters', 'Widen the dates, or pick another course or kind of round.', html`<button class="button" data-do="clearFilters">Clear the filters</button>`)
      : nothingYet('Your first round goes here', words.firstRound, html`<a class="button primary" href="#/add">Add a round</a>`);
  }
  const now = lately(book);
  const average = perRound(book);
  const points = trend(book);
  const leaks = leakTable(now);
  const focus = practiceFocus(now);
  const said = insights(now, yours);
  const top = html`<section class="hero" data-piece="headline">
    <div class="figure">
      <p class="label">Strokes gained per round</p>
      <b>${average.rounds ? peek(counting(average.total, 'average'), 'Strokes gained per round', average.shots, average.rounds) : '–'}</b>
      <p class="caption">${average.rounds ? `Your last ${average.rounds === 1 ? 'full round' : `${average.rounds} full rounds`}, against ${against(book.level)}` : 'Needs a full 18-hole round'}</p>
      ${average.rounds > 0 && average.rounds < 5 && html`<p class="caution">With only ${plural(average.rounds, 'full round')}, these are early signs.</p>`}
    </div>
    <div class="trend"><div class="trend-head"><h2>Round by round<span class="latest-of"></span></h2>${points.length > 0 && trendLegend(points.length)}</div>
      ${points.length ? chart(trendChart, { points: points.map((p) => ({ ...p, value: p.total, rolling: p.rolling.total })), changes: changeMarks(notes, points), zero: levelName(book.level), fit: true, height: 300 }, 'Strokes gained in each full round. Click one to open it.')
        : html`<p class="caption">Full 18-hole rounds show up here.</p>`}</div>
  </section>`;
  const body = html`
    <div class="tiles parts" data-piece="parts">${Object.entries(CATEGORIES).map(([c, name]) => html`
      <a class="tile ${c}" href="#/stats/${CATEGORY_PAGE[c]}">
        <span class="label">${dot(c)}${name}</span><b>${average.rounds ? counting(average.byCategory[c], c) : '–'}</b><small>a round</small>
        ${sparkline(points.slice(-10).map((p) => p.byCategory[c]))}
      </a>`)}</div>
    <div class="grid" data-row="where">
      ${card('Where the strokes go', leaks.length ? html`${leakList(leaks, now.eligible.length, { first: SHOWN })}
          ${leaks.length > SHOWN && opener('allLeaks', allLeaks, leaks.length, SHOWN)}
          <p class="total"><span>Adds up to</span> <span>${sg(average.total)} <small>a round</small></span></p>`
        : empty('No full rounds yet', 'This needs a full 18-hole round.'), { sub: 'Strokes gained per round, worst first', wide: 7, kind: allLeaks ? 'open' : '', piece: 'leaks', early: leaks.some((l) => l.thin) && 'shots' })}
      ${said.length > 0 && card('What stands out', html`<ul class="findings">${said.map((s, i) => html`<li class="${i >= SAID ? 'later' : ''}">${peek(html`${s.said}${ring(s.thin)}`, s.text, s.shots)}</li>`)}</ul>
          ${said.length > SAID && opener('allFindings', allFindings, said.length, SAID)}`,
        { wide: 5, kind: allFindings ? 'open' : '', piece: 'findings', early: said.some((s) => s.thin) && 'shots' })}
    </div>
    <div class="grid" data-row="next">
      ${card('Practice next', focus.length ? html`<ul class="practice">${focus.map((l) => practiceLine(l, gear))}</ul><p class="after"><a class="more" href="#/training">This week's plan ${icons.go}</a></p>`
        : empty('Nothing leaking yet', 'Once a full round is in, your two biggest leaks show up here.'), { wide: 4, piece: 'practice' })}
      ${parCard(now)}
      ${lastRound(book.entries.at(-1))}
    </div>
    ${tidbitCard(lately(everything), everything)}`;
  return withBand(top, body);
}
function lastRound({ id, round, result, ...entry }) {
  return card('Latest round', html`<a class="latest" href="#/rounds/${id}">
      <span class="mine"><b class="score">${result.score}</b> <small class="to-par">${toPar(result.score - result.par)}</small></span>
      <span class="where"><b>${round.course || 'Round'}</b> <small>${shortDate(round.date)}${round.tees ? `, ${round.tees} tees` : ''}${simplifiedMark(round)}</small></span>
      <span class="gained-all">${sg(result.strokesGained)} <small class="label">strokes gained</small></span>
      ${miniStory(roundStory({ id, round, result, ...entry }), 300, 54)}</a>`, { wide: 4, piece: 'last-round' });
}
function parCard(now) {
  const rounds = now.eligible.length;
  const pars = byPar(now);
  return card('By par', rounds ? html`<table class="buckets pars"><tbody>${pars.map((p) => html`<tr><th scope="row">Par ${p.par}s</th>${p.holes
      ? html`<td class="n average">${peek(p.scored.average === null ? '–' : p.scored.average.toFixed(2), `Par ${p.par}s, holed`, p.scored.shots)}</td><td class="n worth">${peek(sg(p.perHole), `Par ${p.par}s`, p.shots)}</td><td class="n holes">${plural(p.holes, 'hole')}${ring(p.thin, 'holes')}</td>`
      : html`<td colspan="3" class="dash">None yet</td>`}</tr>`)}</tbody></table>
    <p class="after"><a class="more" href="#/stats/scoring">More by par ${icons.go}</a></p>`
    : empty('No full rounds yet', 'Your par 3s, 4s and 5s show up here after a full round.'),
  { sub: rounds > 0 && `Average score and strokes gained a hole, ${rounds === 1 ? 'your last full round' : `last ${rounds} full rounds`}`, wide: 4, piece: 'pars', early: rounds > 0 && pars.some((p) => p.holes && p.thin) && 'holes' });
}
