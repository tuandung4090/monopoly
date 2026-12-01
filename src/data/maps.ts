import { GameMap, Tile } from "@/types/game";

const M = 1_000_000; // 1 Triệu VNĐ

// Kho ảnh địa danh & ô chức năng đã xác thực độ phân giải cao
const TILE_IMAGES: Record<string, string> = {
  // Việt Nam
  "Hà Giang":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/D%E1%BB%91c_Th%E1%BA%A9m_M%C3%A3_2022_-_NKS.jpg/500px-D%E1%BB%91c_Th%E1%BA%A9m_M%C3%A3_2022_-_NKS.jpg",
  "Sa Pa":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Sa_Pa.jpg/500px-Sa_Pa.jpg",
  "Hạ Long":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Ha_Long_Bay_in_2019.jpg/500px-Ha_Long_Bay_in_2019.jpg",
  "Ninh Bình":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Muaxuantamcoc.jpg/500px-Muaxuantamcoc.jpg",
  "Hải Phòng":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/S%C3%B4ng_C%E1%BA%A5m_H%E1%BA%A3i_Ph%C3%B2ng_V%E1%BB%81_%C4%90%C3%AAm_n%C4%83m_2025.jpg/500px-S%C3%B4ng_C%E1%BA%A5m_H%E1%BA%A3i_Ph%C3%B2ng_V%E1%BB%81_%C4%90%C3%AAm_n%C4%83m_2025.jpg",
  "Phong Nha":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Phongnhakebang6.jpg/500px-Phongnhakebang6.jpg",
  "Huế":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/%C4%90%E1%BA%A1i_n%E1%BB%99i.jpg/500px-%C4%90%E1%BA%A1i_n%E1%BB%99i.jpg",
  "Hội An":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/PhoCoHoiAn.jpg/500px-PhoCoHoiAn.jpg",
  "Quy Nhơn":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Skyline_of_Quy_Nhon.jpg/500px-Skyline_of_Quy_Nhon.jpg",
  "Nha Trang":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Nha_Trang_%2C_Vietnam_-_panoramio_%2835%29.jpg/500px-Nha_Trang_%2C_Vietnam_-_panoramio_%2835%29.jpg",
  "Đà Lạt":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Xuan_Huong_Lake_11.jpg/500px-Xuan_Huong_Lake_11.jpg",
  "Cần Thơ":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/Can-tho-tuonglamphotos.jpg/500px-Can-tho-tuonglamphotos.jpg",
  "Vũng Tàu":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Nh%C3%ACn_to%C3%A0n_c%E1%BA%A3nh_TP.V%C5%A8NG_T%C3%80U_t%E1%BB%AB_C%C3%A1p_treo_V%C5%A9ng_T%C3%A0u.jpg/500px-Nh%C3%ACn_to%C3%A0n_c%E1%BA%A3nh_TP.V%C5%A8NG_T%C3%80U_t%E1%BB%AB_C%C3%A1p_treo_V%C5%A9ng_T%C3%A0u.jpg",
  "Phú Quốc":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Bai-sao-phu-quoc-tuonglamphotos.jpg/500px-Bai-sao-phu-quoc-tuonglamphotos.jpg",
  "Bình Dương":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Binh_Duong_Collage.jpg/500px-Binh_Duong_Collage.jpg",
  "Đồng Nai":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/C%C3%B4ng_vi%C3%AAn_Nguy%E1%BB%85n_V%C4%83n_Tr%E1%BB%8B_-_panoramio_%281%29.jpg/500px-C%C3%B4ng_vi%C3%AAn_Nguy%E1%BB%85n_V%C4%83n_Tr%E1%BB%8B_-_panoramio_%281%29.jpg",
  "Đà Nẵng":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Golden_Bridge_at_Ba_Na_Hills_20250718.jpg/500px-Golden_Bridge_at_Ba_Na_Hills_20250718.jpg",
  "TP. Thủ Đức":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Ho_Chi_Minh_City_panorama_2019_%28cropped%29.jpg/500px-Ho_Chi_Minh_City_panorama_2019_%28cropped%29.jpg",
  "Quận 7":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Khu_%C4%91%C3%B4_th%E1%BB%8B_Ph%C3%BA_M%E1%BB%B9_H%C6%B0ng_Qu%E1%BA%ADn_7_Th%C3%A0nh_Ph%E1%BB%91_H%E1%BB%93_Ch%C3%AD_Minh.jpg/500px-Khu_%C4%91%C3%B4_th%E1%BB%8B_Ph%C3%BA_M%E1%BB%B9_H%C6%B0ng_Qu%E1%BA%ADn_7_Th%C3%A0nh_Ph%E1%BB%91_H%E1%BB%93_Ch%C3%AD_Minh.jpg",
  "Hồ Tây":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/H%E1%BB%93_T%C3%A2y_ho%C3%A0ng_h%C3%B4n_-_NKS.jpg/500px-H%E1%BB%93_T%C3%A2y_ho%C3%A0ng_h%C3%B4n_-_NKS.jpg",
  "Hà Nội":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Thap_Rua.jpg/500px-Thap_Rua.jpg",
  "TP. HCM":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Ho_Chi_Minh_City%2C_City_Hall%2C_2020-01_CN-03.jpg/500px-Ho_Chi_Minh_City%2C_City_Hall%2C_2020-01_CN-03.jpg",

  // Sân bay & Công ty dịch vụ
  "SB Nội Bài":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Domestic_Terminal_of_Noi_Bai_International_Airport_20231213.jpg/500px-Domestic_Terminal_of_Noi_Bai_International_Airport_20231213.jpg",
  "SB Đà Nẵng":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/Da_Nang_International_Airport%2C_Vietnam.jpg/500px-Da_Nang_International_Airport%2C_Vietnam.jpg",
  "SB Tân Sơn Nhất":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Tan_Son_Nhat_ramp_%2808.2026%29.jpg/500px-Tan_Son_Nhat_ramp_%2808.2026%29.jpg",
  "SB Phú Quốc":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Phu_Quoc_International_Airport.JPG/500px-Phu_Quoc_International_Airport.JPG",
  "SB Changi":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/All_haneda.jpg/500px-All_haneda.jpg",
  "SB Heathrow":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/London_-_Heathrow_%28LHR_-_EGLL%29_AN1572653.jpg/500px-London_-_Heathrow_%28LHR_-_EGLL%29_AN1572653.jpg",
  "SB Haneda":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/All_haneda.jpg/500px-All_haneda.jpg",
  "SB JFK":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/JFK_Aerial_Nov_14_2018.jpg/500px-JFK_Aerial_Nov_14_2018.jpg",
  "SB Toronto":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Toronto_by_Sentinel-2_%28cropped%29.jpg/500px-Toronto_by_Sentinel-2_%28cropped%29.jpg",
  "SB Munich":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Munich_Airport_Aerial_View_T1_T2_MAC.jpg/500px-Munich_Airport_Aerial_View_T1_T2_MAC.jpg",
  "Điện lực EVN":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/ThreeGorgesDam-China2009.jpg/500px-ThreeGorgesDam-China2009.jpg",
  "Điện lực":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/ThreeGorgesDam-China2009.jpg/500px-ThreeGorgesDam-China2009.jpg",
  "Cấp nước SAWACO":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Dalecarlia_Water_Treatment_Plant.jpg/500px-Dalecarlia_Water_Treatment_Plant.jpg",
  "Cấp nước":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Dalecarlia_Water_Treatment_Plant.jpg/500px-Dalecarlia_Water_Treatment_Plant.jpg",

  // Thế Giới & Thung Lũng Tử Thần
  Bangkok:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/4Y1A1159_Bangkok_%2833536795515%29.jpg/500px-4Y1A1159_Bangkok_%2833536795515%29.jpg",
  Manila:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Cityscape_of_Manila%2C_2025_%2801%29.jpg/500px-Cityscape_of_Manila%2C_2025_%2801%29.jpg",
  Istanbul:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Historical_peninsula_and_modern_skyline_of_Istanbul.jpg/500px-Historical_peninsula_and_modern_skyline_of_Istanbul.jpg",
  Athens:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/1029_Acropolis_of_Athens_in_Greece_at_night_Photo_by_Giles_Laurent.jpg/500px-1029_Acropolis_of_Athens_in_Greece_at_night_Photo_by_Giles_Laurent.jpg",
  Cairo:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Cairo_From_Tower_%28cropped%29.jpg/500px-Cairo_From_Tower_%28cropped%29.jpg",
  Milan:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Milan_Cathedral_from_Piazza_del_Duomo.jpg/500px-Milan_Cathedral_from_Piazza_del_Duomo.jpg",
  Rome:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Colosseo_2020.jpg/500px-Colosseo_2020.jpg",
  Madrid:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Madrid_-_Sky_Bar_360%C2%BA_%28Hotel_Riu_Plaza_Espa%C3%B1a%29%2C_vistas_19.jpg/500px-Madrid_-_Sky_Bar_360%C2%BA_%28Hotel_Riu_Plaza_Espa%C3%B1a%29%2C_vistas_19.jpg",
  Berlin:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Brandenburger_Tor_abends.jpg/500px-Brandenburger_Tor_abends.jpg",
  Munich:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Rathaus_and_Marienplatz_from_Peterskirche_-_August_2006.jpg/500px-Rathaus_and_Marienplatz_from_Peterskirche_-_August_2006.jpg",
  Paris:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg/500px-La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg",
  Seoul:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/%EC%A4%91%ED%99%94%EC%A0%84%EC%9D%98_%EB%82%AE.jpg/500px-%EC%A4%91%ED%99%94%EC%A0%84%EC%9D%98_%EB%82%AE.jpg",
  "Thượng Hải":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Huangpu_Park_20124-Shanghai_%2832208802494%29.jpg/500px-Huangpu_Park_20124-Shanghai_%2832208802494%29.jpg",
  Tokyo:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Skyscrapers_of_Shinjuku_2009_January.jpg/500px-Skyscrapers_of_Shinjuku_2009_January.jpg",
  Sydney:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Sydney_Opera_House_2026.jpg/500px-Sydney_Opera_House_2026.jpg",
  Toronto:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Toronto_Skyline_from_Snake_Island%2C_September_11_2026_%2801%29.jpg/500px-Toronto_Skyline_from_Snake_Island%2C_September_11_2026_%2801%29.jpg",
  Singapore:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Marina_Bay_Sands_%28I%29.jpg/500px-Marina_Bay_Sands_%28I%29.jpg",
  London:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/London_Skyline_%28125508655%29.jpeg/500px-London_Skyline_%28125508655%29.jpeg",
  Zurich:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Altstadt_Z%C3%BCrich_2015.jpg/500px-Altstadt_Z%C3%BCrich_2015.jpg",
  Dubai:
    "https://thumb.wikimedia.org/wikipedia/en/thumb/c/c7/Burj_Khalifa_2021.jpg/500px-Burj_Khalifa_2021.jpg",
  "San Francisco":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Golden_Gate_Bridge_as_seen_from_Battery_East.jpg/500px-Golden_Gate_Bridge_as_seen_from_Battery_East.jpg",
  "New York":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/View_of_Empire_State_Building_from_Rockefeller_Center_New_York_City_dllu_%28cropped%29.jpg/500px-View_of_Empire_State_Building_from_Rockefeller_Center_New_York_City_dllu_%28cropped%29.jpg",
  Ottawa:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Parliament-Ottawa.jpg/500px-Parliament-Ottawa.jpg",
  Quebec:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Quebec_City_in_September_2026.jpg/500px-Quebec_City_in_September_2026.jpg",
  Montreal:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Montreal%2C_Quebec_skyline.jpg/500px-Montreal%2C_Quebec_skyline.jpg",
  Vancouver:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Skyline_of_Vancouver%2C_Canada.jpg/500px-Skyline_of_Vancouver%2C_Canada.jpg",
  Wolfsburg:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Wolfsburgskyline2-2.jpg/500px-Wolfsburgskyline2-2.jpg",
  Cologne:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/K%C3%B6lner_Dom_-_Westfassade_2022_ohne_Ger%C3%BCst-0968_b.jpg/500px-K%C3%B6lner_Dom_-_Westfassade_2022_ohne_Ger%C3%BCst-0968_b.jpg",
  Hamburg:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Hamburg%2C_Landungsbr%C3%BCcken_--_2016_--_3131-7.jpg/500px-Hamburg%2C_Landungsbr%C3%BCcken_--_2016_--_3131-7.jpg",
  Frankfurt:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Frankfurt_am_Main%2C_Central_business_district_%282024%29.jpg/500px-Frankfurt_am_Main%2C_Central_business_district_%282024%29.jpg",
  Glasgow:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Glasgow_-_aerial_-_2025-04-17_14.jpg/500px-Glasgow_-_aerial_-_2025-04-17_14.jpg",
  Cambridge:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Rear_of_the_King%27s_College_and_the_Gibbs%27_Building.jpg/500px-Rear_of_the_King%27s_College_and_the_Gibbs%27_Building.jpg",
  Liverpool:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Pier_Head%2C_Liverpool_-_geograph.org.uk_-_3059094.jpg/500px-Pier_Head%2C_Liverpool_-_geograph.org.uk_-_3059094.jpg",
  Birmingham:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Birmingham_Skyline_from_the_West.jpg/500px-Birmingham_Skyline_from_the_West.jpg",
  Manchester:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Tower_Blocks_over_Knott_Mill%2C_geograph_6866152_by_David_Dixon.jpg/500px-Tower_Blocks_over_Knott_Mill%2C_geograph_6866152_by_David_Dixon.jpg",
  Boston:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Boston_-Massachusetts_State_House_%2848718911666%29.jpg/500px-Boston_-Massachusetts_State_House_%2848718911666%29.jpg",
  Seattle:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Seattle_Center_as_night_falls.jpg/500px-Seattle_Center_as_night_falls.jpg",
  Chicago:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Chicago_River_ferry_b.jpg/500px-Chicago_River_ferry_b.jpg",
};

