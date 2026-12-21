import { courseHandicap, FEWEST, handicap as workOut, indexText, strokesText } from '../../engine/handicap.js';
import { indexChart } from '../charts.js';
import { card, chart, empty, html, plural, shortDate, today, withBand } from '../ui.js';
export const officialIndex = (notes) => notes.filter((n) => n.kind === 'index').sort((a, b) => a.date.localeCompare(b.date) || a.savedAt.localeCompare(b.savedAt)).at(-1) ?? null;
export function handicap({ allRounds, courses, notes, words }) {
  const official = officialIndex(notes);
  const { index, counts, scores, rows, history } = workOut(allRounds, courses, { official: official?.index ?? null });
  const known = official?.index ?? index;
  const rated = courses.filter((c) => c.rating && c.slope && c.holes.length === 18);
  const unrated = [...new Map(rows.filter((r) => r.why?.includes('rating')).map((r) => [`${r.round.course} ${r.round.tees}`, r.round])).values()];
  return withBand(html`<div class="tiles plain-tiles" data-piece="figures">
      <div class="tile"><span class="label">Estimated index</span><b>${index === null ? html`${scores}<i> of ${FEWEST} rounds</i>` : indexText(index)}</b><small>${index === null ? 'It takes three rated rounds' : `${counts.use === 1 ? 'Your best round' : `The best ${counts.use}`} of your last ${Math.min(scores, 20)}${counts.adjust ? `, less ${-counts.adjust} while there are only a few` : ''}`}</small></div>
      <div class="tile"><span class="label">Official index</span><b>${official ? indexText(official.index) : '–'}</b><small>${official ? words.indexFrom(official.date) : 'Type it in below'}</small></div>
      ${known !== null && rated.slice(0, 3).map((c) => html`<div class="tile"><span class="label">Strokes at ${c.course}</span><b>${strokesText(courseHandicap(known, { ...c, par: c.holes.reduce((t, h) => t + h.par, 0) }))}</b><small>${c.tees ? `${c.tees} tees. ` : ''}A plus means you give them</small></div>`)}
    </div>`, html`
    ${unrated.length > 0 && html`<div class="warning" data-piece="unrated"><p><b>${unrated.map((r) => `${r.course || 'A course'}${r.tees ? `, ${r.tees} tees` : ''}`).join(' and ')} ${unrated.length === 1 ? 'needs' : 'need'} a rating and slope</b> before rounds there can count. ${words.addRating(unrated.length === 1)}.</p></div>`}
    <div class="grid" data-row="indexes">
      ${card('Over time', history.length > 1 ? chart(indexChart, { points: history }, 'Your estimated index over time') : empty('Not enough rounds yet', `The line starts once the estimate has changed. It takes ${FEWEST + 1} rated rounds.`), { sub: 'Your estimated index after each round. Higher on the chart is better.', wide: 8, piece: 'index' })}
      ${card('Your official index', html`<form data-form="index" class="inline"><label>Date<input type="date" name="date" value="${today()}" required></label><label>Index<input name="index" placeholder="${words.indexExample}" maxlength="5" class="short" required></label><button class="button primary">Save</button></form><p class="alert" id="problem" role="alert"></p>
        <p class="footnote">${words.indexNote}</p>`, { wide: 4, piece: 'official' })}
    </div>
    <div class="grid" data-row="differentials">
      ${card('Round by round', html`${rows.length ? html`<table class="rounds opens differentials stacks"><thead><tr><th>Date</th><th>Course</th><th class="n">Counted score</th><th class="n">Differential</th><th></th></tr></thead><tbody>${rows.map((r) => html`
          <tr class="${r.why ? 'thin' : ''}" data-do="go" data-to="#/rounds/${r.round.id}"><td class="when"><a href="#/rounds/${r.round.id}">${shortDate(r.round.date)}</a></td><td class="where"><b>${r.round.course || 'Round'}</b><small>${r.why ? `Doesn't count because ${r.why}` : r.yardsOff !== null ? `Played ${Math.abs(r.yardsOff)} yards ${r.yardsOff < 0 ? 'shorter' : 'longer'} than it's rated, so this looks a little ${r.yardsOff < 0 ? 'better' : 'worse'} than it was` : ''}</small></td>
          <td class="n main counted" data-label="Counted score"><span class="score">${r.score ?? '–'}</span></td><td class="n main differential" data-label="Differential"><b class="diff num">${r.differential === null ? '–' : indexText(r.differential)}</b></td><td class="counts-it">${r.used && html`<span class="used">Counts</span>`}</td></tr>`)}</tbody></table>` : empty('No rounds yet', 'Add a round and it shows up here.')}
        <p class="footnote">Worked out from the World Handicap System's published rules. Practice and nine-hole rounds are left out.</p>`, { sub: rows.length ? `${plural(rows.filter((r) => !r.why).length, 'round')} with a rating. A differential is how a round compares with what a scratch player would be expected to shoot.` : '', wide: 12, piece: 'differentials' })}
    </div>`);
}
