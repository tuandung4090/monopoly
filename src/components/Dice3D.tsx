"use client";

import React, { useEffect, useRef, useState } from "react";
import { Hand, Sparkles } from "lucide-react";

// Icon Vector Mở Bát Sứ phát sáng sắc nét (đồng bộ phong cách vector với icon Máy bay Sân bay)
export function BowlLiftIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {/* Đĩa dưới */}
      <ellipse cx="12" cy="18.5" rx="8.5" ry="2.5" />
      {/* Thân bát sứ vòm đang nhấc nghiêng mở lên */}
      <path d="M4.5 13.5C5.2 8.2 8.6 5.5 13.2 6.2C17.8 6.9 20.1 10.4 19.6 15.2L4.5 13.5Z" />
      {/* Núm trôn bát trên đỉnh */}
      <path d="M11.2 5.9C11.5 4.4 13.8 4.6 13.7 6.2" />
      {/* Tia sáng hé mở */}
      <path d="M7.5 16L9 14.8" />
      <path d="M12 16.5V15" />
    </svg>
  );
}

const DOTS_MAP: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Góc xoay chuẩn đưa đúng mặt giá trị 1..6 ra mặt chính (+Z)
const FACE_ROTATIONS: Record<number, [number, number]> = {
  1: [0, 0],
  6: [0, 180],
  2: [-90, 0],
  5: [90, 0],
  3: [0, -90],
  4: [0, 90],
};

// ==================== MẶT XÚC XẮC ĐỎ BÓNG PHA LÊ CHẤM TRẮNG (CHUẨN VIDEO TÀI XỈU MD5) ====================

function RubyCubeFace({
  faceValue,
  transform,
  shade = "bright",
  sizePx,
}: {
  faceValue: number;
  transform: string;
  shade?: "bright" | "mid" | "dark";
  sizePx: number;
}) {
  const dots = DOTS_MAP[faceValue] || [4];

  const surfaceBg =
    shade === "bright"
      ? "radial-gradient(circle at 28% 24%, #ff4d4d 0%, #e61220 44%, #b30612 84%, #7d020a 100%)"
      : shade === "mid"
      ? "radial-gradient(circle at 30% 26%, #ef2330 0%, #c40a17 48%, #8f040e 88%, #630107 100%)"
      : "radial-gradient(circle at 35% 30%, #d41420 0%, #9e0610 52%, #6d0209 92%, #4a0005 100%)";

  const pipPx =
    faceValue === 1
      ? Math.max(10, Math.round(sizePx * 0.24))
      : Math.max(8, Math.round(sizePx * 0.185));

  const radiusPx = Math.max(10, Math.round(sizePx * 0.22));
  const padPx = Math.max(6, Math.round(sizePx * 0.14));

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        transform,
        backfaceVisibility: "hidden",
        backgroundImage: surfaceBg,
        borderRadius: `${radiusPx}px`,
        padding: `${padPx}px`,
        boxShadow:
          "inset 0 2px 4px rgba(255,205,205,0.62), inset 0 -3px 7px rgba(55,0,5,0.78), 0 0 1px rgba(255,90,90,0.45)",
      }}
      className="absolute inset-0 grid grid-cols-3 grid-rows-3 overflow-hidden border border-[#ff7b7b]/45"
    >
      {/* Vệt phản quang kính pha lê chéo trên mặt xúc xắc đỏ */}
      <div
        style={{
          background:
            "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.08) 32%, transparent 52%)",
        }}
        className="pointer-events-none absolute inset-0"
      />

      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="relative z-10 flex items-center justify-center">
          {dots.includes(idx) && (
            <span
              style={{
                width: `${pipPx}px`,
                height: `${pipPx}px`,
                background:
                  "radial-gradient(circle at 38% 35%, #ffffff 0%, #f8fafc 68%, #e2e8f0 100%)",
                boxShadow:
                  "inset 0 1.5px 2.5px rgba(95,0,10,0.42), 0 1px 2px rgba(0,0,0,0.45), 0 0 4px rgba(255,255,255,0.35)",
              }}
              className="rounded-full"
            />
          )}
        </div>
      ))}
    </div>
  );
}

