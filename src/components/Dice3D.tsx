"use client";

import React, { useEffect, useRef, useState } from "react";
import { Hand, Sparkles, Eye } from "lucide-react";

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

function CubeFace({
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
  const bgClass =
    shade === "bright"
      ? "bg-gradient-to-br from-[#ffffff] via-[#f8f6ff] to-[#ebe5fa]"
      : shade === "mid"
      ? "bg-gradient-to-br from-[#eeeaf9] via-[#e0daf2] to-[#d0c8ea]"
      : "bg-gradient-to-br from-[#dfd9f0] via-[#cdc5e5] to-[#bbb1da]";

  const pipSize = sizePx >= 72 ? "h-3 w-3" : "h-2.5 w-2.5";
  const singlePipSize = sizePx >= 72 ? "h-4 w-4" : "h-3 w-3";
  const isRedPip = faceValue === 1 || faceValue === 4;

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        transform,
        backfaceVisibility: "hidden",
        boxShadow:
          "inset 0 2px 4px rgba(255,255,255,0.96), inset 0 -3px 6px rgba(90,70,140,0.24)",
      }}
      className={`absolute inset-0 grid grid-cols-3 grid-rows-3 rounded-[16px] border border-white/85 p-2.5 ${bgClass}`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {dots.includes(idx) && (
            <span
              style={{
                boxShadow:
                  "inset 0 2px 3px rgba(0,0,0,0.72), 0 1px 1px rgba(255,255,255,0.65)",
              }}
              className={`rounded-full ${
                isRedPip ? "bg-rose-600" : "bg-[#171226]"
              } ${faceValue === 1 ? singlePipSize : pipSize}`}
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
}

export function SingleDie3D({
  value,
  spinCount,
  variant,
  sizePx = 74,
  isDouble = false,
  rolling = false,
}: SingleDie3DProps) {
  const half = sizePx / 2;
  const [baseRx, baseRy] = FACE_ROTATIONS[value] || [0, 0];

  const dir = variant === "left" ? 1 : -1;
  const rx = baseRx + spinCount * 1080 * dir;
  const ry = baseRy + spinCount * 720 * -dir;

  const isoTransform =
    variant === "left"
      ? "rotateX(-26deg) rotateY(28deg) rotateZ(-8deg)"
      : "rotateX(-24deg) rotateY(-30deg) rotateZ(9deg)";

  const animClass = rolling
    ? variant === "left"
      ? "animate-dice-bounce-left"
      : "animate-dice-bounce-right"
    : variant === "left"
    ? "animate-dice-idle-left"
    : "animate-dice-idle-right";

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        perspective: "750px",
      }}
      className={`relative select-none ${animClass}`}
    >
      {/* Bóng đổ nảy đàn hồi dưới mặt đĩa */}
      <div
        className={`pointer-events-none absolute -bottom-3.5 left-1/2 h-4 w-[86%] -translate-x-1/2 rounded-full blur-md transition-all duration-300 ${
          rolling
            ? "scale-75 bg-purple-400/40"
            : isDouble
            ? "bg-amber-400/60 scale-110"
            : "bg-black/70"
        }`}
      />

      <div
        style={{
          width: "100%",
          height: "100%",
          transformStyle: "preserve-3d",
          transform: isoTransform,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            position: "relative",
            transformStyle: "preserve-3d",
            transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
            transition:
              "transform 0.88s cubic-bezier(0.18, 1.28, 0.3, 1)",
          }}
        >
          {/* Lõi đặc chống hở khe */}
          <div
            style={{
              width: `${sizePx - 6}px`,
              height: `${sizePx - 6}px`,
              left: "3px",
              top: "3px",
              transform: "translateZ(0px)",
            }}
            className="absolute rounded-xl bg-[#d8d1ec]"
          />
          <div
            style={{
              width: `${sizePx - 6}px`,
              height: `${sizePx - 6}px`,
              left: "3px",
              top: "3px",
              transform: "rotateY(90deg)",
            }}
            className="absolute rounded-xl bg-[#cbc3e3]"
          />
          <div
            style={{
              width: `${sizePx - 6}px`,
              height: `${sizePx - 6}px`,
              left: "3px",
              top: "3px",
              transform: "rotateX(90deg)",
            }}
            className="absolute rounded-xl bg-[#e4dff5]"
          />

          <CubeFace
            faceValue={1}
            sizePx={sizePx}
            shade="bright"
            transform={`translateZ(${half}px)`}
          />
          <CubeFace
            faceValue={6}
            sizePx={sizePx}
            shade="bright"
            transform={`rotateY(180deg) translateZ(${half}px)`}
          />
          <CubeFace
            faceValue={2}
            sizePx={sizePx}
            shade="mid"
            transform={`rotateX(90deg) translateZ(${half}px)`}
          />
          <CubeFace
            faceValue={5}
            sizePx={sizePx}
            shade="dark"
            transform={`rotateX(-90deg) translateZ(${half}px)`}
          />
          <CubeFace
            faceValue={3}
            sizePx={sizePx}
            shade="mid"
            transform={`rotateY(90deg) translateZ(${half}px)`}
          />
          <CubeFace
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
  sizePx = 74,
  onClick,
}: {
  dice: [number, number];
  spinCount: number;
  rolling?: boolean;
  isDouble?: boolean;
  sizePx?: number;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`relative inline-flex items-center justify-center gap-5 sm:gap-6 py-2 ${
        onClick ? "cursor-pointer group" : ""
      }`}
    >
      {isDouble && !rolling && (
        <div className="pointer-events-none absolute inset-0 -m-3 rounded-full bg-amber-400/20 blur-xl animate-pulse" />
      )}
      {rolling && (
        <div className="pointer-events-none absolute inset-0 -m-2 rounded-full border-2 border-purple-400/50 animate-ping" />
      )}
      <SingleDie3D
        value={dice[0]}
        spinCount={spinCount}
        variant="left"
        sizePx={sizePx}
        rolling={rolling}
        isDouble={isDouble}
      />
      <SingleDie3D
        value={dice[1]}
        spinCount={spinCount}
        variant="right"
        sizePx={sizePx}
        rolling={rolling}
        isDouble={isDouble}
      />
    </div>
  );
}

