import { html } from './ui.js';
const icon = (paths) => html`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const arrow = (d) => html`<svg class="icon arrow" viewBox="0 0 14 10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
export const icons = {
  home: icon(html`<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>`),
  rounds: icon(html`<path d="M7 21V3l11 4.5L7 12"/><path d="M4 21h8"/>`),
  stats: icon(html`<path d="M4 20h16"/><path d="M7 20v-7M12 20V5M17 20v-10"/>`),
  trends: icon(html`<path d="m4 16 5-5 4 3 7-8"/><path d="M15 6h5v5"/>`),
  training: icon(html`<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>`),
  handicap: icon(html`<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 9.5h4M10.5 7.5v4M9 16.5l6-9"/>`),
  courses: icon(html`<path d="M4 6.5 9 4l6 2.5L20 4v13.5L15 20l-6-2.5L4 20z"/><path d="M9 4v13.5M15 6.5V20"/>`),
  lore: icon(html`<path d="M4 5.5c2.7-1.2 5.4-1.2 8 .8 2.6-2 5.3-2 8-.8V19c-2.7-1.2-5.4-1.2-8 .8-2.6-2-5.3-2-8-.8z"/><path d="M12 6.3v13.5"/>`),
  bag: icon(html`<path d="M7.5 9h9l-1.2 11.5H8.7z"/><path d="M10 9V3.5M13 9V5M15.5 9l1.5-5"/><path d="M8 13.5h8"/>`),
  sun: icon(html`<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>`),
  moon: icon(html`<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>`),
  mark: html`<svg class="mark" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6.5" class="mark-tile"/><path d="M9.5 18.5V5.5l7.5 3.4-7.5 3.4" class="mark-flag" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`,
  add: icon(html`<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 20h16"/>`),
  close: icon(html`<path d="m6 6 12 12M18 6 6 18"/>`),
  back: arrow('M13 5H2M6 1 2 5l4 4'),
  plus: icon(html`<path d="M12 5v14M5 12h14"/>`),
  go: arrow('M1 5h11M8 1l4 4-4 4'),
  away: arrow('M4 9l6-6M5.5 3H10v4.5'),
  save: icon(html`<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 20h14"/>`),
};
const FRAME = (body, ground = 'turf') => html`<svg class="drill-art" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="320" height="180" class="${ground}"/>${body}</svg>`;
const ball = (x, y, r = 6) => html`<circle cx="${x}" cy="${y}" r="${r}" class="ball"/>`;
const hole = (x, y) => html`<ellipse cx="${x}" cy="${y}" rx="11" ry="11" class="cup"/>`;
const tee = (x, y) => html`<circle cx="${x}" cy="${y}" r="3.6" class="tee"/>`;
const roll = (d) => html`<path d="${d}" class="roll"/>`;
const label = (x, y, words, at = 'middle', kind = '') => html`<text x="${x}" y="${y}" text-anchor="${at}" class="${kind}">${words}</text>`;
const flag = (x, y) => html`<g class="pin"><path d="M${x} ${y}v-34"/><path class="cloth" d="M${x} ${y - 34}l17 5.5-17 5.5z"/></g>`;
export const drillArt = {
  gates: () => FRAME(html`${roll('M36 90H268')}${hole(280, 90)}${ball(36, 90)}${tee(92, 78)}${tee(92, 102)}${label(92, 64, 'gate')}${label(158, 126, '10 feet')}<path d="M36 138H280" class="measure"/><path d="M36 133v10M280 133v10" class="measure"/>`),
  readAndRoll: () => FRAME(html`<path d="M-10 60C80 20 240 20 330 70M-10 110C90 70 230 70 330 120M-10 160C100 125 220 125 330 168" class="slope"/>${roll('M60 56Q118 44 151 84')}${roll('M258 50Q205 38 169 84')}${roll('M256 130Q206 124 170 96')}${roll('M64 132Q112 118 150 97')}${roll('M160 150V104')}${[[60, 56], [64, 132], [160, 152], [256, 130], [258, 50]].map(([x, y]) => ball(x, y))}${hole(160, 90)}`),
  shortClock: () => FRAME(html`<circle cx="160" cy="90" r="56" class="measure"/>${hole(160, 90)}${[[160, 34], [216, 90], [160, 146], [104, 90]].map(([x, y]) => ball(x, y))}${roll('M160 42V78')}${roll('M208 90H172')}${roll('M160 138V102')}${roll('M112 90H148')}${label(236, 40, '4 feet')}`),
  ladder: () => FRAME(html`<path d="M262 50v80a40 40 0 0 0 0-80z" class="zone"/>${hole(262, 90)}${[[30, '50'], [86, '40'], [142, '30'], [198, '20']].map(([x, feet]) => html`${ball(x, 90)}${label(x, 120, `${feet} ft`)}`)}${roll('M36 90H250')}${label(310, 152, '3 ft past', 'end')}`),
  nineHoles: () => FRAME(html`${[[40, 132], [96, 60], [150, 130], [196, 52], [262, 120]].map(([x, y], i, all) => html`${i && html`<path d="M${all[i - 1][0]} ${all[i - 1][1]}L${x} ${y}" class="roll"/>`}${hole(x, y)}${flag(x, y)}`)}${ball(62, 104)}`),
  wedgeLadder: () => FRAME(html`<path d="M28 168 160 6l132 162z" class="cone"/>${[[150, 50], [126, 60], [102, 70], [78, 80], [56, 90]].map(([y, yards], i) => html`<ellipse cx="160" cy="${y - 10}" rx="${34 - i * 4}" ry="${9 - i}" class="zone"/>${label(212 - i * 4, y - 6, yards)}`)}${ball(160, 160)}`, 'range'),
  pattern: () => FRAME(html`${flag(160, 78)}<ellipse cx="150" cy="84" rx="84" ry="34" class="zone"/><ellipse cx="142" cy="88" rx="46" ry="19" class="zone"/>${[[118, 80], [132, 96], [150, 84], [166, 92], [124, 100], [142, 72], [98, 92], [182, 80], [154, 104], [206, 98]].map(([x, y]) => ball(x, y, 3.6))}${label(160, 152, 'Aim the whole circle, not the best ball', 'middle', 'long')}`, 'range'),
  randomNine: () => FRAME(html`${[[58, 64], [160, 44], [262, 64], [98, 122], [222, 122]].map(([x, y], i) => html`<ellipse cx="${x}" cy="${y}" rx="26" ry="10" class="zone"/>${flag(x, y)}${label(x, y + 24, ['7-iron', '4-iron', '9-iron', 'PW', '6-iron'][i])}`)}${ball(160, 168)}`, 'range'),
  corridor: () => FRAME(html`<path d="M112 180 140 14h40l28 166z" class="zone"/><path d="M112 180 140 14M208 180 180 14" class="stake"/>${label(236, 40, '30 yards')}${roll('M160 168Q172 90 158 46')}${roll('M160 168Q120 100 112 60')}${ball(158, 46, 4)}${ball(112, 60, 4)}${ball(160, 168)}`, 'range'),
  landingSpots: () => FRAME(html`${[[84, '10'], [124, '15'], [166, '20'], [212, '25'], [262, '30']].map(([x, yards]) => html`<ellipse cx="${x}" cy="118" rx="15" ry="7" class="zone"/>${label(x, 148, yards)}`)}<path d="M30 112Q98 0 166 114M30 112Q148-30 262 114" class="flight"/>${ball(30, 112)}${label(160, 170, 'Carry, in yards')}`, 'range'),
  fringe: () => FRAME(html`<path d="M-10 190C20 110 10 60 60-10H-10z" class="fringe"/>${hole(262, 90)}<circle cx="262" cy="90" r="34" class="measure"/>${[[34, 46], [28, 96], [22, 146]].map(([x, y]) => ball(x, y))}${roll('M40 47Q140 50 250 86')}${roll('M36 96H248')}${roll('M30 144Q140 140 250 96')}`),
  upAndDown: () => FRAME(html`<path d="M120 190C90 120 130 40 220 24s120 60 110 170z" class="zone"/>${flag(232, 104)}${hole(232, 104)}${[[50, 60], [40, 120], [84, 160], [120, 26]].map(([x, y]) => ball(x, y))}<path d="M50 60Q120 10 196 96" class="flight"/>`, 'range'),
  bunkerBox: () => FRAME(html`<path d="M24 120c10-40 80-50 104-20s10 70-40 70-72-20-64-50z" class="sand"/>${ball(76, 130)}<path d="M76 130Q140 10 220 92" class="flight"/>${flag(250, 96)}<ellipse cx="236" cy="100" rx="56" ry="22" class="zone"/>`, 'range'),
};
