// Sound effects made with the Web Audio API, so there are no audio files to license.
export class Sound {
  constructor() { this.ctx = null; this.on = true; }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    this.ctx?.resume?.();
  }

  tone(freq, dur = 0.08, type = "square", gain = 0.06, slide = 0) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  play(e) {
    switch (e.type) {
      case "bounce": this.tone(330 + Math.min(e.combo, 20) * 18, 0.07, "triangle", 0.05); break;
      case "spring": this.tone(300, 0.25, "triangle", 0.07, 700); break;
      case "break": this.tone(160, 0.12, "sawtooth", 0.04, -80); break;
      case "star": this.tone(880, 0.06, "square", 0.04); this.tone(1320, 0.08, "square", 0.03); break;
      case "updraft": case "boost": this.tone(220, 0.2, "sawtooth", 0.04, 500); break;
      case "clutch": this.tone(523, 0.1); this.tone(784, 0.18, "square", 0.05); break;
      case "zap": this.tone(90, 0.3, "sawtooth", 0.07, -40); break;
      case "fall": this.tone(400, 0.35, "triangle", 0.05, -300); break;
      case "band": this.tone(659, 0.12, "triangle", 0.06); this.tone(988, 0.25, "triangle", 0.05); break;
      case "end": this.tone(523, 0.15, "triangle", 0.06); this.tone(392, 0.3, "triangle", 0.06); break;
      case "tick": this.tone(660, 0.05, "square", 0.04); break;
      case "go": this.tone(990, 0.25, "square", 0.05); break;
      default: break;
    }
  }
}
