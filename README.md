# Updraft: Sky's the Limit

A one-minute climbing game built for event booths. Bounce up through nine skies, from morning blue to the aurora, boost to save a fall, and try to reach **cloud nine** before the clock runs out. Play alone against a ghost of the bot, or two players side by side on the same sky.

**Play it:** https://ibrahim-kia.github.io/updraft/ · **Leaderboard screen:** https://ibrahim-kia.github.io/updraft/board.html

Made for Category 3 (Event Mini Game) of the Cloud9 x JetBrains "Sky's The Limit" Hackathon 2026.

## Why it works at a booth

- **Exactly one minute a round.** A fall never ends the game: you respawn and the clock keeps running, so a queue moves at a steady pace and nobody's turn ends in five seconds.
- **Two buttons.** Steer and boost. Anyone gets it in the three-second countdown; boosting at the last moment to save a fall ("CLUTCH!") is the skill to master.
- **Watchable.** When nobody is playing, the bot climbs on its own with "Press any button to play" over it. Big callouts (CLUTCH!, STREAK x20, CLOUD NINE) read from across a hall.
- **Head to head.** A second player presses their boost to join. Both climb the same sky, built from the same seed, so it is a fair race.
- **A reason to come back.** Today's top 10 with three-letter initials, beside the game and on a second screen (`board.html`), and a ghost of the bot to beat in solo rounds.
- **Staff tools.** Ctrl+Shift+O opens booth settings: round length, sound, event name, scores export as CSV for prize draws, clear today's scores, full screen.
- **Any controller.** Keyboard, up to two gamepads, or a touch screen with on-screen buttons. Works offline once loaded, with no install, no account and no data leaving the computer.

## How to play

| | Player 1 (or solo) | Player 2 |
| --- | --- | --- |
| Steer | A / D (solo: also ← / →), stick or d-pad | ← / →, second gamepad |
| Boost | W or Space (solo: also ↑ or Enter), gamepad A | ↑ or Enter, second gamepad A |

Clouds bounce you up; grey storm clouds break after one bounce; drifting clouds move; spring clouds launch you high. Stars are worth 50 points, an updraft refills a boost, and a thundercloud stuns you. Score = metres climbed + stars + streak bonus.

## Run it

It is static HTML, CSS and JavaScript modules with no dependencies and no build step. Serve the folder with any static server, for example `npm start`, and open http://localhost:8080/. Open `board.html` in a second window or on a second monitor for the leaderboard screen.

Tests (Node 22 or newer): `npm test` plays whole rounds deterministically (every gap is jumpable, the same seed plays the same round, the bot climbs well), checks the leaderboard, and runs the whole booth flow from attract mode to initials to a versus round with browser stand-ins.

## How it's built

- `src/game.js`: the rules, pure and deterministic with a fixed 120 Hz step and a seeded random generator, so a round can be replayed and both versus players get the same sky.
- `src/autopilot.js`: the bot that plays the attract mode and the solo ghost.
- `src/render.js`: all art drawn in code on a canvas (sky gradients per band, clouds, the climber, particles, callouts); no image or sound files.
- `src/audio.js`: sound effects synthesised with the Web Audio API.
- `src/input.js`: keyboard, gamepad and touch for two players.
- `src/main.js`: the booth flow. `src/scores.js` and `board.html`: the leaderboard and second screen, kept in sync with a BroadcastChannel.

## JetBrains tools

See [JETBRAINS.md](JETBRAINS.md) for what was built with which JetBrains tool. The project's `.junie/guidelines.md` tells Junie how to work on it.

## Licence

MIT. All art, sound and names are original; the game uses no Riot Games content and no team logos.
