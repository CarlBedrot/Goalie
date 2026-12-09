# Goalie

Retro pixel-art (Tamagotchi / Pokémon-inspired) virtual pet PWA. The pet grows when the player completes small real-life daily goals.
UI text is Swedish; code and comments are English.

## Stack

Vite + TypeScript (strict), no framework, no runtime dependencies. The whole screen is the game: a low-resolution
canvas whose size in game pixels follows the screen's shape, scaled up by a whole number of *device* pixels (`resize()` in main.ts;
at least `VIEW_SHORT` = 160 game px on the short side) with `image-rendering: pixelated`. `camera()` follows the player inside
the area between the HUD and the bottom buttons, so edge rows scroll out from under them; outside the map is dark. GBA-style colour: every sprite has its own small palette (`P` in art.ts); UI chrome uses the 4-colour `PALETTE` in gfx.ts (also the CSS vars `--c0..--c3`). No console frame or on-screen d-pad: touch is tap-to-move
(BFS to the tapped tile, or next to the tapped thing, then use it). HUD and the MÅL/STATUS buttons are drawn on the canvas
and respect the safe-area insets. Menus that need text input (goals, status) are plain DOM overlays.
Saves go to `localStorage` (`goalie.save.v1`). Hand-written service worker in `public/sw.js`.

## Files

- `src/state.ts` – save format, goals, XP/levels, hunger/joy decay over real time, evolution rules. Mostly pure functions.
- `src/main.ts` – game loop: input/taps → update (player, tap-to-move, pet AI, text box, evolution animation) → render. Event queue for messages.
- `src/world.ts` – zones (`garden`, `desert`, `frost`, `forest`, `house`) as string maps; `EXITS` maps exit tiles to worlds and `arrival()` places you just inside the way back; tile chars are global (one `TILE_ART` table), so a new world needs unused chars; with their own legend/walkable set, the current zone, collision, tile movement (`Mover`), BFS path finding, cached backgrounds.
- `src/battle.ts` – battle scene (pixel arena canvas + DOM message box); `src/questions.ts` – questions per topic (`QUESTIONS` design, `DATA_QUESTIONS` databases/cache, `NET_QUESTIONS` networks/APIs; first answer is the correct one, shuffled on display). `WORLD` in main.ts gives each world its battle backdrop, song and topic.
- `src/art.ts` – all pixel art as strings; each character maps to a colour through the sprite's palette, unknown characters are transparent. Placeholder art, meant to be replaced.
- `src/gfx.ts` – sprite parsing/patching/caching and the 5x7 bitmap font.
- `src/menus.ts` – goals (START) and status (SELECT) overlays; the status view has badges, knowledge, monster book (`save.dex`, filled by `recordMonster`), diary and hats.
- `src/input.ts` – keyboard controls (touch lives in main.ts). `src/sfx.ts` – Web Audio beeps and the shared AudioContext.
- `src/music.ts` – procedural songs per world plus battle music (`SONGS`, `setSong` crossfades; look-ahead scheduler, noise drums). Audio can only start from a user gesture (`onGesture` in main.ts).
- `src/push.ts` – Web Push subscribe flow (VAPID public key). `scripts/send-reminder.mjs` + `.github/workflows/reminders.yml` send scheduled reminders using the repo secrets `VAPID_PRIVATE_KEY` and `PUSH_SUBSCRIPTION`. Push handlers live in `public/sw.js`.
- `src/update.ts` – update check for the installed app: `vite.config.ts` bakes a build id into the app (`__BUILD__`) and writes the same id to `dist/version.json`; the app fetches `version.json?t=…` 3 s after start and whenever it comes back to the foreground, and shows an UPPDATERA! button when they differ (also "Sök efter uppdatering" under STATUS). `sw.js` never caches `version.json`.
- `scripts/make-icons.mjs` – writes PWA icons (dependency-free PNG encoder).

## Rules of the game (keep in sync with README)

