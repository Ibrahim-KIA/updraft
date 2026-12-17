// Runs the booth: attract mode, joining, countdown, the one-minute round, results and
// initials. One player climbs against a ghost of the bot; two players climb the same
// sky side by side.
import { Climb, STEP, W, VIEW_H, BANDS } from "./game.js";
import { autopilot } from "./autopilot.js";
import { LaneView } from "./render.js";
import { Controls } from "./input.js";
import { Sound } from "./audio.js";
import { ScoreBoard } from "./scores.js";
import { Settings, openOperatorPanel } from "./operator.js";

const COLORS = ["#ff7a59", "#5ad1ff"];
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

class Booth {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.settings = new Settings();
    this.channel = "BroadcastChannel" in window ? new BroadcastChannel("updraft") : null;
    this.board = new ScoreBoard(localStorage, this.channel);
    this.controls = new Controls();
    document.querySelectorAll(".pad").forEach((el) => this.controls.bindTouchPad(el));
    this.sound = new Sound();
    this.sound.on = this.settings.sound;
    this.idle = 0;
    this.toAttract();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.shiftKey && e.code === "KeyO") { e.preventDefault(); openOperatorPanel(this); }
    });
    document.getElementById("start-1p").addEventListener("click", () => this.join(false));
    document.getElementById("start-2p").addEventListener("click", () => this.join(true));
    this.resize();
    this.last = performance.now();
    this.acc = 0;
    requestAnimationFrame((t) => this.frame(t));
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(innerWidth * dpr);
    this.canvas.height = Math.round(innerHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setMode(mode) {
    this.mode = mode;
    document.body.dataset.mode = mode;
  }

  toAttract() {
    this.setMode("attract");
    this.seed = Math.floor(Math.random() * 1e9);
    this.demo = new Climb(this.seed);
    this.demoBot = autopilot(0.9);
    this.demoView = new LaneView(COLORS[0]);
    this.attractTime = 0;
  }

  /** Start a round: one player against the bot's ghost, or two players head to head. */
  join(versus) {
    this.sound.unlock();
    this.controls.versus = versus;
    const seconds = this.settings.roundSeconds;
    this.seed = Math.floor(Math.random() * 1e9);
    this.climbs = versus ? [new Climb(this.seed, { roundSeconds: seconds }), new Climb(this.seed, { roundSeconds: seconds })] : [new Climb(this.seed, { roundSeconds: seconds })];
    this.ghost = versus ? null : new Climb(this.seed, { roundSeconds: seconds });
    this.ghostBot = autopilot(0.85);
    this.views = this.climbs.map((_, i) => new LaneView(COLORS[i]));
    this.countdown = 3.999;
    this.lastTick = 4;
    this.setMode(versus ? "versus" : "solo");
    this.playing = false;
    this.broadcast();
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const input = this.controls.poll();
    if (input.anyPress || input.players.some((p) => p.axis)) this.idle = 0; else this.idle += dt;
    if (this.mode === "attract") this.updateAttract(dt, input);
    else if (this.mode === "solo" || this.mode === "versus") this.updateRound(dt, input);
    else if (this.mode === "results") this.updateResults(dt, input);
    this.draw(dt);
    requestAnimationFrame((t) => this.frame(t));
  }

  updateAttract(dt, input) {
    this.attractTime += dt;
    this.acc += dt;
    while (this.acc >= STEP) { this.demo.step(this.demoBot(this.demo)); this.acc -= STEP; }
    this.demoView.take(this.demo.drainEvents(), this.demo);
    if (this.demo.over) this.toAttract();
    // Any button starts a solo round; the second player's boost starts versus.
    if (input.p2Boost) this.join(true);
    else if (input.anyPress) this.join(false);
  }

  updateRound(dt, input) {
    if (this.countdown > 0) {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n < this.lastTick) { this.lastTick = n; this.sound.play({ type: n > 0 ? "tick" : "go" }); }
      if (this.countdown <= 0) this.playing = true;
      return;
    }
    // A versus join can still happen in the first seconds of a solo round's countdown;
    // after that, an idle player for 20 seconds sends the booth back to the attract mode.
    if (this.idle > 20) { this.toAttract(); return; }
    this.acc += dt;
    while (this.acc >= STEP) {
      this.climbs.forEach((c, i) => c.step(input.players[i]));
      input.players.forEach((p) => (p.boost = false));
      if (this.ghost) this.ghost.step(this.ghostBot(this.ghost));
      this.acc -= STEP;
    }
    this.climbs.forEach((c, i) => {
      const events = c.drainEvents();
      this.views[i].take(events, c);
      if (i === 0 || this.mode === "versus") events.forEach((e) => this.sound.play(e));
    });
    this.ghost?.drainEvents();
    if (Math.floor(this.climbs[0].time * 2) !== Math.floor((this.climbs[0].time - dt) * 2)) this.broadcast();
    if (this.climbs.every((c) => c.over)) this.toResults();
  }

  toResults() {
    this.setMode("results");
    this.results = this.climbs.map((c) => c.summary());
    this.ghostResult = this.ghost?.summary();
    // Players who make today's top 10 type three initials, one after the other.
    this.entry = this.results.map((r, i) => ({ player: i, letters: [0, 0, 0], at: 0, done: this.board.rankToday(r.score) > 10 }));
    this.resultsTime = 0;
    this.broadcast();
  }

  updateResults(dt, input) {
    this.resultsTime += dt;
    const current = this.entry.find((e) => !e.done);
    if (!current) {
      if (this.resultsTime > 9 || (this.resultsTime > 2 && input.anyPress)) this.toAttract();
      return;
    }
    const p = input.players[this.mode === "results" && this.controls.versus ? current.player : 0];
    this.entryRepeat = (this.entryRepeat || 0) - dt;
    if (p.axis && this.entryRepeat <= 0) {
      current.letters[current.at] = (current.letters[current.at] + (p.axis > 0 ? 1 : 25)) % 26;
      this.entryRepeat = 0.16;
      this.sound.play({ type: "tick" });
    }
    if (p.boost || (!this.controls.versus && input.players[0].boost)) {
      current.at++;
      if (current.at === 3) {
        const name = current.letters.map((i) => LETTERS[i]).join("");
        const r = this.results[current.player];
        this.board.add({ name, score: r.score, metres: r.metres, event: this.settings.eventName });
        current.done = true;
        this.resultsTime = 0;
        this.sound.play({ type: "band" });
      }
    }
    if (this.resultsTime > 30) this.toAttract();
  }

  broadcast() {
    const live = this.climbs && this.mode !== "attract" ? this.climbs.map((c) => ({ score: c.score, metres: c.metres, timeLeft: Math.ceil(c.timeLeft) })) : null;
    this.channel?.postMessage({ type: "live", mode: this.mode, live, event: this.settings.eventName });
  }

  draw(dt) {
    const ctx = this.ctx;
    const vw = innerWidth, vh = innerHeight;
    ctx.fillStyle = "#081226";
    ctx.fillRect(0, 0, vw, vh);
    const lanes = this.mode === "attract" ? 1 : this.climbs.length;
    const laneW = Math.min((vh * W) / VIEW_H, (vw - 40) / lanes - (lanes > 1 ? 10 : 0));
    const laneH = (laneW * VIEW_H) / W;
    const total = laneW * lanes + (lanes - 1) * 20;
    const x0 = (vw - total) / 2, y0 = (vh - laneH) / 2;
    if (this.mode === "attract") {
      this.demoView.draw(ctx, this.demo, x0, y0, laneW, dt, { name: "BOT" });
      this.side(ctx, x0, y0, laneW, laneH);
      return;
    }
    this.climbs.forEach((c, i) => {
      const gx = x0 + i * (laneW + 20);
      const ghost = this.ghost ? this.ghost.player : null;
      this.views[i].draw(ctx, c, gx, y0, laneW, this.mode === "results" ? 0 : dt, { name: this.mode === "versus" ? `P${i + 1}` : "", ghost });
    });
    if (this.countdown > 0) this.banner(ctx, vw, vh, String(Math.ceil(this.countdown)), "Steer, and boost when you fall");
    if (this.mode === "results") this.drawResults(ctx, vw, vh);
    this.side(ctx, x0, y0, total, laneH);
  }

  /** The leaderboard beside the lanes, when the screen is wide enough. */
  side(ctx, x0, y0, laneW, laneH) {
    const room = x0 - 30;
    if (room < 220) return;
    ctx.save();
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(x0 + laneW + 30, y0, Math.min(room, 360), laneH);
    ctx.fillStyle = "#fff";
    ctx.font = "800 26px 'Trebuchet MS', system-ui, sans-serif";
    const sx = x0 + laneW + 50;
    ctx.fillText("TODAY'S BEST", sx, y0 + 46);
    ctx.font = "600 20px system-ui, sans-serif";
    this.board.top(10, { today: true }).forEach((e, i) => {
      ctx.fillStyle = i === 0 ? "#ffd23f" : "#fff";
      ctx.fillText(`${i + 1}. ${e.name}`, sx, y0 + 90 + i * 34);
      ctx.textAlign = "right";
      ctx.fillText(String(e.score), sx + Math.min(room, 360) - 40, y0 + 90 + i * 34);
      ctx.textAlign = "left";
    });
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = "500 16px system-ui, sans-serif";
    ctx.fillText(`Reach ${BANDS[BANDS.length - 1].name.toUpperCase()} at ${BANDS[BANDS.length - 1].at} m`, sx, y0 + laneH - 30);
    ctx.restore();
  }

  banner(ctx, vw, vh, big, small) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, vh / 2 - 90, vw, 180);
    ctx.fillStyle = "#fff";
    ctx.font = "900 96px 'Trebuchet MS', system-ui, sans-serif";
    ctx.fillText(big, vw / 2, vh / 2 + 20);
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.fillText(small, vw / 2, vh / 2 + 66);
    ctx.restore();
  }

  drawResults(ctx, vw, vh) {
    ctx.save();
    ctx.fillStyle = "rgba(4,10,24,0.8)";
    ctx.fillRect(0, 0, vw, vh);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    const versus = this.results.length > 1;
    let title = "TIME!";
    if (versus) {
      const [a, b] = this.results;
      title = a.score === b.score ? "DRAW!" : a.score > b.score ? "PLAYER 1 WINS" : "PLAYER 2 WINS";
    } else if (this.results[0].reachedCloudNine) title = "CLOUD NINE!";
    ctx.font = "900 72px 'Trebuchet MS', system-ui, sans-serif";
    ctx.fillText(title, vw / 2, vh * 0.2);
    this.results.forEach((r, i) => {
      const cx = versus ? vw / 2 + (i ? 1 : -1) * Math.min(260, vw / 4) : vw / 2;
      ctx.fillStyle = COLORS[i];
      ctx.font = "900 64px 'Trebuchet MS', system-ui, sans-serif";
      ctx.fillText(String(r.score), cx, vh * 0.36);
      ctx.fillStyle = "#fff";
      ctx.font = "600 22px system-ui, sans-serif";
      ctx.fillText(`${r.metres} m · ${r.stars} stars · best streak ${r.bestCombo}`, cx, vh * 0.36 + 40);
      ctx.fillText(`Reached ${r.band}`, cx, vh * 0.36 + 72);
      const e = this.entry[i];
      if (!e.done || e.at === 3) {
        const letters = e.letters.map((k) => LETTERS[k]);
        ctx.font = "900 60px ui-monospace, monospace";
        letters.forEach((l, k) => {
          ctx.fillStyle = !e.done && k === e.at ? "#ffd23f" : "#fff";
          ctx.fillText(l, cx - 50 + k * 50, vh * 0.62);
        });
        ctx.font = "600 18px system-ui, sans-serif";
        ctx.fillStyle = "#fff";
        if (!e.done) ctx.fillText("Top 10 today! Steer to pick a letter, boost to confirm", cx, vh * 0.62 + 40);
      }
    });
    if (this.ghostResult) {
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.font = "600 20px system-ui, sans-serif";
      const beat = this.results[0].score > this.ghostResult.score;
      ctx.fillText(beat ? `You beat the bot (${this.ghostResult.score})!` : `The bot scored ${this.ghostResult.score}. Try again!`, vw / 2, vh * 0.85);
    }
    ctx.restore();
  }
}

window.booth = new Booth(document.getElementById("game"));
