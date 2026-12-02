import { GameMap, Tile } from "@/types/game";

const M = 1_000_000; // 1 Triệu VNĐ

// Kho ảnh địa danh thật độ phân giải cao (Wikimedia Commons đã xác thực)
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

// Bảng tiền thuê chuẩn Richup Việt hóa (Đơn vị: Triệu VNĐ) — MỖI MỨC GIÁ CÓ BỘ TIỀN THUÊ RIÊNG BIỆT!
// Ví dụ chuẩn Hà Nội / San Francisco (36 Tr): Đất trống 3,5 Tr | 1 nhà 18 Tr | 2 nhà 55 Tr | 3 nhà 115 Tr | 4 nhà 135 Tr | Khách sạn 152,5 Tr
const RICHUP_RENT_TR_BY_PRICE: Record<
  number,
  [number, number, number, number, number, number]
> = {
  6: [0.4, 2, 6, 18, 32, 45],
  7: [0.5, 2.5, 7.5, 22, 36, 50],
  8: [0.6, 3, 9, 25, 38, 52],
  9: [0.7, 3.5, 10, 27, 40, 55],
  10: [0.8, 4, 11, 30, 44, 60],
  11: [0.9, 4.5, 12.5, 33, 48, 65], // Ninh Bình (11 Tr)
  12: [1.0, 5, 14, 36, 52, 70],
  13: [1.1, 5.5, 16, 42, 58, 75], // Phong Nha (13 Tr)
  14: [1.2, 6, 18, 46, 63, 80],
  15: [1.3, 6.5, 19, 49, 67, 85],
  16: [1.4, 7, 20, 52, 72, 90],
  17: [1.5, 7.5, 21.5, 56, 76, 94],
  18: [1.6, 8, 23, 60, 80, 98],
  19: [1.7, 8.5, 24.5, 64, 84, 102], // Nha Trang (19 Tr)
  20: [1.8, 9, 26, 68, 88, 106],
  21: [1.9, 9.5, 28, 72, 92, 110], // Cần Thơ (21 Tr)
  22: [2.0, 10, 30, 75, 95, 114],
  23: [2.1, 10.5, 32, 78, 98, 117],
  24: [2.2, 11, 34, 82, 102, 120],
  25: [2.3, 11.5, 36, 85, 105, 123],
  26: [2.4, 12, 38, 88, 108, 126],
  27: [2.5, 13, 40, 92, 112, 130], // Đồng Nai (27 Tr)
  28: [2.6, 14, 42, 96, 116, 134],
  29: [2.8, 15, 45, 100, 120, 138], // TP. Thủ Đức (29 Tr)
  30: [3.0, 15.5, 47, 104, 124, 142],
  31: [3.1, 16, 48.5, 106, 126, 144],
  32: [3.2, 16.5, 50, 109, 129, 147],
  33: [3.3, 17, 51.5, 111, 131, 149],
  34: [3.35, 17.2, 52.5, 112.5, 132.5, 150.5],
  35: [3.4, 17.5, 53.5, 114, 134, 151.5],
  36: [3.5, 18, 55, 115, 135, 152.5], // Hà Nội / San Francisco (36 Tr)
  37: [3.8, 18.5, 56, 120, 142, 162],
  38: [4.1, 19, 57.5, 126, 150, 172],
  39: [4.5, 19.5, 58.5, 133, 160, 185],
  40: [5.0, 20, 60, 140, 170, 200], // TP. HCM / New York (40 Tr)
};

function computeDistinctRentVND(priceTr: number): number[] {
  const exact = RICHUP_RENT_TR_BY_PRICE[priceTr];
  if (exact) {
    return exact.map((tr) => Math.round(tr * M));
  }
  const roundStep = (v: number) => Math.round(v * 10) / 10;
  const r0 = roundStep(priceTr * 0.125);
  const r1 = roundStep(priceTr * 0.52);
  const r2 = roundStep(priceTr * 1.55);
  const r3 = Math.round(priceTr * 3.45);
  const r4 = Math.round(priceTr * 4.15);
  const r5 = roundStep(priceTr * 4.85);
  return [r0, r1, r2, r3, r4, r5].map((tr) => Math.round(tr * M));
}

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
  return {
    id,
    name,
    type: "property",
    group,
    color,
    price: priceTr * M,
    houseCost: houseTr * M,
    image: TILE_IMAGES[name],
    rent: computeDistinctRentVND(priceTr),
  };
}

