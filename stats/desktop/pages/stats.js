import { CATEGORIES } from '../../engine/index.js';
import { approach, aroundTheGreen, AT_THE_GREEN, bigMisses, byPar, CLOSE_CALL, ENOUGH_HOLES, ENOUGH_SHOTS, lately, lengthOrAccuracy, offTheTee, penalties, practiceLeaks, putting, traditional, whatMoreIsWorth } from '../../engine/stats.js';
import { isEstimate } from '../../engine/expected.js';
import { drillArt, icons } from '../art.js';
import { drillsFor } from '../drills.js';
import { showsAverage, trendChart } from '../charts.js';
import { against, capital, card, diverging, dot, earlyKey, empty, estimated, feetLeft, gain, howTo, html, levelShort, oneDecimal, outOf, parAverage, peek, percent, plural, range, remember, ring, sample, sg, strokes, toPar, withBand, chart, yesNo } from '../ui.js';
import { missPicker, missSummary, simplifiedNote } from '../miss-summary.js';
import { leakName } from './overview.js';
const WHOLE = 'whole-game';
const TABS = [['tee', 'Off the tee', 'offTheTee'], ['approach', 'Approach', 'approach'], ['around', 'Around the green', 'aroundTheGreen'], ['putting', 'Putting', 'putting'], ['scoring', 'Scoring', WHOLE], ['penalties', 'Penalties', WHOLE]];
export function stats(app, which = TABS[0][0]) {
  const { book, filtered, gear, penaltyBy, yours, panels } = app;
  const own = panels.stats ?? [];
  if (!book.shots.length) {
    return html`<div class="grid" data-row="nothing">${card('', filtered
      ? empty('No rounds match those filters', 'Widen the dates, or pick another course or kind of round.', html`<button class="button" data-do="clearFilters">Clear the filters</button>`)
      : empty('Stats start with one round', 'Add a round and every shot in it is counted here.', html`<a class="button primary" href="#/add">Add a round</a>`), { piece: 'nothing' })}</div>`;
  }
  const page = { putting: puttingPage, approach: approachPage, tee: teePage, around: aroundPage, penalties: (b) => penaltiesPage(b, penaltyBy, yours), scoring: scoringPage, ...Object.fromEntries(own.map((tab) => [tab.id, () => tab.page(app)])) }[which] ?? teePage;
  earlyTiles = null;
  const body = page(book, gear, yours);
  return withBand(html`<nav class="tabs" data-piece="tabs" aria-label="Part of the game">${[...TABS, ...own.map((tab) => [tab.id, tab.name, WHOLE])].map(([id, name, category]) => html`<a href="#/stats/${id}" ${id === which ? html`aria-current="page"` : ''}>${dot(category)}${name}</a>`)}${earlyTiles && earlyKey(earlyTiles)}</nav>`, body);
}
let earlyTiles = null;
const keyFor = (things, what = 'shots') => (things.some(Boolean) ? what : undefined);
function tiles(list) {
  const shown = list.filter(Boolean);
  earlyTiles = shown.find((t) => t.thin) ? shown.find((t) => t.thin).counted ?? 'shots' : null;
  return html`<div class="tiles plain-tiles" data-piece="figures">${shown.map(({ label, value, note, shots, rounds, thin, sampled }) => html`
  <div class="tile ${thin ? 'thin' : ''}"><span class="label">${label}</span><b>${shots ? peek(value, label, shots, rounds) : value}</b><small>${note}${!sampled && ring(thin)}</small></div>`)}</div>`;
}
function aRound(book) {
  const full = book.eligible.length;
  if (!full) return 'a round, once there\'s a full round';
  return full < book.entries.length ? `a round, over ${plural(full, 'full round')}` : 'a round';
}
const sgTile = (book, label, g, word = 'shot', extra = '') => ({
  label,
  value: g.perRound === null ? '–' : sg(g.perRound),
  note: html`<small>${aRound(book)}${g.count > 0 && html` · ${sg(g.average)} a ${word}`}</small>${sample(g, word, ring)}${extra}`,
  shots: g.shots, thin: g.thin, sampled: true,
});
function missedTile(book, m) {
  if (!m.count) return { label: 'Missed fairways', value: '–', note: m.hit.count ? 'None missed yet' : 'No drives yet' };
  return {
    label: 'Missed fairways',
    value: m.perRound === null ? '–' : sg(m.perRound),
    note: html`<small>${aRound(book)}</small><small>${sg(m.average)} a missed drive${m.hit.count > 0 && html`, ${sg(m.hit.average)} a hit one`}</small>${sample(m, 'missed drive', ring)}`,
    shots: m.shots, thin: m.thin, sampled: true,
  };
}
const most = (rows) => Math.max(0.1, ...rows.map((r) => Math.abs(r.average ?? 0)));
const paleNote = 'Early means fewer than 20 shots, so it can still move a lot. Per round counts full rounds only.';
const tableKey = (rows) => keyFor(rows.filter((r) => r.count).map((r) => r.thin));
function buckets(rows, columns) {
  const top = most(rows);
  return html`<table class="buckets stacks"><thead><tr><th></th><th class="n">Per shot</th><th></th><th class="n">Per round</th>${columns.map(([name]) => html`<th class="n">${name}</th>`)}<th class="n">Shots</th></tr></thead>
    <tbody>${rows.filter((r) => r.count).map((r) => html`<tr class="${r.thin ? 'thin' : ''}"><th scope="row">${r.label}</th>
      <td class="n main" data-label="Per shot">${peek(sg(r.average), r.label, r.shots)}</td><td class="bars">${diverging(r.average, top)}</td>
      <td class="n per-round" data-label="Per round">${sg(r.perRound)}</td>
      ${columns.map(([name, value]) => html`<td class="n" data-label="${name}">${value(r)}</td>`)}<td class="n" data-label="Shots">${r.count}${ring(r.thin)}</td></tr>`)}</tbody></table>`;
}
function trainCard(book, category, gear) {
  const now = lately(book);
  const worst = practiceLeaks(now).find((l) => l.category === category);
  const shown = { wide: 4, piece: 'train' };
  if (!worst) return card('Train this', empty(now.eligible.length ? 'Nothing leaking here' : 'No full rounds yet', now.eligible.length ? 'This part of your game is gaining strokes.' : 'Your biggest leak here shows up after a full round.'), shown);
  const [drill] = drillsFor(worst, gear);
  return card('Train this', html`${drill && html`<div class="pic" data-do="go" data-to="#/training/${drill.id}">${drillArt[drill.art]()}</div>`}
    <ul class="practice"><li><p><b>${dot(category)}${leakName(worst)}</b><span>${sg(worst.perRound)} <small>a round</small></span></p>
      ${drill ? html`<a class="more" href="#/training/${drill.id}">${drill.name} ${icons.go}</a><small>${worst.focus}</small>`
        : html`<small>${worst.focus ? `${worst.focus}. ` : ''}No drill for this one with what you have to practice with.</small>`}</li></ul>
    <p class="after"><a class="more" href="#/training">This week's plan ${icons.go}</a></p>`, shown);
}
function puttingPage(book, gear) {
  const p = putting(book);
  return html`
    ${tiles([
      sgTile(book, 'All putts', p.all, 'putt'),
      { label: 'Holed inside 6 feet', value: percent(p.inside6.rate), note: `${outOf(p.inside6)} · ${levelShort(book.level)} ${percent(p.inside6.tour)}${estimated(book.level)}`, shots: p.inside6.shots },
      { label: 'Three-putts a round', value: oneDecimal(p.threePutts.perRound), note: p.threePutts.count ? `${p.threePutts.count} in all` : 'None so far', shots: p.threePutts.shots },
      { label: 'Left after a putt from 30+ feet', value: feetLeft(p.lag.averageLeftFeet), note: p.lag.short.tried ? `${outOf(p.lag.short)} tagged misses short` : `${plural(p.lag.missed.length, 'missed first putt')}, none tagged`, shots: p.lag.missed },
    ])}
    <div class="grid" data-row="bands">
      ${card('By length', html`${buckets(p.bands.map((b) => ({ ...b, label: range(b.label) })), [['Holed', (r) => outOf(r)], [`${levelShort(book.level)} would hole`, (r) => percent(r.tour)]])}${howTo([paleNote])}`, { wide: 8, piece: 'table', early: tableKey(p.bands) })}
      ${trainCard(book, 'putting', gear)}
    </div>
    <div class="grid" data-row="misses">
      ${card('Where you miss', html`${missPicker(p.misses, p.bands.map((b) => ({ label: range(b.label.replace(' ft', '')), misses: b.misses })), { name: 'putt-miss', label: 'Putt length, in feet', notes: [PUTT_MISS_NOTE] }) || empty('No putts tagged yet', 'Tag a missed putt short or long on the phone and it shows up here.')}${simplifiedNote(book.entries)}`, { piece: 'misses' })}
    </div>`;
}
const shade = (value, top) => ({ way: value < 0 ? 'lost' : 'gained', strength: html`--s:${Math.min(1, Math.abs(value) / top).toFixed(3)}` });
export function missPad({ tagged, counts, shots }, title, category) {
  const order = ['long left', 'long', 'long right', 'left', 'on target', 'right', 'short left', 'short', 'short right'];
  return html`<figure class="pad ${category}"><div class="squares">${order.map((m, i) => {
    const strength = tagged ? Math.min(1, counts[m] / tagged / 0.6) : 0;
    return html`<button ${counts[m] ? '' : html`disabled`} class="${m === 'on target' ? 'target' : ''}" style="--s:${strength.toFixed(3)};--i:${i % 3}" data-fade data-do="peek" data-tip="${plural(counts[m], 'shot')}|${capital(m)}" data-n="${counts[m] ? remember(`${title}, ${m}`, shots.filter((s) => s.miss === m)) : ''}" aria-label="${capital(m)}: ${counts[m]}">${counts[m] || ''}</button>`;
  })}</div><figcaption><b>${title}</b><small>${tagged ? html`<span>${tagged} tagged<span class="sep"> ·</span></span> <span>${counts['on target']} on target${ring(tagged < ENOUGH_SHOTS, 'tagged shots')}</span>` : 'None tagged yet'}</small></figcaption></figure>`;
}
export const padEarly = ({ tagged }) => tagged > 0 && tagged < ENOUGH_SHOTS;
const PUTT_MISS_NOTE = 'Missed putts tagged short or long on the phone. Pick a length, in feet, to see only those putts.';
export const MISS_NOTE = 'Long is at the top, short at the bottom, on target in the middle. A stronger colour means a bigger share. Click a square for its shots.';
function approachPage(book, gear, yours) {
  const a = approach(book);
  const rows = a.grid.filter((row) => row.cells.some((c) => c.count));
  return html`
    ${tiles([sgTile(book, 'All approaches', a.all), ...a.bands.map((b) => sgTile(book, `${range(b.label)} yards`, b, 'shot', html`${b.count ? html`<small>Leaves ${feetLeft(b.averageLeftFeet)} on average</small>` : ''}${b.label === '40-100' && yours.wedges && html`<small class="watch">${yours.wedges.watch}</small>`}`))])}
    <div class="grid" data-row="bands">
      ${card('Approach grid', html`<table class="heat"><thead><tr><th></th>${a.bands.map((b) => html`<th>${range(b.label)} yds</th>`)}</tr></thead><tbody>${rows.map((row) => html`
          <tr><th scope="row">${row.label}</th>${row.cells.map((c, column) => {
            if (!c.count) return html`<td class="none"></td>`;
            const { way, strength } = shade(c.average, 0.4);
            return html`<td><button class="shade ${way} ${c.thin ? 'thin' : ''}" style="${strength};--i:${column}" data-fade data-do="peek" data-n="${remember(`${row.label}, ${range(c.band)} yards`, c.shots)}"><b>${gain(c.average)}</b><small>${plural(c.count, 'shot')}${ring(c.thin)}</small></button></td>`;
          })}</tr>`)}</tbody></table>${howTo(['A stronger colour means more gained or lost a shot. Click a square for its shots.'])}`, { sub: 'Strokes gained a shot, by distance and lie', wide: 8, piece: 'grid', early: keyFor(rows.flatMap((row) => row.cells.filter((c) => c.count).map((c) => c.thin))) })}
      ${trainCard(book, 'approach', gear)}
    </div>
    <div class="grid" data-row="misses">
      ${card('Where you miss', html`<div class="pads">${[...a.bands].reverse().map((b) => missPad(b.misses, `${range(b.label)} yards`, 'approach'))}</div>
        ${missPicker(a.misses, [...a.bands].reverse().map((b) => ({ label: `${range(b.label)} yds`, misses: b.misses })), { name: 'approach-miss', label: 'Distance', notes: [MISS_NOTE] }) || howTo([MISS_NOTE])}${simplifiedNote(book.entries)}`, { piece: 'misses', early: keyFor(a.bands.map((b) => padEarly(b.misses)), 'tagged shots') })}
    </div>
`;
}
function strengthWords({ strength, length, accuracy }) {
  const l = length.perRound, a = accuracy.perRound;
  if (strength === 'length') return l > 0 ? 'Length is your strength' : 'Accuracy is costing you more than length';
  if (strength === 'accuracy') return a > 0 ? 'Accuracy is your strength' : 'Length is costing you more than accuracy';
  if (l >= CLOSE_CALL && a >= CLOSE_CALL) return 'Length and accuracy gain about the same';
  if (l <= -CLOSE_CALL && a <= -CLOSE_CALL) return 'Length and accuracy cost about the same';
  return "About the Tour's average at both";
}
const sideFigure = (book, part, title) => html`<b>${peek(part.perRound === null ? '–' : sg(part.perRound), title, part.shots)}</b>
  <small>${aRound(book)}${part.perRound === null && part.perDrive !== null && html`, ${sg(part.perDrive)} a drive`}</small>`;
