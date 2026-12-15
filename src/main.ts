import "./style.css";
import * as THREE from "three";
import { Client, Room } from "colyseus.js";
import { World } from "./world";
import { Avatar, animateAvatar, createAvatar } from "./avatars";
import { isTouch, readAxis, setActionLabel, setTouchControlsVisible, takeActions, toggleLefty } from "./input";
import { CHARS, GAMES, GAME_ORDER, ROUND_OPTIONS, TILE_COLOR_NAMES, slotCss, tileCss } from "./config";

const SERVER_URL: string =
  import.meta.env.VITE_SERVER_URL || `ws://${location.hostname || "localhost"}:2567`;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const world = new World();
(window as any).__world = world; // tiện debug
const client = new Client(SERVER_URL);

let room: Room<any> | null = null;
let myId = "";
let charId = 0;
const avatars = new Map<string, Avatar>();
let roundData: any = null;
let finalData: any = null;

// ====================================================================== chất lượng đồ họa
function applyQuality(q: "high" | "low") {
  world.setQuality(q);
  const label = q === "high" ? "✨ Đồ họa: Cao" : "✨ Đồ họa: Thấp (mượt hơn)";
  $("btn-quality").textContent = label;
  $("pause-quality").textContent = label;
  try { localStorage.setItem("pa_quality", q); } catch { /* bỏ qua */ }
}
const toggleQuality = () => applyQuality(world.quality === "high" ? "low" : "high");
$("btn-quality").onclick = toggleQuality;
$("pause-quality").onclick = toggleQuality;
{
  let saved: string | null = null;
  try { saved = localStorage.getItem("pa_quality"); } catch { /* bỏ qua */ }
  // điện thoại mặc định "Thấp" cho mượt, máy tính mặc định "Cao"
  applyQuality(saved === "high" || saved === "low" ? saved : isTouch ? "low" : "high");
}

// ====================================================================== lưu tên/nhân vật
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } },
};
$<HTMLInputElement>("name").value = store.get("pa_name") || "";
charId = Math.min(CHARS.length - 1, Math.max(0, Number(store.get("pa_char")) || 0));

// ====================================================================== MENU (cả nhóm nhân vật đứng chờ)
interface Show { a: Avatar; pos: THREE.Vector3; scale: number; }
const showcase: Show[] = CHARS.map((c) => {
  const a = createAvatar(c.id, c.id, c.name, false);
  a.group.visible = false;
  if (a.label) { a.label.scale.set(2.5, 0.62, 1); a.label.position.y = 2.75; } // bảng tên nhỏ gọn như trong ảnh
  world.scene.add(a.group);
  return { a, pos: new THREE.Vector3(), scale: 1 };
});

/** Nhân vật đang chọn đứng giữa-phía trước (to hơn), những bạn còn lại đứng vòng cung phía sau */
function layoutShowcase(snap = false) {
  const others = showcase.filter((s) => s.a.charId !== charId);
  // chừa khoảng trống ngay sau nhân vật đang chọn để không bị che
  const narrow = innerWidth <= 700;
  const k = narrow ? 0.5 : 1;
  const xs = [-8.4, -6.6, -4.8, -3.1, 3.3, 5.3, 7.4].map((x) => x * k);
  showcase.forEach((s) => {
    if (s.a.charId === charId) { s.pos.set(0, 1, 3.4); s.scale = narrow ? 1.15 : 1.35; return; }
    const i = others.indexOf(s);
    const x = xs[i] ?? 0;
    s.pos.set(x, 1, -1.8 + Math.abs(x) * 0.07);
    s.scale = 1;
  });
  if (snap) showcase.forEach((s) => { s.a.group.position.copy(s.pos); s.a.group.scale.setScalar(s.scale); });
}
function setShowcaseVisible(on: boolean) { showcase.forEach((s) => (s.a.group.visible = on)); }