- Goal done → +10 XP (+5 if starving), +joy, +1 category point, and a `Food` named after the goal goes in `save.pocket`. Filling the bowl takes golden food first, else the oldest, and marks that day's `Completion.fed`; fed goals are hidden from today's list. The bowl fills itself (`autoFillBowl`) when MÅL closes and after each meal (`feedFromPocket` in main.ts); outside the garden the pet eats straight from the pocket. Undo only while the food is still in the pocket, i.e. while MÅL is open. Each goal also charges its category's battle ability (`ABILITIES`/`save.charges` in state.ts, +1, bonus +2, max `MAX_CHARGES` = 3): Kraft +1 damage on the next right answer, Fokus removes a wrong answer, Värme heals a heart, Sköld blocks the next wrong answer's damage; spent with `useCharge`, not in practice. A goal title can be completed once per day: completions store the title, and re-adding a goal done today reuses that completion's id (`addGoal`). Goals repeat daily; completions are stored per local date.
- Daily bonus goal (`bonusFor`, id `bonus:<date>`): picked by a hash of the date from the suggestions; double XP and golden food. Golden food goes in the bowl first and fills hunger to 100.
- Streak: +1 per day with any goal done (`bumpStreak`); hats unlock at 3/7/30 days (`HATS`) and stay unlocked. `currentStreak()` is 0 once a day is missed.
- Zones: garden `E` ↔ desert `G`, desert `F` (north) ↔ frost `H` (south), frost `J` (west) ↔ forest `K` (east), garden door `D` ↔ house mat `M`. In the house: bed (`useBed`, +10 joy once a night), bookshelf (random question with answer), no night dimming; the egg may visit but stays in the garden (`eggSpot`). Stepping on an exit (`startTravel` fades out, `enterZone` swaps and shows the world's name, `ZONE_NAMES` in main.ts). Eggs can't leave. Frost needs the desert badge and forest the frost badge (`UNLOCK` in main.ts, `LOCKS` in menus.ts for the world map); a locked exit gets a boulder drawn on it and steps the player back. A signpost `O` stands next to every exit (`readSignpost` in main.ts): it names the world behind the nearest exit, the direction, and which boss/badge opens it while locked. In the desert the pet follows the player and never sleeps; bowl, snow and pet wandering are garden-only.
- Battles: tap a monster (`monsters` in main.ts, each bound to a world; desert hearts 2/3/4, frost 3/4/5, forest 4/4/6). One boss per world (`boss: true`: Skorpis, Istroll, Ovädret); the first win against it adds the world to `save.badges` (`BADGES` in main.ts). Right answer = monster loses a heart (two if answered within `CRIT_SECONDS` = 8 s: critical hit), wrong = pet loses one. Attacks are named (`petMove()` by stage/form, `MONSTER_INFO[kind].move`) (pet hearts 3/4/5 by stage). Starting a battle costs `BATTLE_HUNGER` = 15 and a starving pet refuses, so battles depend on real goals. Reward (`battleReward`, XP from `battleXp`): 1 XP per right answer, +2 for a win (tuned so the ~2 battles one goal's food pays for give about one goal's XP), `save.know` points/wins/mastered ids. Question order: review list first (`save.know.missed`, wrong answers +1 up to 3, right answers −1; `noteAnswers`/`reviewIds`), then unmastered, then mastered. The training dummy `A` in the garden starts a `practice` battle: all topics, no hunger cost, no XP. Defeated monsters return after 90 s (`spawn` re-rolls `gold`: 1/12, never bosses, double XP via `battleReward`'s multiplier). `nightOnly` monsters appear 21–07; `MONSTER_INFO[kind].mood` sets movement (wander/curious/shy/still).
- Level = floor(sqrt(xp/10)) + 1. Egg hatches on first goal, child at level 4, adult at level 8 with form = most-points category.
- Hunger empties in 36 h, joy in 72 h (twice as fast while starving). Eggs don't decay.
- Messages: `say()` opens a text box to tap through (story, signs, level-ups, evolution); `note()` is a toast that fades by itself (goal done, scenery, battle results; `toast: true` on a `GameEvent`). Meals and petting show only an emote and a sound, no text; walking onto the pet's tile just stops (only tapping the pet itself pats it). Keep text out of the way: the game should be about playing. A right answer in battle moves on by itself after ~2.5 s; a wrong one waits on "Nästa fråga" so the explanation can be read. STATUS shows the pet, badges and abilities; the rest is folded in `<details>`.
- Night is 21:00–07:00 local time (`isNight`): world dims, pet sleeps unless the bowl is full. Snow Dec–Feb (`isWinter`).
- Testing time-dependent behaviour: Playwright `context.clock.install({ time })`.

## Conventions

- `npm run build` must pass (it type-checks). Browser smoke tests: `bash tests/run.sh` (Playwright scripts in `tests/*.cjs`, each ends with an `errors [...]` line). Open the game with `?debug` to reach `window.goalie`.
- `NIGHT_PLAN.md` holds the first overnight build plan and log; `NIGHTLY.md` is the brief and log for the nightly scheduled build (read it before working on the game unprompted).
- Sprites throw on load if a row has the wrong width, so a broken sprite shows up as a page error.
- Change the save format additively; `load()` merges saved data over `freshSave()`. Bump `v` only with a migration.
