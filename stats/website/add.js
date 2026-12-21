import { card, html, plural } from '../desktop/ui.js';
import { dropBox, exportSteps, sources } from './welcome.js';
export function add({ brought, allRounds, notes, examples, lasts, clearing, cleared }) {
  const something = allRounds.length + notes.length > 0;
  return html`<div class="grid" data-row="ways-in">
    ${card('From your phone', html`<div class="inside">${dropBox(brought)}${exportSteps}
      <p class="footnote">Rounds already here are skipped, and nothing is ever replaced. A backup saved from this page goes in the same box.</p></div>`, { wide: 7, piece: 'file' })}
    ${!examples && card('Kept in this browser', html`
      ${cleared && html`<p class="note good" role="status">Everything is cleared from this browser.</p>`}
      <p class="holds">${something ? `${plural(allRounds.length, 'round')}${notes.length ? ` and ${plural(notes.length, 'note')} (changes, practice results and your official index)` : ''}.` : 'Nothing yet.'}</p>
      ${something && (clearing
        ? html`<p class="ask">Clear every round, note and practice result from this browser? Rounds still on your phone can be added again, but notes and practice results are only in a backup.</p>
          <p class="buttons"><button class="button" data-do="saveBackup">Save a backup first</button><button class="button" data-do="clearEverything" data-sure="yes">Yes, clear everything</button><button class="button" data-do="keepEverything">Keep it</button></p>`
        : html`<p class="buttons"><button class="button primary" data-do="saveBackup">Save a backup file</button><button class="button" data-do="clearEverything">Clear everything</button></p>`)}
      <p class="footnote" id="saved" role="status"></p>
      <p class="footnote">${lasts ? "Only this browser, on this computer, has these. Some browsers clear a site's data if you don't visit for a while (Safari does after about a week of use), so save a backup now and then. It holds everything, and opens here or in another browser." : "This browser isn't letting the site keep anything, so this is gone when you close the page."}</p>`, { wide: 5, piece: 'kept' })}
  </div>
  ${sources()}`;
}
