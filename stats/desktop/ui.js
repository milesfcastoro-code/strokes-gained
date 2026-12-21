import { LEVELS, isEstimate, levelName, levelOf, whoIs } from '../engine/expected.js';
import { html } from '../shared/html.js';
export { html };
export const levelPicker = (level) => html`<label class="versus" title="What strokes gained is measured against"><span>vs</span><select data-do="level" aria-label="Measure strokes gained against">${LEVELS.map((key) => html`<option value="${key}" ${key === level ? html`selected` : ''}>${isEstimate(key) ? `${levelName(key).replace('Scratch', 'scratch')} (estimate)` : levelName(key)}</option>`)}</select></label>`;
export const player = (level) => (isEstimate(level) ? capital(whoIs(level)) : 'A Tour player');
export const subject = (level) => capital(whoIs(level));
export const levelShort = (level) => (isEstimate(level) ? levelName(level) : 'Tour');
export const estimated = (level) => (isEstimate(level) ? ' (an estimate)' : '');
export const against = (level) => (isEstimate(levelOf(level)) ? `${whoIs(level)} (an estimate)` : 'the PGA Tour');
export const yesNo = (value) => (value ? 'true' : 'false');
const MINUS = '−';
export const LIE_NAMES = { tee: 'Tee', fairway: 'Fairway', rough: 'Rough', sand: 'Sand', recovery: 'Recovery', fringe: 'Fringe', green: 'Green' };
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
export function gain(n) {
  if (n === null || n === undefined) return '–';
  const text = Math.abs(n).toFixed(2);
  return text === '0.00' ? text : `${n < 0 ? MINUS : '+'}${text}`;
}
export const gainClass = (n) => (n === null || n === undefined || Math.abs(n) < 0.005 ? '' : n < 0 ? 'loss' : 'gain');
export const sg = (n) => html`<span class="sg ${gainClass(n)}">${gain(n)}</span>`;
export const counting = (n, key) => html`<span class="sg ${gainClass(n)}" data-count="${n}" data-kind="gain" data-key="${key}">${gain(n)}</span>`;
export const strokes = (n) => Math.abs(n).toFixed(2);
export const toPar = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `${MINUS}${-n}`);
export const parAverage = (n) => (n === null || n === undefined ? '–' : Math.abs(n) < 0.005 ? 'E' : `${n > 0 ? '+' : MINUS}${Math.abs(n).toFixed(2)}`);
export const parEarly = (p) => p.thin && html` <span class="early" title="Fewer than 20 holes, so it can still move a lot">early</span>`;
export const percent = (rate) => (rate === null || rate === undefined ? '–' : `${Math.round(rate * 100)}%`);
export const outOf = ({ made, tried }) => (tried ? `${made} of ${tried}` : 'None yet');
export const oneDecimal = (n) => (n === null || n === undefined ? '–' : n.toFixed(1));
export const range = (label) => label.replace('-', ' to ');
const tidy = (n) => String(Math.round(n * 10) / 10);
export const distanceOf = (spot) => (spot.lie === 'green' || spot.lie === 'fringe' ? `${tidy(spot.distance)} ft` : `${tidy(spot.distance)} yds`);
export const feetLeft = (feet) => (feet === null || feet === undefined ? '–' : feet >= 100 ? `${Math.round(feet / 3)} yds` : `${Math.round(feet)} ft`);
function dateOf(date) {
  const [y, m, d] = (date ?? '').split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}
export const shortDate = (date) => dateOf(date)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) ?? 'No date';
export const longDate = (date) => dateOf(date)?.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) ?? 'No date';
export const today = (now = new Date()) => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
export function scoreName(score, par) {
  if (score === 1) return 'Hole in one';
  return { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' }[score - par] ?? toPar(score - par);
}
export function scoreMark(score, par) {
  if (score === null || score === undefined) return html`<span class="mark">–</span>`;
  const d = score - par;
  const kind = d <= -2 ? 'under twice' : d === -1 ? 'under' : d === 1 ? 'over' : d >= 2 ? 'over twice' : '';
  return html`<span class="mark ${kind}" title="${scoreName(score, par)}">${score}</span>`;
}
const FROM = '\uE000', TO = '\uE001';
export const key = (words) => `${FROM}${words}${TO}`;
export const unmarked = (sentence) => sentence.replaceAll(FROM, '').replaceAll(TO, '');
export const marked = (sentence) => html`${sentence.split(FROM).map((part, i) => {
  if (!i) return part;
  const [number, rest] = part.split(TO);
  return html`<b>${number}</b>${rest}`;
})}`;
export const withBand = (band, body) => ({ band, body });
export const card = (title, body, { sub, wide = 12, id, aside, kind = '', early: what, piece } = {}) => html`
  <section class="card w${wide} ${kind}" ${id ? html`id="${id}"` : ''} ${piece ? html`data-piece="${piece}"` : ''}>
    ${title && html`<header><div>${what ? html`<div class="titled"><h2>${title}</h2>${earlyKey(what)}</div>` : html`<h2>${title}</h2>`}${sub && html`<p>${sub}</p>`}</div>${aside}</header>`}
    ${body}
  </section>`;
export const empty = (title, words, action) => html`<div class="empty"><b>${title}</b><p>${words}</p>${action}</div>`;
export const dot = (category) => html`<i class="dot ${category}"></i>`;
export const early = (thin) => thin && html` <span class="early" title="Fewer than 20 shots, so it can still move a lot">early</span>`;
export const ring = (thin, what = 'shots') => thin && html` <span class="early ring" title="Fewer than 20 ${what}, so it can still move a lot"><span class="unseen">early</span></span>`;
export const simplifiedMark = (round) => round.simplified && html` <span class="sign" role="img" aria-label="Simplified" title="Logged in Simplified mode: every shot's lie and distance, no miss tags, a club only off the tee">S</span>`;
export const earlyKey = (what = 'shots') => html`<span class="early-key"><i class="ring-mark" aria-hidden="true"></i>early: fewer than 20 ${what}</span>`;
export const howTo = (paragraphs, label = 'How this works') => html`<details class="how-it-works"><summary>${label}</summary>${paragraphs.filter(Boolean).map((p) => html`<p>${p}</p>`)}</details>`;
export const sample = (g, word = 'shot', mark = early) => html`<small class="sample">${plural(g.count, word)}${g.rounds ? `, ${plural(g.rounds, 'round')}` : ''}${mark(g.thin)}</small>`;
export function diverging(n, most) {
  const width = most ? Math.min(100, (Math.abs(n) / most) * 100) : 0;
  return html`<span class="bar-cell"><span class="half">${n < 0 && html`<i class="loss" data-grow="left" style="width:${width}%"></i>`}</span><span class="half">${n > 0 && html`<i class="gain" data-grow="right" style="width:${width}%"></i>`}</span></span>`;
}
let behind = [];
export const forgetShots = () => { behind = []; };
export const shotsBehind = (n) => behind[n];
export const remember = (title, shots, rounds) => behind.push({ title, shots, rounds }) - 1;
export const peek = (content, title, shots, rounds) => (shots?.length
  ? html`<button class="peek" data-do="peek" data-n="${remember(title, shots, rounds)}">${content}</button>`
  : content);
let charts = [];
export const forgetCharts = () => { charts = []; };
export const chartAt = (n) => charts[n];
export const chart = (draw, data, label) => html`<div class="chart" data-chart="${charts.push({ draw, data }) - 1}" role="group" aria-label="${label}"></div>`;
