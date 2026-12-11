// Line drawings for buttons. Drawn rather than typed, so the phone can't swap in its own pictures for them.
import { html } from './ui.js';

const icon = (paths) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

export const FLAG = icon(html`<path d="M7 21V3l11 4.5L7 12"/><path d="M4 21h8"/>`);
export const UNDO = icon(html`<path d="M4 9h10a6 6 0 0 1 0 12h-4"/><path d="M8 5 4 9l4 4"/>`);
export const BACK = icon(html`<path d="m15 5-7 7 7 7"/>`);
export const GO = icon(html`<path d="m9 5 7 7-7 7"/>`);
export const MORE = icon(html`<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4"/>`);
export const ERASE = icon(html`<path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7z"/><path d="m12 9.5 5 5m0-5-5 5"/>`);
export const PENALTY = icon(html`<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.5h.01"/>`);
export const SHARE = icon(html`<path d="M12 15V3"/><path d="m8 7 4-4 4 4"/><path d="M5 12v8h14v-8"/>`);

// The nine squares of the miss pad: long is up, short is down.
const ARROWS = { 'long left': -45, long: 0, 'long right': 45, left: -90, right: 90, 'short left': -135, short: 180, 'short right': 135 };
export const arrow = (direction) => direction === 'on target'
  ? icon(html`<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>`)
  : icon(html`<g transform="rotate(${ARROWS[direction]} 12 12)"><path d="M12 20V4"/><path d="m6 10 6-6 6 6"/></g>`);
