"use client";

import React, { useEffect, useRef, useState } from "react";
import { Hand, Sparkles } from "lucide-react";
import { rollDie6 } from "@/lib/mt19937_64";

export function BowlLiftIcon({
  className = "h-4 w-4",
}: {
  className?: string;
}) {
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
      <ellipse cx="12" cy="18.5" rx="8.5" ry="2.5" />
      <path d="M4.5 13.5C5.2 8.2 8.6 5.5 13.2 6.2C17.8 6.9 20.1 10.4 19.6 15.2L4.5 13.5Z" />
      <path d="M11.2 5.9C11.5 4.4 13.8 4.6 13.7 6.2" />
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

const FACE_ROTATIONS: Record<number, [number, number]> = {
  1: [0, 0],
  6: [0, 180],
  2: [-90, 0],
  5: [90, 0],
  3: [0, -90],
  4: [0, 90],
};

export type DiceSkin = "ivory" | "crimson" | "obsidian";

// MẶT XÚC XẮC 3D CHÂN THỰC (CHẤT LIỆU XƯƠNG NGÀ / HỒNG NGỌC / ĐÁ ĐEN + LỖ NÚT KHOÉT LÕM CHỎM CẦU THẬT)
function RealisticSculptedFace({
  faceValue,
  transform,
  shade = "top",
  sizePx,
  skin = "ivory",
}: {
  faceValue: number;
  transform: string;
  shade?: "top" | "front" | "side" | "bottom";
  sizePx: number;
  skin?: DiceSkin;
}) {
  const dots = DOTS_MAP[faceValue] || [4];
  const isRedPip = faceValue === 1 || faceValue === 4;
  const cornerRadius = Math.max(9, Math.round(sizePx * 0.2));

  // Đa lớp ánh sáng studio + phản quang cạnh vát (bevel) tạo độ nặng khối thật, loại bỏ cảm giác nhựa phẳng
  const ivorySurface =
    shade === "top"
      ? "radial-gradient(circle at 24% 20%, rgba(255,255,255,0.96) 0%, rgba(251,248,240,0.45) 40%, transparent 72%), linear-gradient(145deg, #fdfcf8 0%, #f1ece0 52%, #e0d7c3 100%)"
      : shade === "front"
      ? "radial-gradient(circle at 28% 22%, rgba(255,255,255,0.72) 0%, transparent 58%), linear-gradient(160deg, #f2ede1 0%, #ded5c1 58%, #c9beaa 100%)"
      : shade === "side"
      ? "linear-gradient(165deg, #e2dac7 0%, #cbc0aa 58%, #b3a68d 100%)"
      : "linear-gradient(165deg, #c6bba4 0%, #ac9f86 100%)";

  const crimsonSurface =
    shade === "top"
      ? "radial-gradient(circle at 24% 20%, rgba(255,190,190,0.42) 0%, transparent 55%), linear-gradient(145deg, #d81d2c 0%, #a50f1c 56%, #780711 100%)"
      : shade === "front"
      ? "radial-gradient(circle at 28% 22%, rgba(255,160,160,0.25) 0%, transparent 50%), linear-gradient(160deg, #b81220 0%, #890914 60%, #61040c 100%)"
      : shade === "side"
      ? "linear-gradient(165deg, #910a15 0%, #68050d 62%, #470208 100%)"
      : "linear-gradient(165deg, #5c040a 0%, #380105 100%)";

  const obsidianSurface =
    shade === "top"
      ? "radial-gradient(circle at 24% 18%, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.05) 38%, transparent 66%), linear-gradient(145deg, #2d2f36 0%, #17181d 55%, #0b0c0f 100%)"
      : shade === "front"
      ? "radial-gradient(circle at 26% 22%, rgba(255,255,255,0.16) 0%, transparent 52%), linear-gradient(160deg, #22242a 0%, #121317 60%, #08090b 100%)"
      : shade === "side"
      ? "linear-gradient(165deg, #181a1f 0%, #0d0e12 62%, #050507 100%)"
      : "linear-gradient(165deg, #0e0f13 0%, #040406 100%)";

  const surfaceImage =
    skin === "crimson"
      ? crimsonSurface
      : skin === "obsidian"
      ? obsidianSurface
      : ivorySurface;

  const faceBoxShadow =
    skin === "crimson"
      ? "inset 1.5px 1.5px 2.5px rgba(255,205,205,0.42), inset -2px -2.5px 5px rgba(28,0,4,0.68), inset 0 0 0 0.8px rgba(255,150,150,0.25)"
      : skin === "obsidian"
      ? "inset 1.5px 1.5px 2.5px rgba(255,255,255,0.34), inset -2px -2.5px 5px rgba(0,0,0,0.88), inset 0 0 0 0.8px rgba(255,255,255,0.16)"
      : "inset 1.8px 1.8px 2.5px rgba(255,255,255,0.96), inset -2px -3px 6px rgba(92,80,60,0.42), inset 0 0 0 0.8px rgba(255,255,255,0.72)";

  const pipPx =
    faceValue === 1
      ? Math.max(11, Math.round(sizePx * 0.255))
      : Math.max(8, Math.round(sizePx * 0.185));

  const padPx = Math.max(6, Math.round(sizePx * 0.15));

  // Lỗ khoét chỏm cầu thật: vùng tối ở góc trên trái (30% 26%), ánh phản xạ đáy hố ở góc dưới phải (68% 72%)!
  const pipFill =
    skin === "crimson"
      ? "radial-gradient(circle at 68% 72%, #ffffff 0%, #e5e0d4 52%, #9e9687 100%)"
      : skin === "obsidian"
      ? isRedPip
        ? "radial-gradient(circle at 68% 72%, #ff4d5a 0%, #dc2626 52%, #69070e 100%)"
        : "radial-gradient(circle at 68% 72%, #ffffff 0%, #e4e4e7 55%, #8b8b95 100%)"
      : isRedPip
      ? "radial-gradient(circle at 68% 72%, #f43f4e 0%, #c81422 50%, #5c040b 100%)"
      : "radial-gradient(circle at 68% 72%, #3f3f48 0%, #19191f 52%, #050507 100%)";

  const pipShadow =
    skin === "crimson" || skin === "obsidian"
      ? "inset 1.5px 2.2px 3px rgba(0,0,0,0.82), 0 1px 0.6px rgba(255,255,255,0.32)"
      : "inset 1.6px 2.4px 3.2px rgba(0,0,0,0.78), 0 1.2px 0.6px rgba(255,255,255,0.92)";

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        transform,
        backfaceVisibility: "hidden",
        backgroundImage: surfaceImage,
        borderRadius: `${cornerRadius}px`,
        padding: `${padPx}px`,
        boxShadow: faceBoxShadow,
      }}
      className="absolute inset-0 grid grid-cols-3 grid-rows-3 select-none"
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {dots.includes(idx) && (
            <span
              style={{
                width: `${pipPx}px`,
                height: `${pipPx}px`,
                background: pipFill,
                boxShadow: pipShadow,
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
  variant: "left" | "right" | "center";
  sizePx?: number;
  isDouble?: boolean;
  rolling?: boolean;
  viewMode?: "isometric" | "dish";
  skin?: DiceSkin;
}

export function SingleDie3D({
  value,
  spinCount,
  variant,
  sizePx = 68,
  isDouble = false,
  rolling = false,
  viewMode = "isometric",
  skin = "ivory",
}: SingleDie3DProps) {
  const half = sizePx / 2 - 0.4;
  const innerCornerRadius = Math.max(10, Math.round(sizePx * 0.22));
  const [baseRx, baseRy] = FACE_ROTATIONS[value] || [0, 0];

  const dir = variant === "left" ? 1 : variant === "right" ? -1 : 1;
  const rx = baseRx + spinCount * 1440 * dir + (rolling ? 520 * dir : 0);
  const ry = baseRy + spinCount * 1080 * -dir + (rolling ? 380 * -dir : 0);

  const settledTiltZ =
    variant === "left"
      ? -20 + ((spinCount * 13) % 15)
      : variant === "right"
      ? 17 - ((spinCount * 11) % 14)
      : -6 + ((spinCount * 7) % 13);

  const cameraTransform =
    viewMode === "dish"
      ? rolling
        ? variant === "left"
          ? "rotateX(-36deg) rotateY(34deg) rotateZ(-18deg)"
          : "rotateX(32deg) rotateY(-36deg) rotateZ(22deg)"
        : variant === "left"
        ? `rotateX(19deg) rotateY(-17deg) rotateZ(${settledTiltZ}deg)`
        : variant === "right"
        ? `rotateX(-17deg) rotateY(19deg) rotateZ(${settledTiltZ}deg)`
        : `rotateX(16deg) rotateY(15deg) rotateZ(${settledTiltZ}deg)`
      : variant === "left"
      ? "rotateX(-25deg) rotateY(30deg) rotateZ(-6deg)"
      : variant === "right"
      ? "rotateX(-23deg) rotateY(-32deg) rotateZ(7deg)"
      : "rotateX(-26deg) rotateY(24deg) rotateZ(-4deg)";

  const orbitClass = rolling
    ? variant === "right"
      ? "animate-ruby-orbit-right"
      : "animate-ruby-orbit-left"
    : "";

  const coreBg =
    skin === "crimson"
      ? "radial-gradient(circle at 32% 28%, #b91422 0%, #7d0812 62%, #4a0207 100%)"
      : skin === "obsidian"
      ? "radial-gradient(circle at 32% 28%, #2a2c33 0%, #121318 62%, #050507 100%)"
      : "radial-gradient(circle at 32% 28%, #f6f2e8 0%, #dcd3bf 62%, #b8ac94 100%)";

  const sliceRatios = [
    -0.88, -0.72, -0.54, -0.35, -0.16, 0, 0.16, 0.35, 0.54, 0.72, 0.88,
  ];

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        perspective: "760px",
      }}
      className={`relative select-none ${orbitClass}`}
    >
      {/* Bóng đổ tiếp xúc AO chân thực dưới chân viên xúc xắc */}
      <div
        className={`pointer-events-none absolute -bottom-2.5 left-1/2 h-4 w-[88%] -translate-x-1/2 rounded-full blur-[5px] transition-all duration-300 ${
          rolling
            ? "scale-75 bg-black/45"
            : isDouble
            ? "bg-white/45 scale-110"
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
          {sliceRatios.map((ratio, idx) => {
            const shrink = Math.abs(ratio) > 0.75 ? 1.4 : 0.45;
            return (
              <div
                key={`z-${idx}`}
                style={{
                  width: `${sizePx - shrink * 2}px`,
                  height: `${sizePx - shrink * 2}px`,
                  left: `${shrink}px`,
                  top: `${shrink}px`,
                  background: coreBg,
                  borderRadius: `${innerCornerRadius}px`,
                  transform: `translateZ(${half * ratio}px)`,
                }}
                className="absolute"
              />
            );
          })}
          {sliceRatios.map((ratio, idx) => {
            const shrink = Math.abs(ratio) > 0.75 ? 1.4 : 0.45;
            return (
              <div
                key={`y-${idx}`}
                style={{
                  width: `${sizePx - shrink * 2}px`,
                  height: `${sizePx - shrink * 2}px`,
                  left: `${shrink}px`,
                  top: `${shrink}px`,
                  background: coreBg,
                  borderRadius: `${innerCornerRadius}px`,
                  transform: `rotateY(90deg) translateZ(${half * ratio}px)`,
                }}
                className="absolute"
              />
            );
          })}
          {sliceRatios.map((ratio, idx) => {
            const shrink = Math.abs(ratio) > 0.75 ? 1.4 : 0.45;
            return (
              <div
                key={`x-${idx}`}
                style={{
                  width: `${sizePx - shrink * 2}px`,
                  height: `${sizePx - shrink * 2}px`,
                  left: `${shrink}px`,
                  top: `${shrink}px`,
                  background: coreBg,
                  borderRadius: `${innerCornerRadius}px`,
                  transform: `rotateX(90deg) translateZ(${half * ratio}px)`,
                }}
                className="absolute"
              />
            );
          })}

          <RealisticSculptedFace
            faceValue={1}
            sizePx={sizePx}
            shade="front"
            skin={skin}
            transform={`translateZ(${half}px)`}
          />
          <RealisticSculptedFace
            faceValue={6}
            sizePx={sizePx}
            shade="front"
            skin={skin}
            transform={`rotateY(180deg) translateZ(${half}px)`}
          />
          <RealisticSculptedFace
            faceValue={2}
            sizePx={sizePx}
            shade="top"
            skin={skin}
            transform={`rotateX(90deg) translateZ(${half}px)`}
          />
          <RealisticSculptedFace
            faceValue={5}
            sizePx={sizePx}
            shade="bottom"
            skin={skin}
            transform={`rotateX(-90deg) translateZ(${half}px)`}
          />
          <RealisticSculptedFace
            faceValue={3}
            sizePx={sizePx}
            shade="side"
            skin={skin}
            transform={`rotateY(90deg) translateZ(${half}px)`}
          />
          <RealisticSculptedFace
            faceValue={4}
            sizePx={sizePx}
            shade="side"
            skin={skin}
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
  skin = "ivory",
  onClick,
}: {
  dice: [number, number];
  spinCount: number;
  rolling?: boolean;
  isDouble?: boolean;
  sizePx?: number;
  viewMode?: "isometric" | "dish";
  skin?: DiceSkin;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`relative inline-flex items-center justify-center ${
        viewMode === "dish" ? "gap-3.5" : "gap-5 sm:gap-7 py-2"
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
        skin={skin}
      />
      <SingleDie3D
        value={dice[1]}
        spinCount={spinCount}
        variant="right"
        sizePx={sizePx}
        rolling={rolling}
        isDouble={isDouble}
        viewMode={viewMode}
        skin={skin}
      />
    </div>
  );
}

export function DiceTrio3D({
  dice,
  spinCount,
  rolling = false,
  sizePx = 48,
  skin = "ivory",
}: {
  dice: [number, number, number];
  spinCount: number;
  rolling?: boolean;
  sizePx?: number;
  skin?: DiceSkin;
}) {
  return (
    <div className="relative flex flex-col items-center justify-center gap-1.5 select-none">
      <SingleDie3D
        value={dice[0]}
        spinCount={spinCount}
        variant="center"
        sizePx={sizePx}
        rolling={rolling}
        viewMode="dish"
        skin={skin}
      />
      <div className="flex items-center justify-center gap-3">
        <SingleDie3D
          value={dice[1]}
          spinCount={spinCount + 1}
          variant="left"
          sizePx={sizePx}
          rolling={rolling}
          viewMode="dish"
          skin={skin}
        />
        <SingleDie3D
          value={dice[2]}
          spinCount={spinCount + 2}
          variant="right"
          sizePx={sizePx}
          rolling={rolling}
          viewMode="dish"
          skin={skin}
        />
      </div>
    </div>
  );
}

export function RealisticObsidianDish({
  sizePx = 192,
  onClick,
  children,
}: {
  sizePx?: number;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        padding: "4.5px",
        background:
          "conic-gradient(from 135deg, #ffffff 0deg, #a1a1aa 60deg, #3f3f46 120deg, #e4e4e7 180deg, #71717a 245deg, #ffffff 315deg, #a1a1aa 360deg)",
        boxShadow:
          "0 20px 44px rgba(0,0,0,0.9), 0 4px 12px rgba(0,0,0,0.75), inset 0 1px 2px rgba(255,255,255,0.75)",
      }}
      className={`relative flex items-center justify-center rounded-full select-none ${
        onClick ? "cursor-pointer hover:brightness-105 transition" : ""
      }`}
    >
      <div
        style={{
          background:
            "radial-gradient(circle at 44% 36%, #26272e 0%, #131318 56%, #07070a 100%)",
          boxShadow:
            "inset 0 3px 8px rgba(255,255,255,0.1), inset 0 -6px 14px rgba(0,0,0,0.95)",
        }}
        className="relative flex h-full w-full items-center justify-center rounded-full overflow-hidden"
      >
        <svg
          viewBox="0 0 200 200"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
        >
          <circle
            cx="100"
            cy="100"
            r="93"
            fill="none"
            stroke="#71717a"
            strokeWidth="0.8"
          />
          {Array.from({ length: 12 }).map((_, i) => (
            <g key={i} transform={`rotate(${i * 30} 100 100)`}>
              <path
                d="M92 14 C96 7, 104 7, 108 14 C112 20, 105 25, 100 22 C95 25, 88 20, 92 14 Z"
                fill="none"
                stroke="#71717a"
                strokeWidth="1.1"
              />
              <circle cx="100" cy="15" r="1.5" fill="#71717a" />
            </g>
          ))}
          <circle
            cx="100"
            cy="100"
            r="69"
            fill="none"
            stroke="#52525b"
            strokeWidth="1.2"
          />
        </svg>

        <div
          style={{
            width: "70%",
            height: "70%",
            background:
              "radial-gradient(circle at 48% 44%, #1f2026 0%, #111116 68%, #08080b 100%)",
            boxShadow:
              "inset 0 10px 22px rgba(0,0,0,0.92), inset 0 -2px 6px rgba(255,255,255,0.06), 0 1px 0 rgba(255,255,255,0.08)",
          }}
          className="relative flex items-center justify-center rounded-full border border-white/[0.06]"
        >
          <div className="relative z-10">{children}</div>
        </div>
      </div>
    </div>
  );
}

