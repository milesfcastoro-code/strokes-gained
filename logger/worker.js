// The app's copy of itself, so it opens with no signal. build.mjs turns this into worker.js, filling in the two lines
// below: every file the app needs with a fingerprint of what's in it, and a version made from all of them.

const VERSION = 'be104c9e7501';
const FILES = {
  "index.html": "586963515f2f37117fce3a894ca13dc48ff95c4a9eb6c43393cc0ad7a36d07af",
  "style.css": "cbe009032a22fc4c724ab125ce22b9df19fcf4806e6da1156d8623184512b379",
  "manifest.webmanifest": "d7f24f74022b647be2e001366301609c9c335c630432a777ec7b00fa783509d6",
  "icon-180.png": "8c5f65b27d8ba4642596ebf2998c80cbc619911827da88d36537d77dcac6b723",
  "icon-192.png": "c515e69a9e2a5eb7a7a5f21069ad207537404ddd34ff54e358022cb2924727a0",
  "icon-512.png": "23e3973d0f0796ead700469f2ed618bec666e7f30f1d5daca551f14ee31eca7d",
  "app.js": "251ecc34093f9d06721f7af50c9a3dd1952ec2c5d5c1d00ddfd863279e7204b7",
  "backup.js": "204974ac18655443437c716aff77fa9c8354584083f48a18de53c6b226f79ebe",
  "courses.js": "5c0cc60ba97d68b3bb4b8adf285555f5a054d6abca4f68638eb84afe3c10647e",
  "icons.js": "37b75e844c713a459381edb19c8e8d73b0207a0b14b1b6d2b12d4f1665e85bc5",
  "offline.js": "c9c042eade1cd6f715c5858ca17c7232622d03abc9ef38c2d678b567201459cb",
  "round.js": "3191628bd39ca14f0a12191bd2384b51f9f9df2a27fa9461c3553bb7c7b96b3c",
  "screens.js": "65db752d96d2382b828c4878368a67613d695545900ee74803e173965b55b9e8",
  "store.js": "130a6ed8d17cb752d60691c4fd0bfd4a96aad906538c4c4a3059743e71356315",
  "ui.js": "e86d9718e52c8c734efb3099ef574071c381885379ee64ddb1e3931a79e38a7a",
  "words.js": "e18e1353d000b0c2eee0a328ff1e2c3ac749d076e22aeafdeb1cbcefa20568b9",
  "../engine/index.js": "d18208f4357e73351ea0b988a199896bb2ef3d157c15ea536dc13ae95ac3172f",
  "../engine/expected.js": "4133d3dc9de7f5a4a87081ea188e918fcf65dbde1bb2536869d0ff1c152d0266",
  "../engine/scoring.js": "ce74a1ebdf0a6f172409331907cdbf8b9a6dda05b706bba657b459223c4f6f64",
  "../engine/checks.js": "8ca547b4728da5bbfd9327e67b3ee90036b55ad0caaf8ee0ca48522fa6955474",
  "../engine/find-course.js": "7df1c6aa00d63933b3a53714c4f862bbef10ca19de80f9a8e93d9b1a5356168f",
  "../engine/handicap.js": "eb4022a06418d054a85135dde23250d1e0327b739e9911a6c1d4954afeff514b",
  "../baseline/pga-tour-baseline.json": "78c0baa18341e7f630e699c6cd342e2227fc68e8741c86f26feb4f67fd48c526"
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