function showMenuAvatar() {
  const c = CHARS[charId];
  $("char-label").textContent = `${c.emoji} ${c.name}`;
  store.set("pa_char", String(charId));
  layoutShowcase();
}
function openMenu(message = "") {
  $("menu").classList.remove("hidden");
  world.setMenuMode(true);
  setShowcaseVisible(true);
  layoutShowcase(true);
  showMenuAvatar();
  setMenuMsg(message);
  setButtons(true);
}
const setMenuMsg = (t: string) => ($("menu-msg").textContent = t);
function setButtons(on: boolean) {
  for (const id of ["btn-quick", "btn-create", "btn-join"]) ($<HTMLButtonElement>(id).disabled = !on);
}

$("char-prev").onclick = () => { charId = (charId + CHARS.length - 1) % CHARS.length; showMenuAvatar(); };
$("char-next").onclick = () => { charId = (charId + 1) % CHARS.length; showMenuAvatar(); };
$("btn-quick").onclick = () => connect("quick");
$("btn-create").onclick = () => openSetup("create");
$("btn-join").onclick = () => connect("join");
$<HTMLInputElement>("code").addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  el.value = el.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
});

// ====================================================================== THIẾT LẬP TRẬN (3/5/7 game, chọn game hoặc random)
let setupMode: "create" | "edit" = "create";
let cfgRounds = 5;
let cfgPlan: string[] = [];

function openSetup(mode: "create" | "edit", rounds = 5, plan: string[] = []) {
  if (mode === "create") {
    const name = $<HTMLInputElement>("name").value.trim();
    if (!name) { setMenuMsg("Hãy nhập tên của bạn trước nhé!"); $("name").focus(); return; }
  }
  setupMode = mode;
  cfgRounds = rounds;
  cfgPlan = plan.slice(0, rounds);
  $("setup-title").textContent = mode === "create" ? "Thiết lập trận đấu" : "Đổi thiết lập trận";
  $("setup-ok").textContent = mode === "create" ? "🎮 Tạo phòng" : "💾 Lưu";
  $("setup").classList.remove("hidden");
  document.body.classList.add("setup-open");
  renderSetup();
}
const closeSetup = () => { $("setup").classList.add("hidden"); document.body.classList.remove("setup-open"); };

function renderSetup() {
  $("round-opts").innerHTML = ROUND_OPTIONS.map(
    (n) => `<button data-r="${n}" class="${n === cfgRounds ? "on" : ""}">${n} game</button>`
  ).join("");
  $("game-grid").innerHTML = GAME_ORDER.map((id) => {
    const g = GAMES[id];
    const idx = cfgPlan.indexOf(id);
    return `<button class="gcard ${idx >= 0 ? "on" : ""}" data-g="${id}">${idx >= 0 ? `<span class="badge">${idx + 1}</span>` : ""}` +
      `<span class="gi">${g.icon}</span>${g.title}</button>`;
  }).join("");
  const left = cfgRounds - cfgPlan.length;
  $("setup-count").textContent = `(${cfgPlan.length}/${cfgRounds})`;
  $("setup-note").textContent =
    left === cfgRounds ? `Chưa chọn game nào: cả ${cfgRounds} game sẽ được random.`
    : left > 0 ? `Còn ${left} game sẽ được random.`
    : "Đã chọn đủ — chơi đúng thứ tự bạn chọn.";
}

$("round-opts").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  cfgRounds = Number(b.dataset.r);
  cfgPlan = cfgPlan.slice(0, cfgRounds);
  renderSetup();
});
$("game-grid").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest("button");
  if (!b) return;
  const id = b.dataset.g!;
  const i = cfgPlan.indexOf(id);
  if (i >= 0) cfgPlan.splice(i, 1);
  else if (cfgPlan.length < cfgRounds) cfgPlan.push(id);
  else { renderSetup(); $("setup-note").textContent = `Đã đủ ${cfgRounds} game — bỏ bớt một game để chọn game khác.`; return; }
  renderSetup();
});
$("setup-random").onclick = () => {
  cfgPlan = [...GAME_ORDER].sort(() => Math.random() - 0.5).slice(0, cfgRounds);
  renderSetup();
};
$("setup-clear").onclick = () => { cfgPlan = []; renderSetup(); };
$("setup-cancel").onclick = closeSetup;
$("setup-ok").onclick = () => {
  closeSetup();
  if (setupMode === "create") connect("create", { rounds: cfgRounds, plan: cfgPlan });
  else room?.send("setConfig", { rounds: cfgRounds, plan: cfgPlan });
};

