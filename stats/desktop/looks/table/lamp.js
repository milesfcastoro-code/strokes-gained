const LAMP = { across: 0.42, above: -0.28 };
const NEAR = 500;
const between = (v, low, high) => Math.max(low, Math.min(high, v));
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let things = [];
function shade(thing, box, resting) {
  const lx = between((box.left + box.width / 2) / innerWidth - LAMP.across, -0.58, 0.58).toFixed(2);
  const ly = resting ? '0.75' : between((box.top + box.height / 2) / innerHeight - LAMP.above, 0.2, 1.55).toFixed(2);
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
  if (waiting || still()) return;
  waiting = true;
  requestAnimationFrame(() => { waiting = false; all(); });
}
addEventListener('scroll', soon, { passive: true });
addEventListener('resize', () => { if (still()) all(); else soon(); });
