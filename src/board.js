// The second-screen leaderboard. It reads the same scores as the game on this computer
// and updates live while a round is played.
import { ScoreBoard } from "./scores.js";

const board = new ScoreBoard(localStorage);
const list = (el, entries) => {
  el.replaceChildren(...entries.map((e, i) => {
    const li = document.createElement("li");
    const who = document.createElement("span");
    who.textContent = `${i + 1}. ${e.name}`;
    const pts = document.createElement("span");
    pts.textContent = `${e.score}`;
    li.append(who, pts);
    return li;
  }));
  if (!entries.length) { const li = document.createElement("li"); li.textContent = "No climbs yet. Be the first!"; el.append(li); }
};
function render() {
  board.entries = board.load();
  list(document.getElementById("today"), board.top(10, { today: true }));
  list(document.getElementById("all"), board.top(10));
}
render();
window.addEventListener("storage", render);
if ("BroadcastChannel" in window) {
  new BroadcastChannel("updraft").onmessage = ({ data }) => {
    if (data.type === "scores") render();
    if (data.type === "live") {
      document.getElementById("event").textContent = data.event || "";
      const live = document.getElementById("live");
      if (!data.live || data.mode === "attract") live.textContent = "";
      else if (data.mode === "results") live.textContent = "Round over!";
      else live.textContent = data.live.map((p, i) => `${data.live.length > 1 ? `P${i + 1} ` : "Now playing: "}${p.score} pts · ${p.metres} m`).join("   ·   ") + `   ·   ${data.live[0].timeLeft}s left`;
    }
  };
}
