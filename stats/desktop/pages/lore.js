import { isEstimate, whoIs } from '../../engine/index.js';
import { lately } from '../../engine/stats.js';
import { dailyFew, everyCalculated, guessesFor, guessQuestions, historyDate, historyIn, legendTidbits, monthName, prosWins, seasonTidbits, tidbitOfTheDay, worthTidbits, yourTidbits } from '../lore.js';
import { card, empty, html, peek, plural, today } from '../ui.js';
const source = (url) => url && html`<a class="source" href="${url}" target="_blank" rel="noopener noreferrer">Source</a>`;
export function tidbitCard(now, book, { wide = 12, more = true } = {}) {
  const pick = tidbitOfTheDay(today(), everyCalculated(now, book));
  if (!pick) return '';
  return card('', html`<div class="tidbit"><p class="label">${pick.label}</p>
    <p class="said">${peek(pick.text, pick.label, pick.shots)}</p>
    <p class="after">${source(pick.source)}${more && html`<a class="more" href="#/lore">More in Clubhouse Lore</a>`}</p></div>`, { wide, kind: 'lore-today' });
}
function guessing(now, book, { guesses, turn }) {
  const asked = guessesFor(today(), turn, guessQuestions(now, book));
  return html`<div class="quiz">${asked.map((q) => {
    const picked = guesses[q.id];
    const done = picked !== undefined;
    return html`<div class="question" data-question="${q.id}">
      <p class="ask">${q.question}</p>
      <div class="options">${q.options.map((option, i) => html`<button class="option ${done && i === q.answer ? 'right' : ''} ${done && i === picked && i !== q.answer ? 'wrong' : ''}" data-do="guess" data-question="${q.id}" data-pick="${i}" ${done ? 'disabled' : ''}>${option}</button>`)}</div>
      ${done && html`<p class="reveal" role="status"><b>${picked === q.answer ? 'Right.' : `Not quite: it's ${q.options[q.answer]}.`}</b> ${q.explain}</p>`}
    </div>`;
  })}</div>
  <button class="button" data-do="moreGuesses">Three more questions</button>`;
}
export function lore({ everything, quiz, words }, detail) {
  const now = lately(everything);
  const month = Number(detail) >= 1 && Number(detail) <= 12 ? Number(detail) : Number(today().slice(5, 7));
  const yours = yourTidbits(now, everything);
  const history = historyIn(month);
  const wins = prosWins(month);
  const worth = dailyFew(today(), worthTidbits(everything.level), 3, 'worth');
  const yoursToday = dailyFew(today(), yours, 3, 'yours');
  const seasons = dailyFew(today(), seasonTidbits(), 3, 'seasons');
  const legends = dailyFew(today(), legendTidbits(), 3, 'legends');
  const list = (items) => html`<ul class="history">${items.map((h) => html`<li><b>${h.date ? historyDate(h) : `${h.year} season`}</b><p>${h.text} ${source(h.source)}</p></li>`)}</ul>`;
  return html`
    <div class="grid">
      ${tidbitCard(now, everything, { more: false })}
      ${card('Guess the number', guessing(now, everything, quiz), { sub: 'Pick an answer to see if you were right. A new three every day.', wide: 12 })}
      ${card("What it's worth", html`<ul class="tidbits">${worth.map((t) => html`<li>${t.text}</li>`)}</ul>`,
        { sub: isEstimate(everything.level) ? `Three a day, worked out for ${whoIs(everything.level)}: an estimate built from published averages (Lou Stagner's Arccos tables and Broadie's Golfmetrics).` : 'Three a day, worked out from the PGA Tour baseline this app uses: more than eight million Tour shots, 2003 to 2010.', wide: 6 })}
      ${card('About your game', yours.length
        ? html`<ul class="tidbits">${yoursToday.map((t) => html`<li>${peek(t.text, t.text, t.shots)}</li>`)}</ul>
          ${now.eligible.length < 5 && html`<p class="caution">With ${plural(now.eligible.length, 'full round')}, these will move a lot as rounds come in.</p>`}`
        : empty('Nothing here yet', 'Add a round and these fill in from your own shots.'),
        { sub: now.eligible.length ? 'Three a day from your rounds, against the same baseline. Click one to see the shots.' : 'From your own shots, against the same baseline', wide: 6 })}
      ${card(`${monthName(month)} in golf history`, html`
        <div class="switch months" role="group" aria-label="Month">${Array.from({ length: 12 }, (_, i) => html`<button data-do="go" data-to="#/lore/${i + 1}" aria-pressed="${month === i + 1 ? 'true' : 'false'}" aria-label="${monthName(i + 1)}">${monthName(i + 1).slice(0, 3)}</button>`)}</div>
        ${history.length ? list(history) : empty(`Nothing for ${monthName(month)} yet`, words.moreLore)}`,
        { sub: 'Each one checked against the page its source link goes to.', wide: 12, id: 'history' })}
      ${card(`How the pros won in ${monthName(month)}`, wins.length ? html`<div class="columns">${list(wins)}</div>` : empty('None for this month yet', `Pick another month above${words.orAskForMore}.`),
        { sub: 'Tournament strokes gained is against that week’s field, not the baseline above. Newest first.', wide: 12, id: 'pros' })}
      ${card("Pros' seasons", seasons.length ? list(seasons) : empty('None yet', 'Season facts get added over time.'),
        { sub: 'Three a day: strokes gained over a whole season, a round at a time, against the field.', wide: 6, id: 'seasons' })}
      ${card('Lore and legends', legends.length ? html`<ul class="history">${legends.map((l) => html`<li><b>${l.title}</b><p>${l.text} ${source(l.source)}</p></li>`)}</ul>` : empty('None yet', 'Stories get added over time.'),
        { sub: 'Three a day: where golf’s words, traditions and stories come from. A story about a tournament shows in its month. Where a story is disputed, it says so.', wide: 6, id: 'legends' })}
    </div>`;
}
