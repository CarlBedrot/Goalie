# Goalie

Retro (Game Boy / Tamagotchi-style) virtual pet PWA. The pet grows when the player completes small real-life daily goals.
UI text is Swedish; code and comments are English.

## Stack

Vite + TypeScript (strict), no framework, no runtime dependencies. Rendering is a 160x144 canvas scaled up with
`image-rendering: pixelated`, using a 4-colour palette. Menus that need text input (goals, status) are plain DOM overlays.
Saves go to `localStorage` (`goalie.save.v1`). Hand-written service worker in `public/sw.js`.

## Files

- `src/state.ts` – save format, goals, XP/levels, hunger/joy decay over real time, evolution rules. Mostly pure functions.
- `src/main.ts` – game loop: input → update (player, pet AI, text box, evolution animation) → render. Event queue for messages.
- `src/world.ts` – the garden map (string legend), collision, tile movement (`Mover`), BFS path finding.
- `src/art.ts` – all pixel art as strings ('0'-'3' palette index, '.' transparent). Placeholder art, meant to be replaced.
- `src/gfx.ts` – sprite parsing/patching/caching and the 5x7 bitmap font.
- `src/menus.ts` – goals (START) and status (SELECT) overlays.
- `src/input.ts` – keyboard + on-screen d-pad and buttons. `src/sfx.ts` – Web Audio beeps.
- `scripts/make-icons.mjs` – writes PWA icons (dependency-free PNG encoder).

## Rules of the game (keep in sync with README)

- Goal done → +1 berry, +10 XP (+5 if starving), +joy, +1 point in its category. Goals repeat daily; completions are stored per local date.
- Level = floor(sqrt(xp/10)) + 1. Egg hatches on first goal, child at level 4, adult at level 8 with form = most-points category.
- Hunger empties in 36 h, joy in 72 h (twice as fast while starving). Eggs don't decay.

## Conventions

- `npm run build` must pass (it type-checks). There is no test framework; verify in a browser (Playwright is fine), open with `?debug`.
- Sprites throw on load if a row has the wrong width, so a broken sprite shows up as a page error.
- Change the save format additively; `load()` merges saved data over `freshSave()`. Bump `v` only with a migration.
