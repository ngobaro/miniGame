import * as THREE from "three";
import { SLOT_COLORS, TILE_COLORS } from "./config";
import { makeTextSprite } from "./avatars";

const THEMES: Record<string, { top: number; top2: number; side: number; sky: number; water: number }> = {
  lobby:    { top: 0xf3d28a, top2: 0xe9c274, side: 0x8b5a2b, sky: 0xffc98a, water: 0x2a7fd4 },
  bomb:     { top: 0x7b8294, top2: 0x6d7486, side: 0x3b3f48, sky: 0x586079, water: 0x1d2433 },
  race:     { top: 0xd8c288, top2: 0xcdb87c, side: 0x7a6a40, sky: 0x9fd8ff, water: 0x2a7fd4 },
  mushroom: { top: 0x5fae4a, top2: 0x56a042, side: 0x6b4a2b, sky: 0xa8e0ff, water: 0x2a7fd4 },
  paint:    { top: 0xf4f4f4, top2: 0xe4e4e4, side: 0x9a9aa8, sky: 0xffe3f1, water: 0x7ab8ff },
  tiles:    { top: 0xffc94d, top2: 0xffb92e, side: 0xb8741a, sky: 0x87ceeb, water: 0x2a7fd4 },
  hill:     { top: 0x9a6be0, top2: 0x8a5bd0, side: 0x4a2f7a, sky: 0xcfa8ff, water: 0x3b2a8f },
  meteor:   { top: 0x8a7a6a, top2: 0x7a6a5a, side: 0x3e342b, sky: 0x5a3a3a, water: 0x2a1a1a },
  tag:      { top: 0xff9eb8, top2: 0xff8aa8, side: 0x9a4a5a, sky: 0xffd1dc, water: 0x2a7fd4 },
  colors:   { top: 0xffffff, top2: 0xeeeeee, side: 0x666666, sky: 0xbfe6ff, water: 0x2a7fd4 },
  sweeper:  { top: 0x66d9c9, top2: 0x58c9b9, side: 0x2a6a62, sky: 0x9fe8ff, water: 0x1f6fb0 },
  basket:   { top: 0xc98f4e, top2: 0xbd8444, side: 0x7a4a1e, sky: 0x3a4a7a, water: 0x222a44 },
};

