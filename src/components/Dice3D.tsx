"use client";

import React, { useEffect, useRef, useState } from "react";
import { Hand, Sparkles } from "lucide-react";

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

export type DiceSkin = "ivory" | "crimson";

function RoundedSculptedFace({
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
  const cornerRadius = Math.max(9, Math.round(sizePx * 0.21));

  const ivorySurface =
    shade === "top"
      ? "linear-gradient(145deg, #fcfaf4 0%, #f1ece0 100%)"
      : shade === "front"
      ? "linear-gradient(160deg, #eee9db 0%, #ded6c3 100%)"
      : shade === "side"
      ? "linear-gradient(160deg, #dcd4c0 0%, #cabfa9 100%)"
      : "linear-gradient(160deg, #c2b8a2 0%, #b1a58d 100%)";

  const crimsonSurface =
    shade === "top"
      ? "linear-gradient(145deg, #cf1b2a 0%, #ae101e 100%)"
      : shade === "front"
      ? "linear-gradient(160deg, #ab101d 0%, #8d0914 100%)"
      : shade === "side"
      ? "linear-gradient(160deg, #8a0914 0%, #6d050d 100%)"
      : "linear-gradient(160deg, #63040b 0%, #4b0208 100%)";

  const pipPx =
    faceValue === 1
      ? Math.max(11, Math.round(sizePx * 0.245))
      : Math.max(8, Math.round(sizePx * 0.18));

  const padPx = Math.max(6, Math.round(sizePx * 0.155));

  const pipFill =
    skin === "crimson"
      ? "radial-gradient(circle at 40% 38%, #fcfaf5 0%, #e4ded0 100%)"
      : isRedPip
      ? "radial-gradient(circle at 38% 35%, #d91f2d 0%, #9b0b15 100%)"
      : "radial-gradient(circle at 38% 35%, #272432 0%, #100e16 100%)";

  const pipShadow =
    skin === "crimson"
      ? "inset 0 1.5px 2px rgba(45,0,5,0.55), 0 0.5px 0 rgba(255,255,255,0.22)"
      : "inset 0 2px 2.5px rgba(0,0,0,0.62), 0 1px 0 rgba(255,255,255,0.75)";

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        transform,
        backfaceVisibility: "hidden",
        backgroundImage: skin === "crimson" ? crimsonSurface : ivorySurface,
        borderRadius: `${cornerRadius}px`,
        padding: `${padPx}px`,
        boxShadow:
          skin === "crimson"
            ? "inset 0 1.5px 3px rgba(255,150,150,0.18), inset 0 -2px 4px rgba(45,0,5,0.35)"
            : "inset 0 1.5px 3px rgba(255,255,255,0.65), inset 0 -2px 4px rgba(130,118,95,0.28)",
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
  const half = sizePx / 2 - 0.5;
  const innerCornerRadius = Math.max(10, Math.round(sizePx * 0.23));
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
          ? "rotateX(-34deg) rotateY(32deg) rotateZ(-18deg)"
          : "rotateX(30deg) rotateY(-34deg) rotateZ(22deg)"
        : variant === "left"
        ? `rotateX(14deg) rotateY(-12deg) rotateZ(${settledTiltZ}deg)`
        : variant === "right"
        ? `rotateX(-12deg) rotateY(14deg) rotateZ(${settledTiltZ}deg)`
        : `rotateX(11deg) rotateY(10deg) rotateZ(${settledTiltZ}deg)`
      : variant === "left"
      ? "rotateX(-24deg) rotateY(28deg) rotateZ(-6deg)"
      : variant === "right"
      ? "rotateX(-22deg) rotateY(-30deg) rotateZ(7deg)"
      : "rotateX(-25deg) rotateY(22deg) rotateZ(-4deg)";

  const orbitClass = rolling
    ? variant === "right"
      ? "animate-ruby-orbit-right"
      : "animate-ruby-orbit-left"
    : "";

  const coreBg =
    skin === "crimson"
      ? "radial-gradient(circle at 38% 35%, #a8101d 0%, #820812 65%, #66040c 100%)"
      : "radial-gradient(circle at 38% 35%, #ebe5d6 0%, #dbd3c0 65%, #c8beaa 100%)";

  const sliceRatios = [-0.84, -0.64, -0.4, -0.15, 0.15, 0.4, 0.64, 0.84];

  return (
    <div
      style={{
        width: `${sizePx}px`,
        height: `${sizePx}px`,
        perspective: "820px",
      }}
      className={`relative select-none ${orbitClass}`}
    >
      <div
        className={`pointer-events-none absolute -bottom-3 left-1/2 h-4 w-[84%] -translate-x-1/2 rounded-full blur-md transition-all duration-300 ${
          rolling
            ? "scale-75 bg-black/50"
            : isDouble
            ? "bg-amber-400/55 scale-110"
            : "bg-black/80"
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
            const shrink = Math.abs(ratio) > 0.7 ? 1.5 : 0.6;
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
            const shrink = Math.abs(ratio) > 0.7 ? 1.5 : 0.6;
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
            const shrink = Math.abs(ratio) > 0.7 ? 1.5 : 0.6;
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

          <RoundedSculptedFace
            faceValue={1}
            sizePx={sizePx}
            shade="front"
            skin={skin}
            transform={`translateZ(${half}px)`}
          />
          <RoundedSculptedFace
            faceValue={6}
            sizePx={sizePx}
            shade="front"
            skin={skin}
            transform={`rotateY(180deg) translateZ(${half}px)`}
          />
          <RoundedSculptedFace
            faceValue={2}
            sizePx={sizePx}
            shade="top"
            skin={skin}
            transform={`rotateX(90deg) translateZ(${half}px)`}
          />
          <RoundedSculptedFace
            faceValue={5}
            sizePx={sizePx}
            shade="bottom"
            skin={skin}
            transform={`rotateX(-90deg) translateZ(${half}px)`}
          />
          <RoundedSculptedFace
            faceValue={3}
            sizePx={sizePx}
            shade="side"
            skin={skin}
            transform={`rotateY(90deg) translateZ(${half}px)`}
          />
          <RoundedSculptedFace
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
          "conic-gradient(from 135deg, #fff3b0 0deg, #d99b26 55deg, #7c4d0b 115deg, #f7d674 180deg, #b87c18 245deg, #fff3b0 315deg, #d99b26 360deg)",
        boxShadow:
          "0 20px 44px rgba(0,0,0,0.9), 0 4px 12px rgba(0,0,0,0.75), inset 0 1px 2px rgba(255,255,255,0.65)",
      }}
      className={`relative flex items-center justify-center rounded-full select-none ${
        onClick ? "cursor-pointer hover:brightness-105 transition" : ""
      }`}
    >
      <div
        style={{
          background:
            "radial-gradient(circle at 46% 38%, #232329 0%, #141418 56%, #08080b 100%)",
          boxShadow:
            "inset 0 3px 8px rgba(255,255,255,0.08), inset 0 -6px 14px rgba(0,0,0,0.95)",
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
            stroke="#52525b"
            strokeWidth="0.8"
          />
          {Array.from({ length: 12 }).map((_, i) => (
            <g key={i} transform={`rotate(${i * 30} 100 100)`}>
              <path
                d="M92 14 C96 7, 104 7, 108 14 C112 20, 105 25, 100 22 C95 25, 88 20, 92 14 Z"
                fill="none"
                stroke="#63636e"
                strokeWidth="1.1"
              />
              <circle cx="100" cy="15" r="1.6" fill="#52525b" />
            </g>
          ))}
          <circle
            cx="100"
            cy="100"
            r="69"
            fill="none"
            stroke="#3f3f46"
            strokeWidth="1.2"
          />
        </svg>

        <div
          style={{
            width: "70%",
            height: "70%",
            background:
              "radial-gradient(circle at 48% 44%, #1f1f24 0%, #121216 68%, #09090c 100%)",
            boxShadow:
              "inset 0 10px 22px rgba(0,0,0,0.92), inset 0 -2px 6px rgba(255,255,255,0.05), 0 1px 0 rgba(255,255,255,0.07)",
          }}
          className="relative flex items-center justify-center rounded-full border border-white/[0.05]"
        >
          <div className="relative z-10">{children}</div>
        </div>
      </div>
    </div>
  );
}

// BÁT SƠN MÀI ĐỎ VIỀN VÀNG: Cho phép người ngoài XEM TRỰC TIẾP chuyển động mở bát (spectatorSmooth) nhưng KHÔNG ĐIỀU KHIỂN được!
export function RealisticRedLacquerBowl({
  sizePx = 194,
  dragOffset = { x: 0, y: 0 },
  animClass = "",
  canGrab = false,
  isDragging = false,
  spectatorSmooth = false,
  centerTitle,
  centerSub,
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
  centerTitle: string;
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
            "radial-gradient(circle at 44% 38%, #cf2228 0%, #b5171d 44%, #8e0f14 75%, #5c070a 95%, #3d0305 100%)",
          boxShadow:
            "inset 0 -14px 26px rgba(45,0,0,0.72), inset 0 6px 16px rgba(255,180,150,0.22)",
        }}
        className="relative flex h-full w-full items-center justify-center rounded-full overflow-hidden"
      >
        <div
          style={{
            background:
              "radial-gradient(circle at 58% 82%, rgba(249,115,22,0.52) 0%, transparent 48%)",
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
          <path
            d="M 65 72 Q 95 62 128 74"
            fill="none"
            stroke="rgba(60,5,8,0.22)"
            strokeWidth="1.2"
          />
        </svg>

        <div
          style={{
            width: "51%",
            height: "51%",
            background:
              "radial-gradient(circle at 46% 40%, #b9191f 0%, #8f1015 68%, #69090d 100%)",
            boxShadow:
              "0 3px 10px rgba(45,0,0,0.55), inset 0 3px 8px rgba(55,0,0,0.55), inset 0 -2px 6px rgba(251,146,60,0.25)",
          }}
          className="relative z-10 flex flex-col items-center justify-center rounded-full border-[2px] border-[#eab308]/90 px-2 text-center"
        >
          <span
            style={{
              backgroundImage:
                "linear-gradient(180deg, #fffbeb 0%, #fde68a 42%, #d97706 90%, #92400e 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              filter: "drop-shadow(0 2px 2px rgba(45,0,0,0.85))",
            }}
            className="text-xs sm:text-sm font-black uppercase tracking-tight leading-tight"
          >
            {centerTitle}
          </span>
          {centerSub && (
            <span className="mt-0.5 text-[8.5px] font-bold leading-tight text-amber-100/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {centerSub}
            </span>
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
  countdownSec?: number | null;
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
  countdownSec = null,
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
      setScrambleDice([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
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

  // Nếu mình là người mở bát -> dùng dragOffset tại máy mình; nếu là người xem -> nhận remoteDragOffset trực tiếp từ người đang mở!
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

    // Đồng bộ tọa độ kéo bát theo thời gian thực cho toàn bộ người xem trong phòng!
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

  const dragDist = Math.hypot(effectiveDragOffset.x, effectiveDragOffset.y);

  const bowlAnimClass =
    bowlStage === "dropping"
      ? "animate-porcelain-drop pointer-events-none"
      : bowlStage === "sliding_open" || localSlidingAway
      ? "animate-porcelain-slide-open pointer-events-none"
      : "";

  const centerTitle =
    bowlStage === "covered" && !localSlidingAway
      ? canSqueeze
        ? "Xin mời nặn!"
        : dragDist > 4
        ? "Đang hé bát..."
        : "Đang nặn..."
      : countdownSec !== null
      ? String(countdownSec)
      : "P35";

  const centerSub =
    bowlStage === "covered" && !localSlidingAway
      ? canSqueeze
        ? dragDist > 10
          ? "Kéo thêm để mở..."
          : "Giữ & kéo trượt bát"
        : `${rollerName || "Người chơi"} đang mở bát`
      : undefined;

  return (
    <div className="flex flex-col items-center space-y-2 select-none">
      <div className="flex items-center gap-2 rounded-full border border-amber-400/25 bg-black/45 px-3 py-1 text-[11px] shadow-md backdrop-blur-sm">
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

      <div className="relative flex h-[202px] w-[202px] items-center justify-center">
        {justRevealed && (
          <div className="pointer-events-none absolute inset-1 rounded-full border-4 border-amber-300/85 shadow-[0_0_40px_rgba(251,191,36,0.8)] animate-dish-golden-burst" />
        )}

        <RealisticObsidianDish
          sizePx={190}
          onClick={!showBowl && !isTumbling ? onRollClick : undefined}
        >
          {!showBowl && !isTumbling && isDouble && (
            <div className="pointer-events-none absolute -top-9 left-1/2 z-30 -translate-x-1/2 flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 px-3 py-0.5 text-[10px] font-black uppercase text-black shadow-lg animate-bounce">
              <Sparkles className="h-3 w-3" /> ĐÔI {dice[0]}-{dice[1]}!
            </div>
          )}

          <DicePair3D
            dice={displayedDice}
            spinCount={spinCount}
            rolling={isTumbling}
            isDouble={isDouble && !showBowl}
            sizePx={50}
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
            centerSub={centerSub}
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
            className="inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-gradient-to-r from-[#881318] via-[#b91c1c] to-[#7f1d1d] px-4 py-1.5 text-xs font-extrabold text-amber-100 shadow-[0_6px_20px_rgba(185,28,28,0.45)] hover:brightness-110 active:scale-95 transition"
          >
            <BowlLiftIcon className="h-4 w-4 text-amber-300" />
            <span>Mở bát ngay</span>
          </button>
        ) : (
          <div className="rounded-full border border-amber-400/30 bg-black/40 px-3.5 py-1 text-[11px] font-bold text-amber-200">
            👀 Đang xem trực tiếp <b>{rollerName}</b> nặn mở bát...
          </div>
        )
      )}
    </div>
  );
}
