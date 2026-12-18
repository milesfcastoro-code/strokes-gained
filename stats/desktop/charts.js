import { column, dot, gainClass, line, rule, svg, text, tickLabel, ticks } from '../shared/draw.js';
import { gain, html, scoreName, shortDate } from './ui.js';
const ROLLING = 10;
export const showsAverage = (count) => count >= ROLLING;
export function trendChart({ points, changes, height = 280, counts = false }, w) {
  const say = counts ? (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)) : gain;
  const tone = counts ? (v) => (v > 0 ? 'lost' : '') : (v) => gainClass(v);
  const h = height, L = 46, R = 74, T = 26, B = 30;
  const PAD = 20;
  const slots = Math.max(points.length, ROLLING), slot = (w - L - R) / slots;
  const x = (i) => L + slot * (i + 0.5);
  const average = showsAverage(points.length);
  const marks = ticks([0, ...(counts ? [4] : []), ...points.flatMap((p, i) => (average && i >= ROLLING - 1 ? [p.value, p.rolling] : [p.value]))]);
  const y = (v) => T + PAD + ((marks.at(-1) - v) / (marks.at(-1) - marks[0])) * (h - T - B - 2 * PAD);
  const width = Math.min(24, slot * 0.5);
  const end = points.at(-1);
  const missing = ROLLING - points.length;
  const roomy = slot >= 46;
  const best = points.reduce((a, p) => (p.value > a.value ? p : a), points[0]);
  const worst = points.reduce((a, p) => (p.value < a.value ? p : a), points[0]);
  const labelled = (p) => roomy || p === end || p === best || p === worst;
  const every = slot >= 52 ? 1 : Math.ceil(52 / slot);
  const dated = (i) => (points.length - 1 - i) % every === 0;
  return svg(w, h, html`
    ${marks.map((v) => html`${rule(L, y(v), w - R, y(v), v === 0 ? 'axis' : 'grid')}${text(L - 8, y(v) + 4, counts ? String(v) : tickLabel(v), { at: 'end', kind: 'tick' })}`)}
    ${missing > 0 && html`${Array.from({ length: missing }, (_, k) => html`<rect class="slot" x="${x(points.length + k) - width / 2}" y="${T + 6}" width="${width}" height="${h - T - B - 12}" rx="4"/>`)}
      ${text(w - R, 12, `${missing} more full ${missing === 1 ? 'round' : 'rounds'} to fill this`, { at: 'end', kind: 'tick' })}`}
    ${changes.map((c) => {
      const cx = L + slot * c.at;
      return html`<g class="flag" tabindex="0" data-fade data-tip="${shortDate(c.date)}|${c.text}">${rule(cx, T - 8, cx, h - B, 'flagpole')}<path d="M${cx} ${T - 18}h14l-4 5 4 5h-14z"/><rect x="${cx - 10}" y="0" width="26" height="${h - B}" fill="transparent"/></g>`;
    })}
    ${points.map((p, i) => column(x(i) - width / 2, y(0), y(p.value), width, counts ? 'lost' : p.value < 0 ? 'lost' : 'gained'))}
    ${average && html`<polyline class="trace average" data-fade points="${points.slice(ROLLING - 1).map((p, i) => `${x(i + ROLLING - 1).toFixed(1)},${y(p.rolling).toFixed(1)}`).join(' ')}"/>
      <g data-fade>${dot(x(points.length - 1), y(end.rolling), 'average', 4)}
      ${text(x(points.length - 1) + Math.max(22, slot / 2 + 2), y(end.rolling) + 4, `Avg ${say(end.rolling)}`, { kind: 'average-label lifted' })}</g>`}
    <g data-fade>${points.map((p, i) => labelled(p) && text(x(i), p.value < 0 ? y(p.value) + 16 : y(p.value) - 7, say(p.value), { at: 'middle', kind: `bar-value ${tone(p.value) === 'lost' ? 'down' : tone(p.value) === 'gained' ? 'up' : ''} lifted` }))}</g>
    ${points.map((p, i) => html`${dated(i) && text(x(i), h - 8, shortDate(p.date), { at: 'middle', kind: 'tick' })}
      <rect class="hit" tabindex="0" role="button" data-do="go" data-to="#/rounds/${p.id}" data-tip="${say(p.value)}${p.unit ?? ''}|${shortDate(p.date)}, ${p.course}${p.about ? `, ${p.about}` : ''}${average && i >= ROLLING - 1 ? `|Average of the last ${ROLLING}: ${say(p.rolling)}` : ''}" x="${x(i) - slot / 2}" y="${T}" width="${slot}" height="${h - T - B}"/>`)}
  `, 'Strokes gained round by round', 'trend');
}
export function storyChart({ holes }, w) {
  const h = 300, L = 46, R = 64, T = 24, B = 56;
  const step = (w - L - R) / holes.length;
  const x = (i) => L + step * (i + 1);
  const marks = ticks([0, ...holes.map((p) => p.total)]);
  const y = (v) => T + ((marks.at(-1) - v) / (marks.at(-1) - marks[0])) * (h - T - B);
  const path = [[L, y(0)], ...holes.map((p, i) => [x(i), y(p.total)])];
  const area = `${L},${y(0)} ${path.map(([px, py]) => `${px},${py}`).join(' ')} ${x(holes.length - 1)},${y(0)}`;
  const best = holes.reduce((a, b) => (b.gained > a.gained ? b : a)), worst = holes.reduce((a, b) => (b.gained < a.gained ? b : a));
  const last = holes.at(-1);
  return svg(w, h, html`
    <clipPath id="over"><rect x="0" y="0" width="${w}" height="${y(0)}"/></clipPath><clipPath id="under"><rect x="0" y="${y(0)}" width="${w}" height="${h}"/></clipPath>
    ${marks.map((v) => html`${rule(L, y(v), w - R, y(v), v === 0 ? 'axis' : 'grid')}${text(L - 8, y(v) + 4, tickLabel(v), { at: 'end', kind: 'tick' })}`)}
    <polygon class="wash gained" points="${area}" clip-path="url(#over)" data-fade/><polygon class="wash lost" points="${area}" clip-path="url(#under)" data-fade/>
    ${line(path)}
    ${holes.map((p, i) => html`${dot(x(i), y(p.total), `hole ${p === best ? 'gained' : p === worst ? 'lost' : 'trace'}`, p === best || p === worst ? 6 : 4)}
      ${text(x(i), h - B + 22, p.hole, { at: 'middle', kind: 'tick' })}
      ${storyMark(x(i), h - B + 42, p)}`)}
    ${[best, worst].map((p) => {
      const i = holes.indexOf(p);
      const above = p === best;
      const low = !above && y(p.total) + 30 > h - B;
      return i < holes.length - 1 && text(x(i) - (above ? 0 : low ? 13 : 8), y(p.total) + (above ? -13 : low ? 2 : 22), gain(p.gained), { at: above ? 'middle' : 'end', kind: 'value lifted' });
    })}
    ${text(x(holes.length - 1) + 12, y(last.total) + 5, gain(last.total), { kind: 'value' })}
    ${text(L - 8, h - B + 22, 'Hole', { at: 'end', kind: 'tick' })}${text(L - 8, h - B + 46, 'Score', { at: 'end', kind: 'tick' })}
    ${holes.map((p, i) => html`<rect class="hit" tabindex="0" role="button" data-do="peek" data-n="${p.peek}" data-tip="${gain(p.gained)} on hole ${p.hole}|${p.score === null ? 'Conceded' : `${scoreName(p.score, p.par)}, ${p.score} on a par ${p.par}`}|${gain(p.total)} for the round so far" x="${x(i) - step / 2}" y="${T}" width="${step}" height="${h - T}"/>`)}
  `, 'Strokes gained building up hole by hole', 'story');
}
function storyMark(x, y, { score, par }) {
  const d = score === null ? 0 : score - par;
  const ring = (r) => (d < 0 ? html`<circle class="ring under" cx="${x}" cy="${y}" r="${r}"/>` : html`<rect class="ring over" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" rx="2"/>`);
  return html`${d !== 0 && ring(10)}${Math.abs(d) >= 2 && ring(13)}${text(x, y + 4.5, score ?? '–', { at: 'middle', kind: 'small' })}`;
}
const STEP_WORDS = { offTheTee: ['Off the', 'tee'], approach: ['Approach'], aroundTheGreen: ['Around', 'the green'], putting: ['Putting'] };
export function breakdownChart({ tour, steps, yours, whole, start = 'Tour' }, w) {
  const h = 300, L = 8, R = 8, T = 34, B = 52;
  let at = tour;
  const levels = [{ name: start, from: tour, to: tour, end: true }, ...steps.map((s) => ({ ...s, from: at, to: (at += s.cost) })), { name: 'You', from: yours, to: yours, end: true }];
  const all = levels.flatMap((l) => [l.from, l.to]);
  const low = Math.min(...all) - 0.4, high = Math.max(...all) + 0.4;
  const y = (v) => T + ((high - v) / (high - low)) * (h - T - B);
  const slot = (w - L - R) / levels.length;
  const middle = (i) => L + slot * (i + 0.5);
  return svg(w, h, html`
    ${levels.slice(0, -1).map((l, i) => rule(middle(i) + (l.end ? 22 : 12), y(l.to), middle(i + 1) - (levels[i + 1].end ? 22 : 12), y(l.to), 'axis'))}
    ${levels.map((l, i) => {
      if (l.end) return html`<rect class="level" x="${middle(i) - 22}" y="${y(l.to) - 3}" width="44" height="6" rx="3"/>${text(middle(i), y(l.to) - 13, i && whole ? String(Math.round(l.to)) : l.to.toFixed(1), { at: 'middle', kind: 'big' })}${text(middle(i), h - 30, l.name, { at: 'middle', kind: 'small' })}`;
      const top = y(Math.max(l.from, l.to)), height = Math.max(2, Math.abs(y(l.from) - y(l.to)));
      return html`<rect class="${l.cost > 0 ? 'lost' : 'gained'}" data-grow="${l.cost > 0 ? 'down' : 'up'}" x="${middle(i) - 12}" y="${top}" width="24" height="${height}" rx="4"/>
        ${text(middle(i), top - 9, gain(-l.cost), { at: 'middle', kind: 'value' })}
        ${STEP_WORDS[l.category].map((words, n) => text(middle(i), h - 30 + n * 16, words, { at: 'middle', kind: 'tick' }))}
        <rect class="hit" tabindex="0" role="button" data-do="peek" data-n="${l.peek}" data-tip="${gain(-l.cost)}|${l.label}" x="${middle(i) - slot / 2}" y="${T - 20}" width="${slot}" height="${h - T}"/>`;
    })}
  `, "From the Tour's expected score to yours", 'breakdown');
}
export function indexChart({ points }, w) {
  const h = 240, L = 50, R = 64, T = 20, B = 30;
  const marks = ticks(points.map((p) => p.index));
  if (marks.length === 1) marks.push(marks[0] + 1);
  const y = (v) => T + ((v - marks[0]) / (marks.at(-1) - marks[0])) * (h - T - B);
  const x = (i) => L + (points.length === 1 ? 0 : (i / (points.length - 1)) * (w - L - R));
  const written = (v) => `${v < 0 ? '+' : ''}${Math.abs(v).toFixed(1)}`;
  const last = points.at(-1), every = Math.ceil(points.length / Math.max(3, Math.floor(w / 110)));
  return svg(w, h, html`
    ${marks.map((v) => html`${rule(L, y(v), w - R, y(v), v === 0 ? 'axis' : 'grid')}${text(L - 8, y(v) + 4, written(v), { at: 'end', kind: 'tick' })}`)}
    ${line(points.map((p, i) => [x(i), y(p.index)]))}
    ${points.map((p, i) => html`${dot(x(i), y(p.index), 'trace', 4)}${i % every === 0 && text(x(i), h - 8, shortDate(p.date), { at: 'middle', kind: 'tick' })}<circle class="hit" tabindex="0" cx="${x(i)}" cy="${y(p.index)}" r="14" data-tip="${written(p.index)}|After ${shortDate(p.date)}"/>`)}
    ${text(x(points.length - 1) + 12, y(last.index) + 5, written(last.index), { kind: 'value' })}
  `, 'Your estimated index over time', 'index');
}
export function sparkline(values, w = 120, h = 40) {
  if (values.length < 3) return html`<small class="spark-note">${values.length === 1 ? '1 round so far' : `${values.length} rounds so far`}</small>`;
  const most = Math.max(0.5, ...values.map(Math.abs));
  const x = (i) => 4 + (i / (values.length - 1)) * (w - 12), y = (v) => h / 2 - (v / most) * (h / 2 - 5);
  return html`<svg class="drawing spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${rule(0, h / 2, w, h / 2, 'axis')}${line(values.map((v, i) => [x(i), y(v)]), 'trace part')}${dot(x(values.length - 1), y(values.at(-1)), 'part', 3.5)}</svg>`;
}
export function miniStory(holes, w = 150, h = 34) {
  const totals = [0, ...holes.map((p) => p.total)];
  const low = Math.min(...totals), high = Math.max(...totals), span = high - low || 1;
  const y = (v) => 4 + ((high - v) / span) * (h - 8);
  const x = (i) => 3 + (i / (totals.length - 1 || 1)) * (w - 8);
  return html`<svg class="drawing spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${rule(0, y(0), w, y(0), 'axis')}${line(totals.map((v, i) => [x(i), y(v)]))}${dot(x(totals.length - 1), y(totals.at(-1)), totals.at(-1) < 0 ? 'lost' : 'gained', 3.5)}</svg>`;
}
export function resultsChart({ results, target }, w) {
  const h = 90, L = 4, R = 58, T = 14, B = 14;
  const all = [target, ...results.map((r) => r.result)], low = Math.min(...all) - 1, high = Math.max(...all) + 1;
  const y = (v) => T + ((high - v) / (high - low)) * (h - T - B);
  const x = (i) => L + 8 + (results.length === 1 ? 0 : (i / (results.length - 1)) * (w - L - R - 16));
  return svg(w, h, html`
    ${rule(L, y(target), w - R, y(target), 'target')}${text(w - R + 6, y(target) + 4, `Goal ${target}`, { kind: 'tick' })}
    ${results.length > 1 && line(results.map((r, i) => [x(i), y(r.result)]))}
    ${results.map((r, i) => html`${dot(x(i), y(r.result), 'trace', 5)}<circle class="hit" tabindex="0" cx="${x(i)}" cy="${y(r.result)}" r="14" data-tip="${r.result}|${shortDate(r.date)}"/>`)}
  `, 'Your results for this drill', 'results');
}
