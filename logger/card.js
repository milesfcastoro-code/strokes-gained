// The round card on the phone, in the site's new look: the site's colours and lettering, on the screen and in the
// picture that's saved. shared/draw.js draws it, as before, for the phone and the site alike; this file only gives it
// the colours, and makes the picture carry its fonts, as desktop/round-card.js does for the site. The phone never
// loads the site's files, so it keeps its own copy of what's needed here.

import { colours, pictureOf } from '../shared/draw.js';

// The site's colours for the card (desktop/looks/table/values.css, as the site maps them onto the card's names), apart from
// two picks of Miles's for the phone (21 December 2026): the bars in the phone's two greens (logger/look.css), and at night
// the phone's own near-black top. Lines that the site draws in ink at half strength are written as the colour they make on
// the paper, so every phone can read them.
const DAY = {
  ink: '#0b2a1f', 'ink-2': '#2f3f37', paper: '#f8f6ef', 'line-strong': '#819087', go: '#0b2a1f',
  gained: '#0b3628', lost: '#6d8377', 'gained-ink': '#0b2a1f', 'lost-ink': '#0b2a1f',
  'off-the-tee': '#1f6fd6', approach: '#c26f00', around: '#a4277a', putting: '#028f75',
  band: '#0b3628', 'on-band': '#eeede5', 'on-band-2': '#c3d0c8',
};
const NIGHT = {
  ink: '#eeede5', 'ink-2': '#a9aea4', paper: '#191d1a', 'line-strong': '#6e706b', go: '#eeede5',
  gained: '#72b894', lost: '#557a68', 'gained-ink': '#eeede5', 'lost-ink': '#eeede5',
  'off-the-tee': '#4f90f2', approach: '#d28829', around: '#cb599c', putting: '#25b699',
  band: '#0d1612', 'on-band': '#e8ecea', 'on-band-2': '#9fb0a7',
};

/** The card's colours for the mode the phone is in. */
export const cardColours = (page = globalThis.document) => ({ ...colours(page), ...(page?.documentElement.dataset.mode === 'dark' ? NIGHT : DAY) });

const LETTERING = ['font-family', 'font-weight', 'font-variation-settings', 'letter-spacing'];
const asData = (blob) => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });

/** The fonts this page has files for, out of the ones named, written so a picture can carry them. Read from the app's
 * own files, which the offline copy holds, so this works with no signal. */
async function fontsFor(families) {
  const rules = [...document.styleSheets].flatMap((sheet) => { try { return [...sheet.cssRules]; } catch { return []; } }).filter((rule) => rule instanceof CSSFontFaceRule);
  const faces = rules.map((rule) => ({ rule, family: rule.style.getPropertyValue('font-family').replace(/["']/g, '').trim(), file: rule.style.getPropertyValue('src').match(/url\(["']?([^"')]+)/)?.[1] })).filter(({ family, file }) => file && families.has(family));
  return Promise.all(faces.map(async ({ rule, family, file }) => {
    const response = await fetch(new URL(file, rule.parentStyleSheet.href ?? document.baseURI));
    if (!response.ok) throw new Error(`The lettering for the picture couldn't be read (${family}).`);
    return `@font-face { font-family: "${family}"; font-weight: ${rule.style.getPropertyValue('font-weight') || 'normal'}; src: url("${await asData(await response.blob())}"); }`;
  }));
}

/** The card as it looks on the screen, with nothing left for the screen to add: a picture can't see its styles or fonts. */
async function whole(svg) {
  const copy = svg.cloneNode(true), families = new Set();
  const there = [...copy.querySelectorAll('text, rect')];
  [...svg.querySelectorAll('text, rect')].forEach((mark, i) => {
    const style = getComputedStyle(mark);
    if (mark.tagName === 'rect') { for (const r of ['rx', 'ry']) if (style[r] && style[r] !== 'auto') there[i].setAttribute(r, parseFloat(style[r])); return; }
    there[i].setAttribute('style', LETTERING.map((name) => `${name}: ${style.getPropertyValue(name)}`).join('; '));
    families.add(style.fontFamily.split(',')[0].replace(/["']/g, '').trim());
  });
  const fonts = await fontsFor(families);
  if (fonts.length) {
    const sheet = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    sheet.textContent = fonts.join('\n');
    copy.prepend(sheet);
  }
  return copy;
}

/** The card on the screen as a PNG, with its lettering. */
export const pictureOfCard = async (svg) => pictureOf(await whole(svg));
