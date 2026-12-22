# The Lost Property Office — Last Train at 23:47

[![make.fun · best-escape-room-game-20261221-1600](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/aangerk/escape-room-20261222/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/aangerk/escape-room-20261222/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600?utm_source=github&utm_medium=readme&utm_campaign=best-escape-room-game-20261221-1600)

An original escape room game. You are locked in a railway Lost Property
Office at 23:41, and the last train leaves Platform 3 at 23:47. The whole
room sits in a single 1280×480 frame — luggage cage, arched window,
departure board, shelves of unclaimed suitcases, bench, vent, fuse box,
safe, station clock and the shuttered office door — with all three locks,
the clue in plain sight and your inventory visible at once.

See the bounty: https://make.fun/bounty/best-escape-room-game-20261221-1600

## Play

Open `game/index.html` in a desktop browser. No network request, no build
step, no image or sound files: the room is painted in code (Canvas 2D),
and clicks, padlock springs, the fuse-box hum and the departure whistle
are synthesised with WebAudio.

- **Mouse:** click objects to search and use them; click inventory slots
  to hold an item; the dial wheels and safe keypad are clickable.
- **Keyboard:** `←` `→` / `Tab` cycle hotspots, `Enter` use, digits type
  the dial and keypad codes, `H` hint, `J` clue journal, `P` pause,
  `M` mute, `R` restart, `Esc` step back from a panel.
- **Three locks, one chain:** bench cushion → screwdriver → vent grille →
  ceramic fuse → fuse box → the departure board wakes in amber
  (LAST TRAIN 23:47) → **Lock 2**, the safe keypad, wants that time as
  four digits → brass key. Meanwhile three big luggage tags hang in plain
  sight on the shelves — 8 · 2 · 5 — which open **Lock 1**, the cage
  dial, for the crank handle. **Lock 3** is the door itself: crank the
  steel shutter up, then turn the brass key, before the six-minute timer
  and the station clock reach 23:47.
- **Help that escalates:** a live objective line, two-tier hints per
  stage, a clue journal that records every code you have seen, hover
  labels naming each lock, and a graded escape (S/A/B/C) by time left,
  hints and wrong codes. Wrong codes shake and explain; running out of
  time leaves you the bench and the office cat until dawn.
- **Small life:** a train sighs past the arched window, lamps glow, dust
  drifts, and the cat sleeps through all of it on the bench cushion.

## Hand in

`node main.ts` (Node 22) copies `game/` and `screenshots/` to `/output`
(or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with `buildDossier`
from the vendored `vendor/makefun-game.ts`, byte-for-byte as the gate
rebuilds it. Screenshots are real renders of the game itself, staged from
seeded states via `?shot=room|dial|keypad|escaped`, each keeping the full
room, all three locks, the numbered tags, the dial/keypad and the named
inventory in frame.

MIT licensed. All names, places, art and sounds are original to this entry.
