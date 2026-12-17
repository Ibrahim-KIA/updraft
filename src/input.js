// Keyboard, gamepad and touch controls for up to two players. Each player reads as
// {axis: -1..1, boost: true for one frame when pressed}; anyPress is true for one frame
// when any button is pressed, for the menus.
const KEYS = {
  solo: { left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"], boost: ["KeyW", "Space", "ArrowUp", "Enter"] },
  p1: { left: ["KeyA"], right: ["KeyD"], boost: ["KeyW", "Space"] },
  p2: { left: ["ArrowLeft"], right: ["ArrowRight"], boost: ["ArrowUp", "Enter"] },
};

export class Controls {
  constructor(target = window) {
    this.down = new Set();
    this.pressed = new Set();
    this.touch = [{ axis: 0, boost: false }, { axis: 0, boost: false }];
    this.anyPress = false;
    this.versus = false;
    this.prevPads = [[], []];
    target.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!this.down.has(e.code)) { this.pressed.add(e.code); this.anyPress = true; }
      this.down.add(e.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    });
    target.addEventListener("keyup", (e) => this.down.delete(e.code));
    target.addEventListener("blur", () => this.down.clear());
  }

  /** Hook an on-screen pad: data-player, and buttons with data-act left, right or boost. */
  bindTouchPad(el) {
    const player = Number(el.dataset.player || 0);
    const held = new Map();
    const update = () => {
      const acts = [...held.values()];
      this.touch[player].axis = (acts.includes("right") ? 1 : 0) - (acts.includes("left") ? 1 : 0);
    };
    el.addEventListener("pointerdown", (e) => {
      const act = e.target.closest("[data-act]")?.dataset.act;
      if (!act) return;
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      held.set(e.pointerId, act);
      if (act === "boost") this.touch[player].boost = true;
      this.anyPress = true;
      update();
    });
    const up = (e) => { held.delete(e.pointerId); update(); };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }

  readKeys(map) {
    const hold = (codes) => codes.some((c) => this.down.has(c));
    return {
      axis: (hold(map.right) ? 1 : 0) - (hold(map.left) ? 1 : 0),
      boost: map.boost.some((c) => this.pressed.has(c)),
    };
  }

  readPad(i) {
    const pad = (navigator.getGamepads ? navigator.getGamepads() : [])[i];
    if (!pad) return { axis: 0, boost: false };
    const buttons = pad.buttons.map((b) => b.pressed);
    const was = this.prevPads[i];
    this.prevPads[i] = buttons;
    if (buttons.some((b, k) => b && !was[k])) this.anyPress = true;
    const stick = Math.abs(pad.axes[0] || 0) > 0.25 ? pad.axes[0] : 0;
    const dpad = (buttons[15] ? 1 : 0) - (buttons[14] ? 1 : 0);
    return { axis: dpad || stick, boost: [0, 1, 7].some((k) => buttons[k] && !was[k]) };
  }

  /** Read both players for this frame, then clear the one-frame presses. */
  poll() {
    const k1 = this.readKeys(this.versus ? KEYS.p1 : KEYS.solo);
    const k2 = this.readKeys(KEYS.p2);
    const g1 = this.readPad(0), g2 = this.readPad(1);
    const merge = (a, b, t) => ({ axis: a.axis || b.axis || t.axis, boost: a.boost || b.boost || t.boost });
    const players = [merge(k1, g1, this.touch[0]), merge(k2, g2, this.touch[1])];
    const anyPress = this.anyPress;
    this.pressed.clear();
    this.anyPress = false;
    this.touch.forEach((t) => (t.boost = false));
    return { players, anyPress, p2Boost: players[1].boost };
  }
}
