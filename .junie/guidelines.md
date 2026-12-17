# Guidelines for Junie on Updraft

Updraft is a one-minute climbing game for event booths. Plain HTML, CSS and JavaScript modules, no build step and no dependencies.

- `src/game.js` holds the rules. Keep it free of browser APIs, and keep its fixed time step (`STEP`), so rounds stay deterministic and testable.
- `src/render.js` draws everything in code: add no image or audio files, and no third-party art.
- `src/main.js` runs the booth flow: attract mode, join, countdown, round, results and initials.
- Every change to the rules needs a test in `test/game.test.js`; every change to the flow needs `test/booth.test.js` to still pass.
- Run the tests with `npm test` (Node 22 or newer).
- No Riot Games names, art or sounds, and no team logos. Original art only.
- Keep the booth usable with a keyboard, a gamepad and a touch screen.
