# When the Mountain Calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Sompong1933/makefun-mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Sompong1933/makefun-mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike for the [make.fun bounty](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890). One traveller, `@`, crosses a seeded mountain pass of **nine connected regions**. Each seed sets exactly one quest — recover a relic, break a curse, or drive out a beast — and the standing stone in Pinefoot holds the one true clue, naming the region the quest points at.

## How it plays

- **Keyboard turns.** Arrows / WASD to move, one turn per key. Bump a foe to fight it.
- **Ordinary encounters are decisions.** Wolves chase, goats charge in a straight line, crows flee and call a friend toward you, trolls are slow and hit like a landslide, wisps shoot from a distance and never close in. Fight, lure one in with `L`, wait it out with `.`, throw smoke with `X`, or slip away — position matters, and chokepoints are real.
- **Gear gates danger, and the pack holds three.** A Rope crosses chasms, a Torch lights dark floors (and breaks curses), a Warm Cloak ignores the snowstorm. Herbs heal, Smoke Bombs scatter foes. Picking one thing up means leaving another behind.
- **The pass changes on the way back.** Finish the quest and a landslide buries the old pass, a new crack opens elsewhere, and the creatures migrate. The way home is never the way out.
- **Death ends the run.** The outcome screen reports turns, regions reached, foes slain, and the quest's fate. `R` starts a new seed.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open the page in a desktop browser. No network requests, no build step: `game/index.html` plus its ES modules, system monospace font only. `?seed=7319` picks a mountain; `?shot=cover|encounter|return|end` stages one of the four screenshot scenes from the real game.

## Layout

- `game/src/random.js` — seeded RNG
- `game/src/world.js` — nine regions, terrain, pass gaps, the landslide
- `game/src/quest.js` — the seed's one quest and its true clue
- `game/src/gear.js` — gear, the three-slot pack, what each piece gates
- `game/src/enemies.js` — five creature behaviours plus the beast
- `game/src/combat.js` — bump attacks, lure, hurting the traveller
- `game/src/render.js` — the 100×40 character screen: map, HUD, log, tactics
- `game/src/input.js` — keyboard: one press, one turn
- `game/src/shots.js` — the four screenshot scenes
- `game/src/main.js` — game state and the turn loop
- `game/src/boot.js` — URL params, draw, keyboard wiring

Art: pure ASCII, no external assets.
