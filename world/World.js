import * as THREE from "three";
import { PointerLockControls } from "three/examples/jsm/controls/PointerLockControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Sky } from "three/examples/jsm/objects/Sky.js";

export class World {
  constructor(canvas) {
    this.canvas = canvas;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xa0c4ff);

    this.camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.1,
      5000
    );
    this.camera.position.set(12, 6, 12);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.controls = new PointerLockControls(
      this.camera,
      this.renderer.domElement
    );
    this.scene.add(this.controls.getObject());

    const sun = new THREE.DirectionalLight(0xffffff, 1.0);
    sun.position.set(30, 60, 30);
    this.scene.add(sun);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.35));

    const sky = new Sky();
    sky.scale.setScalar(4500);
    this.scene.add(sky);
    const u = sky.material.uniforms;
    u["turbidity"].value = 8;
    u["rayleigh"].value = 2;
    u["mieCoefficient"].value = 0.005;
    u["mieDirectionalG"].value = 0.8;
    const phi = THREE.MathUtils.degToRad(90 - 45);
    const theta = THREE.MathUtils.degToRad(135);
    const sunVec = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
    u["sunPosition"].value.copy(sunVec);
    sun.position.copy(sunVec.clone().multiplyScalar(1000));

    let groundMat;
    try {
      const tex = new THREE.TextureLoader().load(
        "/assets/textures/ground.jpg",
        (t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(800, 800);
          t.anisotropy = 8;
        }
      );
      groundMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
    } catch {
      groundMat = new THREE.MeshStandardMaterial({
        color: 0xdddddd,
        roughness: 1,
      });
    }
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(20000, 20000),
      groundMat
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    this.scene.add(ground);

    this.projectileGroup = new THREE.Group();
    this.scene.add(this.projectileGroup);

    this.projectileModelOffset = new THREE.Group();
    this.projectileGroup.add(this.projectileModelOffset);
    this.projectileGroup.visible = false;
    const gltf = new GLTFLoader();
    gltf.load(
      "/assets/models/bomb/source/Bomb.glb",
      (m) => {
        const obj = m.scene;

        obj.scale.setScalar(0.5);

        obj.rotation.set(0, 0, 0);

        this.projectileModelOffset.add(obj);

        this.projectileModelOffset.rotation.set(0, Math.PI + 50, Math.PI / 2);
      },
      undefined,
      () => {
        const g = new THREE.CapsuleGeometry(0.3, 1.2, 8, 16);
        const mat = new THREE.MeshStandardMaterial({
          color: 0xcc3344,
          roughness: 0.5,
          metalness: 0.2,
        });
        const dummy = new THREE.Mesh(g, mat);
        dummy.rotation.set(0, 0, 0);
        this.projectileModelOffset.add(dummy);

        this.projectileModelOffset.rotation.set(0, Math.PI, Math.PI / 2);
      }
    );

    this.listener = new THREE.AudioListener();
    this.camera.add(this.listener);
    this.fireSound = new THREE.Audio(this.listener);
    this.landSound = new THREE.Audio(this.listener);
    const audioLoader = new THREE.AudioLoader();
    audioLoader.load(
      "/assets/audio/fire.mp3",
      (buf) => this.fireSound.setBuffer(buf),
      undefined,
      () => {}
    );
    audioLoader.load(
      "/assets/audio/land.mp3",
      (buf) => this.landSound.setBuffer(buf),
      undefined,
      () => {}
    );
  }

  orientProjectile(vel) {
    const speed = Math.hypot(vel.x, vel.y);
    if (speed < 1e-6) return;

    const angle = Math.atan2(vel.y, vel.x);

    this.projectileGroup.rotation.set(0, 0, angle);

    const bank = THREE.MathUtils.clamp(-vel.y * 0.02, -0.35, 0.35);
    this.projectileGroup.rotation.x = bank;
  }

  playFire() {
    if (this.fireSound?.buffer) {
      this.fireSound.setVolume(0.7);
      this.fireSound.play();
    }
  }
  playLand() {
    if (this.landSound?.buffer) {
      this.landSound.setVolume(0.8);
      this.landSound.play();
    }
  }

  resize() {
    const w = window.innerWidth,
      h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
