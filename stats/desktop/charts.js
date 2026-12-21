import { dot, gainClass, line, rule, svg, text, tickLabel, ticks } from '../shared/draw.js';
import { gain, html, scoreName, shortDate } from './ui.js';
const ROLLING = 10;
const MOST = 20;
export const showsAverage = (count) => count >= ROLLING;
const wideAs = (words) => [...words].reduce((sum, c) => sum + (c === '.' || c === ',' ? 3.5 : /[\d+−]/.test(c) ? 7.5 : 7), 0);
const LINE = 13;
function spaced(bars, slot) {
  const steps = [0, 4, 8, 12, 15, 19, 23, 27, 31];
  const reach = Math.ceil((Math.max(...bars.map((b) => b.wide)) + 2) / slot) - 1;
  if (reach < 1) return bars.map(() => 0);
  const place = (i, step) => bars[i].end + bars[i].way * step;
  const clash = (i, a, j, b) => bars[i].way === bars[j].way && (bars[i].wide + bars[j].wide) / 2 + 2 > slot * Math.abs(i - j) && Math.abs(place(i, a) - place(j, b)) < LINE + 1;
  const covers = (i, step) => [i - 1, i + 1].filter((j) => bars[j] && bars[j].way === bars[i].way && bars[i].wide / 2 > slot - bars[j].thick / 2 && (bars[j].end - place(i, step)) * bars[i].way > 2).length;
  let best = new Map(steps.map((s) => [s, { cost: s + 7 * covers(0, s), path: [s] }]));
  for (let i = 1; i < bars.length; i++) {
    const next = new Map();
    for (const s of steps) for (const [before, { cost, path }] of best) {
      if (clash(i, s, i - 1, before)) continue;
      const total = cost + s + 7 * covers(i, s);
      if (!next.has(s) || total < next.get(s).cost) next.set(s, { cost: total, path: [...path, s] });
    }
    best = next;
  }
  return [...best.values()].reduce((a, b) => (b.cost < a.cost ? b : a)).path;
}
export function trendChart({ points: all, changes, height = 280, counts = false, zero = '', fit = false }, w) {
  const say = counts ? (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1)) : gain;
  const tone = counts ? (v) => (v > 0 ? 'lost' : '') : (v) => gainClass(v);
  const average = showsAverage(all.length);
  const widest = Math.max(...all.map((p) => wideAs(say(p.value))));
  const end = all.at(-1);
  const scaleOf = (marks) => Math.max(...marks.map((v) => wideAs(counts ? String(v) : tickLabel(v)))) + 9;
  const avg = average ? say(end.rolling) : '';
  const least = (widest + 2) / 2;
  const over = (slot, gap) => Math.max(0, (widest - slot) / 2 - gap);
  const label = average ? Math.max(wideAs(avg), wideAs('Avg')) + 8 : 6, R = label + over(least, 5);
  const roughL = Math.max(30, scaleOf(ticks([0, ...all.map((p) => p.value)]))) + over(least, 6);
  const holds = Math.max(1, Math.floor((w - roughL - R) / least));
  const shown = fit ? Math.min(all.length, MOST, holds) : all.length;
  const points = all.slice(-shown), first = all.length - shown;
  const marks = ticks([0, ...(counts ? [4] : []), ...points.flatMap((p, i) => (average && first + i >= ROLLING - 1 ? [p.value, p.rolling] : [p.value]))]);
  const slots = Math.max(points.length, ROLLING);
  const bare = Math.max(22, scaleOf(marks)), L = bare + over(Math.max(least, (w - bare - R) / slots), 6);
  const full = Math.max(w, Math.ceil(L + R + slots * least));
  const slides = full > w;
  const slot = (full - L - R) / slots;
  const x = (i) => L + slot * (i + 0.5);
  const thick = Math.min(w < 420 ? 8 : 15, Math.max(w < 420 ? 8 : 9, slot * 0.5));
  const noted = changes.map((c) => ({ ...c, at: c.at - first })).filter((c) => c.at >= 0);
  const h = height, B = 26, twoLevels = slot < widest + 2;
  const room = LINE + 8 + (twoLevels ? 19 : 0);
  const rises = counts || points.some((p) => p.value > 0), falls = !counts && points.some((p) => p.value < 0);
  const under = (p) => counts && p.value === 0, hangs = points.some(under);
  const T = (noted.length ? 20 : 0) + (rises ? room : zero ? 20 : 8);
  const low = h - B - (falls || hangs ? room : 6);
  const top = counts ? Math.max(4, ...points.map((p) => p.value)) : rises ? Math.max(...points.map((p) => p.value), ...(average ? points.map((p, i) => (first + i >= ROLLING - 1 ? p.rolling : 0)) : [])) : 0;
  const bottom = falls ? Math.min(...points.map((p) => p.value)) : 0;
  const y = (v) => T + ((top - v) / (top - bottom || 1)) * (low - T);
  const bars = points.map((p, i) => ({ way: (p.value < 0 && !counts) || under(p) ? 1 : -1, end: y(p.value), wide: wideAs(say(p.value)), thick, i }));
  const steps = spaced(bars, slot);
  const number = (b, i) => (b.way > 0 ? b.end + 6 + steps[i] + LINE - 3 : b.end - 6 - steps[i]);
  const boxes = [...bars.map((b, i) => [x(i) - b.wide / 2, number(b, i) - LINE + 2, x(i) + b.wide / 2, number(b, i) + 2]), ...bars.map((b, i) => [x(i) - thick / 2, Math.min(y(0), b.end), x(i) + thick / 2, Math.max(y(0), b.end)])];
  const avgY = average ? Math.min(low, Math.max(T + 4, y(end.rolling))) : 0;
  if (average) boxes.push([full - label, avgY - 16, full, avgY + 18]);
  const nameWide = wideAs(zero) * 0.95;
  const most = full - R - nameWide, spot = (left, side) => ({ left, base: side < 0 ? y(0) - 7 : y(0) + 16 });
  const along = Array.from({ length: Math.max(0, Math.floor((most - L) / 4)) }, (_, i) => L + 4 * i);
  const spots = [spot(L, -1), spot(most, -1), spot(L, 1), spot(most, 1), ...along.map((left) => spot(left, -1)), ...along.map((left) => spot(left, 1))];
  const clear = (s) => boxes.every(([a, b, c, d]) => s.left + nameWide + 3 < a || s.left - 3 > c || s.base + 3 < b || s.base - 11 > d);
  const name = spots.find(clear) ?? { left: L, base: 10, far: true };
  const words = (c, i) => { const from = L + slot * c.at + 6, until = noted[i + 1] ? L + slot * noted[i + 1].at - 6 : full; return from + c.text.length * 6.6 <= until ? c.text : ''; };
  const every = slot >= 50 ? 1 : Math.ceil(50 / slot);
  const dated = (i) => (points.length - 1 - i) % every === 0;
  const missing = ROLLING - all.length;
  const scale = marks.filter((v) => v <= top + 1e-9 && v >= bottom - 1e-9).map((v) => html`<g class="scale">${text(bare - 9, y(v) + 4, counts ? String(v) : tickLabel(v), { at: 'end', kind: 'tick' })}</g>`);
  const drawn = svg(full, h, html`
    ${!slides && scale}
    ${marks.filter((v) => v && v <= top + 1e-9 && v >= bottom - 1e-9).map((v) => rule(L, y(v), full - R, y(v), 'grid'))}
    ${missing > 0 && html`${Array.from({ length: missing }, (_, k) => html`<rect class="slot" x="${x(points.length + k) - thick / 2}" y="${counts || (rises && !falls) ? T : y(0)}" width="${thick}" height="${counts || (rises && !falls) ? y(0) - T : low - y(0)}"/>`)}
      ${emptyWords((x(points.length) + x(slots - 1)) / 2, ((counts || (rises && !falls) ? T : low) + y(0)) / 2 - 4, missing)}`}
    ${noted.map((c, i) => {
      const cx = L + slot * c.at;
      return html`<g class="flag" tabindex="0" data-tip="${shortDate(c.date)}|${c.text}">${rule(cx, 0, cx, h - B, 'flagpole')}${text(cx + 6, 10, words(c, i), { kind: 'note' })}<rect x="${cx - 8}" y="0" width="${Math.max(24, words(c, i).length * 6.6 + 14)}" height="18" fill="transparent"/></g>`;
    })}
    ${points.map((p, i) => stick(x(i) - thick / 2, y(0), y(p.value), thick, `${tone(p.value) || 'even'} ${p === end ? 'latest' : ''}`, i, counts))}
    ${rule(L, y(0), full - R, y(0), 'zero')}
    ${average && html`<g class="rolling"><polyline class="trace average" points="${points.map((p, i) => [first + i, x(i), y(p.rolling)]).filter(([at]) => at >= ROLLING - 1).map(([, px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ')}"/>
      ${rule(x(points.length - 1), y(end.rolling), full - label + 3, y(end.rolling), 'average')}
      <text class="average-label" x="${full - label + 7}" y="${avgY - 3}"><tspan>Avg</tspan> <tspan x="${full - label + 7}" dy="14">${avg}</tspan></text></g>`}
    ${zero && html`<text class="tick zero-name lifted" x="${name.left}" y="${name.base}">${name.far ? `0 = ${zero}` : zero}</text>`}
    ${points.map((p, i) => html`<text class="bar-value lifted" data-of="${i}" style="--i:${i}" x="${x(i)}" y="${number(bars[i], i)}" text-anchor="middle">${say(p.value)}</text>`)}
    ${points.map((p, i) => html`${dated(i) && text(x(i), h - 6, shortDate(p.date), { at: 'middle', kind: 'tick date' })}
      <rect class="hit" tabindex="${p === end ? 0 : -1}" role="button" data-bar="${i}" data-do="go" data-to="#/rounds/${p.id}" data-tip="${say(p.value)}${p.unit ?? ''}|${shortDate(p.date)}, ${p.course}${p.about ? `, ${p.about}` : ''}${average && first + i >= ROLLING - 1 ? `|Average of the last ${ROLLING}: ${say(p.rolling)}` : ''}" x="${x(i) - slot / 2}" y="${noted.length ? 20 : 0}" width="${slot}" height="${h - B - (noted.length ? 20 : 0)}"/>`)}
  `, 'Strokes gained round by round', 'trend');
  const counted = html`<i class="shown" hidden data-shown="${shown}" data-of="${all.length}" style="--n:${points.length}"></i>`;
  if (!slides) return html`${counted}${drawn}`;
  return html`${counted}<div class="beside-scale" style="--scale:${bare}px"><div class="still" aria-hidden="true">${svg(bare, h, scale, '', 'trend-scale')}</div><div class="slides" tabindex="0" role="group" aria-label="Slides sideways to the earlier rounds">${drawn}</div></div>`;
}
const emptyWords = (x, y, missing) => html`<text class="tick lifted" text-anchor="middle" x="${x}" y="${y}"><tspan>${missing} more full ${missing === 1 ? 'round' : 'rounds'}</tspan> <tspan x="${x}" dy="17">to fill this</tspan></text>`;
const stick = (x, zero, y, width, kind, i, counts) => html`<rect class="bar-back" data-of="${i}" x="${x}" y="${Math.min(zero, y)}" width="${width}" height="${Math.abs(y - zero)}"/><rect class="stick ${kind}" data-of="${i}" style="--i:${i}" data-grow="${y < zero || counts ? 'up' : 'down'}" x="${x}" y="${Math.min(zero, y)}" width="${width}" height="${Math.max(1.5, Math.abs(y - zero))}"/>`;
const bigAs = (words, size) => [...words].reduce((sum, c) => sum + (c === '.' ? 0.26 : /\d/.test(c) ? 0.6 : 0.62), 0) * size;
const touch = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
function beside([x, y], words, size, { line: path, zero, taken, inside, up }) {
  const wide = bigAs(words, size), tall = size * 0.74;
  let best = null;
  for (const far of [10, 18, 28, 40, 54]) for (const [across, down] of [[0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1], [1, 0], [-1, 0]]) {
    const cx = x + across * (wide / 2 + (down ? far * 0.4 : far)), cy = y + down * (tall / 2 + far);
    const box = [cx - wide / 2 - 3, cy - tall / 2 - 5, cx + wide / 2 + 3, cy + tall / 2 + 5];
    if (box[0] < inside[0] || box[1] < inside[1] || box[2] > inside[2] || box[3] > inside[3]) continue;
    const on = path.filter(([px, py]) => px > box[0] && px < box[2] && py > box[1] && py < box[3]).length;
    const cost = far + on * 14 + taken.filter((t) => touch(box, t)).length * 1000 + (down === (up ? -1 : 1) ? 0 : down ? 9 : 5) + (across ? 4 : 0) + (zero > box[1] && zero < box[3] ? 26 : 0);
    if (!best || cost < best.cost) best = { cost, box, x: cx, y: cy + tall / 2 };
  }
  return best ?? { box: [x, y, x, y], x, y: y - 12 };
}
export function storyChart({ holes }, w) {
  const size = w < 600 ? 20 : 23, last = holes.at(-1), total = gain(last.total);
  const L = w < 600 ? 34 : 46, R = Math.ceil(bigAs(total, size)) + 20, T = 30;
  const step = (w - L - R) / holes.length, close = step < 26;
  const h = close ? 300 : 360, B = close ? 34 : 66;
  const x = (i) => L + step * (i + 1);
  const marks = ticks([0, ...holes.map((p) => p.total)]);
  const y = (v) => T + ((marks.at(-1) - v) / (marks.at(-1) - marks[0])) * (h - T - B);
  const path = [[L, y(0)], ...holes.map((p, i) => [x(i), y(p.total)])];
  const area = `${L},${y(0)} ${path.map(([px, py]) => `${px},${py}`).join(' ')} ${x(holes.length - 1)},${y(0)}`;
  const best = holes.reduce((a, b) => (b.gained > a.gained ? b : a)), worst = holes.reduce((a, b) => (b.gained < a.gained ? b : a));
  const along = path.slice(1).flatMap(([bx, by], i) => { const [ax, ay] = path[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4); return Array.from({ length: n }, (_, k) => [ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]); });
  const endX = x(holes.length - 1) + 14, endY = y(last.total) + size * 0.35;
  const taken = [[endX - 4, endY - size, w, endY + 6]], numbers = [];
  for (const p of best === worst ? [best] : [best, worst]) {
    const i = holes.indexOf(p);
    if (i === holes.length - 1) continue;
    const at = beside([x(i), y(p.total)], gain(p.gained), size, { line: along, zero: y(0), taken, inside: [L + 2, 2, w, h - B + 6], up: p === best });
    taken.push(at.box);
    numbers.push(text(at.x, at.y, gain(p.gained), { at: 'middle', kind: 'value lifted' }));
  }
  const kind = (p) => (p === best ? 'gained' : p === worst ? 'lost' : 'trace');
  return svg(w, h, html`
    <clipPath id="over"><rect x="0" y="0" width="${w}" height="${y(0)}"/></clipPath><clipPath id="under"><rect x="0" y="${y(0)}" width="${w}" height="${h}"/></clipPath>
    ${marks.map((v) => html`${rule(L, y(v), w - R, y(v), v === 0 ? 'axis' : 'grid')}${text(L - 8, y(v) + 4, tickLabel(v), { at: 'end', kind: 'tick' })}`)}
    <polygon class="wash gained" points="${area}" clip-path="url(#over)" data-fade/><polygon class="wash lost" points="${area}" clip-path="url(#under)" data-fade/>
    ${line(path)}
    ${holes.map((p, i) => html`<g style="--i:${i}">${dot(x(i), y(p.total), `hole ${kind(p)}`, p === best || p === worst ? 4.5 : close ? 2 : 3)}</g>
      ${(!close || i === 0 || (i + 1) % 3 === 0) && text(x(i), h - B + 24, p.hole, { at: 'middle', kind: 'tick' })}
      ${!close && storyMark(x(i), h - B + 48, p)}`)}
    ${numbers}
    ${text(endX, endY, total, { kind: 'value' })}
    ${text(L - 8, h - B + 24, 'Hole', { at: 'end', kind: 'tick' })}${!close && text(L - 8, h - B + 52, 'Score', { at: 'end', kind: 'tick' })}
    ${holes.map((p, i) => html`<rect class="hit" tabindex="0" role="button" data-do="peek" data-n="${p.peek}" data-tip="${gain(p.gained)} on hole ${p.hole}|${p.score === null ? 'Conceded' : `${scoreName(p.score, p.par)}, ${p.score} on a par ${p.par}`}|${gain(p.total)} for the round so far" x="${x(i) - step / 2}" y="${T}" width="${step}" height="${h - T}"/>`)}
  `, 'Strokes gained building up hole by hole', 'story');
}
function storyMark(x, y, { score, par }) {
  const d = score === null ? 0 : score - par;
  const ring = (r) => (d < 0 ? html`<circle class="ring under" cx="${x}" cy="${y}" r="${r}"/>` : html`<rect class="ring over" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" rx="2"/>`);
  return html`${d !== 0 && ring(10)}${Math.abs(d) >= 2 && ring(13)}${text(x, y + 4.5, score ?? '–', { at: 'middle', kind: 'small' })}`;
}
const STEP_WORDS = { offTheTee: ['Off the tee', 72, 'Off the', 'tee'], approach: ['Approach', 66, 'Approach'], aroundTheGreen: ['Around the green', 116, 'Around', 'the green'], putting: ['Putting', 52, 'Putting'] };
export function breakdownChart({ tour, steps, yours, whole, start = 'Tour' }, w) {
  const even = w / (steps.length + 2), close = even < 100, oneLine = even >= 150;
  const edge = close ? even * 0.88 : even, slot = (w - 2 * edge) / steps.length;
  const thick = close ? Math.min(60, Math.max(36, even * 0.69)) : Math.min(120, slot * 0.69);
  const size = close ? 17 : w > 900 ? 33 : 26, end = w > 900 ? 50 : 38, h = 360;
  let at = tour;
  const levels = [{ name: start, from: tour, to: tour, end: true }, ...steps.map((s) => ({ ...s, from: at, to: (at += s.cost) })), { name: 'You', from: yours, to: yours, end: true }];
  const all = levels.flatMap((l) => [l.from, l.to]);
  const under = close && steps[0].cost > 0;
  const T = end * 0.74 + 22, foot = oneLine ? 34 : 62, apart = close ? 16 : 19, B = foot + (close ? end * 0.74 + 24 : 14);
  const low = Math.min(...all), high = Math.max(...all);
  const y = (v) => T + ((high - v) / (high - low || 1)) * (h - T - B);
  const middle = (i) => (!i ? edge / 2 : i > steps.length ? w - edge / 2 : edge + slot * (i - 0.5));
  const tops = (l) => [y(Math.max(l.from, l.to)), Math.max(y(Math.max(l.from, l.to)) + 2, y(Math.min(l.from, l.to)))];
  const taken = [], words = [];
  const put = (i, say, big, places, kind) => {
    const wide = bigAs(say, big), tall = big * 0.74;
    const [x, base] = places.map(([px, py]) => [Math.max(wide / 2, Math.min(w - wide / 2, px)), py]).find(([px, py]) => !taken.some((t) => touch([px - wide / 2 - 1, py - tall, px + wide / 2 + 1, py + 2], t))) ?? places[0];
    taken.push([x - wide / 2 - 1, base - tall, x + wide / 2 + 1, base + 2]);
    words.push(html`<g style="--i:${i}">${text(x, base, say, { at: 'middle', kind })}</g>`);
  };
  levels.forEach((l, i) => l.end && put(i, i && whole ? String(Math.round(l.to)) : l.to.toFixed(1), end, [[middle(i), !i && under ? y(l.to) + 14 + end * 0.74 : y(l.to) - 14]], 'big'));
  levels.forEach((l, i) => { if (l.end) return; const [top, bottom] = tops(l); put(i, gain(-l.cost), size, [[middle(i), top - 11], [middle(i), bottom + 11 + size * 0.74]], 'value'); });
  const name = (l, i) => {
    const first = h - foot + 24;
    if (l.end) return (close ? l.name.split(' ') : [l.name]).map((word, n) => text(close && !i ? 0 : middle(i), first + n * apart - (close ? 2 : 0), word, { at: close && !i ? 'start' : 'middle', kind: 'name end' }));
    const [inFull, wide, ...lines] = STEP_WORDS[l.category];
    if (oneLine) return html`<circle class="part-dot ${l.category}" cx="${middle(i) - wide / 2 - 5}" cy="${first - 5}" r="4"/>${text(middle(i) + 8, first, inFull, { at: 'middle', kind: 'name' })}`;
    return html`<circle class="part-dot ${l.category}" cx="${middle(i)}" cy="${h - 4}" r="4"/>${lines.map((line_, n) => text(middle(i), first + n * apart - 8, line_, { at: 'middle', kind: 'name' }))}`;
  };
  return svg(w, h, html`
    ${levels.slice(0, -1).map((l, i) => html`<g style="--i:${i}">${rule(middle(i) + thick / 2, y(l.to), middle(i + 1) - thick / 2, y(l.to), 'axis')}</g>`)}
    ${levels.map((l, i) => {
      if (l.end) return html`<g style="--i:${i}"><rect class="level" x="${middle(i) - thick / 2}" y="${y(l.to) - 3}" width="${thick}" height="6"/></g>`;
      const [top, bottom] = tops(l);
      return html`<rect class="step ${l.cost > 0 ? 'lost' : 'gained'}" style="--i:${i}" data-grow="${l.cost > 0 ? 'up' : 'down'}" x="${middle(i) - thick / 2}" y="${top}" width="${thick}" height="${bottom - top}"/>`;
    })}
    ${words}${levels.map(name)}
    ${levels.map((l, i) => !l.end && html`<rect class="hit" tabindex="0" role="button" data-do="peek" data-n="${l.peek}" data-tip="${gain(-l.cost)}|${l.label}" x="${middle(i) - slot / 2}" y="${T - 20}" width="${slot}" height="${h - T}"/>`)}
  `, "From the Tour's expected score to yours", `breakdown${close ? ' close' : ''}`);
}
export function indexChart({ points }, w) {
  const h = w < 640 ? 230 : 320, L = 50, R = 64, T = 20, B = 30;
  const marks = ticks(points.map((p) => p.index));
  if (marks.length === 1) marks.push(marks[0] + 1);
  const y = (v) => T + ((v - marks[0]) / (marks.at(-1) - marks[0])) * (h - T - B);
  const x = (i) => L + (points.length === 1 ? 0 : (i / (points.length - 1)) * (w - L - R));
  const written = (v) => `${v < 0 ? '+' : ''}${Math.abs(v).toFixed(1)}`;
  const last = points.at(-1), every = Math.ceil(points.length / Math.max(3, Math.floor(w / 110)));
  return svg(w, h, html`
    ${marks.map((v) => html`${rule(L, y(v), w - R, y(v), v === 0 ? 'axis' : 'grid')}${text(L - 8, y(v) + 4, written(v), { at: 'end', kind: 'tick' })}`)}
    ${line(points.map((p, i) => [x(i), y(p.index)]))}
    ${points.map((p, i) => html`${dot(x(i), y(p.index), 'trace', 3.5)}${i % every === 0 && text(x(i), h - 8, shortDate(p.date), { at: 'middle', kind: 'tick' })}<circle class="hit" tabindex="0" cx="${x(i)}" cy="${y(p.index)}" r="14" data-tip="${written(p.index)}|After ${shortDate(p.date)}"/>`)}
    ${text(x(points.length - 1) + 12, y(last.index) + 5, written(last.index), { kind: 'value' })}
  `, 'Your estimated index over time', 'index');
}
export function sparkline(values) {
  if (values.length < 3) return html`<small class="spark-note">${values.length === 1 ? '1 round so far' : `${values.length} rounds so far`}</small>`;
  const high = Math.max(0, ...values), low = Math.min(0, ...values), span = Math.max(0.5, high - low);
  const x = (i) => (i / (values.length - 1)) * 100, y = (v) => 6 + ((high - v) / span) * 32;
  return html`<span class="spark" aria-hidden="true"><svg viewBox="0 0 100 44" preserveAspectRatio="none"><line class="zero" x1="0" x2="100" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/><polyline class="trace" points="${values.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(1)}`).join(' ')}"/></svg>
    ${values.map((v, i) => (v > 0 || i === values.length - 1) && html`<i class="${v > 0 ? 'gained' : ''} ${i === values.length - 1 ? 'latest' : ''}" style="left:${x(i).toFixed(2)}%;top:${y(v).toFixed(1)}px"></i>`)}</span>`;
}
export function miniStory(holes, w = 150, h = 34) {
  const totals = [0, ...holes.map((p) => p.total)];
  const low = Math.min(...totals), high = Math.max(...totals), span = high - low || 1;
  const y = (v) => 4 + ((high - v) / span) * (h - 8);
  const x = (i) => 3 + (i / (totals.length - 1 || 1)) * (w - 8);
  return html`<svg class="drawing small-story" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" aria-hidden="true">${rule(0, y(0), w, y(0), 'zero')}<polyline class="trace" points="${totals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/></svg>`;
}
export function resultsChart({ results, target }, w) {
  const h = w < 640 ? 150 : 220, L = 4, R = 64, T = 16, B = 16;
  const all = [target, ...results.map((r) => r.result)], low = Math.min(...all) - 1, high = Math.max(...all) + 1;
  const y = (v) => T + ((high - v) / (high - low)) * (h - T - B);
  const x = (i) => L + 8 + (results.length === 1 ? 0 : (i / (results.length - 1)) * (w - L - R - 16));
  return svg(w, h, html`
    ${rule(L, y(target), w - R, y(target), 'target')}${text(w - R + 6, y(target) + 4, `Goal ${target}`, { kind: 'tick' })}
    ${results.length > 1 && line(results.map((r, i) => [x(i), y(r.result)]))}
    ${results.map((r, i) => html`${dot(x(i), y(r.result), 'trace', 5)}<circle class="hit" tabindex="0" cx="${x(i)}" cy="${y(r.result)}" r="14" data-tip="${r.result}|${shortDate(r.date)}"/>`)}
  `, 'Your results for this drill', 'results');
}
