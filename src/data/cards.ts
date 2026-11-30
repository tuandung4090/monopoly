import { Card } from "@/types/game";

const M = 1_000_000;

export const CHANCE_CARDS: Card[] = [
  {
    id: "c1",
    deck: "chance",
    title: "Vé máy bay hạng thương gia",
    description: "Bay thẳng về ô BẮT ĐẦU và nhận ngay 20 Triệu ₫.",
    effect: { type: "move_to", tileId: 0, passStartBonus: true },
  },
  {
    id: "c2",
    deck: "chance",
    title: "Kẹt xe giờ cao điểm",
    description: "Đường quá đông, bạn phải lùi lại 3 ô.",
    effect: { type: "move_relative", steps: -3 },
  },
  {
    id: "c3",
    deck: "chance",
    title: "Vi phạm luật giao thông",
    description: "Vào thẳng NHÀ TÙ, không nhận tiền qua ô Bắt đầu.",
    effect: { type: "go_to_prison" },
  },
  {
    id: "c4",
    deck: "chance",
    title: "Trúng cổ phiếu công nghệ",
    description: "Lãi đậm! Ngân hàng chi trả cổ tức +15 Triệu ₫.",
    effect: { type: "money", amount: 15 * M },
  },
  {
    id: "c5",
    deck: "chance",
    title: "Bảo trì bất động sản",
    description: "Trả 2,5 Triệu cho mỗi căn nhà và 10 Triệu cho mỗi khách sạn bạn sở hữu.",
    effect: { type: "pay_per_house", houseFee: 2.5 * M, hotelFee: 10 * M },
  },
  {
    id: "c6",
    deck: "chance",
    title: "Du lịch Sài Gòn",
    description: "Tiến thẳng tới ô cuối cùng (ô 39). Qua Bắt đầu được cộng 20 Triệu.",
    effect: { type: "move_to", tileId: 39, passStartBonus: true },
  },
  {
    id: "c7",
    deck: "chance",
    title: "Phạt tốc độ cao tốc",
    description: "Nộp phạt nguội 5 Triệu ₫ vào ngân sách.",
    effect: { type: "money", amount: -5 * M },
  },
];

export const TREASURE_CARDS: Card[] = [
  {
    id: "t1",
    deck: "treasure",
    title: "Trúng vé số kiến thiết",
    description: "Thần tài gõ cửa! Nhận ngay 20 Triệu ₫.",
    effect: { type: "money", amount: 20 * M },
  },
  {
    id: "t2",
    deck: "treasure",
    title: "Sinh nhật Tỷ Phú",
    description: "Mỗi người chơi khác mừng tuổi bạn 3 Triệu ₫.",
    effect: { type: "collect_from_all", amount: 3 * M },
  },
  {
    id: "t3",
    deck: "treasure",
    title: "Hoàn thuế cuối năm",
    description: "Nhận tiền hoàn thuế +10 Triệu ₫ từ nhà nước.",
    effect: { type: "money", amount: 10 * M },
  },
  {
    id: "t4",
    deck: "treasure",
    title: "Khám sức khỏe tổng quát",
    description: "Thanh toán viện phí 8 Triệu ₫.",
    effect: { type: "money", amount: -8 * M },
  },
  {
    id: "t5",
    deck: "treasure",
    title: "Đầu tư quán cà phê thành công",
    description: "Thu lợi nhuận quý này +12 Triệu ₫.",
    effect: { type: "money", amount: 12 * M },
  },
  {
    id: "t6",
    deck: "treasure",
    title: "Đóng học phí cho con",
    description: "Chi trả 10 Triệu ₫.",
    effect: { type: "money", amount: -10 * M },
  },
];