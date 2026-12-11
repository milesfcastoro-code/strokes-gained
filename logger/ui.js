// Turning a screen into a page: text to HTML, and HTML onto the page without disturbing what hasn't changed.

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

class Markup {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

/** html`<p>${anything}</p>`. Whatever goes in is made safe, unless it came from html`` itself. Nothing shows for null, undefined, true or false. */
export function html(parts, ...values) {
  return new Markup(parts.reduce((out, part, i) => out + show(values[i - 1]) + part));
}

function show(value) {
  if (value === null || value === undefined || value === true || value === false) return '';
  if (Array.isArray(value)) return value.map(show).join('');
  return value instanceof Markup ? value.text : String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/**
 * Make the page match the markup by changing only what's different. Buttons stay the same buttons, so a quick second
 * tap on the number pad, which starts before the first has been drawn, still lands. Boxes being typed in are left alone.
 */
export function draw(target, markup) {
  const template = document.createElement('template');
  template.innerHTML = String(markup);
  matchChildren(target, template.content);
}

function matchChildren(have, want) {
  const wanted = [...want.childNodes]; // counted first, because some move onto the page
  wanted.forEach((fresh, i) => {
    const old = have.childNodes[i];
    if (!old) have.append(fresh);
    else if (old.nodeName !== fresh.nodeName || old.dataset?.key !== fresh.dataset?.key) old.replaceWith(fresh);
    else match(old, fresh);
  });
  while (have.childNodes.length > wanted.length) have.lastChild.remove();
}

function match(old, wanted) {
  if (old.nodeType !== Node.ELEMENT_NODE) {
    if (old.nodeValue !== wanted.nodeValue) old.nodeValue = wanted.nodeValue;
    return;
  }
  // Whether something is folded open is the reader's business.
  for (const { name } of [...old.attributes]) if (!wanted.hasAttribute(name) && name !== 'open') old.removeAttribute(name);
  for (const { name, value } of wanted.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
  if (old instanceof HTMLInputElement || old instanceof HTMLTextAreaElement) {
    if (document.activeElement !== old && old.value !== wanted.value) old.value = wanted.value;
    return;
  }
  matchChildren(old, wanted);
}
