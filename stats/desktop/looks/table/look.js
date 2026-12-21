import { dress } from './dress.js';
import { finish, flatten, leaf, putDown, settleWeek, stackWeek, toWeek, turn } from './handling.js';
import { light } from './lamp.js';
const ready = Promise.race([
  Promise.all(['400 20px "Fraunces"', '500 15px "Instrument Sans"'].map((font) => document.fonts.load(font))).catch(() => {}),
  new Promise((resolve) => setTimeout(resolve, 1200)),
]);
export const look = {
  ready,
  dress: ({ page }) => { dress(page); stackWeek(); },
  settle({ again, here, up }) { settleWeek(up); light(); putDown({ again, here }); flatten(); },
  finish,
  turn,
  leaf,
  week: toWeek,
};
