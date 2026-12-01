"use client";

import React from "react";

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
      ? "bg-gradient-to-br from-[#ffffff] via-[#f7f5ff] to-[#e9e4f8]"
      : shade === "mid"
      ? "bg-gradient-to-br from-[#ece8f8] via-[#ded8f0] to-[#cfc7e8]"
      : "bg-gradient-to-br from-[#ddd7ee] via-[#cbc3e3] to-[#b9afd8]";

  const pipSize = sizePx >= 80 ? "h-3.5 w-3.5" : "h-2.5 w-2.5";
  const singlePipSize = sizePx >= 80 ? "h-4 w-4" : "h-3 w-3";

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        transform,
        backfaceVisibility: "hidden",
        boxShadow:
          "inset 0 2px 4px rgba(255,255,255,0.95), inset 0 -3px 6px rgba(90,70,140,0.22)",
      }}
      className={`absolute inset-0 grid grid-cols-3 grid-rows-3 rounded-[18px] border border-white/80 p-3 ${bgClass}`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {dots.includes(idx) && (
            <span
              style={{
                boxShadow:
                  "inset 0 2px 3px rgba(0,0,0,0.75), 0 1px 1px rgba(255,255,255,0.6)",
              }}
              className={`rounded-full bg-[#171226] ${
                faceValue === 1 ? singlePipSize : pipSize
              }`}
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
  sizePx = 82,
  isDouble = false,
  rolling = false,
}: SingleDie3DProps) {
  const half = sizePx / 2;
  const [baseRx, baseRy] = FACE_ROTATIONS[value] || [0, 0];

  // Cộng bội số 360 độ mỗi lần tung để khối lập phương xoay lộn nhào thật trong không gian 3D
  const dir = variant === "left" ? 1 : -1;
  const rx = baseRx + spinCount * 720 * dir;
  const ry = baseRy + spinCount * 360 * -dir;

  // Góc đặt camera Isometric chuẩn Richup.io nhìn rõ 3 mặt khối hộp
  const isoTransform =
    variant === "left"
      ? "rotateX(-26deg) rotateY(28deg) rotateZ(-8deg)"
      : "rotateX(-24deg) rotateY(-30deg) rotateZ(9deg)";

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        perspective: "700px",
      }}
      className={`relative select-none ${rolling ? "animate-dice-bounce" : ""}`}
    >
      {/* Bóng đổ dưới mặt bàn cờ */}
      <div
        className={`pointer-events-none absolute -bottom-4 left-1/2 h-5 w-[85%] -translate-x-1/2 rounded-full blur-md transition-all duration-300 ${
          isDouble ? "bg-amber-400/55 scale-110" : "bg-black/65"
        }`}
      />

      {/* Góc nghiêng Isometric cố định */}
      <div
        style={{
          width: "100%",
          height: "100%",
          transformStyle: "preserve-3d",
          transform: isoTransform,
        }}
      >
        {/* Khối lập phương 6 mặt xoay 3D */}
        <div
          style={{
            width: "100%",
            height: "100%",
            position: "relative",
            transformStyle: "preserve-3d",
            transform: `rotateX(${rx}deg) rotateY(${ry}deg)`,
            transition:
              "transform 0.72s cubic-bezier(0.2, 1.22, 0.32, 1)",
          }}
        >
          {/* Lõi đặc bên trong chống hở khe góc bo tròn */}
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

          {/* 6 Mặt chuẩn xúc xắc quốc tế (tổng 2 mặt đối = 7) */}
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
  sizePx = 84,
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
      className={`relative inline-flex items-center justify-center gap-6 sm:gap-8 py-3 ${
        onClick ? "cursor-pointer group" : ""
      }`}
    >
      {isDouble && !rolling && (
        <div className="pointer-events-none absolute inset-0 -m-3 rounded-full bg-amber-400/15 blur-xl animate-pulse" />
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
