// Drawings shared by the phone and the desktop: the pieces charts are made of, the round story and the round card.
// Every number drawn here is handed in by the caller from engine/; nothing here works out strokes gained (SPEC.md R4).
//
// Marks take their colour from classes in shared/charts.css (gained, lost, axis, grid, trace, dot), so the same drawing
// reads on the light page and on the green band. The round card is the exception: it becomes a PNG, which can't see the
// page's styles, so it is drawn with the colours read from the page when it's made.

import { DEFAULT_LEVEL, isEstimate, whoIs } from '../engine/expected.js';
import { html } from './html.js';

// ---------------------------------------------------------------- words and numbers

const MINUS = '−';
/** Strokes gained, to two decimals, always signed. */
export function gain(n) {
  if (n === null || n === undefined) return '–';
  const text = Math.abs(n).toFixed(2);
  return text === '0.00' ? text : `${n < 0 ? MINUS : '+'}${text}`;
}
export const gainClass = (n) => (n === null || n === undefined || Math.abs(n) < 0.005 ? '' : n < 0 ? 'lost' : 'gained');
export const toPar = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `${MINUS}${-n}`);

// ---------------------------------------------------------------- pieces

export const svg = (w, h, body, title, kind = '') => html`<svg class="drawing ${kind}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${title}">${body}</svg>`;
export const text = (x, y, words, { at = 'start', kind = '' } = {}) => html`<text x="${x}" y="${y}" text-anchor="${at}" class="${kind}">${words}</text>`;
export const rule = (x1, y1, x2, y2, kind = 'grid') => html`<line class="${kind}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;

/** Round numbers covering everything, with a little room. */
export function ticks(values, wanted = 5) {
  const low = Math.min(...values), high = Math.max(...values);
  const step = [0.1, 0.25, 0.5, 1, 2, 5, 10].find((s) => (high - low) / s <= wanted) ?? 20;
  const first = Math.floor(low / step) * step, last = Math.ceil(high / step) * step;
  return Array.from({ length: Math.round((last - first) / step) + 1 }, (_, i) => Math.round((first + i * step) * 100) / 100);
}
export const tickLabel = (v) => (v === 0 ? '0' : `${v < 0 ? MINUS : '+'}${String(Math.abs(v))}`);

/**
 * A bar from zero, rounded at its far end only, at most 24 px wide (DESIGN.md section 4). data-grow lets motion.js grow
 * it from the zero line.
 */
export function column(x, zero, y, width, kind) {
  const w = Math.min(24, width);
  const r = Math.min(4, Math.abs(y - zero), w / 2), up = y < zero ? -1 : 1;
  return html`<path class="${kind}" data-grow="${up < 0 ? 'up' : 'down'}" d="M${x} ${zero}V${y - up * r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y - up * r}V${zero}Z"/>`;
}

/** The same, lying down: for bars either side of a middle line. */
export function bar(zero, y, x, height, kind) {
  const r = Math.min(4, Math.abs(x - zero), height / 2), right = x > zero ? 1 : -1;
  return html`<path class="${kind}" data-grow="${right > 0 ? 'right' : 'left'}" d="M${zero} ${y}H${x - right * r}Q${x} ${y} ${x} ${y + r}V${y + height - r}Q${x} ${y + height} ${x - right * r} ${y + height}H${zero}Z"/>`;
}

const points = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** A 2 px line, drawn by motion.js when the page first shows it, with a ring of the surface colour under it. */
export const line = (list, kind = 'trace') => html`<polyline class="halo" points="${points(list)}"/><polyline class="${kind}" data-draw points="${points(list)}"/>`;

/** An end marker: at least 8 px, with a 2 px ring in the surface colour. */
export const dot = (x, y, kind = 'trace', r = 4.5) => html`<circle class="dot ${kind}" cx="${x}" cy="${y}" r="${r}"/>`;

// ---------------------------------------------------------------- the round story, small, for the phone

/**
 * Strokes gained building up hole by hole. holes: what roundStory() in engine/stats.js gives. The best and worst holes
 * get a dot, and the end its total.
 */
export function storyLine(holes, w = 360, h = 150) {
  if (!holes.length) return '';
  const L = 6, R = 56, T = 14, B = 26;
  const totals = [0, ...holes.map((p) => p.total)];
  const marks = ticks(totals, 4);
  const y = (v) => T + ((marks.at(-1) - v) / (marks.at(-1) - marks[0] || 1)) * (h - T - B);
  const x = (i) => L + (i / holes.length) * (w - L - R);
  const best = holes.reduce((a, b) => (b.gained > a.gained ? b : a)), worst = holes.reduce((a, b) => (b.gained < a.gained ? b : a));
  const last = holes.at(-1);
  const at = (p) => holes.indexOf(p) + 1;
  return svg(w, h, html`
    ${marks.map((v) => rule(L, y(v), w - R, y(v), v === 0 ? 'axis' : 'grid'))}
    ${line(totals.map((v, i) => [x(i), y(v)]))}
    ${best.gained > 0 && dot(x(at(best)), y(best.total), 'gained', 5)}
    ${worst.gained < 0 && dot(x(at(worst)), y(worst.total), 'lost', 5)}
    ${dot(x(holes.length), y(last.total))}
    ${text(x(holes.length) + 10, y(last.total) + 5, gain(last.total), { kind: 'value' })}
    ${[0, Math.floor((holes.length - 1) / 2), holes.length - 1].map((i) => text(x(i + 1), h - 6, `${holes[i].hole}`, { at: 'middle', kind: 'tick' }))}
  `, 'Strokes gained building up hole by hole', 'story');
}

// ---------------------------------------------------------------- the round card

export const CARD = { width: 1080, height: 1350 };
const SANS = "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif", NUMBERS = "'DIN Alternate', 'Avenir Next Condensed', sans-serif";
const FALLBACK = {
  ink: '#0f1713', 'ink-2': '#424d46', paper: '#f5f6f2', band: '#0b3628', 'on-band': '#ffffff', 'on-band-2': '#cfe3d8', 'line-strong': '#c6cec8',
  gained: '#38a169', lost: '#9b2c2c', 'gained-ink': '#0f6b35', 'lost-ink': '#922828', go: '#0c4d35',
  'off-the-tee': '#1f6fd6', approach: '#d07a00', around: '#b0307f', putting: '#0aa58a',
};
const CATEGORY_COLOUR = { offTheTee: 'off-the-tee', approach: 'approach', aroundTheGreen: 'around', putting: 'putting' };

/** The shared colours as they are on this page, for drawings that leave it. */
export function colours(page = globalThis.document) {
  const style = page && getComputedStyle(page.documentElement);
  return Object.fromEntries(Object.entries(FALLBACK).map(([name, hex]) => [name, style?.getPropertyValue(`--${name}`).trim() || hex]));
}

/**
 * One picture of a round, to save or send. round: the saved round; result: scoreRound()'s; story: roundStory()'s;
 * categories: [[key, name]] in order; date: the date as words; level: what result was scored against (the card names it).
 */
export function roundCard({ round, result, story, categories, date, level = DEFAULT_LEVEL }, c = colours()) {
  const t = (x, y, words, { size = 30, weight = 500, fill = c.ink, at = 'start', font = SANS } = {}) => html`<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${at}">${words}</text>`;
  const num = (x, y, words, options) => t(x, y, words, { font: NUMBERS, weight: 700, ...options });
  const name = round.course || 'Round';
  const fit = (words, size, room) => Math.min(size, Math.floor((room / Math.max(1, words.length)) * 1.75)); // long names get smaller, not cut off
  const details = [date, round.tees && `${round.tees} tees`].filter(Boolean).join('  ·  ');
  const most = Math.max(1, ...Object.values(result.byCategory).map((g) => Math.abs(g.strokesGained)));
  const totals = [0, ...story.map((p) => p.total)];
  const low = Math.min(...totals), high = Math.max(...totals), span = high - low || 1;
  const x = (i) => 90 + (i / (totals.length - 1 || 1)) * 900, y = (v) => 820 + ((high - v) / span) * 150;
  const ink = (v) => (v < 0 ? c['lost-ink'] : c['gained-ink']), mark = (v) => (v < 0 ? c.lost : c.gained);

  return html`<svg class="roundcard" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD.width} ${CARD.height}" role="img" aria-label="${`${name}: ${result.score}, ${gain(result.strokesGained)} strokes gained`}">
    <rect width="1080" height="1350" fill="${c.paper}"/>
    <rect width="1080" height="420" fill="${c.band}"/>
    ${t(90, 130, name, { size: fit(name, 64, 900), weight: 700, fill: c['on-band'] })}
    ${t(90, 180, details, { size: 30, fill: c['on-band-2'] })}
    ${num(90, 366, result.score, { size: 170, fill: c['on-band'] })}
    ${num(110 + String(result.score).length * 92, 366, toPar(result.score - result.par), { size: 64, fill: c['on-band-2'] })}
    ${num(990, 330, gain(result.strokesGained), { size: 104, fill: c['on-band'], at: 'end' })}
    ${t(990, 372, isEstimate(level) ? `strokes gained vs ${whoIs(level).replace(/^an? /, '')}` : 'strokes gained vs the Tour', { size: 28, fill: c['on-band-2'], at: 'end' })}
    ${categories.map(([key, label], i) => {
      const v = result.byCategory[key].strokesGained, at = 496 + i * 72, width = (Math.abs(v) / most) * 190;
      return html`<rect x="90" y="${at - 24}" width="10" height="34" rx="5" fill="${c[CATEGORY_COLOUR[key]]}"/>${t(120, at, label, { size: 34, weight: 600 })}
        <rect x="649" y="${at - 26}" width="2" height="36" fill="${c['line-strong']}"/><rect x="${v < 0 ? 649 - width : 651}" y="${at - 22}" width="${width}" height="28" rx="6" fill="${mark(v)}"/>
        ${num(990, at + 4, gain(v), { size: 42, fill: ink(v), at: 'end' })}`;
    })}
    <line x1="90" y1="${y(0)}" x2="990" y2="${y(0)}" stroke="${c['line-strong']}" stroke-width="2"/>
    <polyline points="${totals.map((v, i) => `${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="${c.go}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${x(totals.length - 1)}" cy="${y(totals.at(-1))}" r="12" fill="${mark(totals.at(-1))}" stroke="${c.paper}" stroke-width="5"/>
    ${result.holes.map((h, i) => cardHole(h, 90 + (i % 9) * 100, i < 9 ? 1052 : 1192, { t, num, c }))}
    ${t(90, 1322, isEstimate(level) ? `Strokes gained against ${whoIs(level)}'s average (an estimate)` : 'Strokes gained against the PGA Tour average', { size: 24, fill: c['ink-2'] })}
  </svg>`;
}

function cardHole(hole, x, y, { t, num, c }) {
  const d = hole.score === null ? 0 : hole.score - hole.par, cx = x + 50;
  const ring = (r) => (d < 0 ? html`<circle cx="${cx}" cy="${y + 52}" r="${r}" fill="none" stroke="${c['gained-ink']}" stroke-width="3"/>` : html`<rect x="${cx - r}" y="${y + 52 - r}" width="${2 * r}" height="${2 * r}" rx="5" fill="none" stroke="${c['lost-ink']}" stroke-width="3"/>`);
  return html`${t(cx, y + 8, hole.number, { size: 22, fill: c['ink-2'], at: 'middle' })}${d !== 0 && ring(28)}${Math.abs(d) >= 2 && ring(34)}${num(cx, y + 66, hole.score ?? '–', { size: 42, at: 'middle' })}`;
}

/** The round card on the page as a PNG. */
export async function pictureOf(card) {
  const copy = card.cloneNode(true);
  copy.setAttribute('width', CARD.width);
  copy.setAttribute('height', CARD.height);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), CARD);
    canvas.getContext('2d').drawImage(image, 0, 0, CARD.width, CARD.height);
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture couldn't be made."))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
