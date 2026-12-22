import { html } from '../shared/html.js';
import { shortDate } from '../desktop/ui.js';
import { issuesPage, movedTo } from '../logger/words.js';
export function phoneApp(where = document.baseURI) {
  const moved = movedTo(new URL(where));
  if (moved) return { href: `https://${moved.app}/logger/`, words: moved.app };
  const { href, host, pathname } = new URL('../', where);
  return { href: `${href}logger/`, words: `${host}${pathname}`.replace(/\/$/, '') };
}
export const WORDS = {
  fault: `Reload the page. If this comes back, take a screenshot and report it at ${issuesPage()}. Your rounds are safe.`,
  orAskForMore: '',
  moreLore: 'More get added over time.',
  firstRound: 'Bring in the file your phone exports.',
  indexFrom: (date) => `Typed in for ${shortDate(date)}`,
  indexLike: 'Type it like 14.2, or +1.3 for a plus handicap.',
  indexExample: '14.2',
  indexNote: "The official number comes from your golf association (GHIN in the US), which also adjusts for the day's conditions. It's only used here to cap bad holes the way the rules do, and it stays in this browser.",
  addRating: (one) => html`Add ${one ? 'it' : 'them'} on your phone, under Courses, then export again`,
};
