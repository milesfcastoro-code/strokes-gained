// html`<p>${anything}</p>`: whatever goes in is made safe, unless it came from html`` itself. Nothing shows for null,
// undefined, true or false. One copy for the phone and the desktop, so a drawing made in shared/ fits into either.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export class Markup {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

export function html(parts, ...values) {
  return new Markup(parts.reduce((out, part, i) => out + show(values[i - 1]) + part));
}

function show(value) {
  if (value === null || value === undefined || value === true || value === false) return '';
  if (Array.isArray(value)) return value.map(show).join('');
  return value instanceof Markup ? value.text : String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}
