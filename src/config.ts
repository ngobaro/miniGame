export const CHARS = [
  { id: 0, kind: "bear",   name: "Gấu",   emoji: "🐻" },
  { id: 1, kind: "cat",    name: "Mèo",   emoji: "🐱" },
  { id: 2, kind: "rabbit", name: "Thỏ",   emoji: "🐰" },
  { id: 3, kind: "frog",   name: "Ếch",   emoji: "🐸" },
  { id: 4, kind: "panda",  name: "Panda", emoji: "🐼" },
  { id: 5, kind: "pig",    name: "Heo",   emoji: "🐷" },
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
  basket:   { title: "Ném bóng rổ", icon: "🏀", action: "NÉM",
              rules: "Nhặt bóng, quay mặt về phía rổ rồi bấm NÉM. Gần được 2 điểm, xa (≥7m) được 3 điểm. Đẩy người cầm bóng để cướp bóng!" },
};

export const POINTS_TEXT = "Điểm vòng: 🥇10 🥈7 🥉5 …";
