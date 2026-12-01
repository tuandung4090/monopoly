import { GameMap, Tile } from "@/types/game";

const M = 1_000_000; // 1 Triệu VNĐ

// Kho ảnh địa danh & ô chức năng thật độ phân giải cao (Wikimedia Commons đã xác thực)
const TILE_IMAGES: Record<string, string> = {
  // ==================== VIỆT NAM ====================
  "Hà Giang":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/D%E1%BB%91c_Th%E1%BA%A9m_M%C3%A3_2022_-_NKS.jpg/500px-D%E1%BB%91c_Th%E1%BA%A9m_M%C3%A3_2022_-_NKS.jpg",
  "Sa Pa":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Sa_Pa.jpg/500px-Sa_Pa.jpg",
  "Mộc Châu":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Chemocchau.jpg/500px-Chemocchau.jpg",
  "Cao Bằng":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Ban_Gioc_-_Detian_Falls2.jpg/500px-Ban_Gioc_-_Detian_Falls2.jpg",
  "Tam Đảo":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Th%E1%BB%8B_tr%E1%BA%A5n_Tam_%C4%90%E1%BA%A3o_-_NKS.jpg/500px-Th%E1%BB%8B_tr%E1%BA%A5n_Tam_%C4%90%E1%BA%A3o_-_NKS.jpg",
  "Yên Tử":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/N%C3%BAi_Y%C3%AAn_T%E1%BB%AD.jpg/500px-N%C3%BAi_Y%C3%AAn_T%E1%BB%AD.jpg",
  "Cát Bà":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/Cat_Ba_town.JPG/500px-Cat_Ba_town.JPG",
  "Bắc Ninh":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Trung_t%C3%A2m_v%C4%83n_h%C3%B3a_Kinh_B%E1%BA%AFc.jpg/500px-Trung_t%C3%A2m_v%C4%83n_h%C3%B3a_Kinh_B%E1%BA%AFc.jpg",
  "Lạng Sơn":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/M%E1%BA%ABu_S%C6%A1n.jpg/500px-M%E1%BA%ABu_S%C6%A1n.jpg",
  "Điện Biên":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/%C4%90i%E1%BB%87n_Bi%C3%AAn_Ph%E1%BB%A7.JPG/500px-%C4%90i%E1%BB%87n_Bi%C3%AAn_Ph%E1%BB%A7.JPG",
  "Hạ Long":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Ha_Long_Bay_in_2019.jpg/500px-Ha_Long_Bay_in_2019.jpg",
  "Ninh Bình":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Muaxuantamcoc.jpg/500px-Muaxuantamcoc.jpg",
  "Hải Phòng":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/S%C3%B4ng_C%E1%BA%A5m_H%E1%BA%A3i_Ph%C3%B2ng_V%E1%BB%81_%C4%90%C3%AAm_n%C4%83m_2025.jpg/500px-S%C3%B4ng_C%E1%BA%A5m_H%E1%BA%A3i_Ph%C3%B2ng_V%E1%BB%81_%C4%90%C3%AAm_n%C4%83m_2025.jpg",
  "Sầm Sơn":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Sam_Son_beach.jpg/500px-Sam_Son_beach.jpg",
  "Nghệ An":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Qu%E1%BA%A3ng_tr%C6%B0%E1%BB%9Dng_H%E1%BB%93_Ch%C3%AD_Minh.jpg/500px-Qu%E1%BA%A3ng_tr%C6%B0%E1%BB%9Dng_H%E1%BB%93_Ch%C3%AD_Minh.jpg",
  "Phong Nha":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Phongnhakebang6.jpg/500px-Phongnhakebang6.jpg",
  "Quảng Trị":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Th%C3%A0nh_c%E1%BB%95_Qu%E1%BA%A3ng_Tr%E1%BB%8B_Foto.jpg/500px-Th%C3%A0nh_c%E1%BB%95_Qu%E1%BA%A3ng_Tr%E1%BB%8B_Foto.jpg",
  "Huế":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/%C4%90%E1%BA%A1i_n%E1%BB%99i.jpg/500px-%C4%90%E1%BA%A1i_n%E1%BB%99i.jpg",
  "Hội An":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/PhoCoHoiAn.jpg/500px-PhoCoHoiAn.jpg",
  "Lý Sơn":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Mot_phan_quang_canh_Ly_Son.jpg/500px-Mot_phan_quang_canh_Ly_Son.jpg",
  "Quy Nhơn":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Skyline_of_Quy_Nhon.jpg/500px-Skyline_of_Quy_Nhon.jpg",
  "Tuy Hòa":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Th%C3%A1p_Nh%E1%BA%A1n%2C_Tuy_H%C3%B2a%2C_Ph%C3%BA_Y%C3%AAn.JPG/500px-Th%C3%A1p_Nh%E1%BA%A1n%2C_Tuy_H%C3%B2a%2C_Ph%C3%BA_Y%C3%AAn.JPG",
  "Nha Trang":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Nha_Trang_%2C_Vietnam_-_panoramio_%2835%29.jpg/500px-Nha_Trang_%2C_Vietnam_-_panoramio_%2835%29.jpg",
  "Cam Ranh":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/NGOC_SUONG_RESORT%2CCAM_RANH%2CKHANH_HOA_-_panoramio_%281%29.jpg/500px-NGOC_SUONG_RESORT%2CCAM_RANH%2CKHANH_HOA_-_panoramio_%281%29.jpg",
  "Phan Rang":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Po_Klong_Garai.jpg/500px-Po_Klong_Garai.jpg",
  "Mũi Né": "https://upload.wikimedia.org/wikipedia/commons/6/6f/Mui_Ne2.jpg",
  "Măng Đen":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Nh%C3%A0_th%E1%BB%9D_g%E1%BB%97_Kon_Tum.jpg/500px-Nh%C3%A0_th%E1%BB%9D_g%E1%BB%97_Kon_Tum.jpg",
  "Pleiku":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/Pleiku_stadium.jpg/500px-Pleiku_stadium.jpg",
  "Buôn Ma Thuột":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Bmtcitycenter.png/500px-Bmtcitycenter.png",
  "Bảo Lộc":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/C%C3%B4ng_vi%C3%AAn_B%E1%BA%A3o_L%E1%BB%99c.jpg/500px-C%C3%B4ng_vi%C3%AAn_B%E1%BA%A3o_L%E1%BB%99c.jpg",
  "Đà Lạt":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Xuan_Huong_Lake_11.jpg/500px-Xuan_Huong_Lake_11.jpg",
  "Tây Ninh":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/Ho_dau_tieng.jpg/500px-Ho_dau_tieng.jpg",
  "Mỹ Tho":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Cangmytho.jpg/500px-Cangmytho.jpg",
  "Bến Tre":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Ham_Luong_River_from_Ham_Luong_Bridge.jpg/500px-Ham_Luong_River_from_Ham_Luong_Bridge.jpg",
  "Sa Đéc":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/S%C3%B4ng_Sa_%C4%90%C3%A9c.jpg/500px-S%C3%B4ng_Sa_%C4%90%C3%A9c.jpg",
  "Châu Đốc":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Mi%E1%BA%BFu_B%C3%A0_Ch%C3%BAa_X%E1%BB%A9_N%C3%BAi_Sam.jpg/500px-Mi%E1%BA%BFu_B%C3%A0_Ch%C3%BAa_X%E1%BB%A9_N%C3%BAi_Sam.jpg",
  "Hà Tiên":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Quang_truong_ha_tien.jpg/500px-Quang_truong_ha_tien.jpg",
  "Sóc Trăng":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Chua_soc_trang.jpg/500px-Chua_soc_trang.jpg",
  "Bạc Liêu":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Bi%E1%BB%83u_t%C6%B0%E1%BB%A3ng_c%C3%A2y_%C4%91%E1%BB%9Dn_k%C3%ACm_4_B%E1%BA%A1c_Li%C3%AAu.jpg/500px-Bi%E1%BB%83u_t%C6%B0%E1%BB%A3ng_c%C3%A2y_%C4%91%E1%BB%9Dn_k%C3%ACm_4_B%E1%BA%A1c_Li%C3%AAu.jpg",
  "Cà Mau":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/B%E1%BA%A1c_Li%C3%AAu_windpower_farm.jpg/500px-B%E1%BA%A1c_Li%C3%AAu_windpower_farm.jpg",
  "Côn Đảo":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/ConDao_park_dam.jpg/500px-ConDao_park_dam.jpg",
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

  // ==================== SÂN BAY & HẠ TẦNG ====================
  "SB Nội Bài":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Domestic_Terminal_of_Noi_Bai_International_Airport_20231213.jpg/500px-Domestic_Terminal_of_Noi_Bai_International_Airport_20231213.jpg",
  "SB Đà Nẵng":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/Da_Nang_International_Airport%2C_Vietnam.jpg/500px-Da_Nang_International_Airport%2C_Vietnam.jpg",
  "SB Tân Sơn Nhất":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Tan_Son_Nhat_ramp_%2808.2026%29.jpg/500px-Tan_Son_Nhat_ramp_%2808.2026%29.jpg",
  "SB Phú Quốc":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Phu_Quoc_International_Airport.JPG/500px-Phu_Quoc_International_Airport.JPG",
  "SB Cam Ranh":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Cam_Ranh_International_Terminal.jpg/500px-Cam_Ranh_International_Terminal.jpg",
  "SB Cần Thơ":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/Can_Tho_Airport1.JPG/500px-Can_Tho_Airport1.JPG",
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
  "SB Incheon":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/%EC%9D%B8%EC%B2%9C%EA%B5%AD%EC%A0%9C%EA%B3%B5%ED%95%AD_%281472%29.jpeg/500px-%EC%9D%B8%EC%B2%9C%EA%B5%AD%EC%A0%9C%EA%B3%B5%ED%95%AD_%281472%29.jpeg",
  "SB Dubai":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Munich_Airport_Aerial_View_T1_T2_MAC.jpg/500px-Munich_Airport_Aerial_View_T1_T2_MAC.jpg",
  "SB Charles de Gaulle":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/London_-_Heathrow_%28LHR_-_EGLL%29_AN1572653.jpg/500px-London_-_Heathrow_%28LHR_-_EGLL%29_AN1572653.jpg",
  "SB Sydney":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Sydney_Airport_%28Kingsford_Smith%29_-_aerial_view_%28cropped%29.jpg/500px-Sydney_Airport_%28Kingsford_Smith%29_-_aerial_view_%28cropped%29.jpg",
  "Điện lực EVN":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/ThreeGorgesDam-China2009.jpg/500px-ThreeGorgesDam-China2009.jpg",
  "Điện lực":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/ThreeGorgesDam-China2009.jpg/500px-ThreeGorgesDam-China2009.jpg",
  "Cấp nước SAWACO":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Dalecarlia_Water_Treatment_Plant.jpg/500px-Dalecarlia_Water_Treatment_Plant.jpg",
  "Cấp nước":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Dalecarlia_Water_Treatment_Plant.jpg/500px-Dalecarlia_Water_Treatment_Plant.jpg",
  "Viễn thông Viettel":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/KVLY-TV_mast.jpg/500px-KVLY-TV_mast.jpg",
  "Đường sắt Cao tốc":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Series-N700A-F20.jpg/500px-Series-N700A-F20.jpg",
  "Cảng Biển Quốc Tế":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/MAERSK_MC_KINNEY_M%C3%96LLER_%26_MARSEILLE_MAERSK_%2848694054418%29.jpg/500px-MAERSK_MC_KINNEY_M%C3%96LLER_%26_MARSEILLE_MAERSK_%2848694054418%29.jpg",
  "Năng lượng Mặt trời":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/26/Electrical_and_Mechanical_Services_Department_Headquarters_Photovoltaics.jpg/500px-Electrical_and_Mechanical_Services_Department_Headquarters_Photovoltaics.jpg",

  // ==================== CHÂU Á & THẾ GIỚI ====================
  "Viêng Chăn":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Pha_That_Luang%2C_July_2023.jpg/500px-Pha_That_Luang%2C_July_2023.jpg",
  "Phnôm Pênh":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Le_Palais_Royal_%28Phnom_Penh%29_%286997773481%29.jpg/500px-Le_Palais_Royal_%28Phnom_Penh%29_%286997773481%29.jpg",
  Bangkok:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/4Y1A1159_Bangkok_%2833536795515%29.jpg/500px-4Y1A1159_Bangkok_%2833536795515%29.jpg",
  "Chiang Mai":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/0020-%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%9E%E0%B8%A3%E0%B8%B0%E0%B8%AA%E0%B8%B4%E0%B8%87%E0%B8%AB%E0%B9%8C%E0%B8%A7%E0%B8%A3%E0%B8%A1%E0%B8%AB%E0%B8%B2%E0%B8%A7%E0%B8%B4%E0%B8%AB%E0%B8%B2%E0%B8%A3.jpg/500px-0020-%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%9E%E0%B8%A3%E0%B8%B0%E0%B8%AA%E0%B8%B4%E0%B8%87%E0%B8%AB%E0%B9%8C%E0%B8%A7%E0%B8%A3%E0%B8%A1%E0%B8%AB%E0%B8%B2%E0%B8%A7%E0%B8%B4%E0%B8%AB%E0%B8%B2%E0%B8%A3.jpg",
  Phuket:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Phuket_Aerial.jpg/500px-Phuket_Aerial.jpg",
  Manila:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Cityscape_of_Manila%2C_2025_%2801%29.jpg/500px-Cityscape_of_Manila%2C_2025_%2801%29.jpg",
  "Kuala Lumpur":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Taman_KLCC%2C_Kuala_Lumpur_20260428_102802.jpg/500px-Taman_KLCC%2C_Kuala_Lumpur_20260428_102802.jpg",
  Bali:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/TanahLot_2014.JPG/500px-TanahLot_2014.JPG",
  Jakarta:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Bundaran_Hotel_Indonesia_%282025%29_%28cropped%29.jpg/500px-Bundaran_Hotel_Indonesia_%282025%29_%28cropped%29.jpg",
  Singapore:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Marina_Bay_Sands_%28I%29.jpg/500px-Marina_Bay_Sands_%28I%29.jpg",
  "Đài Bắc":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/Taipei_Skyline_2022.06.29.jpg/500px-Taipei_Skyline_2022.06.29.jpg",
  "Hồng Kông":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Hong_Kong_Island_Skyline_2009.jpg/500px-Hong_Kong_Island_Skyline_2009.jpg",
  "Ma Cao":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/%E5%A4%A7%E4%B8%89%E5%B7%B4%E7%89%8C%E5%9D%8A.jpg/500px-%E5%A4%A7%E4%B8%89%E5%B7%B4%E7%89%8C%E5%9D%8A.jpg",
  "Bắc Kinh":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/The_Forbidden_City_-_View_from_Coal_Hill.jpg/500px-The_Forbidden_City_-_View_from_Coal_Hill.jpg",
  "Thâm Quyến":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Commercial_area_of_futian_to_east2020.jpg/500px-Commercial_area_of_futian_to_east2020.jpg",
  "Thượng Hải":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Huangpu_Park_20124-Shanghai_%2832208802494%29.jpg/500px-Huangpu_Park_20124-Shanghai_%2832208802494%29.jpg",
  Busan:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Busan_City_Haeundae_District_%2801%29.jpg/500px-Busan_City_Haeundae_District_%2801%29.jpg",
  Jeju:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Jeju_Island.jpg/500px-Jeju_Island.jpg",
  Seoul:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/%EC%A4%91%ED%99%94%EC%A0%84%EC%9D%98_%EB%82%AE.jpg/500px-%EC%A4%91%ED%99%94%EC%A0%84%EC%9D%98_%EB%82%AE.jpg",
  Osaka:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Osaka_Castle_03bs3200.jpg/500px-Osaka_Castle_03bs3200.jpg",
  Kyoto:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Golden_Pavilion_Kinkaku-ji_water_mirror_2024.jpg/500px-Golden_Pavilion_Kinkaku-ji_water_mirror_2024.jpg",
  Tokyo:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Skyscrapers_of_Shinjuku_2009_January.jpg/500px-Skyscrapers_of_Shinjuku_2009_January.jpg",
  Mumbai:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Mumbai_03-2016_30_Gateway_of_India.jpg/500px-Mumbai_03-2016_30_Gateway_of_India.jpg",
  "New Delhi":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/India_Gate_front.jpg/500px-India_Gate_front.jpg",
  Doha:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/26/The_Pearl_Marina_in_Nov_2013.jpg/500px-The_Pearl_Marina_in_Nov_2013.jpg",
  "Abu Dhabi":
    "https://thumb.wikimedia.org/wikipedia/en/thumb/7/7d/Sheikh_Zayed_Mosque_view.jpg/500px-Sheikh_Zayed_Mosque_view.jpg",
  Dubai:
    "https://thumb.wikimedia.org/wikipedia/en/thumb/c/c7/Burj_Khalifa_2021.jpg/500px-Burj_Khalifa_2021.jpg",

  // ==================== ÂU - PHI - MỸ - ĐẠI DƯƠNG ====================
  Istanbul:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Historical_peninsula_and_modern_skyline_of_Istanbul.jpg/500px-Historical_peninsula_and_modern_skyline_of_Istanbul.jpg",
  Athens:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/1029_Acropolis_of_Athens_in_Greece_at_night_Photo_by_Giles_Laurent.jpg/500px-1029_Acropolis_of_Athens_in_Greece_at_night_Photo_by_Giles_Laurent.jpg",
  Santorini:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Oia_sunset_-_panoramio_%282%29.jpg/500px-Oia_sunset_-_panoramio_%282%29.jpg",
  Cairo:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Cairo_From_Tower_%28cropped%29.jpg/500px-Cairo_From_Tower_%28cropped%29.jpg",
  Giza:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Great_Pyramid_of_Giza_-_Pyramid_of_Khufu.jpg/500px-Great_Pyramid_of_Giza_-_Pyramid_of_Khufu.jpg",
  Marrakech:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/Marrakech%2C_Morocco_%285421595453%29_%285%29.jpg/500px-Marrakech%2C_Morocco_%285421595453%29_%285%29.jpg",
  "Cape Town":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/Table_Mountain_DanieVDM.jpg/500px-Table_Mountain_DanieVDM.jpg",
  Lisbon:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Torre_Bel%C3%A9m_April_2009-4a.jpg/500px-Torre_Bel%C3%A9m_April_2009-4a.jpg",
  Madrid:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Madrid_-_Sky_Bar_360%C2%BA_%28Hotel_Riu_Plaza_Espa%C3%B1a%29%2C_vistas_19.jpg/500px-Madrid_-_Sky_Bar_360%C2%BA_%28Hotel_Riu_Plaza_Espa%C3%B1a%29%2C_vistas_19.jpg",
  Barcelona:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/SF_maig_2_cropped.jpg/500px-SF_maig_2_cropped.jpg",
  Milan:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Milan_Cathedral_from_Piazza_del_Duomo.jpg/500px-Milan_Cathedral_from_Piazza_del_Duomo.jpg",
  Venice:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/View_of_the_Grand_Canal_from_Rialto_to_Ca%27Foscari.jpg/500px-View_of_the_Grand_Canal_from_Rialto_to_Ca%27Foscari.jpg",
  Florence:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Cattedrale_di_Santa_Maria_del_Fiore_%E2%80%93_Il_Duomo_di_Firenze.jpg/500px-Cattedrale_di_Santa_Maria_del_Fiore_%E2%80%93_Il_Duomo_di_Firenze.jpg",
  Rome:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Colosseo_2020.jpg/500px-Colosseo_2020.jpg",
  Monaco:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Panorama_von_Monaco-La_Turbie.jpg/500px-Panorama_von_Monaco-La_Turbie.jpg",
  Paris:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg/500px-La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg",
  Geneva:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Geneve_2005_001_Ork.ch.jpg/500px-Geneve_2005_001_Ork.ch.jpg",
  Zurich:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Altstadt_Z%C3%BCrich_2015.jpg/500px-Altstadt_Z%C3%BCrich_2015.jpg",
  Vienna:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Wien_-_Schloss_Sch%C3%B6nbrunn.JPG/500px-Wien_-_Schloss_Sch%C3%B6nbrunn.JPG",
  Prague:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Prague_07-2016_view_from_Lesser_Town_Tower_of_Charles_Bridge_img3.jpg/500px-Prague_07-2016_view_from_Lesser_Town_Tower_of_Charles_Bridge_img3.jpg",
  Budapest:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Hungarian_Parliament_Building_from_across_the_Danube%2C_2025-01-11.jpg/500px-Hungarian_Parliament_Building_from_across_the_Danube%2C_2025-01-11.jpg",
  Amsterdam:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Imagen_de_los_canales_conc%C3%A9ntricos_en_%C3%81msterdam.png/500px-Imagen_de_los_canales_conc%C3%A9ntricos_en_%C3%81msterdam.png",
  Stockholm:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Munkbroleden_with_Kornhamstorg_at_Gamla_Stan%2C_Stockholm%2C_Sweden_01.jpg/500px-Munkbroleden_with_Kornhamstorg_at_Gamla_Stan%2C_Stockholm%2C_Sweden_01.jpg",
  Copenhagen:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/The_Nyhavn_Canal_3.jpg/500px-The_Nyhavn_Canal_3.jpg",
  Reykjavik:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Hallgrimskirkja_mai_2026.jpg/500px-Hallgrimskirkja_mai_2026.jpg",
  Moscow:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/Saint_Basil%27s_Cathedral_in_Moscow.jpg/500px-Saint_Basil%27s_Cathedral_in_Moscow.jpg",
  Berlin:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Brandenburger_Tor_abends.jpg/500px-Brandenburger_Tor_abends.jpg",
  Munich:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Rathaus_and_Marienplatz_from_Peterskirche_-_August_2006.jpg/500px-Rathaus_and_Marienplatz_from_Peterskirche_-_August_2006.jpg",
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
  London:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/London_Skyline_%28125508655%29.jpeg/500px-London_Skyline_%28125508655%29.jpeg",
  Sydney:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Sydney_Opera_House_2026.jpg/500px-Sydney_Opera_House_2026.jpg",
  Auckland:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Auckland_skyline_-_May_2024_%282%29.jpg/500px-Auckland_skyline_-_May_2024_%282%29.jpg",
  Ottawa:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Parliament-Ottawa.jpg/500px-Parliament-Ottawa.jpg",
  Quebec:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Quebec_City_in_September_2026.jpg/500px-Quebec_City_in_September_2026.jpg",
  Montreal:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Montreal%2C_Quebec_skyline.jpg/500px-Montreal%2C_Quebec_skyline.jpg",
  Vancouver:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Skyline_of_Vancouver%2C_Canada.jpg/500px-Skyline_of_Vancouver%2C_Canada.jpg",
  Toronto:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Toronto_Skyline_from_Snake_Island%2C_September_11_2026_%2801%29.jpg/500px-Toronto_Skyline_from_Snake_Island%2C_September_11_2026_%2801%29.jpg",
  Boston:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Boston_-Massachusetts_State_House_%2848718911666%29.jpg/500px-Boston_-Massachusetts_State_House_%2848718911666%29.jpg",
  Seattle:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Seattle_Center_as_night_falls.jpg/500px-Seattle_Center_as_night_falls.jpg",
  Chicago:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Chicago_River_ferry_b.jpg/500px-Chicago_River_ferry_b.jpg",
  Miami:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Miami%2C_Florida%2C_Skyline_4.jpg/500px-Miami%2C_Florida%2C_Skyline_4.jpg",
  "Las Vegas":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Center_Strip_Before_Sunrise.jpg/500px-Center_Strip_Before_Sunrise.jpg",
  "Los Angeles":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Hollywood_sign_%288485145044%29.jpg/500px-Hollywood_sign_%288485145044%29.jpg",
  "San Francisco":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Golden_Gate_Bridge_as_seen_from_Battery_East.jpg/500px-Golden_Gate_Bridge_as_seen_from_Battery_East.jpg",
  "New York":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/View_of_Empire_State_Building_from_Rockefeller_Center_New_York_City_dllu_%28cropped%29.jpg/500px-View_of_Empire_State_Building_from_Rockefeller_Center_New_York_City_dllu_%28cropped%29.jpg",
  Cancun:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Cancun_Strand_Luftbild_%2822143397586%29.jpg/500px-Cancun_Strand_Luftbild_%2822143397586%29.jpg",
  "Rio de Janeiro":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Cidade_Maravilhosa.jpg/500px-Cidade_Maravilhosa.jpg",
  "Buenos Aires":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Puerto_Madero%2C_Buenos_Aires_%2840689219792%29_%28cropped%29.jpg/500px-Puerto_Madero%2C_Buenos_Aires_%2840689219792%29_%28cropped%29.jpg",
};

