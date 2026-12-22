import { still } from './lamp.js';
const root = document.documentElement;
let opened = false;
const reached = new Set();
const been = new Set();
const QUICKER = 1.7;
let watcher = null, closing;
const keyOf = (part, i, here) => `${here.replace(/^#?\/?/, '')} |${part ? `${i} ${part.dataset.piece ?? part.dataset.row ?? part.querySelector('h2')?.textContent ?? ''}` : ''}`;
export function putDown({ again, here: page }) {
  watcher?.disconnect();
  const calm = still();
  const book = document.querySelector('.o-book');
  const opening = Boolean(book) && !opened && !calm, name = keyOf(null, '', page), back = !again && been.has(name);
  been.add(name);
  if (!again) for (const key of reached) if (key.startsWith(name)) reached.delete(key);
  if (book) {
    const shown = Number(book.querySelector('.shown')?.dataset.shown) || 1;
    book.style.setProperty('--step', `${Math.min(35, 455 / Math.max(1, shown - 1)).toFixed(1)}ms`);
    book.classList.toggle('opened', !opening);
    book.classList.toggle('back', back && !calm);
    opened = true;
    clearTimeout(closing);
    if (opening) closing = setTimeout(() => book.classList.add('opened'), 3000);
  }
  const parts = [...document.querySelectorAll('.o-stage')];
  if (calm) { for (const part of parts) part.classList.add('laid'); return; }
  watcher = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      if (!isIntersecting) continue;
      watcher.unobserve(target);
      reached.add(target.dataset.stage);
      if (target.classList.contains('o-dealt') && book && !book.classList.contains('opened') && scrollY < 40) target.classList.add('after-book');
      target.classList.add('in');
      if (back) for (const move of target.getAnimations({ subtree: true })) if (move instanceof CSSAnimation) move.updatePlaybackRate(QUICKER);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  parts.forEach((part, i) => {
    part.dataset.stage = keyOf(part, i, page);
    const box = part.getBoundingClientRect();
    const here = again && box.top < innerHeight * 0.92 && box.bottom > 0;
    if (reached.has(part.dataset.stage) || here) { reached.add(part.dataset.stage); part.classList.add('laid'); } else watcher.observe(part);
  });
}
const moving = () => document.getAnimations().filter((a) => (a instanceof CSSAnimation || a.id === 'o-week') && a.timeline === document.timeline && a.playState !== 'finished' && !a.effect?.pseudoElement?.startsWith('::view-transition'));
export function finish() {
  for (const animation of moving()) { try { animation.finish(); } catch {  } }
  clearTimeout(closing);
  document.querySelector('.o-book')?.classList.add('opened');
}
let week = null;
const MOVES = 'o-week';
const within = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const OVER = 640;
const DRAG = 150;
export function stackWeek() {
  const row = document.querySelector('[data-row="history"]'), cards = [...document.querySelectorAll('.week-facts > .fact')];
  week = row ? { row, cards, up: Math.max(0, cards.findIndex((c) => c.matches('.on'))) } : null;
  holdTitle(row?.querySelector('h2'));
}
function holdTitle(title) {
  if (!title || title.classList.contains('o-held-title')) return;
  const tail = title.textContent.replace(/^.*? to (?:\w+ )?\d+/, '');
  Object.assign(title.dataset, { roomA: `September 28 to October 4${tail}`, roomB: `November 26 to December 2${tail}` });
  title.classList.add('o-held-title');
  const shown = document.createElement('span');
  shown.append(...title.childNodes);
  title.append(shown);
}
function turnOver(card, next, side, from = 0, speed = 0) {
  const left = 180 - Math.abs(from), duration = Math.max(360, OVER * left / 180);
  const easing = from ? `cubic-bezier(.3, ${within(0.3 * speed * duration / left).toFixed(3)}, .35, 1)` : getComputedStyle(root).getPropertyValue('--over').trim() || 'ease-in-out';
  const go = (what, a, b) => what.animate([{ transform: `rotateY(${a}deg)` }, { transform: `rotateY(${b}deg)` }], { duration, easing, id: MOVES }).finished.catch(() => {});
  go(next, from + side * 180, 0);
  return go(card, from, side * -180);
}
function turnTo(to, side = 1, from = 0, speed = 0) {
  const { cards } = week, card = cards[week.up], next = cards[to];
  week.up = to;
  week.told?.(to);
  if (still() || card === next) return;
  card.classList.add('o-going');
  turnOver(card, next, side, from, speed).then(() => card.classList.remove('o-going'));
}
export function leaf({ from, to }) {
  if (!week?.cards[to]) return false;
  const n = week.cards.length, back = to === (from - 1 + n) % n && n > 2;
  turnTo(to, back ? -1 : 1);
  return true;
}
export function toWeek(by, draw) {
  const top = () => week?.row.querySelector('.o-turning > :is(.fact.on, .o-nothing)');
  const was = top();
  if (!was || still()) return false;
  const tall = was.offsetHeight;
  draw();
  const next = top();
  if (!next || next === was) return true;
  was.classList.remove('on');
  was.classList.add('o-going', 'o-gone');
  was.style.height = `${tall}px`;
  was.inert = true;
  was.setAttribute('aria-hidden', 'true');
  next.parentElement.append(was);
  turnOver(was, next, by < 0 ? -1 : 1).then(() => was.remove());
  return true;
}
export function settleWeek(told) {
  if (!week) return;
  const pips = [...week.row.querySelectorAll('.o-pips i')], mark = () => pips.forEach((pip, i) => pip.classList.toggle('on', i === week.up));
  week.told = (to) => { told(to); mark(); };
  mark();
}
let drag = null;
addEventListener('pointerdown', (event) => {
  const card = event.target.closest?.('.week-facts > .fact.on');
  if (!card || event.button || event.target.closest('a, button') || week?.cards.length < 2) return;
  drag = { card, id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), dx: 0, v: 0, moved: false };
});
addEventListener('pointermove', (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  const dx = event.clientX - drag.x, now = performance.now();
  if (!drag.moved) {
    if (drag.up || Math.abs(dx) < 8) { if (Math.abs(event.clientY - drag.y) > 10) drag.up = true; return; }
    drag.moved = true;
    drag.card.setPointerCapture?.(event.pointerId);
    if (!still()) drag.card.classList.add('o-held');
  }
  drag.v = (dx - drag.dx) / Math.max(1, now - drag.t);
  Object.assign(drag, { dx, t: now });
  if (!still()) drag.card.style.transform = `rotateY(${within(dx / drag.card.offsetWidth * DRAG, -88, 88).toFixed(1)}deg)`;
}, { passive: true });
function letGo() {
  const was = drag;
  drag = null;
  if (was?.up) { was.card.dataset.dragged = 'yes'; setTimeout(() => delete was.card.dataset.dragged); }
  if (!was?.moved) return;
  const { card, dx, v } = was, n = week.cards.length, wide = card.offsetWidth, angle = within(dx / wide * DRAG, -88, 88);
  const speed = performance.now() - was.t < 60 ? v / wide * DRAG : 0;
  card.classList.remove('o-held');
  card.style.transform = '';
  card.dataset.dragged = 'yes';
  setTimeout(() => delete card.dataset.dragged);
  if (Math.abs(angle) > 40 || Math.abs(v) > 0.45) { turnTo(angle < 0 ? (week.up + 1) % n : (week.up - 1 + n) % n, angle < 0 ? 1 : -1, angle, angle < 0 ? -speed : speed); return; }
  if (!still()) card.animate([{ transform: `rotateY(${angle}deg)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.35, .3, .3, 1.08)', id: MOVES });
}
addEventListener('pointerup', letGo);
addEventListener('pointercancel', letGo);
addEventListener('click', (event) => { if (event.target.closest?.('[data-dragged]')) { event.stopPropagation(); event.preventDefault(); } }, true);
addEventListener('keydown', (event) => {
  if (!week?.row.isConnected || week.cards.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key) || !week.row.contains(document.activeElement) || event.altKey || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  const n = week.cards.length, to = event.key === 'ArrowRight' ? (week.up + 1) % n : (week.up - 1 + n) % n;
  const focused = document.activeElement.closest('.fact');
  turnTo(to, event.key === 'ArrowRight' ? 1 : -1);
  if (focused) week.cards[to].querySelector('.next')?.focus({ preventScroll: true });
});
let raised = null;
addEventListener('click', (event) => {
  const lift = event.target.closest?.('.quiz .o-lift'), card = lift?.querySelector(':scope > .question'), at = card && getComputedStyle(card);
  raised = at && at.translate !== 'none' && lift.matches(':hover') ? { translate: at.translate, '--up': at.getPropertyValue('--up') } : null;
}, true);
export function flatten() {
  for (const card of document.querySelectorAll('.question.fresh')) {
    const lift = card.parentElement;
    if (raised && !still()) { lift.classList.add('o-up'); card.animate([raised, {}], { duration: 200, easing: 'ease-out', id: MOVES }); }
    Promise.allSettled(card.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => { card.classList.remove('fresh'); lift.classList.remove('o-up'); });
  }
  raised = null;
}
let turning = null;
export function turn(mode, change) {
  if (still() || !document.startViewTransition) return change();
  root.dataset.lamp = mode === 'light' ? 'up' : 'down';
  const this_ = turning = document.startViewTransition(change);
  this_.ready.catch(() => {});
  this_.finished.catch(() => {}).finally(() => { if (turning === this_) { turning = null; delete root.dataset.lamp; } });
}
const PRESS = 'a[href], button, select, input, label, summary, [data-do], [tabindex]:not(main)';
const SLIP = 6;
const pressable = (element) => element?.closest?.(PRESS) ?? null;
let aimed = null;
function meant({ x, y, under, busy }) {
  const there = busy || !under?.isConnected ? pressable(document.elementFromPoint(x, y)) : null;
  const to = there ?? (under?.isConnected ? under : null);
  return to?.matches(':disabled') ? null : to;
}
function give(press, keys) {
  const to = meant(press);
  if (!to) return;
  to.focus?.({ preventScroll: true });
  if (to.tagName === 'SELECT') { try { to.showPicker(); } catch {  } return; }
  to.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: press.x, clientY: press.y, ...keys }));
}
let line = Promise.resolve(), waiting = 0;
function giveInTurn(press, { metaKey, ctrlKey, shiftKey }) {
  waiting += 1;
  line = line.then(async () => {
    while (turning) { const lamp = turning; lamp.skipTransition(); await lamp.finished.catch(() => {}); if (turning === lamp) turning = null; }
    await new Promise((resolve) => { requestAnimationFrame(resolve); setTimeout(resolve, 250); });
    press.busy = true;
    give(press, { metaKey, ctrlKey, shiftKey });
  }).catch(() => {}).finally(() => { waiting -= 1; });
}
const RISE = 16;
let stopped = null;
addEventListener('pointermove', (event) => {
  if (stopped?.x !== event.clientX || stopped.y !== event.clientY) stopped = { x: event.clientX, y: event.clientY, on: pressable(event.target) };
}, { capture: true, passive: true });
function risenFrom({ clientX: x, clientY: y }) {
  if (!stopped?.on?.isConnected || stopped.x !== x || stopped.y !== y || !stopped.on.closest('.o-lift')) return null;
  const box = stopped.on.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top - RISE && y <= box.bottom + RISE ? stopped.on : null;
}
addEventListener('pointerdown', (event) => {
  const lamp = Boolean(turning) || waiting > 0, busy = lamp || moving().length > 0;
  aimed = event.button ? null : { x: event.clientX, y: event.clientY, under: pressable(event.target) ?? risenFrom(event), lamp, busy };
  if (!busy) return;
  turning?.skipTransition();
  finish();
}, true);
const strayed = (event, { x, y }) => Math.hypot(event.clientX - x, event.clientY - y) > SLIP;
const redrawn = (press) => press.lamp || Boolean(turning) || waiting > 0 || (press.under && !press.under.isConnected);
addEventListener('pointerup', (event) => {
  const press = aimed;
  if (!press || press.clicked || strayed(event, press) || !redrawn(press)) return;
  const { metaKey, ctrlKey, shiftKey } = event;
  setTimeout(() => { if (press.clicked) return; press.clicked = true; giveInTurn(press, { metaKey, ctrlKey, shiftKey }); });
}, true);
addEventListener('pointercancel', () => { aimed = null; }, true);
addEventListener('click', (event) => {
  if (!aimed || aimed.clicked || !event.isTrusted || !event.detail) return;
  const press = aimed;
  press.clicked = true;
  if (strayed(event, press)) return;
  const again = redrawn(press);
  if (!again) { const to = meant(press); if (!to || to === pressable(event.target)) return; }
  event.stopPropagation();
  event.preventDefault();
  const { metaKey, ctrlKey, shiftKey } = event;
  if (again) giveInTurn(press, { metaKey, ctrlKey, shiftKey }); else give(press, { metaKey, ctrlKey, shiftKey });
}, true);
if (matchMedia('(hover: hover)').matches) {
  let held = null;
  const letGo = () => { held?.style.removeProperty('--tip-x'); held?.style.removeProperty('--tip-y'); held = null; };
  document.addEventListener('pointermove', (event) => {
    const thing = still() ? null : event.target.closest?.('.o-lift')?.querySelector(':scope > .o-lean') ?? null;
    if (thing !== held) letGo();
    if (!thing) return;
    held = thing;
    const box = thing.parentElement.getBoundingClientRect();
    const to = (v) => Math.max(-1, Math.min(1, v * 2 - 1)).toFixed(2);
    thing.style.setProperty('--tip-x', to((event.clientX - box.left) / box.width));
    thing.style.setProperty('--tip-y', to((event.clientY - box.top) / box.height));
  }, { passive: true });
  root.addEventListener('pointerleave', letGo);
}
