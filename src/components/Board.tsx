"use client";

import React, { useEffect, useState } from "react";
import { GameMap, GameState, Tile } from "@/types/game";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import {
  TURN_LIMIT_MS,
  calculatePlayerNetWorth,
  groupHasAnyHouses,
  ownsFullGroup,
} from "@/engine/gameEngine";
import PlayerAvatar from "./PlayerAvatar";
import {
  Clock,
  Dices,
  Gavel,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
} from "lucide-react";

interface BoardProps {
  map: GameMap;
  gameState: GameState | null;
  myId?: string;
  isHost?: boolean;
  expanded?: boolean;
  onToggleExpand?: () => void;
  selectedTile: Tile | null;
  canControl?: boolean;
  preGameOverlay?: React.ReactNode;
  onSelectTile: (tile: Tile | null) => void;
  onRoll?: () => void;
  onPayJail?: () => void;
  onBuy?: () => void;
  onSkip?: () => void;
  onEndTurn?: () => void;
  onCloseCard?: () => void;
  onBid?: (increment: number) => void;
  onPassAuction?: () => void;
  onBuildHouse?: (tileId: number) => void;
  onSellHouse?: (tileId: number) => void;
  onToggleMortgage?: (tileId: number) => void;
  onResetToLobby?: () => void;
}

function getGridPosition(id: number): {
  row: number;
  col: number;
  side: "top" | "right" | "bottom" | "left" | "corner";
} {
  if (id === 0) return { row: 1, col: 1, side: "corner" };
  if (id > 0 && id < 10) return { row: 1, col: id + 1, side: "top" };
  if (id === 10) return { row: 1, col: 11, side: "corner" };
  if (id > 10 && id < 20) return { row: id - 9, col: 11, side: "right" };
  if (id === 20) return { row: 11, col: 11, side: "corner" };
  if (id > 20 && id < 30) return { row: 11, col: 11 - (id - 20), side: "bottom" };
  if (id === 30) return { row: 11, col: 1, side: "corner" };
  return { row: 11 - (id - 30), col: 1, side: "left" };
}