async function connect(mode: "quick" | "create" | "join", config?: { rounds: number; plan: string[] }) {
  const name = $<HTMLInputElement>("name").value.trim().slice(0, 14);
  if (!name) { setMenuMsg("Hãy nhập tên của bạn trước nhé!"); $("name").focus(); return; }
  store.set("pa_name", name);

  const opts: any = { name, charId };
  if (config) { opts.rounds = config.rounds; opts.plan = config.plan; }
  const dbg = new URLSearchParams(location.search).get("games"); // chỉ để test
  if (dbg) opts.games = dbg;

  setButtons(false);
  setMenuMsg("Đang kết nối… (lần đầu có thể chờ ~1 phút nếu server đang ngủ)");
  try {
    if (mode === "quick") {
      opts.code = "PUBLIC";
      room = await client.joinOrCreate("game_room", opts);
    } else if (mode === "create") {
      opts.code = Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 4).toUpperCase().padEnd(4, "X");
      room = await client.create("game_room", opts);
    } else {
      const code = $<HTMLInputElement>("code").value.trim();
      if (code.length < 3) { setMenuMsg("Nhập mã phòng (3–6 ký tự)."); setButtons(true); return; }
      opts.code = code;
      room = await client.join("game_room", opts);
    }
  } catch (e: any) {
    console.error(e);
    setMenuMsg(
      mode === "join"
        ? "Không tìm thấy phòng này (sai mã hoặc phòng đang chơi)."
        : "Không kết nối được server: " + (e?.message || e)
    );
    setButtons(true);
    return;
  }
  onJoined(room!);
}

// ====================================================================== VÀO PHÒNG
function onJoined(r: Room<any>) {
  myId = r.sessionId;
  (window as any).__room = r; // tiện debug trong Console
  roundData = finalData = null;
  $("menu").classList.add("hidden");
  $("top-btns").classList.remove("hidden");
  setShowcaseVisible(false);
  world.setMenuMode(false);

  r.onMessage("roundResult", (m) => (roundData = m));
  r.onMessage("final", (m) => (finalData = m));
  r.onMessage("boom", (m) => world.addFx("boom", m.x, m.z));
  r.onMessage("splash", (m) => world.addFx("splash", m.x, m.z));
  r.onMessage("hit", (m) => world.addFx("hit", m.x, m.z));
  r.onMessage("basket", (m) => world.popText(`+${m.pts}`, m.x, m.z));

  r.onLeave(() => {
    for (const a of avatars.values()) world.scene.remove(a.group);
    avatars.clear();
    room = null;
    for (const id of ["lobby", "hud", "banner", "results", "top-btns", "pause", "setup"]) $(id).classList.add("hidden");
    setTouchControlsVisible(false);
    openMenu("Đã rời / mất kết nối với phòng.");
  });

  lastArenaKey = "";
}

// ---- nút trong phòng chờ ----
let lastPlan = { rounds: 5, plan: [] as string[] };
$("btn-config").onclick = () => openSetup("edit", lastPlan.rounds, lastPlan.plan);
$("btn-start").onclick = () => room?.send("start");
$("btn-addbot").onclick = () => room?.send("addBot");
$("btn-rmbot").onclick = () => room?.send("removeBot");
$("btn-leave").onclick = () => room?.leave();
$("lobby-prev").onclick = () => changeChar(-1);
$("lobby-next").onclick = () => changeChar(1);
$("btn-copy").onclick = () => {
  const code = room?.state.roomCode;
  if (code) navigator.clipboard?.writeText(code).catch(() => {});
  $("btn-copy").textContent = "✔ Đã chép";
  setTimeout(() => ($("btn-copy").textContent = "📋 Chép"), 1200);
};
function changeChar(d: number) {
  charId = (charId + CHARS.length + d) % CHARS.length;
  store.set("pa_char", String(charId));
  room?.send("setChar", { charId });
}

