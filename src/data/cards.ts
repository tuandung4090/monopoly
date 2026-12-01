import { Card } from "@/types/game";

const M = 1_000_000;

// CÁC THẺ CƠ HỘI SẼ ĐƯỢC RÚT LẦN LƯỢT THEO ĐÚNG THỨ TỰ (1 → hết bộ → quay vòng lại từ đầu)
export const CHANCE_CARDS: Card[] = [
  {
    id: "c_taixiu",
    deck: "chance",
    title: "TÀI XỈU NGAY!",
    description:
      "Khai mở Lãnh Địa Tử Chiến 1v1! Chọn 1 đối thủ làm Nhà Cái (cược 5 Triệu ₫) — bạn được quyền đặt TÀI / XỈU / BÃO và tự tay nặn mở bát 3 xúc xắc!",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/6sided_dice_%28cropped%29.jpg/500px-6sided_dice_%28cropped%29.jpg",
    effect: { type: "tai_xiu_duel", stake: 5 * M },
  },
  {
    id: "c1",
    deck: "chance",
    title: "Vé máy bay hạng thương gia",
    description: "Bay thẳng về đúng ô BẮT ĐẦU và nhận thưởng lớn +30 Triệu ₫.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/Cathay_Pacific_-_A330-300_-_Business_Class_%288108289508%29.jpg/500px-Cathay_Pacific_-_A330-300_-_Business_Class_%288108289508%29.jpg",
    effect: { type: "move_to", tileId: 0, passStartBonus: true },
  },
  {
    id: "c4",
    deck: "chance",
    title: "Trúng cổ phiếu công nghệ",
    description: "Lãi đậm! Ngân hàng chi trả cổ tức +15 Triệu ₫.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/New_York_Stock_Exchange_Facade_2015.jpg/500px-New_York_Stock_Exchange_Facade_2015.jpg",
    effect: { type: "money", amount: 15 * M },
  },
  {
    id: "c2",
    deck: "chance",
    title: "Kẹt xe giờ cao điểm",
    description: "Đường quá đông, bạn phải lùi lại 3 ô.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/World_Class_Traffic_Jam_2_%287454479488%29.jpg/500px-World_Class_Traffic_Jam_2_%287454479488%29.jpg",
    effect: { type: "move_relative", steps: -3 },
  },
  {
    id: "c_taixiu_2",
    deck: "chance",
    title: "TÀI XỈU NGAY!",
    description:
      "Lãnh Địa Quyết Đấu 1v1 mở ra! Chỉ định 1 đối thủ làm Nhà Cái, bạn trực tiếp chọn cửa TÀI / XỈU / BÃO và mở bát 3 xúc xắc (cược 5 Triệu ₫)!",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/6sided_dice_%28cropped%29.jpg/500px-6sided_dice_%28cropped%29.jpg",
    effect: { type: "tai_xiu_duel", stake: 5 * M },
  },
  {
    id: "c3",
    deck: "chance",
    title: "Vi phạm luật giao thông",
    description:
      "Bạn đã chạy quá nhanh nhưng phải chịu thôi...! Vào thẳng NHÀ TÙ!",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/Washington_DC_Metropolitan_Police_Department_Dodge_Charger_No._1605.jpg/500px-Washington_DC_Metropolitan_Police_Department_Dodge_Charger_No._1605.jpg",
    effect: { type: "go_to_prison" },
  },
  {
    id: "c5",
    deck: "chance",
    title: "Bảo trì bất động sản",
    description:
      "Trả 2,5 Triệu cho mỗi căn nhà và 10 Triệu cho mỗi khách sạn bạn sở hữu.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/82/Palacio_de_Sobrellano%2C_Comillas.jpg/500px-Palacio_de_Sobrellano%2C_Comillas.jpg",
    effect: { type: "pay_per_house", houseFee: 2.5 * M, hotelFee: 10 * M },
  },
  {
    id: "c6",
    deck: "chance",
    title: "Chuyến bay tới trung tâm kinh tế",
    description:
      "Tiến thẳng tới Đô thị đắt giá nhất cuối bàn cờ. Qua Bắt đầu cộng 20 Triệu ₫.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Ho_Chi_Minh_City%2C_City_Hall%2C_2020-01_CN-03.jpg/500px-Ho_Chi_Minh_City%2C_City_Hall%2C_2020-01_CN-03.jpg",
    effect: { type: "move_to", tileId: -1, passStartBonus: true },
  },
  {
    id: "c7",
    deck: "chance",
    title: "Phạt tốc độ cao tốc",
    description: "Nộp phạt nguội 5 Triệu ₫ vào Hũ Nghỉ dưỡng.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/US_131%2C_M-6%2C_68th_St_interchange.jpg/500px-US_131%2C_M-6%2C_68th_St_interchange.jpg",
    effect: { type: "money", amount: -5 * M },
  },
  {
    id: "c8",
    deck: "chance",
    title: "Lệnh Ân Xá Đặc Biệt",
    description:
      "Nhận 1 Vé Ra Tù Miễn Phí! Cất giữ trong túi và bấm dùng bất cứ khi nào đến lượt bạn đang ở tù.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Solex_99_30_padlock_with_keys_%28DSCF2659%29.jpg/500px-Solex_99_30_padlock_with_keys_%28DSCF2659%29.jpg",
    effect: { type: "get_out_of_jail_free" },
  },
];

