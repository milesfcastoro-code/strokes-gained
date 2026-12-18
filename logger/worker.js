// The app's copy of itself, so it opens with no signal. build.mjs turns this into worker.js, filling in the two lines
// below: every file the app needs with a fingerprint of what's in it, and a version made from all of them.

const VERSION = '18b0141fcf6f';
const FILES = {
  "index.html": "62bc5610e3f960ead1b6ad63f72b7a625052e572a2e0a7ffe80d99311ff37f6a",
  "style.css": "f62045e91d0be38bfa93bb760cf8e37500dbfe3ed495c44c4b6e3028f5423c75",
  "manifest.webmanifest": "d7f24f74022b647be2e001366301609c9c335c630432a777ec7b00fa783509d6",
  "icon-180.png": "8c5f65b27d8ba4642596ebf2998c80cbc619911827da88d36537d77dcac6b723",
  "icon-192.png": "c515e69a9e2a5eb7a7a5f21069ad207537404ddd34ff54e358022cb2924727a0",
  "icon-512.png": "23e3973d0f0796ead700469f2ed618bec666e7f30f1d5daca551f14ee31eca7d",
  "app.js": "e6b2401eac129ef75c6e15b0d3d8ba64e800b3af79079dfb3e89aa83239251b8",
  "backup.js": "893060a0c527982a4f318fb44e5138c284fdcb9827407c98229c88793534f9a4",
  "courses.js": "5c0cc60ba97d68b3bb4b8adf285555f5a054d6abca4f68638eb84afe3c10647e",
  "google-sheet.js": "ba87bcf7a87f86ec02e7f0a7f912337f35e8c97902f24f94c6d13efa422accef",
  "icons.js": "37b75e844c713a459381edb19c8e8d73b0207a0b14b1b6d2b12d4f1665e85bc5",
  "offline.js": "c9c042eade1cd6f715c5858ca17c7232622d03abc9ef38c2d678b567201459cb",
  "round.js": "e0297330883a783702e8ee2923d4c04d3375ba0503b0c539e9591a7da686553e",
  "screens.js": "91d441de8874383bf73583f4d77cdfe5f5d5f30d27228eb6a348755f7f16d113",
  "store.js": "c4ecd7019c4854dbc4c7150cb18ec49527efff6c43750f37399411af3f8a074d",
  "ui.js": "7b78955334b5063463db92a7e8be8157be6e480714af04f32e344aa41f3de756",
  "words.js": "b20a02b29c0f98897f58fa95a95f2212d5e1700444070fb836c30fd5735895b2",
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
  "../baseline/handicap-levels.json": "b0c7db7cc7a686816be208b8256c591da505645f5961416acda72b284f30e7d4"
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