// ====================================================================== NÚT HỖ TRỢ (toàn màn hình, menu, đổi tay)
const canFullscreen = !!document.fullscreenEnabled;
if (!canFullscreen) { $("btn-full").classList.add("hidden"); $("pause-full").classList.add("hidden"); }

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.()
      .then(() => (screen.orientation as any)?.lock?.("landscape")?.catch?.(() => {}))
      .catch(() => {});
  } else document.exitFullscreen?.();
}
const setPause = (on: boolean) => $("pause").classList.toggle("hidden", !on);

$("btn-full").onclick = toggleFullscreen;
$("pause-full").onclick = toggleFullscreen;
$("btn-menu").onclick = () => setPause($("pause").classList.contains("hidden"));
$("pause-resume").onclick = () => setPause(false);
$("pause-leave").onclick = () => { setPause(false); room?.leave(); };
$("pause-lefty").onclick = () => {
  const on = toggleLefty();
  store.set("pa_lefty", on ? "1" : "0");
  $("pause-lefty").textContent = on ? "↔ Nút bên phải (thuận tay phải)" : "↔ Đổi bên nút (thuận tay trái)";
};
if (store.get("pa_lefty") === "1") { toggleLefty(true); $("pause-lefty").textContent = "↔ Nút bên phải (thuận tay phải)"; }
if (!isTouch) $("pause-lefty").classList.add("hidden");
addEventListener("keydown", (e) => {
  if (e.code === "Escape" && room) setPause($("pause").classList.contains("hidden"));
});

// ====================================================================== GỬI INPUT
setInterval(() => {
  if (!room) return;
  const { x, z } = readAxis();
  const a = takeActions();
  room.send("input", { x, z, jump: a.jump, action: a.action });
}, 1000 / 30);

// ====================================================================== VÒNG LẶP
const clock = new THREE.Clock();
let lastArenaKey = "";
const cache: Record<string, string> = {};
const setHtml = (id: string, html: string) => {
  if (cache[id] !== html) { cache[id] = html; $(id).innerHTML = html; }
};
const setText = (id: string, t: string) => {
  if (cache[id] !== t) { cache[id] = t; $(id).textContent = t; }
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const emojiOf = (id: number) => CHARS[id % CHARS.length].emoji;
const rankIcon = (r: number) => (r === 1 ? "🥇" : r === 2 ? "🥈" : r === 3 ? "🥉" : String(r));

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  const time = clock.elapsedTime;

  if (!room || !room.state || !room.state.players) {
    const menuOpen = !$("menu").classList.contains("hidden");
    const portrait = innerWidth <= 700 && innerHeight > innerWidth;
    world.setViewShift(menuOpen && innerWidth > 700 ? 190 : 0, menuOpen && portrait ? innerHeight * 0.26 : 0);
    showcase.forEach((sh, i) => {
      const g = sh.a.group;
      g.position.lerp(sh.pos, 0.12);
      g.scale.setScalar(g.scale.x + (sh.scale - g.scale.x) * 0.12);
      const sel = sh.a.charId === charId;
      g.position.y = 1 + Math.abs(Math.sin(time * 2.2 + i)) * (sel ? 0.12 : 0.05);
      g.rotation.y = sel ? Math.sin(time * 1.1) * 0.45 : -g.position.x * 0.07 + Math.sin(time * 0.9 + i) * 0.12;
      sh.a.legL.rotation.x = Math.sin(time * 4 + i) * 0.12;
      sh.a.legR.rotation.x = -Math.sin(time * 4 + i) * 0.12;
      sh.a.armL.rotation.x = Math.sin(time * 2 + i) * 0.25;
      sh.a.armR.rotation.x = -Math.sin(time * 2 + i) * 0.25;
    });
    world.render();
    return;
  }

  const s = room.state;
  if (!s.gameId || typeof s.minX !== "number") { world.render(); return; } // state chưa về đủ
  world.setArena(s);
  const key = `${s.gameId}|${s.round}`;
  if (key !== lastArenaKey) { lastArenaKey = key; world.snapCamera(); }

  // ---- nhân vật ----
  const seen = new Set<string>();
  s.players.forEach((p: any, id: string) => {
    seen.add(id);
    let a = avatars.get(id);
    if (a && (a.charId !== p.charId || a.slot !== p.slot || a.name !== p.name)) {
      world.scene.remove(a.group);
      avatars.delete(id);
      a = undefined;
    }
    if (!a) {
      a = createAvatar(p.charId, p.slot, p.name, id === myId);
      a.group.position.set(p.x, p.y, p.z);
      a.last.copy(a.group.position);
      world.scene.add(a.group);
      avatars.set(id, a);
    }
    animateAvatar(a, p, dt, s.aux, time);
  });
  for (const [id, a] of avatars) if (!seen.has(id)) { world.scene.remove(a.group); avatars.delete(id); }

  world.syncEntities(s, time);
  world.syncTiles(s, dt);

  const me = s.players.get(myId);
  world.updateCamera(dt, me ? { x: me.x, z: me.z } : null);

  updateUI(s, me);
  world.render();
}