function checkerTex(c1: number, c2: number, repX: number, repY: number) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const ctx = cv.getContext("2d")!;
  const css = (c: number) => "#" + c.toString(16).padStart(6, "0");
  ctx.fillStyle = css(c1); ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = css(c2); ctx.fillRect(0, 0, 32, 32); ctx.fillRect(32, 32, 32, 32);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function stripeTex(reps: number) {
  const cv = document.createElement("canvas");
  cv.width = 64; cv.height = 16;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#ff4d4d"; ctx.fillRect(0, 0, 64, 16);
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 32, 16);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(reps, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bầu trời hoàng hôn dạng gradient */
function skyTexture() {
  const cv = document.createElement("canvas");
  cv.width = 4; cv.height = 256;
  const ctx = cv.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#ff8a5c");
  g.addColorStop(0.45, "#ffc27a");
  g.addColorStop(0.8, "#ffe6b0");
  g.addColorStop(1, "#fff3d6");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Fx { obj: THREE.Object3D; life: number; max: number; kind: string }

export class World {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, 1, 0.1, 600);
  renderer = new THREE.WebGLRenderer({ antialias: true });

  private arena = new THREE.Group();
  private arenaKey = "";
  private tileMeshes: THREE.Mesh[] = [];
  private tileMode = "";
  private ents = new Map<string, THREE.Object3D>();
  private fx: Fx[] = [];
  private water: THREE.Mesh;
  private sun: THREE.DirectionalLight;
  private gameId = "lobby";
  private fit = { dist: 40, cx: 0, cz: 0 };
  private camPos = new THREE.Vector3(0, 30, 30);
  private camLook = new THREE.Vector3();
  private bounds = { minX: -10, maxX: 10, minZ: -7, maxZ: 7 };
  private menuMode = false;
  private ambient!: THREE.AmbientLight;
  private scenery!: THREE.Group;
  private sceneryGround!: THREE.Mesh;
  private skyTex = skyTexture();

  constructor() {
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.id = "game-canvas";
    document.body.prepend(r.domElement);

    this.scene.background = new THREE.Color(THEMES.lobby.sky);
    this.scene.fog = new THREE.Fog(THEMES.lobby.sky, 120, 320);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.75);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xffffff, 0.9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 120;
    this.scene.add(this.sun, this.sun.target);

    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900),
      new THREE.MeshStandardMaterial({ color: THEMES.lobby.water })
    );
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = -8;
    this.scene.add(this.water);
    this.scene.add(this.arena);
    this.scenery = this.buildScenery();
    this.scenery.visible = false;
    this.scene.add(this.scenery);

    addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize() {
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.computeFit();
  }

  // ---------------------------------------------------------------- arena

  /** Cảnh ngoài trời hoàng hôn: mặt đất, cây mùa thu, đá, hoa, mặt trời, đồi xa */
  private buildScenery() {
    const g = new THREE.Group();
    const rand = rng(11);

    const ground = new THREE.Mesh(new THREE.CircleGeometry(95, 56), new THREE.MeshStandardMaterial({ color: 0xe0ac4c }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    g.add(ground);
    this.sceneryGround = ground;

    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
    const place = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, ry = 0) => {
      q.setFromEuler(new THREE.Euler(0, ry, 0));
      m4.compose(pos.set(x, y, z), q, sc.set(sx, sy, sz));
      mesh.setMatrixAt(i, m4);
    };

    const spots: { x: number; z: number; s: number }[] = [];
    for (let i = 0; i < 70 && spots.length < 44; i++) {
      const a = rand() * Math.PI * 2, r = 17 + rand() * 42;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (z > -1) continue;
      spots.push({ x, z, s: 0.8 + rand() * 0.9 });
    }
    const n = spots.length;
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x6b3f22 }), n);
    const cones1 = new THREE.InstancedMesh(new THREE.ConeGeometry(2.4, 3.6, 9), new THREE.MeshStandardMaterial({ color: 0xffffff }), n);
    const cones2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.8, 3.0, 9), new THREE.MeshStandardMaterial({ color: 0xffffff }), n);
    const palette = [0xe8742c, 0xd9482c, 0xf2b630, 0xc9622c, 0x9aa83a].map((c) => new THREE.Color(c));
    spots.forEach((t, i) => {
      place(trunks, i, t.x, 1.1 * t.s, t.z, t.s);
      place(cones1, i, t.x, 3.9 * t.s, t.z, t.s);
      place(cones2, i, t.x, 5.7 * t.s, t.z, t.s);
      const c = palette[Math.floor(rand() * palette.length)];
      cones1.setColorAt(i, c);
      cones2.setColorAt(i, c.clone().offsetHSL(0.01, 0, 0.06));
    });
    for (const m of [trunks, cones1, cones2]) { m.castShadow = true; g.add(m); }

    const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x9a7a5a, flatShading: true }), 22);
    for (let i = 0; i < 22; i++) {
      const a = rand() * Math.PI * 2, r = 14 + rand() * 40, k = 0.6 + rand() * 1.6;
      place(rocks, i, Math.cos(a) * r, 0.3 * k, -Math.abs(Math.sin(a) * r) - 4, k, k * 0.7, k, rand() * 6);
    }
    rocks.castShadow = true;
    g.add(rocks);

    const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff }), 120);
    const fcol = [0xff7aa8, 0xffffff, 0xffe45e, 0xff944d].map((c) => new THREE.Color(c));
    for (let i = 0; i < 120; i++) {
      const a = rand() * Math.PI * 2, r = 12 + rand() * 38;
      place(flowers, i, Math.cos(a) * r, 0.12, Math.sin(a) * r > 6 ? -Math.sin(a) * r : Math.sin(a) * r, 0.8 + rand() * 0.6);
      flowers.setColorAt(i, fcol[Math.floor(rand() * fcol.length)]);
    }
    g.add(flowers);

    // đồi xa + mặt trời
    const hillMat = [0xc9743a, 0xb8602e, 0xd98a44].map((c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true }));
    [[-60, 24], [-20, 30], [35, 26], [75, 22]].forEach(([x, r], i) => {
      const h = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.8, 6), hillMat[i % 3]);
      h.position.set(x, r * 0.35, -92 - (i % 2) * 8);
      g.add(h);
    });
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(12, 32), new THREE.MeshBasicMaterial({ color: 0xfff1c0, fog: false }));
    sunDisc.position.set(-22, 34, -120);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(26, 32), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.35, fog: false }));
    halo.position.set(-22, 34, -121);
    g.add(halo, sunDisc);
    return g;
  }

  /** Ánh sáng ấm (phòng chờ / menu) hay trung tính (khi chơi) */
  private setMood(warm: boolean, sky: number) {
    this.ambient.color.set(warm ? 0xffe6c8 : 0xffffff);
    this.ambient.intensity = warm ? 0.85 : 0.75;
    this.sun.color.set(warm ? 0xffd49a : 0xffffff);
    this.sun.intensity = warm ? 1.05 : 0.9;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.set(warm ? 0xf7c98a : sky);
    fog.near = warm ? 45 : 120;
    fog.far = warm ? 170 : 320;
    this.scene.background = warm ? this.skyTex : new THREE.Color(sky);
  }

  setMenuMode(on: boolean) {
    this.menuMode = on;
    this.arena.visible = !on;
    this.water.visible = false;
    if (on) {
      this.setMood(true, 0xffc98a);
      this.scenery.visible = true;
      this.scenery.position.y = 0;
      this.camera.fov = 46;
      this.camera.position.set(0, 4.2, 15.5);
      this.camera.lookAt(0, 1.5, 0);
      this.camera.updateProjectionMatrix();
      this.sun.position.set(10, 22, 12);
      this.sun.target.position.set(0, 0, 0);
      const sc = this.sun.shadow.camera;
      sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16;
      sc.updateProjectionMatrix();
    } else {
      this.camera.fov = 60;
      this.camera.updateProjectionMatrix();
      this.arenaKey = ""; // buộc dựng lại sàn + ánh sáng đúng chế độ
    }
  }

  setArena(s: any) {
    const key = `${s.gameId}|${s.round}|${s.minX}|${s.maxX}|${s.minZ}|${s.maxZ}|${s.gridW}|${s.walls}`;
    if (key === this.arenaKey) return;
    this.arenaKey = key;
    this.gameId = s.gameId;
    this.bounds = { minX: s.minX, maxX: s.maxX, minZ: s.minZ, maxZ: s.maxZ };

    // dọn arena cũ
    this.arena.traverse((o: any) => {
      o.geometry?.dispose?.();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: any) => { m.map?.dispose?.(); m.dispose(); });
    });
    this.arena.clear();
    this.tileMeshes = [];
    for (const o of this.ents.values()) this.scene.remove(o);
    this.ents.clear();

    const th = THEMES[s.gameId] ?? THEMES.lobby;
    const lobby = s.gameId === "lobby";
    this.setMood(lobby, th.sky);
    this.scenery.visible = lobby;
    this.scenery.position.y = -1.5;
    this.water.visible = !lobby;
    (this.water.material as THREE.MeshStandardMaterial).color.set(th.water);

    const W = s.maxX - s.minX, D = s.maxZ - s.minZ;
    const cx = (s.minX + s.maxX) / 2, cz = (s.minZ + s.maxZ) / 2;

    if (s.gameId !== "tiles" && s.gameId !== "colors") {
      const top = new THREE.MeshStandardMaterial({ map: checkerTex(th.top, th.top2, W / 4, D / 4) });
      const side = new THREE.MeshStandardMaterial({ color: th.side });
      const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 1.5, D), [side, side, top, side, side, side]);
      floor.position.set(cx, -0.75, cz);
      floor.receiveShadow = true;
      this.arena.add(floor);

      // tường chắn (chỉ khi game có tường; không tường thì bị đẩy ra mép là rơi)
      const wallMat = new THREE.MeshStandardMaterial({ color: th.side });
      const mk = (w: number, d: number, x: number, z: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), wallMat);
        m.position.set(x, 0.45, z);
        m.castShadow = true; m.receiveShadow = true;
        this.arena.add(m);
      };
      if (s.walls) {
        mk(W + 0.8, 0.4, cx, s.minZ - 0.2); mk(W + 0.8, 0.4, cx, s.maxZ + 0.2);
        mk(0.4, D, s.minX - 0.2, cz); mk(0.4, D, s.maxX + 0.2, cz);
      } else {
        // viền sáng báo hiệu mép sàn
        const edge = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
        const strip = (w: number, d: number, x: number, z: number) => {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), edge);
          m.rotation.x = -Math.PI / 2; m.position.set(x, 0.035, z);
          this.arena.add(m);
        };
        strip(W, 0.35, cx, s.minZ + 0.18); strip(W, 0.35, cx, s.maxZ - 0.18);
        strip(0.35, D, s.minX + 0.18, cz); strip(0.35, D, s.maxX - 0.18, cz);
      }
    }

    if (s.gameId === "race") {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      line.rotation.x = -Math.PI / 2; line.position.set(cx, 0.03, s.maxZ - 4.5);
      this.arena.add(line);
    }
    if (s.gameId === "basket") {
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.45, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(cx, 0.03, cz);
      const mid = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.14), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      mid.rotation.x = -Math.PI / 2; mid.position.set(cx, 0.03, cz);
      this.arena.add(ring, mid);
    }

    // lưới gạch
    this.tileMode = "";
    if (s.gridW > 0) {
      const n = s.gridW, ts = s.tileSize;
      if (s.gameId === "tiles" || s.gameId === "colors") {
        this.tileMode = s.gameId;
        for (let i = 0; i < n * n; i++) {
          const m = new THREE.Mesh(
            new THREE.BoxGeometry(ts - 0.08, 0.7, ts - 0.08),
            new THREE.MeshStandardMaterial({ color: ((i % n) + Math.floor(i / n)) % 2 ? th.top : th.top2 })
          );
          m.position.set(s.minX + ((i % n) + 0.5) * ts, -0.35, s.minZ + (Math.floor(i / n) + 0.5) * ts);
          m.userData = { base: m.position.clone(), baseColor: (m.material as THREE.MeshStandardMaterial).color.getHex(), fall: 0 };
          m.castShadow = true; m.receiveShadow = true;
          this.arena.add(m);
          this.tileMeshes.push(m);
        }
      } else {
        this.tileMode = "paint";
        for (let i = 0; i < n * n; i++) {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(ts - 0.06, ts - 0.06), new THREE.MeshStandardMaterial({ color: 0xffffff }));
          m.rotation.x = -Math.PI / 2;
          m.position.set(s.minX + ((i % n) + 0.5) * ts, 0.025, s.minZ + (Math.floor(i / n) + 0.5) * ts);
          m.visible = false;
          m.receiveShadow = true;
          this.arena.add(m);
          this.tileMeshes.push(m);
        }
      }
    }

    this.computeFit();
  }

  // ---------------------------------------------------------------- tiles

  syncTiles(s: any, dt: number) {
    if (!this.tileMeshes.length) return;
    const t = performance.now() / 1000;
    for (let i = 0; i < this.tileMeshes.length; i++) {
      const v = s.tiles[i] ?? 0;
      const m = this.tileMeshes[i];
      const mt = m.material as THREE.MeshStandardMaterial;
      if (this.tileMode === "colors") {
        const u = m.userData;
        if (v > 0) { m.visible = true; m.position.copy(u.base); u.fall = 0; mt.color.setHex(TILE_COLORS[v % 7]); }
        else { u.fall += dt * 14; m.position.set(u.base.x, u.base.y - u.fall * (1 + u.fall * 0.2), u.base.z); m.visible = m.position.y > -9; }
      } else if (this.tileMode === "paint") {
        if (v > 0) { m.visible = true; mt.color.setHex(SLOT_COLORS[(v - 1) % 10]); }
        else m.visible = false;
      } else {
        const u = m.userData;
        if (v === 0) { m.visible = true; m.position.copy(u.base); mt.color.setHex(u.baseColor); u.fall = 0; }
        else if (v === 1) {
          m.position.set(u.base.x + Math.sin(t * 60 + i) * 0.05, u.base.y, u.base.z + Math.cos(t * 55 + i) * 0.05);
          mt.color.setHex(0xff5a3c);
        } else {
          u.fall += dt * 14;
          m.position.set(u.base.x, u.base.y - u.fall * (1 + u.fall * 0.2), u.base.z);
          m.visible = m.position.y > -9;
        }
      }
    }
  }

  // ---------------------------------------------------------------- entities

  syncEntities(s: any, time: number) {
    const seen = new Set<string>();
    s.entities.forEach((e: any, id: string) => {
      seen.add(id);
      let o = this.ents.get(id);
      if (!o) {
        o = this.createEntity(e);
        this.ents.set(id, o);
        this.scene.add(o);
      }
      this.updateEntity(o, e, id, time);
    });
    for (const [id, o] of this.ents) {
      if (!seen.has(id)) { this.scene.remove(o); this.ents.delete(id); }
    }
  }

  private createEntity(e: any): THREE.Object3D {
    const g = new THREE.Group();
    const m = (c: number, extra: any = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...extra });

    switch (e.kind) {
      case "mush": {
        const cap = [0xe8432e, 0xffcf33, 0x8a4fd1][e.a] ?? 0xe8432e;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.5, 12), m(0xf5ead0));
        stem.position.y = 0.25;
        const top = new THREE.Mesh(
          new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          m(cap, e.a === 1 ? { emissive: 0x886600 } : {})
        );
        top.position.y = 0.45;
        g.add(stem, top);
        const spot = e.a === 2 ? 0x9dff6a : 0xffffff;
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), m(spot));
          s.position.set(Math.cos(a) * 0.33, 0.7, Math.sin(a) * 0.33);
          g.add(s);
        }
        const s0 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), m(spot));
        s0.position.set(0, 0.96, 0);
        g.add(s0);
        g.scale.setScalar(1.6);
        g.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : 0));
        break;
      }
      case "ball": {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), m(0xff8a1f));
        b.castShadow = true;
        const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.012, 6, 24), m(0x222222));
        const r2 = r1.clone(); r2.rotation.y = Math.PI / 2;
        g.add(b, r1, r2);
        break;
      }
      case "bar": {
        const w = e.a * 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, 0.9), [
          m(0xffffff), m(0xffffff), new THREE.MeshStandardMaterial({ map: stripeTex(w / 1) }),
          m(0xffffff), new THREE.MeshStandardMaterial({ map: stripeTex(w / 1) }), new THREE.MeshStandardMaterial({ map: stripeTex(w / 1) }),
        ]);
        bar.position.y = 0.45;
        bar.castShadow = true;
        g.add(bar);
        break;
      }
      case "boost": {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(e.a, 28), new THREE.MeshBasicMaterial({ color: 0x57e86b, transparent: true, opacity: 0.8 }));
        disc.rotation.x = -Math.PI / 2; disc.position.y = 0.04;
        g.add(disc);
        for (let i = 0; i < 2; i++) {
          const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.7, 3), new THREE.MeshBasicMaterial({ color: 0xffffff }));
          arrow.rotation.x = -Math.PI / 2; arrow.position.set(0, 0.08, -0.5 + i * 0.9);
          arrow.name = "arrow";
          g.add(arrow);
        }
        break;
      }
      case "finish": {
        const w = e.a;
        const cv = document.createElement("canvas"); cv.width = 128; cv.height = 32;
        const cx = cv.getContext("2d")!;
        for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { cx.fillStyle = (x + y) % 2 ? "#111" : "#fff"; cx.fillRect(x * 8, y * 8, 8, 8); }
        const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, 2), new THREE.MeshBasicMaterial({ map: tex }));
        floor.rotation.x = -Math.PI / 2; floor.position.y = 0.04;
        const banner = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 1.1, 0.3), new THREE.MeshBasicMaterial({ map: tex }));
        banner.position.y = 5.2;
        g.add(floor, banner);
        for (const sx of [-1, 1]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 5.8, 8), m(0xeeeeee));
          pole.position.set(sx * (w / 2 + 0.5), 2.9, 0);
          pole.castShadow = true;
          g.add(pole);
        }
        const lab = makeTextSprite("🏁 ĐÍCH 🏁", "#ffffff", "rgba(0,0,0,0.55)", 384, 80, 44);
        lab.scale.set(7, 1.5, 1); lab.position.y = 7;
        g.add(lab);
        break;
      }
      case "zone": {
        const r = e.a;
        const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: 0xffd633, transparent: true, opacity: 0.35 }));
        disc.rotation.x = -Math.PI / 2; disc.position.y = 0.04;
        const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.25, r, 48), new THREE.MeshBasicMaterial({ color: 0xfff08a, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r, 7, 32, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
        );
        beam.position.y = 3.5;
        const crown = makeTextSprite("👑", "#fff", "none", 128, 128, 90);
        crown.scale.set(2.2, 2.2, 1); crown.position.y = 5;
        g.add(disc, ring, beam, crown);
        break;
      }
      case "meteor": {
        const r = e.a;
        const warn = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.25 }));
        warn.rotation.x = -Math.PI / 2; warn.position.y = 0.04; warn.name = "warn";
        const edge = new THREE.Mesh(new THREE.RingGeometry(r - 0.2, r, 36), new THREE.MeshBasicMaterial({ color: 0xff5a2a, side: THREE.DoubleSide }));
        edge.rotation.x = -Math.PI / 2; edge.position.y = 0.06;
        const core = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24), new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.35 }));
        core.rotation.x = -Math.PI / 2; core.position.y = 0.07;
        const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), new THREE.MeshStandardMaterial({ color: 0x4a3a35, emissive: 0xff4400, emissiveIntensity: 0.9 }));
        rock.name = "rock"; rock.castShadow = true;
        g.add(warn, edge, core, rock);
        break;
      }
      case "sweeper": {
        const w = e.a * 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, 1.0), [
          m(0xffffff), m(0xffffff), new THREE.MeshStandardMaterial({ map: stripeTex(w / 1.2) }),
          m(0xffffff), new THREE.MeshStandardMaterial({ map: stripeTex(w / 1.2) }), new THREE.MeshStandardMaterial({ map: stripeTex(w / 1.2) }),
        ]);
        bar.position.y = 0.45; bar.castShadow = true;
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 1.2, 20), m(0x333333));
        hub.position.y = 0.6;
        g.add(bar, hub);
        break;
      }
      case "hoop": {
        const a = e.a; // hướng nhìn vào sân
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 28), m(0xff6a00));
        rim.rotation.x = Math.PI / 2;
        const net = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 0.5, 0.9, 14, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.8 })
        );
        net.position.y = -0.5;
        const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 0.15), m(0xffffff, { transparent: true, opacity: 0.65 }));
        board.position.set(0, 0.6, -a * 1.3);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.17), m(0xff4d4d));
        inner.position.set(0, 0.35, -a * 1.3);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.45), m(0xff6a00));
        arm.position.set(0, 0, -a * 1.1);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, e.y + 0.8, 8), m(0x888888));
        pole.position.set(0, -e.y / 2 + 0.4, -a * 1.55);
        g.add(rim, net, board, inner, arm, pole);
        g.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : 0));
        break;
      }
    }
    return g;
  }

  private updateEntity(o: THREE.Object3D, e: any, id: string, time: number) {
    switch (e.kind) {
      case "mush": {
        const ph = id.length * 1.7 + e.x;
        o.position.set(e.x, 0.04 + Math.abs(Math.sin(time * 2.5 + ph)) * 0.06, e.z);
        if (e.a === 1) o.rotation.y = time * 2;
        break;
      }
      case "ball": {
        o.position.set(e.x, e.y, e.z);
        o.rotation.x += 0.15; o.rotation.z += 0.1;
        break;
      }
      case "bar": o.position.set(e.x, 0, e.z); break;
      case "zone": {
        o.position.set(e.x, 0, e.z);
        const k = 1 + Math.sin(time * 4) * 0.03;
        o.scale.set(k, 1, k);
        break;
      }
      case "meteor": {
        o.position.set(e.x, 0, e.z);
        const total = e.owner || 1;
        const f = Math.max(0, Math.min(1, e.b / total)); // 1 -> vừa xuất hiện, 0 -> chạm đất
        const rock = o.getObjectByName("rock");
        if (rock) { rock.position.y = 1.3 + f * f * 22; rock.rotation.x += 0.1; rock.rotation.y += 0.07; }
        const warn = o.getObjectByName("warn") as THREE.Mesh | undefined;
        if (warn) (warn.material as THREE.MeshBasicMaterial).opacity = 0.2 + (1 - f) * 0.35 + Math.sin(time * 18) * 0.05;
        break;
      }
      case "sweeper": {
        o.position.set(0, 0, 0);
        o.rotation.y = -e.b;
        break;
      }
      case "boost": {
        o.position.set(e.x, 0, e.z);
        o.children.forEach((c) => { if (c.name === "arrow") c.visible = Math.sin(time * 8 + c.position.z * 3) > -0.2; });
        break;
      }
      default: o.position.set(e.x, e.kind === "hoop" ? e.y : 0, e.z);
    }
  }

  // ---------------------------------------------------------------- hiệu ứng

  addFx(kind: "boom" | "splash" | "hit", x: number, z: number) {
    if (kind === "hit") {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.5, 0.8, 24),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      ring.position.set(x, 1.4, z);
      ring.rotation.x = -Math.PI / 2;
      ring.userData.billboard = true;
      this.scene.add(ring);
      this.fx.push({ obj: ring, life: 0.35, max: 0.35, kind: "hit" });
      return;
    }
    const color = kind === "boom" ? 0xff8a1f : 0x9fd8ff;
    const mesh = new THREE.Mesh(
      kind === "boom" ? new THREE.SphereGeometry(1, 16, 12) : new THREE.RingGeometry(0.6, 1, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    if (kind === "splash") mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, kind === "boom" ? 1.5 : -7.5, z);
    this.scene.add(mesh);
    this.fx.push({ obj: mesh, life: 0.7, max: 0.7, kind });
  }

  popText(text: string, x: number, z: number, color = "#ffe45e") {
    const sp = makeTextSprite(text, color, "none", 256, 96, 64);
    sp.scale.set(4, 1.5, 1);
    sp.position.set(x, 4, z);
    this.scene.add(sp);
    this.fx.push({ obj: sp, life: 1.1, max: 1.1, kind: "pop" });
  }

  private updateFx(dt: number) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.life -= dt;
      const k = 1 - f.life / f.max;
      if (f.kind === "boom") { f.obj.scale.setScalar(1 + k * 3.6); }
      else if (f.kind === "splash") { f.obj.scale.setScalar(1 + k * 8); }
      else if (f.kind === "hit") { f.obj.scale.setScalar(1 + k * 3.5); f.obj.quaternion.copy(this.camera.quaternion); }
      else { f.obj.position.y += dt * 2.5; }
      const mat = (f.obj as any).material;
      if (mat) mat.opacity = Math.max(0, 1 - k);
      if (f.life <= 0) {
        this.scene.remove(f.obj);
        (f.obj as any).geometry?.dispose?.();
        mat?.dispose?.();
        this.fx.splice(i, 1);
      }
    }
  }

  // ---------------------------------------------------------------- camera

  private static DIR = new THREE.Vector3(0, 24, 20).normalize();

  /** Tìm khoảng cách camera nhỏ nhất để thấy trọn sàn */
  private computeFit() {
    const b = this.bounds;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    // khi hình bị dịch sang phải (nhường chỗ cho panel) thì giới hạn bên phải hẹp lại
    const xLimit = this.shift ? Math.max(0.45, 1 - (2 * (this.shift + 18)) / innerWidth) : 0.94;
    const cam = new THREE.PerspectiveCamera(60, this.camera.aspect, 0.1, 600);
    const pts: THREE.Vector3[] = [];
    for (const x of [b.minX, b.maxX]) for (const z of [b.minZ, b.maxZ]) for (const y of [0, 3]) pts.push(new THREE.Vector3(x, y, z));
    let lo = 8, hi = 400;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      cam.position.set(cx, 0, cz).addScaledVector(World.DIR, mid);
      cam.lookAt(cx, 0, cz);
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const ok = pts.every((p) => { const v = p.clone().project(cam); return Math.abs(v.x) < xLimit && Math.abs(v.y) < 0.88; });
      if (ok) hi = mid; else lo = mid;
    }
    this.fit = { dist: hi, cx, cz };
  }

  /** focus: vị trí người chơi (dùng cho game đua) */
  updateCamera(dt: number, focus: { x: number; z: number } | null) {
    if (this.menuMode) return;
    const target = new THREE.Vector3();
    const look = new THREE.Vector3();
    let sunC = { x: this.fit.cx, z: this.fit.cz };
    let ext = Math.max(this.bounds.maxX - this.bounds.minX, this.bounds.maxZ - this.bounds.minZ) / 2 + 6;

    if (this.gameId === "race" && focus) {
      const fz = Math.max(this.bounds.minZ + 4, Math.min(this.bounds.maxZ - 6, focus.z));
      target.set(0, 15, fz + 14);
      look.set(0, 0, fz - 7);
      sunC = { x: 0, z: fz - 4 };
      ext = 26;
    } else {
      target.set(this.fit.cx, 0, this.fit.cz).addScaledVector(World.DIR, this.fit.dist);
      look.set(this.fit.cx, 0, this.fit.cz);
    }
    const k = 1 - Math.exp(-6 * dt);
    this.camPos.lerp(target, k);
    this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.sun.position.set(sunC.x + 12, 32, sunC.z + 10);
    this.sun.target.position.set(sunC.x, 0, sunC.z);
    const sc = this.sun.shadow.camera;
    sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
    sc.updateProjectionMatrix();
    this.updateFx(dt);
  }

  snapCamera() {
    this.camPos.copy(new THREE.Vector3(this.fit.cx, 0, this.fit.cz).addScaledVector(World.DIR, this.fit.dist));
    this.camLook.set(this.fit.cx, 0, this.fit.cz);
  }

  private shift = 0;
  private shiftY = 0;
  /** Dịch hình sang phải px (nhường chỗ cho panel) và/hoặc lên trên py (màn hình dọc) */
  setViewShift(px: number, py = 0) {
    if (px === this.shift && py === this.shiftY) return;
    this.shift = px;
    this.shiftY = py;
    this.computeFit();
    this.snapCamera();
    if (px || py) this.camera.setViewOffset(innerWidth, innerHeight, -px, py, innerWidth, innerHeight);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  quality: "high" | "low" = "high";
  /** Cao: bóng đổ + độ phân giải gốc. Thấp: tắt bóng, giảm độ phân giải (máy yếu) */
  setQuality(q: "high" | "low") {
    this.quality = q;
    const hi = q === "high";
    this.renderer.setPixelRatio(hi ? Math.min(devicePixelRatio, 2) : 1);
    this.renderer.shadowMap.enabled = hi;
    this.sun.castShadow = hi;
    this.scene.traverse((o: any) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      mats.forEach((m: any) => (m.needsUpdate = true));
    });
    this.renderer.setSize(innerWidth, innerHeight);
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
