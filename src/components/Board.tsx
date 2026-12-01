"use client";

import React, { useEffect, useRef, useState } from "react";
import { GameMap, GameState, LogEntry, Tile } from "@/types/game";
import { LobbyPlayer } from "@/types/room";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { sound } from "@/lib/sound";
import {
  TURN_LIMIT_MS,
  calculatePlayerNetWorth,
  groupHasAnyHouses,
  ownsFullGroup,
} from "@/engine/gameEngine";
import PlayerAvatar from "./PlayerAvatar";
import DicePair3D from "./Dice3D";
import {
  Check,
  Clock,
  Copy,
  Dices,
  Gavel,
  Home,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
} from "lucide-react";

interface BoardProps {
  map: GameMap;
  gameState: GameState | null;
  lobbyPlayers?: LobbyPlayer[];
  hostId?: string;
  roomId?: string;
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

function formatCountdown(msLeft: number): string {
  const totalSec = Math.max(0, Math.ceil(msLeft / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatLogPlainText(log: LogEntry): string {
  const actor = log.playerName ? `${log.playerName} ` : "";
  const target = log.targetName ? ` ${log.targetName}` : "";
  return `${actor}${log.text}${target}`.trim();
}

export default function Board({
  map,
  gameState,
  lobbyPlayers = [],
  hostId = "",
  roomId = "",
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
  const [diceSpinCount, setDiceSpinCount] = useState(0);
  const [diceRolling, setDiceRolling] = useState(false);
  const [animPositions, setAnimPositions] = useState<Record<string, number>>({});
  const [hoppingPlayerId, setHoppingPlayerId] = useState<string | null>(null);
  const [recentBuyTileId, setRecentBuyTileId] = useState<number | null>(null);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);

  const prevLogIdRef = useRef<string | null>(null);
  const prevMoveIdRef = useRef<string | null>(null);
  const prevPurchaseIdRef = useRef<string | null>(null);

  // Đồng hồ đếm ngược 3 phút
  useEffect(() => {
    const t0 = setTimeout(() => setNowMs(Date.now()), 0);
    if (!gameState || gameState.phase !== "playing" || !gameState.turnDeadline) {
      return () => clearTimeout(t0);
    }
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => {
      clearTimeout(t0);
      clearInterval(interval);
    };
  }, [gameState]);

  // Xoay 2 khối xúc xắc 3D mỗi khi có lần đổ mới
  const newestLogId = gameState?.logs?.[0]?.id || null;
  const lastEvent = gameState?.lastEvent || null;
  useEffect(() => {
    if (!newestLogId || newestLogId === prevLogIdRef.current) return;
    const isInitialMount = prevLogIdRef.current === null;
    prevLogIdRef.current = newestLogId;
    if (isInitialMount) return;

    if (lastEvent === "dice" || lastEvent === "double") {
      const startSpin = setTimeout(() => {
        setDiceSpinCount((c) => c + 1);
        setDiceRolling(true);
      }, 0);
      const stopSpin = setTimeout(() => {
        setDiceRolling(false);
      }, 680);
      return () => {
        clearTimeout(startSpin);
        clearTimeout(stopSpin);
      };
    }
  }, [newestLogId, lastEvent]);

  // Hiệu ứng Quân cờ nhảy từng ô một + Âm thanh bước nhảy "pốc" chuẩn video
  const lastMove = gameState?.lastMove || null;
  useEffect(() => {
    if (!lastMove || lastMove.id === prevMoveIdRef.current) return;
    const isFirstLoad = prevMoveIdRef.current === null;
    prevMoveIdRef.current = lastMove.id;
    if (isFirstLoad) return;

    const totalSteps = Math.abs(lastMove.steps);
    if (totalSteps <= 0) return;

    const dir = lastMove.steps >= 0 ? 1 : -1;
    const timers: ReturnType<typeof setTimeout>[] = [];

    // Giữ quân cờ ở ô xuất phát trong lúc 2 viên xúc xắc 3D đang lăn trên không (480ms)
    timers.push(
      setTimeout(() => {
        setAnimPositions((prev) => ({
          ...prev,
          [lastMove.playerId]: lastMove.from,
        }));
      }, 0)
    );

    const startDelay = 480;
    const stepMs = 105;

    for (let i = 1; i <= totalSteps; i++) {
      const t = setTimeout(() => {
        const pos = (lastMove.from + dir * i + 40) % 40;
        setHoppingPlayerId(lastMove.playerId);
        setAnimPositions((prev) => ({
          ...prev,
          [lastMove.playerId]: pos,
        }));
        sound.playStep(i);
        if (dir > 0 && pos === 0) {
          sound.play("pass_start");
        }
      }, startDelay + i * stepMs);
      timers.push(t);
    }

    const cleanupTimer = setTimeout(() => {
      setHoppingPlayerId(null);
      setAnimPositions((prev) => {
        const copy = { ...prev };
        delete copy[lastMove.playerId];
        return copy;
      });
    }, startDelay + (totalSteps + 1) * stepMs + 80);
    timers.push(cleanupTimer);

    return () => {
      timers.forEach((tm) => clearTimeout(tm));
    };
  }, [lastMove]);

  // Hiệu ứng Sóng nổ sáng đậm khi vừa mua đất
  const lastPurchased = gameState?.lastPurchased || null;
  useEffect(() => {
    if (!lastPurchased || lastPurchased.id === prevPurchaseIdRef.current) return;
    const isFirstLoad = prevPurchaseIdRef.current === null;
    prevPurchaseIdRef.current = lastPurchased.id;
    if (isFirstLoad) return;

    const tStart = setTimeout(() => setRecentBuyTileId(lastPurchased.tileId), 0);
    const tEnd = setTimeout(() => setRecentBuyTileId(null), 2400);
    return () => {
      clearTimeout(tStart);
      clearTimeout(tEnd);
    };
  }, [lastPurchased]);

  const handleRollClick = () => {
    if (diceRolling) return;
    sound.playClick();
    setDiceSpinCount((c) => c + 1);
    setDiceRolling(true);
    setTimeout(() => setDiceRolling(false), 680);
    onRoll?.();
  };

  const handleCopyAllLogs = () => {
    if (!gameState?.logs?.length) return;
    const text = gameState.logs.map(formatLogPlainText).join("\n");
    navigator.clipboard.writeText(text);
    setCopiedLogs(true);
    setTimeout(() => setCopiedLogs(false), 1800);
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

  const trueDice: [number, number] = gameState?.dice || [1, 1];
  const isDoubleNow =
    !diceRolling &&
    Boolean(gameState?.dice && gameState.dice[0] === gameState.dice[1]);

  const msRemaining =
    gameState?.turnDeadline && gameState.phase === "playing" && nowMs > 0
      ? Math.max(0, gameState.turnDeadline - nowMs)
      : null;
  const timerProgress =
    msRemaining !== null
      ? Math.min(100, Math.max(0, (msRemaining / TURN_LIMIT_MS) * 100))
      : 100;

  const hostLobbyPlayer =
    lobbyPlayers.find((p) => p.id === hostId) || lobbyPlayers[0] || null;

  return (
    <div
      className={`relative w-full ${
        expanded
          ? "h-[calc(100vh-12px)] max-w-[1380px]"
          : "aspect-square lg:aspect-auto lg:h-[calc(100vh-16px)] max-w-[1180px]"
      } min-h-[640px] rounded-2xl border border-white/10 bg-[#151024] p-1 shadow-[0_0_60px_rgba(0,0,0,0.8)] transition-all duration-300`}
      style={{
        display: "grid",
        gridTemplateColumns: "1.72fr repeat(9, 1fr) 1.72fr",
        gridTemplateRows: "1.72fr repeat(9, 1fr) 1.72fr",
        gap: "3px",
      }}
    >
      {/* Nút Phóng to / Thu nhỏ bàn cờ */}
      {onToggleExpand && (
        <button
          onClick={onToggleExpand}
          title={expanded ? "Thu gọn" : "Mở rộng bàn cờ cực đại"}
          className="absolute top-2 right-2 z-40 hidden lg:flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-purple-200 backdrop-blur hover:bg-purple-600 hover:text-white transition"
        >
          {expanded ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      {/* ==================== 40 Ô BÀN CỜ SÁT VIỀN KIỂU RICHUP.IO ==================== */}
      {map.tiles.map((tile) => {
        const { row, col, side } = getGridPosition(tile.id);
        const isSelected = selectedTile?.id === tile.id;
        const prop = gameState?.properties[tile.id];
        const owner = prop?.ownerId
          ? gameState?.players.find((p) => p.id === prop.ownerId)
          : null;
        const isJustBought = recentBuyTileId === tile.id;

        // Vị trí hiển thị quân cờ (ưu tiên vị trí nhảy từng ô khi đang di chuyển)
        const playersHere =
          gameState?.players.filter((p) => {
            if (p.bankrupt) return false;
            const visualPos =
              animPositions[p.id] !== undefined
                ? animPositions[p.id]
                : p.position;
            return visualPos === tile.id;
          }) ||
          // Ở màn hình chờ Lobby: hiện tất cả người chơi đang ngồi ghế tại ô BẮT ĐẦU (ô 0) giống hệt ảnh Richup.io!
          (!gameState && tile.id === 0 ? lobbyPlayers : []);

        const hasOuterBand = Boolean(tile.price || tile.taxAmount);
        const isHorizontalTile = side === "left" || side === "right";

        // Dải MÀU CHỦ SỞ HỮU TO ĐẬM (chiếm ~36% ô đất giống hệt Tel Aviv / Berlin trên Richup.io)
        const outerBandPosClass =
          side === "top"
            ? "top-0 inset-x-0 h-[34%]"
            : side === "bottom"
            ? "bottom-0 inset-x-0 h-[34%]"
            : side === "left"
            ? "left-0 inset-y-0 w-[34%]"
            : side === "right"
            ? "right-0 inset-y-0 w-[34%]"
            : "bottom-0 inset-x-0 h-[26%]";

        const bodyMarginClass = !hasOuterBand
          ? "inset-0"
          : side === "top"
          ? "top-[34%] bottom-0 inset-x-0"
          : side === "bottom"
          ? "top-0 bottom-[34%] inset-x-0"
          : side === "left"
          ? "left-[34%] right-0 inset-y-0"
          : side === "right"
          ? "left-0 right-[34%] inset-y-0"
          : "inset-0";

        return (
          <button
            key={tile.id}
            onClick={() => onSelectTile(tile)}
            style={{
              gridRow: row,
              gridColumn: col,
              borderColor: owner ? owner.color : undefined,
              boxShadow: owner
                ? isJustBought
                  ? `0 0 35px ${owner.color}, inset 0 0 0 2px ${owner.color}`
                  : `0 0 16px ${owner.color}75, inset 0 0 0 1.5px ${owner.color}`
                : undefined,
            }}
            className={`group relative overflow-visible rounded-lg border text-center select-none transition-all duration-300 ${
              isSelected
                ? "border-white ring-2 ring-purple-400 z-30 scale-[1.04]"
                : owner
                ? "z-10 hover:z-30 hover:scale-[1.03]"
                : "border-white/10 hover:border-purple-300/70 hover:z-20"
            } ${isJustBought ? "scale-110 z-30" : ""} bg-[#221b38] ${
              prop?.mortgaged ? "grayscale opacity-55" : ""
            }`}
          >
            {/* Sóng nổ sáng rực khi vừa chốt mua đất */}
            {isJustBought && owner && (
              <>
                <div
                  style={{ borderColor: owner.color }}
                  className="pointer-events-none absolute -inset-1 z-40 rounded-xl border-4 animate-purchase-ring"
                />
                <div
                  style={{ backgroundColor: owner.color }}
                  className="pointer-events-none absolute -top-6 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-black text-[#120d1d] shadow-xl animate-bounce"
                >
                  🏠 {owner.name}!
                </div>
              </>
            )}

            {/* 1. KHỐI MÀU ĐẶC TO ĐẬM BÊN NGOÀI (Giá tiền / Màu chủ sở hữu giống hệt Richup.io) */}
            {hasOuterBand && (
              <div
                style={{
                  backgroundColor: owner
                    ? owner.color
                    : tile.taxAmount
                    ? "rgba(136, 19, 55, 0.85)"
                    : "#2f284b",
                }}
                className={`absolute ${outerBandPosClass} z-20 flex items-center justify-center overflow-hidden rounded-[inherit] transition-colors duration-300`}
              >
                <span
                  className={`font-black leading-none tracking-tight ${
                    isHorizontalTile
                      ? "-rotate-90 whitespace-nowrap text-[9px] sm:text-[11px]"
                      : "text-[9px] sm:text-[11px]"
                  } ${
                    owner
                      ? "text-[#110c1d] drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]"
                      : tile.taxAmount
                      ? "text-rose-200"
                      : "text-gray-100"
                  }`}
                >
                  {prop && prop.houses > 0
                    ? prop.houses === 5
                      ? "🏨 KS"
                      : `🏠×${prop.houses}`
                    : tile.price
                    ? formatVNDShort(tile.price)
                    : `-${formatVNDShort(tile.taxAmount)}`}
                </span>
              </div>
            )}

            {/* 2. PHẦN THÂN Ô CỜ: ẢNH ĐỊA DANH SÁNG RÕ CỠ LỚN */}
            <div
              className={`absolute ${bodyMarginClass} overflow-hidden rounded-[inherit]`}
            >
              {tile.image && (
                <>
                  <img
                    src={tile.image}
                    alt={tile.name}
                    loading="lazy"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display =
                        "none";
                    }}
                    className="h-full w-full object-cover opacity-90 brightness-110 contrast-105 transition-transform duration-500 group-hover:scale-115"
                  />
                  {/* Phủ mờ rất nhẹ để ảnh luôn sáng to rõ nhưng chữ vẫn nổi bật */}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/25 to-black/75" />
                </>
              )}

              {/* Vệt màu bộ đất dọc mép trong */}
              {tile.color && (
                <div
                  style={{
                    backgroundColor: tile.color,
                    boxShadow: `0 0 10px ${tile.color}`,
                  }}
                  className={`absolute z-10 ${
                    side === "top"
                      ? "bottom-0 inset-x-0 h-1.5"
                      : side === "bottom"
                      ? "top-0 inset-x-0 h-1.5"
                      : side === "left"
                      ? "right-0 inset-y-0 w-1.5"
                      : "left-0 inset-y-0 w-1.5"
                  }`}
                />
              )}

              {/* Tên địa danh & Icon */}
              <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-1">
                {tile.icon && (side === "corner" || !tile.price) && (
                  <span
                    className={`drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
                      side === "corner"
                        ? "text-xl sm:text-3xl"
                        : "text-sm sm:text-lg"
                    }`}
                  >
                    {tile.icon}
                  </span>
                )}
                <span
                  className={`font-extrabold leading-tight text-white drop-shadow-[0_1.5px_3px_rgba(0,0,0,1)] ${
                    side === "corner"
                      ? "text-[10px] sm:text-xs"
                      : "text-[8.5px] sm:text-[10.5px]"
                  } line-clamp-2`}
                >
                  {tile.name}
                </span>
              </div>
            </div>

            {/* Huy hiệu tròn nhô vào mép trong bàn cờ (giống huy hiệu cờ tròn trên Richup.io) */}
            {tile.color && tile.image && (
              <div
                style={{
                  borderColor: tile.color,
                  boxShadow: `0 2px 8px rgba(0,0,0,0.7), 0 0 8px ${tile.color}88`,
                }}
                className={`pointer-events-none absolute z-20 hidden sm:block h-6 w-6 overflow-hidden rounded-full border-2 bg-[#1a1330] ${
                  side === "top"
                    ? "-bottom-2.5 left-1/2 -translate-x-1/2"
                    : side === "bottom"
                    ? "-top-2.5 left-1/2 -translate-x-1/2"
                    : side === "left"
                    ? "-right-2.5 top-1/2 -translate-y-1/2"
                    : "-left-2.5 top-1/2 -translate-y-1/2"
                }`}
              >
                <img
                  src={tile.image}
                  alt=""
                  className="h-full w-full object-cover brightness-115"
                />
              </div>
            )}

            {prop?.mortgaged && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 text-sm">
                🔒
              </div>
            )}

            {/* 3. QUÂN CỜ CÓ MẮT PHÁT SÁNG & NHẢY TỪNG BƯỚC */}
            {playersHere.length > 0 && (
              <div className="pointer-events-none absolute inset-0 z-30 flex flex-wrap items-center justify-center gap-0.5 p-0.5">
                {playersHere.map((p) => {
                  const isTurnHere = currentPlayer?.id === p.id;
                  const isHopping = hoppingPlayerId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={isHopping ? "animate-token-hop" : ""}
                    >
                      <PlayerAvatar
                        color={p.color}
                        size="sm"
                        glow={isTurnHere || !gameState}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </button>
        );
      })}

      {/* ==================== TRUNG TÂM BÀN CỜ (XÚC XẮC 3D + LỊCH SỬ COPY + ẢNH LỚN) ==================== */}
      <div
        style={{ gridRow: "2 / 11", gridColumn: "2 / 11" }}
        className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl bg-[#130e22] px-4 py-3 text-center"
      >
        {/* 1. Phiên ĐẤU GIÁ (Ảnh địa danh lớn) */}
        {gameState?.turnPhase === "auction" &&
        gameState.auction &&
        auctionTile ? (
          <div className="relative z-20 w-full max-w-md overflow-hidden rounded-3xl border border-amber-400/45 bg-[#1b1433] shadow-2xl">
            {auctionTile.image && (
              <div className="relative h-40 w-full">
                <img
                  src={auctionTile.image}
                  alt={auctionTile.name}
                  className="h-full w-full object-cover brightness-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1b1433] via-black/20 to-transparent" />
                <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-black uppercase text-black shadow">
                  <Gavel className="h-3.5 w-3.5" /> Đấu giá trực tiếp
                </div>
              </div>
            )}

            <div className="p-4 pt-2 space-y-3">
              <div>
                <h3 className="text-2xl font-black text-white">
                  {auctionTile.name}
                </h3>
                <p className="text-xs text-gray-400">
                  Giá niêm yết: {formatVNDFull(auctionTile.price || 0)}
                </p>
              </div>

              <div className="rounded-2xl bg-black/40 p-3 space-y-1">
                <div className="text-[11px] text-gray-400">Giá cao nhất</div>
                <div className="text-2xl font-black text-emerald-300">
                  {formatVNDFull(gameState.auction.currentBid)}
                </div>
                <div className="flex items-center justify-center gap-2 text-xs text-purple-200">
                  {highestBidder ? (
                    <>
                      <PlayerAvatar color={highestBidder.color} size="xs" glow />
                      <span>
                        Đang dẫn: <b>{highestBidder.name}</b>
                      </span>
                    </>
                  ) : (
                    "Chưa có người đặt giá"
                  )}
                </div>
              </div>

              {myPlayer && !myPlayer.bankrupt && !hasPassedAuction ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 5, 10].map((tr) => {
                      const inc = tr * 1_000_000;
                      const cantAfford =
                        myPlayer.money < gameState.auction!.currentBid + inc;
                      return (
                        <button
                          key={tr}
                          disabled={cantAfford}
                          onClick={() => onBid?.(inc)}
                          className="rounded-xl bg-emerald-600 py-2 text-xs font-extrabold text-white hover:bg-emerald-500 disabled:opacity-30 transition"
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
          /* 2. Thẻ CƠ HỘI / KHÍ VẬN với ẢNH LỚN SẮC NÉT */
          <div className="relative z-20 w-full max-w-sm overflow-hidden rounded-3xl border border-amber-400/50 bg-[#1d1536] shadow-[0_0_50px_rgba(251,191,36,0.28)]">
            {gameState.activeCard.image && (
              <div className="relative h-48 w-full">
                <img
                  src={gameState.activeCard.image}
                  alt={gameState.activeCard.title}
                  className="h-full w-full object-cover brightness-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1d1536] via-transparent to-black/20" />
                <span
                  className={`absolute top-3 left-3 rounded-full px-3.5 py-1 text-xs font-black uppercase tracking-wider shadow-lg ${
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
              <h3 className="text-xl font-black text-white">
                {gameState.activeCard.title}
              </h3>
              <p className="text-sm leading-relaxed text-gray-200">
                {gameState.activeCard.description}
              </p>
              {canControl ? (
                <button
                  onClick={onCloseCard}
                  className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-extrabold text-black hover:bg-amber-300 transition"
                >
                  Đã hiểu
                </button>
              ) : (
                <p className="text-xs text-amber-200/80">
                  ⏳ Đang chờ {currentPlayer?.name} xác nhận...
                </p>
              )}
            </div>
          </div>
        ) : selectedTile ? (
          /* 3. Sổ đỏ chi tiết ô đất với ẢNH ĐỊA DANH CỠ LỚN (h-48) */
          <div className="relative z-20 w-full max-w-sm overflow-hidden rounded-3xl border border-purple-400/40 bg-[#1b1530] shadow-2xl">
            <div className="relative h-48 w-full bg-[#241c40]">
              {selectedTile.image && (
                <img
                  src={selectedTile.image}
                  alt={selectedTile.name}
                  className="h-full w-full object-cover brightness-110"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#1b1530] via-black/15 to-transparent" />
              {selectedTile.color && (
                <div
                  className="absolute top-0 left-0 h-2.5 w-full"
                  style={{ backgroundColor: selectedTile.color }}
                />
              )}
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                <h3 className="text-2xl font-black text-white drop-shadow-lg">
                  {selectedTile.name}
                </h3>
                {selectedTile.price && (
                  <span className="rounded-xl bg-black/80 px-3 py-1 text-sm font-black text-amber-300">
                    {formatVNDShort(selectedTile.price)}
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 pt-2 space-y-2.5 text-xs">
              {selectedOwner && (
                <div
                  style={{
                    backgroundColor: `${selectedOwner.color}25`,
                    borderColor: selectedOwner.color,
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border py-1.5 text-white"
                >
                  <span className="text-gray-300">Sở hữu bởi:</span>
                  <PlayerAvatar color={selectedOwner.color} size="xs" glow />
                  <b className="text-sm">{selectedOwner.name}</b>
                </div>
              )}

              {selectedTile.rent && (
                <div className="space-y-1 text-gray-300">
                  <div className="flex justify-between">
                    <span>Tiền thuê đất trống</span>
                    <span className="font-bold text-white">
                      {formatVNDFull(selectedTile.rent[0])}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Khi xây 1 → 4 Nhà</span>
                    <span className="font-bold text-white">
                      {formatVNDShort(selectedTile.rent[1])} →{" "}
                      {formatVNDShort(selectedTile.rent[4])}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-300">
                    <span>Khách sạn 🏨</span>
                    <span className="font-extrabold">
                      {formatVNDFull(selectedTile.rent[5])}
                    </span>
                  </div>
                  {selectedTile.houseCost && (
                    <div className="flex justify-between border-t border-white/10 pt-1 text-purple-300">
                      <span>Giá xây mỗi cấp</span>
                      <span className="font-bold">
                        {formatVNDFull(selectedTile.houseCost)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {selectedTile.type === "airport" && (
                <div className="space-y-1 text-gray-300">
                  <div className="flex justify-between">
                    <span>Sở hữu 1 → 2 Sân bay</span>
                    <span className="font-bold text-white">2.5 Tr → 5 Tr</span>
                  </div>
                  <div className="flex justify-between text-emerald-300">
                    <span>Sở hữu 3 → 4 Sân bay</span>
                    <span className="font-extrabold">10 Tr → 20 Tr</span>
                  </div>
                </div>
              )}

              {selectedTile.type === "utility" && (
                <div className="space-y-1 text-gray-300">
                  <div className="flex justify-between">
                    <span>Sở hữu 1 Công ty</span>
                    <span className="font-bold text-white">400K × Xúc xắc</span>
                  </div>
                  <div className="flex justify-between text-emerald-300">
                    <span>Sở hữu đủ 2 Công ty</span>
                    <span className="font-extrabold">1 Tr × Xúc xắc</span>
                  </div>
                </div>
              )}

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
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                        >
                          + Xây nhà
                        </button>
                      )}
                    {selectedTile.type === "property" &&
                      selectedProp.houses > 0 && (
                        <button
                          onClick={() => onSellHouse?.(selectedTile.id)}
                          className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500"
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
                          className="rounded-xl bg-slate-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-600"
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
                Đóng thẻ
              </button>
            </div>
          </div>
        ) : winner && gameState ? (
          /* 4. Màn hình Chiến thắng */
          <div className="relative z-20 space-y-4">
            <div className="mx-auto flex justify-center">
              <PlayerAvatar color={winner.color} size="xl" glow />
            </div>
            <div className="text-4xl">🏆</div>
            <h2 className="text-3xl font-black text-amber-300">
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
          /* 5. TRUNG TÂM TRẬN ĐẤU CHUẨN VIDEO RICHUP.IO: XÚC XẮC 3D + NÚT HÀNH ĐỘNG + LỊCH SỬ AVATAR COPY ĐƯỢC */
          <div className="relative z-20 flex h-full w-full max-w-lg flex-col items-center justify-center space-y-3">
            {/* Quỹ Nghỉ dưỡng + Đồng hồ 3 phút gọn gàng phía trên */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {gameState.rules.vacationCash && gameState.vacationPot > 0 && (
                <span className="rounded-full border border-emerald-500/30 bg-emerald-950/40 px-3 py-0.5 text-[11px] font-bold text-emerald-300">
                  🏝️ Quỹ Nghỉ dưỡng: {formatVNDShort(gameState.vacationPot)}
                </span>
              )}
              {msRemaining !== null && !currentPlayer.isBot && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-mono font-bold ${
                    msRemaining < 30_000
                      ? "text-rose-400 animate-pulse"
                      : "text-purple-200"
                  }`}
                >
                  <Clock className="h-3 w-3 text-purple-400" />
                  {formatCountdown(msRemaining)}
                </span>
              )}
            </div>

            {/* CẶP XÚC XẮC KHỐI HỘP 3D THẬT 6 MẶT */}
            <div className="relative py-1">
              {isDoubleNow && (
                <div className="absolute -top-3 left-1/2 z-30 -translate-x-1/2 flex items-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-0.5 text-[10px] font-black uppercase text-black shadow-lg animate-bounce">
                  <Sparkles className="h-3 w-3" /> ĐÔI!
                </div>
              )}
              <DicePair3D
                dice={trueDice}
                spinCount={diceSpinCount}
                rolling={diceRolling}
                isDouble={isDoubleNow}
                sizePx={86}
                onClick={
                  canControl && gameState.turnPhase === "roll"
                    ? handleRollClick
                    : undefined
                }
              />
            </div>

            {/* Thanh tiến trình thời gian mảnh */}
            {msRemaining !== null && !currentPlayer.isBot && (
              <div className="h-1 w-44 overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${timerProgress}%` }}
                  className={`h-full transition-all duration-500 ${
                    msRemaining < 30_000 ? "bg-rose-500" : "bg-purple-500"
                  }`}
                />
              </div>
            )}

            {/* NÚT HÀNH ĐỘNG HOẶC DÒNG "X is playing..." GIỐNG HỆT VIDEO */}
            {!canControl ? (
              <div className="flex items-center justify-center gap-2 py-1 text-sm font-bold text-white">
                <PlayerAvatar color={currentPlayer.color} size="xs" glow />
                <span>{currentPlayer.name} đang chơi...</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
                {gameState.turnPhase === "roll" && (
                  <>
                    <button
                      onClick={handleRollClick}
                      className="flex items-center gap-2 rounded-xl bg-[#7c4dff] px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_8px_25px_rgba(124,77,255,0.5)] hover:bg-[#8d62ff] active:scale-95 transition"
                    >
                      <Dices className="h-4 w-4" /> Tung xúc xắc
                    </button>
                    {currentPlayer.inPrison &&
                      currentPlayer.money >= 5_000_000 && (
                        <button
                          onClick={() => {
                            sound.playClick();
                            onPayJail?.();
                          }}
                          className="rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-black hover:bg-amber-300 transition"
                        >
                          Trả 5 Tr ra tù
                        </button>
                      )}
                  </>
                )}

                {gameState.turnPhase === "action" && standingTile && (
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      onClick={() => {
                        sound.playClick();
                        onSkip?.();
                      }}
                      className="flex items-center gap-1.5 rounded-xl bg-[#6941e2] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-lg hover:bg-[#7c55f0] active:scale-95 transition"
                    >
                      {gameState.rules.auction ? (
                        <>
                          <Gavel className="h-4 w-4" /> Đấu giá
                        </>
                      ) : (
                        <>
                          <Check className="h-4 w-4" /> Kết thúc lượt
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => {
                        onBuy?.();
                      }}
                      disabled={
                        currentPlayer.money < (standingTile.price || 0)
                      }
                      className="flex items-center gap-1.5 rounded-xl bg-[#7c4dff] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-[0_8px_25px_rgba(124,77,255,0.5)] hover:bg-[#8d62ff] disabled:opacity-35 active:scale-95 transition"
                    >
                      <Home className="h-4 w-4" /> Mua với giá{" "}
                      {formatVNDShort(standingTile.price || 0)}
                    </button>
                  </div>
                )}

                {gameState.turnPhase === "end" && (
                  <div>
                    {currentPlayer.money < 0 ? (
                      <p className="rounded-xl bg-rose-950/70 px-3.5 py-2 text-xs font-bold text-rose-300">
                        ⚠️ Đang âm {formatVNDFull(currentPlayer.money)}! Hãy bán nhà/cầm cố hoặc phá sản.
                      </p>
                    ) : (
                      <button
                        onClick={() => {
                          sound.playClick();
                          onEndTurn?.();
                        }}
                        className="flex items-center gap-1.5 rounded-xl bg-[#7c4dff] px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_8px_25px_rgba(124,77,255,0.45)] hover:bg-[#8d62ff] active:scale-95 transition"
                      >
                        <Check className="h-4 w-4" />
                        {gameState.rolledDouble && !currentPlayer.inPrison
                          ? "Tung tiếp (Đổ đôi!)"
                          : "Kết thúc lượt"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* LỊCH SỬ CHƠI MỞ GIỮA BÀN CỜ DƯỚI XÚC XẮC + AVATAR NGƯỜI CHƠI + BÔI ĐEN COPY THOẢI MÁI */}
            <div className="relative w-full max-w-md pt-1 select-text cursor-text">
              <div className="mb-1 flex items-center justify-end pr-1">
                <button
                  type="button"
                  onClick={handleCopyAllLogs}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-semibold text-[#8c7fb0] hover:bg-white/5 hover:text-white transition select-none"
                >
                  {copiedLogs ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" /> Đã copy lịch sử
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy lịch sử
                    </>
                  )}
                </button>
              </div>

              <div className="max-h-40 sm:max-h-48 overflow-y-auto px-2 space-y-1.5 text-center text-xs">
                {gameState.logs.map((log, idx) => (
                  <div
                    key={log.id}
                    style={{
                      opacity: idx > 7 ? 0.5 : idx > 4 ? 0.75 : 1,
                    }}
                    className={`leading-relaxed transition-opacity ${
                      log.tone === "good"
                        ? "text-emerald-300"
                        : log.tone === "bad"
                        ? "text-rose-300"
                        : log.tone === "special"
                        ? "text-purple-200 font-semibold"
                        : "text-[#c4b8e3]"
                    }`}
                  >
                    {log.playerName && log.playerColor && (
                      <span className="mr-1.5 inline-flex items-center gap-1 align-middle font-bold text-white">
                        <PlayerAvatar
                          color={log.playerColor}
                          size="xs"
                          className="inline-flex scale-90"
                        />
                        <span>{log.playerName}</span>
                      </span>
                    )}
                    <span className="align-middle">{log.text}</span>
                    {log.targetName && log.targetColor && (
                      <span className="ml-1.5 inline-flex items-center gap-1 align-middle font-bold text-white">
                        <PlayerAvatar
                          color={log.targetColor}
                          size="xs"
                          className="inline-flex scale-90"
                        />
                        <span>{log.targetName}</span>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* 6. MÀN HÌNH CHỜ LOBBY GIỮA BÀN CỜ: 2 XÚC XẮC 3D LỚN + WAITING FOR HOST + DANH SÁCH JOIN COPY ĐƯỢC (CHUẨN ẢNH 1 RICHUP.IO) */
          <div className="relative z-20 flex flex-col items-center space-y-5 select-text">
            <DicePair3D dice={[1, 1]} spinCount={0} sizePx={92} />

            {hostLobbyPlayer ? (
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm sm:text-base text-gray-200">
                <span>Đang chờ</span>
                <span className="inline-flex items-center gap-1.5 font-extrabold text-white">
                  <PlayerAvatar color={hostLobbyPlayer.color} size="xs" glow />
                  {hostLobbyPlayer.name}
                </span>
                <span>bắt đầu ván đấu...</span>
              </div>
            ) : (
              <p className="text-sm text-gray-300">
                Bản đồ: <b className="text-white">{map.name}</b>
              </p>
            )}

            {lobbyPlayers.length > 0 && (
              <div className="space-y-1.5 text-xs text-[#b8acd8] cursor-text">
                {[...lobbyPlayers].reverse().map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-center gap-1.5"
                  >
                    <PlayerAvatar
                      color={p.color}
                      size="xs"
                      className="scale-90"
                    />
                    <b className="text-white">{p.name}</b>
                    <span>đã tham gia bàn chơi</span>
                  </div>
                ))}
                {roomId && (
                  <div className="pt-1 text-[11px] text-[#7c709e]">
                    Joined room #{roomId}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* LỚP PHỦ CHỌN NHÂN VẬT TRƯỚC KHI VÀO BÀN */}
      {preGameOverlay && (
        <div className="absolute inset-0 z-40 flex items-center justify-center rounded-2xl bg-[#110c1d]/78 p-4 backdrop-blur-md">
          {preGameOverlay}
        </div>
      )}
    </div>
  );
}