// ====================================================================== GIAO DIỆN
function updateUI(s: any, me: any) {
  const phase: string = s.phase;
  const g = GAMES[s.gameId] ?? GAMES.lobby;

  // phòng chờ
  const inLobby = phase === "lobby";
  world.setViewShift(inLobby && innerWidth > 700 ? 150 : 0);
  $("lobby").classList.toggle("hidden", !inLobby);
  if (inLobby) updateLobby(s, me);

  // HUD
  const inGame = phase === "intro" || phase === "countdown" || phase === "playing";
  $("hud").classList.toggle("hidden", !inGame);
  setTouchControlsVisible(inLobby || phase === "playing");
  setActionLabel(me?.carrying === 2 ? "NÉM" : g.action);

  if (inGame) {
    setText("hud-round", `Vòng ${s.round}/${s.totalRounds} · ${g.icon} ${g.title}`);
    const timerEl = $("hud-timer");
    if (phase === "playing") {
      const t = Math.ceil(s.timer);
      setText("hud-timer", String(t));
      timerEl.classList.toggle("low", t <= 5);
    } else {
      setText("hud-timer", phase === "intro" ? "…" : String(Math.ceil(s.timer)));
      timerEl.classList.remove("low");
    }
    updateBoard(s);
    updateHint(s, me);
  }

  // banner giữa màn hình
  let banner = "";
  if (phase === "intro") {
    banner = `<div class="icon">${g.icon}</div><div class="title">${g.title}</div><div class="rules">${g.rules}</div><div class="round">Vòng ${s.round}/${s.totalRounds}</div>`;
  } else if (phase === "countdown") {
    banner = `<div class="count" data-n="${Math.ceil(s.timer)}">${Math.max(1, Math.ceil(s.timer))}</div>`;
  } else if (phase === "playing" && s.duration - s.timer < 1) {
    banner = `<div class="go">GO!</div>`;
  }
  $("banner").classList.toggle("hidden", !banner);
  setHtml("banner", banner);

  // kết quả
  const showRound = phase === "roundEnd" && roundData;
  const showFinal = phase === "final" && finalData;
  $("results").classList.toggle("hidden", !(showRound || showFinal));
  if (showRound) renderRound(s);
  else if (showFinal) renderFinal(s);
}