// CÁC THẺ KHÍ VẬN SẼ ĐƯỢC RÚT LẦN LƯỢT THEO ĐÚNG THỨ TỰ (1 → hết bộ → quay vòng lại từ đầu)
export const TREASURE_CARDS: Card[] = [
  {
    id: "t1",
    deck: "treasure",
    title: "Trúng vé số kiến thiết",
    description: "Thần tài gõ cửa! Nhận ngay 20 Triệu ₫.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Texas_Lottery_drawing.jpg/500px-Texas_Lottery_drawing.jpg",
    effect: { type: "money", amount: 20 * M },
  },
  {
    id: "t0",
    deck: "treasure",
    title: "Vé Ra Tù Miễn Phí",
    description:
      "Kho báu Khí Vận! Giữ lại vé này để mở khóa ra tù miễn phí (tiết kiệm 5 Triệu ₫) khi đến lượt bạn.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Solex_99_30_padlock_with_keys_%28DSCF2659%29.jpg/500px-Solex_99_30_padlock_with_keys_%28DSCF2659%29.jpg",
    effect: { type: "get_out_of_jail_free" },
  },
  {
    id: "t2",
    deck: "treasure",
    title: "Sinh nhật Tỷ Phú",
    description: "Mỗi người chơi khác mừng tuổi bạn 3 Triệu ₫.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Delicious_Birthday_Cake_%2814346969741%29.jpg/500px-Delicious_Birthday_Cake_%2814346969741%29.jpg",
    effect: { type: "collect_from_all", amount: 3 * M },
  },
  {
    id: "t3",
    deck: "treasure",
    title: "Hoàn thuế cuối năm",
    description: "Nhận tiền hoàn thuế +10 Triệu ₫ từ nhà nước.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Dubai_gold_coins.jpg/500px-Dubai_gold_coins.jpg",
    effect: { type: "money", amount: 10 * M },
  },
  {
    id: "t4",
    deck: "treasure",
    title: "Khám sức khỏe tổng quát",
    description: "Thanh toán viện phí 8 Triệu ₫ (góp vào Hũ Nghỉ dưỡng).",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/Hospital-de-Bellvitge.jpg/500px-Hospital-de-Bellvitge.jpg",
    effect: { type: "money", amount: -8 * M },
  },
  {
    id: "t5",
    deck: "treasure",
    title: "Đầu tư chuỗi cà phê thắng lớn",
    description: "Thu lợi nhuận quý này +12 Triệu ₫.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Viet-coffee.jpg/500px-Viet-coffee.jpg",
    effect: { type: "money", amount: 12 * M },
  },
  {
    id: "t6",
    deck: "treasure",
    title: "Tài trợ học bổng đại học",
    description:
      "Chi trả 10 Triệu ₫ đóng góp quỹ giáo dục (vào Hũ Nghỉ dưỡng).",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Columbia_University%2C_NYC_%28June_2014%29_-_09.JPG/500px-Columbia_University%2C_NYC_%28June_2014%29_-_09.JPG",
    effect: { type: "money", amount: -10 * M },
  },
  {
    id: "t7",
    deck: "treasure",
    title: "Chìa Khóa Vàng Khí Vận",
    description:
      "Bạn nhặt được Vé Ra Tù Miễn Phí trong rương Khí Vận! Được lưu vào hành trang để dùng khi vào tù.",
    image:
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/ColonialEraChestMayer.jpg/500px-ColonialEraChestMayer.jpg",
    effect: { type: "get_out_of_jail_free" },
  },
];