function splitCard(book, s, driver) {
  const title = 'Length or accuracy';
  const sub = `Against a Tour drive${isEstimate(book.level) ? '. Always against the PGA Tour: no other level has published driving numbers.' : ''}`;
  if (!s.drives) return card(title, empty('No drives yet', 'Tee shots on par 4s and 5s show up here.'), { sub, wide: 5, kind: 'split', piece: 'split' });
  if (s.hit === null) return card(title, empty('No fairways hit yet', 'Length is measured on drives that find the fairway, so this starts with the first one.'), { sub, wide: 5, kind: 'split', piece: 'split' });
  const strong = (side) => s.strength === side && s[side].perRound > 0;
  const missCost = s.missCost.yours;
  const parts = [
    { label: 'How often you miss', part: s.often, note: `${percent(s.fairways.rate)} of fairways · Tour ${percent(s.fairways.tour)}` },
    {
      label: 'What a miss costs', part: s.cost,
      note: `${missCost === null ? 'No misses yet' : missCost < 0 ? 'Your misses have done better than your hits so far' : `${strokes(missCost)} a miss · Tour ${strokes(s.missCost.tour)}`} · ${s.penalties ? `${s.penalties} of ${s.drives} drives cost a penalty` : `no penalties in ${s.drives} drives`}`,
    },
  ];
  const top = Math.max(0.1, ...parts.map((p) => Math.abs(p.part.perRound ?? p.part.perDrive ?? 0)));
  const misses = s.drives - s.fairways.made;
  return card(title, html`
    <div class="verdict">
      <h3 class="headline">${s.strength === null ? 'The split so far' : strengthWords(s)}${ring(s.thin, 'drives')}</h3>
      <p>${s.total.perRound === null
        ? html`${sg(s.total.perDrive)} a drive: ${sg(s.length.perDrive)} length, ${sg(s.accuracy.perDrive)} accuracy`
        : html`${sg(s.total.perRound)} a round off the tee`}</p>
    </div>
    <div class="sides">
      <div class="${strong('length') ? 'strong' : ''}">
        <span class="label">Length</span>${strong('length') && html`<span class="badge">Strength</span>`}
        ${sideFigure(book, s.length, 'Length: the drives that found the fairway')}
        <p>${plural(s.fairways.made, 'drive')} on the fairway${driver?.measured > 0 && html` · driver about ${Math.round(driver.yards)} yds`}</p>
      </div>
      <div class="${strong('accuracy') ? 'strong' : ''}">
        <span class="label">Accuracy</span>${strong('accuracy') && html`<span class="badge">Strength</span>`}
        ${sideFigure(book, s.accuracy, 'Accuracy: the drives that missed the fairway')}
        <p>${misses ? plural(misses, 'missed drive') : 'Every drive has found the fairway'}</p>
      </div>
    </div>
    <h3 class="parts-title">Accuracy, in two parts</h3>
    <table class="buckets split-parts"><tbody>${parts.map(({ label, part, note }) => html`<tr>
      <th scope="row">${label}<small>${note}</small></th>
      <td class="bars">${diverging(part.perRound ?? part.perDrive ?? 0, top)}</td>
      <td class="n">${peek(sg(part.perRound ?? part.perDrive), `${label}`, part.shots)}</td></tr>`)}</tbody></table>
    ${howTo([
      'Length: your drives that found the fairway, against a Tour drive that did. Accuracy: how often you miss, and what your misses cost, against the Tour\'s misses.',
      misses ? '' : 'Every drive has found the fairway, which gains what a Tour drive loses to its misses.',
      `When your drive and a Tour drive both find the fairway, only how far they went tells them apart, so length is measured there. Accuracy is the rest, and the two add up to your off-the-tee total. Tour figures: ${percent(s.fairways.tour)} of fairways (2006 to 2009) and ${strokes(s.missCost.tour)} a missed fairway (Broadie, 2019).`,
    ])}`, { sub, wide: 5, kind: 'split', piece: 'split', early: keyFor([s.thin], 'drives') });
}
function moreCard(book, w, driver) {
  const title = 'What more would be worth';
  const sub = `Strokes a round, against ${against(book.level)}`;
  if (!w.drives) return card(title, empty('No drives yet', 'Tee shots on par 4s and 5s show up here.'), { sub, wide: 7, kind: 'what-more', piece: 'more-worth' });
  if (w.drivesARound === null) return card(title, empty('Needs a full round', 'This is counted a round, so it starts with your first full round.'), { sub, wide: 7, kind: 'what-more', piece: 'more-worth' });
  const [now] = w.rows;
  const tenYards = now.cells.find((c) => c.yards === 10);
  const tenMore = w.rows.find((r) => Math.abs(r.more - 0.1) < 1e-9);
  const top = Math.max(0.1, ...w.rows.flatMap((r) => r.cells.map((c) => Math.abs(c.perRound))));
  const isAnswer = (row, cell) => (row.more === 0 && cell.yards === 10) || (row === tenMore && cell.yards === 0);
  const what = (row, cell) => [cell.yards && `${cell.yards} more yards`, row.more ? `${percent(row.rate)} of fairways` : 'fairways as now'].filter(Boolean).join(', ');
  const near = w.yardsForAFairway === null ? null : Math.round(w.yardsForAFairway);
  const yardsWord = near === null ? null : w.yardsForAFairway < 1 ? 'Under a yard' : html`${near} <i>${near === 1 ? 'yard' : 'yards'}</i>`;
  return card(title, html`
    <div class="answers">
      <div><b>${sg(tenYards.perRound)}${ring(w.thin, 'drives')}</b><span>a round from 10 more yards a drive</span></div>
      <div>${tenMore
        ? html`<b>${sg(tenMore.cells[0].perRound)}${ring(w.thin, 'drives')}</b><span>a round from ${percent(tenMore.rate)} of fairways, not ${percent(w.rate)}</span>`
        : html`<b>–</b><span>${w.rate === 1 ? 'Every drive has found the fairway' : w.rate === 0 ? 'More fairways are measured from your first one hit' : 'Close to every fairway already'}</span>`}</div>
      <div><b>${yardsWord ?? '–'}${yardsWord && ring(w.thin, 'drives')}</b><span>${yardsWord ? 'more a drive equals one more fairway a round' : 'Yards against fairways, once you have hit and missed some'}</span></div>
    </div>
    <table class="worth">
      <thead><tr><th scope="col">Fairways</th>${now.cells.map((c) => html`<th scope="col">${c.yards ? `+${c.yards} yds` : html`Length now${driver?.measured > 0 && html`<small>about ${Math.round(driver.yards)}</small>`}`}</th>`)}</tr></thead>
      <tbody>${w.rows.map((row) => html`<tr><th scope="row">${percent(row.rate)}${row.more === 0 && html`<small>now</small>`}</th>${row.cells.map((cell) => html`<td>${row.more === 0 && cell.yards === 0
        ? html`<span class="cell here" data-tip="Where you are now|${percent(w.rate)} of fairways, at your length">Now</span>`
        : html`<span class="cell shade ${shade(cell.perRound, top).way} ${isAnswer(row, cell) ? 'answer' : ''}" tabindex="0" style="${shade(cell.perRound, top).strength};--i:${row.cells.indexOf(cell)}" data-fade data-tip="${gain(cell.perRound)} a round|${capital(what(row, cell))}">${gain(cell.perRound)}</span>`}</td>`)}</tr>`)}</tbody>
    </table>
    ${howTo([
      'Across: more yards on every drive. Down: more fairways. Each figure above changes one of them and keeps the other as it is now: 10 more yards hitting the fairways you do now, more fairways at the length you hit it now, and the yards on every drive worth as much as one more fairway a round.',
      `More yards: every drive finishes that much closer, in the same lie, but never inside ${AT_THE_GREEN} yards; a drive that cost a penalty gains nothing. More fairways: each one turns an average miss into an average hit${w.perFairway !== null ? `, worth ${strokes(w.perFairway)} to you` : ''}. Outlined: the two figures above.`,
    ])}`, { sub, wide: 7, kind: 'what-more', piece: 'more-worth', early: keyFor([w.thin], 'drives') });
}
function teePage(book, gear) {
  const t = offTheTee(book);
  const driver = t.clubs.find((c) => c.club === 'driver');
  return html`
    ${tiles([
      sgTile(book, 'All tee shots', t.all, 'tee shot'),
      { label: 'Fairways hit', value: percent(t.fairways.rate), note: outOf(t.fairways), shots: t.fairways.shots },
      missedTile(book, t.missedFairways),
      { label: 'Big misses', value: percent(t.bigMisses.rate), note: t.bigMisses.made ? `${outOf(t.bigMisses)}, a penalty or trouble` : 'No penalties or recoveries', shots: t.bigMisses.shots },
    ])}
    <div class="grid" data-row="tee">
      ${splitCard(book, lengthOrAccuracy(book), driver)}
      ${moreCard(book, whatMoreIsWorth(book), driver)}
    </div>
    <div class="grid" data-row="bands">
      ${card('By club', html`${buckets(t.clubs, [['Fairways', (r) => `${r.fairways.made} of ${r.fairways.tried}`], ['Length', (r) => (r.measured ? `${Math.round(r.yards)} yds` : '–')]])}
        <p class="footnote">3-wood tends to be picked on tighter holes: compare like holes before deciding which is better.</p>${howTo([paleNote, 'Length needs holes marked straight, which the phone asks about.'])}`, { wide: 8, piece: 'table', early: tableKey(t.clubs) })}
      ${trainCard(book, 'offTheTee', gear)}
    </div>
    <div class="grid" data-row="misses">
      ${card('Where you miss', html`<div class="pads one">${missPad(t.misses, 'Off the tee', 'offTheTee')}</div>${missSummary(t.misses, { notes: [MISS_NOTE] }) || howTo([MISS_NOTE])}${simplifiedNote(book.entries)}`, { piece: 'misses', early: keyFor([padEarly(t.misses)], 'tagged shots') })}
    </div>`;
}
function aroundPage(book, gear) {
  const a = aroundTheGreen(book);
  const columns = [['Left after', (r) => feetLeft(r.averageLeftFeet)], ['Up and down', (r) => outOf(r.upAndDown)]];
  return html`
    ${tiles([
      sgTile(book, 'All shots', a.all),
      { label: 'Up and down', value: percent(a.upAndDown.rate), note: outOf(a.upAndDown), shots: a.upAndDown.shots, thin: a.upAndDown.tried > 0 && a.upAndDown.tried < ENOUGH_SHOTS },
      { label: 'Left after the shot', value: feetLeft(a.averageLeftFeet), note: 'On average', shots: a.all.shots, thin: a.all.thin },
    ])}
    <div class="grid" data-row="bands">
      ${card('By lie', buckets(a.lies, columns), { wide: 8, piece: 'table', early: tableKey(a.lies) })}
      ${trainCard(book, 'aroundTheGreen', gear)}
    </div>
    <div class="grid" data-row="distances">
      ${card('By distance', html`${buckets(a.bands.map((b) => ({ ...b, label: `${range(b.label)} yards` })), columns)}${howTo([paleNote, 'Left after: how far from the hole the shot finished, on average. Up and down: holed in two strokes or fewer from the first shot around the green.'])}`, { piece: 'table', early: tableKey(a.bands) })}
    </div>`;
}
const RESULT_WORDS = { eagle: ['eagle', 'eagles'], birdie: ['birdie', 'birdies'], par: ['par', 'pars'], bogey: ['bogey', 'bogeys'], double: ['double', 'doubles'] };
const RESULT_TIPS = { eagle: 'Eagle or better', double: 'Double bogey or worse' };
export function parColumns(pars) {
  const top = Math.max(0.1, ...pars.flatMap((p) => Object.values(p.byCategory).map((c) => Math.abs(c.perHole ?? 0))));
  return html`<div class="parcols">${pars.map((p) => html`<div class="parcol"><h3>Par ${p.par}s <small>${plural(p.holes, 'hole')}${ring(p.thin, 'holes')}</small></h3>${p.holes ? html`
    <div class="parhead">
      <div><b>${peek(p.scored.average === null ? '–' : p.scored.average.toFixed(2), `Par ${p.par}s, holed`, p.scored.shots)}</b><small>average, ${parAverage(p.scored.averageToPar)} to par</small></div>
      <div><b>${peek(sg(p.perHole), `Par ${p.par}s`, p.shots)}</b><small>strokes gained a hole</small></div>
    </div>
    <p class="parres">${p.results.filter((r) => r.key !== 'eagle' || r.count).map((r) => html`<span title="${RESULT_TIPS[r.key] ?? ''}"><b>${peek(r.count, `Par ${p.par}s, ${r.label.toLowerCase()}`, r.shots)}</b> ${RESULT_WORDS[r.key][r.count === 1 ? 0 : 1]}</span>`)}</p>
    <table class="buckets"><tbody>${Object.entries(CATEGORIES).map(([c, name]) => {
      const part = p.byCategory[c];
      return html`<tr><th scope="row">${dot(c)}${name}</th><td class="bars">${part.shots.length > 0 && diverging(part.perHole, top)}</td><td class="n">${part.shots.length ? peek(sg(part.perHole), `Par ${p.par}s, ${name.toLowerCase()}`, part.shots) : '–'}</td></tr>`;
    })}</tbody></table>`
    : html`<p class="parnone">No par ${p.par}s yet.</p>`}</div>`)}</div>
  ${howTo(['Strokes gained a hole, split into the four parts of the game. A par 3\'s tee shot counts as an approach. A conceded hole counts in strokes gained but not in the score. Early means fewer than 20 holes.'])}`;
}
function scoringPage(book, gear) {
  const t = traditional(book);
  const big = bigMisses(book);
  const pars = byPar(book);
  const top = Math.max(1, ...t.results.map((r) => r.count));
  return html`
    ${tiles([
      { label: 'Scoring average', value: t.scoring.average === null ? '–' : oneDecimal(t.scoring.average), note: t.scoring.rounds ? `${toPar(Math.round(t.scoring.toPar * 10) / 10)} to par, ${plural(t.scoring.rounds, 'full round')}` : 'Needs a full round' },
      { label: 'Greens in regulation', value: percent(t.greens.rate), note: outOf(t.greens) },
      { label: 'Fairways hit', value: percent(t.fairways.rate), note: outOf(t.fairways), shots: t.fairways.shots },
      { label: 'Scrambling', value: percent(t.scrambling.rate), note: `${outOf(t.scrambling)} missed greens` },
      { label: 'Putts a round', value: oneDecimal(t.puttsPerRound), note: 'More greens hit means longer putts' },
    ])}
    <div class="grid" data-row="pars">
      ${card('Par 3s, 4s and 5s', parColumns(pars), { sub: 'Everything you\'ve played, by kind of hole', wide: 12, id: 'by-par', piece: 'par-columns', early: keyFor(pars.map((p) => p.thin), 'holes') })}
    </div>
    <div class="grid" data-row="holes">
      ${card('What you make on holes', html`<div class="counts">${t.results.map((r) => html`<div><span>${r.label}</span><span class="track"><i data-grow="right" style="width:${(r.count / top) * 100}%"></i></span><b>${r.count}</b></div>`)}</div>`, { sub: `${plural(t.results[0].of, 'hole')} played`, wide: 6, piece: 'results' })}
      ${card('Big misses', big.count ? html`<p class="lead">${peek(html`<b>${oneDecimal(big.perRound)}</b>`, 'Big misses', big.shots)} a round, and ${percent(big.shareOfLoss)} of everything you lose</p>
        <table class="buckets"><thead><tr><td></td><td></td><th scope="col" class="n">${book.entries.length === 1 ? '1 round' : `All ${book.entries.length} rounds`}</th></tr></thead><tbody>${big.byCategory.filter((r) => r.count).map((r) => html`<tr><th scope="row">${dot(r.category)}${r.label}</th><td class="n">${peek(plural(r.count, 'shot'), `Big misses, ${r.label.toLowerCase()}`, r.shots)}</td><td class="n">${sg(r.total)}</td></tr>`)}</tbody></table>` : empty('No big misses', 'Nothing has lost more than half a stroke.'), { sub: 'Shots that lose more than half a stroke', wide: 6, piece: 'table' })}
    </div>`;
}
export const PENALTY_VIEWS = [['part', 'Part of the game'], ['club', 'Club'], ['lie', 'Lie'], ['distance', 'Distance'], ['way', 'Which way']];
const clubName = (club, yours) => (club === 'untagged' ? 'No club tagged' : club === 'other' ? 'Other club' : yours.bag?.names[club] ?? capital(club));
const ROW_NAMES = {
  part: (r) => html`${dot(r.key)}${r.label}`,
  club: (r, yours) => clubName(r.key, yours),
  lie: (r) => r.label,
  distance: (r) => (r.key === 0 ? 'Inside 40 yards' : `${range(r.label)} yards`),
  way: (r) => capital(r.label),
};
const howOften = ({ count, played }) => (count ? `1 in ${Math.round(played / count)}` : `None in ${played}`);
const costRound = (g) => (g.count ? (g.perRound === null ? '–' : sg(g.perRound)) : '–');
function penaltiesPage(book, view = 'part', yours = {}) {
  const p = penalties(book);
  const rows = p.by[view] ?? p.by.part;
  const label = PENALTY_VIEWS.find(([id]) => id === (p.by[view] ? view : 'part'))[1];
  const kinds = p.kinds;
  const trend = p.trend;
  const holesThin = p.holes.tried > 0 && p.holes.tried < ENOUGH_HOLES;
  return html`
    ${tiles([
      { label: 'Penalty-free holes', value: percent(p.holes.rate), note: html`${p.holes.tried ? `${p.holes.made} of ${p.holes.tried} holes` : 'No holes yet'}${ring(holesThin, 'holes')}`, shots: p.all.shots, thin: holesThin, sampled: true, counted: 'holes' },
      { label: 'Penalty strokes a round', value: oneDecimal(p.strokesPerRound), note: p.strokesPerRound === null ? 'Needs a full round' : `${plural(p.all.strokes, 'stroke')} in all · ${plural(book.eligible.length, 'full round')}`, shots: p.all.shots, sampled: true },
      { label: 'What they cost', value: p.all.count ? (p.all.perRound === null ? '–' : sg(p.all.perRound)) : '–', note: p.all.count ? html`${aRound(book)} · ${sg(p.all.average)} a penalty` : 'Nothing yet', shots: p.all.shots, sampled: true },
      { label: 'Since the last penalty', value: p.run.since === null ? '–' : html`${p.run.since} <i>${p.run.since === 1 ? 'hole' : 'holes'}</i>`, note: p.run.longest === null ? 'No holes yet' : p.all.count ? `Longest run ${plural(p.run.longest, 'hole')}` : 'None taken yet', sampled: true },
    ])}
    <div class="grid" data-row="rounds-and-kinds">
      ${card('Round by round', html`${trendLegendCounts(trend.length)}${trend.length
        ? chart(trendChart, { points: trend.map((t) => ({ ...t, value: t.strokes, rolling: t.rolling.strokes, unit: ` penalty ${t.strokes === 1 ? 'stroke' : 'strokes'}`, about: `${t.holes.made} of ${t.holes.tried} holes penalty-free` })), changes: [], height: 260, counts: true }, 'Penalty strokes in each full round')
        : empty('No full rounds yet', 'Full 18-hole rounds show up here.')}
        <p class="then-now">${p.lately.ready
          ? html`Penalty-free holes, last 10 full rounds <b>${percent(p.lately.now.rate)}</b> · the 10 before <b>${percent(p.lately.before.rate)}</b>`
          : html`Last 10 against the 10 before: needs 20 full rounds (${book.eligible.length} so far)`}</p>`, { sub: 'Penalty strokes in each full round', wide: 7, piece: 'chart' })}
      ${card('What kind', p.all.count
        ? html`<table class="buckets penalty-kinds"><thead><tr><th></th><th class="n">Penalties</th><th class="n">Per round</th><th class="n">A penalty</th></tr></thead>
        <tbody>${kinds.map((k) => html`<tr class="${k.count ? '' : 'none'}"><th scope="row">${k.label}</th><td class="n">${k.count ? peek(k.count, k.label, k.shots) : '0'}</td><td class="n">${costRound(k)}</td><td class="n">${k.count ? sg(k.average) : '–'}</td></tr>`)}</tbody></table>`
        : empty('None yet', 'Water or unplayable, OB or lost ball, and other penalties show here.'), { sub: p.all.count ? `${p.all.count} ${p.all.count === 1 ? 'penalty' : 'penalties'}, ${plural(p.all.strokes, 'penalty stroke')}` : `None in ${plural(p.holes.tried, 'hole')}`, wide: 5, piece: 'table' })}
    </div>
    <div class="grid" data-row="origins">
      ${card('Where they come from', html`
        <div class="switch" role="group" aria-label="Where penalties come from">${PENALTY_VIEWS.map(([id, name]) => html`<button data-do="showPenaltyBy" data-which="${id}" aria-pressed="${yesNo(id === view)}">${name}</button>`)}</div>
        <table class="buckets stacks penalty-rows penalty-where"><thead><tr><th></th><th class="n">Penalties</th><th class="n">Shots</th><th class="n">How often</th><th class="n">Per round</th><th class="n">A penalty</th></tr></thead>
        <tbody>${rows.map((r) => html`<tr class="${r.count ? '' : 'none'}"><th scope="row">${ROW_NAMES[view in ROW_NAMES ? view : 'part'](r, yours)}</th>
          <td class="n main" data-label="Penalties">${r.count ? peek(r.count, `Penalties, ${label.toLowerCase()}: ${typeof r.label === 'string' ? r.label : r.key}`, r.shots) : '0'}</td>
          <td class="n" data-label="Shots">${r.played}${ring(r.thin)}</td><td class="n" data-label="How often">${howOften(r)}</td><td class="n" data-label="Per round">${costRound(r)}</td><td class="n" data-label="A penalty">${r.count ? sg(r.average) : '–'}</td></tr>`)}</tbody></table>
        ${view === 'way' && html`<p class="then-now">${rows.length ? '' : 'No miss tags yet. '}${p.untagged.length ? `${p.untagged.length} ${p.untagged.length === 1 ? 'penalty has' : 'penalties have'} no miss tag` : p.all.count ? 'Every penalty has a miss tag' : ''}</p>`}
        ${howTo([
      'A penalty is a shot that cost penalty strokes, of any kind: water or unplayable, OB or lost ball replayed, OB or lost ball with the drop local rule, and other. The phone has one button for water and unplayable, and one for OB and lost ball, so they can\'t be split here.',
      `What a penalty costs is the strokes gained of the shot that caused it, penalty strokes included, against ${against(book.level)}. An OB tee shot replayed costs 2.00: the stroke, the penalty, and the same spot again. It is already inside your strokes gained and its four parts, so it is never added to them again.`,
      'Penalty-free holes counts holed and conceded holes. A hole marked unknown is left out, since nothing is known about its shots. Per round counts full 18-hole rounds only.',
      'There is no Tour figure beside the counts: no published PGA Tour rate of penalties a round could be found. Broadie (2012) points out that fairways hit can\'t tell a near miss from a ball in water or out of bounds, which is why penalties get their own numbers. On the Tour a missed fairway costs 0.35 strokes, but the rough alone only 0.24 (Broadie, 2019); the gap is penalties, trouble and distance. Arccos (Lou Stagner, 2023) finds a 10 handicap takes 3 or more penalty strokes in about a quarter of rounds.',
          'Which way counts the miss tag on full swings: "short left" counts as short and as left. A penalty with no tag is counted under the table.',
        ])}${view === 'way' && simplifiedNote(book.entries)}`, { sub: 'Penalties out of the shots played from each place', wide: 12, piece: 'origins', early: keyFor(rows.map((r) => r.thin)) })}
    </div>
    <div class="grid" data-row="late-and-next">
      ${card('Early and late', html`<table class="buckets stacks penalty-rows penalty-thirds"><thead><tr><th></th><th class="n">Holes</th><th class="n">Penalties</th><th class="n">How often</th><th class="n">Per round</th></tr></thead>
        <tbody>${p.thirds.map((r) => html`<tr class="${r.count ? '' : 'none'}"><th scope="row">${r.label}</th><td class="n" data-label="Holes">${r.holes}${ring(r.thin, 'holes')}</td>
          <td class="n main" data-label="Penalties">${r.count ? peek(r.count, `Penalties, ${r.label.toLowerCase()}`, r.shots) : '0'}</td><td class="n" data-label="How often">${r.count ? `1 in ${Math.round(r.holes / r.count)}` : `None in ${r.holes}`}</td><td class="n" data-label="Per round">${costRound(r)}</td></tr>`)}</tbody></table>
        ${howTo(['Holes in the order you played them: a round started on the 10th counts the 10th as its first hole. How often is out of holes played. Per round is what the penalties cost, a full round.'])}`, { sub: 'By hole, in the order played', wide: 7, piece: 'table', early: keyFor(p.thirds.map((r) => r.thin), 'holes') })}
      ${card('Does it compound', compoundBody(p.next), { sub: 'The next hole, after a hole with a penalty', wide: 5, kind: 'compound', piece: 'compound', early: keyFor([p.next.holes > 0 && p.next.thin], 'holes') })}
    </div>`;
}
function compoundBody(next) {
  if (!next.holes) return empty('No penalties yet', 'Once there is one, the hole after it shows here.');
  return html`<div class="figures">
      <div><b>${peek(sg(next.average), 'The holes after a penalty', next.shots)}${ring(next.thin, 'holes')}</b><small>a hole after a penalty · ${plural(next.holes, 'hole')}</small></div>
      <div><b>${sg(next.usual)}</b><small>your average hole</small></div>
    </div>
    <p class="then-now">${Math.abs(next.difference) < 0.005 ? 'The same as usual' : html`<b>${strokes(next.difference)}</b> ${next.difference < 0 ? 'worse' : 'better'} than usual`} on the next hole</p>
    ${howTo(['Strokes gained on the next hole you played in the same round, after a hole with a penalty, against your average hole. A penalty on the last hole of a round has no next hole, and an unknown next hole is left out.'])}`;
}
const trendLegendCounts = (count) => html`<p class="legend"><span><i class="key loss"></i>Penalty strokes</span>${showsAverage(count) && html`<span><i class="key average"></i>Average of the last 10</span>`}</p>`;
