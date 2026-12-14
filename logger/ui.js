// Turning a screen into a page: text to HTML, and HTML onto the page without disturbing what hasn't changed.

// The same html`` as the desktop's, so drawings from shared/ fit into a screen.
export { html } from '../shared/html.js';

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
