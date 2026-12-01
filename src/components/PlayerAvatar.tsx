"use client";

import React from "react";

interface PlayerAvatarProps {
  color: string;
  avatar?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  glow?: boolean;
  speaking?: boolean;
  className?: string;
}

export default function PlayerAvatar({
  color,
  avatar,
  size = "md",
  glow = false,
  speaking = false,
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

  const shadowStyle = speaking
    ? `0 0 0 3px #10b981, 0 0 24px ${color}, 0 0 36px #10b981aa`
    : glow
    ? `0 0 0 2.5px ${color}, 0 0 0 4px rgba(255,255,255,0.65), 0 0 24px ${color}`
    : `0 0 0 2px ${color}, 0 0 12px ${color}66`;

  if (avatar) {
    return (
      <div
        style={{
          backgroundColor: color,
          boxShadow: shadowStyle,
        }}
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full transition-all duration-300 ${sizeClasses} ${
          speaking ? "scale-110" : ""
        } ${className}`}
      >
        <img
          src={avatar}
          alt=""
          className="h-full w-full rounded-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: color,
        boxShadow: speaking
          ? `0 0 0 3px #10b981, 0 0 24px ${color}, 0 0 36px #10b981aa`
          : glow
          ? `0 0 0 2px rgba(255,255,255,0.9), 0 0 24px ${color}, 0 0 42px ${color}99`
          : `0 0 12px ${color}66`,
      }}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full transition-all duration-300 ${sizeClasses} ${
        speaking ? "scale-110" : ""
      } ${className}`}
    >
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
    </div>
  );
}