interface SingleDie3DProps {
  value: number;
  spinCount: number;
  variant: "left" | "right";
  sizePx?: number;
  isDouble?: boolean;
  rolling?: boolean;
  viewMode?: "isometric" | "dish";
}

export function SingleDie3D({
  value,
  spinCount,
  variant,
  sizePx = 68,
  isDouble = false,
  rolling = false,
  viewMode = "isometric",
}: SingleDie3DProps) {
  const half = sizePx / 2;
  const [baseRx, baseRy] = FACE_ROTATIONS[value] || [0, 0];

  const dir = variant === "left" ? 1 : -1;
  // Khi lộn nhào (rolling): xoay nhiều vòng tốc độ cao trên cả 3 trục giống hệt giây 00:06–00:07!
  const rx = baseRx + spinCount * 1440 * dir + (rolling ? 520 * dir : 0);
  const ry = baseRy + spinCount * 1080 * -dir + (rolling ? 380 * -dir : 0);

  // Góc nằm nghiêng tự nhiên trong lòng đĩa đen (giống hệt 2 viên nằm nghiêng ở giây 00:11–00:15!)
  const settledTiltZ =
    variant === "left"
      ? -28 + ((spinCount * 13) % 15)
      : 21 - ((spinCount * 11) % 14);

  const cameraTransform =
    viewMode === "dish"
      ? rolling
        ? variant === "left"
          ? "rotateX(-34deg) rotateY(32deg) rotateZ(-18deg)"
          : "rotateX(30deg) rotateY(-34deg) rotateZ(22deg)"
        : variant === "left"
        ? `rotateX(9deg) rotateY(-8deg) rotateZ(${settledTiltZ}deg)`
        : `rotateX(-8deg) rotateY(9deg) rotateZ(${settledTiltZ}deg)`
      : variant === "left"
      ? "rotateX(-25deg) rotateY(28deg) rotateZ(-8deg)"
      : "rotateX(-23deg) rotateY(-30deg) rotateZ(9deg)";

  const orbitClass = rolling
    ? variant === "left"
      ? "animate-ruby-orbit-left"
      : "animate-ruby-orbit-right"
    : "";

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        perspective: "720px",
      }}
      className={`relative select-none ${orbitClass}`}
    >
      {/* Bóng đổ đỏ thẫm dưới đáy đĩa đen */}
      <div
        className={`pointer-events-none absolute -bottom-2.5 left-1/2 h-4 w-[88%] -translate-x-1/2 rounded-full blur-md transition-all duration-300 ${
          rolling
            ? "scale-75 bg-red-600/35"
            : isDouble
            ? "bg-amber-400/55 scale-110"
            : "bg-black/90"
        }`}
      />

      <div
        style={{
          width: "100%",
          height: "100%",
          transformStyle: "preserve-3d",
          transform: cameraTransform,
          transition: "transform 0.55s cubic-bezier(0.2, 0.95, 0.3, 1)",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            position: "relative",
            transformStyle: "preserve-3d",
            transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
            transition: rolling
              ? "transform 1.02s cubic-bezier(0.25, 0.85, 0.35, 1)"
              : "transform 0.45s cubic-bezier(0.2, 1.15, 0.32, 1)",
          }}
        >
          {/* Lõi ngọc hồng lựu bên trong chống hở khe cạnh bo tròn */}
          <div
            style={{
              width: `${sizePx - 5}px`,
              height: `${sizePx - 5}px`,
              left: "2.5px",
              top: "2.5px",
              transform: "translateZ(0px)",
            }}
            className="absolute rounded-xl bg-[#9e0611]"
          />
          <div
            style={{
              width: `${sizePx - 5}px`,
              height: `${sizePx - 5}px`,
              left: "2.5px",
              top: "2.5px",
              transform: "rotateY(90deg)",
            }}
            className="absolute rounded-xl bg-[#85040d]"
          />
          <div
            style={{
              width: `${sizePx - 5}px`,
              height: `${sizePx - 5}px`,
              left: "2.5px",
              top: "2.5px",
              transform: "rotateX(90deg)",
            }}
            className="absolute rounded-xl bg-[#b40814]"
          />

          <RubyCubeFace
            faceValue={1}
            sizePx={sizePx}
            shade="bright"
            transform={`translateZ(${half}px)`}
          />
          <RubyCubeFace
            faceValue={6}
            sizePx={sizePx}
            shade="bright"
            transform={`rotateY(180deg) translateZ(${half}px)`}
          />
          <RubyCubeFace
            faceValue={2}
            sizePx={sizePx}
            shade="mid"
            transform={`rotateX(90deg) translateZ(${half}px)`}
          />
          <RubyCubeFace
            faceValue={5}
            sizePx={sizePx}
            shade="dark"
            transform={`rotateX(-90deg) translateZ(${half}px)`}
          />
          <RubyCubeFace
            faceValue={3}
            sizePx={sizePx}
            shade="mid"
            transform={`rotateY(90deg) translateZ(${half}px)`}
          />
          <RubyCubeFace
            faceValue={4}
            sizePx={sizePx}
            shade="dark"
            transform={`rotateY(-90deg) translateZ(${half}px)`}
          />
        </div>
      </div>
    </div>
  );
}

