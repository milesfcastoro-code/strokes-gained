import { CATEGORIES } from '../engine/index.js';
import { roundStory } from '../engine/stats.js';
import { CARD, colours, pictureOf, roundCard as drawCard } from '../shared/draw.js';
import { longDate } from './ui.js';
export { CARD };
const OWN = { band: '--picture-top', 'on-band': '--on-picture-top', 'on-band-2': '--on-picture-top-2', gained: '--picture-gained', lost: '--picture-lost', 'ink-2': '--picture-ink-2' };
function inks() {
  const style = getComputedStyle(document.documentElement), own = Object.entries(OWN).map(([name, from]) => [name, style.getPropertyValue(from).trim()]);
  return { ...colours(), ...Object.fromEntries(own.filter(([, colour]) => colour)) };
}
export const roundCard = (entry, level) => drawCard({
  round: entry.round,
  result: entry.result,
  story: roundStory(entry),
  categories: Object.entries(CATEGORIES),
  date: longDate(entry.round.date).replace(/^\w+, /, ''),
  level,
}, inks());
const LETTERING = ['font-family', 'font-weight', 'font-variation-settings', 'letter-spacing'];
const asData = (blob) => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });
async function fontsFor(families) {
  const rules = [...document.styleSheets].flatMap((sheet) => { try { return [...sheet.cssRules]; } catch { return []; } }).filter((rule) => rule instanceof CSSFontFaceRule);
  const faces = rules.map((rule) => ({ rule, family: rule.style.getPropertyValue('font-family').replace(/["']/g, '').trim(), file: rule.style.getPropertyValue('src').match(/url\(["']?([^"')]+)/)?.[1] })).filter(({ family, file }) => file && families.has(family));
  return Promise.all(faces.map(async ({ rule, family, file }) => {
    const response = await fetch(new URL(file, rule.parentStyleSheet.href ?? document.baseURI));
    if (!response.ok) throw new Error(`The lettering for the picture couldn't be read (${family}).`);
    return `@font-face { font-family: "${family}"; font-weight: ${rule.style.getPropertyValue('font-weight') || 'normal'}; src: url("${await asData(await response.blob())}"); }`;
  }));
}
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
export const pictureOfCard = async (svg) => pictureOf(await whole(svg));
export async function savePicture(svg, name) {
  const png = await pictureOfCard(svg);
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(png), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return png.size;
}
