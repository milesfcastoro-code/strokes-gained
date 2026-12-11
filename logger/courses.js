// Saved courses on the phone: the par, yardage and shape of each hole from one set of tees (SPEC.md R12).
//
//   course = { id, version, course: 'Augusta', tees: 'Members', holes: [{ number, par, yards, straight }, ...] }
//
// straight is true, false, or missing if it hasn't been asked yet. A round keeps the yardages it was actually played
// from, so changing a course never changes a round.

/** The same course and tees give the same ID, however they're capitalised or spaced. Matches paper-entry/course.js. */
export function courseId(course, tees) {
  const slug = `${course} ${tees}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  return course.trim() && slug ? `course-${slug}` : null;
}

export const blankCourse = (course, tees) => ({ id: courseId(course, tees), version: 0, course: course.trim(), tees: tees.trim(), holes: [] });

/** Whether two courses say the same thing, so there's nothing new to save. */
export const sameHoles = (a, b) => JSON.stringify(a.holes) === JSON.stringify(b.holes);

/** The course with one hole set. Leave a detail out to keep what it had. */
export function withHole(course, number, details) {
  const known = course.holes.find((hole) => hole.number === number);
  const hole = { number, ...known };
  for (const key of ['par', 'yards', 'straight']) if (details[key] !== undefined && details[key] !== null) hole[key] = details[key];
  const holes = [...course.holes.filter((h) => h.number !== number), hole];
  return { ...course, holes: holes.sort((a, b) => a.number - b.number) };
}