export default function DicePair3D({
  dice,
  spinCount,
  rolling = false,
  isDouble = false,
  sizePx = 68,
  viewMode = "isometric",
  onClick,
}: {
  dice: [number, number];
  spinCount: number;
  rolling?: boolean;
  isDouble?: boolean;
  sizePx?: number;
  viewMode?: "isometric" | "dish";
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`relative inline-flex items-center justify-center ${
        viewMode === "dish" ? "gap-3.5" : "gap-5 sm:gap-6 py-2"
      } ${onClick ? "cursor-pointer group" : ""}`}
    >
      <SingleDie3D
        value={dice[0]}
        spinCount={spinCount}
        variant="left"
        sizePx={sizePx}
        rolling={rolling}
        isDouble={isDouble}
        viewMode={viewMode}
      />
      <SingleDie3D
        value={dice[1]}
        spinCount={spinCount}
        variant="right"
        sizePx={sizePx}
        rolling={rolling}
        isDouble={isDouble}
        viewMode={viewMode}
      />
    </div>
  );
}

// ==================== HOA VĂN VÀNG ĐỒNG TÂM CHO ĐĨA ĐEN & BÁT SỨ TRẮNG ====================

function GoldenMeanderRing({
  size = 200,
  radius = 90,
  stroke = "#d4a84b",
  strokeWidth = 5,
  dash = "6 4",
}: {
  size?: number;
  radius?: number;
  stroke?: string;
  strokeWidth?: number;
  dash?: string;
}) {
  const half = size / 2;
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <circle
        cx={half}
        cy={half}
        r={radius + 4}
        fill="none"
        stroke={stroke}
        strokeOpacity="0.55"
        strokeWidth="1.2"
      />
      <circle
        cx={half}
        cy={half}
        r={radius}
        fill="none"
        stroke={stroke}
        strokeOpacity="0.85"
        strokeWidth={strokeWidth}
        strokeDasharray={dash}
      />
      <circle
        cx={half}
        cy={half}
        r={radius - 4}
        fill="none"
        stroke={stroke}
        strokeOpacity="0.55"
        strokeWidth="1.2"
      />
    </svg>
  );
}

// ==================== ĐĨA ĐEN VIỀN VÀNG + XÚC XẮC ĐỎ PHA LÊ + BÁT SỨ TRẮNG NGÀ (CHUẨN VIDEO 00:06 → 00:13) ====================

