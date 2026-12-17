// Runs the whole booth (attract mode, a solo round, results and initials, then a versus
// round) with stand-ins for the browser, to catch errors in the drawing and flow code.
import { test } from "node:test";
import assert from "node:assert/strict";

function fakeBrowser() {
  const listeners = {};
  const ctx = new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const el = () => ({
    addEventListener() {}, querySelector: () => el(), querySelectorAll: () => [], setPointerCapture() {},
    dataset: {}, style: {}, getContext: () => ctx, showModal() {}, value: "60", checked: true, textContent: "",
  });
  const frames = [];
  const store = new Map();
  const g = globalThis;
  g.window = g;
  delete g.BroadcastChannel; // a live channel would keep the test process open
  g.innerWidth = 1920; g.innerHeight = 1080; g.devicePixelRatio = 1;
  g.addEventListener = (type, fn) => { (listeners[type] ||= []).push(fn); };
  g.document = { getElementById: el, querySelectorAll: () => [], body: { dataset: {} }, documentElement: {}, createElement: el };
  g.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  g.requestAnimationFrame = (fn) => frames.push(fn);
  let now = 0;
  g.performance = { now: () => now };
  Object.defineProperty(g, "navigator", { value: { getGamepads: () => [] }, configurable: true });
  const key = (type, code) => (listeners[type] || []).forEach((fn) => fn({ code, preventDefault() {} }));
  const run = (seconds) => {
    for (let t = 0; t < seconds; t += 1 / 60) { now += 1000 / 60; const fn = frames.shift(); fn(now); }
  };
  return { key, run, body: g.document.body };
}

test("the booth runs a solo round, takes initials, then a versus round", async () => {
  const b = fakeBrowser();
  await import("../src/main.js");
  const booth = globalThis.booth;
  b.run(2);
  assert.equal(booth.mode, "attract");
  assert.ok(booth.demo.metres > 0, "the bot plays in the attract mode");
  b.key("keydown", "Space"); b.run(0.1); b.key("keyup", "Space");
  assert.equal(booth.mode, "solo");
  booth.settings.roundSeconds = 60;
  // Hold right and tap boost now and then through the round.
  b.key("keydown", "ArrowRight");
  for (let i = 0; i < 70; i++) { b.run(1); if (i % 3 === 0) { b.key("keydown", "Space"); b.run(1 / 60); b.key("keyup", "Space"); } }
  b.key("keyup", "ArrowRight");
  assert.equal(booth.mode, "results");
  assert.ok(booth.results[0].score > 0);
  // First score of the day makes the top 10: enter initials with three boosts.
  for (let i = 0; i < 3; i++) { b.key("keydown", "Space"); b.run(0.1); b.key("keyup", "Space"); b.run(0.1); }
  assert.equal(booth.board.top(10, { today: true }).length, 1);
  b.run(10);
  assert.equal(booth.mode, "attract");
  b.key("keydown", "ArrowUp"); b.run(0.1); b.key("keyup", "ArrowUp");
  assert.equal(booth.mode, "versus");
  assert.equal(booth.climbs.length, 2);
  assert.equal(booth.climbs[0].platforms[3].x, booth.climbs[1].platforms[3].x, "both players climb the same sky");
  b.run(25);
  assert.equal(booth.mode, "attract", "an idle round goes back to the attract mode");
});
