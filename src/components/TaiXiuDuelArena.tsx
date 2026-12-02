"use client";

import React, { useEffect, useRef, useState } from "react";
import { GameState, TaiXiuChoice } from "@/types/game";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { sound } from "@/lib/sound";
import PlayerAvatar from "./PlayerAvatar";
import {
  BowlLiftIcon,
  DiceSkin,
  DiceTrio3D,
  RealisticObsidianDish,
  RealisticRedLacquerBowl,
} from "./Dice3D";
import {
  Crosshair,
  Crown,
  Flame,
  ShieldAlert,
  Sparkles,
  Swords,
} from "lucide-react";

interface TaiXiuDuelArenaProps {
  gameState: GameState;
  myId: string;
  diceSkin?: DiceSkin;
  remoteDuelBowlDrag?: { x: number; y: number } | null;
  onDragDuelBowl?: (offset: { x: number; y: number } | null) => void;
  onSelectTarget: (dealerId: string) => void;
  onSubmitChoice: (choice: TaiXiuChoice) => void;
  onRevealBowl: () => void;
  onCloseDuel: () => void;
}

function labelOfChoice(c: TaiXiuChoice | null): string {
  if (c === "tai") return "TÀI (11–17)";
  if (c === "xiu") return "XỈU (4–10)";
  if (c === "bao") return "BÃO (Bộ 3)";
  return "";
}

