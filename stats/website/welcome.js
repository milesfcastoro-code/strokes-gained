import { icons } from '../desktop/art.js';
import { card, html, plural, shortDate } from '../desktop/ui.js';
import { SOURCES } from '../logger/words.js';
import { phoneApp } from './words.js';
const clashName = (c) => (c.kind === 'course' ? `${c.course}${c.tees ? `, ${c.tees} tees` : ''}` : `the round at ${c.course || 'a course with no name'} on ${shortDate(c.date)}`);
const clashNote = (clashed) => clashed.length > 0 && html`<p><b>Left as ${clashed.length === 1 ? 'it was' : 'they were'}:</b> ${clashed.map(clashName).join('; ')}. The file has a different copy from the one here, so the one here still counts. To use the file's, save a backup first, clear everything, then add the file again.</p>`;
export function saidOf(brought) {
  const parts = [[brought.added.length, 'round'], [brought.courses, 'course'], [brought.notes, 'note']].filter(([n]) => n).map(([n, word]) => plural(n, word));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
}
function news(brought) {
  if (!brought || brought.error) return '';
  const said = saidOf(brought);
  if (brought.empty && !said) return '';
  return html`<div class="note ${brought.clashed.length ? 'warn' : 'good'}" role="status"><b>${said ? `${said} added` : 'Nothing new in that file'}</b>
    ${brought.added.length > 0 && html`<ul>${brought.added.map((r) => html`<li><a href="#/rounds/${r.id}">${r.course || 'Round'}, ${shortDate(r.date)}</a></li>`)}</ul>`}
    ${clashNote(brought.clashed)}</div>`;
}
export const dropBox = (brought) => html`
  <label class="drop" id="drop">${icons.add}<b>Drop your phone's export file here</b><span>or click to choose it</span><input type="file" accept=".json,application/json" data-do="pickFile"></label>
  ${brought?.error && html`<p class="note bad" role="alert">${brought.error}</p>`}
  ${brought?.empty && html`<p class="note warn" role="status">${emptyWords(brought)}</p>`}
  ${news(brought)}`;
const emptyWords = ({ unfinished }) => (unfinished
  ? `That file has no finished rounds in it yet, only ${plural(unfinished, 'unfinished one')}. Finish and save ${unfinished === 1 ? 'it' : 'them'} on the phone, then export again.`
  : 'That file has no rounds in it yet. Log one on the phone and save it, then export again.');
export const exportSteps = html`<ol class="how-to">
  <li>On your phone, open the app and tap <b>Export</b> on its first screen.</li>
  <li>Send the file to this computer. AirDrop it to a Mac, or email it to yourself.</li>
  <li>Drop it in the box. Next time, export again and drop the new file in: only what's new is added.</li>
</ol>`;
export const sources = (wide = 12) => card('Where the numbers come from', html`<p>${SOURCES}</p>`, { wide, piece: 'sources' });
export function welcome({ brought, lasts }) {
  return html`
    <div class="grid" data-row="door">
      <section class="w6 welcome" data-piece="welcome">
        <h1>See where your strokes go</h1>
        <p>Log your rounds in the Strokes gained phone app, then see every part of your game here: which shots cost you, which ones win strokes, and what to practice next.</p>
      </section>
      ${card('Add your rounds', html`<div class="inside">${dropBox(brought)}
        <p class="buttons"><button class="button primary" data-do="lookAround">Look around with example rounds ${icons.go}</button></p>
        <p class="aside"><b>Just looking?</b> Look around with made-up rounds by a made-up golfer. Nothing you do there is kept.</p>
        ${exportSteps}
        <p class="promise"><b>Your rounds stay with you</b> The file is read here, in your browser, and ${lasts ? 'kept only in this browser on this computer' : 'gone when you close the page, since this browser is not letting the site store anything'}. It isn't uploaded, and there are no accounts or tracking.</p></div>`, { wide: 6, piece: 'file' })}
    </div>
    <div class="grid" data-row="more">
      ${card('No phone app yet?', html`<p>It's free, with nothing to install from a store. Open this on your phone:</p><p class="address"><a href="${phoneApp().href}">${phoneApp().words}</a></p>`, { wide: 4, piece: 'phone-app' })}
      ${sources(8)}
    </div>`;
}