const p = (
  name: string,
  group: string,
  color: string,
  priceTr: number,
  houseTr: number
): RawTile => ({
  name,
  type: "property",
  group,
  color,
  price: priceTr * M,
  houseCost: houseTr * M,
  image: TILE_IMAGES[name],
  rent: computeDistinctRentVND(priceTr),
});

// Helper tạo ô Quốc Gia với ảnh QUỐC KỲ sắc nét (dành riêng cho Map Siêu Đô Thị Toàn Cầu 60 Ô)
const flagProp = (
  countryName: string,
  isoCode: string,
  group: string,
  color: string,
  priceTr: number,
  houseTr: number
): RawTile => ({
  name: countryName,
  type: "property",
  group,
  color,
  price: priceTr * M,
  houseCost: houseTr * M,
  image: `https://flagcdn.com/w320/${isoCode.toLowerCase()}.png`,
  rent: computeDistinctRentVND(priceTr),
});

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

// ==================== 4 BẢN ĐỒ 40 Ô CỔ ĐIỂN (MỖI Ô ĐẤT MỘT MỨC GIÁ & TIỀN THUÊ RIÊNG BIỆT!) ====================

const VIETNAM_TILES: Tile[] = enrichTiles([
  { id: 0, name: "BẮT ĐẦU", type: "start", icon: "⏩" },
  prop(1, "Hà Giang", "brown", "#92400e", 6, 5),
  { id: 2, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(3, "Sa Pa", "brown", "#92400e", 7, 5),
  { id: 4, name: "Thuế TNCN", type: "tax", taxPercent: 10, taxAmount: 20 * M, icon: "💸" },
  { id: 5, name: "SB Nội Bài", type: "airport", price: 20 * M, icon: "✈️" },
  prop(6, "Hạ Long", "lightblue", "#38bdf8", 10, 5),
  { id: 7, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(8, "Ninh Bình", "lightblue", "#38bdf8", 11, 5),
  prop(9, "Hải Phòng", "lightblue", "#38bdf8", 12, 5),

  { id: 10, name: "NHÀ TÙ", type: "prison", icon: "⛓️" },
  prop(11, "Phong Nha", "pink", "#ec4899", 13, 10),
  { id: 12, name: "Điện lực EVN", type: "utility", price: 15 * M, icon: "⚡" },
  prop(13, "Huế", "pink", "#ec4899", 14, 10),
  prop(14, "Hội An", "pink", "#ec4899", 16, 10),
  { id: 15, name: "SB Đà Nẵng", type: "airport", price: 20 * M, icon: "✈️" },
  prop(16, "Quy Nhơn", "orange", "#f97316", 18, 10),
  { id: 17, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(18, "Nha Trang", "orange", "#f97316", 19, 10),
  prop(19, "Đà Lạt", "orange", "#f97316", 20, 10),

  { id: 20, name: "NGHỈ DƯỠNG", type: "vacation", icon: "🏝️" },
  prop(21, "Cần Thơ", "red", "#ef4444", 21, 15),
  { id: 22, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(23, "Vũng Tàu", "red", "#ef4444", 22, 15),
  prop(24, "Phú Quốc", "red", "#ef4444", 24, 15),
  { id: 25, name: "SB Tân Sơn Nhất", type: "airport", price: 20 * M, icon: "✈️" },
  prop(26, "Bình Dương", "yellow", "#eab308", 26, 15),
  prop(27, "Đồng Nai", "yellow", "#eab308", 27, 15),
  { id: 28, name: "Cấp nước SAWACO", type: "utility", price: 15 * M, icon: "💧" },
  prop(29, "Đà Nẵng", "yellow", "#eab308", 28, 15),

  { id: 30, name: "VÀO TÙ", type: "go_to_prison", icon: "🚓" },
  prop(31, "TP. Thủ Đức", "green", "#22c55e", 29, 20),
  prop(32, "Quận 7", "green", "#22c55e", 30, 20),
  { id: 33, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(34, "Hồ Tây", "green", "#22c55e", 32, 20),
  { id: 35, name: "SB Phú Quốc", type: "airport", price: 20 * M, icon: "✈️" },
  { id: 36, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(37, "Hà Nội", "blue", "#6366f1", 36, 20),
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
  prop(9, "Nha Trang", "orange", "#f97316", 19, 10),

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
  prop(21, "Cần Thơ", "red", "#ef4444", 21, 15),
  prop(22, "Phú Quốc", "red", "#ef4444", 24, 15),
  prop(23, "Vũng Tàu", "yellow", "#eab308", 26, 15),
  prop(24, "Đà Nẵng", "yellow", "#eab308", 28, 15),
  { id: 25, name: "SB Tân Sơn Nhất", type: "airport", price: 20 * M, icon: "✈️" },
  prop(26, "TP. Thủ Đức", "green", "#22c55e", 29, 20),
  prop(27, "Hồ Tây", "green", "#22c55e", 32, 20),
  prop(28, "Hà Nội", "blue", "#6366f1", 36, 20),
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
  prop(3, "Manila", "brown", "#92400e", 7, 5),
  { id: 4, name: "Thuế TNCN", type: "tax", taxPercent: 10, taxAmount: 20 * M, icon: "💸" },
  { id: 5, name: "SB Changi", type: "airport", price: 20 * M, icon: "✈️" },
  prop(6, "Istanbul", "lightblue", "#38bdf8", 10, 5),
  { id: 7, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(8, "Athens", "lightblue", "#38bdf8", 11, 5),
  prop(9, "Cairo", "lightblue", "#38bdf8", 12, 5),

  { id: 10, name: "NHÀ TÙ", type: "prison", icon: "⛓️" },
  prop(11, "Venice", "pink", "#ec4899", 13, 10),
  { id: 12, name: "Điện lực", type: "utility", price: 15 * M, icon: "⚡" },
  prop(13, "Milan", "pink", "#ec4899", 14, 10),
  prop(14, "Rome", "pink", "#ec4899", 16, 10),
  { id: 15, name: "SB Heathrow", type: "airport", price: 20 * M, icon: "✈️" },
  prop(16, "Frankfurt", "orange", "#f97316", 18, 10),
  { id: 17, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(18, "Munich", "orange", "#f97316", 19, 10),
  prop(19, "Berlin", "orange", "#f97316", 20, 10),

  { id: 20, name: "NGHỈ DƯỠNG", type: "vacation", icon: "🏝️" },
  prop(21, "Thâm Quyến", "red", "#ef4444", 21, 15),
  { id: 22, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(23, "Bắc Kinh", "red", "#ef4444", 22, 15),
  prop(24, "Thượng Hải", "red", "#ef4444", 24, 15),
  { id: 25, name: "SB Haneda", type: "airport", price: 20 * M, icon: "✈️" },
  prop(26, "Sydney", "yellow", "#eab308", 26, 15),
  prop(27, "Toronto", "yellow", "#eab308", 27, 15),
  { id: 28, name: "Cấp nước", type: "utility", price: 15 * M, icon: "💧" },
  prop(29, "Paris", "yellow", "#eab308", 28, 15),

  { id: 30, name: "VÀO TÙ", type: "go_to_prison", icon: "🚓" },
  prop(31, "Liverpool", "green", "#22c55e", 29, 20),
  prop(32, "Manchester", "green", "#22c55e", 30, 20),
  { id: 33, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(34, "London", "green", "#22c55e", 32, 20),
  { id: 35, name: "SB JFK", type: "airport", price: 20 * M, icon: "✈️" },
  { id: 36, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(37, "San Francisco", "blue", "#6366f1", 36, 20),
  { id: 38, name: "Thuế Xa Xỉ", type: "tax", taxAmount: 10 * M, icon: "💎" },
  prop(39, "New York", "blue", "#6366f1", 40, 20),
]);

const DEATH_VALLEY_TILES: Tile[] = enrichTiles([
  { id: 0, name: "BẮT ĐẦU", type: "start", icon: "⏩" },
  prop(1, "Ottawa", "red", "#dc2626", 7, 5),
  { id: 2, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(3, "Quebec", "red", "#dc2626", 8, 5),
  { id: 4, name: "Thuế TNCN", type: "tax", taxPercent: 10, taxAmount: 25 * M, icon: "💸" },
  { id: 5, name: "SB Toronto", type: "airport", price: 20 * M, icon: "✈️" },
  prop(6, "Montreal", "red", "#dc2626", 10, 10),
  { id: 7, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(8, "Vancouver", "red", "#dc2626", 12, 10),
  prop(9, "Toronto", "red", "#dc2626", 14, 10),

  { id: 10, name: "NHÀ TÙ", type: "prison", icon: "⛓️" },
  prop(11, "Wolfsburg", "cyan", "#06b6d4", 15, 10),
  { id: 12, name: "Điện lực", type: "utility", price: 15 * M, icon: "⚡" },
  prop(13, "Cologne", "cyan", "#06b6d4", 16, 10),
  prop(14, "Hamburg", "cyan", "#06b6d4", 18, 10),
  { id: 15, name: "SB Munich", type: "airport", price: 20 * M, icon: "✈️" },
  prop(16, "Frankfurt", "cyan", "#06b6d4", 19, 15),
  { id: 17, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(18, "Munich", "cyan", "#06b6d4", 21, 15),
  prop(19, "Berlin", "cyan", "#06b6d4", 22, 15),

  { id: 20, name: "NGHỈ DƯỠNG", type: "vacation", icon: "🏝️" },
  prop(21, "Glasgow", "amber", "#f59e0b", 24, 15),
  { id: 22, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(23, "Cambridge", "amber", "#f59e0b", 25, 15),
  prop(24, "Liverpool", "amber", "#f59e0b", 27, 15),
  { id: 25, name: "SB Heathrow", type: "airport", price: 20 * M, icon: "✈️" },
  prop(26, "Birmingham", "amber", "#f59e0b", 28, 20),
  prop(27, "Manchester", "amber", "#f59e0b", 29, 20),
  { id: 28, name: "Cấp nước", type: "utility", price: 15 * M, icon: "💧" },
  prop(29, "London", "amber", "#f59e0b", 31, 20),

  { id: 30, name: "VÀO TÙ", type: "go_to_prison", icon: "🚓" },
  prop(31, "Boston", "purple", "#9333ea", 33, 20),
  prop(32, "Seattle", "purple", "#9333ea", 35, 20),
  { id: 33, name: "Khí Vận", type: "treasure", icon: "🧰" },
  prop(34, "Chicago", "purple", "#9333ea", 37, 20),
  { id: 35, name: "SB JFK", type: "airport", price: 20 * M, icon: "✈️" },
  { id: 36, name: "Cơ Hội", type: "chance", icon: "❓" },
  prop(37, "San Francisco", "purple", "#9333ea", 40, 25),
  { id: 38, name: "Thuế Tử Thần", type: "tax", taxAmount: 30 * M, icon: "🔥" },
  prop(39, "New York", "purple", "#9333ea", 45, 25),
]);

// ==================== 5 BẢN ĐỒ MỞ RỘNG (44 → 48 → 52 → 56 → 60 Ô) ====================

// MAP MỚI 1: ĐẠI VIỆT MỞ RỘNG — 44 Ô (Phân tách màu Nóng - Lạnh xen kẽ rõ rệt giữa các cụm liền kề)
const VIETNAM_44_TILES: Tile[] = buildSquareMap(
  [
    p("Hà Giang", "brown", "#8b4513", 6, 5),
    chest(),
    p("Cao Bằng", "brown", "#8b4513", 7, 5),
    p("Mộc Châu", "brown", "#8b4513", 8, 5),
    tax("Thuế TNCN", 18),
    air("SB Nội Bài"),
    p("Sa Pa", "lightblue", "#0ea5e9", 10, 6),
    chance(),
    p("Ninh Bình", "lightblue", "#0ea5e9", 11, 6),
    p("Hạ Long", "lightblue", "#0ea5e9", 12, 6),
  ],
  [
    p("Phong Nha", "pink", "#ec4899", 13, 8),
    util("Điện lực EVN", "⚡"),
    p("Yên Tử", "pink", "#ec4899", 14, 8),
    p("Hải Phòng", "pink", "#ec4899", 15, 8),
    air("SB Đà Nẵng"),
    p("Cát Bà", "teal", "#10b981", 16, 10),
    chest(),
    p("Huế", "teal", "#10b981", 17, 10),
    p("Hội An", "teal", "#10b981", 18, 10),
    p("Nha Trang", "orange", "#f97316", 19, 12),
  ],
  [
    p("Quy Nhơn", "orange", "#f97316", 20, 12),
    p("Cần Thơ", "orange", "#f97316", 21, 12),
    chance(),
    p("Mũi Né", "purple", "#9333ea", 23, 14),
    p("Đà Lạt", "purple", "#9333ea", 24, 14),
    air("SB Tân Sơn Nhất"),
    p("Vũng Tàu", "purple", "#9333ea", 25, 14),
    util("Cấp nước SAWACO", "💧"),
    p("Đồng Nai", "yellow", "#eab308", 27, 16),
    p("Côn Đảo", "yellow", "#eab308", 28, 16),
  ],
  [
    p("TP. Thủ Đức", "yellow", "#eab308", 29, 16),
    p("Phú Quốc", "green", "#16a34a", 31, 18),
    chest(),
    p("Đà Nẵng", "green", "#16a34a", 32, 18),
    p("Quận 7", "green", "#16a34a", 34, 18),
    air("SB Phú Quốc"),
    chance(),
    p("Hà Nội", "red", "#dc2626", 36, 20),
    tax("Thuế Xa Xỉ", 15, "💎"),
    p("TP. HCM", "red", "#dc2626", 42, 22),
  ]
);

// MAP MỚI 2: ĐẾ CHẾ CHÂU Á — 48 Ô (Xen kẽ Nóng - Lạnh chống trùng tông màu liền kề)
const ASIA_48_TILES: Tile[] = buildSquareMap(
  [
    p("Viêng Chăn", "brown", "#8b4513", 6, 5),
    p("Phnôm Pênh", "brown", "#8b4513", 7, 5),
    chest(),
    p("Manila", "brown", "#8b4513", 8, 5),
    tax("Thuế TNCN", 18, "💸", 10),
    air("SB Nội Bài"),
    p("Đà Nẵng", "lightblue", "#0ea5e9", 11, 7),
    p("Hà Nội", "lightblue", "#0ea5e9", 12, 7),
    chance(),
    p("TP. HCM", "lightblue", "#0ea5e9", 13, 7),
    p("Chiang Mai", "pink", "#ec4899", 14, 8),
  ],
  [
    p("Phuket", "pink", "#ec4899", 15, 8),
    p("Bangkok", "pink", "#ec4899", 16, 8),
    util("Điện lực Châu Á", "⚡"),
    p("Bali", "teal", "#10b981", 17, 10),
    p("Jakarta", "teal", "#10b981", 18, 10),
    air("SB Changi"),
    p("Kuala Lumpur", "teal", "#10b981", 19, 10),
    chest(),
    p("New Delhi", "orange", "#f97316", 20, 12),
    p("Mumbai", "orange", "#f97316", 21, 12),
    p("Đài Bắc", "orange", "#f97316", 22, 12),
  ],
  [
    p("Ma Cao", "indigo", "#6366f1", 24, 14),
    chance(),
    p("Hồng Kông", "indigo", "#6366f1", 25, 14),
    p("Thâm Quyến", "indigo", "#6366f1", 26, 14),
    util("Đường sắt Cao tốc", "🚄", 18),
    air("SB Incheon"),
    p("Bắc Kinh", "yellow", "#eab308", 28, 16),
    p("Thượng Hải", "yellow", "#eab308", 29, 16),
    chest(),
    p("Jeju", "yellow", "#eab308", 30, 16),
    p("Busan", "purple", "#9333ea", 31, 18),
  ],
  [
    p("Seoul", "purple", "#9333ea", 33, 18),
    p("Kyoto", "red", "#dc2626", 34, 20),
    p("Osaka", "red", "#dc2626", 35, 20),
    util("Viễn thông Viettel", "📡", 18),
    p("Tokyo", "red", "#dc2626", 37, 20),
    air("SB Haneda"),
    p("Singapore", "cyan", "#06b6d4", 39, 22),
    p("Doha", "cyan", "#06b6d4", 41, 22),
    p("Abu Dhabi", "amber", "#d97706", 43, 25),
    tax("Thuế Xa Xỉ", 20, "💎"),
    p("Dubai", "amber", "#d97706", 46, 25),
  ]
);

// MAP MỚI 3: LIÊN MINH ÂU – MỸ — 52 Ô (12 nhóm màu tương phản cao xen kẽ Nóng - Lạnh)
const EURO_AMERICA_52_TILES: Tile[] = buildSquareMap(
  [
    p("Athens", "brown", "#8b4513", 7, 5),
    p("Santorini", "brown", "#8b4513", 8, 5),
    chest(),
    p("Istanbul", "brown", "#8b4513", 9, 5),
    tax("Thuế TNCN", 18, "💸", 10),
    p("Budapest", "lightblue", "#0ea5e9", 11, 7),
    air("SB Munich"),
    p("Prague", "lightblue", "#0ea5e9", 12, 7),
    p("Vienna", "lightblue", "#0ea5e9", 13, 7),
    chance(),
    p("Lisbon", "pink", "#ec4899", 14, 8),
    p("Madrid", "pink", "#ec4899", 15, 8),
  ],
  [
    p("Barcelona", "pink", "#ec4899", 16, 8),
    util("Điện lực", "⚡"),
    p("Florence", "teal", "#10b981", 17, 10),
    p("Venice", "teal", "#10b981", 18, 10),
    p("Milan", "teal", "#10b981", 19, 10),
    air("SB Charles de Gaulle"),
    p("Rome", "orange", "#f97316", 20, 12),
    chest(),
    p("Berlin", "orange", "#f97316", 21, 12),
    p("Munich", "orange", "#f97316", 22, 12),
    p("Frankfurt", "orange", "#f97316", 23, 12),
    p("Amsterdam", "indigo", "#6366f1", 24, 14),
  ],
  [
    p("Copenhagen", "indigo", "#6366f1", 25, 14),
    p("Stockholm", "indigo", "#6366f1", 26, 14),
    chance(),
    p("Reykjavik", "yellow", "#eab308", 27, 16),
    p("Geneva", "yellow", "#eab308", 29, 16),
    air("SB Heathrow"),
    p("Zurich", "yellow", "#eab308", 30, 16),
    util("Cảng Biển Quốc Tế", "🚢", 18),
    p("Paris", "purple", "#9333ea", 32, 18),
    p("Monaco", "purple", "#9333ea", 33, 18),
    chest(),
    p("London", "purple", "#9333ea", 34, 18),
  ],
  [
    p("Cancun", "red", "#dc2626", 35, 20),
    p("Rio de Janeiro", "red", "#dc2626", 36, 20),
    p("Buenos Aires", "red", "#dc2626", 37, 20),
    util("Năng lượng Mặt trời", "☀️", 18),
    p("Vancouver", "cyan", "#06b6d4", 38, 22),
    p("Toronto", "cyan", "#06b6d4", 39, 22),
    air("SB JFK"),
    p("Miami", "rose", "#f43f5e", 41, 22),
    p("Las Vegas", "rose", "#f43f5e", 42, 22),
    p("Los Angeles", "blue", "#2563eb", 44, 25),
    tax("Thuế Phố Wall", 25, "💎"),
    p("New York", "blue", "#2563eb", 48, 25),
  ]
);

// MAP MỚI 4: XUYÊN VIỆT SIÊU CẤP — 56 Ô (14 nhóm màu Nóng - Lạnh đan xen tách biệt hoàn toàn)
const VIETNAM_56_TILES: Tile[] = buildSquareMap(
  [
    p("Điện Biên", "brown", "#8b4513", 6, 5),
    p("Hà Giang", "brown", "#8b4513", 7, 5),
    chest(),
    p("Cao Bằng", "brown", "#8b4513", 8, 5),
    p("Lạng Sơn", "lightblue", "#0ea5e9", 9, 6),
    p("Sa Pa", "lightblue", "#0ea5e9", 10, 6),
    air("SB Nội Bài"),
    p("Ninh Bình", "lightblue", "#0ea5e9", 11, 6),
    tax("Thuế TNCN", 18),
    p("Tam Đảo", "pink", "#ec4899", 12, 8),
    p("Phong Nha", "pink", "#ec4899", 13, 8),
    chance(),
    p("Yên Tử", "pink", "#ec4899", 14, 8),
  ],
  [
    p("Hạ Long", "teal", "#10b981", 15, 9),
    p("Cát Bà", "teal", "#10b981", 16, 9),
    p("Hải Phòng", "teal", "#10b981", 17, 9),
    util("Điện lực EVN", "⚡"),
    p("Sầm Sơn", "orange", "#f97316", 18, 10),
    p("Nha Trang", "orange", "#f97316", 19, 10),
    air("SB Đà Nẵng"),
    p("Nghệ An", "orange", "#f97316", 20, 10),
    chest(),
    p("Cần Thơ", "indigo", "#6366f1", 21, 12),
    p("Quảng Trị", "indigo", "#6366f1", 22, 12),
    p("Huế", "indigo", "#6366f1", 23, 12),
    p("Hội An", "yellow", "#eab308", 24, 14),
  ],
  [
    p("Lý Sơn", "yellow", "#eab308", 25, 14),
    p("Quy Nhơn", "yellow", "#eab308", 26, 14),
    chance(),
    p("Đồng Nai", "purple", "#9333ea", 27, 15),
    p("Tuy Hòa", "purple", "#9333ea", 28, 15),
    air("SB Cam Ranh", 22),
    p("TP. Thủ Đức", "purple", "#9333ea", 29, 15),
    p("Phan Rang", "red", "#dc2626", 30, 16),
    p("Mũi Né", "red", "#dc2626", 31, 16),
    util("Cấp nước SAWACO", "💧"),
    p("Măng Đen", "cyan", "#06b6d4", 32, 18),
    p("Pleiku", "cyan", "#06b6d4", 33, 18),
    p("Buôn Ma Thuột", "cyan", "#06b6d4", 34, 18),
  ],
  [
    p("Bảo Lộc", "amber", "#d97706", 35, 20),
    p("Hà Nội", "amber", "#d97706", 36, 20),
    p("Tây Ninh", "amber", "#d97706", 37, 20),
    air("SB Cần Thơ", 22),
    p("Mỹ Tho", "green", "#22c55e", 38, 20),
    p("Bến Tre", "green", "#22c55e", 39, 20),
    p("Đà Lạt", "green", "#22c55e", 40, 20),
    p("Cà Mau", "rose", "#f43f5e", 42, 22),
    p("Côn Đảo", "rose", "#f43f5e", 45, 22),
    p("Phú Quốc", "rose", "#f43f5e", 48, 22),
    p("Đà Nẵng", "blue", "#2563eb", 50, 25),
    tax("Thuế Xa Xỉ", 22, "💎"),
    p("TP. HCM", "blue", "#2563eb", 54, 25),
  ]
);

// MAP MỚI 5: SIÊU ĐÔ THỊ TOÀN CẦU — 60 Ô QUỐC KỲ 44 QUỐC GIA THẾ GIỚI! (14 nhóm màu Nóng - Lạnh đan xen tách biệt 100% + Đủ Thuế TNCN & Thuế Xa Xỉ)
const WORLD_EMPIRE_60_TILES: Tile[] = buildSquareMap(
  [
    flagProp("Ai Cập", "eg", "brown", "#8b4513", 6, 5),
    flagProp("Ma-rốc", "ma", "brown", "#8b4513", 7, 5),
    flagProp("Nam Phi", "za", "brown", "#8b4513", 8, 5),
    chest(),
    flagProp("Lào", "la", "lightblue", "#0ea5e9", 9, 6),
    flagProp("Campuchia", "kh", "lightblue", "#0ea5e9", 10, 6),
    air("SB Nội Bài", 22),
    flagProp("Thái Lan", "th", "lightblue", "#0ea5e9", 11, 6),
    flagProp("Malaysia", "my", "pink", "#ec4899", 12, 8),
    flagProp("Indonesia", "id", "pink", "#ec4899", 13, 8),
    util("Điện lực", "⚡", 18),
    flagProp("Philippines", "ph", "pink", "#ec4899", 14, 8),
    tax("Thuế TNCN", 20, "💸", 10),
    flagProp("Ấn Độ", "in", "teal", "#10b981", 15, 10),
  ],
  [
    flagProp("Thổ Nhĩ Kỳ", "tr", "teal", "#10b981", 16, 10),
    flagProp("Hy Lạp", "gr", "teal", "#10b981", 17, 10),
    air("SB Changi", 22),
    flagProp("Bồ Đào Nha", "pt", "orange", "#f97316", 18, 11),
    flagProp("Tây Ban Nha", "es", "orange", "#f97316", 19, 11),
    flagProp("Ý", "it", "orange", "#f97316", 20, 11),
    chance(),
    flagProp("Áo", "at", "indigo", "#6366f1", 21, 12),
    flagProp("Séc", "cz", "indigo", "#6366f1", 22, 12),
    flagProp("Hungary", "hu", "indigo", "#6366f1", 23, 12),
    util("Đường sắt Cao tốc", "🚄", 18),
    air("SB Charles de Gaulle", 24),
    flagProp("Ba Lan", "pl", "yellow", "#eab308", 24, 14),
    flagProp("Rumani", "ro", "yellow", "#eab308", 25, 14),
  ],
  [
    flagProp("Đan Mạch", "dk", "yellow", "#eab308", 26, 14),
    flagProp("Thụy Điển", "se", "purple", "#9333ea", 27, 15),
    flagProp("Na Uy", "no", "purple", "#9333ea", 28, 15),
    chance(),
    flagProp("Phần Lan", "fi", "purple", "#9333ea", 29, 15),
    flagProp("Bỉ", "be", "red", "#dc2626", 30, 16),
    air("SB Heathrow", 24),
    flagProp("Hà Lan", "nl", "red", "#dc2626", 31, 16),
    flagProp("Đức", "de", "red", "#dc2626", 32, 16),
    util("Cảng Biển Quốc Tế", "🚢", 20),
    flagProp("Pháp", "fr", "cyan", "#06b6d4", 33, 18),
    flagProp("Thụy Sĩ", "ch", "cyan", "#06b6d4", 34, 18),
    air("SB Incheon", 25),
    flagProp("Anh Quốc", "gb", "cyan", "#06b6d4", 36, 18),
  ],
  [
    flagProp("Mexico", "mx", "amber", "#d97706", 37, 20),
    flagProp("Brazil", "br", "amber", "#d97706", 38, 20),
    flagProp("Argentina", "ar", "amber", "#d97706", 39, 20),
    flagProp("New Zealand", "nz", "green", "#22c55e", 40, 21),
    flagProp("Úc", "au", "green", "#22c55e", 42, 21),
    flagProp("Canada", "ca", "green", "#22c55e", 44, 21),
    util("Năng lượng Mặt trời", "☀️", 20),
    flagProp("UAE", "ae", "rose", "#f43f5e", 46, 22),
    flagProp("Singapore", "sg", "rose", "#f43f5e", 48, 22),
    flagProp("Hàn Quốc", "kr", "rose", "#f43f5e", 50, 22),
    air("SB JFK", 25),
    flagProp("Nhật Bản", "jp", "blue", "#2563eb", 53, 28),
    tax("Thuế Xa Xỉ", 25, "💎"),
    flagProp("Việt Nam", "vn", "blue", "#2563eb", 56, 28),
  ]
);

export const MAPS: GameMap[] = [
  {
    id: "vietnam",
    name: "Việt Nam Du Ký (40 Ô)",
    description: "Bản đồ 40 ô chuẩn xuyên Việt từ Hà Giang đến Hà Nội & TP.HCM.",
    badge: "40 Ô • Mặc định",
    tiles: VIETNAM_TILES,
  },
  {
    id: "vietnam-44",
    name: "Đại Việt Mở Rộng (44 Ô)",
    description: "Tăng lên 44 ô (27 tỉnh thành + 6 hạ tầng): Cao Bằng, Mộc Châu, Cát Bà, Côn Đảo.",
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
    description: "Đại chiến 60 ô Quốc kỳ 44 Quốc gia khắp 5 châu lục (từ Ai Cập, Pháp, Anh, Nhật tới Việt Nam).",
    badge: "60 Ô • Quốc kỳ",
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
