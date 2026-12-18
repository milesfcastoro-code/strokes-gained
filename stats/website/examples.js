import { today } from '../desktop/ui.js';
import { memoryShelf, openKeep } from './keep.js';
function ago(days, now = new Date()) {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return today(date);
}
const dated = ({ daysAgo, ...item }) => ({ ...item, date: ago(daysAgo), savedAt: `${ago(daysAgo)}T20:00:00.000Z` });
export async function openExamples() {
  const { default: examples } = await import('./example-rounds.json', { with: { type: 'json' } });
  return openKeep({ shelf: memoryShelf({ rounds: examples.rounds.map(dated), courses: examples.courses, notes: examples.notes.map(dated) }) });
}
