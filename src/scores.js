// The booth leaderboard: kept in this browser, shared live with the leaderboard screen
// on a second monitor, and exportable as CSV for prize draws.
const KEY = "updraft-scores-v1";
const MAX = 500;

export function localDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export class ScoreBoard {
  constructor(storage = globalThis.localStorage, channel = null) {
    this.storage = storage;
    this.channel = channel;
    this.entries = this.load();
  }

  load() {
    try { const a = JSON.parse(this.storage?.getItem(KEY) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; }
  }

  save() {
    try { this.storage?.setItem(KEY, JSON.stringify(this.entries.slice(-MAX))); } catch { /* storage full or private */ }
    this.channel?.postMessage({ type: "scores" });
  }

  /** Initials are three letters A to Z; anything else is cleaned out. */
  static cleanName(name) {
    const n = String(name || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
    return n.padEnd(3, "A");
  }

  add({ name, score, metres, event = "" }, now = new Date()) {
    const entry = { name: ScoreBoard.cleanName(name), score: Math.max(0, Math.round(score)), metres: Math.max(0, Math.round(metres)), date: localDate(now), event: String(event).slice(0, 40), at: now.toISOString() };
    this.entries.push(entry);
    this.save();
    return entry;
  }

  top(n = 10, { today = false } = {}, now = new Date()) {
    const d = localDate(now);
    return this.entries.filter((e) => !today || e.date === d).sort((a, b) => b.score - a.score || a.at.localeCompare(b.at)).slice(0, n);
  }

  /** Where a score would place today (1 = best), so the game knows to ask for initials. */
  rankToday(score, now = new Date()) {
    return this.top(1e6, { today: true }, now).filter((e) => e.score > score).length + 1;
  }

  clearToday(now = new Date()) {
    const d = localDate(now);
    this.entries = this.entries.filter((e) => e.date !== d);
    this.save();
  }

  csv() {
    const rows = [["name", "score", "metres", "date", "event", "time"], ...this.entries.map((e) => [e.name, e.score, e.metres, e.date, e.event, e.at])];
    return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n") + "\n";
  }
}
