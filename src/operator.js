// Booth settings and the staff panel (Ctrl+Shift+O): round length, sound, event name,
// clearing today's scores, exporting scores and opening the leaderboard screen.
const KEY = "updraft-settings-v1";

export class Settings {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    let saved = {};
    try { saved = JSON.parse(storage?.getItem(KEY) || "{}"); } catch { /* defaults */ }
    this.roundSeconds = [30, 45, 60, 90].includes(saved.roundSeconds) ? saved.roundSeconds : 60;
    this.sound = saved.sound !== false;
    this.eventName = typeof saved.eventName === "string" ? saved.eventName.slice(0, 40) : "";
  }

  save() {
    try { this.storage?.setItem(KEY, JSON.stringify({ roundSeconds: this.roundSeconds, sound: this.sound, eventName: this.eventName })); } catch { /* ignore */ }
  }
}

export function openOperatorPanel(booth) {
  const dialog = document.getElementById("operator");
  const s = booth.settings;
  dialog.querySelector("#op-seconds").value = String(s.roundSeconds);
  dialog.querySelector("#op-sound").checked = s.sound;
  dialog.querySelector("#op-event").value = s.eventName;
  dialog.querySelector("#op-count").textContent = String(booth.board.top(1e6, { today: true }).length);
  dialog.onclose = () => {
    s.roundSeconds = Number(dialog.querySelector("#op-seconds").value);
    s.sound = dialog.querySelector("#op-sound").checked;
    s.eventName = dialog.querySelector("#op-event").value.trim().slice(0, 40);
    s.save();
    booth.sound.on = s.sound;
  };
  dialog.querySelector("#op-clear").onclick = () => {
    if (confirm("Clear today's scores from this computer?")) { booth.board.clearToday(); dialog.querySelector("#op-count").textContent = "0"; }
  };
  dialog.querySelector("#op-export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([booth.board.csv()], { type: "text/csv" }));
    a.download = `updraft-scores-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };
  dialog.querySelector("#op-full").onclick = () => document.documentElement.requestFullscreen?.();
  dialog.showModal();
}
