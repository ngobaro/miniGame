import * as THREE from "three";
import { CHARS, SLOT_COLORS } from "./config";

type Kind = (typeof CHARS)[number]["kind"];

const SPEC: Record<Kind, { body: number; belly: number; limb: number }> = {
  bear:   { body: 0x9a6a3a, belly: 0xd9b48a, limb: 0x9a6a3a },
  cat:    { body: 0xf0a040, belly: 0xfff0d0, limb: 0xf0a040 },
  rabbit: { body: 0xf2f2f2, belly: 0xffd6e0, limb: 0xf2f2f2 },
  frog:   { body: 0x4fc04f, belly: 0xd8f5a0, limb: 0x4fc04f },
  panda:  { body: 0xf5f5f5, belly: 0xffffff, limb: 0x2a2a2a },
  pig:    { body: 0xffa6c1, belly: 0xffc9d8, limb: 0xffa6c1 },
  owl:    { body: 0x8a5a3a, belly: 0xf3e2c0, limb: 0x8a5a3a },
  cactus: { body: 0x56b870, belly: 0x9be3ae, limb: 0x56b870 },
};

const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 });
function sphere(r: number, c: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat(c));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

export function makeTextSprite(text: string, color = "#ffffff", bg = "rgba(0,0,0,0.5)", w = 256, h = 64, font = 30) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true })
  );
  sprite.renderOrder = 10;
  redrawText(sprite, text, color, bg, font);
  return sprite;
}
export function redrawText(sprite: THREE.Sprite, text: string, color: string, bg: string, font = 30) {
  const map = (sprite.material as THREE.SpriteMaterial).map as THREE.CanvasTexture;
  const cv = map.image as HTMLCanvasElement;
  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (bg !== "none") {
    ctx.fillStyle = bg;
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(4, 8, cv.width - 8, cv.height - 16, 22); ctx.fill(); }
    else ctx.fillRect(4, 8, cv.width - 8, cv.height - 16);
  }
  ctx.font = `bold ${font}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, cv.width / 2, cv.height / 2 + 2, cv.width - 24);
  map.needsUpdate = true;
}

export interface Avatar {
  group: THREE.Group;
  rig: THREE.Group;
  legL: THREE.Group; legR: THREE.Group;
  armL: THREE.Group; armR: THREE.Group;
  ball: THREE.Mesh;
  bomb: THREE.Group;
  bombLabel: THREE.Sprite;
  bombValue: number;
  devil: THREE.Group;
  label: THREE.Sprite | null;
  last: THREE.Vector3;
  phase: number;
  punch: number;
  charId: number;
  slot: number;
  name: string;
}

export function createAvatar(charId: number, slot: number, name: string, isSelf: boolean): Avatar {
  const kind = CHARS[charId % CHARS.length].kind;
  const { body, belly, limb } = SPEC[kind];
  const dark = 0x222222;

  const group = new THREE.Group();
  const rig = new THREE.Group();
  rig.position.y = -1;
  rig.scale.setScalar(1.35);
  group.add(rig);

  rig.add(sphere(0.5, body, 0, 0.95, 0, 1, 1.05, 0.9));
  rig.add(sphere(0.36, belly, 0, 0.9, 0.22, 1, 1.05, 0.7));
  rig.add(kind === "owl" ? sphere(0.46, body, 0, 1.66, 0, 1.12, 0.95, 1) : sphere(0.46, body, 0, 1.68, 0));

  // mõm
  if (kind === "owl") {
    rig.add(sphere(0.4, belly, 0, 1.7, 0.3, 1.3, 1.15, 0.4)); // mặt cú
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), mat(0xffa21a));
    beak.position.set(0, 1.58, 0.52);
    beak.rotation.x = Math.PI / 2;
    rig.add(beak);
  } else if (kind === "cactus") {
    rig.add(sphere(0.045, 0x2a2a2a, 0, 1.55, 0.44, 4, 0.8, 0.8)); // miệng cười
  } else if (kind === "pig") {
    rig.add(sphere(0.2, 0xff86a6, 0, 1.55, 0.46, 1.4, 1, 0.8));
    for (const sx of [-1, 1]) rig.add(sphere(0.035, dark, sx * 0.07, 1.55, 0.6));
  } else {
    rig.add(sphere(0.17, belly, 0, 1.56, 0.4, 1.2, 0.85, 1));
    rig.add(sphere(0.06, dark, 0, 1.62, 0.56));
  }

  // mắt
  if (kind === "owl") {
    for (const sx of [-1, 1]) {
      rig.add(sphere(0.17, 0xffffff, sx * 0.19, 1.78, 0.4));
      rig.add(sphere(0.085, 0xffb020, sx * 0.19, 1.78, 0.52, 1, 1, 0.5));
      rig.add(sphere(0.05, dark, sx * 0.19, 1.78, 0.56));
    }
  } else if (kind === "frog") {
    for (const sx of [-1, 1]) {
      rig.add(sphere(0.17, 0xffffff, sx * 0.25, 2.05, 0.18));
      rig.add(sphere(0.08, dark, sx * 0.25, 2.06, 0.31));
    }
  } else {
    if (kind === "panda") for (const sx of [-1, 1]) rig.add(sphere(0.12, 0x2a2a2a, sx * 0.18, 1.76, 0.37, 1, 1.35, 0.5));
    for (const sx of [-1, 1]) {
      rig.add(sphere(0.07, kind === "panda" ? 0xffffff : dark, sx * 0.17, 1.76, 0.41));
      if (kind === "panda") rig.add(sphere(0.035, dark, sx * 0.17, 1.76, 0.46));
      else rig.add(sphere(0.025, 0xffffff, sx * 0.17 + 0.02, 1.79, 0.46));
    }
  }

  // tai + đuôi
  if (kind === "bear") {
    for (const sx of [-1, 1]) rig.add(sphere(0.16, body, sx * 0.33, 2.03, -0.02));
    rig.add(sphere(0.13, body, 0, 0.7, -0.45));
  } else if (kind === "panda") {
    for (const sx of [-1, 1]) rig.add(sphere(0.17, 0x2a2a2a, sx * 0.34, 2.04, -0.02));
    rig.add(sphere(0.13, 0xffffff, 0, 0.7, -0.45));
  } else if (kind === "cat") {
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.46, 4), mat(body));
      ear.position.set(sx * 0.28, 2.18, 0);
      ear.rotation.z = -sx * 0.25;
      rig.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 8), mat(body));
    tail.position.set(0, 1.0, -0.55);
    tail.rotation.x = 0.7;
    rig.add(tail);
  } else if (kind === "rabbit") {
    for (const sx of [-1, 1]) {
      rig.add(sphere(0.12, body, sx * 0.2, 2.4, 0, 1, 2.6, 0.8));
      rig.add(sphere(0.07, belly, sx * 0.2, 2.4, 0.06, 1, 2.6, 0.5));
    }
    rig.add(sphere(0.14, 0xffffff, 0, 0.7, -0.45));
  } else if (kind === "pig") {
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.28, 3), mat(0xff86a6));
      ear.position.set(sx * 0.3, 2.04, 0.08);
      ear.rotation.x = 0.5;
      ear.rotation.z = -sx * 0.4;
      rig.add(ear);
    }
    rig.add(sphere(0.1, 0xff86a6, 0, 0.75, -0.48));
  }

  if (kind === "owl") {
    for (const sx of [-1, 1]) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.4, 5), mat(body));
      tuft.position.set(sx * 0.33, 2.14, 0);
      tuft.rotation.z = -sx * 0.45;
      rig.add(tuft);
    }
    for (let i = 0; i < 3; i++) rig.add(sphere(0.05, 0xc99a6a, (i - 1) * 0.17, 1.0 - (i % 2) * 0.1, 0.4, 1.4, 0.8, 0.5)); // lông ngực
  }
  if (kind === "cactus") {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.46, 0.4, 16), mat(0xc9733a));
    pot.position.y = 0.45;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.06, 6, 18), mat(0xb9632a));
    rim.rotation.x = Math.PI / 2; rim.position.y = 0.66;
    rig.add(pot, rim);
    for (const a of [-0.8, -0.27, 0.27, 0.8]) rig.add(sphere(0.05, 0x3e9a58, Math.sin(a) * 0.5, 1.0, Math.cos(a) * 0.45, 0.5, 8, 0.4)); // gân
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, y = 0.9 + (i % 4) * 0.28;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 4), mat(0xffffff));
      const r = y > 1.5 ? 0.43 : 0.5;
      sp.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      sp.lookAt(Math.sin(a) * 2, y, Math.cos(a) * 2);
      sp.rotateX(Math.PI / 2);
      rig.add(sp);
    }
    for (let i = 0; i < 5; i++) {   // hoa trên đầu
      const a = (i / 5) * Math.PI * 2;
      rig.add(sphere(0.1, 0xff7aa8, Math.cos(a) * 0.14, 2.15, Math.sin(a) * 0.14, 1, 0.7, 1));
    }
    rig.add(sphere(0.08, 0xffe45e, 0, 2.2, 0));
  }

  // chân
  const mkLeg = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.22, 0.45, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, 0.45, 12), mat(limb));
    m.position.y = -0.22;
    g.add(m);
    g.add(sphere(0.19, kind === "panda" ? 0x2a2a2a : belly, 0, -0.44, 0.06, 1, 0.6, 1.3));
    rig.add(g);
    return g;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);

  // tay
  const mkArm = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.55, 1.25, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.5, 12), mat(limb));
    m.position.y = -0.25;
    g.add(m);
    g.add(sphere(0.16, limb, 0, -0.52, 0));
    rig.add(g);
    return g;
  };
  const armL = mkArm(-1), armR = mkArm(1);

  // vòng màu người chơi
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.85, 0.04, 28),
    new THREE.MeshBasicMaterial({ color: SLOT_COLORS[slot % 10] })
  );
  ring.position.y = -0.97;
  group.add(ring);

  // tên
  let labelSprite: THREE.Sprite | null = null;
  if (name) {
    const label = makeTextSprite(
      name,
      isSelf ? "#5a3600" : "#2b2438",
      isSelf ? "rgba(255,226,94,0.96)" : "rgba(255,255,255,0.93)"
    );
    label.scale.set(3.6, 0.9, 1);
    label.position.set(0, 2.45, 0);
    group.add(label);
    labelSprite = label;
  }

  // bóng đang cầm
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), mat(0xff8a1f));
  ball.position.set(0, 0.55, 0.95);
  ball.visible = false;
  group.add(ball);

  // bom đang cầm
  const bomb = new THREE.Group();
  bomb.add(sphere(0.5, 0x1a1a1a, 0, 0, 0));
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6), mat(0x8b5a2b));
  fuse.position.set(0, 0.62, 0);
  bomb.add(fuse);
  const spark = sphere(0.1, 0xffaa00, 0, 0.8, 0);
  (spark.material as THREE.MeshStandardMaterial).emissive = new THREE.Color(0xff6600);
  spark.name = "spark";
  bomb.add(spark);
  bomb.position.set(0, 3.35, 0);
  bomb.visible = false;
  const bombLabel = makeTextSprite("9", "#ff4040", "none", 128, 96, 80);
  bombLabel.scale.set(1.6, 1.2, 1);
  bombLabel.position.set(0, 1.1, 0);
  bomb.add(bombLabel);
  group.add(bomb);

  // sừng quỷ (game Đuổi bắt)
  const devil = new THREE.Group();
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.7, 8),
      new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xaa0000 })
    );
    horn.position.set(sx * 0.42, 0, 0);
    horn.rotation.z = -sx * 0.35;
    devil.add(horn);
  }
  const glow = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.07, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xff3030 })
  );
  glow.rotation.x = Math.PI / 2;
  glow.position.y = -3.0;
  devil.add(glow);
  devil.position.set(0, 3.25, 0);
  devil.visible = false;
  group.add(devil);

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== ring) o.castShadow = true;
  });

  return {
    group, rig, legL, legR, armL, armR, ball, bomb, bombLabel, bombValue: -1, devil, label: labelSprite,
    last: new THREE.Vector3(), phase: 0, punch: 0, charId, slot, name,
  };
}

const tmp = new THREE.Vector3();

/** Cập nhật vị trí + hoạt ảnh từ state của server */
export function animateAvatar(a: Avatar, p: any, dt: number, aux: number, time: number) {
  const g = a.group;
  g.visible = p.isAlive;

  g.position.lerp(tmp.set(p.x, p.y, p.z), 0.35);
  let d = p.rotationY - g.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  g.rotation.y += d * 0.3;

  const dx = g.position.x - a.last.x, dz = g.position.z - a.last.z;
  const speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
  a.last.copy(g.position);
  const move = Math.min(1, speed / 5);
  a.phase += speed * dt * 2.2;
  const swing = Math.sin(a.phase) * 0.8 * move;
  const air = !p.isGrounded;

  a.legL.rotation.x = air ? 0.5 : swing;
  a.legR.rotation.x = air ? -0.3 : -swing;

  a.punch += ((p.isPunching ? 1 : 0) - a.punch) * 0.5;
  const hasBall = p.carrying === 2;
  const hasBomb = p.carrying === 1;
  if (hasBall) {
    a.armL.rotation.x = -1.1; a.armR.rotation.x = -1.1;
  } else {
    a.armL.rotation.x = air ? -2.4 : hasBomb ? -2.7 : -swing;
    a.armR.rotation.x = air ? -2.4 : hasBomb ? -2.7 : swing * (1 - a.punch) - 1.65 * a.punch;
  }

  a.rig.position.y = -1 + Math.abs(Math.sin(a.phase)) * 0.08 * move;
  a.rig.scale.set(1.35, air ? 1.5 : 1.35, 1.35);

  a.devil.visible = p.carrying === 3;
  if (a.devil.visible) a.devil.scale.setScalar(1 + Math.sin(time * 10) * 0.08);
  a.ball.visible = hasBall;
  a.bomb.visible = hasBomb;
  if (hasBomb) {
    const v = Math.max(0, Math.ceil(aux));
    if (v !== a.bombValue) { a.bombValue = v; redrawText(a.bombLabel, String(v), v <= 3 ? "#ff2020" : "#ffd24a", "none", 80); }
    const pulse = 1 + Math.sin(time * (aux <= 3 ? 24 : 9)) * 0.1;
    a.bomb.scale.setScalar(pulse);
    const spark = a.bomb.getObjectByName("spark");
    if (spark) spark.visible = Math.sin(time * 30) > -0.3;
  } else a.bombValue = -1;
}
