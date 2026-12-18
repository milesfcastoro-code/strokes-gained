export function checkNote(note) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(note?.date ?? '')) throw new Error('The note needs a date.');
  if (note.kind === 'change' && !note.text?.trim()) throw new Error('The note is empty.');
  if (note.kind === 'practice' && !(Number.isFinite(note.result) && note.result >= 0 && note.drill)) throw new Error('The practice result needs a number.');
  if (note.kind === 'index' && !Number.isFinite(note.index)) throw new Error('The index needs a number.');
  if (!['change', 'practice', 'index'].includes(note.kind)) throw new Error("That isn't a kind of note.");
  return note;
}
