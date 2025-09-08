export class HUD {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.t = $("hud_t");
    this.x = $("hud_x");
    this.y = $("hud_y");
    this.v = $("hud_speed");
    this.vx = $("hud_vx");
    this.vy = $("hud_vy");
  }
  update(projectile) {
    if (!projectile) return;
    this.t.textContent = projectile.t.toFixed(2);
    this.x.textContent = projectile.position.x.toFixed(2);
    this.y.textContent = Math.max(0, projectile.position.y).toFixed(2);
    const vx = projectile.velocity.x,
      vy = projectile.velocity.y;
    const sp = Math.hypot(vx, vy);
    this.v.textContent = sp.toFixed(2);
    this.vx.textContent = vx.toFixed(2);
    this.vy.textContent = vy.toFixed(2);
  }
}
