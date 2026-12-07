// Updates for the installed app. An installed PWA (especially on iPhone) keeps running the version it started with
// until it is closed completely, so the app asks the server which build is live and offers to reload.

declare const __BUILD__: { id: string; sha: string; time: string };
export const BUILD = __BUILD__;

/** True if the published build differs from the one running. The URL changes each time so no cache can answer. */
export async function checkForUpdate(): Promise<boolean> {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return false;
    const live = (await res.json()) as { id?: string };
    return !!live.id && live.id !== BUILD.id;
  } catch {
    return false; // offline: keep playing the version we have
  }
}

/** Fetch the new service worker and reload. The page itself is served network-first, so the reload gets the new build. */
export async function applyUpdate(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();
  } catch {
    // no service worker (dev, or blocked): a plain reload is enough
  }
  location.reload();
}

/** "5 dec 14:32" for the build time, shown under STATUS. */
export function buildLabel(): string {
  if (BUILD.sha === 'dev') return 'utvecklingsversion';
  const d = new Date(BUILD.time);
  return `${d.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })} (${BUILD.sha})`;
}
