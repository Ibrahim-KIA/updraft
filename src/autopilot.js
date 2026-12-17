// A computer climber for the attract mode and the solo "beat the bot" ghost. It aims for
// the nearest reachable platform above and boosts when it would otherwise fall out.
import { W, VIEW_H } from "./game.js";

export function autopilot(skill = 1) {
  let cooldown = 0;
  return (climb) => {
    const p = climb.player;
    cooldown -= 1;
    // Next target: the lowest live platform a little above the climber.
    let target = null;
    for (const pl of climb.platforms) {
      if (!pl.alive || pl.y < p.y - 10) continue;
      if (!target || pl.y < target.y) target = pl;
    }
    if (p.vy < 0) {
      // Falling: aim for the best platform below that we can still reach.
      let below = null;
      for (const pl of climb.platforms) {
        if (!pl.alive || pl.y > p.y) continue;
        if (!below || pl.y > below.y) below = pl;
      }
      if (below) target = below;
    }
    let axis = 0;
    if (target) {
      let dx = target.x - p.x;
      if (Math.abs(dx) > W / 2) dx -= Math.sign(dx) * W;   // the lane wraps
      axis = Math.abs(dx) < 8 ? 0 : Math.max(-1, Math.min(1, dx / 60)) * skill;
    }
    // Falling with no platform it can still steer onto, or about to drop out of view: boost.
    let reachable = false;
    if (p.vy < 0 && target && target.y <= p.y) {
      const dy = p.y - target.y;
      const t = (Math.sqrt(p.vy * p.vy + 2 * 1900 * dy) + p.vy) / 1900;
      let dx = target.x - p.x;
      if (Math.abs(dx) > W / 2) dx -= Math.sign(dx) * W;
      reachable = Math.abs(dx) < 400 * t * skill + target.w / 2;
    }
    let boost = false;
    if (cooldown <= 0 && climb.charges > 0 && p.vy < -200 && (!reachable || p.y < climb.cameraY + VIEW_H * 0.18)) {
      boost = true;
      cooldown = 40;
    }
    return { axis, boost };
  };
}
