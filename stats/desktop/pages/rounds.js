import { CATEGORIES, whoIs, whyNotEligible } from '../../engine/index.js';
import { nines, roundByPar, roundStory, scoreBreakdown } from '../../engine/stats.js';
import { icons } from '../art.js';
import { breakdownChart, miniStory, storyChart } from '../charts.js';
import { roundCard } from '../round-card.js';
import { capital, card, chart, counting, distanceOf, dot, empty, estimated, html, levelPicker, levelShort, LIE_NAMES, longDate, peek, player, plural, remember, scoreMark, sg, shortDate, simplifiedMark, toPar, withBand } from '../ui.js';
export function roundList({ book, removed, filtered, words }) {
  const row = (body) => html`<div class="grid" data-row="rounds">${card('', body, { piece: 'rounds' })}</div>`;
  if (!book.entries.length) {
    return row(filtered
      ? empty('No rounds match those filters', 'Widen the dates, or pick another course or kind of round.', html`<button class="button" data-do="clearFilters">Clear the filters</button>`)
      : empty('Your first round goes here', words.firstRound, html`<a class="button primary" href="#/add">Add a round</a>`));
  }
  return row(html`<table class="rounds played">
    <thead><tr><th>Date</th><th>Course</th><th class="n">Score</th><th class="n">Strokes gained</th>${Object.entries(CATEGORIES).map(([c, name]) => html`<th class="n">${dot(c)}${name}</th>`)}<th>How it went</th></tr></thead>
    <tbody>${[...book.entries].reverse().map((e) => html`
      <tr data-do="go" data-to="#/rounds/${e.id}">
        <td class="when"><a href="#/rounds/${e.id}">${shortDate(e.round.date)}</a></td>
        <td class="where"><b>${e.round.course || 'Round'}</b><small>${[e.round.tees && `${e.round.tees} tees`, capital(e.round.roundType ?? ''), !e.eligible && "doesn't count as a full round"].filter(Boolean).join(', ')}${simplifiedMark(e.round)}</small></td>
        <td class="n shot"><b class="score">${e.result.score}</b> <small>${toPar(e.result.score - e.result.par)}${e.result.holesWithScore !== 18 && `, ${plural(e.result.holesWithScore, 'hole')}`}</small></td>
        <td class="n gained-all" data-label="Strokes gained">${sg(e.result.strokesGained)}</td>
        ${Object.entries(CATEGORIES).map(([c, name]) => html`<td class="n part ${c}" data-label="${name}">${sg(e.result.byCategory[c].strokesGained)}</td>`)}
        <td class="went">${miniStory(roundStory(e))}</td>
      </tr>`)}</tbody></table>
    ${removed > 0 && html`<p class="footnote">${plural(removed, 'round')} removed from your stats ${removed === 1 ? "isn't" : "aren't"} shown.</p>`}`);
}
const shotLine = (s) => html`<li><button class="shotrow" data-do="peek" data-n="${remember(`Hole ${s.hole}`, [s])}"><span>${sg(s.strokesGained)}</span><span><b>Hole ${s.hole}</b><small>${LIE_NAMES[s.lie]}, ${distanceOf(s)}${s.holed ? ', holed' : s.next ? `, to ${LIE_NAMES[s.next.lie].toLowerCase()}, ${distanceOf(s.next)}` : ''}</small></span><span class="part">${dot(s.category)}${CATEGORIES[s.category]}</span></button></li>`;
const overHoles = ({ scored }, holes) => scored < holes.length && html`<small class="over" title="A conceded hole has no score, so its par is left out too">${plural(scored, 'hole')}</small>`;
const holeList = (numbers) => (numbers.length === 1 ? `Hole ${numbers[0]}` : `Holes ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`);
function parLine(entry) {
  return html`<div class="parline">${roundByPar(entry).map((p) => html`<div>
    <span class="label">Par ${p.par}s</span>
    <b>${p.scored.holes ? peek(p.scored.score, `Par ${p.par}s, holed`, p.scored.shots) : '–'}${p.scored.holes > 0 && html` <small>${toPar(p.scored.toPar)}</small>`}</b>
    <small>${plural(p.holes, 'hole')}${p.holes > 0 && html`, ${peek(sg(p.strokesGained), `Par ${p.par}s`, p.shots)} strokes gained`}</small>
    ${p.conceded.length > 0 && html`<small class="left-out">${holeList(p.conceded)} conceded: in strokes gained, not the score</small>`}
    ${p.unknown.length > 0 && html`<small class="left-out">${holeList(p.unknown)} marked unknown: left out</small>`}
  </div>`)}</div>`;
}
export function roundPage({ everything }, id) {
  const { level } = everything;
  const entry = everything.entries.find((e) => e.id === id);
  if (!entry) return card('', empty("That round isn't here", 'It may have been removed from your stats.', html`<a class="button" href="#/rounds">Back to your rounds</a>`), { piece: 'missing' });
  const { round, result, shots } = entry;
  const onHole = (n) => shots.filter((s) => s.hole === n);
  const story = roundStory(entry).map((p) => ({ ...p, peek: remember(`Hole ${p.hole}, par ${p.par}`, onHole(p.hole)) }));
  const made = scoreBreakdown(entry);
  const steps = made.steps.map((s) => ({ ...s, label: CATEGORIES[s.category], peek: remember(CATEGORIES[s.category], shots.filter((x) => x.category === s.category)) }));
  const ranked = [...shots].sort((a, b) => a.strokesGained - b.strokesGained);
  const why = whyNotEligible(round);
  const halves = nines(entry);
  return withBand(html`
    <a class="back" href="#/rounds">${icons.back} All rounds</a>
    <section class="round-head" data-piece="round">
      <div class="which"><h1>${round.course || 'Round'}</h1><p>${[longDate(round.date), round.tees && `${round.tees} tees`, capital(round.roundType ?? ''), round.wind && `${round.wind} wind`, round.ground && `${round.ground} ground`].filter(Boolean).join(', ')}</p>${round.simplified && html`<p>${simplifiedMark(round)} Logged in Simplified mode: no miss tags, a club only off the tee</p>`}${why.length > 0 && html`<p class="caution">Left out of per-round figures because ${why.join(', and ')}.</p>`}</div>
      <div class="big"><b>${result.score}</b><span>${toPar(result.score - result.par)}</span></div>
      <div class="against"><span class="label">strokes gained</span>${levelPicker(level)}</div>
      <div class="big"><b class="sg">${peek(counting(result.strokesGained, 'round'), 'The whole round', shots)}</b></div>
    </section>`, html`
    ${story.length > 0 && html`<div class="grid" data-row="story">${card('Round story', chart(storyChart, { holes: story }, 'Strokes gained building up hole by hole'), { sub: 'Strokes gained building up hole by hole. Click a hole to see its shots.', piece: 'story' })}</div>`}
    <div class="grid" data-row="breakdown">${card('Score breakdown', chart(breakdownChart, { ...made, steps, whole: result.holes.every((h) => h.outcome === 'holed'), start: levelShort(level) }, `From ${whoIs(level)}'s expected score to yours`), { sub: `${player(level)} would expect ${made.tour.toFixed(1)}${estimated(level)} on ${made.holes === 18 ? 'this course' : `these ${made.holes} holes`}. Here's how you got to your score.`, piece: 'breakdown' })}</div>
    <div class="grid" data-row="shots">
      ${card('The shots that decided it', html`<div class="two"><div><h3>Best</h3><ul class="plain">${ranked.slice(-4).reverse().map(shotLine)}</ul></div><div><h3>Costliest</h3><ul class="plain">${ranked.slice(0, 4).map(shotLine)}</ul></div></div>`, { wide: 7, piece: 'shots' })}
      ${card('Round card', html`<div class="cardview">${roundCard(entry, level)}<div><button class="button primary" data-do="savePicture" data-id="${id}">${icons.save} Save the picture</button><p class="footnote" id="saved" role="status"></p></div></div>`, { sub: 'One picture of the round, sized for a phone', wide: 5, piece: 'picture' })}
    </div>
    <div class="grid" data-row="card">${card('Scorecard', html`<div class="scorecards">${halves.map(({ holes, ...sum }) => html`<table class="scorecard">
          <tr><th>Hole</th>${holes.map((h) => html`<th>${h.number}</th>`)}<th>Total</th></tr>
          <tr><td>Yards</td>${holes.map((h) => html`<td>${h.yards ?? '–'}</td>`)}<td>${sum.yards}</td></tr>
          <tr><td>Par</td>${holes.map((h) => html`<td>${h.par}</td>`)}<td>${sum.scored ? sum.par : '–'}${overHoles(sum, holes)}</td></tr>
          <tr class="scores"><td>Score</td>${holes.map((h) => html`<td>${h.outcome === 'conceded' ? html`<span class="mark" title="Conceded or picked up">C</span>` : scoreMark(h.score, h.par)}</td>`)}<td><b>${sum.scored ? sum.score : '–'}</b>${overHoles(sum, holes)}</td></tr>
          <tr class="gains"><td>Strokes gained</td>${holes.map((h) => html`<td>${h.counted ? peek(sg(h.strokesGained), `Hole ${h.number}, par ${h.par}`, onHole(h.number)) : '–'}</td>`)}<td>${sg(sum.strokesGained)}</td></tr>
        </table>`)}</div>
        ${parLine(entry)}`, { piece: 'scorecard' })}</div>`);
}