// Mặt xúc xắc 3D bóng bẩy (nút 1 & 4 đỏ son kiểu Á Đông, kèm hiệu ứng xoay nảy đặc biệt)
function SpecialDiceFace({
  value,
  rolling,
  isDouble,
  index,
}: {
  value: number;
  rolling: boolean;
  isDouble: boolean;
  index: number;
}) {
  const dotsMap: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const dots = dotsMap[value] || [4];
  const isRedPip = value === 1 || value === 4;

  return (
    <div
      className={`relative grid h-16 w-16 sm:h-[72px] sm:w-[72px] grid-cols-3 grid-rows-3 gap-1 rounded-[18px] bg-gradient-to-br from-white via-[#f5f3ff] to-[#ddd6fe] p-3 transition-all duration-300 ${
        rolling
          ? index === 0
            ? "animate-dice-tumble-left"
            : "animate-dice-tumble-right"
          : "hover:-translate-y-1"
      }`}
      style={{
        boxShadow: isDouble
          ? "0 10px 30px rgba(168,85,247,0.65), 0 0 0 3px #fbbf24, inset 0 -4px 6px rgba(109,40,217,0.22), inset 0 3px 5px rgba(255,255,255,0.95)"
          : "0 10px 26px rgba(0,0,0,0.55), 0 0 20px rgba(139,92,246,0.3), inset 0 -4px 6px rgba(109,40,217,0.18), inset 0 3px 5px rgba(255,255,255,0.95)",
      }}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {dots.includes(idx) && (
            <span
              className={`rounded-full shadow-inner ${
                value === 1
                  ? "h-4 w-4 bg-gradient-to-br from-rose-500 to-red-700"
                  : isRedPip
                  ? "h-3 w-3 bg-gradient-to-br from-rose-500 to-red-700"
                  : "h-3 w-3 bg-[#18112b]"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function formatCountdown(msLeft: number): string {
  const totalSec = Math.max(0, Math.ceil(msLeft / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Board({
  map,
  gameState,
  myId = "",
  isHost = false,
  expanded = false,
  onToggleExpand,
  selectedTile,
  preGameOverlay,
  onSelectTile,
  onRoll,
  onPayJail,
  onBuy,
  onSkip,
  onEndTurn,
  onCloseCard,
  onBid,
  onPassAuction,
  onBuildHouse,
  onSellHouse,
  onToggleMortgage,
  onResetToLobby,
  canControl = true,
}: BoardProps) {
  const [rollingAnim, setRollingAnim] = useState(false);
  const [rollingFaces, setRollingFaces] = useState<[number, number]>([6, 6]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Đồng hồ đếm ngược 3 phút mượt mà mỗi giây
  useEffect(() => {
    if (!gameState || gameState.phase !== "playing" || !gameState.turnDeadline) {
      return;
    }
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => clearInterval(interval);
  }, [gameState]);

  // Kích hoạt hiệu ứng lắc xúc xắc 3D mỗi khi có sự kiện đổ xúc xắc mới
  const newestLogId = gameState?.logs?.[0]?.id || "";
  const isDiceLog =
    gameState?.lastEvent === "dice" || gameState?.lastEvent === "double";

  useEffect(() => {
    if (!newestLogId || !isDiceLog) return;
    let step = 0;
    const startTimer = setTimeout(() => setRollingAnim(true), 0);
    const faceInterval = setInterval(() => {
      step++;
      setRollingFaces([
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ]);
      if (step >= 8) {
        clearInterval(faceInterval);
        setRollingAnim(false);
      }
    }, 65);

    return () => {
      clearTimeout(startTimer);
      clearInterval(faceInterval);
    };
  }, [newestLogId, isDiceLog]);

  const handleRollClick = () => {
    if (rollingAnim) return;
    setRollingAnim(true);
    onRoll?.();
  };

  const currentPlayer =
    gameState && gameState.phase === "playing"
      ? gameState.players[gameState.currentPlayerIndex]
      : null;

  const standingTile = currentPlayer ? map.tiles[currentPlayer.position] : null;
  const winner = gameState?.winnerId
    ? gameState.players.find((p) => p.id === gameState.winnerId)
    : null;

  const myPlayer = gameState?.players.find((p) => p.id === myId);
  const auctionTile = gameState?.auction
    ? map.tiles[gameState.auction.tileId]
    : null;
  const highestBidder = gameState?.auction?.highestBidderId
    ? gameState.players.find((p) => p.id === gameState.auction!.highestBidderId)
    : null;
  const hasPassedAuction = Boolean(
    gameState?.auction?.passedPlayerIds.includes(myId)
  );

  const selectedProp =
    selectedTile && gameState ? gameState.properties[selectedTile.id] : null;
  const selectedOwner = selectedProp?.ownerId
    ? gameState?.players.find((p) => p.id === selectedProp.ownerId)
    : null;

  const trueDice = gameState?.dice || [6, 6];
  const displayedDice = rollingAnim ? rollingFaces : trueDice;
  const isDoubleNow =
    !rollingAnim &&
    Boolean(gameState?.dice && gameState.dice[0] === gameState.dice[1]);

  const msRemaining =
    gameState?.turnDeadline && gameState.phase === "playing"
      ? Math.max(0, gameState.turnDeadline - nowMs)
      : null;
  const timerProgress =
    msRemaining !== null
      ? Math.min(100, Math.max(0, (msRemaining / TURN_LIMIT_MS) * 100))
      : 100;

  return (
    <div
      className={`relative aspect-square w-full ${
        expanded
          ? "max-w-[min(95vh,1080px)]"
          : "max-w-[min(90vh,940px)]"
      } rounded-2xl border border-white/10 bg-[#140f23] p-1.5 shadow-[0_0_60px_rgba(0,0,0,0.75)] select-none transition-all duration-300`}
      style={{
        display: "grid",
        gridTemplateColumns: "1.38fr repeat(9, 1fr) 1.38fr",
        gridTemplateRows: "1.38fr repeat(9, 1fr) 1.38fr",
        gap: "3px",
      }}
    >
      {/* Nút Phóng to / Thu nhỏ bàn cờ */}
      {onToggleExpand && (
        <button
          onClick={onToggleExpand}
          title={expanded ? "Thu gọn vừa màn hình" : "Mở rộng bàn cờ tối đa"}
          className="absolute -top-3 -right-3 z-40 hidden lg:flex h-8 w-8 items-center justify-center rounded-full border border-purple-400/40 bg-[#1d1533] text-purple-200 shadow-lg hover:bg-purple-600 hover:text-white transition"
        >
          {expanded ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      )}

      {/* 40 Ô ĐẤT & CHỨC NĂNG TRÊN BÀN CỜ */}
      {map.tiles.map((tile) => {
        const { row, col, side } = getGridPosition(tile.id);
        const isSelected = selectedTile?.id === tile.id;
        const prop = gameState?.properties[tile.id];
        const owner = prop?.ownerId
          ? gameState?.players.find((p) => p.id === prop.ownerId)
          : null;
        const playersHere =
          gameState?.players.filter(
            (p) => !p.bankrupt && p.position === tile.id
          ) || [];

        return (
          <button
            key={tile.id}
            onClick={() => onSelectTile(tile)}
            style={{
              gridRow: row,
              gridColumn: col,
              boxShadow: owner
                ? `inset 0 0 0 2px ${owner.color}, 0 0 14px ${owner.color}55`
                : undefined,
            }}
            className={`group relative flex flex-col items-center justify-between overflow-hidden rounded-lg border text-center transition-all ${
              isSelected
                ? "border-purple-300 ring-2 ring-purple-400 z-10 scale-[1.03]"
                : "border-white/10 hover:border-purple-400/70 hover:z-10"
            } bg-[#1b1530] ${prop?.mortgaged ? "grayscale opacity-55" : ""}`}
          >
            {/* Ảnh địa danh thật làm nền sắc nét */}
            {tile.image && (
              <>
                <img
                  src={tile.image}
                  alt={tile.name}
                  loading="lazy"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                  className="absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-500 group-hover:scale-110 group-hover:opacity-75"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/40 to-black/85" />
              </>
            )}

            {/* Dải màu nhóm đất (nằm hướng vào tâm bàn cờ chuẩn Richup) */}
            {tile.color && (
              <div
                style={{
                  backgroundColor: tile.color,
                  boxShadow: `0 0 8px ${tile.color}`,
                }}
                className={`z-10 shrink-0 ${
                  side === "top"
                    ? "order-last h-2 w-full"
                    : side === "bottom"
                    ? "h-2 w-full"
                    : side === "left"
                    ? "absolute right-0 top-0 h-full w-2"
                    : "absolute left-0 top-0 h-full w-2"
                }`}
              />
            )}

            {/* Cờ chủ sở hữu góc trên */}
            {owner && (
              <span
                style={{
                  backgroundColor: owner.color,
                  boxShadow: `0 0 8px ${owner.color}`,
                }}
                className="absolute top-1 left-1 z-20 h-2.5 w-2.5 rounded-full border border-white/80"
              />
            )}

            {/* Nhà / Khách sạn */}
            {prop && prop.houses > 0 && (
              <div className="absolute top-0.5 right-0.5 z-20 rounded bg-black/80 px-1 py-0.5 text-[8px] sm:text-[9px] font-bold text-emerald-300 shadow">
                {prop.houses === 5 ? "🏨" : `🏠${prop.houses}`}
              </div>
            )}

            {prop?.mortgaged && (
              <div className="absolute top-0.5 left-0.5 z-20 rounded bg-black/75 px-0.5 text-[9px]">
                🔒
              </div>
            )}

            {/* Tên địa danh & Icon */}
            <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-1 py-0.5">
              {tile.icon && (side === "corner" || !tile.price) && (
                <span
                  className={`drop-shadow ${
                    side === "corner" ? "text-base sm:text-2xl" : "text-xs sm:text-sm"
                  }`}
                >
                  {tile.icon}
                </span>
              )}
              <span
                className={`leading-tight font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] ${
                  side === "corner"
                    ? "text-[9px] sm:text-xs"
                    : "text-[8px] sm:text-[10px]"
                } line-clamp-2`}
              >
                {tile.name}
              </span>
            </div>

            {/* Quân cờ có mắt & phát sáng rực rỡ */}
            {playersHere.length > 0 && (
              <div className="absolute inset-0 z-30 flex flex-wrap items-center justify-center gap-1 bg-black/25 p-1 pointer-events-none">
                {playersHere.map((p) => {
                  const isTurnHere = currentPlayer?.id === p.id;
                  return (
                    <PlayerAvatar
                      key={p.id}
                      color={p.color}
                      size="xs"
                      glow={isTurnHere}
                    />
                  );
                })}
              </div>
            )}

            {/* Giá tiền */}
            {tile.price && (
              <div className="relative z-10 w-full bg-black/70 py-0.5 text-[8px] sm:text-[10px] font-extrabold text-amber-300 backdrop-blur-[1px]">
                {formatVNDShort(tile.price)}
              </div>
            )}
            {tile.taxAmount && !tile.price && (
              <div className="relative z-10 w-full bg-rose-950/80 py-0.5 text-[8px] sm:text-[10px] font-extrabold text-rose-200">
                -{formatVNDShort(tile.taxAmount)}
              </div>
            )}
          </button>
        );
      })}

      {/* ==================== TRUNG TÂM BÀN CỜ ==================== */}
      <div
        style={{ gridRow: "2 / 11", gridColumn: "2 / 11" }}
        className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl bg-[#110c1d] p-4 sm:p-6 text-center"
      >
        {/* 2 Chồng bài trang trí Cơ Hội & Khí Vận ở góc chéo bàn cờ (như bàn cờ truyền thống nhưng tối giản) */}
        <div
          onClick={() => {
            const chanceTile = map.tiles.find((t) => t.type === "chance");
            if (chanceTile) onSelectTile(chanceTile);
          }}
          title="Bộ bài Cơ Hội"
          className="hidden sm:flex absolute bottom-4 left-4 -rotate-12 cursor-pointer items-center gap-2 rounded-2xl border border-sky-400/25 bg-sky-950/30 p-2 pr-3 backdrop-blur-sm hover:border-sky-400/60 hover:scale-105 transition"
        >
          <img
            src="https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/6sided_dice_%28cropped%29.jpg/500px-6sided_dice_%28cropped%29.jpg"
            alt="Cơ Hội"
            className="h-9 w-9 rounded-xl object-cover"
          />
          <div className="text-left">
            <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
              CƠ HỘI
            </div>
            <div className="text-[9px] text-gray-400">Rút thẻ ngẫu nhiên</div>
          </div>
        </div>

        <div
          onClick={() => {
            const treasureTile = map.tiles.find((t) => t.type === "treasure");
            if (treasureTile) onSelectTile(treasureTile);
          }}
          title="Bộ bài Khí Vận"
          className="hidden sm:flex absolute top-4 right-4 rotate-12 cursor-pointer items-center gap-2 rounded-2xl border border-amber-400/25 bg-amber-950/30 p-2 pr-3 backdrop-blur-sm hover:border-amber-400/60 hover:scale-105 transition"
        >
          <img
            src="https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Pyle_pirates_burying2.jpg/500px-Pyle_pirates_burying2.jpg"
            alt="Khí Vận"
            className="h-9 w-9 rounded-xl object-cover"
          />
          <div className="text-left">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
              KHÍ VẬN
            </div>
            <div className="text-[9px] text-gray-400">Kho báu bất ngờ</div>
          </div>
        </div>

        {/* Logo chìm P35 by td tinh tế giữa mặt bàn */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.04]">
          <span className="text-7xl sm:text-9xl font-black tracking-tighter text-white">
            P35
          </span>
        </div>

        {/* 1. Phiên ĐẤU GIÁ (Auction) */}
        {gameState?.turnPhase === "auction" && gameState.auction && auctionTile ? (
          <div className="relative z-20 w-full max-w-sm overflow-hidden rounded-3xl border border-amber-400/40 bg-[#1a1330]/95 shadow-2xl">
            {auctionTile.image && (
              <div className="relative h-28 w-full">
                <img
                  src={auctionTile.image}
                  alt={auctionTile.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1a1330] via-black/30 to-transparent" />
                <div className="absolute top-2.5 left-3 flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-black uppercase text-black">
                  <Gavel className="h-3 w-3" /> Đấu giá trực tiếp
                </div>
              </div>
            )}

            <div className="p-4 pt-2 space-y-3">
              <div>
                <h3 className="text-xl font-black text-white">{auctionTile.name}</h3>
                <p className="text-xs text-gray-400">
                  Giá gốc: {formatVNDFull(auctionTile.price || 0)}
                </p>
              </div>

              <div className="rounded-2xl bg-black/40 p-3 space-y-1">
                <div className="text-[11px] text-gray-400">Giá cao nhất hiện tại</div>
                <div className="text-2xl font-black text-emerald-300">
                  {formatVNDFull(gameState.auction.currentBid)}
                </div>
                <div className="flex items-center justify-center gap-1.5 text-xs text-purple-200">
                  {highestBidder ? (
                    <>
                      <PlayerAvatar color={highestBidder.color} size="xs" glow />
                      <span>Giữ giá: <b>{highestBidder.name}</b></span>
                    </>
                  ) : (
                    "Chưa có ai trả giá"
                  )}
                </div>
              </div>

              {myPlayer && !myPlayer.bankrupt && !hasPassedAuction ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 5, 10].map((tr) => {
                      const inc = tr * 1_000_000;
                      const cantAfford =
                        myPlayer.money < gameState.auction!.currentBid + inc;
                      return (
                        <button
                          key={tr}
                          disabled={cantAfford}
                          onClick={() => onBid?.(inc)}
                          className="rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-30 transition"
                        >
                          +{tr} Tr
                        </button>
                      );
                    })}
                  </div>
                  <button
                    disabled={gameState.auction.highestBidderId === myId}
                    onClick={onPassAuction}
                    className="w-full rounded-xl bg-rose-950/70 py-2 text-xs font-bold text-rose-200 hover:bg-rose-900 disabled:opacity-35 transition"
                  >
                    {gameState.auction.highestBidderId === myId
                      ? "Bạn đang giữ giá cao nhất..."
                      : "Bỏ cuộc"}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-gray-400">
                  {myPlayer
                    ? "Bạn đã rút khỏi phiên đấu giá này."
                    : "Đang diễn ra phiên đấu giá..."}
                </p>
              )}
            </div>
          </div>
        ) : gameState?.activeCard ? (
          /* 2. Thẻ CƠ HỘI / KHÍ VẬN có Ảnh Minh Họa sinh động */
          <div className="relative z-20 w-full max-w-xs overflow-hidden rounded-3xl border border-amber-400/50 bg-[#1d1536] shadow-[0_0_45px_rgba(251,191,36,0.25)]">
            {gameState.activeCard.image && (
              <div className="relative h-36 w-full">
                <img
                  src={gameState.activeCard.image}
                  alt={gameState.activeCard.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1d1536] via-black/25 to-transparent" />
                <span
                  className={`absolute top-3 left-3 rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider shadow ${
                    gameState.activeCard.deck === "chance"
                      ? "bg-sky-400 text-black"
                      : "bg-amber-400 text-black"
                  }`}
                >
                  {gameState.activeCard.deck === "chance"
                    ? "❓ Thẻ Cơ Hội"
                    : "🧰 Thẻ Khí Vận"}
                </span>
              </div>
            )}

            <div className="p-5 pt-3 space-y-3">
              <h3 className="text-lg font-extrabold text-white">
                {gameState.activeCard.title}
              </h3>
              <p className="text-xs leading-relaxed text-gray-300">
                {gameState.activeCard.description}
              </p>
              {canControl ? (
                <button
                  onClick={onCloseCard}
                  className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-extrabold text-black hover:bg-amber-300 transition"
                >
                  Tiếp tục
                </button>
              ) : (
                <p className="text-[11px] text-amber-200/80">
                  ⏳ Đang chờ {currentPlayer?.name} xác nhận...
                </p>
              )}
            </div>
          </div>
        ) : selectedTile ? (
          /* 3. Xem chi tiết Sổ Đỏ Địa Danh kèm Ảnh lớn */
          <div className="relative z-20 w-full max-w-xs overflow-hidden rounded-3xl border border-purple-400/35 bg-[#1b1530] shadow-2xl">
            <div className="relative h-32 w-full bg-[#241c40]">
              {selectedTile.image && (
                <img
                  src={selectedTile.image}
                  alt={selectedTile.name}
                  className="h-full w-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#1b1530] via-black/25 to-transparent" />
              {selectedTile.color && (
                <div
                  className="absolute top-0 left-0 h-2 w-full"
                  style={{ backgroundColor: selectedTile.color }}
                />
              )}
              <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between">
                <h3 className="text-lg font-black text-white drop-shadow">
                  {selectedTile.name}
                </h3>
                {selectedTile.price && (
                  <span className="rounded-lg bg-black/75 px-2 py-0.5 text-xs font-extrabold text-amber-300">
                    {formatVNDShort(selectedTile.price)}
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 pt-2 space-y-2.5 text-xs">
              {selectedOwner && (
                <div className="flex items-center justify-center gap-2 rounded-xl bg-white/5 py-1.5 text-gray-300">
                  <span>Chủ sở hữu:</span>
                  <PlayerAvatar color={selectedOwner.color} size="xs" glow />
                  <b className="text-white">{selectedOwner.name}</b>
                </div>
              )}

              {/* Bảng giá thuê Đất thường */}
              {selectedTile.rent && (
                <div className="space-y-1 text-gray-300">
                  <div className="flex justify-between">
                    <span>Đất trống</span>
                    <span className="font-semibold text-white">
                      {formatVNDFull(selectedTile.rent[0])}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>1 → 4 Nhà</span>
                    <span className="font-semibold text-white">
                      {formatVNDShort(selectedTile.rent[1])} →{" "}
                      {formatVNDShort(selectedTile.rent[4])}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-300">
                    <span>Khách sạn 🏨</span>
                    <span className="font-bold">
                      {formatVNDFull(selectedTile.rent[5])}
                    </span>
                  </div>
                  {selectedTile.houseCost && (
                    <div className="flex justify-between border-t border-white/10 pt-1 text-purple-300">
                      <span>Chi phí xây dựng</span>
                      <span>{formatVNDFull(selectedTile.houseCost)}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Bảng giá thuê Sân bay */}
              {selectedTile.type === "airport" && (
                <div className="space-y-1 text-gray-300">
                  <div className="flex justify-between">
                    <span>Sở hữu 1 → 2 Sân bay</span>
                    <span className="font-semibold text-white">2.5 Tr → 5 Tr</span>
                  </div>
                  <div className="flex justify-between text-emerald-300">
                    <span>Sở hữu 3 → 4 Sân bay</span>
                    <span className="font-bold">10 Tr → 20 Tr</span>
                  </div>
                </div>
              )}

              {/* Bảng giá thuê Điện / Nước */}
              {selectedTile.type === "utility" && (
                <div className="space-y-1 text-gray-300">
                  <div className="flex justify-between">
                    <span>Sở hữu 1 Công ty</span>
                    <span className="font-semibold text-white">400K × Xúc xắc</span>
                  </div>
                  <div className="flex justify-between text-emerald-300">
                    <span>Sở hữu đủ 2 Công ty</span>
                    <span className="font-bold">1 Tr × Xúc xắc</span>
                  </div>
                </div>
              )}

              {/* Nút Xây nhà / Cầm cố nhanh */}
              {gameState &&
                canControl &&
                selectedProp &&
                selectedProp.ownerId === myId && (
                  <div className="flex flex-wrap justify-center gap-1.5 border-t border-white/10 pt-2.5">
                    {selectedTile.type === "property" &&
                      ownsFullGroup(
                        map,
                        gameState.properties,
                        myId,
                        selectedTile.group
                      ) &&
                      !selectedProp.mortgaged &&
                      selectedProp.houses < 5 && (
                        <button
                          onClick={() => onBuildHouse?.(selectedTile.id)}
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                        >
                          + Xây nhà
                        </button>
                      )}
                    {selectedTile.type === "property" &&
                      selectedProp.houses > 0 && (
                        <button
                          onClick={() => onSellHouse?.(selectedTile.id)}
                          className="rounded-xl bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-500"
                        >
                          - Bán nhà
                        </button>
                      )}
                    {gameState.rules.mortgage &&
                      selectedProp.houses === 0 &&
                      !groupHasAnyHouses(
                        map,
                        gameState.properties,
                        selectedTile.group
                      ) && (
                        <button
                          onClick={() => onToggleMortgage?.(selectedTile.id)}
                          className="rounded-xl bg-slate-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-600"
                        >
                          {selectedProp.mortgaged ? "Chuộc đất" : "Cầm cố 50%"}
                        </button>
                      )}
                  </div>
                )}

              <button
                onClick={() => onSelectTile(null)}
                className="w-full rounded-xl bg-[#7c4dff] py-2 text-xs font-bold text-white hover:bg-[#8d62ff] transition"
              >
                Đóng
              </button>
            </div>
          </div>
        ) : winner && gameState ? (
          /* 4. Màn hình CHIẾN THẮNG */
          <div className="relative z-20 space-y-4">
            <div className="mx-auto flex justify-center">
              <PlayerAvatar color={winner.color} size="xl" glow />
            </div>
            <div className="text-4xl">🏆</div>
            <h2 className="text-2xl sm:text-3xl font-black text-amber-300">
              {winner.name} CHIẾN THẮNG!
            </h2>
            <p className="text-sm text-gray-300">
              Tổng tài sản:{" "}
              <b className="text-emerald-300">
                {formatVNDFull(
                  calculatePlayerNetWorth(map, gameState, winner.id)
                )}
              </b>
            </p>
            {isHost && onResetToLobby && (
              <button
                onClick={onResetToLobby}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#7c4dff] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-purple-600/40 hover:bg-[#8d62ff] transition"
              >
                <RotateCcw className="h-4 w-4" /> Chơi ván mới
              </button>
            )}
          </div>
        ) : currentPlayer && gameState ? (
          /* 5. Bảng điều khiển lượt chơi + 2 Xúc xắc 3D + Đồng hồ 3 phút */
          <div className="relative z-20 flex flex-col items-center space-y-3.5 w-full max-w-md">
            {gameState.rules.vacationCash && (
              <div className="rounded-full border border-emerald-500/25 bg-emerald-950/35 px-3.5 py-1 text-xs font-semibold text-emerald-300">
                🏝️ Quỹ Nghỉ dưỡng: {formatVNDFull(gameState.vacationPot)}
              </div>
            )}

            {/* Người chơi hiện tại kèm hào quang sáng */}
            <div className="flex items-center gap-3">
              <PlayerAvatar color={currentPlayer.color} size="sm" glow />
              <div className="text-left">
                <div className="text-sm sm:text-base font-extrabold text-white">
                  {currentPlayer.name}
                </div>
                <div className="text-[11px] text-purple-300/80">
                  Đang đứng tại {standingTile?.name}
                </div>
              </div>
            </div>

            {/* 2 Viên xúc xắc 3D đặc biệt */}
            <div className="relative flex items-center justify-center gap-5 py-2">
              {isDoubleNow && (
                <div className="absolute -top-3 z-30 flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-0.5 text-[10px] font-black uppercase text-black shadow-lg animate-bounce">
                  <Sparkles className="h-3 w-3" /> ĐÔI! +1 LƯỢT
                </div>
              )}
              {displayedDice.map((val, idx) => (
                <SpecialDiceFace
                  key={idx}
                  index={idx}
                  value={val}
                  rolling={rollingAnim}
                  isDouble={isDoubleNow}
                />
              ))}
            </div>

            {/* Thanh đếm ngược giới hạn 3 phút */}
            {msRemaining !== null && !currentPlayer.isBot && (
              <div className="w-full max-w-[260px] space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1 text-gray-400">
                    <Clock className="h-3 w-3 text-purple-400" /> Thời gian lượt
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      msRemaining < 30_000
                        ? "text-rose-400 animate-pulse"
                        : "text-purple-200"
                    }`}
                  >
                    {formatCountdown(msRemaining)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    style={{ width: `${timerProgress}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      msRemaining < 30_000
                        ? "bg-rose-500"
                        : "bg-gradient-to-r from-purple-500 to-indigo-400"
                    }`}
                  />
                </div>
              </div>
            )}

            {/* Cụm nút hành động chính */}
            {!canControl ? (
              <div className="rounded-2xl border border-white/10 bg-white/5 px-5 py-2.5 text-xs text-gray-300">
                ⏳ Đang chờ <b className="text-white">{currentPlayer.name}</b> thao tác...
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {gameState.turnPhase === "roll" && (
                  <>
                    <button
                      onClick={handleRollClick}
                      className="flex items-center gap-2 rounded-2xl bg-[#7c4dff] px-6 py-3 text-sm font-extrabold text-white shadow-[0_8px_25px_rgba(124,77,255,0.45)] hover:bg-[#8d62ff] active:scale-95 transition"
                    >
                      <Dices className="h-4 w-4" /> Tung xúc xắc
                    </button>
                    {currentPlayer.inPrison &&
                      currentPlayer.money >= 5_000_000 && (
                        <button
                          onClick={onPayJail}
                          className="rounded-2xl bg-amber-400 px-4 py-3 text-xs font-extrabold text-black hover:bg-amber-300 transition"
                        >
                          Bảo lãnh 5 Tr
                        </button>
                      )}
                  </>
                )}

                {gameState.turnPhase === "action" && standingTile && (
                  <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#19132c]/90 px-4 py-3">
                    <p className="text-xs text-gray-300">
                      Mua <b className="text-white">{standingTile.name}</b> với giá{" "}
                      <b className="text-amber-300">
                        {formatVNDFull(standingTile.price || 0)}
                      </b>
                      ?
                    </p>
                    <div className="flex justify-center gap-2">
                      <button
                        onClick={onBuy}
                        disabled={
                          currentPlayer.money < (standingTile.price || 0)
                        }
                        className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-600/30 hover:bg-emerald-500 disabled:opacity-35 transition"
                      >
                        Mua ngay
                      </button>
                      <button
                        onClick={onSkip}
                        className="rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/20 transition"
                      >
                        {gameState.rules.auction ? "🔨 Đấu giá" : "Bỏ qua"}
                      </button>
                    </div>
                  </div>
                )}

                {gameState.turnPhase === "end" && (
                  <div className="space-y-2">
                    {currentPlayer.money < 0 ? (
                      <p className="rounded-xl bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-300">
                        ⚠️ Đang âm {formatVNDFull(currentPlayer.money)}! Hãy bán nhà/cầm cố hoặc phá sản.
                      </p>
                    ) : (
                      <button
                        onClick={onEndTurn}
                        className="rounded-2xl bg-[#7c4dff] px-7 py-3 text-sm font-extrabold text-white shadow-[0_8px_25px_rgba(124,77,255,0.4)] hover:bg-[#8d62ff] transition"
                      >
                        {gameState.rolledDouble && !currentPlayer.inPrison
                          ? "✨ Tung tiếp (Đổ đôi!)"
                          : "Kết thúc lượt →"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Nhật ký trận đấu rút gọn tinh tế */}
            <div className="w-full max-w-sm max-h-24 overflow-y-auto rounded-2xl border border-white/5 bg-black/30 px-3 py-2 text-left text-[11px] space-y-1">
              {gameState.logs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className={
                    log.tone === "good"
                      ? "text-emerald-300"
                      : log.tone === "bad"
                      ? "text-rose-300"
                      : log.tone === "special"
                      ? "text-purple-300 font-semibold"
                      : "text-gray-400"
                  }
                >
                  {log.text}
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* 6. Màn hình chờ khi đã vào ghế trong Lobby */
          <div className="relative z-20 space-y-2.5">
            <span className="inline-block rounded-full bg-purple-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-purple-300">
              {map.badge}
            </span>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              {map.name}
            </h2>
            <p className="mx-auto max-w-xs text-xs sm:text-sm text-gray-400">
              {map.description}
            </p>
            <p className="pt-2 text-xs text-purple-300/80">
              👆 Bấm vào bất kỳ địa danh nào trên bàn cờ để xem ảnh & giá thuê
            </p>
          </div>
        )}
      </div>

      {/* LỚP PHỦ CHỌN NHÂN VẬT TRƯỚC KHI VÀO BÀN (Mờ nền chuẩn ảnh 4) */}
      {preGameOverlay && (
        <div className="absolute inset-0 z-40 flex items-center justify-center rounded-2xl bg-[#110c1d]/75 p-4 backdrop-blur-md">
          {preGameOverlay}
        </div>
      )}
    </div>
  );
}