// BÁT SƠN MÀI VIỀN KIM LOẠI: Chỉ hiện chữ "Xin mời nặn" khi úp bát (bỏ hướng dẫn phụ & bỏ hẳn chữ P35!)
export function RealisticRedLacquerBowl({
  sizePx = 194,
  dragOffset = { x: 0, y: 0 },
  animClass = "",
  canGrab = false,
  isDragging = false,
  spectatorSmooth = false,
  centerTitle = "",
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  sizePx?: number;
  dragOffset?: { x: number; y: number };
  animClass?: string;
  canGrab?: boolean;
  isDragging?: boolean;
  spectatorSmooth?: boolean;
  centerTitle?: string;
  centerSub?: string;
  onPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp?: () => void;
}) {
  return (
    <div
      onPointerDown={canGrab ? onPointerDown : undefined}
      onPointerMove={canGrab ? onPointerMove : undefined}
      onPointerUp={canGrab ? onPointerUp : undefined}
      onPointerCancel={canGrab ? onPointerUp : undefined}
      style={
        {
          width: `${sizePx}px`,
          height: `${sizePx}px`,
          padding: "4.5px",
          "--bowl-x": `${dragOffset.x}px`,
          "--bowl-y": `${dragOffset.y}px`,
          transform:
            !animClass && (dragOffset.x !== 0 || dragOffset.y !== 0)
              ? `translate(${dragOffset.x}px, ${dragOffset.y}px)`
              : undefined,
          transition:
            !animClass && spectatorSmooth && !canGrab
              ? "transform 65ms linear"
              : undefined,
          touchAction: "none",
          background:
            "conic-gradient(from 140deg, #fff5b8 0deg, #eab308 55deg, #854d0e 120deg, #fde047 185deg, #b45309 250deg, #fff5b8 320deg, #eab308 360deg)",
          boxShadow:
            "0 22px 42px rgba(0,0,0,0.92), 0 5px 14px rgba(0,0,0,0.7)",
        } as React.CSSProperties
      }
      className={`absolute z-30 flex items-center justify-center rounded-full select-none ${animClass} ${
        canGrab
          ? isDragging
            ? "cursor-grabbing"
            : "cursor-grab"
          : "pointer-events-none"
      }`}
    >
      <div
        style={{
          background:
            "radial-gradient(circle at 42% 35%, #d6242a 0%, #b5171d 44%, #8c0e13 75%, #590609 95%, #380204 100%)",
          boxShadow:
            "inset 0 -14px 26px rgba(45,0,0,0.72), inset 0 6px 16px rgba(255,190,165,0.25)",
        }}
        className="relative flex h-full w-full items-center justify-center rounded-full overflow-hidden"
      >
        <div
          style={{
            background:
              "radial-gradient(circle at 58% 82%, rgba(249,115,22,0.48) 0%, transparent 48%)",
          }}
          className="pointer-events-none absolute inset-0"
        />

        <svg
          viewBox="0 0 200 200"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <path
            d="M 21 96 A 80 80 0 0 1 176 76"
            fill="none"
            stroke="rgba(255,250,240,0.88)"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          <path
            d="M 28 112 A 74 74 0 0 1 168 62"
            fill="none"
            stroke="rgba(255,245,230,0.55)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M 178 96 A 80 80 0 0 1 142 168"
            fill="none"
            stroke="rgba(255,240,215,0.68)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>

        <div
          style={{
            width: "50%",
            height: "50%",
            background:
              "radial-gradient(circle at 46% 40%, #b9191f 0%, #8f1015 68%, #69090d 100%)",
            boxShadow:
              "0 3px 10px rgba(45,0,0,0.55), inset 0 3px 8px rgba(55,0,0,0.55), inset 0 -2px 6px rgba(251,146,60,0.25)",
          }}
          className="relative z-10 flex items-center justify-center rounded-full border-[2px] border-[#eab308]/90 px-2 text-center"
        >
          {centerTitle ? (
            <span
              style={{
                backgroundImage:
                  "linear-gradient(180deg, #fffbeb 0%, #fde68a 45%, #d97706 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                filter: "drop-shadow(0 2px 2px rgba(45,0,0,0.85))",
              }}
              className="text-xs sm:text-sm font-black uppercase tracking-tight leading-tight"
            >
              {centerTitle}
            </span>
          ) : (
            <span className="h-6 w-6 rounded-full border border-[#fde68a]/40 bg-black/15 shadow-inner" />
          )}
        </div>
      </div>
    </div>
  );
}