function updateLobby(s: any, me: any) {
  const isHost = s.hostId === myId;
  const code = s.roomCode;
  const pub = code === "PUBLIC";
  setText("room-code", pub ? "Công cộng" : code);
  $("room-code").classList.toggle("pub", pub);
  $("btn-copy").classList.toggle("hidden", pub);
  const c = CHARS[(me?.charId ?? charId) % CHARS.length];
  setText("lobby-char", `${c.emoji} ${c.name}`);

  const rows: string[] = [];
  s.players.forEach((p: any, id: string) => {
    rows.push(
      `<div class="prow ${id === myId ? "me" : ""}"><span class="dot" style="background:${slotCss(p.slot)}"></span>` +
      `<span>${emojiOf(p.charId)}</span><span class="nm">${esc(p.name)}</span>` +
      `<span>${p.isBot ? "🤖" : ""}${id === s.hostId ? "👑" : ""}</span></div>`
    );
  });
  setHtml("player-list", rows.join(""));

  // kế hoạch trận: các game đã chọn + ô random
  const plan: string[] = [];
  s.plan.forEach((g: string) => plan.push(g));
  const rounds: number = s.planRounds;
  const chips: string[] = [];
  for (let i = 0; i < rounds; i++) {
    const g = plan[i] ? GAMES[plan[i]] : null;
    chips.push(g ? `<span class="chip" title="${g.title}">${i + 1}. ${g.icon}</span>` : `<span class="chip rand" title="Random">${i + 1}. 🎲</span>`);
  }
  setText("plan-title", `Trận đấu: ${rounds} game`);
  setHtml("plan-chips", chips.join(""));
  lastPlan = { rounds, plan };
  $("btn-config").classList.toggle("hidden", !isHost);

  const n = s.players.size;
  $("btn-start").classList.toggle("hidden", !isHost);
  // ai cũng thêm/bớt bot được
  let bots = 0;
  s.players.forEach((p: any) => { if (p.isBot) bots++; });
  ($("btn-addbot") as HTMLButtonElement).disabled = n >= 10;
  ($("btn-rmbot") as HTMLButtonElement).disabled = bots === 0;
  setText("btn-start", n < 2 ? "▶ Chơi (tự thêm 1 bot)" : `▶ Bắt đầu (${n} người)`);
  setText("lobby-hint",
    isHost
      ? "Bạn là chủ phòng. Bấm Bắt đầu khi sẵn sàng. Ai cũng thêm/bớt 🤖 bot được. Tối đa 10 người."
      : "Đang chờ chủ phòng 👑 bắt đầu… (bạn vẫn thêm/bớt 🤖 bot được)");
}

function updateBoard(s: any) {
  const arr: any[] = [];
  s.players.forEach((p: any, id: string) => arr.push({ p, id }));
  const gid = s.gameId;
  let finishZ = s.minZ;
  s.entities.forEach((e: any) => { if (e.kind === "finish") finishZ = e.z; });

  const ELIM = ["tiles", "meteor", "colors", "sweeper"];
  const val = (p: any): string => {
    if (gid === "bomb") return !p.isAlive ? "☠" : p.carrying === 1 ? "💣" : "❤";
    if (ELIM.includes(gid)) return p.isAlive ? "❤" : "☠";
    if (gid === "tag") return p.carrying === 3 ? "😈" : String(p.score);
    if (gid === "race") {
      if (p.finished) return `#${p.score}`;
      const pr = Math.max(0, Math.min(100, ((s.maxZ - p.z) / (s.maxZ - finishZ)) * 100));
      return Math.round(pr) + "%";
    }
    return String(p.score);
  };
  const sortKey = (p: any): number => {
    if (gid === "bomb" || ELIM.includes(gid)) return (p.isAlive ? 1000 : 0) + (p.carrying === 1 ? -1 : 0);
    if (gid === "tag") return p.score + (p.carrying === 3 ? -1000 : 0);
    if (gid === "race") return p.finished ? 10000 - p.score : -p.z;
    return p.score;
  };
  arr.sort((a, b) => sortKey(b.p) - sortKey(a.p));

  setHtml("hud-board", arr.map(({ p, id }) =>
    `<div class="prow ${id === myId ? "me" : ""} ${!p.isAlive ? "out" : ""}">` +
    `<span class="dot" style="background:${slotCss(p.slot)}"></span><span>${emojiOf(p.charId)}</span>` +
    `<span class="nm">${esc(p.name)}</span><span class="val">${val(p)}</span></div>`
  ).join(""));
}

