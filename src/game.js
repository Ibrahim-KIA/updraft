// Updraft game rules. Pure logic with a fixed time step and no browser APIs, so the
// tests can play whole rounds and every round with the same seed plays the same.
import { makeRng } from "./rng.js";

export const W = 450;            // lane width in world units
export const VIEW_H = 800;       // visible height of a lane
export const STEP = 1 / 120;     // fixed physics step, seconds
export const PX_PER_M = 10;      // 10 world units = 1 metre of altitude

const GRAVITY = -1900;
const BOUNCE = 980;
const SPRING = 1550;
const BOOST = 1180;
const MOVE = 430;
const MAX_FALL = -1500;
const PLAYER_R = 18;
const PLAT_H = 16;
const BOOST_REFILL = 5;          // seconds per boost charge
const MAX_CHARGES = 3;

// Every 220 m the sky changes; the ninth band, from 1,760 m, is "cloud nine". A strong
// one-minute climb reaches it.
export const BAND_STEP = 220;
export const BANDS = ["Morning", "Blue Sky", "High Noon", "Golden Hour", "Sunset", "Dusk", "Starlight", "Aurora", "Cloud Nine"]
  .map((name, i) => ({ at: i * BAND_STEP, name }));

export function bandAt(metres) {
  let i = 0;
  while (i + 1 < BANDS.length && metres >= BANDS[i + 1].at) i++;
  return i;
}

/** One player's climb: their sky, their climber and their score. */
export class Climb {
  constructor(seed, { roundSeconds = 60 } = {}) {
    this.rng = makeRng(seed);
    this.roundSeconds = roundSeconds;
    this.time = 0;
    this.over = false;
    this.player = { x: W / 2, y: 40, vx: 0, vy: BOUNCE, stun: 0, face: 1 };
    this.charges = MAX_CHARGES;
    this.refill = 0;
    this.maxY = 40;
    this.stars = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.comboPoints = 0;
    this.falls = 0;
    this.band = 0;
    this.platforms = [{ id: 0, x: W / 2, y: 0, w: 140, kind: "cloud", alive: true, dx: 0 }];
    this.pickups = [];
    this.hazards = [];
    this.events = [];             // things the renderer and sound show, drained each frame
    this.nextId = 1;
    this.topGen = 0;
    this.cameraY = 0;
    this.generateTo(VIEW_H * 2);
  }

  get metres() { return Math.floor(this.maxY / PX_PER_M); }
  get timeLeft() { return Math.max(0, this.roundSeconds - this.time); }
  get score() { return this.metres + this.stars * 50 + this.comboPoints; }

  /** How hard the sky is at a height: 0 at the ground, 1 at cloud nine. */
  difficulty(y) { return Math.min(1, y / (BANDS[BANDS.length - 1].at * PX_PER_M)); }

  /** Add platforms, pickups and hazards up to a height, spaced so every gap is jumpable. */
  generateTo(y) {
    const r = this.rng;
    while (this.topGen < y) {
      const d = this.difficulty(this.topGen);
      const gap = r.range(70 + 60 * d, 120 + 70 * d);   // always under the bounce apex (~250)
      this.topGen += gap;
      const w = r.range(110 - 40 * d, 150 - 50 * d);
      const x = r.range(w / 2 + 6, W - w / 2 - 6);
      let kind = "cloud";
      const roll = r.next();
      if (roll < 0.06 + 0.04 * d) kind = "spring";
      else if (roll < 0.2 + 0.25 * d) kind = "drift";
      else if (roll < 0.3 + 0.25 * d) kind = "storm";
      const p = { id: this.nextId++, x, y: this.topGen, w, kind, alive: true, dx: kind === "drift" ? r.range(60, 120) * (r.chance(0.5) ? 1 : -1) : 0 };
      // A storm cloud breaks after one bounce, so never put two in a row.
      const prev = this.platforms[this.platforms.length - 1];
      if (p.kind === "storm" && prev && prev.kind === "storm") p.kind = "cloud";
      this.platforms.push(p);
      if (r.chance(0.35)) this.pickups.push({ id: this.nextId++, x: r.range(30, W - 30), y: this.topGen + r.range(40, 90), kind: r.chance(0.82) ? "star" : "updraft", taken: false });
      if (this.topGen > 600 * PX_PER_M / 10 && r.chance(0.04 + 0.08 * d)) {
        this.hazards.push({ id: this.nextId++, x: r.range(40, W - 40), y: this.topGen + r.range(50, 110), r: 22, phase: r.range(0, 6.28) });
      }
    }
  }

