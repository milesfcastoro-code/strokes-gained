import { LEAN } from '../engine/stats.js';
import { howTo, html, percent } from './ui.js';
const OTHER = { short: 'long', long: 'short', left: 'right', right: 'left' };
const LINES = [['depth', 'Short or long'], ['side', 'Left or right']];
export function lineWords(line) {
  if (!line.of) return null;
  const other = line.of - line.count, otherWay = OTHER[line.way];
  if (line.pattern) return `Mostly ${line.way}, ${line.count} of ${line.of}.`;
  if (line.of < LEAN.least) return `${line.count} ${line.way}${other ? ` and ${other} ${otherWay}` : ''} so far, too few to call.`;
  if (line.count === other) return `Even, ${line.count} each way.`;
  return `No clear lean, ${line.count} ${line.way} and ${other} ${otherWay}.`;
}
export function patternWords(lean) {
  const found = LINES.map(([line]) => lean[line]).filter((l) => l.pattern).map((l) => `${l.way} (${l.count} of ${l.of})`);
  return found.length ? found.join(' and ') : null;
}
export function summaryRows(misses, { items = [], by = '', none = null } = {}) {
  if (!misses.tagged) return [];
  const rows = LINES.map(([line, heading]) => [heading, lineWords(misses.lean[line])]).filter(([, words]) => words);
  const leaning = items.filter((i) => i.misses.tagged).map((i) => [i.label, patternWords(i.misses.lean)]).filter(([, words]) => words);
  if (leaning.length && items.filter((i) => i.misses.tagged).length > 1) rows.push([by, `${leaning.map(([label, words]) => `${label}: ${words}`).join('. ')}.`]);
  else if (!leaning.length && none && items.length > 1) rows.push([by, none]);
  return rows;
}
export const PATTERN_NOTE = `A pattern needs ${LEAN.least} or more misses on a line (short or long, or left or right), with ${LEAN.share === 2 / 3 ? 'two thirds' : percent(LEAN.share)} or more of them going one way. Short left counts as short and as left.`;
export function simplifiedNote(entries) {
  const some = entries.filter((e) => e.round.simplified).length;
  if (!some) return '';
  const words = some === entries.length
    ? `${some === 1 ? 'The only round here was' : `All ${some} rounds here were`} logged in Simplified mode, which doesn't record where you miss.`
    : `${some} of the ${entries.length} rounds here ${some === 1 ? 'was' : 'were'} logged in Simplified mode, which doesn't record where you miss, so ${some === 1 ? "it isn't" : "they aren't"} counted in this.`;
  return html`<p class="footnote simplified-note">${words}</p>`;
}
export function callOf(line) {
  if (line.pattern) return `Mostly ${line.way}`;
  if (line.of < LEAN.least) return 'Too few to call';
  return line.count * 2 === line.of ? 'Even' : 'No clear lean';
}
function leanBar(heading, line) {
  const [first, second] = LINES_WAYS[line.line];
  const many = (way) => (line.way === way ? line.count : line.of - line.count);
  const share = (way) => `${((many(way) / line.of) * 100).toFixed(1)}%`;
  const side = (way) => (line.pattern && line.way === way ? 'lean' : '');
  return html`<div class="lean-line ${line.pattern ? 'pattern' : ''}" role="group" aria-label="${heading}: ${lineWords(line)}">
    <span class="what">${heading}</span><span class="n">${many(first)} ${first}</span>
    <span class="split" aria-hidden="true"><i class="${side(first)}" style="width:${share(first)}"></i><i class="${side(second)}" style="width:${share(second)}"></i></span>
    <span class="n end">${many(second)} ${second}</span><span class="call">${callOf(line)}</span></div>`;
}
const LINES_WAYS = { depth: ['short', 'long'], side: ['left', 'right'] };
export function missSummary(misses, { notes = [], ...options } = {}) {
  if (!misses.tagged) return '';
  const lines = LINES.map(([line, heading]) => [heading, misses.lean[line]]).filter(([, l]) => l.of);
  const by = summaryRows(misses, options).find(([heading]) => !LINES.some(([, h]) => h === heading));
  const items = options.items?.filter((i) => i.misses.tagged).map((i) => [i.label, patternWords(i.misses.lean)]).filter(([, words]) => words) ?? [];
  return html`<div class="miss-summary">${lines.map(([heading, line]) => leanBar(heading, line))}
    ${by && html`<div class="lean-by"><span class="what">${by[0]}</span><span class="items">${items.length ? items.map(([label, words]) => html`<span data-words="${label}: ${words}"><b>${label}</b> ${words.replace(/\((\d+) of (\d+)\)/g, '$1 of $2')}</span>`) : html`<span data-words="${by[1]}">${by[1]}</span>`}</span></div>`}
    ${howTo([...notes, PATTERN_NOTE])}</div>`;
}
export function missPicker(all, items, { name, label, notes = [] }) {
  if (!all.tagged) return '';
  const shown = [{ label: 'All', misses: all, at: 0 }, ...items.map((item, i) => ({ ...item, at: i + 1 })).filter((i) => i.misses.tagged)];
  const panels = shown.length > 2 ? shown : shown.slice(0, 1);
  const bars = (misses) => LINES.map(([line, heading]) => [heading, misses.lean[line]]).filter(([, l]) => l.of).map(([heading, l]) => leanBar(heading, l));
  return html`<div class="miss-summary">
    ${panels.length > 1 && html`<div class="switch pick" role="radiogroup" aria-label="${label}">${panels.map((p) => html`<label><input type="radio" name="${name}" value="${p.at}" ${p.at === 0 ? html`checked` : ''}>${p.label}</label>`)}</div>`}
    ${panels.map((p) => html`<div class="lean-panel" data-at="${p.at}">${bars(p.misses)}</div>`)}
    ${howTo([...notes, PATTERN_NOTE])}</div>`;
}