export type BowlStage =
  | "open"
  | "tumbling"
  | "dropping"
  | "covered"
  | "sliding_open";

interface DiceBowlArenaProps {
  dice: [number, number];
  spinCount: number;
  bowlStage: BowlStage;
  canSqueeze: boolean;
  rollerName?: string;
  isDouble?: boolean;
  justRevealed?: boolean;
  autoOpenBowl: boolean;
  diceSkin?: DiceSkin;
  remoteDragOffset?: { x: number; y: number } | null;
  onDragBowlMove?: (offset: { x: number; y: number } | null) => void;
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
  diceSkin = "ivory",
  remoteDragOffset = null,
  onDragBowlMove,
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

  const lastSyncSentRef = useRef<number>(0);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    baseX: number;
    baseY: number;
  } | null>(null);

  useEffect(() => {
    if (bowlStage !== "tumbling") return;
    const interval = setInterval(() => {
      setScrambleDice([rollDie6(), rollDie6()]);
    }, 95);
    return () => clearInterval(interval);
  }, [bowlStage]);

  useEffect(() => {
    if (
      bowlStage === "tumbling" ||
      bowlStage === "dropping" ||
      bowlStage === "open"
    ) {
      const t = setTimeout(() => {
        setDragOffset({ x: 0, y: 0 });
        setIsDragging(false);
        setLocalSlidingAway(false);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [bowlStage, spinCount]);

  const isTumbling = bowlStage === "tumbling";
  const showBowl =
    bowlStage === "dropping" ||
    bowlStage === "covered" ||
    bowlStage === "sliding_open" ||
    localSlidingAway;

  const displayedDice: [number, number] = isTumbling ? scrambleDice : dice;

  const effectiveDragOffset = canSqueeze
    ? dragOffset
    : remoteDragOffset || { x: 0, y: 0 };

  const triggerSlideOpenBowl = () => {
    if (localSlidingAway) return;
    setLocalSlidingAway(true);
    setIsDragging(false);
    onDragBowlMove?.(null);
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
    if (!isDragging || !dragStartRef.current || !canSqueeze) return;
    const nx =
      dragStartRef.current.baseX + (e.clientX - dragStartRef.current.pointerX);
    const ny =
      dragStartRef.current.baseY + (e.clientY - dragStartRef.current.pointerY);
    const nextPos = { x: Math.round(nx), y: Math.round(ny) };
    setDragOffset(nextPos);

    const now = Date.now();
    if (now - lastSyncSentRef.current >= 45) {
      lastSyncSentRef.current = now;
      onDragBowlMove?.(nextPos);
    }

    if (Math.hypot(nx, ny) >= 106) {
      dragStartRef.current = null;
      triggerSlideOpenBowl();
    }
  };

  const handlePointerUp = () => {
    if (!canSqueeze) return;
    setIsDragging(false);
    dragStartRef.current = null;
    onDragBowlMove?.({
      x: Math.round(dragOffset.x),
      y: Math.round(dragOffset.y),
    });
  };

  const bowlAnimClass =
    bowlStage === "dropping"
      ? "animate-porcelain-drop pointer-events-none"
      : bowlStage === "sliding_open" || localSlidingAway
      ? "animate-porcelain-slide-open pointer-events-none"
      : "";

  // ĐÚNG YÊU CẦU: Khi úp bát chỉ ghi "Xin mời nặn" (bỏ dòng hướng dẫn phụ), lúc khác KHÔNG ghi chữ P35 hay chữ gì cả!
  const centerTitle =
    bowlStage === "covered" && !localSlidingAway ? "Xin mời nặn" : "";

  return (
    <div className="flex flex-col items-center space-y-2 select-none">
      {/* CHẾ ĐỘ BÁT PHONG CÁCH KÍNH LỎNG TRONG SUỐT */}
      <div className="liquid-pill flex items-center gap-2 rounded-full px-3.5 py-1 text-[11px]">
        <span className="text-zinc-300 font-medium">Chế độ bát:</span>
        <button
          type="button"
          onClick={onToggleAutoOpen}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 font-extrabold text-white border border-white/20 hover:bg-white/20 transition"
        >
          {autoOpenBowl ? (
            <>
              <BowlLiftIcon className="h-3.5 w-3.5 text-white" />
              <span>Tự mở bát</span>
            </>
          ) : (
            <>
              <Hand className="h-3.5 w-3.5 text-white" />
              <span>Nặn bát thủ công</span>
            </>
          )}
        </button>
      </div>

      <div className="relative flex h-[202px] w-[202px] items-center justify-center">
        {justRevealed && (
          <div className="pointer-events-none absolute inset-1 rounded-full border-4 border-white/80 shadow-[0_0_40px_rgba(255,255,255,0.65)] animate-dish-golden-burst" />
        )}

        <RealisticObsidianDish
          sizePx={190}
          onClick={!showBowl && !isTumbling ? onRollClick : undefined}
        >
          {!showBowl && !isTumbling && isDouble && (
            <div className="liquid-btn-primary pointer-events-none absolute -top-9 left-1/2 z-30 -translate-x-1/2 flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-0.5 text-[10px] font-black uppercase animate-bounce">
              <Sparkles className="h-3 w-3" /> ĐÔI {dice[0]}-{dice[1]}!
            </div>
          )}

          <DicePair3D
            dice={displayedDice}
            spinCount={spinCount}
            rolling={isTumbling}
            isDouble={isDouble && !showBowl}
            sizePx={52}
            viewMode="dish"
            skin={diceSkin}
          />
        </RealisticObsidianDish>

        {showBowl && (
          <RealisticRedLacquerBowl
            sizePx={192}
            dragOffset={effectiveDragOffset}
            animClass={bowlAnimClass}
            canGrab={bowlStage === "covered" && canSqueeze && !localSlidingAway}
            isDragging={isDragging}
            spectatorSmooth={!canSqueeze && bowlStage === "covered"}
            centerTitle={centerTitle}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
          />
        )}
      </div>

      {bowlStage === "covered" && !localSlidingAway && (
        canSqueeze ? (
          <button
            type="button"
            onClick={triggerSlideOpenBowl}
            className="liquid-pill inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-xs font-extrabold text-white hover:bg-white/15 active:scale-95 transition"
          >
            <BowlLiftIcon className="h-4 w-4 text-white" />
            <span>Mở bát ngay</span>
          </button>
        ) : (
          <div className="liquid-pill rounded-full px-3.5 py-1 text-[11px] font-bold text-zinc-200">
            👀 Đang xem <b>{rollerName}</b> mở bát...
          </div>
        )
      )}
    </div>
  );
}
