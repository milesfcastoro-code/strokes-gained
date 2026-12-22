const LAMP = { across: 0.42, above: -0.28 };
const LEAN = { across: 0.24, above: 0.12, light: 5, follow: 240 };
const NEAR = 500;
const between = (v, low, high) => Math.max(low, Math.min(high, v));
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let things = [];
let lean = { x: 0, y: 0 }, toward = { x: 0, y: 0 };
function shade(thing, box, resting) {
  const lx = between((box.left + box.width / 2) / innerWidth - LAMP.across - lean.x * LEAN.across, -0.78, 0.78).toFixed(2);
  const ly = resting ? '0.75' : between((box.top + box.height / 2) / innerHeight - LAMP.above - lean.y * LEAN.above, 0.2, 1.55).toFixed(2);
  if (thing.lx !== lx) thing.element.style.setProperty('--lx', thing.lx = lx);
  if (thing.ly !== ly) thing.element.style.setProperty('--ly', thing.ly = ly);
}
function all() {
  const resting = still(), wide = innerWidth > 900, middle = innerHeight / 2;
  const seen = things.map((thing) => [thing, thing.element.getBoundingClientRect()]).filter(([, box]) => box.width && (resting || (box.bottom > -NEAR && box.top < innerHeight + NEAR)));
  for (const [thing, box] of seen) {
    shade(thing, box, resting);
    if (!thing.drift) continue;
    const at = wide && !resting ? between((box.top - thing.at + box.height / 2 - middle) * thing.drift, -34, 34) : 0;
    if (at.toFixed(1) !== thing.at.toFixed(1)) thing.element.style.setProperty('--py', at.toFixed(1));
    thing.at = Number(at.toFixed(1));
  }
}
export function light() {
  things = [...document.querySelectorAll('[data-lift]')].map((element) => ({ element, drift: Number(element.dataset.lift) || 0, at: 0 }));
  all();
}
let waiting = false;
function soon() {
  if (waiting || swinging || still()) return;
  waiting = true;
  requestAnimationFrame(() => { waiting = false; all(); });
}
addEventListener('scroll', soon, { passive: true });
addEventListener('resize', () => { if (still()) all(); else soon(); });
let pools = null, swinging = false, last = 0;
function slide() {
  pools ??= [document.documentElement, document.body].map((on) => {
    const move = on.animate({ translate: [`-${LEAN.light}vw 0`, `${LEAN.light}vw 0`] }, { pseudoElement: '::before', duration: 1000, fill: 'both', id: 'o-lamp' });
    move.pause();
    return move;
  });
  for (const pool of pools) pool.currentTime = 500 + lean.x * 500;
}
function swing(now) {
  const step = 1 - Math.exp(-between(now - last, 0, 50) / LEAN.follow), left = { x: toward.x - lean.x, y: toward.y - lean.y };
  last = now;
  swinging = !still() && Math.hypot(left.x, left.y) > 0.01;
  lean = swinging ? { x: lean.x + left.x * step, y: lean.y + left.y * step } : still() ? { x: 0, y: 0 } : toward;
  if (still()) { pools?.forEach((pool) => pool.cancel()); pools = null; } else slide();
  all();
  if (swinging) requestAnimationFrame(swing);
}
function leanTo(x, y) {
  toward = { x, y };
  if (swinging || still()) return;
  swinging = true;
  last = performance.now();
  requestAnimationFrame(swing);
}
if (matchMedia('(hover: hover)').matches) {
  addEventListener('pointermove', (event) => { if (event.pointerType !== 'touch') leanTo(between(event.clientX / innerWidth * 2 - 1, -1, 1), between(event.clientY / innerHeight * 2 - 1, -1, 1)); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => leanTo(0, 0));
}
