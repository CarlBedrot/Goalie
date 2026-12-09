# Nightly build

A scheduled task runs once a night (about 01:44 Swedish time) and makes Goalie a little bigger or better.
Carl plays it the next day. This file is the brief: read it first, then add one entry to the log at the bottom.

## Direction (from Carl)

- **It is a game first.** More playing, less reading. No new text boxes for things that can be shown
  (an emote, a sound, an animation, a sprite). A new message must earn its place; prefer `note()` (fades by itself)
  over `say()` (must be tapped away), and cut text that already exists when you can.
- **The pet should not react to everything.** No chatter on meals, bumps, walking past or opening menus.
- **The world grows every night, or gets clearly better.** Each run ships one thing a player will notice in 5–10
  minutes of play: a new area or a corner of one, a new monster with its own behaviour, something to find or collect,
  a new way to use abilities, a secret, a mini-game, better feel (animation, sound, juice). Depth over breadth:
  something that adds a decision or a surprise beats one more of the same.
- **Real goals stay in charge.** Food, abilities and growth come from real goals. Nothing in the world may give
  unlimited food, charges or XP without goals (see `BATTLE_HUNGER`, `battleXp`, `MAX_CHARGES`).
- Swedish UI text, short. Original names and art only; do not copy existing games' names, characters or art.

## Ideas to pick from (cross out what is done, add new ones)

- A fourth unlockable area past Molnskogen (needs Molnmärket), with its own tiles, song and boss.
- Hidden items in bushes/sand/snow (tap to search) that unlock hats or decorations for the garden.
- A garden that changes with streaks/goals (flowers grow where goals were done).
- Monsters that use the battle abilities too (a shield, a heal), so ability choice matters.
- A weekly boss or event (date-seeded, like the bonus goal).
- Fishing or digging mini-game in the desert oasis / frost lake, rewarding cosmetics only.
- Better juice: footstep dust, pet idle animations, screen shake on boss entry, smoother menus.

## Each run

1. Read `CLAUDE.md`, this file and the last few log entries. Look at the game in the browser before deciding.
2. Pick one change; keep it shippable in one run. If last night left something half done or broken, fix that first.
3. Build it. `npm run build` must pass, `bash tests/run.sh` must pass; add or extend a test for the new thing.
   Look at screenshots of what you made at phone size (`devices['iPhone 13']`).
4. Update `CLAUDE.md`/`README.md` where rules changed. Change the save format additively only.
5. Commit to `main` with a clear message and push; confirm the Pages deploy run succeeds (workflow dispatch,
   never re-run a failed deploy). Never commit secrets.
6. Add a log entry below: date, what changed (one or two lines, in Swedish, written for Carl), anything not done.

## Log

- 2026-12-09 (set up by hand): pet pats and meals are silent (emote + sound); walking onto the pet's tile no longer
  pats it. Nightly task created.
