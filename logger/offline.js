// Running as an app: working with no signal, taking updates, and only being open in one place at a time.

/** Whether this is the app on the home screen, rather than a page in Safari. They keep separate rounds. */
export const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const isAndroid = () => /Android/.test(navigator.userAgent);
export const isPhone = () => /iPhone|iPad|Android/.test(navigator.userAgent);

const LOCK = 'strokes-gained';

/**
 * Become the only copy of the app that's open. If it's open twice, the newest wins, and the other stops saving and says
 * so: two copies saving the same round would undo each other's shots.
 */
export function takeOver(whenReplaced) {
  if (!navigator.locks) return Promise.resolve();
  return new Promise((ready) => {
    let only = false;
    navigator.locks.request(LOCK, { steal: true }, () => {
      only = true;
      ready();
      return new Promise(() => {}); // keep it until the app closes
    }).catch(() => (only ? whenReplaced() : ready()));
  });
}

// The first time it's opened, the app copies all of itself onto the phone (worker.js does it). From then on it opens
// from that copy, signal or not. A new version is copied in the background, and used the next time the app opens.

/** changed is told { ready, update }: whether the app's copy of itself is complete, and whether a newer one is waiting. */
export async function copyApp(changed) {
  if (!navigator.serviceWorker) return;
  const tell = (registration) => changed({ ready: Boolean(registration.active), update: Boolean(registration.waiting && registration.active) });
  try {
    const registration = await navigator.serviceWorker.register('worker.js', { updateViaCache: 'none' });
    const watch = (worker) => worker?.addEventListener('statechange', () => tell(registration));
    watch(registration.installing);
    registration.addEventListener('updatefound', () => watch(registration.installing));
    tell(registration);
    // Look for a new version each time the app comes back to the front, but never hold anything up for it.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) registration.update().catch(() => {});
    });
  } catch { /* not hosted, or no signal on the very first visit: it'll try again next time */ }
}

/** Use the waiting version now. */
export async function useUpdate() {
  const registration = await navigator.serviceWorker.getRegistration();
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  registration?.waiting?.postMessage('use this version');
}

/** Ask the phone never to clear this app's storage to make room. */
export const protectStorage = () => navigator.storage?.persist?.().catch(() => false);