const TYPE_FALLBACK_IMAGES: Record<string, string> = {
  treasure:
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/ColonialEraChestMayer.jpg/500px-ColonialEraChestMayer.jpg",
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

type RawTile = Omit<Tile, "id">;

function enrichTiles(tiles: Tile[]): Tile[] {
  return tiles.map((t, idx) => ({
    ...t,
    id: idx,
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
  const base = Math.max(1, Math.round(priceTr * 0.12)) * M;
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

// Helpers ngắn gọn để tự động phân chia đều 4 cạnh cho bản đồ 44 → 48 → 52 → 56 → 60 ô
const p = (
  name: string,
  group: string,
  color: string,
  priceTr: number,
  houseTr: number
): RawTile => {
  const base = Math.max(1, Math.round(priceTr * 0.12)) * M;
  return {
    name,
    type: "property",
    group,
    color,
    price: priceTr * M,
    houseCost: houseTr * M,
    image: TILE_IMAGES[name],
    rent: [base, base * 5, base * 14, base * 30, base * 45, base * 60],
  };
};

const air = (name: string, priceTr = 20): RawTile => ({
  name,
  type: "airport",
  price: priceTr * M,
  icon: "✈️",
  image: TILE_IMAGES[name],
});

const util = (name: string, icon = "⚡", priceTr = 15): RawTile => ({
  name,
  type: "utility",
  price: priceTr * M,
  icon,
  image: TILE_IMAGES[name],
});

const chest = (name = "Khí Vận"): RawTile => ({
  name,
  type: "treasure",
  icon: "🧰",
});

const chance = (name = "Cơ Hội"): RawTile => ({
  name,
  type: "chance",
  icon: "❓",
});

const tax = (
  name: string,
  amountTr: number,
  icon = "💸",
  taxPercent?: number
): RawTile => ({
  name,
  type: "tax",
  taxAmount: amountTr * M,
  ...(taxPercent || name.includes("TNCN") || name.includes("Thu Nhập")
    ? { taxPercent: taxPercent || 10 }
    : {}),
  icon,
});

function buildSquareMap(
  side1: RawTile[],
  side2: RawTile[],
  side3: RawTile[],
  side4: RawTile[]
): Tile[] {
  const allRaw: RawTile[] = [
    { name: "BẮT ĐẦU", type: "start", icon: "⏩" },
    ...side1,
    { name: "NHÀ TÙ", type: "prison", icon: "⛓️" },
    ...side2,
    { name: "NGHỈ DƯỠNG", type: "vacation", icon: "🏝️" },
    ...side3,
    { name: "VÀO TÙ", type: "go_to_prison", icon: "🚓" },
    ...side4,
  ];
  return enrichTiles(allRaw.map((item, idx) => ({ ...item, id: idx })));
}

// ==================== 4 BẢN ĐỒ 40 Ô CỔ ĐIỂN ====================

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
  { id: 37, name: "Khí Vận", type: "treasure", icon: "🧰" },
  { id: 38, name: "Khí Vận", type: "treasure", icon: "🧰" },
  { id: 39, name: "Cơ Hội", type: "chance", icon: "❓" },
]);

const CLASSIC_WORLD_TILES: Tile[] = enrichTiles([
  { id: 0, name: "BẮT ĐẦU", type: "start", icon: "⏩" },
  prop(1, "Bangkok", "brown", "#92400e", 6, 5),
  { id: 2, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(3, "Manila", "brown", "#92400e", 6, 5),
  { id: 4, name: "Thuế TNCN", type: "tax", taxPercent: 10, taxAmount: 20 * M, icon: "💸" },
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

// ==================== 5 BẢN ĐỒ MỚI TĂNG DẦN SỐ Ô & ĐỊA DANH (44 → 48 → 52 → 56 → 60 Ô) ====================

// MAP MỚI 1: ĐẠI VIỆT MỞ RỘNG — 44 Ô (10 ô giữa mỗi cạnh → 27 đất + 4 sân bay + 2 công ty = 33 BĐS)
const VIETNAM_44_TILES: Tile[] = buildSquareMap(
  [
    p("Hà Giang", "brown", "#92400e", 6, 5),
    chest(),
    p("Cao Bằng", "brown", "#92400e", 7, 5),
    p("Mộc Châu", "brown", "#92400e", 8, 5),
    tax("Thuế TNCN", 18),
    air("SB Nội Bài"),
    p("Sa Pa", "lightblue", "#38bdf8", 10, 6),
    chance(),
    p("Hạ Long", "lightblue", "#38bdf8", 11, 6),
    p("Ninh Bình", "lightblue", "#38bdf8", 12, 6),
  ],
  [
    p("Cát Bà", "teal", "#14b8a6", 13, 8),
    util("Điện lực EVN", "⚡"),
    p("Yên Tử", "teal", "#14b8a6", 14, 8),
    p("Hải Phòng", "teal", "#14b8a6", 15, 8),
    air("SB Đà Nẵng"),
    p("Phong Nha", "pink", "#ec4899", 16, 10),
    chest(),
    p("Huế", "pink", "#ec4899", 17, 10),
    p("Hội An", "pink", "#ec4899", 18, 10),
    p("Lý Sơn", "orange", "#f97316", 19, 12),
  ],
  [
    p("Quy Nhơn", "orange", "#f97316", 20, 12),
    p("Nha Trang", "orange", "#f97316", 21, 12),
    chance(),
    p("Mũi Né", "red", "#ef4444", 23, 14),
    p("Đà Lạt", "red", "#ef4444", 24, 14),
    air("SB Tân Sơn Nhất"),
    p("Cần Thơ", "red", "#ef4444", 25, 14),
    util("Cấp nước SAWACO", "💧"),
    p("Vũng Tàu", "yellow", "#eab308", 27, 16),
    p("Côn Đảo", "yellow", "#eab308", 28, 16),
  ],
  [
    p("Phú Quốc", "yellow", "#eab308", 29, 16),
    p("Đà Nẵng", "green", "#22c55e", 31, 18),
    chest(),
    p("TP. Thủ Đức", "green", "#22c55e", 32, 18),
    p("Quận 7", "green", "#22c55e", 34, 18),
    air("SB Phú Quốc"),
    chance(),
    p("Hồ Tây", "blue", "#6366f1", 36, 20),
    tax("Thuế Xa Xỉ", 15, "💎"),
    p("TP. HCM", "blue", "#6366f1", 42, 22),
  ]
);

// MAP MỚI 2: ĐẾ CHẾ CHÂU Á — 48 Ô (11 ô giữa mỗi cạnh → 31 đất + 4 sân bay + 3 công ty = 38 BĐS)
const ASIA_48_TILES: Tile[] = buildSquareMap(
  [
    p("Viêng Chăn", "brown", "#92400e", 6, 5),
    p("Phnôm Pênh", "brown", "#92400e", 7, 5),
    chest(),
    p("Manila", "brown", "#92400e", 8, 5),
    tax("Thuế TNCN", 18, "💸", 10),
    air("SB Nội Bài"),
    p("Hà Nội", "lightblue", "#38bdf8", 11, 7),
    p("Đà Nẵng", "lightblue", "#38bdf8", 12, 7),
    chance(),
    p("TP. HCM", "lightblue", "#38bdf8", 13, 7),
    p("Chiang Mai", "teal", "#14b8a6", 14, 8),
  ],
  [
    p("Phuket", "teal", "#14b8a6", 15, 8),
    p("Bangkok", "teal", "#14b8a6", 16, 8),
    util("Điện lực Châu Á", "⚡"),
    p("Bali", "pink", "#ec4899", 17, 10),
    p("Jakarta", "pink", "#ec4899", 18, 10),
    air("SB Changi"),
    p("Kuala Lumpur", "pink", "#ec4899", 19, 10),
    chest(),
    p("New Delhi", "orange", "#f97316", 20, 12),
    p("Mumbai", "orange", "#f97316", 21, 12),
    p("Đài Bắc", "orange", "#f97316", 22, 12),
  ],
  [
    p("Ma Cao", "red", "#ef4444", 24, 14),
    chance(),
    p("Hồng Kông", "red", "#ef4444", 25, 14),
    p("Thâm Quyến", "red", "#ef4444", 26, 14),
    util("Đường sắt Cao tốc", "🚄", 18),
    air("SB Incheon"),
    p("Bắc Kinh", "yellow", "#eab308", 28, 16),
    p("Thượng Hải", "yellow", "#eab308", 29, 16),
    chest(),
    p("Jeju", "yellow", "#eab308", 30, 16),
    p("Busan", "lime", "#84cc16", 31, 18),
  ],
  [
    p("Seoul", "lime", "#84cc16", 33, 18),
    p("Kyoto", "green", "#22c55e", 34, 20),
    p("Osaka", "green", "#22c55e", 35, 20),
    util("Viễn thông Viettel", "📡", 18),
    p("Tokyo", "green", "#22c55e", 37, 20),
    air("SB Haneda"),
    chance(),
    p("Singapore", "purple", "#a855f7", 39, 22),
    p("Doha", "purple", "#a855f7", 41, 22),
    p("Abu Dhabi", "blue", "#6366f1", 43, 25),
    p("Dubai", "blue", "#6366f1", 46, 25),
  ]
);

// MAP MỚI 3: LIÊN MINH ÂU – MỸ — 52 Ô (12 ô giữa mỗi cạnh → 35 đất + 4 sân bay + 3 công ty = 42 BĐS)
const EURO_AMERICA_52_TILES: Tile[] = buildSquareMap(
  [
    p("Athens", "brown", "#92400e", 7, 5),
    p("Santorini", "brown", "#92400e", 8, 5),
    chest(),
    p("Istanbul", "brown", "#92400e", 9, 5),
    tax("Thuế TNCN", 18, "💸", 10),
    p("Budapest", "lightblue", "#38bdf8", 11, 7),
    air("SB Munich"),
    p("Prague", "lightblue", "#38bdf8", 12, 7),
    p("Vienna", "lightblue", "#38bdf8", 13, 7),
    chance(),
    p("Lisbon", "teal", "#14b8a6", 14, 8),
    p("Madrid", "teal", "#14b8a6", 15, 8),
  ],
  [
    p("Barcelona", "teal", "#14b8a6", 16, 8),
    util("Điện lực", "⚡"),
    p("Florence", "pink", "#ec4899", 17, 10),
    p("Venice", "pink", "#ec4899", 18, 10),
    p("Milan", "pink", "#ec4899", 19, 10),
    air("SB Charles de Gaulle"),
    p("Rome", "orange", "#f97316", 20, 12),
    chest(),
    p("Berlin", "orange", "#f97316", 21, 12),
    p("Munich", "orange", "#f97316", 22, 12),
    p("Frankfurt", "orange", "#f97316", 23, 12),
    p("Amsterdam", "red", "#ef4444", 24, 14),
  ],
  [
    p("Copenhagen", "red", "#ef4444", 25, 14),
    p("Stockholm", "red", "#ef4444", 26, 14),
    chance(),
    p("Reykjavik", "yellow", "#eab308", 27, 16),
    p("Geneva", "yellow", "#eab308", 29, 16),
    air("SB Heathrow"),
    p("Zurich", "yellow", "#eab308", 30, 16),
    util("Cảng Biển Quốc Tế", "🚢", 18),
    p("Paris", "lime", "#84cc16", 32, 18),
    p("Monaco", "lime", "#84cc16", 33, 18),
    chest(),
    p("London", "lime", "#84cc16", 34, 18),
  ],
  [
    p("Cancun", "green", "#22c55e", 35, 20),
    p("Rio de Janeiro", "green", "#22c55e", 36, 20),
    p("Buenos Aires", "green", "#22c55e", 37, 20),
    util("Năng lượng Mặt trời", "☀️", 18),
    p("Vancouver", "cyan", "#06b6d4", 38, 22),
    p("Toronto", "cyan", "#06b6d4", 39, 22),
    air("SB JFK"),
    p("Miami", "purple", "#a855f7", 41, 22),
    p("Las Vegas", "purple", "#a855f7", 42, 22),
    p("Los Angeles", "blue", "#6366f1", 44, 25),
    tax("Thuế Phố Wall", 25, "💎"),
    p("New York", "blue", "#6366f1", 48, 25),
  ]
);

// MAP MỚI 4: XUYÊN VIỆT SIÊU CẤP — 56 Ô (13 ô giữa mỗi cạnh → 39 đất + 5 sân bay + 3 công ty = 47 BĐS)
const VIETNAM_56_TILES: Tile[] = buildSquareMap(
  [
    p("Điện Biên", "brown", "#92400e", 6, 5),
    p("Hà Giang", "brown", "#92400e", 7, 5),
    chest(),
    p("Cao Bằng", "brown", "#92400e", 8, 5),
    p("Lạng Sơn", "lightblue", "#38bdf8", 9, 6),
    p("Sa Pa", "lightblue", "#38bdf8", 10, 6),
    air("SB Nội Bài"),
    p("Mộc Châu", "lightblue", "#38bdf8", 11, 6),
    tax("Thuế TNCN", 18),
    p("Tam Đảo", "teal", "#14b8a6", 12, 8),
    p("Bắc Ninh", "teal", "#14b8a6", 13, 8),
    chance(),
    p("Yên Tử", "teal", "#14b8a6", 14, 8),
  ],
  [
    p("Hạ Long", "pink", "#ec4899", 15, 9),
    p("Cát Bà", "pink", "#ec4899", 16, 9),
    p("Hải Phòng", "pink", "#ec4899", 17, 9),
    util("Điện lực EVN", "⚡"),
    p("Ninh Bình", "orange", "#f97316", 18, 10),
    p("Sầm Sơn", "orange", "#f97316", 19, 10),
    air("SB Đà Nẵng"),
    p("Nghệ An", "orange", "#f97316", 20, 10),
    chest(),
    p("Phong Nha", "amber", "#d97706", 21, 12),
    p("Quảng Trị", "amber", "#d97706", 22, 12),
    p("Huế", "amber", "#d97706", 23, 12),
    p("Hội An", "red", "#ef4444", 24, 14),
  ],
  [
    p("Lý Sơn", "red", "#ef4444", 25, 14),
    p("Quy Nhơn", "red", "#ef4444", 26, 14),
    chance(),
    p("Tuy Hòa", "rose", "#f43f5e", 27, 15),
    p("Nha Trang", "rose", "#f43f5e", 28, 15),
    air("SB Cam Ranh", 22),
    p("Cam Ranh", "rose", "#f43f5e", 29, 15),
    p("Phan Rang", "yellow", "#eab308", 30, 16),
    p("Mũi Né", "yellow", "#eab308", 31, 16),
    util("Cấp nước SAWACO", "💧"),
    p("Măng Đen", "lime", "#84cc16", 32, 18),
    p("Pleiku", "lime", "#84cc16", 33, 18),
    p("Buôn Ma Thuột", "lime", "#84cc16", 34, 18),
  ],
  [
    p("Bảo Lộc", "green", "#22c55e", 35, 20),
    p("Đà Lạt", "green", "#22c55e", 36, 20),
    p("Tây Ninh", "green", "#22c55e", 37, 20),
    air("SB Cần Thơ", 22),
    p("Mỹ Tho", "cyan", "#06b6d4", 38, 20),
    p("Bến Tre", "cyan", "#06b6d4", 39, 20),
    p("Cần Thơ", "cyan", "#06b6d4", 40, 20),
    chest(),
    p("Cà Mau", "purple", "#a855f7", 41, 22),
    p("Côn Đảo", "purple", "#a855f7", 43, 22),
    p("Phú Quốc", "purple", "#a855f7", 45, 22),
    p("Hà Nội", "blue", "#6366f1", 48, 25),
    p("TP. HCM", "blue", "#6366f1", 52, 25),
  ]
);

// MAP MỚI 5: SIÊU ĐÔ THỊ TOÀN CẦU — 60 Ô CỰC ĐẠI (14 ô giữa mỗi cạnh → 44 đất + 6 sân bay + 4 công ty = 54 BĐS!)
const WORLD_EMPIRE_60_TILES: Tile[] = buildSquareMap(
  [
    p("Giza", "brown", "#92400e", 6, 5),
    p("Marrakech", "brown", "#92400e", 7, 5),
    p("Cape Town", "brown", "#92400e", 8, 5),
    chest(),
    p("Viêng Chăn", "lightblue", "#38bdf8", 9, 6),
    p("Bangkok", "lightblue", "#38bdf8", 10, 6),
    air("SB Nội Bài", 22),
    p("Hà Nội", "lightblue", "#38bdf8", 12, 7),
    p("TP. HCM", "teal", "#14b8a6", 13, 8),
    p("Kuala Lumpur", "teal", "#14b8a6", 14, 8),
    util("Điện lực", "⚡", 18),
    p("Bali", "teal", "#14b8a6", 15, 8),
    chance(),
    p("Mumbai", "pink", "#ec4899", 16, 10),
  ],
  [
    p("New Delhi", "pink", "#ec4899", 17, 10),
    p("Istanbul", "pink", "#ec4899", 18, 10),
    air("SB Changi", 22),
    p("Athens", "orange", "#f97316", 19, 11),
    p("Santorini", "orange", "#f97316", 20, 11),
    p("Rome", "orange", "#f97316", 21, 11),
    chest(),
    p("Venice", "amber", "#d97706", 22, 12),
    p("Barcelona", "amber", "#d97706", 23, 12),
    p("Madrid", "amber", "#d97706", 24, 12),
    util("Đường sắt Cao tốc", "🚄", 18),
    air("SB Charles de Gaulle", 24),
    p("Vienna", "red", "#ef4444", 25, 14),
    p("Prague", "red", "#ef4444", 26, 14),
  ],
  [
    p("Budapest", "red", "#ef4444", 27, 14),
    p("Amsterdam", "rose", "#f43f5e", 28, 15),
    p("Berlin", "rose", "#f43f5e", 29, 15),
    chance(),
    p("Stockholm", "rose", "#f43f5e", 30, 15),
    p("Moscow", "yellow", "#eab308", 31, 16),
    air("SB Heathrow", 24),
    p("Paris", "yellow", "#eab308", 32, 16),
    p("Monaco", "yellow", "#eab308", 34, 16),
    util("Cảng Biển Quốc Tế", "🚢", 20),
    p("Zurich", "lime", "#84cc16", 35, 18),
    p("London", "lime", "#84cc16", 36, 18),
    air("SB Incheon", 25),
    p("Đài Bắc", "lime", "#84cc16", 37, 18),
  ],
  [
    p("Hồng Kông", "green", "#22c55e", 38, 20),
    p("Thượng Hải", "green", "#22c55e", 39, 20),
    p("Bắc Kinh", "green", "#22c55e", 40, 20),
    chest(),
    p("Seoul", "cyan", "#06b6d4", 41, 21),
    p("Kyoto", "cyan", "#06b6d4", 42, 21),
    p("Tokyo", "cyan", "#06b6d4", 44, 21),
    util("Năng lượng Mặt trời", "☀️", 20),
    p("Sydney", "purple", "#a855f7", 45, 22),
    p("Singapore", "purple", "#a855f7", 46, 22),
    p("Dubai", "purple", "#a855f7", 48, 22),
    air("SB JFK", 25),
    p("San Francisco", "blue", "#6366f1", 52, 28),
    p("New York", "blue", "#6366f1", 56, 28),
  ]
);

export const MAPS: GameMap[] = [
  {
    id: "vietnam",
    name: "Việt Nam Du Ký (40 Ô)",
    description: "Bản đồ 40 ô chuẩn cổ điển xuyên Việt từ Hà Giang đến TP.HCM.",
    badge: "40 Ô • Mặc định",
    tiles: VIETNAM_TILES,
  },
  {
    id: "vietnam-44",
    name: "Đại Việt Mở Rộng (44 Ô)",
    description: "Tăng lên 44 ô (27 tỉnh thành + 6 hạ tầng): thêm Cao Bằng, Mộc Châu, Cát Bà, Lý Sơn, Côn Đảo.",
    badge: "44 Ô • Mới",
    tiles: VIETNAM_44_TILES,
  },
  {
    id: "asia-48",
    name: "Đế Chế Châu Á (48 Ô)",
    description: "Mở rộng 48 ô (31 đô thị Châu Á): từ Đông Nam Á, Ấn Độ, Hàn, Nhật đến Trung Đông.",
    badge: "48 Ô • Nhiều đất",
    tiles: ASIA_48_TILES,
  },
  {
    id: "euro-america-52",
    name: "Liên Minh Âu – Mỹ (52 Ô)",
    description: "Đại bản đồ 52 ô (35 thành phố Âu – Mỹ): Santorini, Venice, Monaco, Rio, Las Vegas, New York.",
    badge: "52 Ô • Đại chiến",
    tiles: EURO_AMERICA_52_TILES,
  },
  {
    id: "vietnam-56",
    name: "Xuyên Việt Siêu Cấp (56 Ô)",
    description: "Siêu bản đồ 56 ô quy tụ 39 địa danh khắp Bắc – Trung – Tây Nguyên – Miền Tây – Hải đảo.",
    badge: "56 Ô • Khổng lồ",
    tiles: VIETNAM_56_TILES,
  },
  {
    id: "world-empire-60",
    name: "Siêu Đô Thị Toàn Cầu (60 Ô)",
    description: "Đỉnh cao 60 ô (54 bất động sản mua được!): Kim Tự Tháp Giza tới Phố Wall New York.",
    badge: "60 Ô • Cực đại",
    tiles: WORLD_EMPIRE_60_TILES,
  },
  {
    id: "world",
    name: "Thế Giới Kinh Điển (40 Ô)",
    description: "Du ngoạn các siêu đô thị toàn cầu trên khung 40 ô nhanh gọn.",
    badge: "40 Ô • Quốc tế",
    tiles: CLASSIC_WORLD_TILES,
  },
  {
    id: "lucky-wheel",
    name: "Vòng Quay May Mắn (40 Ô)",
    description: "2 cạnh dọc dày đặc Cơ Hội, Khí Vận và Thuế — kịch tính, dễ lật kèo.",
    badge: "40 Ô • Giải trí",
    tiles: LUCKY_WHEEL_TILES,
  },
  {
    id: "death-valley",
    name: "Thung Lũng Tử Thần (40 Ô)",
    description: "4 cụm màu siêu dài, thuế cực nặng dành cho cao thủ chiến thuật.",
    badge: "40 Ô • Khó",
    tiles: DEATH_VALLEY_TILES,
  },
];
