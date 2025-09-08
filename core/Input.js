export class Input {
  constructor(
    pointerLockControls,
    {
      walk = 12,
      sprint = 22,
      vertical = 12,
      accel = 80,
      damping = 12,
      minY = 1.0,
      deadZone = 1e-3,
      clearOnUnlock = true,
    } = {}
  ) {
    this.ctrl = pointerLockControls;
    this.walk = walk;
    this.sprint = sprint;
    this.vertical = vertical;
    this.accel = accel;
    this.damping = damping;
    this.minY = minY;
    this.deadZone = deadZone;
    this.clearOnUnlock = clearOnUnlock;

    this.keys = {
      w: false,
      a: false,
      s: false,
      d: false,
      shift: false,
      space: false,
      ctrl: false,
    };
    this.vel = { f: 0, r: 0, u: 0 };

    const ignoreIfTyping = (e) => {
      const t = e.target;
      if (!t) return false;
      const tag = (t.tagName || "").toLowerCase();
      const isEditable =
        t.isContentEditable ||
        tag === "input" ||
        tag === "textarea" ||
        tag === "select";
      return isEditable;
    };

    window.addEventListener("keydown", (e) => {
      if (ignoreIfTyping(e)) return;
      this.setKey(e.code, true);
      this.tryLockOnKey();
    });

    window.addEventListener("keyup", (e) => {
      if (ignoreIfTyping(e)) return;
      this.setKey(e.code, false);
    });

    document.addEventListener("pointerlockchange", () => {
      if (!this.ctrl.isLocked && this.clearOnUnlock) this.resetMotion();
    });

    window.addEventListener("blur", () => this.resetMotion());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.resetMotion();
    });

    const canvas = document.querySelector("canvas.webgl");
    const panel = document.querySelector(".panel");

    const requestLock = (e) => {
      const inPanel = panel && (panel === e.target || panel.contains(e.target));
      if (!inPanel && !this.ctrl.isLocked) {
        try {
          this.ctrl.lock();
        } catch {}
      }
    };
    canvas?.addEventListener("click", requestLock);

    if (panel) {
      ["mousedown", "mouseup", "click"].forEach((ev) =>
        panel.addEventListener(ev, (e) => e.stopPropagation())
      );
    }
  }

  setKey(code, v) {
    if (code === "KeyW") this.keys.w = v;
    else if (code === "KeyA") this.keys.a = v;
    else if (code === "KeyS") this.keys.s = v;
    else if (code === "KeyD") this.keys.d = v;
    else if (code === "ShiftLeft" || code === "ShiftRight") this.keys.shift = v;
    else if (code === "Space") this.keys.space = v;
    else if (code === "ControlLeft" || code === "ControlRight")
      this.keys.ctrl = v;
  }

  tryLockOnKey() {
    if (
      !this.ctrl.isLocked &&
      (this.keys.w ||
        this.keys.a ||
        this.keys.s ||
        this.keys.d ||
        this.keys.space ||
        this.keys.ctrl)
    ) {
      try {
        this.ctrl.lock();
      } catch {}
    }
  }

  resetMotion() {
    for (const k in this.keys) this.keys[k] = false;
    this.vel.f = 0;
    this.vel.r = 0;
    this.vel.u = 0;
  }

  update(dt) {
    if (!this.ctrl.isLocked) return;

    const base = this.keys.shift ? this.sprint : this.walk;

    let f = (this.keys.w ? 1 : 0) + (this.keys.s ? -1 : 0);
    let r = (this.keys.d ? 1 : 0) + (this.keys.a ? -1 : 0);
    let u = (this.keys.space ? 1 : 0) + (this.keys.ctrl ? -1 : 0);

    const len = Math.hypot(f, r);
    if (len > 1e-6) {
      f = (f / len) * base;
      r = (r / len) * base;
    } else {
      f = 0;
      r = 0;
    }
    u *= this.vertical;

    const ax = this.accel * (r - this.vel.r) - this.damping * this.vel.r;
    const az = this.accel * (f - this.vel.f) - this.damping * this.vel.f;
    const ay = this.accel * (u - this.vel.u) - this.damping * this.vel.u;

    this.vel.r += ax * dt;
    this.vel.f += az * dt;
    this.vel.u += ay * dt;

    if (Math.abs(this.vel.f) < this.deadZone) this.vel.f = 0;
    if (Math.abs(this.vel.r) < this.deadZone) this.vel.r = 0;
    if (Math.abs(this.vel.u) < this.deadZone) this.vel.u = 0;

    const distF = this.vel.f * dt;
    const distR = this.vel.r * dt;
    const distU = this.vel.u * dt;
    if (distF) this.ctrl.moveForward(distF);
    if (distR) this.ctrl.moveRight(distR);

    const rig = this.ctrl.getObject();
    rig.position.y += distU;
    if (rig.position.y < this.minY) rig.position.y = this.minY;
  }
}
