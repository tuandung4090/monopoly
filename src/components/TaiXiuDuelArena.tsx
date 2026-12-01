"use client";

import React, { useEffect, useState } from "react";
import { GameState, TaiXiuChoice } from "@/types/game";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { sound } from "@/lib/sound";
import PlayerAvatar from "./PlayerAvatar";
import { DiceSkin, DiceTrio3D, GoldenMeanderRing } from "./Dice3D";
import { Crosshair, Crown, Flame, ShieldAlert, Sparkles, Swords } from "lucide-react";

interface TaiXiuDuelArenaProps {
  gameState: GameState;
  myId: string;
  diceSkin?: DiceSkin;
  onSelectTarget: (targetId: string) => void;
  onSubmitChoice: (choice: TaiXiuChoice) => void;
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
  onSelectTarget,
  onSubmitChoice,
  onCloseDuel,
}: TaiXiuDuelArenaProps) {
  const duel = gameState.taiXiuDuel;
  const [animStage, setAnimStage] = useState<"covered" | "tumbling" | "sliding" | "open">("covered");
  const [spinSeq, setSpinSeq] = useState(1);
  const [scrambleTrio, setScrambleTrio] = useState<[number, number, number]>([2, 4, 6]);

  // Khi bước sang giai đoạn "revealed", chạy hiệu ứng xóc 3 viên xúc xắc -> trượt mở bát sứ trắng cực kịch tính!
  const duelStage = duel?.stage || null;
  const duelId = duel?.id || null;

  useEffect(() => {
    if (duelStage !== "revealed") {
      const t = setTimeout(() => setAnimStage("covered"), 0);
      return () => clearTimeout(t);
    }

    sound.playBowlShake();
    const t0 = setTimeout(() => {
      setSpinSeq((s) => s + 1);
      setAnimStage("tumbling");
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
      setAnimStage("sliding");
    }, 820);

    const t2 = setTimeout(() => {
      sound.playBowlOpen(duel?.outcome === "bao");
      setAnimStage("open");
    }, 1260);

    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
      clearInterval(scrambleTimer);
    };
  }, [duelStage, duelId, duel?.outcome]);

  if (!duel) return null;

  const dealer = gameState.players.find((p) => p.id === duel.dealerId);
  const target = duel.targetId
    ? gameState.players.find((p) => p.id === duel.targetId)
    : null;
  const opponents = gameState.players.filter(
    (p) => !p.bankrupt && p.id !== duel.dealerId
  );

  if (!dealer) return null;

  const isDealer = myId === dealer.id;
  const isTarget = Boolean(target && myId === target.id);
  const canDismiss = isDealer || isTarget;

  const trioDice: [number, number, number] =
    animStage === "tumbling"
      ? scrambleTrio
      : duel.dice || [1, 3, 5];
  const sum = trioDice[0] + trioDice[1] + trioDice[2];
  const winner = duel.winnerId
    ? gameState.players.find((p) => p.id === duel.winnerId)
    : null;

  return (
    <div
      style={{
        background:
          "radial-gradient(circle at 50% 30%, #341374 0%, #170838 52%, #070312 100%)",
      }}
      className="animate-iso-enter absolute inset-1.5 z-40 flex flex-col items-center justify-between overflow-hidden rounded-2xl border-2 border-purple-400/60 p-4 sm:p-5 text-white shadow-[0_0_80px_rgba(168,85,247,0.65)] select-none"
    >
      {/* Lưới không gian Neon Lãnh Địa Tử Chiến kiểu Ulti ISO Valorant */}
      <div
        style={{
          backgroundImage:
            "linear-gradient(rgba(192,132,252,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(192,132,252,0.22) 1px, transparent 1px)",
          backgroundSize: "34px 34px",
        }}
        className="animate-iso-grid pointer-events-none absolute inset-x-[-20%] bottom-[-25%] h-[65%]"
      />
      {/* Cột năng lượng khép góc 2 bên */}
      <div className="pointer-events-none absolute inset-y-4 left-3 w-1.5 rounded-full bg-gradient-to-b from-fuchsia-400 via-purple-500 to-cyan-400 opacity-75 shadow-[0_0_18px_#c084fc]" />
      <div className="pointer-events-none absolute inset-y-4 right-3 w-1.5 rounded-full bg-gradient-to-b from-fuchsia-400 via-purple-500 to-cyan-400 opacity-75 shadow-[0_0_18px_#c084fc]" />

      {/* Header Lãnh Địa */}
      <div className="relative z-10 flex flex-col items-center space-y-1 text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 px-3.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-fuchsia-200 shadow">
          <Swords className="h-3.5 w-3.5 text-fuchsia-300" /> Lãnh Địa Khế Ước 1v1 • TÀI XỈU NGAY
        </div>
        <div className="text-xs font-bold text-amber-300">
          Mức cược bắt buộc: {formatVNDFull(duel.stake)}
        </div>
      </div>

      {/* GIAI ĐOẠN 1: NHÀ CÁI CHỌN CON MỒI ĐỂ KÉO VÀO LÃNH ĐỊA */}
      {duel.stage === "select_target" ? (
        <div className="relative z-10 my-auto flex w-full max-w-md flex-col items-center space-y-4 text-center">
          <div className="flex flex-col items-center space-y-1.5">
            <PlayerAvatar color={dealer.color} size="lg" glow />
            <div className="inline-flex items-center gap-1 text-sm font-black text-white">
              <Crown className="h-4 w-4 text-amber-400" /> Nhà Cái: {dealer.name}
            </div>
            <p className="text-xs text-purple-200">
              {isDealer
                ? "Hãy khóa mục tiêu 1 người chơi để lôi vào Lãnh Địa Tài Xỉu 1v1!"
                : `${dealer.name} đang nhắm chọn 1 đối thủ để kéo vào Lãnh Địa Tài Xỉu...`}
            </p>
          </div>

          {isDealer ? (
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
                    <PlayerAvatar color={opp.color} size="sm" glow />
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
                    <Crosshair className="h-3 w-3" /> Kéo vào
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-xs text-purple-200 animate-pulse">
              Đang chờ {dealer.name} chỉ định đối thủ...
            </div>
          )}
        </div>
      ) : (
        /* GIAI ĐOẠN 2 & 3: ĐỐI ĐẦU 1 VS 1 TRONG LÃNH ĐỊA (3 CON XÚC XẮC) */
        <div className="relative z-10 flex w-full max-w-lg flex-1 flex-col items-center justify-around py-1">
          {/* Thanh đối đầu NHÀ CÁI vs NGƯỜI BỊ CƯỠNG CHẾ */}
          <div className="flex w-full items-center justify-between gap-2 rounded-2xl border border-purple-300/25 bg-black/40 px-4 py-2.5 backdrop-blur-md">
            <div className="flex items-center gap-2.5 min-w-0">
              <PlayerAvatar color={dealer.color} size="md" glow />
              <div className="text-left min-w-0">
                <div className="text-[9px] font-black uppercase tracking-wider text-amber-300">
                  NHÀ CÁI
                </div>
                <div className="truncate text-xs sm:text-sm font-black text-white">
                  {dealer.name}
                </div>
                <div className="text-[10px] text-gray-300">
                  {formatVNDShort(dealer.money)}
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center px-2">
              <span className="rounded-full bg-gradient-to-r from-fuchsia-500 to-indigo-500 px-2.5 py-0.5 text-xs font-black italic shadow-lg">
                VS
              </span>
            </div>

            {target && (
              <div className="flex items-center gap-2.5 min-w-0 flex-row-reverse text-right">
                <PlayerAvatar color={target.color} size="md" glow />
                <div className="min-w-0">
                  <div className="text-[9px] font-black uppercase tracking-wider text-cyan-300">
                    BỊ CƯỠNG CHẾ
                  </div>
                  <div className="truncate text-xs sm:text-sm font-black text-white">
                    {target.name}
                  </div>
                  <div className="text-[10px] text-gray-300">
                    {formatVNDShort(target.money)}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ĐĨA ĐEN SÂU + 3 CỤC XÚC XẮC ĐÚC NGUYÊN KHỐI + BÁT SỨ TRẮNG */}
          <div className="relative flex h-[196px] w-[196px] items-center justify-center my-1">
            {animStage === "open" && (
              <div className="pointer-events-none absolute inset-1 rounded-full border-4 border-fuchsia-400/80 shadow-[0_0_40px_rgba(217,70,239,0.8)] animate-dish-golden-burst" />
            )}

            <div
              style={{
                background:
                  "radial-gradient(circle at 50% 45%, #1d1d24 0%, #0b0b0f 62%, #020204 100%)",
                boxShadow:
                  "0 18px 42px rgba(0,0,0,0.9), 0 0 0 4px #b8892d, 0 0 0 7px #2b184a, inset 0 12px 28px rgba(0,0,0,0.96)",
              }}
              className="relative flex h-[182px] w-[182px] items-center justify-center rounded-full border-2 border-[#f8dc88]"
            >
              <GoldenMeanderRing
                size={182}
                radius={81}
                stroke="#e8c162"
                strokeWidth={3.5}
                dash="5 3.5"
              />
              <div className="relative z-10">
                <DiceTrio3D
                  dice={trioDice}
                  spinCount={spinSeq}
                  rolling={animStage === "tumbling"}
                  sizePx={46}
                  skin={diceSkin}
                />
              </div>
            </div>

            {/* Chiếc bát sứ trắng đậy kín trước khi chọn cửa & trượt mở khi công bố */}
            {(duel.stage === "pick_choice" || animStage === "sliding") && (
              <div
                style={{
                  background:
                    "radial-gradient(circle at 38% 34%, #ffffff 0%, #fcfaf2 36%, #eee6d2 68%, #d6cab0 89%, #b09d78 100%)",
                  boxShadow:
                    "0 20px 38px rgba(0,0,0,0.9), inset 0 6px 16px rgba(255,255,255,0.95), inset 0 -10px 22px rgba(135,112,70,0.48)",
                }}
                className={`absolute z-30 flex h-[186px] w-[186px] flex-col items-center justify-center rounded-full border-[3px] border-[#dfbe70] ${
                  animStage === "sliding"
                    ? "animate-porcelain-slide-open pointer-events-none"
                    : ""
                }`}
              >
                <GoldenMeanderRing
                  size={186}
                  radius={61}
                  stroke="#c59a3d"
                  strokeWidth={5.5}
                  dash="4.5 3"
                />
                <div className="relative z-10 flex h-[86px] w-[86px] flex-col items-center justify-center rounded-full border-2 border-[#d8b76a]/75 bg-[#f7f3e6] px-2 text-center shadow-inner">
                  <span className="text-[10px] font-black uppercase text-[#8c520a]">
                    3 Xúc Xắc
                  </span>
                  <span className="text-[8.5px] font-bold text-[#6e5633]">
                    Đã khóa kết quả
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* KHU VỰC CHỌN CỬA TÀI / XỈU / BÃO HOẶC KẾT QUẢ THẮNG THUA */}
          {duel.stage === "pick_choice" ? (
            isTarget ? (
              <div className="w-full space-y-2 text-center">
                <div className="text-xs font-extrabold text-cyan-200">
                  Bạn bị cưỡng chế đấu! Hãy chọn 1 cửa (Đoán đúng +5 Tr • Ra Bão hoặc sai mất -5 Tr):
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
                Đang chờ {target?.name} bắt buộc chọn TÀI, XỈU hoặc BÃO...
              </div>
            )
          ) : animStage !== "open" ? (
            <div className="text-xs font-extrabold text-amber-300 animate-pulse">
              Đang lắc 3 viên xúc xắc & mở bát...
            </div>
          ) : (
            /* KẾT QUẢ MỞ BÁT 3 XÚC XẮC */
            <div className="flex w-full flex-col items-center space-y-2 text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-black/60 px-4 py-1 text-xs sm:text-sm font-black text-amber-300">
                <Sparkles className="h-4 w-4" />
                <span>
                  [{trioDice[0]} - {trioDice[1]} - {trioDice[2]}] = {sum} nút →{" "}
                  {labelOfChoice(duel.outcome)}
                </span>
              </div>

              <div className="text-xs text-purple-100">
                {target?.name} đã chọn <b>{labelOfChoice(duel.choice)}</b> •{" "}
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
