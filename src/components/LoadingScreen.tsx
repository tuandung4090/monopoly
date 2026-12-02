"use client";

import React, { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";

const TIPS = [
  "Luyện tập chiến thuật cùng Bot AI trước khi thi đấu với bạn bè",
  "Gom đủ bộ màu giúp nhân đôi tiền thuê đất trống và mở khóa xây nhà",
  "Bật Micro góc trên trái để thương lượng giao dịch đất trực tiếp",
  "Kéo thả cục Chat nổi đến bất kỳ góc nào trên màn hình để dễ quan sát",
  "Khi người khác bỏ qua ô đất ngon, hãy tận dụng phiên Đấu giá để mua rẻ",
];

export default function LoadingScreen({
  message = "Loading game...",
}: {
  message?: string;
}) {
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    const start = Math.floor(Math.random() * TIPS.length);
    const t0 = setTimeout(() => setTipIndex(start), 0);
    const interval = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % TIPS.length);
    }, 4500);
    return () => {
      clearTimeout(t0);
      clearInterval(interval);
    };
  }, []);

  return (
    <main className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050507] px-4 text-center select-none">
      <div className="mb-7 animate-[spin_5s_ease-in-out_infinite]">
        <div className="liquid-glass -rotate-12 grid h-16 w-16 grid-cols-2 gap-2.5 rounded-2xl p-3">
          <span className="h-2.5 w-2.5 rounded-full bg-white/85 place-self-center" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/85 place-self-center" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/85 place-self-center" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/85 place-self-center" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/85 place-self-center" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/85 place-self-center" />
        </div>
      </div>

      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
        {message}
      </h2>

      <div className="liquid-pill mt-4 inline-flex items-center justify-center gap-2 rounded-full px-4 py-1.5 text-xs sm:text-sm text-zinc-300">
        <Lightbulb className="h-4 w-4 shrink-0 text-white/85" />
        <span>
          <b className="text-white">Mẹo</b> <span className="mx-1">|</span>{" "}
          {TIPS[tipIndex]}
        </span>
      </div>
    </main>
  );
}
