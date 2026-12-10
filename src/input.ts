// Bàn phím + chuột + cảm ứng (joystick ảo, nút NHẢY / ĐẨY-NÉM)
const keys = new Set<string>();
let jumpQueued = false;
let actionQueued = false;

export const isTouch =
  matchMedia("(pointer: coarse)").matches ||
  "ontouchstart" in window ||
  new URLSearchParams(location.search).has("touch");
if (isTouch) document.body.classList.add("touch");

const isTyping = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA");
};

addEventListener("keydown", (e) => {
  if (isTyping()) return;
  keys.add(e.code);
  if (e.code === "Space") { jumpQueued = true; e.preventDefault(); }
  if (e.code === "KeyJ" || e.code === "KeyK" || e.code === "Enter") actionQueued = true;
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());

// chuột (chỉ chuột thật, và không phải khi bấm vào giao diện)
addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse") return;
  if ((e.target as HTMLElement).closest("button, input, .panel, .screen")) return;
  actionQueued = true;
});

// ---- joystick ảo ----
const stickEl = document.getElementById("stick")!;
const knobEl = document.getElementById("knob")!;
const STICK_R = 55;
let stickId: number | null = null;
let stickCx = 0, stickCy = 0, stickX = 0, stickZ = 0;

const isLefty = () => document.body.classList.contains("lefty");
const defaultStickX = () => (isLefty() ? innerWidth - 100 : 100);

const placeStick = (cx: number, cy: number) => {
  stickEl.style.left = cx - STICK_R + "px";
  stickEl.style.top = cy - STICK_R + "px";
};
function resetStick() {
  stickId = null; stickX = 0; stickZ = 0;
  knobEl.style.transform = "translate(0px, 0px)";
  stickEl.classList.remove("active");
  placeStick(defaultStickX(), innerHeight - 110);
}
function updateStick(e: PointerEvent) {
  const dx = e.clientX - stickCx, dy = e.clientY - stickCy;
  const d = Math.hypot(dx, dy);
  const k = Math.min(d, STICK_R);
  const nx = d > 0 ? dx / d : 0, ny = d > 0 ? dy / d : 0;
  knobEl.style.transform = `translate(${nx * k}px, ${ny * k}px)`;
  const mag = k / STICK_R;
  if (mag < 0.15) { stickX = 0; stickZ = 0; return; }
  stickX = nx * mag; stickZ = ny * mag;
}
resetStick();

addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch" || stickId !== null) return;
  const t = e.target as HTMLElement;
  if (t.closest("button, input, .panel, .screen")) return;
  // vùng chạm joystick: nửa trái (hoặc nửa phải nếu đã đổi bên)
  if (isLefty() ? e.clientX < innerWidth * 0.45 : e.clientX > innerWidth * 0.55) return;
  stickId = e.pointerId; stickCx = e.clientX; stickCy = e.clientY;
  placeStick(stickCx, stickCy);
  stickEl.classList.add("active");
  updateStick(e);
});
addEventListener("pointermove", (e) => { if (e.pointerId === stickId) updateStick(e); });
const endStick = (e: PointerEvent) => { if (e.pointerId === stickId) resetStick(); };
addEventListener("pointerup", endStick);
addEventListener("pointercancel", endStick);
addEventListener("resize", () => { if (stickId === null) placeStick(defaultStickX(), innerHeight - 110); });

function bindButton(id: string, onPress: () => void) {
  const el = document.getElementById(id)!;
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); onPress(); });
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}
bindButton("btn-jump", () => (jumpQueued = true));
bindButton("btn-action", () => (actionQueued = true));
addEventListener("contextmenu", (e) => { if (isTouch) e.preventDefault(); });
addEventListener("gesturestart", (e) => e.preventDefault());

export function readAxis() {
  if (stickX !== 0 || stickZ !== 0) return { x: stickX, z: stickZ };
  const x = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  const z = (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) - (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0);
  return { x, z };
}
export function takeActions() {
  const r = { jump: jumpQueued, action: actionQueued };
  jumpQueued = false; actionQueued = false;
  return r;
}
export function setActionLabel(text: string) {
  const el = document.getElementById("btn-action");
  if (el && el.textContent !== text) el.textContent = text;
}
export function setTouchControlsVisible(v: boolean) {
  document.getElementById("touch-ui")!.style.visibility = v ? "visible" : "hidden";
}

/** Bật/tắt chế độ thuận tay trái, trả về trạng thái mới */
export function toggleLefty(force?: boolean) {
  const on = force ?? !isLefty();
  document.body.classList.toggle("lefty", on);
  if (stickId === null) placeStick(defaultStickX(), innerHeight - 110);
  return on;
}
