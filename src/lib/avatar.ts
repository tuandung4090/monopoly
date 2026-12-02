// Nén và cắt vuông ảnh Avatar người chơi tải lên thành Data URL gọn nhẹ (~4-8KB) để đồng bộ mượt qua Firebase
export function compressImageToAvatarDataUrl(
  file: File,
  sizePx = 96
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được file ảnh"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Định dạng ảnh không hợp lệ"));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = sizePx;
        canvas.height = sizePx;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Trình duyệt không hỗ trợ xử lý ảnh"));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - minSide) / 2);
        const sy = Math.floor((img.height - minSide) / 2);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, sizePx, sizePx);
        const out = canvas.toDataURL("image/jpeg", 0.84);
        resolve(out);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

// Nén ảnh nền tùy chỉnh tải từ máy tính (~1366px) để lưu mượt trong localStorage mà vẫn sắc nét cho hiệu ứng Kính Lỏng
export function compressImageToWallpaperDataUrl(
  file: File,
  maxWidth = 1440
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được ảnh nền"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Ảnh nền không hợp lệ"));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Không hỗ trợ canvas"));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export const WALLPAPER_PRESETS: { id: string; name: string; url: string }[] = [
  { id: "none", name: "Đen Tuyền Kính Lỏng", url: "" },
  {
    id: "city-bw",
    name: "Siêu Đô Thị Đêm",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Skyscrapers_of_Shinjuku_2009_January.jpg/1280px-Skyscrapers_of_Shinjuku_2009_January.jpg",
  },
  {
    id: "mist-mountain",
    name: "Đỉnh Núi Sương Mờ",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Sa_Pa.jpg/1280px-Sa_Pa.jpg",
  },
  {
    id: "harbor-night",
    name: "Bến Cảng Ánh Bạc",
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Hong_Kong_Island_Skyline_2009.jpg/1280px-Hong_Kong_Island_Skyline_2009.jpg",
  },
];