// ==================== ĐĨA & BÁT ÚP XÚC XẮC ("XIN MỜI NẶN!") ====================

interface DiceBowlArenaProps {
  dice: [number, number];
  spinCount: number;
  rolling: boolean;
  bowlShaking: boolean;
  isSqueezePhase: boolean;
  canSqueeze: boolean;
  rollerName?: string;
  isDouble?: boolean;
  autoOpenBowl: boolean;
  onToggleAutoOpen: () => void;
  onRollClick?: () => void;
  onRevealBowl?: () => void;
}

export function DiceBowlArena({
  dice,
  spinCount,
  rolling,
  bowlShaking,
  isSqueezePhase,
  canSqueeze,
  rollerName,
  isDouble = false,
  autoOpenBowl,
  onToggleAutoOpen,
  onRollClick,
  onRevealBowl,
}: DiceBowlArenaProps) {
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [flyingOpen, setFlyingOpen] = useState(false);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    baseX: number;
    baseY: number;
  } | null>(null);

  // Reset vị trí bát mỗi khi bước vào pha nặn bát mới hoặc lắc bát mới
  useEffect(() => {
    if (bowlShaking || isSqueezePhase) {
      const t = setTimeout(() => {
        setDragOffset({ x: 0, y: 0 });
        setIsDragging(false);
        setFlyingOpen(false);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [bowlShaking, isSqueezePhase, spinCount]);

  const showBowl = bowlShaking || isSqueezePhase || flyingOpen;

  const triggerOpenBowl = () => {
    if (flyingOpen) return;
    setFlyingOpen(true);
    setIsDragging(false);
    setTimeout(() => {
      setFlyingOpen(false);
      setDragOffset({ x: 0, y: 0 });
      onRevealBowl?.();
    }, 320);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSqueezePhase || !canSqueeze || bowlShaking || flyingOpen) return;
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
    const nx = dragStartRef.current.baseX + (e.clientX - dragStartRef.current.pointerX);
    const ny = dragStartRef.current.baseY + (e.clientY - dragStartRef.current.pointerY);
    setDragOffset({ x: nx, y: ny });

    const dist = Math.hypot(nx, ny);
    // Kéo bát lệch quá 125px thì tự tung bát mở hẳn và cho quân cờ nhảy!
    if (dist >= 125) {
      dragStartRef.current = null;
      triggerOpenBowl();
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const dragDistance = Math.hypot(dragOffset.x, dragOffset.y);

  return (
    <div className="flex flex-col items-center space-y-2 select-none">
      {/* Công tắc Bật/Tắt Tự mở bát hoặc Nặn bát thủ công */}
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#1c1532]/90 px-3 py-1 text-[11px] shadow">
        <span className="text-gray-300 font-medium">Chế độ bát:</span>
        <button
          type="button"
          onClick={onToggleAutoOpen}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-extrabold transition ${
            autoOpenBowl
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
              : "bg-amber-400 text-[#140e24] shadow-[0_0_14px_rgba(251,191,36,0.45)]"
          }`}
        >
          {autoOpenBowl ? (
            <>⚡ Tự mở bát</>
          ) : (
            <>
              <Hand className="h-3 w-3" /> Mở bát thủ công (Nặn)
            </>
          )}
        </button>
      </div>

      {/* ĐĨA SỨ VIỀN VÀNG + 2 XÚC XẮC 3D NẢY BÊN TRONG + BÁT ÚP KÉO NẶN */}
      <div className="relative flex h-[178px] w-[236px] items-center justify-center">
        {/* Đĩa ngọc viền hoàng kim */}
        <div
          style={{
            boxShadow:
              "0 16px 38px rgba(0,0,0,0.75), inset 0 3px 10px rgba(255,255,255,0.18), inset 0 -6px 16px rgba(0,0,0,0.65)",
          }}
          className={`absolute inset-2 rounded-full border-[3px] border-amber-400/65 bg-[radial-gradient(circle_at_50%_42%,#2e2352_0%,#1c1433_65%,#110b22_100%)] transition-transform ${
            bowlShaking ? "animate-bowl-shake" : ""
          }`}
        >
          {/* Hoa văn lòng đĩa */}
          <div className="pointer-events-none absolute inset-3 rounded-full border border-amber-300/20" />
          <div className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-purple-300/15" />
        </div>

        {/* Huy hiệu ĐÔI! khi đã mở bát */}
        {isDouble && !showBowl && !rolling && (
          <div className="absolute -top-2 left-1/2 z-30 -translate-x-1/2 flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-0.5 text-[10px] font-black uppercase text-black shadow-lg animate-bounce">
            <Sparkles className="h-3 w-3" /> ĐÔI! ({dice[0]}-{dice[1]})
          </div>
        )}

        {/* Cặp xúc xắc 3D nằm thật bên trong lòng đĩa (kéo hé bát là thấy nút thật!) */}
        <div className="relative z-10">
          <DicePair3D
            dice={dice}
            spinCount={spinCount}
            rolling={rolling}
            isDouble={isDouble && !showBowl}
            sizePx={68}
            onClick={!showBowl ? onRollClick : undefined}
          />
        </div>

        {/* CHIẾC BÁT ÚP LÊN ĐĨA — CÓ THỂ NẮM KÉO TỪ TỪ ĐỂ NẶN XÚC XẮC */}
        {showBowl && (
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              transform:
                !bowlShaking && !flyingOpen
                  ? `translate(${dragOffset.x}px, ${dragOffset.y}px) rotate(${
                      dragOffset.x * 0.08
                    }deg)`
                  : undefined,
              touchAction: "none",
              boxShadow:
                "0 18px 36px rgba(0,0,0,0.85), inset 0 8px 20px rgba(255,245,200,0.35), inset 0 -12px 24px rgba(15,10,35,0.85)",
            }}
            className={`absolute inset-1.5 z-30 flex flex-col items-center justify-center rounded-full border-[3.5px] border-amber-300/90 bg-[radial-gradient(circle_at_38%_30%,#5b3fd1_0%,#331f7a_52%,#190e42_92%)] ${
              bowlShaking
                ? "animate-bowl-shake"
                : flyingOpen
                ? "animate-bowl-fly-open pointer-events-none"
                : canSqueeze
                ? isDragging
                  ? "cursor-grabbing"
                  : "cursor-grab transition-transform duration-150"
                : ""
            }`}
          >
            {/* Vòng hoa văn vàng quanh thân bát */}
            <div className="pointer-events-none absolute inset-2.5 rounded-full border-2 border-amber-300/35" />
            <div className="pointer-events-none absolute inset-6 rounded-full border border-amber-200/20" />

            {/* Núm cầm đỉnh bát bằng vàng rực */}
            <div
              style={{
                boxShadow:
                  "0 4px 14px rgba(0,0,0,0.7), inset 0 2px 5px rgba(255,255,255,0.85)",
              }}
              className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-amber-100 bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-xs font-black text-[#1a102e]"
            >
              P35
            </div>

            {/* Chữ "XIN MỜI NẶN!" nổi bật trên mặt bát */}
            {!bowlShaking && isSqueezePhase && (
              <div className="mt-2 flex flex-col items-center">
                <span className="rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-black uppercase tracking-wide text-[#140d26] shadow-lg animate-pulse">
                  {canSqueeze
                    ? "✨ XIN MỜI NẶN! ✨"
                    : `⏳ ${rollerName || "Người chơi"} đang nặn...`}
                </span>
                {canSqueeze && (
                  <span className="mt-1 text-[10px] font-semibold text-amber-100/90 drop-shadow">
                    {dragDistance > 12
                      ? "Kéo thêm chút nữa để mở hẳn..."
                      : "Giữ chuột kéo bát từ từ để soi nút"}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Nút Mở Bát Nhanh (dành cho ai đang nặn muốn lật luôn) */}
      {isSqueezePhase && !bowlShaking && canSqueeze && (
        <button
          type="button"
          onClick={triggerOpenBowl}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-1.5 text-xs font-black text-[#160f29] shadow-lg hover:brightness-110 active:scale-95 transition"
        >
          <Eye className="h-3.5 w-3.5" /> Mở bát ngay!
        </button>
      )}
    </div>
  );
}
