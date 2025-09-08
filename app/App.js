import * as THREE from "three";
import { World } from "../world/World.js";
import { Cannon } from "../world/Cannon.js";
import { Projectile } from "../physics/Projectile.js";
import { HUD } from "../core/HUD.js";
import { Input } from "../core/Input.js";

export class App {
  constructor() {
    this.canvas = document.querySelector("canvas.webgl");

    this.last = performance.now();
    this.acc = 0;
    this.fixed = 1 / 120;

    this.running = false;
    this.wasAlive = false;

    this.world = new World(this.canvas);

    this.cannon = new Cannon(this.world.scene, {
      path: "/assets/models/cannon.glb",
      scale: 40.0,
      rotateYDeg: 180,
      barrelAxis: "x",
      muzzleOffset: 0.2,
      allowElevation: true,
    });

    this.projectile = new Projectile({ useDrag: true, substeps: 4 });

    this.hud = new HUD();

    this.input = new Input(this.world.controls, {
      walk: 100,
      sprint: 70,
      vertical: 100,
      accel: 80,
      damping: 12,
      minY: 1.0,
    });

    this.ui = this.bindUI();

    window.addEventListener("resize", () => this.world.resize());
  }

  start() {
    this.last = performance.now();
    requestAnimationFrame((now) => this.animate(now));
  }

  bindUI() {
    const $ = (id) => document.getElementById(id);
    const ui = {
      v0Range: $("v0Range"),
      v0: $("v0"),
      angRange: $("angRange"),
      angle: $("angle"),
      h0Range: $("h0Range"),
      h0: $("h0"),
      gRange: $("gRange"),
      g: $("g"),
      drag: $("drag"),
      cd: $("cd"),
      area: $("area"),
      rho: $("rho"),
      mass: $("mass"),
      dragFields: $("dragFields"),
      fire: $("fire"),
      stats: $("stats"),
    };

    ui.drag.checked = true;
    ui.dragFields.style.display = "block";

    const sync = (a, b) => {
      a.addEventListener("input", () => (b.value = a.value));
      b.addEventListener("input", () => (a.value = b.value));
    };
    sync(ui.v0Range, ui.v0);
    sync(ui.angRange, ui.angle);
    sync(ui.h0Range, ui.h0);
    sync(ui.gRange, ui.g);

    ui.drag.addEventListener("change", () => {
      ui.dragFields.style.display = ui.drag.checked ? "block" : "none";
      this.projectile.params.useDrag = ui.drag.checked;
      if (ui.stats) ui.stats.textContent = ui.drag.checked ? "السحب مفعّل" : "";
    });

    const onChange = () => {
      const ang = parseFloat(ui.angle.value);
      if (Number.isFinite(ang)) this.cannon.setElevationDeg(ang);
    };

    ["v0", "angle", "h0", "g", "cd", "area", "rho", "mass"].forEach((id) => {
      const el = ui[id];
      if (!el) return;
      el.addEventListener("change", onChange);
      el.addEventListener("input", () => {
        if (!this.running) onChange();
      });
    });

    ui.fire.addEventListener("click", () => {
      this.running = true;

      this.projectile.reset({
        v0: parseFloat(ui.v0.value),
        angleDeg: parseFloat(ui.angle.value),
        h0: parseFloat(ui.h0.value),
        g: parseFloat(ui.g.value),
        useDrag: ui.drag.checked,
        Cd: parseFloat(ui.cd?.value || this.projectile.params.Cd),
        area: parseFloat(ui.area?.value || this.projectile.params.area),
        rho: parseFloat(ui.rho?.value || this.projectile.params.rho),
        mass: parseFloat(ui.mass?.value || this.projectile.params.mass),
      });

      const muzzle = this.cannon.getMuzzleWorldPosition();
      const h0 = parseFloat(ui.h0.value) || 0;
      this.projectile.position.set(muzzle.x, muzzle.y + h0, muzzle.z);
      this.world.projectileGroup.position.copy(this.projectile.position);

      this.world.projectileGroup.visible = true;
      this.world.playFire();

      if (ui.stats) {
        if (!this.projectile.params.useDrag) {
          const T = this.projectile.flightTime();
          const th = (this.projectile.params.angleDeg * Math.PI) / 180;
          const range = this.projectile.params.v0 * Math.cos(th) * T;
          const hmax =
            muzzle.y +
            h0 +
            Math.pow(this.projectile.params.v0 * Math.sin(th), 2) /
              (2 * this.projectile.params.g);
          ui.stats.innerHTML = `T≈ ${T.toFixed(2)}s — R≈ ${range.toFixed(
            2
          )}m — Hmax≈ ${hmax.toFixed(2)}m`;
        } else {
          ui.stats.textContent = "السحب مفعّل";
        }
      }
    });

    this.cannon.setElevationDeg(parseFloat(ui.angle.value));
    this.world.projectileGroup.visible = false;

    return ui;
  }

  animate(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.acc += dt;

    this.input.update(dt);

    while (this.acc >= this.fixed) {
      if (this.running) {
        if (this.projectile.alive) {
          this.projectile.update();
          this.world.projectileGroup.position.copy(this.projectile.position);
          this.world.orientProjectile(this.projectile.velocity);
          this.wasAlive = true;
        } else if (this.wasAlive) {
          this.wasAlive = false;
          this.running = false;
          this.world.playLand();
          this.world.projectileGroup.visible = false;
        }
      }
      this.acc -= this.fixed;
    }

    this.hud.update(this.projectile);
    this.world.render();
    requestAnimationFrame((t) => this.animate(t));
  }
}