const TYPE_FALLBACK_IMAGES: Record<string, string> = {
  treasure:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Pyle_pirates_burying2.jpg/500px-Pyle_pirates_burying2.jpg",
  chance:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/6sided_dice_%28cropped%29.jpg/500px-6sided_dice_%28cropped%29.jpg",
  tax: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Dubai_gold_coins.jpg/500px-Dubai_gold_coins.jpg",
  prison:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Alcatraz_Island_photo_Don_Ramey_Logan.jpg/500px-Alcatraz_Island_photo_Don_Ramey_Logan.jpg",
  vacation:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Pyramid_resort_jasper.JPG/500px-Pyramid_resort_jasper.JPG",
  go_to_prison:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/Washington_DC_Metropolitan_Police_Department_Dodge_Charger_No._1605.jpg/500px-Washington_DC_Metropolitan_Police_Department_Dodge_Charger_No._1605.jpg",
};

function enrichTiles(tiles: Tile[]): Tile[] {
  return tiles.map((t) => ({
    ...t,
    image:
      t.image ||
      TILE_IMAGES[t.name] ||
      (t.name.includes("Xa Xỉ")
        ? "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Rough_Diamond.jpg/500px-Rough_Diamond.jpg"
        : TYPE_FALLBACK_IMAGES[t.type]),
  }));
}

