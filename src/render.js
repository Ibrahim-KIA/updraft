// Draws one climb into a lane of the canvas. Everything is drawn in code, so the game
// ships with no image files and no third-party art.
import { W, VIEW_H, BANDS, PX_PER_M } from "./game.js";

// Sky colours for each band: top and bottom of the gradient.
const SKIES = [
  ["#7cc4ff", "#ffe2b8"], ["#3fa7ff", "#bfe6ff"], ["#1e8fff", "#9fd8ff"],
  ["#ff9f43", "#ffe08a"], ["#ff5f6d", "#ffc371"], ["#5b2a86", "#ff7e5f"],
  ["#0b1a3a", "#3a2a6b"], ["#04121f", "#1b5e57"], ["#0a0f2c", "#7b3fe4"],
];

function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(",")})`;
}

/** The sky colours at an altitude, blended smoothly between bands. */
export function skyAt(metres) {
  let i = 0;
  while (i + 1 < BANDS.length && metres >= BANDS[i + 1].at) i++;
  const next = Math.min(i + 1, SKIES.length - 1);
  const span = (BANDS[next].at - BANDS[i].at) || 1;
  const t = next === i ? 0 : Math.min(1, Math.max(0, (metres - BANDS[i].at) / span));
  return [mix(SKIES[i][0], SKIES[next][0], t), mix(SKIES[i][1], SKIES[next][1], t)];
}

export class LaneView {
  constructor(color, label) {
    this.color = color;
    this.label = label;
    this.particles = [];
    this.callouts = [];
    this.shake = 0;
    this.stars = Array.from({ length: 60 }, (_, i) => ({ x: (i * 97) % W, y: (i * 173) % VIEW_H, s: 1 + (i % 3) }));
  }

  /** React to the climb's events with particles and short callouts. */
  take(events, climb) {
    for (const e of events) {
      if (e.type === "bounce" || e.type === "spring") this.burst(e.x, e.y, e.type === "spring" ? 18 : 6, "#ffffff");
      if (e.type === "break") this.burst(e.x, e.y, 14, "#8a93a6");
      if (e.type === "star") { this.burst(e.x, e.y, 12, "#ffd23f"); }
      if (e.type === "updraft") { this.burst(e.x, e.y, 14, "#6ff7ff"); this.say("+BOOST", "#6ff7ff"); }
      if (e.type === "clutch") { this.say("CLUTCH!", "#ffd23f"); this.burst(e.x, e.y, 24, "#ffd23f"); }
      if (e.type === "boost") this.burst(e.x, e.y, 10, "#6ff7ff");
      if (e.type === "zap") { this.say("ZAPPED", "#ff5f6d"); this.shake = 10; }
      if (e.type === "fall") this.say("RESPAWN", "#ffffff");
      if (e.type === "streak") this.say(`STREAK x${e.combo}`, "#ffffff");
      if (e.type === "band") this.say(e.name.toUpperCase(), e.name === "Cloud Nine" ? "#ffd23f" : "#ffffff", 2.2);
    }
  }

  burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 180;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.4, color });
    }
  }

  say(text, color, seconds = 1.2) { this.callouts.push({ text, color, life: seconds, total: seconds }); }

  /** Draw the climb into ctx, inside the rectangle (x0, y0, width) scaled to fit. */
  draw(ctx, climb, x0, y0, width, dt, { name = "", ghost = null } = {}) {
    const scale = width / W;
    const h = VIEW_H * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, width, h);
    ctx.clip();
    const sh = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    this.shake = Math.max(0, this.shake - dt * 30);
    ctx.translate(x0 + sh, y0);
    ctx.scale(scale, scale);
    const metres = climb.cameraY / PX_PER_M;
    const [top, bottom] = skyAt(metres);
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, VIEW_H);
    // Stars fade in as the sky darkens.
    const night = Math.max(0, Math.min(1, (metres - BANDS[5].at) / (BANDS[6].at - BANDS[5].at)));
    if (night > 0) {
      ctx.fillStyle = `rgba(255,255,255,${0.8 * night})`;
      for (const s of this.stars) {
        const y = (s.y + climb.cameraY * 0.05 * s.s) % VIEW_H;
        ctx.fillRect(s.x, y, s.s, s.s);
      }
    }
    // Far clouds drift slowly for depth.
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    for (let i = 0; i < 5; i++) {
      const y = ((i * 211 + climb.cameraY * 0.3) % (VIEW_H + 200)) - 100;
      this.puff(ctx, (i * 131 + climb.time * 8) % (W + 160) - 80, y, 70);
    }
    const sy = (wy) => VIEW_H - (wy - climb.cameraY);
    for (const pl of climb.platforms) {
      if (!pl.alive) continue;
      this.platform(ctx, pl, sy(pl.y), climb.time);
    }
    for (const k of climb.pickups) {
      const y = sy(k.y) + Math.sin(climb.time * 4 + k.id) * 4;
      if (k.kind === "star") this.star(ctx, k.x, y, 11, "#ffd23f");
      else this.updraft(ctx, k.x, y, climb.time);
    }
    for (const hz of climb.hazards) {
      const hx = hz.x + Math.sin(climb.time * 2 + hz.phase) * 40;
      this.thunder(ctx, hx, sy(hz.y), hz.r, climb.time);
    }
    if (ghost) this.climber(ctx, ghost.x, sy(ghost.y), 1, "rgba(255,255,255,0.35)", false);
    const p = climb.player;
    this.climber(ctx, p.x, sy(p.y), p.face, this.color, p.stun > 0);
    for (const q of this.particles) {
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= 300 * dt; q.life -= dt;
      ctx.globalAlpha = Math.max(0, q.life);
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x - 2, sy(q.y) - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter((q) => q.life > 0);
    this.hud(ctx, climb, name);
    this.drawCallouts(ctx, dt);
    ctx.restore();
  }

  puff(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.5, 0, 7);
    ctx.arc(x + r * 0.45, y + 6, r * 0.4, 0, 7);
    ctx.arc(x - r * 0.45, y + 8, r * 0.36, 0, 7);
    ctx.fill();
  }

  platform(ctx, pl, y, t) {
    const colors = { cloud: "#ffffff", drift: "#e6f4ff", storm: "#8a93a6", spring: "#fff3c4" };
    ctx.fillStyle = colors[pl.kind];
    const w = pl.w;
    ctx.beginPath();
    ctx.ellipse(pl.x, y, w / 2, 11, 0, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pl.x - w * 0.18, y - 7, w * 0.16, 0, 7);
    ctx.arc(pl.x + w * 0.12, y - 9, w * 0.2, 0, 7);
    ctx.fill();
    if (pl.kind === "storm") {
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pl.x - 6, y + 4); ctx.lineTo(pl.x + 2, y + 12); ctx.lineTo(pl.x - 2, y + 12); ctx.lineTo(pl.x + 6, y + 22);
      ctx.stroke();
    }
    if (pl.kind === "spring") {
      ctx.fillStyle = "#ff9f43";
      ctx.fillRect(pl.x - 10, y - 26 - Math.abs(Math.sin(t * 6)) * 3, 20, 7);
      ctx.strokeStyle = "#ff9f43";
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { ctx.moveTo(pl.x - 8, y - 18 + i * 4); ctx.lineTo(pl.x + 8, y - 16 + i * 4); }
      ctx.stroke();
    }
  }

  star(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.fill();
  }

  updraft(ctx, x, y, t) {
    ctx.strokeStyle = "#6ff7ff";
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const o = ((t * 30 + i * 8) % 24) - 12;
      ctx.beginPath();
      ctx.moveTo(x - 9, y + 6 + o / 3 - i * 7); ctx.lineTo(x, y - 3 + o / 3 - i * 7); ctx.lineTo(x + 9, y + 6 + o / 3 - i * 7);
      ctx.stroke();
    }
  }

  thunder(ctx, x, y, r, t) {
    ctx.fillStyle = "#3b4256";
    this.puff(ctx, x, y, r * 2.2);
    if (Math.sin(t * 9 + x) > 0.4) {
      ctx.strokeStyle = "#ffd23f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y + 10); ctx.lineTo(x - 6, y + 22); ctx.lineTo(x + 4, y + 22); ctx.lineTo(x - 4, y + 36);
      ctx.stroke();
    }
  }

  /** The climber: a round flyer with goggles and a scarf that trails behind. */
  climber(ctx, x, y, face, color, stunned) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.arc(-4 * face, 5, 13, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = "#1c2333";
    ctx.fillRect(-14, -8, 28, 9);
    ctx.fillStyle = stunned ? "#ff5f6d" : "#9ff0ff";
    ctx.fillRect(-11 + 3 * face, -6, 9, 5);
    ctx.fillRect(2 + 3 * face, -6, 9, 5);
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath();
    ctx.moveTo(-6 * face, 10);
    ctx.quadraticCurveTo(-26 * face, 14, -34 * face, 6 + Math.sin(Date.now() / 90) * 4);
    ctx.lineTo(-30 * face, 14);
    ctx.quadraticCurveTo(-20 * face, 18, -4 * face, 15);
    ctx.fill();
    ctx.restore();
  }

  hud(ctx, climb, name) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(0, 0, W, 64);
    ctx.fillStyle = "#fff";
    ctx.font = "700 30px 'Trebuchet MS', system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(`${climb.score}`, 14, 24);
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.fillText(`${climb.metres} m · ${BANDS[climb.band].name}${name ? " · " + name : ""}`, 14, 50);
    ctx.textAlign = "right";
    ctx.font = "700 30px 'Trebuchet MS', system-ui, sans-serif";
    const left = Math.ceil(climb.timeLeft);
    ctx.fillStyle = left <= 10 ? "#ff5f6d" : "#fff";
    ctx.fillText(`${left}s`, W - 14, 24);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < climb.charges ? "#6ff7ff" : "rgba(255,255,255,0.25)";
      ctx.fillRect(W - 14 - (3 - i) * 22, 44, 18, 10);
    }
    if (climb.combo >= 3) {
      ctx.textAlign = "center";
      ctx.font = "800 18px system-ui, sans-serif";
      ctx.fillStyle = "#ffd23f";
      ctx.fillText(`x${climb.combo}`, W / 2, 40);
    }
  }

  drawCallouts(ctx, dt) {
    let y = VIEW_H * 0.32;
    for (const c of this.callouts) {
      c.life -= dt;
      const a = Math.min(1, c.life * 3);
      const grow = 1 + (1 - c.life / c.total) * 0.15;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.textAlign = "center";
      ctx.font = `900 ${Math.round(40 * grow)}px 'Trebuchet MS', system-ui, sans-serif`;
      ctx.lineWidth = 6;
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.strokeText(c.text, W / 2, y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, W / 2, y);
      ctx.restore();
      y += 52;
    }
    this.callouts = this.callouts.filter((c) => c.life > 0).slice(-3);
  }
}
