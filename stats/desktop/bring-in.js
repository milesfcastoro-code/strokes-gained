import { scoreRound } from '../engine/index.js';
import { readExport } from '../logger/backup.js';
import { isId } from '../shared/ids.js';
export function whatsNew(text, kept) {
  const found = readExport(text, { drafts: [], rounds: kept.rounds, courses: kept.courses });
  for (const round of found.rounds) {
    if (!isId('round', round.id)) throw new Error('That is not a valid round ID.');
    try {
      scoreRound(round);
    } catch (error) {
      throw new Error(`The round at ${round.course || 'an unnamed course'} on ${round.date} can't be brought in. ${error.message} Nothing was changed.`);
    }
  }
  for (const course of found.courses) if (!isId('course', course.id)) throw new Error('That is not a valid course ID.');
  return found;
}
export const broughtIn = ({ rounds, courses, clashes, clashed }) => ({
  added: [...new Map(rounds.map((r) => [r.id, { id: r.id, course: r.course, date: r.date }])).values()],
  courses: new Set(courses.map((c) => c.id)).size,
  clashes,
  clashed,
});
