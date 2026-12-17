import { test } from "node:test";
import assert from "node:assert/strict";
import { Climb, W, STEP, BANDS, bandAt } from "../src/game.js";
import { autopilot } from "../src/autopilot.js";

test("a round lasts exactly its length and then stops", () => {
  const c = new Climb(1, { roundSeconds: 5 });
  let steps = 0;
  while (!c.over) { c.step({}); steps++; }
  assert.equal(steps, Math.round(5 / STEP));
  const s = c.score;
  c.step({ axis: 1, boost: true });
  assert.equal(c.score, s, "nothing changes after the end");
  assert.ok(c.drainEvents().some((e) => e.type === "end"));
});

test("the same seed plays the same round; another seed makes another sky", () => {
  const play = (seed) => { const c = new Climb(seed, { roundSeconds: 20 }); c.run(autopilot()); return c.summary(); };
  assert.deepEqual(play(42), play(42));
  const a = new Climb(1), b = new Climb(2);
  assert.notDeepEqual(a.platforms.slice(1, 6).map((p) => p.x), b.platforms.slice(1, 6).map((p) => p.x));
});

test("every gap between platforms can be jumped", () => {
  for (const seed of [1, 7, 99, 2024]) {
    const c = new Climb(seed);
    c.generateTo(60000);
    const ys = c.platforms.map((p) => p.y).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] < 240, `gap ${ys[i] - ys[i - 1]} at ${ys[i]}`);
    assert.ok(c.platforms.every((p) => p.x - p.w / 2 >= 0 && p.x + p.w / 2 <= W));
  }
});

test("the bot climbs well, so the attract mode looks good, and never gets stuck", () => {
  const scores = [3, 11, 23, 57].map((seed) => { const c = new Climb(seed); c.run(autopilot()); return c.summary(); });
  for (const s of scores) {
    assert.ok(s.metres > 800, `bot only reached ${s.metres} m`);
    assert.ok(s.falls < 6, `bot fell ${s.falls} times`);
  }
});

test("doing nothing still bounces on the first cloud, but climbs nowhere", () => {
  const c = new Climb(5, { roundSeconds: 10 });
  c.run(() => ({}));
  assert.ok(c.metres < 60);
  assert.equal(c.falls, 0);
});

test("boost uses a charge and charges refill over time", () => {
  const c = new Climb(9);
  c.step({ boost: true });
  assert.equal(c.charges, 2);
  for (let i = 0; i < 5.1 / STEP; i++) c.step({});
  assert.equal(c.charges, 3);
});

test("score adds metres, stars and combo points", () => {
  const c = new Climb(3);
  c.maxY = 12345; c.stars = 4; c.comboPoints = 77;
  assert.equal(c.score, 1234 + 200 + 77);
});

test("the sky bands end at cloud nine", () => {
  assert.equal(BANDS.length, 9);
  assert.equal(bandAt(0), 0);
  assert.equal(bandAt(1800), 8);
  assert.equal(BANDS[bandAt(1800)].name, "Cloud Nine");
});

import { ScoreBoard, localDate } from "../src/scores.js";

function memory() { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; }

test("the leaderboard ranks today's scores, cleans initials and exports CSV", () => {
  const posts = [];
  const b = new ScoreBoard(memory(), { postMessage: (m) => posts.push(m) });
  const today = new Date("2027-03-18T12:00:00");
  const yesterday = new Date("2027-03-17T12:00:00");
  b.add({ name: "ada", score: 900, metres: 400 }, today);
  b.add({ name: "k9!z", score: 1500, metres: 700, event: "GDC" }, today);
  b.add({ name: "old", score: 5000, metres: 1900 }, yesterday);
  assert.deepEqual(b.top(10, { today: true }, today).map((e) => e.name), ["KZA", "ADA"]);
  assert.equal(b.top(1, {}, today)[0].name, "OLD");
  assert.equal(b.rankToday(1000, today), 2);
  assert.equal(posts.length, 3, "the leaderboard screen hears about every score");
  assert.match(b.csv(), /"KZA","1500","700","2027-03-18","GDC"/);
  b.clearToday(today);
  assert.deepEqual(b.top(10, {}, today).map((e) => e.name), ["OLD"]);
  assert.equal(localDate(today), "2027-03-18");
});
