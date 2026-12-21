import { lately, practiceFocus, practiceLeaks } from '../../engine/stats.js';
import { drillArt, icons } from '../art.js';
import { resultsChart } from '../charts.js';
import { canDo, drillById, DRILLS, fits, GEAR, goalFor, onCourse, resultsFor, weekPlan, whyOf } from '../drills.js';
import { card, chart, dot, early, empty, howTo, html, levelPicker, peek, plural, remember, ring, sg, shortDate, today, withBand, yesNo } from '../ui.js';
import { leakName } from './overview.js';
const hoursAndMinutes = (minutes) => [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)} hr`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
export function training({ everything, notes, hours, session = 0, gear, yours }, drillId) {
  const book = lately(everything);
  if (drillId && drillById(drillId)) return drillPage(drillById(drillId), { notes, book, yours });
  const focus = practiceFocus(book);
  const plan = weekPlan(practiceLeaks(book), { hours, gear });
  const usable = DRILLS.filter((d) => canDo(d, gear));
  const goalOf = (d) => goalFor(d, resultsFor(d, notes), book.level).goal;
  const open = Math.max(0, Math.min(session, plan.sessions.length - 1));
  const openEarly = plan.sessions.length > 0 && plan.sessions[open].blocks.some((b) => plan.drills.find((d) => d.drill === b.drill).leaks.some((l) => l.thin));
  return withBand(html`
    <div class="grid" data-row="two-leaks">${focus.length ? focus.map((l, i) => html`
      <button class="focus-card" data-piece="leak" data-do="peek" data-n="${remember(leakName(l), l.shots, book.eligible.length)}">
        <small>${['Biggest leak', 'Second biggest'][i]}</small><h2>${dot(l.category)}${leakName(l)}</h2><p class="costs">${sg(l.perRound)}<span>a round</span></p>
        <p>${l.focus ? html`Work on: <b>${l.focus.toLowerCase()}</b>` : 'No set focus for this one.'}</p>${whySpeed(l)}<small>${plural(l.count, 'shot')} in ${plural(book.eligible.length, 'full round')}${l.thin ? '. An early sign, not a verdict' : ''}</small>
      </button>`) : html`<section class="focus-card" data-piece="leak">${empty('No leaks to fix yet', 'This week\'s plan covers a bit of everything until a full round shows where strokes are going.', html`<a class="button bright" href="#/add">Add a round</a>`)}</section>`}</div>`, html`
    <div class="grid" data-row="this-week">
      ${card("This week's practice", html`
        ${plan.sessions.length ? weekOf(plan, open, { notes, level: book.level, yours }) : empty('Nothing to practice with', 'Tick what you have below and a plan appears.')}
        ${plan.stuck.length > 0 && html`<p class="footnote"><b>Left out:</b> ${plan.stuck.map((l) => leakName(l).toLowerCase()).join(', ')}. Their drills need something not ticked below.</p>`}
        ${howTo(['Most of the time goes to your leaks, in proportion to what each one costs you. The rest keeps up what they leave out.'], 'How the plan is built')}`,
        { sub: plan.sessions.length ? `${plural(plan.sessions.length, 'session')}, built from ${book.eligible.length ? `your last ${plural(book.eligible.length, 'full round')}` : 'a bit of everything'}` : '', early: openEarly ? 'shots' : undefined, piece: 'week',
          aside: html`<span class="stepper"><button data-do="hours" data-by="-1" aria-label="One hour less" ${hours <= 1 ? html`disabled` : ''}>−</button><span><b>${hours}</b> ${hours === 1 ? 'hour' : 'hours'} a week</span><button data-do="hours" data-by="1" aria-label="One hour more" ${hours >= 14 ? html`disabled` : ''}>+</button></span>` })}
    </div>
    ${card('Drills', html`<fieldset class="gear"><legend>You have</legend>${Object.entries(GEAR).map(([id, name]) => html`<label><input type="checkbox" data-do="gear" value="${id}" ${gear.includes(id) ? html`checked` : ''}>${name}</label>`)}</fieldset>`, { sub: 'Only the ones you have the space for', piece: 'gear' })}
    ${usable.length > 0 && html`<div class="drills" data-piece="drills">${usable.map((d) => {
      const results = resultsFor(d, notes);
      return html`<a class="drill" href="#/training/${d.id}">${drillArt[d.art]()}<div><b>${d.name}</b><small>${goalLine(d, goalOf(d))}</small>${results.length > 0 && html`<small class="last">Last time: ${results.at(-1).result}</small>`}</div></a>`;
    })}</div>`}`);
}
const SHORT_PLACE = { green: 'Green', range: 'Range', chipping: 'Chipping' };
const KEEPS = { putting: 'Keeps your putting sharp', approach: 'Keeps your approach play sharp', offTheTee: 'Keeps your driving sharp', aroundTheGreen: 'Keeps your short game sharp' };
function weekOf(plan, open, { notes, level, yours }) {
  const most = Math.max(...plan.drills.map((d) => d.minutes));
  const shown = plan.sessions[open];
  return html`
    <h3 class="plan-label">The week, ${hoursAndMinutes(plan.minutes)}</h3>
    <div class="week">${plan.drills.map((d) => html`<a class="week-drill" href="#/training/${d.drill.id}" data-minutes="${d.minutes}"><b>${d.drill.name}</b><span class="t">${hoursAndMinutes(d.minutes)}</span><small>in ${plural(d.sessions, 'session')}</small><span class="share" aria-hidden="true"><i data-grow="right" style="width:${((d.minutes / most) * 100).toFixed(1)}%"></i></span></a>`)}</div>
    <h3 class="plan-label">Sessions</h3>
    <div class="session-tabs" role="tablist" aria-label="Sessions">${plan.sessions.map((s, i) => html`<button role="tab" aria-selected="${yesNo(i === open)}" data-do="session" data-to="${i}" data-minutes="${s.minutes}"><b>${i + 1} · ${SHORT_PLACE[s.place] ?? s.name}</b><small>${hoursAndMinutes(s.minutes)}</small></button>`)}</div>
    <section class="open-session" role="tabpanel" aria-label="Session ${open + 1}">
      <header><h3>Session ${open + 1}, ${shown.name}</h3><span>${hoursAndMinutes(shown.minutes)}, ${plural(shown.blocks.length, 'drill')}</span></header>
      ${shown.blocks.map((b) => planDrill(b, plan.drills.find((d) => d.drill === b.drill), { notes, level, yours }))}
    </section>`;
}
function planDrill({ drill, minutes }, week, { notes, level, yours }) {
  const results = resultsFor(drill, notes);
  const { goal } = goalFor(drill, results, level);
  return html`<article class="plan-drill">
    <a class="pic" href="#/training/${drill.id}" aria-hidden="true" tabindex="-1">${drillArt[drill.art]()}</a>
    <div>
      <h4><a href="#/training/${drill.id}">${drill.name}</a></h4>
      <p class="facts"><span>Goal <b>${drill.lower ? `${goal} putts or fewer` : `${goal} of ${drill.most}`}</b> ${drill.lower ? '' : drill.score.toLowerCase()}</span>${results.length > 0 && html`<span>Last time <b>${results.at(-1).result}</b></span>`}
        ${!week.leaks.length && html`<span>${KEEPS[week.keeps] ?? ''}</span>`}</p>
      ${week.leaks.length > 0 && html`<ul class="for">${week.leaks.map((l) => html`<li><span>For</span><b>${leakName(l)}</b>${sg(l.perRound)}<span>a round${ring(l.thin)}</span></li>`)}</ul>`}
      <p class="why">${whyOf(drill, yours)}</p>
    </div>
    <p class="min"><b>${minutes} min</b>${week.sessions > 1 && html`<small>${hoursAndMinutes(week.minutes)} this week</small>`}</p>
  </article>`;
}
function whySpeed(leak) {
  const up = leak.focus === 'Speed control' && leak.pace?.threePuttsUp;
  if (!up?.up) return '';
  const before = up.average === 0 ? 'none' : `${up.average.toFixed(1)} a round`;
  return html`<small class="why">Three-putts are up: ${plural(up.latest, 'three-putt')} in your latest full round, against ${before} in the ${up.rounds} full rounds before it.</small>`;
}
const goalLine = (d, goal) => (d.lower ? `Goal: ${goal} putts or fewer` : `Goal: ${goal} of ${d.most}`);
function goalWords(drill, { goal, start, raised, toGo, source }) {
  const from = raised ? ` It started at ${start} and has gone up ${raised === 1 ? 'once' : `${raised} times`}.` : '';
  const next = toGo === 1 ? ` Meet it once more and it goes up to ${goal + 1}.` : drill.rises && toGo === null ? ' That is a perfect score, so it stays there.' : '';
  return `${drill.score}. The goal is ${source ?? drill.source}.${from}${next}`;
}
function drillPage(drill, { notes, book, yours }) {
  const rounds = book.eligible.length;
  const costing = practiceLeaks(book).filter((l) => fits(drill, l));
  const goals = goalFor(drill, resultsFor(drill, notes), book.level);
  const lines = onCourse(drill, book);
  return withBand(html`
    <a class="back" href="#/training">${icons.back} Training</a>
    <div class="head"><div class="title"><h1>${drill.name}</h1>${levelPicker(book.level)}</div></div>
    <p class="worth-doing">${whyOf(drill, yours)}</p>`, html`
    <div class="grid" data-row="one-drill">
      <section class="card w7" data-piece="how">${drillArt[drill.art]()}<ol class="steps">${drill.steps.map((s) => html`<li>${s}</li>`)}</ol>
        ${costing.length > 0 && html`<div class="costing"><h3>What it's costing you</h3>${costing.map((l) => html`<button data-do="peek" data-n="${remember(leakName(l), l.shots, rounds)}">${dot(l.category)}${leakName(l)}<span>${sg(l.perRound)} a round</span></button>`)}</div>`}</section>
      <div class="w5 stack">
        ${card('Keep score', html`<p class="goal"><b>${goals.goal}</b><span>${drill.lower ? 'putts or fewer' : `of ${drill.most}`}</span></p><p>${goalWords(drill, goals)}</p>
          <form data-form="practice" data-drill="${drill.id}" class="inline"><label>Date<input type="date" name="date" value="${today()}" required></label><label>Result<input type="number" name="result" min="${drill.lower ? 9 : 0}" max="${drill.lower ? 60 : drill.most}" step="1" inputmode="numeric" required></label><button class="button primary">Save</button></form>`, { piece: 'goal' })}
        ${lines.length > 0 && card('On the course', html`<ul class="on-course">${lines.map((line) => html`<li>
            <span class="what">${line.label}</span><b>${peek(line.value, line.label, line.shots, rounds)}</b>
            <small>${line.compare && html`${line.compare}. `}${line.count ? plural(line.count, line.word) : 'Nothing yet'}${line.rounds ? `, ${plural(line.rounds, 'round')}` : ''}${early(line.count > 0 && line.thin)}</small>
            ${line.gained !== null && line.gained !== undefined && html`<span class="per">${sg(line.gained)} ${line.per}</span>`}</li>`)}</ul>`,
          { sub: rounds ? `What this drill should move, from your last ${plural(rounds, 'full round')}` : 'Shows up once a full round is in', piece: 'on-course' })}
      </div>
    </div>
    <div class="grid" data-row="your-results">
      ${card('Your results', goals.results.length ? html`${chart(resultsChart, { results: goals.results, target: goals.goal }, 'Your results for this drill')}
        <ul class="results">${[...goals.results].reverse().slice(0, 8).map((r) => html`<li><span>${shortDate(r.date)}</span><b>${r.result}</b><small>${r.met ? (goals.raised && r.goal !== goals.goal ? `Goal of ${r.goal} met` : 'Goal met') : ''}</small><button class="quiet" data-do="removeNote" data-id="${r.id}" aria-label="Remove this result">${icons.close}</button></li>`)}</ul>` : html`<p class="footnote">None yet. Save your first result above and it's tracked from here.</p>`, { piece: 'results' })}
    </div>`);
}
