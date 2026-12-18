import { CATEGORIES } from '../engine/index.js';
import { roundStory } from '../engine/stats.js';
import { CARD, pictureOf, roundCard as drawCard } from '../shared/draw.js';
import { longDate } from './ui.js';
export { CARD };
export const roundCard = (entry, level) => drawCard({
  round: entry.round,
  result: entry.result,
  story: roundStory(entry),
  categories: Object.entries(CATEGORIES),
  date: longDate(entry.round.date).replace(/^\w+, /, ''),
  level,
});
export async function savePicture(svg, name) {
  const png = await pictureOf(svg);
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(png), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return png.size;
}
