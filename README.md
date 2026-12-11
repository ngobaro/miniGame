# Party Animals Web – Frontend (Vite + Three.js)

Giao diện + 3D cho game mini-game nhiều người (1–10). Kết nối tới server Colyseus ở thư mục `server/`.

## Chạy local

```bash
npm install
npm run dev          # http://localhost:5173
```

Cần chạy server trước (`cd ../server && npm run dev`). Mặc định client nối `ws://<host>:2567`
(host lấy theo địa chỉ trang, nên mở bằng IP LAN trên điện thoại vẫn chạy được).
Muốn trỏ tới server khác, tạo `.env.local`:

```
VITE_SERVER_URL=wss://ten-service.onrender.com
```

## Luồng chơi

1. **Menu:** nhập tên → chọn nhân vật (🐻🐱🐰🐸🐼🐷) → **Chơi nhanh** / **Tạo phòng** / nhập mã rồi **Vào phòng**.
2. **Phòng chờ:** chạy quanh cho vui, đổi nhân vật, chủ phòng 👑 thêm/bớt bot và bấm Bắt đầu.
3. **5 vòng mini-game ngẫu nhiên (trong 11 game)**, mỗi vòng có giới thiệu → đếm ngược 3-2-1 → chơi có đồng hồ → bảng kết quả vòng.
4. **Tổng kết** cả trận, người nhiều điểm nhất vô địch, rồi quay lại phòng chờ.

**Đồ họa:** nút ✨ ở menu / menu tạm dừng chuyển Cao ↔ Thấp (Thấp: tắt bóng đổ, giảm độ phân giải; điện thoại mặc định Thấp).

Điểm mỗi vòng theo hạng: 10 · 7 · 5 · 4 · 3 · 2 · 1 …

## Điều khiển

| | Di chuyển | Nhảy | Hành động |
|---|---|---|---|
| Máy tính | WASD / mũi tên | Space | J / Enter / click (đẩy; ném bóng ở game rổ) |
| Điện thoại | chạm nửa trái màn hình để hiện joystick | nút NHẢY | nút ĐẨY / NÉM |

**Nút hỗ trợ (góc phải trên):**
- ⛶ **Toàn màn hình** (tự khóa xoay ngang nếu thiết bị hỗ trợ; iPhone/Safari không có toàn màn hình thì nút tự ẩn).
- ☰ **Menu:** Tiếp tục · ↔ **Đổi bên nút** (thuận tay trái: joystick sang phải, nút sang trái) · Toàn màn hình · 🚪 Rời phòng. Máy tính bấm `Esc`.

Thử giao diện điện thoại trên máy tính: thêm `?touch=1` vào URL.

## Cấu trúc

```
src/
├── main.ts      # kết nối, vòng lặp, toàn bộ giao diện (menu, phòng chờ, HUD, kết quả)
├── world.ts     # Three.js: sàn từng game, vật thể, camera tự vừa khít, hiệu ứng
├── avatars.ts   # 6 nhân vật con vật dựng từ khối đơn giản + hoạt ảnh
├── input.ts     # bàn phím, chuột, joystick ảo, nút cảm ứng
├── config.ts    # danh sách nhân vật, màu, tên/luật các game
└── style.css
```

## Deploy lên Vercel

1. Push repo lên GitHub (monorepo gồm `server/` và `client/`).
2. Vercel → Add New → Project → chọn repo.
3. Root Directory: `client` · Framework: Vite · Build: `npm run build` · Output: `dist`
4. Environment Variable: `VITE_SERVER_URL=wss://<service>.onrender.com`
5. Deploy. Đổi biến môi trường thì phải **Redeploy** (biến được gắn lúc build).
6. Quay lại Render, đặt `CORS_ORIGINS=https://<app>.vercel.app`.
