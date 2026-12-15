export const CHARS = [
  { id: 0, kind: "bear",   name: "Gấu",   emoji: "🐻" },
  { id: 1, kind: "cat",    name: "Mèo",   emoji: "🐱" },
  { id: 2, kind: "rabbit", name: "Thỏ",   emoji: "🐰" },
  { id: 3, kind: "frog",   name: "Ếch",   emoji: "🐸" },
  { id: 4, kind: "panda",  name: "Panda", emoji: "🐼" },
  { id: 5, kind: "pig",    name: "Heo",   emoji: "🐷" },
  { id: 6, kind: "owl",    name: "Cú",    emoji: "🦉" },
  { id: 7, kind: "cactus", name: "Xương rồng", emoji: "🌵" },
] as const;

/** Màu của từng người chơi (vòng dưới chân, ô sơn sàn, bảng điểm) */
export const SLOT_COLORS = [
  0xff4d4d, 0x4da6ff, 0xffd633, 0x4dd964, 0xb366ff,
  0xff944d, 0x33d6d6, 0xff66b3, 0xf2f2f2, 0x9c6b3c,
];
export const slotCss = (slot: number) => "#" + SLOT_COLORS[slot % 10].toString(16).padStart(6, "0");

export const GAMES: Record<string, { title: string; icon: string; rules: string; action: string }> = {
  lobby:    { title: "Phòng chờ", icon: "🏠", rules: "", action: "ĐẨY" },
  bomb:     { title: "Truyền bom", icon: "💣", action: "ĐẨY",
              rules: "Chạm vào người khác để chuyền bom đi! Bom nổ trên tay ai thì người đó bị loại. Người sống sót cuối cùng thắng." },
  race:     { title: "Đường đua", icon: "🏁", action: "ĐẨY",
              rules: "Chạy tới vạch đích trước tiên! Nhảy qua các thanh chắn đang quét ngang, dẫm ô xanh để tăng tốc." },
  mushroom: { title: "Nhặt nấm", icon: "🍄", action: "ĐẨY",
              rules: "Nhặt nấm đỏ (+1) và nấm vàng (+3). Tránh nấm tím độc (−2)! Ai nhiều điểm nhất thắng." },
  paint:    { title: "Sơn sàn", icon: "🎨", action: "ĐẨY",
              rules: "Chạy qua ô gạch để sơn màu của bạn, sơn đè được cả ô của đối thủ. Nhiều ô nhất thắng!" },
  tiles:    { title: "Sàn gạch rớt", icon: "🧱", action: "ĐẨY",
              rules: "Gạch vỡ sau khi bạn dẫm lên và vỡ ngẫu nhiên! Đứng vững đến cuối, đẩy đối thủ rơi xuống nước." },
  hill:     { title: "Chiếm đồi", icon: "👑", action: "ĐẨY",
              rules: "Đứng trong vòng sáng vàng để ghi điểm. Đông người thì điểm chia nhỏ, vòng sáng di chuyển liên tục. Đẩy đối thủ ra ngoài và đừng để bị văng xuống nước!" },
  meteor:   { title: "Mưa thiên thạch", icon: "☄️", action: "ĐẨY",
              rules: "Né các vòng đỏ trên sàn! Trúng tâm là bị loại, sóng xung kích hất bạn văng ra mép. Người sống sót cuối cùng thắng." },
  tag:      { title: "Đuổi bắt", icon: "😈", action: "ĐẨY",
              rules: "Người có sừng quỷ 😈 phải chạm người khác để truyền quỷ đi. Mỗi giây chạy tự do được 1 điểm. Quỷ chạy nhanh hơn một chút!" },
  colors:   { title: "Đổi màu sàn", icon: "🟦", action: "ĐẨY",
              rules: "Một màu được báo trên màn hình. Chạy tới ô đúng màu trước khi các ô màu khác biến mất! Càng về sau càng ít thời gian." },
  sweeper:  { title: "Thanh quét khổng lồ", icon: "🌀", action: "ĐẨY",
              rules: "Thanh quét xoay ngày càng nhanh! Nhảy qua nó, nếu trúng sẽ bị hất văng ra mép sàn." },
  basket:   { title: "Ném bóng rổ", icon: "🏀", action: "NÉM",
              rules: "Nhặt bóng, quay mặt về phía rổ rồi bấm NÉM. Gần được 2 điểm, xa (≥7m) được 3 điểm. Đẩy người cầm bóng để cướp bóng!" },
};

export const POINTS_TEXT = "Điểm vòng: 🥇10 🥈7 🥉5 …";

/** Màu ô cho game Đổi màu sàn (giá trị ô 1..6) */
export const TILE_COLORS = [0x000000, 0xff4d4d, 0x4da6ff, 0x4dd964, 0xffd633, 0xb366ff, 0xff944d];
export const TILE_COLOR_NAMES = ["", "ĐỎ", "XANH DƯƠNG", "XANH LÁ", "VÀNG", "TÍM", "CAM"];
export const tileCss = (v: number) => "#" + TILE_COLORS[v % 7].toString(16).padStart(6, "0");

/** Thứ tự hiển thị các game trong màn hình thiết lập trận */
export const GAME_ORDER = ["bomb", "race", "mushroom", "paint", "tiles", "basket", "hill", "meteor", "tag", "colors", "sweeper"];
export const ROUND_OPTIONS = [3, 5, 7];