  /** Advance one fixed step. input: {axis: -1..1, boost: true on the step it is pressed}. */
  step(input = {}) {
    if (this.over) return;
    const p = this.player;
    const dt = STEP;
    this.time += dt;
    if (this.time >= this.roundSeconds) {
      this.over = true;
      this.events.push({ type: "end" });
      return;
    }
    // Boost charges refill slowly; an updraft pickup refills one at once.
    if (this.charges < MAX_CHARGES) {
      this.refill += dt;
      if (this.refill >= BOOST_REFILL) { this.refill = 0; this.charges++; }
    }
    if (p.stun > 0) p.stun -= dt;
    const axis = p.stun > 0 ? 0 : Math.max(-1, Math.min(1, input.axis || 0));
    p.vx += (axis * MOVE - p.vx) * Math.min(1, dt * 14);
    if (axis) p.face = Math.sign(axis);
    if (input.boost && p.stun <= 0 && this.charges > 0) {
      const clutch = p.y < this.cameraY + 140 && p.vy < 0;
      this.charges--;
      p.vy = Math.max(p.vy, BOOST);
      this.events.push({ type: clutch ? "clutch" : "boost", x: p.x, y: p.y });
      if (clutch) this.comboPoints += 25;
    }
    const oldY = p.y;
    p.vy = Math.max(MAX_FALL, p.vy + GRAVITY * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < -PLAYER_R) p.x += W + 2 * PLAYER_R;      // wrap round the lane's sides
    if (p.x > W + PLAYER_R) p.x -= W + 2 * PLAYER_R;

    for (const pl of this.platforms) {
      if (pl.dx) {
        pl.x += pl.dx * dt;
        if (pl.x < pl.w / 2 || pl.x > W - pl.w / 2) pl.dx = -pl.dx;
      }
    }
    // Land only when falling through a platform's top from above.
    if (p.vy < 0) {
      for (const pl of this.platforms) {
        if (!pl.alive) continue;
        const top = pl.y + PLAT_H / 2;
        if (oldY - PLAYER_R >= top && p.y - PLAYER_R <= top && Math.abs(p.x - pl.x) <= pl.w / 2 + PLAYER_R * 0.6) {
          p.y = top + PLAYER_R;
          p.vy = pl.kind === "spring" ? SPRING : BOUNCE;
          if (pl.kind === "storm") pl.alive = false;
          this.combo++;
          this.bestCombo = Math.max(this.bestCombo, this.combo);
          if (this.combo >= 5) this.comboPoints += Math.min(this.combo, 30);
          this.events.push({ type: pl.kind === "spring" ? "spring" : pl.kind === "storm" ? "break" : "bounce", x: p.x, y: top, combo: this.combo });
          if (this.combo > 0 && this.combo % 10 === 0) this.events.push({ type: "streak", combo: this.combo });
          break;
        }
      }
    }
    for (const k of this.pickups) {
      if (!k.taken && Math.hypot(k.x - p.x, k.y - p.y) < PLAYER_R + 16) {
        k.taken = true;
        if (k.kind === "star") this.stars++;
        else { this.charges = Math.min(MAX_CHARGES, this.charges + 1); }
        this.events.push({ type: k.kind, x: k.x, y: k.y });
      }
    }
    for (const h of this.hazards) {
      const hx = h.x + Math.sin(this.time * 2 + h.phase) * 40;
      if (p.stun <= 0 && Math.hypot(hx - p.x, h.y - p.y) < PLAYER_R + h.r * 0.7) {
        p.stun = 0.7;
        p.vy = Math.min(p.vy, -250);
        this.combo = 0;
        this.events.push({ type: "zap", x: p.x, y: p.y });
      }
    }

    if (p.y > this.maxY) {
      this.maxY = p.y;
      const band = bandAt(this.metres);
      if (band > this.band) { this.band = band; this.events.push({ type: "band", band, name: BANDS[band].name }); }
    }
    // The camera only rises: it keeps the climber in the lower part of the view.
    this.cameraY = Math.max(this.cameraY, p.y - VIEW_H * 0.42);
    if (p.y < this.cameraY - PLAYER_R * 2) this.fall();
    this.generateTo(this.cameraY + VIEW_H * 2);
    const floor = this.cameraY - 200;
    this.platforms = this.platforms.filter((pl) => pl.y > floor);
    this.pickups = this.pickups.filter((k) => k.y > floor && !k.taken);
    this.hazards = this.hazards.filter((h) => h.y > floor);
  }

  /** The climber fell out of view: put them back on the lowest platform in view, and
   *  break the combo. The round clock keeps running, which is the penalty. */
  fall() {
    const p = this.player;
    this.falls++;
    this.combo = 0;
    const safe = this.platforms.filter((pl) => pl.alive && pl.y >= this.cameraY + 40).sort((a, b) => a.y - b.y)[0];
    p.x = safe ? safe.x : W / 2;
    p.y = (safe ? safe.y : this.cameraY + 120) + 60;
    p.vy = BOUNCE * 0.6;
    p.vx = 0;
    p.stun = 0.3;
    this.events.push({ type: "fall", x: p.x, y: p.y });
  }

  /** Run until the round ends, for tests and the autopilot's practice runs. */
  run(controller) {
    while (!this.over) this.step(controller(this));
  }

  drainEvents() { const e = this.events; this.events = []; return e; }

  summary() {
    return { score: this.score, metres: this.metres, stars: this.stars, bestCombo: this.bestCombo, falls: this.falls, band: BANDS[this.band].name, reachedCloudNine: this.band === BANDS.length - 1 };
  }
}
