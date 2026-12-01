// Web Push reminders. The app subscribes here; a scheduled GitHub Action (scripts/send-reminder.mjs)
// sends the reminders, signed with the private half of this key pair (a repo secret).

/** Public VAPID key. Safe to publish; the private key lives only in the repo secret VAPID_PRIVATE_KEY. */
export const VAPID_PUBLIC_KEY = 'BLVIN1OxmKzm7pG85NxA38xSH90NEmLdrKCanZWuI9h4Vu6Y3gdxOktlVwR-I9pDTRi0F7vTIb7UfJLrVm8h3jQ';

export type PushSupport = 'ok' | 'install-first' | 'unsupported';

function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isInstalled(): boolean {
  return matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

export function pushSupport(): PushSupport {
  const apis = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  // On iPhone, web push only exists for apps added to the home screen (iOS 16.4+).
  if (isIos() && !isInstalled()) return 'install-first';
  return apis ? 'ok' : 'unsupported';
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Ask for permission and subscribe. Resolves to the subscription as JSON (what goes in the repo secret). */
export async function subscribe(): Promise<string> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Du behöver tillåta notiser för att få påminnelser.');
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Appen är inte redo för notiser än. Ladda om och försök igen.')), 8000)),
  ]);
  try {
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
    return JSON.stringify(sub);
  } catch (err) {
    throw new Error(`Kunde inte slå på notiser här (${(err as Error).message}). Prova i appen från hemskärmen.`);
  }
}

/** Show a local test notification so the player can check that notifications are allowed. */
export async function testNotification(): Promise<void> {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification('Goalie', { body: 'Så här ser påminnelserna ut!', icon: './icons/icon-192.png', tag: 'goalie-test' });
}