function prop(
  id: number,
  name: string,
  group: string,
  color: string,
  priceTr: number,
  houseTr: number
): Tile {
  const base = Math.round(priceTr * 0.1) * M;
  return {
    id,
    name,
    type: "property",
    group,
    color,
    price: priceTr * M,
    houseCost: houseTr * M,
    image: TILE_IMAGES[name],
    rent: [base, base * 5, base * 14, base * 30, base * 45, base * 60],
  };
}

const VIETNAM_TILES: Tile[] = enrichTiles([
  { id: 0, name: "BẮT ĐẦU", type: "start", icon: "⏩" },
  prop(1, "Hà Giang", "brown", "#92400e", 6, 5),
  { id: 2, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(3, "Sa Pa", "brown", "#92400e", 6, 5),
  { id: 4, name: "Thuế TNCN", type: "tax", taxPercent: 10, taxAmount: 20 * M, icon: "💸" },
  { id: 5, name: "SB Nội Bài", type: "airport", price: 20 * M, icon: "✈️" },
  prop(6, "Hạ Long", "lightblue", "#38bdf8", 10, 5),
  { id: 7, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(8, "Ninh Bình", "lightblue", "#38bdf8", 10, 5),
  prop(9, "Hải Phòng", "lightblue", "#38bdf8", 12, 5),

  { id: 10, name: "NHÀ TÙ", type: "prison", icon: "⛓️" },
  prop(11, "Phong Nha", "pink", "#ec4899", 14, 10),
  { id: 12, name: "Điện lực EVN", type: "utility", price: 15 * M, icon: "⚡" },
  prop(13, "Huế", "pink", "#ec4899", 14, 10),
  prop(14, "Hội An", "pink", "#ec4899", 16, 10),
  { id: 15, name: "SB Đà Nẵng", type: "airport", price: 20 * M, icon: "✈️" },
  prop(16, "Quy Nhơn", "orange", "#f97316", 18, 10),
  { id: 17, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(18, "Nha Trang", "orange", "#f97316", 18, 10),
  prop(19, "Đà Lạt", "orange", "#f97316", 20, 10),

  { id: 20, name: "NGHỈ DƯỠNG", type: "vacation", icon: "🏝️" },
  prop(21, "Cần Thơ", "red", "#ef4444", 22, 15),
  { id: 22, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(23, "Vũng Tàu", "red", "#ef4444", 22, 15),
  prop(24, "Phú Quốc", "red", "#ef4444", 24, 15),
  { id: 25, name: "SB Tân Sơn Nhất", type: "airport", price: 20 * M, icon: "✈️" },
  prop(26, "Bình Dương", "yellow", "#eab308", 26, 15),
  prop(27, "Đồng Nai", "yellow", "#eab308", 26, 15),
  { id: 28, name: "Cấp nước SAWACO", type: "utility", price: 15 * M, icon: "💧" },
  prop(29, "Đà Nẵng", "yellow", "#eab308", 28, 15),

  { id: 30, name: "VÀO TÙ", type: "go_to_prison", icon: "🚓" },
  prop(31, "TP. Thủ Đức", "green", "#22c55e", 30, 20),
  prop(32, "Quận 7", "green", "#22c55e", 30, 20),
  { id: 33, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(34, "Hồ Tây", "green", "#22c55e", 32, 20),
  { id: 35, name: "SB Phú Quốc", type: "airport", price: 20 * M, icon: "✈️" },
  { id: 36, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(37, "Hà Nội", "blue", "#6366f1", 35, 20),
  { id: 38, name: "Thuế Xa Xỉ", type: "tax", taxAmount: 10 * M, icon: "💎" },
  prop(39, "TP. HCM", "blue", "#6366f1", 40, 20),
]);

const LUCKY_WHEEL_TILES: Tile[] = enrichTiles([
  { id: 0, name: "BẮT ĐẦU", type: "start", icon: "⏩" },
  prop(1, "Sa Pa", "brown", "#92400e", 6, 5),
  prop(2, "Hà Giang", "brown", "#92400e", 8, 5),
  prop(3, "Hạ Long", "lightblue", "#38bdf8", 10, 5),
  prop(4, "Hải Phòng", "lightblue", "#38bdf8", 12, 5),
  { id: 5, name: "SB Nội Bài", type: "airport", price: 20 * M, icon: "✈️" },
  prop(6, "Huế", "pink", "#ec4899", 14, 10),
  prop(7, "Hội An", "pink", "#ec4899", 16, 10),
  prop(8, "Đà Lạt", "orange", "#f97316", 18, 10),
  prop(9, "Nha Trang", "orange", "#f97316", 20, 10),

  { id: 10, name: "NHÀ TÙ", type: "prison", icon: "⛓️" },
  { id: 11, name: "Khí Vận", type: "treasure", icon: "🧰" },
  { id: 12, name: "Thuế TNCN", type: "tax", taxPercent: 10, taxAmount: 15 * M, icon: "💸" },
  { id: 13, name: "Cơ Hội", type: "chance", icon: "❓" },
  { id: 14, name: "Khí Vận", type: "treasure", icon: "🧰" },
  { id: 15, name: "SB Đà Nẵng", type: "airport", price: 20 * M, icon: "✈️" },
  { id: 16, name: "Cơ Hội", type: "chance", icon: "❓" },
  { id: 17, name: "Khí Vận", type: "treasure", icon: "🧰" },
  { id: 18, name: "Thuế Xa Xỉ", type: "tax", taxAmount: 7.5 * M, icon: "💎" },
  { id: 19, name: "Cơ Hội", type: "chance", icon: "❓" },

  { id: 20, name: "NGHỈ DƯỠNG", type: "vacation", icon: "🏝️" },
  prop(21, "Cần Thơ", "red", "#ef4444", 22, 15),
  prop(22, "Phú Quốc", "red", "#ef4444", 24, 15),
  prop(23, "Vũng Tàu", "yellow", "#eab308", 26, 15),
  prop(24, "Đà Nẵng", "yellow", "#eab308", 28, 15),
  { id: 25, name: "SB Tân Sơn Nhất", type: "airport", price: 20 * M, icon: "✈️" },
  prop(26, "Bình Dương", "green", "#22c55e", 30, 20),
  prop(27, "TP. Thủ Đức", "green", "#22c55e", 32, 20),
  prop(28, "Hà Nội", "blue", "#6366f1", 35, 20),
  prop(29, "TP. HCM", "blue", "#6366f1", 40, 20),

  { id: 30, name: "VÀO TÙ", type: "go_to_prison", icon: "🚓" },
  { id: 31, name: "Khí Vận", type: "treasure", icon: "🧰" },
  { id: 32, name: "Cơ Hội", type: "chance", icon: "❓" },
  { id: 33, name: "Thuế Xa Xỉ", type: "tax", taxAmount: 7.5 * M, icon: "💎" },
  { id: 34, name: "Khí Vận", type: "treasure", icon: "🧰" },
  { id: 35, name: "SB Phú Quốc", type: "airport", price: 20 * M, icon: "✈️" },
  { id: 36, name: "Cơ Hội", type: "chance", icon: "❓" },
  { id: 37, name: "Hoàn Thuế", type: "treasure", icon: "🎁" },
  { id: 38, name: "Khí Vận", type: "treasure", icon: "🧰" },
  { id: 39, name: "Cơ Hội", type: "chance", icon: "❓" },
]);

const CLASSIC_WORLD_TILES: Tile[] = enrichTiles([
  { id: 0, name: "BẮT ĐẦU", type: "start", icon: "⏩" },
  prop(1, "Bangkok", "brown", "#92400e", 6, 5),
  { id: 2, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(3, "Manila", "brown", "#92400e", 6, 5),
  { id: 4, name: "Thuế Thu Nhập", type: "tax", taxAmount: 20 * M, icon: "💸" },
  { id: 5, name: "SB Changi", type: "airport", price: 20 * M, icon: "✈️" },
  prop(6, "Istanbul", "lightblue", "#38bdf8", 10, 5),
  { id: 7, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(8, "Athens", "lightblue", "#38bdf8", 10, 5),
  prop(9, "Cairo", "lightblue", "#38bdf8", 12, 5),

  { id: 10, name: "NHÀ TÙ", type: "prison", icon: "⛓️" },
  prop(11, "Milan", "pink", "#ec4899", 14, 10),
  { id: 12, name: "Điện lực", type: "utility", price: 15 * M, icon: "⚡" },
  prop(13, "Rome", "pink", "#ec4899", 14, 10),
  prop(14, "Madrid", "pink", "#ec4899", 16, 10),
  { id: 15, name: "SB Heathrow", type: "airport", price: 20 * M, icon: "✈️" },
  prop(16, "Berlin", "orange", "#f97316", 18, 10),
  { id: 17, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(18, "Munich", "orange", "#f97316", 18, 10),
  prop(19, "Paris", "orange", "#f97316", 20, 10),

  { id: 20, name: "NGHỈ DƯỠNG", type: "vacation", icon: "🏝️" },
  prop(21, "Seoul", "red", "#ef4444", 22, 15),
  { id: 22, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(23, "Thượng Hải", "red", "#ef4444", 22, 15),
  prop(24, "Tokyo", "red", "#ef4444", 24, 15),
  { id: 25, name: "SB Haneda", type: "airport", price: 20 * M, icon: "✈️" },
  prop(26, "Sydney", "yellow", "#eab308", 26, 15),
  prop(27, "Toronto", "yellow", "#eab308", 26, 15),
  { id: 28, name: "Cấp nước", type: "utility", price: 15 * M, icon: "💧" },
  prop(29, "Singapore", "yellow", "#eab308", 28, 15),

  { id: 30, name: "VÀO TÙ", type: "go_to_prison", icon: "🚓" },
  prop(31, "London", "green", "#22c55e", 30, 20),
  prop(32, "Zurich", "green", "#22c55e", 30, 20),
  { id: 33, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(34, "Dubai", "green", "#22c55e", 32, 20),
  { id: 35, name: "SB JFK", type: "airport", price: 20 * M, icon: "✈️" },
  { id: 36, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(37, "San Francisco", "blue", "#6366f1", 35, 20),
  { id: 38, name: "Thuế Xa Xỉ", type: "tax", taxAmount: 10 * M, icon: "💎" },
  prop(39, "New York", "blue", "#6366f1", 40, 20),
]);

const DEATH_VALLEY_TILES: Tile[] = enrichTiles([
  { id: 0, name: "BẮT ĐẦU", type: "start", icon: "⏩" },
  prop(1, "Ottawa", "red", "#ef4444", 8, 5),
  { id: 2, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(3, "Quebec", "red", "#ef4444", 8, 5),
  { id: 4, name: "Thuế Nặng", type: "tax", taxAmount: 25 * M, icon: "💀" },
  { id: 5, name: "SB Toronto", type: "airport", price: 20 * M, icon: "✈️" },
  prop(6, "Montreal", "red", "#ef4444", 12, 10),
  { id: 7, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(8, "Vancouver", "red", "#ef4444", 12, 10),
  prop(9, "Toronto", "red", "#ef4444", 14, 10),

  { id: 10, name: "NHÀ TÙ", type: "prison", icon: "⛓️" },
  prop(11, "Wolfsburg", "orange", "#f97316", 16, 10),
  { id: 12, name: "Điện lực", type: "utility", price: 15 * M, icon: "⚡" },
  prop(13, "Cologne", "orange", "#f97316", 16, 10),
  prop(14, "Hamburg", "orange", "#f97316", 18, 10),
  { id: 15, name: "SB Munich", type: "airport", price: 20 * M, icon: "✈️" },
  prop(16, "Frankfurt", "orange", "#f97316", 20, 15),
  { id: 17, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(18, "Munich", "orange", "#f97316", 20, 15),
  prop(19, "Berlin", "orange", "#f97316", 22, 15),

  { id: 20, name: "NGHỈ DƯỠNG", type: "vacation", icon: "🏝️" },
  prop(21, "Glasgow", "green", "#22c55e", 24, 15),
  { id: 22, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(23, "Cambridge", "green", "#22c55e", 24, 15),
  prop(24, "Liverpool", "green", "#22c55e", 26, 15),
  { id: 25, name: "SB Heathrow", type: "airport", price: 20 * M, icon: "✈️" },
  prop(26, "Birmingham", "green", "#22c55e", 28, 20),
  prop(27, "Manchester", "green", "#22c55e", 28, 20),
  { id: 28, name: "Cấp nước", type: "utility", price: 15 * M, icon: "💧" },
  prop(29, "London", "green", "#22c55e", 30, 20),

  { id: 30, name: "VÀO TÙ", type: "go_to_prison", icon: "🚓" },
  prop(31, "Boston", "blue", "#6366f1", 32, 20),
  prop(32, "Seattle", "blue", "#6366f1", 32, 20),
  { id: 33, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(34, "Chicago", "blue", "#6366f1", 34, 20),
  { id: 35, name: "SB JFK", type: "airport", price: 20 * M, icon: "✈️" },
  { id: 36, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(37, "San Francisco", "blue", "#6366f1", 38, 25),
  { id: 38, name: "Thuế Tử Thần", type: "tax", taxAmount: 30 * M, icon: "🔥" },
  prop(39, "New York", "blue", "#6366f1", 45, 25),
]);

export const MAPS: GameMap[] = [
  {
    id: "vietnam",
    name: "Việt Nam Du Ký",
    description: "Bản đồ 40 ô chuẩn cổ điển xuyên Việt từ Hà Giang đến TP.HCM.",
    badge: "Mặc định",
    tiles: VIETNAM_TILES,
  },
  {
    id: "world",
    name: "Thế Giới Kinh Điển",
    description: "Du ngoạn các siêu đô thị toàn cầu: Tokyo, Paris, Dubai, New York.",
    badge: "Quốc tế",
    tiles: CLASSIC_WORLD_TILES,
  },
  {
    id: "lucky-wheel",
    name: "Vòng Quay May Mắn",
    description: "2 cạnh dọc dày đặc Cơ Hội, Khí Vận và Thuế — kịch tính, dễ lật kèo.",
    badge: "Giải trí",
    tiles: LUCKY_WHEEL_TILES,
  },
  {
    id: "death-valley",
    name: "Thung Lũng Tử Thần",
    description: "4 cụm màu siêu dài, thuế cực nặng dành cho cao thủ chiến thuật.",
    badge: "Khó",
    tiles: DEATH_VALLEY_TILES,
  },
];
