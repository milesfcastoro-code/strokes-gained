import { isEstimate, whoIs } from '../../engine/index.js';
import { lately } from '../../engine/stats.js';
import { icons } from '../art.js';
import { dailyFew, everyCalculated, famousShots, fromAndTo, guessesFor, guessQuestions, historyDate, historyWeek, honoursBoard, legendTidbits, monthName, ON_THE_BOARD, prosWins, seasonTidbits, tidbitOfTheDay, worthTidbits, yourTidbits } from '../lore.js';
import { against, card, diverging, empty, gain, html, levelPicker, peek, plural, today, yesNo } from '../ui.js';
const source = (url) => url && html`<a class="source" href="${url}" target="_blank" rel="noopener noreferrer">Source ${icons.away}</a>`;
export function tidbitCard(now, book) {
  const pick = tidbitOfTheDay(today(), everyCalculated(now, book));
  if (!pick) return '';
  return card('', html`<div class="tidbit"><p class="label">${pick.label}</p>
    <p class="said">${peek(pick.said ?? pick.text, pick.label, pick.shots)}</p>
    <p class="after">${source(pick.source)}<a class="more" href="#/lore">More in Clubhouse Lore ${icons.go}</a></p></div>`, { kind: 'lore-today', piece: 'tidbit' });
}
const FIRST = 4;
const HIDDEN = html`inert aria-hidden="true"`;
function guessing(questions, { guesses, fresh }) {
  return html`<div class="quiz">${questions.map((q) => {
    const picked = guesses[q.id], done = picked !== undefined, right = picked === q.answer;
    return html`<div class="question ${done ? 'answered' : ''} ${q.id === fresh ? 'fresh' : ''}" data-question="${q.id}">
      <div class="asks" ${done ? HIDDEN : ''}><p class="ask">${q.question}</p>
        <div class="options">${q.options.map((option, i) => html`<button class="option ${done && i === q.answer ? 'right' : ''} ${done && i === picked && !right ? 'wrong' : ''}" data-do="guess" data-question="${q.id}" data-pick="${i}" ${done ? 'disabled' : ''}>${option}</button>`)}</div></div>
      ${done && html`<div class="reveal" tabindex="-1"><p class="asked">${q.question}</p>
        <h3>${right ? html`<b>Right.</b>` : html`Not quite: it's <b>${q.options[q.answer]}</b>.`}</h3>
        ${!right && html`<p class="label">You picked ${q.options[picked]}.</p>`}
        <p class="why">${q.explain}</p>
        <button class="more" data-do="askAgain" data-question="${q.id}">Ask again</button></div>`}
    </div>`;
  })}</div>
  <button class="more" data-do="moreGuesses">Three more questions ${icons.go}</button>`;
}
const howFar = (step) => (step ? `${plural(Math.abs(step), 'week')} ${step < 0 ? 'earlier' : 'later'}` : 'This week');
function aWeek(week, step, up, words) {
  const { facts } = week, next = (i) => (i + 1) % facts.length, dayOf = (h) => historyDate(h).replace(/, \d+$/, '');
  const wayTo = (i) => { const to = facts[next(i)]; return to.date === facts[i].date ? historyDate(to) : dayOf(to); };
  return html`<div class="weeks" role="group" aria-label="Weeks"><p class="label">${howFar(step)}</p><button class="more back" data-do="week" data-by="-1">${icons.back} Week before</button><button class="more" data-do="week" data-by="1">Week after ${icons.go}</button>${step ? html`<button class="more home" data-do="week" data-by="0">Back to this week</button>` : ''}</div>
    ${facts.length ? html`<div class="week-facts" aria-live="polite">${facts.map((h, i) => html`<article class="fact ${i === up ? 'on' : ''}" data-do="fact" data-to="${next(i)}" data-at="${i}" ${i !== up ? HIDDEN : ''}>
      <div class="of-day"><b class="num">${h.year}</b><p class="label">${dayOf(h)}</p></div>
      <p class="said">${h.text}</p>
      <p class="after">${source(h.source)}${facts.length > 1 && html`<button class="more next" data-do="fact" data-to="${next(i)}">${wayTo(i)} ${icons.go}</button>`}</p></article>`)}</div>`
    : empty(`Nothing for ${week.words} yet`, words.moreLore)}`;
}
const months = (month) => html`<div class="switch months" role="group" aria-label="Month">${Array.from({ length: 12 }, (_, i) => html`<button data-do="go" data-to="#/lore/${i + 1}" aria-pressed="${yesNo(month === i + 1)}" aria-label="${monthName(i + 1)}">${monthName(i + 1).slice(0, 3)}</button>`)}</div>`;
const dated = (items, all) => html`<ul class="dated">${items.map((h, i) => html`<li class="${i >= FIRST ? 'later' : ''}"><b>${historyDate(h)}</b><p>${h.text} ${source(h.source)}</p></li>`)}</ul>
  ${items.length > FIRST && html`<p class="after"><button class="more" data-do="allWins" aria-expanded="${yesNo(all)}"><span class="closed-words">Show all ${items.length}</span><span class="open-words">Just the first ${FIRST}</span> ${icons.go}</button></p>`}`;
const board = (lines) => html`<ul class="honours">${lines.map((l) => html`<li data-record="${l.id}">
  <div class="what"><h3>${l.name}</h3>${l.about && html`<p>${l.about}</p>`}</div>
  <b class="num">${peek(l.figure, l.name, l.shots)}</b>
  <div class="when"><p>${l.course && `${l.course}, `}<span class="day">${l.day}${l.fresh && html` <span class="fresh">New</span>`}</span></p>${l.since && html`<p class="since">${l.since}</p>`}</div></li>`)}</ul>`;
function measured(shots, best) {
  const most = Math.max(...shots.map((s) => s.gained), best?.strokesGained ?? 0);
  const bar = (gained) => html`<b class="num">${gain(gained)}</b>${diverging(gained, most)}`;
  return html`<ul class="feats">${shots.map((s) => html`<li>
      <div class="which"><h3>${s.title}</h3><p class="label">${s.who}, ${s.year} ${s.event}</p></div>
      <div class="tells"><p>${s.text}</p>${source(s.source)}</div>
      <div class="gained">${bar(s.gained)}<p class="label">${fromAndTo(s)}</p></div></li>`)}
    ${best && html`<li class="mine"><div class="which"><h3>Your best so far</h3><p class="label">${best.day}</p></div>
      <div class="tells"><p>Hole ${best.hole}${best.course && ` at ${best.course}`}. It's on the board above.</p></div>
      <div class="gained">${bar(best.strokesGained)}<p class="label">${fromAndTo({ from: best, to: best.holed ? null : best.next })}</p></div></li>`}</ul>`;
}
export function lore({ everything, quiz, lore: up, words }, detail) {
  const now = lately(everything), date = today();
  const month = Number(detail) >= 1 && Number(detail) <= 12 ? Number(detail) : Number(date.slice(5, 7)), name = monthName(month);
  const pick = tidbitOfTheDay(date, everyCalculated(now, everything)), week = historyWeek(date, up.week), wins = prosWins(month), lines = honoursBoard(everything);
  const yours = yourTidbits(now, everything).filter((t) => !ON_THE_BOARD.includes(t.id));
  const best = lines.find((l) => l.id === 'best-shot'), shots = dailyFew(date, famousShots(everything.level), 3, 'shots');
  const worth = dailyFew(date, worthTidbits(everything.level), 3, 'worth'), yoursToday = dailyFew(date, yours, 3, 'yours');
  const seasons = dailyFew(date, seasonTidbits(), 3, 'seasons'), legends = dailyFew(date, legendTidbits(), 3, 'legends');
  const row = (what, ...cards) => html`<div class="grid" data-row="${what}">${cards}</div>`;
  return [
    row('name',
      html`<div class="w3" data-piece="name"><h1>Clubhouse Lore</h1></div>`,
      card('', html`<div class="tidbit"><div class="top"><p class="label">${pick.label}${!pick.dated && html` <span class="on-day">· ${monthName(Number(date.slice(5, 7)))} ${Number(date.slice(8))}</span>`}</p>${levelPicker(everything.level)}</div>
        <p class="said">${peek(pick.said ?? pick.text, pick.label, pick.shots)}</p>${pick.source && html`<p class="after">${source(pick.source)}</p>`}</div>`, { wide: 9, piece: 'day-fact' })),
    row('question', card('Guess the number', guessing(guessesFor(date, quiz.turn, guessQuestions(now, everything)), quiz), { sub: 'Pick an answer and the card turns over. A new three every day.', piece: 'question' })),
    html`<div class="grid" data-row="history">${card(`${week.words} in golf history`, aWeek(week, up.week, up.fact < week.facts.length ? up.fact : 0, words),
      { sub: 'Each one checked against the page its source link goes to.', piece: 'history' })}</div>`,
    row('board', card('Your honours board', lines.length ? board(lines) : empty('Nothing up yet', 'Add a round and your first records go up.'),
      { sub: `The best of every round so far. A line changes when you beat it.${lines.some((l) => /^best-/.test(l.id)) ? ` The last two are strokes gained against ${against(everything.level)}.` : ''}`, piece: 'board' })),
    row('famous', card('Famous shots, valued', shots.length ? measured(shots, best && { ...best.shots[0], day: best.day }) : empty('None yet', 'Famous shots get added over time.'),
      { sub: `Three a day: what each gained against ${against(everything.level)}, by the same math as your own shots, from the distances its source gives. An old shot is set against modern players too.`, piece: 'famous' })),
    row('wins', card(`How the pros won in ${name}`, html`${months(month)}${wins.length ? dated(wins, up.wins) : empty('None for this month yet', `Pick another month above${words.orAskForMore}.`)}`,
      { sub: 'Tournament strokes gained is against that week’s field, not the baseline above. Newest first.', piece: 'wins', kind: up.wins ? 'open' : '' })),
    row('worth-and-yours',
      card("What it's worth", html`<ul class="tidbits">${worth.map((t) => html`<li>${t.said}</li>`)}</ul>`,
        { sub: isEstimate(everything.level) ? `Three a day, worked out for ${whoIs(everything.level)}: an estimate, from Mark Broadie's amateur research and the USGA's course rating formulas.` : 'Three a day, worked out from the PGA Tour baseline this app uses: more than eight million Tour shots, 2003 to 2010.', wide: 7, piece: 'worth' }),
      card('About your game', yours.length
        ? html`<ul class="tidbits">${yoursToday.map((t) => html`<li>${peek(t.said, t.text, t.shots)}</li>`)}</ul>
          ${now.eligible.length < 5 && html`<p class="caution">With ${plural(now.eligible.length, 'full round')}, these will move a lot as rounds come in.</p>`}`
        : empty('Nothing here yet', 'Add a round and these fill in from your own shots.'),
        { sub: now.eligible.length ? 'Three a day from your rounds, against the same baseline. Click one to see the shots.' : 'From your own shots, against the same baseline', wide: 5, piece: 'yours' })),
    row('seasons', card("Pros' seasons", seasons.length
      ? html`<ul class="seasons">${seasons.map((s) => html`<li><p class="label">${s.year} season</p>${s.figure && html`<b class="num">${s.figure}</b>`}<p class="text">${s.text}</p>${source(s.source)}</li>`)}</ul>`
      : empty('None yet', 'Season facts get added over time.'),
    { sub: 'Three a day: strokes gained over a whole season, a round at a time, against the field.', piece: 'seasons' })),
    row('stories', card('Lore and legends', legends.length
      ? html`<div class="tales">${legends.map((l) => html`<article class="tale"><h3>${l.title}</h3><p>${l.text}</p>${source(l.source)}</article>`)}</div>`
      : empty('None yet', 'Stories get added over time.'),
    { sub: 'Three a day: where golf’s words, traditions and stories come from. A story about a tournament shows in its month. Where a story is disputed, it says so.', piece: 'stories' })),
  ];
}