export default function TaiXiuDuelArena({
  gameState,
  myId,
  diceSkin = "ivory",
  remoteDuelBowlDrag = null,
  onDragDuelBowl,
  onSelectTarget,
  onSubmitChoice,
  onRevealBowl,
  onCloseDuel,
}: TaiXiuDuelArenaProps) {
  const duel = gameState.taiXiuDuel;
  const [squeezePhase, setSqueezePhase] = useState<
    "tumbling" | "dropping" | "covered" | "sliding" | "open"
  >("covered");
  const [spinSeq, setSpinSeq] = useState(1);
  const [scrambleTrio, setScrambleTrio] = useState<[number, number, number]>([
    2, 4, 6,
  ]);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const [isDragging, setIsDragging] = useState(false);

  const lastSyncSentRef = useRef<number>(0);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    baseX: number;
    baseY: number;
  } | null>(null);

  const duelStage = duel?.stage || null;
  const duelId = duel?.id || null;

  useEffect(() => {
    if (duelStage === "pick_choice" || duelStage === "select_target") {
      const t = setTimeout(() => {
        setSqueezePhase("covered");
        setDragOffset({ x: 0, y: 0 });
        setIsDragging(false);
      }, 0);
      return () => clearTimeout(t);
    }

    if (duelStage === "squeeze") {
      sound.playBowlShake();
      const t0 = setTimeout(() => {
        setSpinSeq((s) => s + 1);
        setDragOffset({ x: 0, y: 0 });
        setIsDragging(false);
        setSqueezePhase("tumbling");
      }, 0);

      const scrambleTimer = setInterval(() => {
        setScrambleTrio([
          Math.floor(Math.random() * 6) + 1,
          Math.floor(Math.random() * 6) + 1,
          Math.floor(Math.random() * 6) + 1,
        ]);
      }, 90);

      const t1 = setTimeout(() => {
        clearInterval(scrambleTimer);
        sound.playBowlCover();
        setSqueezePhase("dropping");
      }, 760);

      const t2 = setTimeout(() => {
        setSqueezePhase("covered");
      }, 980);

      return () => {
        clearTimeout(t0);
        clearTimeout(t1);
        clearTimeout(t2);
        clearInterval(scrambleTimer);
      };
    }

    if (duelStage === "revealed") {
      sound.playBowlOpen(duel?.outcome === "bao");
      const t0 = setTimeout(() => {
        setSqueezePhase("sliding");
      }, 0);
      const t1 = setTimeout(() => {
        setSqueezePhase("open");
        setDragOffset({ x: 0, y: 0 });
      }, 460);
      return () => {
        clearTimeout(t0);
        clearTimeout(t1);
      };
    }
  }, [duelStage, duelId, duel?.outcome]);

  if (!duel) return null;

  const challenger = gameState.players.find((p) => p.id === duel.challengerId);
  const dealer = duel.dealerId
    ? gameState.players.find((p) => p.id === duel.dealerId)
    : null;
  const opponents = gameState.players.filter(
    (p) => !p.bankrupt && p.id !== duel.challengerId
  );

  if (!challenger) return null;

  const isChallenger = myId === challenger.id;
  const isDealer = Boolean(dealer && myId === dealer.id);
  const canDismiss = isChallenger || isDealer;

  const trioDice: [number, number, number] =
    squeezePhase === "tumbling" ? scrambleTrio : duel.dice || [1, 3, 5];
  const sum = trioDice[0] + trioDice[1] + trioDice[2];
  const winner = duel.winnerId
    ? gameState.players.find((p) => p.id === duel.winnerId)
    : null;

  // Người mở bát điều khiển trực tiếp; Nhà Cái và toàn bộ phòng XEM CHUNG bát trượt thời gian thực!
  const effectiveDragOffset = isChallenger
    ? dragOffset
    : remoteDuelBowlDrag || { x: 0, y: 0 };

  const triggerOpenBowl = () => {
    if (duel.stage !== "squeeze" || !isChallenger) return;
    setIsDragging(false);
    dragStartRef.current = null;
    onDragDuelBowl?.(null);
    onRevealBowl();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (duel.stage !== "squeeze" || squeezePhase !== "covered" || !isChallenger)
      return;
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
    if (!isDragging || !dragStartRef.current || !isChallenger) return;
    const nx =
      dragStartRef.current.baseX + (e.clientX - dragStartRef.current.pointerX);
    const ny =
      dragStartRef.current.baseY + (e.clientY - dragStartRef.current.pointerY);
    const nextPos = { x: Math.round(nx), y: Math.round(ny) };
    setDragOffset(nextPos);

    const now = Date.now();
    if (now - lastSyncSentRef.current >= 45) {
      lastSyncSentRef.current = now;
      onDragDuelBowl?.(nextPos);
    }

    if (Math.hypot(nx, ny) >= 102) {
      triggerOpenBowl();
    }
  };

  const handlePointerUp = () => {
    if (!isChallenger) return;
    setIsDragging(false);
    dragStartRef.current = null;
    onDragDuelBowl?.({
      x: Math.round(dragOffset.x),
      y: Math.round(dragOffset.y),
    });
  };

  const showRedBowl =
    duel.stage === "pick_choice" ||
    (duel.stage === "squeeze" && squeezePhase !== "tumbling") ||
    (duel.stage === "revealed" && squeezePhase === "sliding");

  const bowlAnimClass =
    squeezePhase === "dropping"
      ? "animate-porcelain-drop pointer-events-none"
      : squeezePhase === "sliding"
      ? "animate-porcelain-slide-open pointer-events-none"
      : "";

  return (
    <div
      style={{
        background:
          "radial-gradient(circle at 50% 30%, #341374 0%, #170838 52%, #070312 100%)",
      }}
      className="animate-iso-enter absolute inset-1.5 z-40 flex flex-col items-center justify-between overflow-hidden rounded-2xl border-2 border-purple-400/60 p-4 sm:p-5 text-white shadow-[0_0_80px_rgba(168,85,247,0.65)] select-none"
    >
      <div
        style={{
          backgroundImage:
            "linear-gradient(rgba(192,132,252,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(192,132,252,0.22) 1px, transparent 1px)",
          backgroundSize: "34px 34px",
        }}
        className="animate-iso-grid pointer-events-none absolute inset-x-[-20%] bottom-[-25%] h-[65%]"
      />
      <div className="pointer-events-none absolute inset-y-4 left-3 w-1.5 rounded-full bg-gradient-to-b from-fuchsia-400 via-purple-500 to-cyan-400 opacity-75 shadow-[0_0_18px_#c084fc]" />
      <div className="pointer-events-none absolute inset-y-4 right-3 w-1.5 rounded-full bg-gradient-to-b from-fuchsia-400 via-purple-500 to-cyan-400 opacity-75 shadow-[0_0_18px_#c084fc]" />

      <div className="relative z-10 flex flex-col items-center space-y-1 text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 px-3.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-fuchsia-200 shadow">
          <Swords className="h-3.5 w-3.5 text-fuchsia-300" /> Lãnh Địa Khế Ước 1v1 • TÀI XỈU NGAY
        </div>
        <div className="text-xs font-bold text-amber-300">
          Cược bắt buộc: {formatVNDFull(duel.stake)}
        </div>
      </div>

      {duel.stage === "select_target" ? (
        <div className="relative z-10 my-auto flex w-full max-w-md flex-col items-center space-y-4 text-center">
          <div className="flex flex-col items-center space-y-1.5">
            <PlayerAvatar
              color={challenger.color}
              avatar={challenger.avatar}
              size="lg"
              glow
            />
            <div className="inline-flex items-center gap-1 text-sm font-black text-white">
              <Sparkles className="h-4 w-4 text-amber-400" /> Người thách đấu: {challenger.name}
            </div>
            <p className="text-xs text-purple-200">
              {isChallenger
                ? "Hãy chọn 1 đối thủ vào Lãnh Địa làm Nhà Cái — bạn sẽ trực tiếp đặt Tài/Xỉu/Bão và tự tay mở bát!"
                : `${challenger.name} đang chọn 1 đối thủ vào Lãnh Địa Tài Xỉu...`}
            </p>
          </div>

          {isChallenger ? (
            <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
              {opponents.map((opp) => (
                <button
                  key={opp.id}
                  onClick={() => {
                    sound.playClick();
                    onSelectTarget(opp.id);
                  }}
                  className="group flex items-center justify-between rounded-2xl border border-purple-400/35 bg-[#1d103d]/90 p-3 text-left hover:border-fuchsia-300 hover:bg-[#2b1759] hover:scale-[1.02] transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar
                      color={opp.color}
                      avatar={opp.avatar}
                      size="sm"
                      glow
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-white">
                        {opp.name}
                      </div>
                      <div className="text-[10px] font-bold text-amber-300">
                        {formatVNDShort(opp.money)}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-fuchsia-500 px-2.5 py-1 text-[10px] font-black text-white shadow group-hover:bg-fuchsia-400">
                    <Crosshair className="h-3 w-3" /> Bắt làm Cái
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-xs text-purple-200 animate-pulse">
              Đang chờ {challenger.name} chỉ định Nhà Cái...
            </div>
          )}
        </div>
      ) : (
        <div className="relative z-10 flex w-full max-w-lg flex-1 flex-col items-center justify-around py-1">
          <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-purple-300/25 bg-black/40 px-4 py-2.5 backdrop-blur-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <PlayerAvatar
                color={challenger.color}
                avatar={challenger.avatar}
                size="md"
                glow
              />
              <div className="text-left min-w-0">
                <div className="text-[9px] font-black uppercase tracking-wider text-emerald-300">
                  NGƯỜI ĐẶT & MỞ BÁT
                </div>
                <div className="truncate text-xs sm:text-sm font-black text-white">
                  {challenger.name}
                </div>
                <div className="text-[10px] text-gray-300">
                  {formatVNDShort(challenger.money)}
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center px-2">
              <span className="rounded-full bg-gradient-to-r from-fuchsia-500 to-indigo-500 px-2.5 py-0.5 text-xs font-black italic shadow-lg">
                VS
              </span>
            </div>

            {dealer && (
              <div className="flex items-center gap-2.5 min-w-0 flex-row-reverse text-right">
                <PlayerAvatar
                  color={dealer.color}
                  avatar={dealer.avatar}
                  size="md"
                  glow
                />
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-amber-300">
                    <Crown className="h-2.5 w-2.5" /> NHÀ CÁI
                  </div>
                  <div className="truncate text-xs sm:text-sm font-black text-white">
                    {dealer.name}
                  </div>
                  <div className="text-[10px] text-gray-300">
                    {formatVNDShort(dealer.money)}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="relative flex h-[198px] w-[198px] items-center justify-center my-1">
            {duel.stage === "revealed" && squeezePhase === "open" && (
              <div className="pointer-events-none absolute inset-1 rounded-full border-4 border-amber-300/80 shadow-[0_0_40px_rgba(251,191,36,0.8)] animate-dish-golden-burst" />
            )}

            <RealisticObsidianDish sizePx={188}>
              <DiceTrio3D
                dice={trioDice}
                spinCount={spinSeq}
                rolling={squeezePhase === "tumbling"}
                sizePx={43}
                skin={diceSkin}
              />
            </RealisticObsidianDish>

            {showRedBowl && (
              <RealisticRedLacquerBowl
                sizePx={190}
                dragOffset={effectiveDragOffset}
                animClass={bowlAnimClass}
                canGrab={
                  duel.stage === "squeeze" &&
                  squeezePhase === "covered" &&
                  isChallenger
                }
                isDragging={isDragging}
                spectatorSmooth={
                  !isChallenger &&
                  duel.stage === "squeeze" &&
                  squeezePhase === "covered"
                }
                centerTitle={
                  duel.stage === "pick_choice"
                    ? "3 Xúc Xắc"
                    : isChallenger
                    ? "Xin mời nặn!"
                    : "Đang nặn..."
                }
                centerSub={
                  duel.stage === "pick_choice"
                    ? "Hãy chọn cửa cược"
                    : isChallenger
                    ? `Đã đặt ${labelOfChoice(duel.choice)} • Kéo bát!`
                    : `Xem trực tiếp ${challenger.name} mở bát`
                }
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
              />
            )}
          </div>

          {duel.stage === "pick_choice" ? (
            isChallenger ? (
              <div className="w-full space-y-2 text-center">
                <div className="text-xs font-extrabold text-emerald-200">
                  Chọn cửa Tài / Xỉu / Bão (Đoán trúng ăn +5 Tr • Đoán trật hoặc lệch Bão mất -5 Tr):
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    onClick={() => {
                      sound.playClick();
                      onSubmitChoice("tai");
                    }}
                    className="flex flex-col items-center rounded-2xl border-2 border-rose-400/60 bg-gradient-to-b from-rose-600 to-red-800 py-2.5 text-white shadow-[0_6px_22px_rgba(225,29,72,0.45)] hover:brightness-110 active:scale-95 transition"
                  >
                    <span className="text-base sm:text-lg font-black">TÀI</span>
                    <span className="text-[10px] font-semibold text-rose-100">
                      11 – 17 nút
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      sound.playClick();
                      onSubmitChoice("bao");
                    }}
                    className="flex flex-col items-center rounded-2xl border-2 border-amber-300/70 bg-gradient-to-b from-amber-500 to-amber-700 py-2.5 text-white shadow-[0_6px_22px_rgba(245,158,11,0.45)] hover:brightness-110 active:scale-95 transition"
                  >
                    <span className="inline-flex items-center gap-1 text-base sm:text-lg font-black">
                      <Flame className="h-4 w-4" /> BÃO
                    </span>
                    <span className="text-[10px] font-semibold text-amber-100">
                      3 mặt giống nhau
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      sound.playClick();
                      onSubmitChoice("xiu");
                    }}
                    className="flex flex-col items-center rounded-2xl border-2 border-sky-400/60 bg-gradient-to-b from-sky-600 to-indigo-800 py-2.5 text-white shadow-[0_6px_22px_rgba(14,165,233,0.45)] hover:brightness-110 active:scale-95 transition"
                  >
                    <span className="text-base sm:text-lg font-black">XỈU</span>
                    <span className="text-[10px] font-semibold text-sky-100">
                      4 – 10 nút
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-cyan-400/30 bg-cyan-950/35 px-4 py-2.5 text-xs font-bold text-cyan-200 animate-pulse">
                <ShieldAlert className="mr-1.5 inline h-4 w-4" />
                Đang chờ {challenger.name} chọn cửa TÀI, XỈU hoặc BÃO...
              </div>
            )
          ) : duel.stage === "squeeze" ? (
            squeezePhase !== "covered" ? (
              <div className="text-xs font-extrabold text-amber-300 animate-pulse">
                Đang lắc 3 viên xúc xắc & úp bát sơn mài...
              </div>
            ) : isChallenger ? (
              <div className="flex flex-col items-center space-y-2">
                <div className="text-xs font-bold text-amber-200">
                  Bạn đã chọn <b>{labelOfChoice(duel.choice)}</b> — Giữ kéo bát đỏ để nặn (cả phòng cùng xem trực tiếp)!
                </div>
                <button
                  type="button"
                  onClick={triggerOpenBowl}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-300/60 bg-gradient-to-r from-[#881318] via-[#b91c1c] to-[#7f1d1d] px-5 py-2 text-xs font-black text-amber-100 shadow-lg hover:brightness-110 active:scale-95 transition"
                >
                  <BowlLiftIcon className="h-4 w-4 text-amber-300" />
                  <span>Mở bát ngay</span>
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-400/30 bg-black/45 px-4 py-2 text-xs font-bold text-amber-200">
                👀 Đang xem trực tiếp <b>{challenger.name}</b> nặn mở bát (đã đặt{" "}
                <b>{labelOfChoice(duel.choice)}</b>)...
              </div>
            )
          ) : squeezePhase !== "open" ? (
            <div className="text-xs font-extrabold text-amber-300 animate-pulse">
              Đang mở bát công bố kết quả...
            </div>
          ) : (
            <div className="flex w-full flex-col items-center space-y-2 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-black/60 px-4 py-1 text-xs sm:text-sm font-black text-amber-300">
                <Sparkles className="h-4 w-4" />
                <span>
                  [{trioDice[0]} - {trioDice[1]} - {trioDice[2]}] = {sum} nút →{" "}
                  {labelOfChoice(duel.outcome)}
                </span>
              </div>

              <div className="text-xs text-purple-100">
                {challenger.name} đặt <b>{labelOfChoice(duel.choice)}</b> •{" "}
                {winner && (
                  <span className="font-black text-emerald-300">
                    {winner.name} thắng +{formatVNDFull(duel.stake)}!
                  </span>
                )}
              </div>

              {canDismiss ? (
                <button
                  onClick={() => {
                    sound.playClick();
                    onCloseDuel();
                  }}
                  className="rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-6 py-2 text-xs font-black text-white shadow-lg hover:brightness-110 transition"
                >
                  Thoát Lãnh Địa & Tiếp tục ván cờ
                </button>
              ) : (
                <span className="text-[11px] text-purple-300">
                  Đang đóng Lãnh Địa...
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
