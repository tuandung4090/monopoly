"use client";

import React from "react";

interface PlayerAvatarProps {
  color: string;
  avatar?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  glow?: boolean;
  speaking?: boolean;
  boardToken?: boolean;
  className?: string;
}

export default function PlayerAvatar({
  color,
  avatar,
  size = "md",
  glow = false,
  speaking = false,
  boardToken = false,
  className = "",
}: PlayerAvatarProps) {
  const sizeClasses = {
    xs: "h-5 w-5",
    sm: "h-7 w-7",
    md: "h-9 w-9",
    lg: "h-12 w-12",
    xl: "h-14 w-14",
  }[size];

  const eyeSize = {
    xs: "h-1.5 w-1.5",
    sm: "h-2 w-2",
    md: "h-2.5 w-2.5",
    lg: "h-3.5 w-3.5",
    xl: "h-4 w-4",
  }[size];

  const pupilSize = {
    xs: "h-0.5 w-0.5",
    sm: "h-1 w-1",
    md: "h-1 w-1",
    lg: "h-1.5 w-1.5",
    xl: "h-2 w-2",
  }[size];

  // Mỗi người chơi LUÔN sáng rõ trong mọi tình huống và tự tỏa vòng hào quang đúng MÀU RIÊNG của người đó!
  const shadowStyle = speaking
    ? `0 0 0 2.5px #10b981, 0 0 20px ${color}, 0 0 34px #10b981`
    : glow || boardToken
    ? `0 0 0 2.5px ${color}, 0 0 16px ${color}, 0 0 30px ${color}cc`
    : `0 0 0 2px ${color}, 0 0 12px ${color}bb, 0 0 22px ${color}77`;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full brightness-105 saturate-110 transition-transform duration-300 ${sizeClasses} ${
        speaking ? "scale-110" : ""
      } ${className}`}
    >
      {/* Vòng hào quang phát sáng riêng theo màu của chính người chơi đó */}
      {(boardToken || glow) && (
        <span
          style={{
            borderColor: color,
            boxShadow: `0 0 14px ${color}, inset 0 0 8px ${color}`,
          }}
          className={`pointer-events-none absolute -inset-[3.5px] rounded-full border-2 ${
            glow ? "opacity-95 animate-pulse" : "opacity-80"
          }`}
        />
      )}

      <div
        style={{
          backgroundColor: color,
          boxShadow: shadowStyle,
        }}
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full"
      >
        {avatar ? (
          <img
            src={avatar}
            alt=""
            className="h-full w-full rounded-full object-cover brightness-105"
          />
        ) : (
          <div className="flex items-center justify-center gap-[2px] translate-y-[1px]">
            <span
              className={`flex items-center justify-center rounded-full bg-white shadow-inner ${eyeSize}`}
            >
              <span
                className={`rounded-full bg-[#120d1d] translate-x-[0.5px] ${pupilSize}`}
              />
            </span>
            <span
              className={`flex items-center justify-center rounded-full bg-white shadow-inner ${eyeSize}`}
            >
              <span
                className={`rounded-full bg-[#120d1d] translate-x-[0.5px] ${pupilSize}`}
              />
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
