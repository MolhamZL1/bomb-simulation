import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export class Cannon {
  constructor(
    scene,
    {
      path = "/assets/models/cannon.glb",
      scale = 1,
      rotateYDeg = 0,
      barrelAxis = "x",
      muzzleOffset = 0.2,
      allowElevation = false,
    } = {}
  ) {
    this.scene = scene;
    this.opts = {
      path,
      scale,
      rotateYDeg,
      barrelAxis,
      muzzleOffset,
      allowElevation,
    };

    this.container = new THREE.Group();
    this.scene.add(this.container);

    this.root = new THREE.Group();
    this.container.add(this.root);

    this.pivot = new THREE.Group();
    this.pivot.position.set(0, 1.4, 0);
    this.container.add(this.pivot);

    this.model = null;
    this.barrelRef = null;
    this.muzzleRef = null;

    this._load();
  }

  _load() {
    const loader = new GLTFLoader();
    loader.load(
      this.opts.path,
      (gltf) => {
        this.model = gltf.scene;
        this.model.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = false;
            o.receiveShadow = true;
          }
        });

        this.barrelRef = this._findAny(this.model, [
          "Barrel",
          "barrel",
          "Gun",
          "GunBarrel",
          "tube",
        ]);
        this.muzzleRef = this._findAny(this.model, [
          "Muzzle",
          "muzzle",
          "MuzzlePoint",
          "MuzzleFlash",
          "MuzzleLocator",
        ]);

        if (this.barrelRef) {
          this.barrelRef.updateWorldMatrix(true, false);
          const worldPos = new THREE.Vector3();
          const worldQuat = new THREE.Quaternion();
          const worldScl = new THREE.Vector3();
          this.barrelRef.matrixWorld.decompose(worldPos, worldQuat, worldScl);

          const parent = this.barrelRef.parent;
          this.pivot.add(this.barrelRef);
          this.barrelRef.position.copy(
            this.pivot.worldToLocal(worldPos.clone())
          );
          this.barrelRef.quaternion.copy(worldQuat);
          this.barrelRef.scale.copy(worldScl);

          if (parent && parent !== this.pivot) this.root.add(this.model);
        } else {
          this.root.add(this.model);
        }

        this.container.position.set(0, 0, 0);
        this.setScale(this.opts.scale);
        this.setYawDeg(this.opts.rotateYDeg);

        if (!this.opts.allowElevation) this.pivot.rotation.z = 0;
      },
      undefined,
      (err) => {
        console.warn("Failed to load cannon model:", err);
      }
    );
  }

  _findAny(root, names) {
    let found = null;
    root.traverse((o) => {
      if (found) return;
      if (o.name) {
        for (const n of names) {
          if (o.name.toLowerCase().includes(n.toLowerCase())) {
            found = o;
            break;
          }
        }
      }
    });
    return found;
  }

  setScale(s) {
    this.opts.scale = s;
    this.container.scale.setScalar(s);
  }

  setYawDeg(deg) {
    this.opts.rotateYDeg = deg;
    this.container.rotation.y = THREE.MathUtils.degToRad(deg);
  }

  setElevationDeg(deg) {
    if (!this.opts.allowElevation) {
      this.pivot.rotation.z = 0;
      return;
    }
    this.pivot.rotation.z = THREE.MathUtils.degToRad(deg);
  }

  getMuzzleWorldPosition() {
    if (this.muzzleRef) {
      const p = new THREE.Vector3();
      this.muzzleRef.getWorldPosition(p);
      return p;
    }

    const target = this.barrelRef || this.model;
    if (!target) return new THREE.Vector3(0, 0, 0);

    const bbWorld = new THREE.Box3().setFromObject(target);
    const center = new THREE.Vector3();
    bbWorld.getCenter(center);

    const p = center.clone();
    if (this.opts.barrelAxis.toLowerCase() === "x") p.x = bbWorld.max.x;
    else p.z = bbWorld.max.z;

    const scaleFactor = this.container?.scale?.x ?? 1;
    const off = this.opts.muzzleOffset * scaleFactor;
    if (this.opts.barrelAxis.toLowerCase() === "x") p.x += off;
    else p.z += off;

    return p;
  }
}