export type BowlStage = "open" | "tumbling" | "dropping" | "covered" | "sliding_open";

interface DiceBowlArenaProps {
  dice: [number, number];
  spinCount: number;
  bowlStage: BowlStage;
  canSqueeze: boolean;
  rollerName?: string;
  isDouble?: boolean;
  justRevealed?: boolean;
  autoOpenBowl: boolean;
  onToggleAutoOpen: () => void;
  onRollClick?: () => void;
  onManualOpenComplete?: () => void;
}

export function DiceBowlArena({
  dice,
  spinCount,
  bowlStage,
  canSqueeze,
  rollerName,
  isDouble = false,
  justRevealed = false,
  autoOpenBowl,
  onToggleAutoOpen,
  onRollClick,
  onManualOpenComplete,
}: DiceBowlArenaProps) {
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [localSlidingAway, setLocalSlidingAway] = useState(false);
  const [scrambleDice, setScrambleDice] = useState<[number, number]>([3, 5]);

  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    baseX: number;
    baseY: number;
  } | null>(null);

  // Trong lúc 2 viên xúc xắc đỏ đang lộn nhào chưa đậy bát (giây 00:06–00:07), đảo mặt liên tục để kịch tính & không lộ trước kết quả!
  useEffect(() => {
    if (bowlStage !== "tumbling") return;
    const interval = setInterval(() => {
      setScrambleDice([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
    }, 95);
    return () => clearInterval(interval);
  }, [bowlStage]);

  // Reset vị trí kéo bát mỗi khi bắt đầu chu kỳ tung mới hoặc vừa đậy bát
  useEffect(() => {
    if (bowlStage === "tumbling" || bowlStage === "dropping") {
      const t = setTimeout(() => {
        setDragOffset({ x: 0, y: 0 });
        setIsDragging(false);
        setLocalSlidingAway(false);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [bowlStage, spinCount]);

  const isTumbling = bowlStage === "tumbling";
  const showPorcelainBowl =
    bowlStage === "dropping" ||
    bowlStage === "covered" ||
    bowlStage === "sliding_open" ||
    localSlidingAway;

  const displayedDice: [number, number] = isTumbling ? scrambleDice : dice;

  const triggerSlideOpenBowl = () => {
    if (localSlidingAway) return;
    setLocalSlidingAway(true);
    setIsDragging(false);
    setTimeout(() => {
      setLocalSlidingAway(false);
      setDragOffset({ x: 0, y: 0 });
      onManualOpenComplete?.();
    }, 460);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (bowlStage !== "covered" || !canSqueeze || localSlidingAway) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      baseX: dragOffset.x,
      baseY: dragOffset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const nx =
      dragStartRef.current.baseX + (e.clientX - dragStartRef.current.pointerX);
    const ny =
      dragStartRef.current.baseY + (e.clientY - dragStartRef.current.pointerY);
    setDragOffset({ x: nx, y: ny });

    // Kéo bát sứ trượt qua ngưỡng 112px (giống giây 00:11 trong video) -> bát trượt mở hẳn!
    if (Math.hypot(nx, ny) >= 112) {
      dragStartRef.current = null;
      triggerSlideOpenBowl();
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const dragDist = Math.hypot(dragOffset.x, dragOffset.y);

  return (
    <div className="flex flex-col items-center space-y-2 select-none">
      {/* Công tắc Tự mở bát / Mở bát thủ công với Icon Vector kiểu Sân bay */}
      <div className="flex items-center gap-2 rounded-full border border-sky-400/25 bg-[#18122b]/95 px-3 py-1 text-[11px] shadow-md">
        <span className="text-gray-300 font-medium">Chế độ bát:</span>
        <button
          type="button"
          onClick={onToggleAutoOpen}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-extrabold transition ${
            autoOpenBowl
              ? "bg-sky-500/20 text-sky-300 border border-sky-400/45 shadow-[0_0_12px_rgba(56,189,248,0.28)]"
              : "bg-amber-500/20 text-amber-300 border border-amber-400/50 shadow-[0_0_14px_rgba(251,191,36,0.35)]"
          }`}
        >
          {autoOpenBowl ? (
            <>
              <BowlLiftIcon className="h-3.5 w-3.5 text-sky-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.75)]" />
              <span>Tự mở bát</span>
            </>
          ) : (
            <>
              <Hand className="h-3.5 w-3.5 text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.75)]" />
              <span>Nặn bát thủ công</span>
            </>
          )}
        </button>
      </div>

      {/* KHUNG TRÒN ĐĨA ĐEN SÂU VIỀN VÀNG + 2 XÚC XẮC ĐỎ BÓNG + BÁT SỨ TRẮNG NGÀ HOA VĂN VÀNG */}
      <div className="relative flex h-[206px] w-[206px] items-center justify-center">
        {/* Vòng hào quang vàng bừng nổ khi vừa mở bát (chuẩn giây 00:12) */}
        {justRevealed && (
          <div className="pointer-events-none absolute inset-1 rounded-full border-4 border-amber-300/85 shadow-[0_0_40px_rgba(251,191,36,0.8)] animate-dish-golden-burst" />
        )}

        {/* 1. LÒNG ĐĨA ĐEN NHUNG SÂU VIỀN VÀNG ĐỒNG (CHUẨN VIDEO 00:06 & 00:11–00:15) */}
        <div
          onClick={!showPorcelainBowl && !isTumbling ? onRollClick : undefined}
          style={{
            background:
              "radial-gradient(circle at 50% 45%, #1d1d24 0%, #0b0b0f 60%, #020204 100%)",
            boxShadow:
              "0 18px 42px rgba(0,0,0,0.88), 0 0 0 4px #b8892d, 0 0 0 7px #3b2a10, inset 0 12px 28px rgba(0,0,0,0.96), inset 0 0 12px rgba(251,191,36,0.22)",
          }}
          className={`relative flex h-[188px] w-[188px] items-center justify-center rounded-full border-2 border-[#f8dc88] ${
            onRollClick && !showPorcelainBowl && !isTumbling
              ? "cursor-pointer hover:brightness-110"
              : ""
          }`}
        >
          {/* Vòng hoa văn Vạn Tự vàng đồng chạy quanh vành đĩa đen */}
          <GoldenMeanderRing
            size={188}
            radius={84}
            stroke="#e8c162"
            strokeWidth={4}
            dash="5 3.5"
          />

          {/* Huy hiệu tổng điểm & ĐÔI khi bát đang mở */}
          {!showPorcelainBowl && !isTumbling && isDouble && (
            <div className="pointer-events-none absolute -top-3 left-1/2 z-30 -translate-x-1/2 flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 px-3 py-0.5 text-[10px] font-black uppercase text-black shadow-lg animate-bounce">
              <Sparkles className="h-3 w-3" /> ĐÔI {dice[0]}-{dice[1]}!
            </div>
          )}

          {/* 2. HAI CỤC XÚC XẮC ĐỎ BÓNG PHA LÊ CHẤM TRẮNG TRONG LÒNG ĐĨA ĐEN */}
          <div className="relative z-10">
            <DicePair3D
              dice={displayedDice}
              spinCount={spinCount}
              rolling={isTumbling}
              isDouble={isDouble && !showPorcelainBowl}
              sizePx={58}
              viewMode="dish"
            />
          </div>
        </div>

        {/* 3. CHIẾC BÁT SỨ TRẮNG NGÀ HOA VĂN VÀNG CỔ ĐIỂN (CHUẨN VIDEO 00:08 → 00:11) */}
        {showPorcelainBowl && (
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={
              {
                "--bowl-x": `${dragOffset.x}px`,
                "--bowl-y": `${dragOffset.y}px`,
                transform:
                  bowlStage === "covered" && !localSlidingAway
                    ? `translate(${dragOffset.x}px, ${dragOffset.y}px)`
                    : undefined,
                touchAction: "none",
                background:
                  "radial-gradient(circle at 38% 34%, #ffffff 0%, #fcfaf2 36%, #eee6d2 68%, #d6cab0 89%, #b09d78 100%)",
                boxShadow:
                  "0 20px 38px rgba(0,0,0,0.9), 0 4px 12px rgba(0,0,0,0.65), inset 0 6px 16px rgba(255,255,255,0.95), inset 0 -10px 22px rgba(135,112,70,0.48)",
              } as React.CSSProperties
            }
            className={`absolute z-30 flex h-[192px] w-[192px] flex-col items-center justify-center rounded-full border-[3px] border-[#dfbe70] ${
              bowlStage === "dropping"
                ? "animate-porcelain-drop pointer-events-none"
                : bowlStage === "sliding_open" || localSlidingAway
                ? "animate-porcelain-slide-open pointer-events-none"
                : canSqueeze
                ? isDragging
                  ? "cursor-grabbing"
                  : "cursor-grab transition-transform duration-100"
                : ""
            }`}
          >
            {/* Vòng hoa văn gấm vàng đồng tâm giữa thân bát sứ trắng (y hệt giây 00:09–00:11!) */}
            <GoldenMeanderRing
              size={192}
              radius={64}
              stroke="#c59a3d"
              strokeWidth={6}
              dash="4.5 3"
            />
            <GoldenMeanderRing
              size={192}
              radius={87}
              stroke="#d4ac54"
              strokeWidth={2}
              dash="3 3"
            />

            {/* Trôn bát sứ tròn nổi ở chính tâm chiếc bát trắng */}
            <div
              style={{
                background:
                  "radial-gradient(circle at 40% 36%, #ffffff 0%, #f7f3e6 65%, #e3dac3 100%)",
                boxShadow:
                  "0 4px 10px rgba(120,96,50,0.32), inset 0 2px 4px rgba(255,255,255,0.98), inset 0 -2px 5px rgba(155,130,80,0.35)",
              }}
              className="relative z-10 flex h-[92px] w-[92px] flex-col items-center justify-center rounded-full border-2 border-[#d8b76a]/75 px-2 text-center"
            >
              {bowlStage === "covered" && !localSlidingAway ? (
                canSqueeze ? (
                  <>
                    <span className="text-[11px] font-black uppercase tracking-tight text-[#8c520a] drop-shadow-[0_1px_0_rgba(255,255,255,0.9)]">
                      Xin mời nặn!
                    </span>
                    <span className="mt-0.5 text-[8.5px] font-bold leading-tight text-[#6e5633]">
                      {dragDist > 10
                        ? "Kéo thêm để mở..."
                        : "Giữ & kéo trượt bát"}
                    </span>
                  </>
                ) : (
                  <span className="text-[9.5px] font-extrabold leading-tight text-[#7c5318]">
                    ⏳ {rollerName || "Người chơi"}
                    <br />
                    đang nặn bát...
                  </span>
                )
              ) : (
                <span className="text-xs font-black tracking-widest text-[#b38736]/80">
                  P35
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Nút Mở Bát Nhanh với Icon Vector phát sáng đồng bộ kiểu Sân bay */}
      {bowlStage === "covered" && !localSlidingAway && canSqueeze && (
        <button
          type="button"
          onClick={triggerSlideOpenBowl}
          className="inline-flex items-center gap-2 rounded-xl border border-sky-400/45 bg-gradient-to-r from-[#241d46] via-[#2c2358] to-[#1e183b] px-4 py-1.5 text-xs font-extrabold text-sky-200 shadow-[0_6px_20px_rgba(56,189,248,0.28)] hover:border-sky-300 hover:text-white active:scale-95 transition"
        >
          <BowlLiftIcon className="h-4 w-4 text-sky-300 drop-shadow-[0_2px_8px_rgba(56,189,248,0.85)]" />
          <span>Mở bát ngay</span>
        </button>
      )}
    </div>
  );
}
