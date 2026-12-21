const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const one = (selector, root = document) => root.querySelector(selector);
function make(kind, ...inside) {
  const element = document.createElement('div');
  element.className = kind;
  element.append(...inside.filter(Boolean));
  return element;
}
function drawn(kind, inside = '') {
  const element = document.createElement('i');
  element.className = kind;
  element.dataset.look = '';
  element.setAttribute('aria-hidden', 'true');
  element.innerHTML = inside;
  return element;
}
const FLAG = '<svg viewBox="0 0 12 13"><path d="M2.5 12.5V1l7.5 3.2-7.5 3.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const STAMP = '<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="15.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M13.5 26V8.5l9 3.9-9 4.1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const NAME = 'Strokes gained';
const tile = `<i class="o-tile">${FLAG}</i>`;
function pickUp(thing, { put = 'place', i = 0, drift = 0, up = true } = {}) {
  const place = make('o-lift');
  thing.before(place);
  place.append(thing);
  place.dataset.lift = drift;
  place.style.setProperty('--z', i + 1);
  thing.classList.add(...(up ? ['o-lean'] : []));
  thing.dataset.in = put;
  thing.style.setProperty('--i', i);
  return place;
}
const stage = (element, kind = '') => { if (element) { element.classList.add('o-stage', ...(kind ? [kind] : [])); } return element; };
function inBoxes(number) {
  const words = number.textContent;
  const said = document.createElement('span');
  said.className = 'unseen';
  said.textContent = words;
  const boxes = document.createElement('span');
  boxes.className = 'o-boxes';
  boxes.setAttribute('aria-hidden', 'true');
  for (const c of words) {
    const box = document.createElement('i');
    box.dataset.f = c;
    box.className = /\d/.test(c) ? '' : c === '.' || c === ',' ? 'o-point' : 'o-plus';
    boxes.append(box);
  }
  number.replaceChildren(said, boxes);
}
function keepTable(table) {
  for (const [what, role] of [['thead, tbody', 'rowgroup'], ['tr', 'row'], ['thead th, thead td', 'columnheader'], ['tbody th', 'rowheader'], ['td', 'cell']]) all(what, table).forEach((part) => part.hasAttribute('role') || part.setAttribute('role', role));
  table.setAttribute('role', 'table');
}
function sheet(piece) {
  piece.classList.add('o-sheet', 'o-lined', 'o-paper');
  all('.buckets td.n :is(.sg, .num), .form-row .sg', piece).forEach(inBoxes);
  all('table.stacks', piece).forEach(keepTable);
  piece.append(make('o-body', ...[...piece.children].filter((part) => part.tagName !== 'HEADER')));
  return pickUp(piece, { up: false, i: piece.matches('.card + .card') ? 1 : 0 });
}
function opens(piece) {
  piece.classList.add('o-ledger');
  all('.opens tbody tr', piece).forEach((row, i) => row.style.setProperty('--i', Math.min(i, 12)));
  all('.opens .diff, .opens.courses td.n', piece).forEach(inBoxes);
  one('table, .empty', piece).after(drawn('o-blank'));
  return sheet(piece);
}
function raised(piece) { sheet(piece); piece.classList.add('o-lean'); }
const closedBook = (words) => make('o-closed', drawn('o-first-leaf', STAMP), (() => { const cover = drawn('o-cover', `${tile}<span>${words}</span>`); return cover; })());
const pieces = {
  headline(piece) {
    const [left, right] = [one('.figure', piece), one('.trend', piece)];
    left.classList.add('o-page', 'left');
    right.classList.add('o-page', 'right');
    left.append(drawn('o-ribbon'), drawn('o-stamp', STAMP));
    const book = make('o-book', make('o-leaf', left, drawn('o-cover-art', `${tile}<span>${NAME}</span>`)), make('o-half', right));
    const lift = make('o-lift', book);
    lift.dataset.lift = 0;
    piece.append(lift);
  },
  parts(piece) {
    stage(piece, 'o-dealt');
    all('.tile', piece).forEach((part, i) => { part.classList.add('o-card', 'o-paper'); pickUp(part, { put: 'deal', i, drift: 0.03 }); });
  },
  leaks(piece) {
    piece.classList.add('o-sheet', 'o-ledger', 'o-paper');
    all('.leak', piece).forEach((row, i) => row.style.setProperty('--i', i));
    all('.leak .num .sg', piece).forEach(inBoxes);
    pickUp(piece);
  },
  findings(piece) { piece.classList.add('o-sheet', 'o-paper'); pickUp(piece, { i: 1 }); },
  practice(piece) { piece.classList.add('o-ticket'); pickUp(piece); },
  pars(piece) { piece.classList.add('o-keylined', 'o-paper'); pickUp(piece, { i: 1 }); },
  'last-round'(piece) {
    const link = one('.latest', piece);
    const [mine, where, gained, story] = [one('.mine', link), one('.where', link), one('.gained-all', link), one('svg', link)];
    link.replaceChildren(make('o-panel a', one('header', piece), mine, where), make('o-panel b', gained, story));
    piece.classList.add('o-scorecard');
    pickUp(piece, { i: 2 });
  },
  rounds(piece) {
    piece.classList.add('o-sheet', 'o-ledger', 'o-paper');
    all('td .sg', piece).forEach(inBoxes);
    all('tbody tr', piece).forEach((row, i) => row.style.setProperty('--i', Math.min(i, 12)));
    all('table', piece).forEach(keepTable);
    pickUp(piece, { up: false });
  },
  missing(piece) { piece.classList.add('o-slip', 'o-paper'); stage(pickUp(piece, { up: false }), 'o-slip-place'); },
  round(piece) {
    const [score, gained] = all('.big', piece);
    piece.replaceChildren(make('o-panel a', one('.which', piece), score), make('o-panel b', one('.against', piece), gained));
    piece.classList.add('o-scorecard', 'o-open');
    stage(pickUp(piece, { up: false }));
  },
  story(piece) { piece.classList.add('o-sheet', 'o-paper'); pickUp(piece, { up: false }); },
  breakdown(piece) { piece.classList.add('o-sheet', 'o-paper'); pickUp(piece, { up: false }); },
  shots(piece) {
    piece.classList.add('o-sheet', 'o-paper');
    all('.shotrow > .sg, .shotrow > span:first-child .sg', piece).forEach(inBoxes);
    pickUp(piece, { up: false });
  },
  picture(piece) {
    const foot = make('o-print-foot', one('header', piece), one('.cardview > div', piece));
    one('.cardview', piece).replaceWith(make('o-print o-paper', one('.roundcard', piece)), foot);
    piece.classList.add('o-printed');
    pickUp(piece, { i: 1, up: false });
  },
  scorecard(piece) {
    const nines = all('.scorecard', piece).map((nine) => { nine.style.setProperty('--holes', nine.rows[0].cells.length - 2); return make('o-nine', nine); }), foot = one('.parline', piece);
    const panels = nines.map((nine, i) => make(`o-panel ${nines.length > 1 ? 'ab'[i] : 'alone'}`, i === 0 && one('header', piece), nine, i === nines.length - 1 && foot));
    piece.replaceChildren(...panels);
    piece.classList.add('o-scorecard', 'o-open', 'o-down');
    pickUp(piece, { up: false });
  },
  tidbit(piece) {
    piece.classList.add('o-slip', 'o-paper');
    stage(pickUp(piece, { put: 'under' }), 'o-slip-place');
  },
  tabs(piece) {
    const key = one('.early-key', piece), names = make('o-names', ...all('a', piece));
    piece.replaceChildren(...[names, key].filter(Boolean));
    piece.classList.add('o-tabs', 'o-paper');
    piece.dataset.lift = 0;
  },
  figures(piece) {
    piece.classList.add('o-strip', 'o-paper', ...(piece.children.length % 2 ? ['o-odd'] : []));
    stage(pickUp(piece, { up: false }), 'o-strip-place');
  },
  table: sheet, grid: sheet, misses: sheet, split: sheet, 'more-worth': sheet, results: sheet, chart: sheet, compound: sheet, pros: sheet, nothing: sheet, form: sheet, changes: sheet,
  origins(piece) { piece.classList.add('o-ledger'); sheet(piece); },
  intro(piece) { piece.classList.add('o-slip', 'o-paper'); stage(pickUp(piece, { up: false }), 'o-slip-place'); },
  steps(piece) { piece.classList.add('o-slip'); sheet(piece); },
  train(piece) { piece.classList.add('o-ticket', 'o-train'); pickUp(piece, { i: 1 }); },
  'par-columns'(piece) { piece.classList.add('o-keylined', 'o-pars'); sheet(piece); },
  leak(piece) {
    const [which, name, cost, ...rest] = piece.children;
    piece.replaceChildren(...(cost ? [[which], [name, cost], rest] : [[which]]).map((parts) => make('o-stub', ...parts)));
    piece.classList.add('o-ticket');
    pickUp(piece, { i: [...piece.parentElement.children].indexOf(piece) });
  },
  week(piece) { all('.for .sg', piece).forEach(inBoxes); sheet(piece); },
  gear(piece) { piece.classList.add('o-slip', 'o-paper'); stage(pickUp(piece, { up: false }), 'o-slip-place'); },
  drills(piece) { all('.drill', piece).forEach((card, i) => { card.classList.add('o-drill', 'o-paper'); stage(pickUp(card, { put: 'deal', i: i % 4 })); }); },
  how(piece) {
    piece.classList.add('o-leaf-page', 'o-paper');
    all('.costing .sg', piece).forEach(inBoxes);
    const place = pickUp(piece, { up: false, i: 1 }), under = drawn('o-under');
    under.dataset.in = 'place';
    place.prepend(under);
  },
  goal: sheet, 'on-course': sheet,
  unrated(piece) { piece.classList.add('o-slip', 'o-paper', 'o-warning'); stage(pickUp(piece, { up: false }), 'o-slip-place'); },
  index: sheet, official: sheet,
  differentials: opens,
  find: sheet,
  courses: opens,
  course(piece) {
    const cards = one('.scorecards', piece), nines = all('.scorecard', piece).map((nine) => { nine.style.setProperty('--holes', nine.rows[0].cells.length - 1); return make('o-nine', nine); });
    const parts = [...piece.children], at = cards ? parts.indexOf(cards) : parts.length, above = parts.slice(0, at), below = parts.slice(at + 1);
    piece.replaceChildren(...(nines.length > 1 ? [make('o-panel a', ...above, nines[0]), make('o-panel b', nines[1], ...below)] : [make('o-panel alone', ...above, ...nines, ...below)]));
    piece.classList.add('o-scorecard', 'o-open', 'o-down');
    stage(pickUp(piece, { up: false }));
  },
  'from-google': sheet, 'from-paper': sheet, kept: sheet,
  name(piece) {
    const book = make('o-closed', drawn('o-first-leaf', STAMP), make('o-cover', drawn('o-tile', FLAG), one('h1', piece)));
    piece.append(book);
    pickUp(book, { i: 1 });
    delete book.dataset.in;
  },
  'day-fact'(piece) { piece.classList.add('o-slip', 'o-paper', 'o-tucked'); pickUp(piece, { put: 'out' }); },
  question(piece) {
    piece.classList.add('o-bare');
    for (const option of all('.option', piece)) {
      const [, number, unit] = /^([\d.]+)(%| .+)?$/.exec(option.textContent) ?? [];
      if (!number) { option.classList.add('o-in-words'); option.parentElement.classList.add('o-words'); continue; }
      const said = document.createElement('span');
      said.className = 'unseen';
      said.textContent = option.textContent;
      const shown = drawn('o-answer', unit ? '<b></b><small></small>' : '<b></b>');
      shown.firstChild.textContent = number;
      if (unit) shown.lastChild.textContent = unit.trim();
      option.replaceChildren(said, shown);
    }
    all('.question', piece).forEach((card, i) => {
      all('.asks, .reveal', card).forEach((side) => side.classList.add('o-side', 'o-paper'));
      pickUp(card, { put: 'deal', i }).classList.add('o-turns');
    });
  },
  history(piece) {
    piece.classList.add('o-bare');
    const [head, weeks, facts, none] = ['header', '.weeks', '.week-facts', '.empty'].map((what) => one(what, piece));
    const beside = make('o-beside', head, weeks), cards = facts ?? make('', none), pips = facts?.children.length > 1 && drawn('o-pips', '<i></i>'.repeat(facts.children.length));
    if (facts) { facts.classList.add('o-turning'); all('.fact', facts).forEach((card) => card.classList.add('o-paper')); } else cards.className = 'o-sheet o-paper o-nothing';
    beside.dataset.in = 'place';
    cards.dataset.in = 'place';
    cards.style.setProperty('--i', 1);
    piece.append(make('o-leafing', beside, cards, pips));
  },
  wins(piece) { piece.classList.add('o-ledger'); sheet(piece); },
  worth: raised, yours: raised,
  seasons(piece) {
    piece.classList.add('o-bare');
    all('.seasons > li', piece).forEach((card, i) => { const face = make('o-season o-paper', ...card.childNodes); card.append(face); pickUp(face, { put: 'deal', i }); });
  },
  stories(piece) {
    piece.classList.add('o-bare');
    all('.tale', piece).forEach((page, i) => {
      page.classList.add('o-leaf-page', 'o-paper');
      const place = pickUp(page, { i }), sheetUnder = drawn('o-under');
      sheetUnder.dataset.in = 'place';
      sheetUnder.style.setProperty('--i', i);
      place.prepend(sheetUnder);
    });
  },
  welcome(piece) {
    const book = closedBook(NAME);
    const left = make('o-left');
    piece.before(left);
    left.append(book, piece);
    piece.classList.add('o-title-card', 'o-paper');
    pickUp(book, { i: 1 }).removeAttribute('data-in');
    delete book.dataset.in;
    pickUp(piece, { put: 'out' }).classList.add('o-title-place');
  },
  file(piece) {
    piece.classList.add('o-folder');
    const title = one('header', piece);
    title.classList.add('o-folder-tab');
    piece.prepend(drawn('o-folder-back'));
    pickUp(piece);
  },
  'phone-app'(piece) { piece.classList.add('o-sheet', 'o-paper'); pickUp(piece, { up: false }); },
  sources(piece) {
    const beside = Boolean(piece.closest('[data-row]'));
    piece.classList.add(beside ? 'o-sheet' : 'o-slip', 'o-paper');
    const place = pickUp(piece, { up: false, i: beside ? 1 : 0 });
    if (!beside) stage(place, 'o-slip-place');
  },
};
function hatching() {
  if (document.getElementById('o-hatch')) return;
  document.body.insertAdjacentHTML('beforeend', '<svg data-look aria-hidden="true" width="0" height="0" style="position:absolute"><defs><pattern id="o-hatch" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)"><line class="o-hatch-line" x1="2.5" y1="0" x2="2.5" y2="5"/></pattern></defs></svg>');
}
export function dress(name) {
  hatching();
  document.body.dataset.page = name || 'overview';
  all('[data-row]').forEach((row) => stage(row));
  for (const piece of all('[data-piece]')) pieces[piece.dataset.piece]?.(piece);
  for (const part of all('.o-stage')) all('[data-grow]', part).forEach((bar, i) => { if (!bar.closest('.leak, svg')) bar.style.setProperty('--i', Math.min(i, 14)); });
  for (const tabs of all('#bar ul, .o-names')) {
    const current = one('[aria-current]', tabs);
    if (current && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = Math.max(0, current.offsetLeft - tabs.offsetLeft - 24);
  }
  evenOut();
}
const SWITCHES = 'main .switch:not(.months), main .session-tabs';
function evenOut() {
  for (const row of all(SWITCHES)) {
    row.style.removeProperty('max-width');
    const items = [...row.children].filter((c) => c.matches('button, a, label'));
    const lines = () => { const tops = items.map((c) => Math.round(c.getBoundingClientRect().top)); return [...new Set(tops)].map((top) => tops.filter((t) => t === top).length); };
    const was = lines();
    if (items.length < 3 || was.length < 2 || was.at(-1) > 1) continue;
    const per = Math.ceil(items.length / was.length), style = getComputedStyle(row), gap = parseFloat(style.columnGap) || 0;
    const edges = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    let widest = 0;
    for (let i = 0; i + per <= items.length; i++) widest = Math.max(widest, items.slice(i, i + per).reduce((sum, c) => sum + c.getBoundingClientRect().width, gap * (per - 1)));
    row.style.maxWidth = `${Math.ceil(widest + edges + 1)}px`;
    if (lines().length !== was.length) row.style.removeProperty('max-width');
  }
  for (const caption of all('main figcaption small')) {
    const [first, second] = [...caption.children].filter((c) => c.matches('span'));
    if (first?.querySelector('.sep') && second) caption.classList.toggle('o-broken', Math.round(second.getBoundingClientRect().top) > Math.round(first.getBoundingClientRect().top));
  }
}
let evening = 0;
addEventListener('resize', () => { cancelAnimationFrame(evening); evening = requestAnimationFrame(evenOut); });
document.fonts?.ready.then(evenOut);
