// The app's copy of itself, so it opens with no signal. build.mjs turns this into worker.js, filling in the two lines
// below: every file the app needs with a fingerprint of what's in it, and a version made from all of them.

const VERSION = '5dbf9e4260b7';
const FILES = {
  "index.html": "77d1d25cc0cf00bb26e4cc62ce7698d231883c9b3a579c4534d8d00786ddc886",
  "style.css": "bab80d2677d4956c960748dd59d5093feee3ad3aba360241b37cb443bfebc268",
  "look.css": "7e463ee831b96ea0b0bde6a47456d61cd0927a3aac83b848dc32e14a01b74c1a",
  "manifest.webmanifest": "d7f24f74022b647be2e001366301609c9c335c630432a777ec7b00fa783509d6",
  "fonts/fraunces.woff2": "700201994fadcc9632a6e958071872e3b8b385b9d764aaba55fa03ef174e52f2",
  "fonts/fraunces-OFL.txt": "bdf4c22802eaf804f998195871c6b8938aac2ac14b2d78a8bd66a6f1eced833b",
  "fonts/instrument-sans.woff2": "19f8ec3200550a11859c7e52d7378354bf71bc6dd0441fdde79b9a660513f5e4",
  "fonts/instrument-sans-OFL.txt": "9e27a72ed30eb49a08678f6a5d6ed98ec7ba5368f541637ee0683ec9134ef966",
  "icon-180.png": "8c5f65b27d8ba4642596ebf2998c80cbc619911827da88d36537d77dcac6b723",
  "icon-192.png": "c515e69a9e2a5eb7a7a5f21069ad207537404ddd34ff54e358022cb2924727a0",
  "icon-512.png": "23e3973d0f0796ead700469f2ed618bec666e7f30f1d5daca551f14ee31eca7d",
  "app.js": "4edec020a9938481ab20af698716020af93831cd2455c7cadd7c0242f28fd5b5",
  "backup.js": "893060a0c527982a4f318fb44e5138c284fdcb9827407c98229c88793534f9a4",
  "card.js": "e8e50cf327b4c0a48dc33fdf65ac58a5dfb201348b50e49187d10121406114a8",
  "carry-over.js": "ae1d9298e366cf02a6b246768c1caa5844812e907692a9baecabfd441e457608",
  "courses.js": "5c0cc60ba97d68b3bb4b8adf285555f5a054d6abca4f68638eb84afe3c10647e",
  "google-sheet.js": "93770fcc7242669ece91d1f922dfc29f1a65fc2180e9fe5f516f4e3402b2df28",
  "icons.js": "37b75e844c713a459381edb19c8e8d73b0207a0b14b1b6d2b12d4f1665e85bc5",
  "offline.js": "ae3cd6e2058ddf3b66532b369881948f00897f83c9cc16534c3a1b9d7e15e302",
  "round.js": "a178ad3911ec27fc96abd8a16cd7a7f7c5eca819763f9e1a1d9b221c2bae4694",
  "screens.js": "f7e8ca35eb14693bbe5bd1a9b43384b6c450aac4230df55a9ff312698a88da95",
  "store.js": "812deaf6d577bcbe68354fa48cdc0e8f7fb9945f20f05cd04e382fc67e8c30e8",
  "ui.js": "7b78955334b5063463db92a7e8be8157be6e480714af04f32e344aa41f3de756",
  "words.js": "1f6b490ab389379810adcc653b114143f4b6eba00739aa037ff4968d5c392cae",
  "../engine/index.js": "d18208f4357e73351ea0b988a199896bb2ef3d157c15ea536dc13ae95ac3172f",
  "../engine/expected.js": "61d8b8b361d937587e389b0fc95758c4de253347cb6c324effd928a93e8dacd0",
  "../engine/scoring.js": "481223a24c95f21896c7eb8e394c096883630b4f1cd776454507d8d5ff051ce2",
  "../engine/checks.js": "8ca547b4728da5bbfd9327e67b3ee90036b55ad0caaf8ee0ca48522fa6955474",
  "../engine/find-course.js": "7df1c6aa00d63933b3a53714c4f862bbef10ca19de80f9a8e93d9b1a5356168f",
  "../engine/handicap.js": "eb4022a06418d054a85135dde23250d1e0327b739e9911a6c1d4954afeff514b",
  "../engine/stats.js": "740b78ccc8221a6cebe446abb7c15023026cbcc8a8909712cd7c656d69035a36",
  "../shared/tokens.css": "a870834789664b0292be9f687d5126fca50c0c6fcd9ee493fcb71f742397b672",
  "../shared/charts.css": "b9b45ed2cf4148d3548a5ddcce9f637bd798365d6d86cde646ee733b62cb8c17",
  "../shared/html.js": "1381af3582b4bdc738f70e7933a2bf1fe191a9d8f9f4e787f25c229d5c5dc315",
  "../shared/draw.js": "ca7cb86fec2304506307c16def86d6eb1df8f2aee713a0980b57c4fa495e855b",
  "../shared/motion.js": "4e98c02318c0a348d2fac549151deb8f02f769a5f3f0dc6ad7e6d15ea36f2431",
  "../baseline/pga-tour-baseline.json": "78c0baa18341e7f630e699c6cd342e2227fc68e8741c86f26feb4f67fd48c526",
  "../baseline/handicap-levels.json": "222ccd061488989e5c9b1b27fb1df16dd8e99221bc08ba8848da85cd2b4ea20e"
};

const CACHE = `strokes-gained-${VERSION}`;
const START = 'index.html';

const address = (file) => new URL(file, self.registration.scope).href;

async function fingerprint(body) {
  const hash = await crypto.subtle.digest('SHA-256', body);
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// All of it or none of it, and only if every file is exactly the one that belongs to this version. While an update is
// going out, the host can send some files old and some new.
self.addEventListener('install', (event) => event.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(Object.entries(FILES).map(async ([file, expected]) => {
      const response = await fetch(`${address(file)}?v=${expected.slice(0, 12)}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      const body = await response.arrayBuffer();
      if ((await fingerprint(body)) !== expected) throw new Error(`${file} isn't the one for this version yet`);
      await cache.put(address(file), new Response(body, { headers: { 'Content-Type': response.headers.get('Content-Type') } }));
    }));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
})()));

self.addEventListener('activate', (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('strokes-gained-') && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener('message', (event) => {
  if (event.data === 'use this version') self.skipWaiting();
});

// Always from the copy first, so a weak signal can't slow it down.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const kept = request.mode === 'navigate' && request.url.startsWith(self.registration.scope)
      ? await cache.match(address(START))
      : await cache.match(request, { ignoreSearch: true });
    return kept ?? fetch(request);
  })());
});
