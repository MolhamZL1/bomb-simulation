import * as THREE from "three";

export class Projectile {
  constructor({
    v0 = 120,
    angleDeg = 55,
    g = 9.81,
    h0 = 0,
    useDrag = true,
    Cd = 0.35,
    area = 0.045,
    rho = 1.225,
    mass = 50,
    dt = 1 / 120,
    substeps = 4,
  } = {}) {
    this.params = {
      v0,
      angleDeg,
      g,
      h0,
      useDrag,
      Cd,
      area,
      rho,
      mass,
      dt,
      substeps,
    };
    const th = (angleDeg * Math.PI) / 180;
    this.position = new THREE.Vector3(0, h0, 0);
    this.velocity = new THREE.Vector3(v0 * Math.cos(th), v0 * Math.sin(th), 0);
    this.alive = true;
    this.t = 0;
  }

  reset(opts = {}) {
    this.params = { ...this.params, ...opts };
    const { v0, angleDeg, h0 } = this.params;
    const th = (angleDeg * Math.PI) / 180;
    this.position.set(0, h0, 0);
    this.velocity.set(v0 * Math.cos(th), v0 * Math.sin(th), 0);
    this.t = 0;
    this.alive = true;
  }

  analyticXY(t) {
    const { v0, angleDeg, g, h0 } = this.params;
    const th = (angleDeg * Math.PI) / 180;
    const vx = v0 * Math.cos(th);
    const vy0 = v0 * Math.sin(th);
    const x = vx * t;
    const y = h0 + vy0 * t - 0.5 * g * t * t;
    const vy = vy0 - g * t;
    return { x, y, vx, vy };
  }

  flightTime() {
    const { v0, angleDeg, g, h0 } = this.params;
    const a = -0.5 * g,
      b = v0 * Math.sin((angleDeg * Math.PI) / 180),
      c = h0;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return 0;
    const t1 = (-b + Math.sqrt(disc)) / (2 * a);
    const t2 = (-b - Math.sqrt(disc)) / (2 * a);
    return Math.max(t1, t2);
  }

  buildTrajectory() {
    const pts = [];
    const { useDrag, dt, substeps } = this.params;

    if (!useDrag) {
      const T = Math.max(0.01, this.flightTime());
      const steps = 240;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * T;
        const { x, y } = this.analyticXY(t);
        pts.push(new THREE.Vector3(x, Math.max(0, y), 0));
      }
      return pts;
    }

    // Drag: semi-implicit Euler + substeps
    const { Cd, area, rho, mass, g, angleDeg, v0 } = this.params;
    let x = 0,
      y = this.position.y;
    const th = (angleDeg * Math.PI) / 180;
    let vx = v0 * Math.cos(th);
    let vy = v0 * Math.sin(th);

    pts.push(new THREE.Vector3(x, Math.max(0, y), 0));

    const h = dt / substeps;
    let steps = 0;
    while (y >= 0 && steps < 20000) {
      for (let s = 0; s < substeps; s++) {
        const v = Math.max(1e-6, Math.hypot(vx, vy));
        const Fd = 0.5 * rho * v * v * Cd * area;
        const ax = -(Fd / mass) * (vx / v);
        const ay = -g - (Fd / mass) * (vy / v);
        vx += ax * h;
        vy += ay * h;
        x += vx * h;
        y += vy * h;
        if (y <= 0) break;
      }
      pts.push(new THREE.Vector3(x, Math.max(0, y), 0));
      steps++;
    }
    return pts;
  }

  update() {
    if (!this.alive) return;
    const { dt, useDrag, g, Cd, area, rho, mass, substeps } = this.params;

    if (!useDrag) {
      this.t += dt;
      const { x, y, vx, vy } = this.analyticXY(this.t);
      if (y <= 0) {
        this.alive = false;
        return;
      }
      this.position.set(x, y, 0);
      this.velocity.set(vx, vy, 0);
      return;
    }

    const h = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      const v = Math.max(1e-6, this.velocity.length());
      const Fd = 0.5 * rho * v * v * Cd * area;
      const ax = -(Fd / mass) * (this.velocity.x / v);
      const ay = -g - (Fd / mass) * (this.velocity.y / v);
      this.velocity.x += ax * h;
      this.velocity.y += ay * h;
      this.position.x += this.velocity.x * h;
      this.position.y += this.velocity.y * h;
      this.t += h;
      if (this.position.y <= 0) {
        this.alive = false;
        break;
      }
    }
  }
}