function updateHint(s: any, me: any) {
  let t = "";
  if (me && s.phase === "playing") {
    if (!me.isAlive) t = "☠ Bạn đã bị loại — xem các bạn còn lại nhé";
    else if (s.gameId === "bomb" && me.carrying === 1) t = "💣 Bạn đang cầm bom! Chạm vào người khác để chuyền đi!";
    else if (s.gameId === "basket" && me.carrying === 2) t = "🏀 Quay mặt về phía rổ rồi bấm NÉM (J / Enter)";
    else if (s.gameId === "race" && me.finished) t = `🏁 Bạn về đích hạng ${me.score}!`;
    else if (s.gameId === "tag") t = me.carrying === 3 ? "😈 Bạn là QUỶ! Chạm người khác để truyền quỷ đi!" : "🏃 Chạy trốn con quỷ 😈!";
    else if (s.gameId === "hill") t = "👑 Đứng trong vòng sáng để ghi điểm — đẩy người khác ra!";
    else if (s.gameId === "meteor") t = "☄️ Né các vòng đỏ — đứng giữa vòng là bị loại!";
    else if (s.gameId === "sweeper") t = "🌀 Nhảy qua thanh quét!";
    else if (s.gameId === "colors") {
      const v = s.aux;
      t = s.aux2 > 0
        ? `<span class="sw" style="background:${tileCss(v)}"></span> Chạy tới ô màu <b>${TILE_COLOR_NAMES[v]}</b>! ${s.aux2.toFixed(1)}s`
        : "💨 Đứng vững nào…";
    }
  }
  setHtml("hud-msg", t);
}

function row(r: any, pointsCol: boolean, scoreText: string) {
  return `<div class="res-row ${r.id === myId ? "me" : ""}"><span class="rk">${rankIcon(r.rank)}</span>` +
    `<span class="dot" style="background:${slotCss(r.slot)}"></span><span>${emojiOf(r.charId)}</span>` +
    `<span class="nm">${esc(r.name)}${r.isBot ? " 🤖" : ""}</span>` +
    (scoreText ? `<span class="sc">${scoreText}</span>` : "") +
    (pointsCol ? `<span class="pt">+${r.pts}</span>` : "") +
    `<span class="tt">${r.total}</span></div>`;
}

function renderRound(s: any) {
  const d = roundData;
  const g = GAMES[d.game] ?? GAMES.lobby;
  const label = (r: any) => {
    if (d.game === "bomb" || d.game === "tiles") return "";
    if (d.game === "race") return r.score > 0 ? `về đích` : "chưa về";
    return `${r.score} điểm`;
  };
  const last = d.round >= d.totalRounds;
  setHtml("results",
    `<div class="res-box"><h2>${g.icon} ${g.title}</h2>` +
    `<div class="sub">Kết quả vòng ${d.round}/${d.totalRounds} · cột phải = tổng điểm</div>` +
    `<div class="res-table">${d.rows.map((r: any) => row(r, true, label(r))).join("")}</div>` +
    `<div class="sub" style="margin-top:10px">${last ? "Sắp tổng kết…" : `Vòng tiếp theo sau ${Math.ceil(s.timer)}s`}</div></div>`);
}

function renderFinal(s: any) {
  const rows = finalData.rows;
  const top = rows.filter((r: any) => r.rank === 1);
  const names = top.map((r: any) => `${emojiOf(r.charId)} ${esc(r.name)}`).join(" & ");
  const iWon = top.some((r: any) => r.id === myId);
  setHtml("results",
    `<div class="res-box"><div class="winner">🏆</div><h2>${names} vô địch!</h2>` +
    `<div class="sub">${iWon ? "Chúc mừng bạn! 🎉" : "Tổng kết cả trận"}</div>` +
    `<div class="res-table">${rows.map((r: any) => row(r, false, "")).join("")}</div>` +
    `<div class="sub" style="margin-top:10px">Về phòng chờ sau ${Math.ceil(s.timer)}s</div></div>`);
}

// ====================================================================== KHỞI ĐỘNG
if (isTouch) setTouchControlsVisible(false);
openMenu();
frame();
