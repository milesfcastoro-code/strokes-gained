import { gain } from './draw.js';
const EASE = 'cubic-bezier(.2, .7, .2, 1)';
const ORIGIN = { up: 'center bottom', down: 'center top', right: 'left center', left: 'right center' };
let running = [];
let watchers = [];
let waiting = new Set();
let brought = new WeakSet();
export const stillness = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
const fold = () => innerHeight * 0.94;
export function reveal(root, { line = 1500, grow = 350, count = 400, stagger = 60, delay = 0, moved = false, glide = '', enter = '', rise = 12 } = {}) {
  stopWatching();
  if (!root || stillness()) return;
  const times = { line, grow, count, stagger };
  if (moved) {
    for (const number of root.querySelectorAll('[data-count][data-from]')) countUp(number, { duration: count, delay });
    if (glide) watch(root, glide, { rise });
    return;
  }
  if (glide) watch(root, glide, { rise, times });
  if (enter) {
    [...root.querySelectorAll(enter)].filter((element) => !waiting.has(element) && element.getBoundingClientRect().top <= fold()).forEach((element, i) => {
      running.push(element.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 450, delay: delay + Math.min(i, 6) * 60, easing: EASE, fill: 'backwards' }));
    });
  }
  bringIn(root, times, { delay });
}
export function glide(root, selector, { rise = 0 } = {}) {
  stopWatching();
  if (!root || stillness()) return;
  watch(root, selector, { rise });
}
function stopWatching() {
  watchers.forEach((watcher) => watcher.disconnect());
  watchers = [];
  waiting = new Set();
}
function bringIn(root, { line, grow, count, stagger }, { delay = 0 } = {}) {
  const all = (selector) => [...root.querySelectorAll(selector)].filter((element) => !brought.has(element) && ![...waiting].some((w) => w.contains(element)));
  const animate = (element, frames, options) => {
    brought.add(element);
    running.push(element.animate(frames, { easing: EASE, fill: 'backwards', ...options }));
  };
  for (const path of all('[data-draw]')) {
    const length = path.getTotalLength?.();
    if (length) animate(path, [{ strokeDasharray: `${length}`, strokeDashoffset: length }, { strokeDasharray: `${length}`, strokeDashoffset: 0 }], { duration: line, delay: delay + 150 });
  }
  all('[data-grow]').forEach((bar, i) => {
    const way = bar.dataset.grow;
    Object.assign(bar.style, { transformBox: 'fill-box', transformOrigin: ORIGIN[way] });
    animate(bar, [{ transform: way === 'up' || way === 'down' ? 'scaleY(0)' : 'scaleX(0)' }, { transform: 'none' }], { duration: grow, delay: delay + Math.min(i, 12) * stagger });
  });
  for (const mark of all('[data-fade]')) {
    animate(mark, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: delay + 150 + (Number(mark.dataset.fade) || 0) * 90 });
  }
  for (const number of all('[data-count]')) {
    brought.add(number);
    countUp(number, { duration: count, delay });
  }
}
function watch(root, selector, { rise = 12, times = null } = {}) {
  const pieces = [...root.querySelectorAll(selector)];
  if (!pieces.length || !globalThis.IntersectionObserver) return;
  const hide = (piece) => {
    if (waiting.has(piece)) return;
    waiting.add(piece);
    piece.classList.add('waiting');
  };
  for (const piece of pieces) if (piece.getBoundingClientRect().top > fold()) hide(piece);
  const arrive = new IntersectionObserver((seen) => {
    seen.filter((s) => s.isIntersecting && waiting.has(s.target)).forEach(({ target, boundingClientRect }, i) => {
      waiting.delete(target);
      target.classList.remove('waiting');
      const from = boundingClientRect.top < innerHeight / 2 ? -rise : rise;
      const wait = Math.min(i, 8) * 55;
      running.push(target.animate([{ opacity: 0, transform: `translateY(${from}px)` }, { opacity: 1, transform: 'none' }], { duration: 520, delay: wait, easing: EASE, fill: 'backwards' }));
      if (times) bringIn(target, times, { delay: wait + 120 });
    });
  }, { rootMargin: '0px 0px -6% 0px' });
  const leave = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) if (!isIntersecting) hide(target);
  });
  for (const piece of pieces) {
    arrive.observe(piece);
    leave.observe(piece);
  }
  watchers.push(arrive, leave);
}
function countUp(element, { duration, delay }) {
  const end = Number(element.dataset.count), start = Number(element.dataset.from ?? 0), final = element.textContent;
  if (!Number.isFinite(end) || !Number.isFinite(start) || start === end) return;
  const write = (v) => (element.dataset.kind === 'gain' ? gain(v) : String(Math.round(v)));
  const begin = performance.now() + delay;
  let frame;
  const step = (now) => {
    const k = Math.min(1, Math.max(0, (now - begin) / duration));
    if (k >= 1) return done();
    element.textContent = write(start + (end - start) * (1 - (1 - k) ** 3));
    frame = requestAnimationFrame(step);
  };
  const done = () => {
    cancelAnimationFrame(frame);
    element.textContent = final;
  };
  element.textContent = write(start);
  frame = requestAnimationFrame(step);
  running.push({ finish: done });
}
export function finish() {
  for (const animation of running) {
    try {
      animation.finish();
    } catch {  }
  }
  running = [];
}
