// Sends a reminder push notification. Run by .github/workflows/reminders.yml on a schedule.
// Usage: node scripts/send-reminder.mjs morning|evening
// Needs the repo secrets VAPID_PRIVATE_KEY and PUSH_SUBSCRIPTION (one subscription as JSON, or a JSON array of them).
import webpush from 'web-push';

// Must match VAPID_PUBLIC_KEY in src/push.ts.
const VAPID_PUBLIC_KEY = 'BLVIN1OxmKzm7pG85NxA38xSH90NEmLdrKCanZWuI9h4Vu6Y3gdxOktlVwR-I9pDTRi0F7vTIb7UfJLrVm8h3jQ';
const SITE = 'https://carlbedrot.github.io/Goalie/';

const MESSAGES = {
  morning: [
    'God morgon! Dagens mål och ett nytt bonusmål väntar.',
    'Ny dag, nya små mål. Goalie väntar på dig!',
    'Vad blir dagens första mål? Ett litet räcker.',
  ],
  evening: [
    'Hur gick dagen? Bocka av dina mål innan läggdags.',
    'Goalie undrar om det blir något bär i kväll.',
    'Hinner du ett litet mål till innan kvällen är slut?',
  ],
};

const kind = process.argv[2] === 'evening' ? 'evening' : 'morning';
const { VAPID_PRIVATE_KEY, PUSH_SUBSCRIPTION } = process.env;
if (!VAPID_PRIVATE_KEY || !PUSH_SUBSCRIPTION) {
  console.log('VAPID_PRIVATE_KEY or PUSH_SUBSCRIPTION is not set; nothing to send.');
  process.exit(0);
}

let subscriptions;
try {
  const parsed = JSON.parse(PUSH_SUBSCRIPTION);
  subscriptions = Array.isArray(parsed) ? parsed : [parsed];
} catch {
  console.error('PUSH_SUBSCRIPTION is not valid JSON. Copy it again from the app (STATUS → Påminnelser).');
  process.exit(1);
}

webpush.setVapidDetails(SITE, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
const list = MESSAGES[kind];
const body = list[Math.floor(Math.random() * list.length)];
const payload = JSON.stringify({ title: 'Goalie', body, tag: `goalie-${kind}` });

let failed = 0;
for (const sub of subscriptions) {
  try {
    const res = await webpush.sendNotification(sub, payload, { TTL: 4 * 3600, urgency: 'normal' });
    console.log(`sent ${kind} reminder: HTTP ${res.statusCode}`);
  } catch (err) {
    failed++;
    if (err.statusCode === 404 || err.statusCode === 410)
      console.error('This subscription has expired. Turn reminders on again in the app and update PUSH_SUBSCRIPTION.');
    else console.error(`push failed: HTTP ${err.statusCode ?? '?'} ${err.body ?? err.message}`);
  }
}
process.exit(failed === subscriptions.length ? 1 : 0);
