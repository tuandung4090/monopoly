"use client";

import React, { useEffect, useRef, useState } from "react";
import { GameMap, GameState, LogEntry, Tile } from "@/types/game";
import { LobbyPlayer } from "@/types/room";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { sound } from "@/lib/sound";
import {
  JAIL_FINE,
  TURN_LIMIT_MS,
  calculatePlayerNetWorth,
  groupHasAnyHouses,
  ownsFullGroup,
} from "@/engine/gameEngine";
import PlayerAvatar from "./PlayerAvatar";
import DicePair3D, { BowlStage, DiceBowlArena } from "./Dice3D";
import {
  Check,
  Clock,
  Copy,
  Dices,
  Gavel,
  Home,
  KeyRound,
  Lock,
  Maximize2,
  Minimize2,
  Plane,
  RotateCcw,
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
  hoveredPlayerId?: string | null;
  onHoverPlayer?: (playerId: string | null) => void;
  onToggleExpand?: () => void;
  selectedTile: Tile | null;
  canControl?: boolean;
  preGameOverlay?: React.ReactNode;
  onSelectTile: (tile: Tile | null) => void;
  onRoll?: (manualBowl: boolean) => void;
  onRevealBowl?: () => void;
  onPayJail?: () => void;
  onUseJailCard?: () => void;
  onWaitJail?: () => void;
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

// Họa tiết RƯƠNG KHO BÁU VÀNG sắc nét chuẩn Richup.io cho ô & thẻ Khí Vận
function GoldenChestIcon({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Nắp rương vòm vàng nâu */}
      <path
        d="M8 26C8 16.5 16 11 32 11C48 11 56 16.5 56 26H8Z"
        fill="url(#chestLid)"
        stroke="#fbbf24"
        strokeWidth="2.8"
      />
      {/* Đai vàng trên nắp */}
      <rect x="20" y="11.5" width="5" height="14.5" rx="1" fill="#fde047" />
      <rect x="39" y="11.5" width="5" height="14.5" rx="1" fill="#fde047" />
      {/* Thân rương */}
      <rect
        x="8"
        y="26"
        width="48"
        height="27"
        rx="5"
        fill="url(#chestBody)"
        stroke="#f59e0b"
        strokeWidth="2.8"
      />
      {/* Đai vàng dọc thân */}
      <rect x="20" y="26" width="5" height="27" fill="#facc15" opacity="0.92" />
      <rect x="39" y="26" width="5" height="27" fill="#facc15" opacity="0.92" />
      {/* Đường viền ngang miệng rương */}
      <rect x="7" y="24.5" width="50" height="4.5" rx="2" fill="#fde047" />
      {/* Ổ khóa vàng ở tâm */}
      <rect
        x="26.5"
        y="22.5"
        width="11"
        height="13"
        rx="3"
        fill="#fef08a"
        stroke="#b45309"
        strokeWidth="2"
      />
      <circle cx="32" cy="28" r="2" fill="#78350f" />
      <path d="M31 29.5H33L33.6 33H30.4L31 29.5Z" fill="#78350f" />
      <defs>
        <linearGradient id="chestLid" x1="32" y1="11" x2="32" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d97706" />
          <stop offset="1" stopColor="#92400e" />
        </linearGradient>
        <linearGradient id="chestBody" x1="32" y1="26" x2="32" y2="53" gradientUnits="userSpaceOnUse">
          <stop stopColor="#b45309" />
          <stop offset="1" stopColor="#78350f" />
        </linearGradient>
      </defs>
    </svg>
  );
}

// Tự động chia đều 4 cạnh cho mọi kích thước bản đồ (40, 44, 48, 52, 56, 60 ô)
function getGridPosition(
  id: number,
  totalTiles: number
): {
  row: number;
  col: number;
  side: "top" | "right" | "bottom" | "left" | "corner";
} {
  const perSide = Math.max(2, Math.round(totalTiles / 4));
  const gridDim = perSide + 1;

  if (id === 0) return { row: 1, col: 1, side: "corner" };
  if (id > 0 && id < perSide) return { row: 1, col: id + 1, side: "top" };
  if (id === perSide) return { row: 1, col: gridDim, side: "corner" };
  if (id > perSide && id < 2 * perSide) {
    return { row: id - perSide + 1, col: gridDim, side: "right" };
  }
  if (id === 2 * perSide) return { row: gridDim, col: gridDim, side: "corner" };
  if (id > 2 * perSide && id < 3 * perSide) {
    return {
      row: gridDim,
      col: gridDim - (id - 2 * perSide),
      side: "bottom",
    };
  }
  if (id === 3 * perSide) return { row: gridDim, col: 1, side: "corner" };
  return {
    row: gridDim - (id - 3 * perSide),
    col: 1,
    side: "left",
  };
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
  hoveredPlayerId = null,
  onHoverPlayer,
  onToggleExpand,
  selectedTile,
  preGameOverlay,
  onSelectTile,
  onRoll,
  onRevealBowl,
  onPayJail,
  onUseJailCard,
  onWaitJail,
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
  const [bowlStage, setBowlStage] = useState<BowlStage>("open");
  const [justRevealed, setJustRevealed] = useState(false);
  const [autoOpenBowl, setAutoOpenBowl] = useState(true);
  const [animPositions, setAnimPositions] = useState<Record<string, number>>({});
  const [hoppingPlayerId, setHoppingPlayerId] = useState<string | null>(null);
  const [recentBuyTileId, setRecentBuyTileId] = useState<number | null>(null);
  const [copiedLogs, setCopiedLogs] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);

  const prevLogIdRef = useRef<string | null>(null);
  const prevMoveIdRef = useRef<string | null>(null);
  const prevPurchaseIdRef = useRef<string | null>(null);
  const prevTurnPhaseRef = useRef<string | null>(null);
  const localRollActiveRef = useRef(false);

  const totalTiles = map.tiles.length;
  const perSide = Math.max(2, Math.round(totalTiles / 4));
  const gridDim = perSide + 1;
  const middleCount = perSide - 1;
  const isDenseMap = totalTiles >= 52;

  // Khôi phục cài đặt Tự mở bát / Mở bát thủ công từ localStorage
  useEffect(() => {
    const saved = localStorage.getItem("ctp_auto_open_bowl");
    if (saved !== null) {
      const t = setTimeout(() => setAutoOpenBowl(saved === "1"), 0);
      return () => clearTimeout(t);
    }
  }, []);

  const handleToggleAutoOpen = () => {
    const next = !autoOpenBowl;
    setAutoOpenBowl(next);
    localStorage.setItem("ctp_auto_open_bowl", next ? "1" : "0");
    sound.playClick();
  };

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

  // Đồng bộ bát sứ khi tải lại trang giữa lúc đang chờ nặn bát hoặc khi người khác vừa mở bát xong
  const newestLogId = gameState?.logs?.[0]?.id || null;
  const lastEvent = gameState?.lastEvent || null;
  const turnPhase = gameState?.turnPhase || null;

  useEffect(() => {
    const prevPhase = prevTurnPhaseRef.current;
    prevTurnPhaseRef.current = turnPhase;

    if (
      prevPhase === null &&
      turnPhase === "squeeze" &&
      !localRollActiveRef.current
    ) {
      const t = setTimeout(() => setBowlStage("covered"), 0);
      return () => clearTimeout(t);
    }

    if (
      prevPhase === "squeeze" &&
      turnPhase &&
      turnPhase !== "squeeze" &&
      !localRollActiveRef.current
    ) {
      const t1 = setTimeout(() => {
        setBowlStage("sliding_open");
        sound.playBowlOpen(lastEvent === "double");
      }, 0);
      const t2 = setTimeout(() => {
        setBowlStage("open");
        setJustRevealed(true);
      }, 460);
      const t3 = setTimeout(() => setJustRevealed(false), 1350);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }
  }, [turnPhase, lastEvent]);

  // Hiệu ứng lộn nhào + úp bát sứ trắng khi Bot hoặc người chơi khác trong bàn tung xúc xắc
  useEffect(() => {
    if (!newestLogId || newestLogId === prevLogIdRef.current) return;
    const isInitialMount = prevLogIdRef.current === null;
    prevLogIdRef.current = newestLogId;
    if (isInitialMount || localRollActiveRef.current) return;

    if (lastEvent === "dice" || lastEvent === "double") {
      const timers: ReturnType<typeof setTimeout>[] = [];
      timers.push(
        setTimeout(() => {
          setDiceSpinCount((c) => c + 1);
          setJustRevealed(false);
          setBowlStage("tumbling");
          sound.playBowlShake();
        }, 0)
      );

      if (turnPhase === "squeeze") {
        timers.push(
          setTimeout(() => {
            sound.playBowlCover();
            setBowlStage("dropping");
          }, 760)
        );
        timers.push(setTimeout(() => setBowlStage("covered"), 980));
      } else {
        timers.push(
          setTimeout(() => {
            sound.playBowlCover();
            setBowlStage("dropping");
          }, 680)
        );
        timers.push(
          setTimeout(() => {
            setBowlStage("sliding_open");
            sound.playBowlOpen(lastEvent === "double");
          }, 920)
        );
        timers.push(
          setTimeout(() => {
            setBowlStage("open");
            setJustRevealed(true);
          }, 1360)
        );
        timers.push(setTimeout(() => setJustRevealed(false), 2200));
      }

      return () => timers.forEach((tm) => clearTimeout(tm));
    }
  }, [newestLogId, lastEvent, turnPhase]);

  // Hiệu ứng Quân cờ nhảy từng ô một (CHỈ bắt đầu nhảy sau khi bát sứ đã mở!)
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

    timers.push(
      setTimeout(() => {
        setAnimPositions((prev) => ({
          ...prev,
          [lastMove.playerId]: lastMove.from,
        }));
      }, 0)
    );

    // Nếu người chơi tự mở bát trên máy mình thì bát đã mở sẵn -> nhảy ngay sau 200ms; nếu xem Bot/người khác tung tự động -> đợi bát sứ trượt mở xong (1180ms) rồi mới nhảy!
    const startDelay = localRollActiveRef.current ? 220 : 1180;
    const stepMs = 100;

    for (let i = 1; i <= totalSteps; i++) {
      const t = setTimeout(() => {
        const pos = (lastMove.from + dir * i + totalTiles) % totalTiles;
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
  }, [lastMove, totalTiles]);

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

  // Trình tự chuẩn 100% theo video: (1) Xúc xắc đỏ xoay lộn nhào tốc độ cao ~1s -> (2) Bát sứ trắng hoa văn vàng chụp xuống -> (3) Kéo trượt mở bát (hoặc tự mở) -> (4) Quân cờ mới nhảy!
  const handleRollClick = () => {
    if (bowlStage !== "open") return;
    const useManualSqueeze = !autoOpenBowl;
    localRollActiveRef.current = true;
    setJustRevealed(false);
    setDiceSpinCount((c) => c + 1);
    setBowlStage("tumbling");
    sound.playBowlShake();

    if (useManualSqueeze) {
      // Sinh sẵn kết quả dưới lòng đĩa (trong lúc lộn nhào mặt hiển thị đang đảo ngẫu nhiên nên không bị lộ!)
      onRoll?.(true);
      setTimeout(() => {
        sound.playBowlCover();
        setBowlStage("dropping");
      }, 1020);
      setTimeout(() => {
        setBowlStage("covered");
        localRollActiveRef.current = false;
      }, 1240);
    } else {
      setTimeout(() => {
        sound.playBowlCover();
        setBowlStage("dropping");
      }, 1020);
      setTimeout(() => {
        setBowlStage("covered");
      }, 1240);
      setTimeout(() => {
        setBowlStage("sliding_open");
        sound.playBowlOpen(false);
        onRoll?.(false);
      }, 1600);
      setTimeout(() => {
        setBowlStage("open");
        setJustRevealed(true);
      }, 2060);
      setTimeout(() => {
        setJustRevealed(false);
        localRollActiveRef.current = false;
      }, 2900);
    }
  };

  const handleManualOpenComplete = () => {
    localRollActiveRef.current = true;
    const doubleHit = Boolean(
      gameState?.dice && gameState.dice[0] === gameState.dice[1]
    );
    sound.playBowlOpen(doubleHit);
    setBowlStage("open");
    setJustRevealed(true);
    onRevealBowl?.();
    setTimeout(() => {
      setJustRevealed(false);
      localRollActiveRef.current = false;
    }, 950);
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
    bowlStage === "open" &&
    gameState?.turnPhase !== "squeeze" &&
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

  const totalAirportsOnMap = map.tiles.filter((t) => t.type === "airport").length;
  const totalUtilitiesOnMap = map.tiles.filter((t) => t.type === "utility").length;
  const cornerRatio = isDenseMap ? "1.65fr" : "1.76fr";

  return (
    <div
      className={`relative w-full ${
        expanded
          ? "h-[calc(100vh-6px)] max-w-[1620px]"
          : "aspect-square lg:aspect-auto lg:h-[calc(100vh-8px)] max-w-[1380px]"
      } min-h-[680px] rounded-2xl border border-white/12 bg-[#151024] p-1 shadow-[0_0_65px_rgba(0,0,0,0.85)] transition-all duration-300`}
      style={{
        display: "grid",
        gridTemplateColumns: `${cornerRatio} repeat(${middleCount}, minmax(0, 1fr)) ${cornerRatio}`,
        gridTemplateRows: `${cornerRatio} repeat(${middleCount}, minmax(0, 1fr)) ${cornerRatio}`,
        gap: isDenseMap ? "2px" : "3px",
      }}
    >
      {/* Nút Phóng to / Thu nhỏ bàn cờ */}
      {onToggleExpand && (
        <button
          onClick={onToggleExpand}
          title={expanded ? "Thu gọn" : "Mở rộng bàn cờ cực đại"}
          className="absolute top-2 right-2 z-40 hidden lg:flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-black/65 text-purple-200 backdrop-blur hover:bg-purple-600 hover:text-white transition"
        >
          {expanded ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      {/* ==================== CÁC Ô BÀN CỜ TỰ ĐỘNG CHIA LƯỚI (40 → 60 Ô) ==================== */}
      {map.tiles.map((tile) => {
        const { row, col, side } = getGridPosition(tile.id, totalTiles);
        const isSelected = selectedTile?.id === tile.id;
        const prop = gameState?.properties[tile.id];
        const owner = prop?.ownerId
          ? gameState?.players.find((p) => p.id === prop.ownerId)
          : null;
        const isJustBought = recentBuyTileId === tile.id;

        // HIỆU ỨNG DI CHUỘT VÀO AVATAR NGƯỜI CHƠI: Chỉ những nhà người đó mua mới sáng rực lên, còn lại tối mờ đi!
        const isSpotlightMatch = Boolean(
          hoveredPlayerId && owner && owner.id === hoveredPlayerId
        );
        const isDimmedBySpotlight = Boolean(
          hoveredPlayerId && (!owner || owner.id !== hoveredPlayerId)
        );

        const playersHere =
          gameState?.players.filter((p) => {
            if (p.bankrupt) return false;
            const visualPos =
              animPositions[p.id] !== undefined
                ? animPositions[p.id]
                : p.position;
            return visualPos === tile.id;
          }) || (!gameState && tile.id === 0 ? lobbyPlayers : []);

        // ==================== Ô NHÀ TÙ CHIA ĐÔI: NỬA THĂM TÙ & NỬA VÀO TÙ (GIỐNG RICHUP.IO) ====================
        if (tile.type === "prison") {
          const jailedHere = gameState
            ? gameState.players.filter((p) => {
                if (p.bankrupt) return false;
                const visualPos =
                  animPositions[p.id] !== undefined
                    ? animPositions[p.id]
                    : p.position;
                return visualPos === tile.id && p.inPrison;
              })
            : [];
          const visitingHere = gameState
            ? gameState.players.filter((p) => {
                if (p.bankrupt) return false;
                const visualPos =
                  animPositions[p.id] !== undefined
                    ? animPositions[p.id]
                    : p.position;
                return visualPos === tile.id && !p.inPrison;
              })
            : [];

          return (
            <button
              key={tile.id}
              onClick={() => onSelectTile(tile)}
              style={{ gridRow: row, gridColumn: col }}
              className={`group relative overflow-hidden rounded-lg border text-center select-none transition-all duration-300 bg-[#1f1934] ${
                isSelected
                  ? "border-white ring-2 ring-purple-400 z-30 scale-[1.03]"
                  : "border-white/15 hover:border-purple-300/70"
              } ${isDimmedBySpotlight ? "opacity-25 saturate-50" : ""}`}
            >
              {/* NỬA NGOÀI (Chữ L góc trên-phải): KHU THĂM TÙ */}
              <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#2a2246] to-[#1b1530] p-1">
                <span className="w-full text-center text-[8px] sm:text-[9.5px] font-extrabold uppercase tracking-wider text-sky-200/90">
                  Thăm tù
                </span>
                {/* Quân cờ đang chỉ đi ngang Thăm Tù */}
                {visitingHere.length > 0 && (
                  <div className="pointer-events-none absolute top-3.5 right-0.5 z-30 flex flex-col items-center gap-0.5">
                    {visitingHere.map((p) => (
                      <div
                        key={p.id}
                        className={
                          hoppingPlayerId === p.id ? "animate-token-hop" : ""
                        }
                      >
                        <PlayerAvatar
                          color={p.color}
                          size="xs"
                          glow={currentPlayer?.id === p.id}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* NỬA TRONG (Ô song sắt góc dưới-trái): KHU GIAM GIỮ VÀO TÙ */}
              <div
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(90deg, rgba(226,232,240,0.34) 0px, rgba(226,232,240,0.34) 2.5px, transparent 2.5px, transparent 9px)",
                }}
                className="absolute bottom-0.5 left-0.5 h-[68%] w-[70%] overflow-hidden rounded-md border-2 border-amber-500/70 bg-orange-950/85 flex flex-col items-center justify-end pb-0.5 shadow-inner"
              >
                <Lock className="absolute top-1 left-1 h-2.5 w-2.5 text-amber-300/80" />
                {/* Quân cờ đang BỊ NHỐT TRONG TÙ */}
                {jailedHere.length > 0 && (
                  <div className="pointer-events-none relative z-20 flex flex-wrap items-center justify-center gap-0.5 p-0.5">
                    {jailedHere.map((p) => (
                      <div key={p.id} className="relative">
                        <PlayerAvatar
                          color={p.color}
                          size="xs"
                          glow={currentPlayer?.id === p.id}
                        />
                        <span className="absolute -bottom-1 -right-1 rounded bg-rose-600 px-0.5 text-[7px] font-black text-white">
                          {p.prisonTurns}/3
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <span className="relative z-10 rounded bg-black/70 px-1 text-[7.5px] sm:text-[8.5px] font-black uppercase text-amber-300">
                  Vào tù
                </span>
              </div>
            </button>
          );
        }

        const hasOuterBand = Boolean(tile.price || tile.taxAmount);
        const isHorizontalTile = side === "left" || side === "right";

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

        // VỆT MÀU BỘ ĐẤT DÀY ĐẬM RÕ RÀNG HƠN HẲN ("thêm màu đất to to thêm tí")
        const colorBarSizeClass =
          side === "top"
            ? isDenseMap
              ? "bottom-0 inset-x-0 h-2.5"
              : "bottom-0 inset-x-0 h-3.5"
            : side === "bottom"
            ? isDenseMap
              ? "top-0 inset-x-0 h-2.5"
              : "top-0 inset-x-0 h-3.5"
            : side === "left"
            ? isDenseMap
              ? "right-0 inset-y-0 w-2.5"
              : "right-0 inset-y-0 w-3.5"
            : isDenseMap
            ? "left-0 inset-y-0 w-2.5"
            : "left-0 inset-y-0 w-3.5";

        return (
          <button
            key={tile.id}
            onClick={() => onSelectTile(tile)}
            style={{
              gridRow: row,
              gridColumn: col,
              borderColor: isSpotlightMatch
                ? "#ffffff"
                : owner
                ? owner.color
                : undefined,
              boxShadow: isSpotlightMatch && owner
                ? `0 0 32px ${owner.color}, 0 0 12px #ffffff, inset 0 0 0 2.5px #ffffff`
                : owner
                ? isJustBought
                  ? `0 0 35px ${owner.color}, inset 0 0 0 2px ${owner.color}`
                  : `0 0 16px ${owner.color}80, inset 0 0 0 1.5px ${owner.color}`
                : undefined,
            }}
            className={`group relative overflow-visible rounded-lg border text-center select-none transition-all duration-250 ${
              isSpotlightMatch
                ? "z-40 scale-[1.08] brightness-125"
                : isDimmedBySpotlight
                ? "opacity-20 saturate-50 scale-[0.98]"
                : isSelected
                ? "border-white ring-2 ring-purple-400 z-30 scale-[1.04]"
                : owner
                ? "z-10 hover:z-30 hover:scale-[1.03]"
                : "border-white/10 hover:border-purple-300/70 hover:z-20"
            } ${isJustBought ? "scale-110 z-30" : ""} bg-[#221b38] ${
              prop?.mortgaged ? "grayscale opacity-55" : ""
            }`}
          >
            {/* Sóng nổ sáng rực khi vừa mua đất */}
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

            {/* 1. KHỐI MÀU ĐẶC CHỦ SỞ HỮU / GIÁ TIỀN BÊN NGOÀI */}
            {hasOuterBand && (
              <div
                style={{
                  backgroundColor: owner
                    ? owner.color
                    : tile.taxAmount
                    ? "rgba(136, 19, 55, 0.88)"
                    : "#2f284b",
                }}
                className={`absolute ${outerBandPosClass} z-20 flex items-center justify-center overflow-hidden rounded-[inherit] transition-colors duration-300`}
              >
                <span
                  className={`font-black leading-none tracking-tight ${
                    isHorizontalTile
                      ? `-rotate-90 whitespace-nowrap ${
                          isDenseMap
                            ? "text-[8px] sm:text-[9.5px]"
                            : "text-[9px] sm:text-[11px]"
                        }`
                      : isDenseMap
                      ? "text-[8px] sm:text-[9.5px]"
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

            {/* 2. PHẦN THÂN Ô CỜ */}
            <div
              className={`absolute ${bodyMarginClass} overflow-hidden rounded-[inherit]`}
            >
              {/* SÂN BAY: HIỂN THỊ ICON MÁY BAY RÕ RÀNG CHUẨN RICHUP.IO */}
              {tile.type === "airport" ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2a2349] via-[#211b3a] to-[#17122b] px-0.5">
                  <Plane
                    className={`${
                      isDenseMap
                        ? "h-4 w-4 sm:h-5 sm:w-5"
                        : "h-5 w-5 sm:h-7 sm:w-7"
                    } text-sky-300 drop-shadow-[0_2px_8px_rgba(56,189,248,0.65)] transition-transform duration-300 group-hover:scale-115 group-hover:-translate-y-0.5`}
                  />
                  <span
                    className={`mt-0.5 font-extrabold leading-tight text-white line-clamp-2 ${
                      isDenseMap
                        ? "text-[7.5px] sm:text-[9px]"
                        : "text-[8.5px] sm:text-[10px]"
                    }`}
                  >
                    {tile.name}
                  </span>
                </div>
              ) : tile.type === "treasure" ? (
                /* KHÍ VẬN: ĐỔI THÀNH HÌNH CÁI RƯƠNG KHO BÁU VÀNG SẮC NÉT */
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#352315] via-[#26192c] to-[#191229] px-0.5">
                  <GoldenChestIcon
                    className={`${
                      isDenseMap
                        ? "h-6 w-6 sm:h-7 sm:w-7"
                        : "h-7 w-7 sm:h-9 sm:w-9"
                    } drop-shadow-[0_3px_10px_rgba(251,191,36,0.55)] transition-transform duration-300 group-hover:scale-115`}
                  />
                  <span
                    className={`font-extrabold leading-tight text-amber-200 ${
                      isDenseMap
                        ? "text-[7.5px] sm:text-[9px]"
                        : "text-[8.5px] sm:text-[10px]"
                    }`}
                  >
                    {tile.name}
                  </span>
                </div>
              ) : (
                /* Ô ĐẤT ĐỊA DANH & Ô CHỨC NĂNG KHÁC */
                <>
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
                        className="h-full w-full object-cover opacity-92 brightness-110 contrast-105 transition-transform duration-500 group-hover:scale-115"
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/25 to-black/75" />
                    </>
                  )}

                  {/* DẢI MÀU BỘ ĐẤT DÀY RÕ ("thêm màu đất to to thêm tí") */}
                  {tile.color && (
                    <div
                      style={{
                        backgroundColor: tile.color,
                        boxShadow: `0 0 14px ${tile.color}, inset 0 1px 1px rgba(255,255,255,0.45)`,
                      }}
                      className={`absolute z-10 ${colorBarSizeClass}`}
                    />
                  )}

                  <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-0.5">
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
                          ? "text-[9.5px] sm:text-xs"
                          : isDenseMap
                          ? "text-[7.5px] sm:text-[9.5px]"
                          : "text-[8.5px] sm:text-[10.5px]"
                      } line-clamp-2`}
                    >
                      {tile.name}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Huy hiệu tròn viền màu bộ đất TO ĐẬM nhô vào mép trong bàn cờ */}
            {tile.color && tile.image && (
              <div
                style={{
                  borderColor: tile.color,
                  boxShadow: `0 2px 8px rgba(0,0,0,0.8), 0 0 10px ${tile.color}`,
                }}
                className={`pointer-events-none absolute z-20 hidden sm:block ${
                  isDenseMap ? "h-5 w-5 border-2" : "h-7 w-7 border-[3px]"
                } overflow-hidden rounded-full bg-[#1a1330] ${
                  side === "top"
                    ? "-bottom-3 left-1/2 -translate-x-1/2"
                    : side === "bottom"
                    ? "-top-3 left-1/2 -translate-x-1/2"
                    : side === "left"
                    ? "-right-3 top-1/2 -translate-y-1/2"
                    : "-left-3 top-1/2 -translate-y-1/2"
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

            {/* 3. QUÂN CỜ TRÊN BÀN CỜ (Có thể di chuột vào quân cờ để rọi sáng nhà của người đó!) */}
            {playersHere.length > 0 && (
              <div className="pointer-events-none absolute inset-0 z-30 flex flex-wrap items-center justify-center gap-0.5 p-0.5">
                {playersHere.map((p) => {
                  const isTurnHere = currentPlayer?.id === p.id;
                  const isHopping = hoppingPlayerId === p.id;
                  return (
                    <div
                      key={p.id}
                      onMouseEnter={() => onHoverPlayer?.(p.id)}
                      onMouseLeave={() => onHoverPlayer?.(null)}
                      className={`pointer-events-auto ${
                        isHopping ? "animate-token-hop" : ""
                      }`}
                    >
                      <PlayerAvatar
                        color={p.color}
                        size={isDenseMap ? "xs" : "sm"}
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

      {/* ==================== TRUNG TÂM BÀN CỜ ==================== */}
      <div
        style={{
          gridRow: `2 / ${gridDim}`,
          gridColumn: `2 / ${gridDim}`,
        }}
        className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl bg-[#130e22] px-3 py-2.5 text-center"
      >
        {/* 1. Phiên ĐẤU GIÁ */}
        {gameState?.turnPhase === "auction" &&
        gameState.auction &&
        auctionTile ? (
          <div className="relative z-20 w-full max-w-md overflow-hidden rounded-3xl border border-amber-400/45 bg-[#1b1433] shadow-2xl">
            <div className="relative flex h-36 w-full items-center justify-center bg-[#231a42]">
              {auctionTile.type === "airport" ? (
                <Plane className="h-16 w-16 text-sky-300" />
              ) : (
                auctionTile.image && (
                  <img
                    src={auctionTile.image}
                    alt={auctionTile.name}
                    className="h-full w-full object-cover brightness-110"
                  />
                )
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#1b1433] via-black/20 to-transparent" />
              <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-black uppercase text-black shadow">
                <Gavel className="h-3.5 w-3.5" /> Đấu giá trực tiếp
              </div>
            </div>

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
          /* 2. Thẻ CƠ HỘI / RƯƠNG KHÍ VẬN */
          <div className="relative z-20 w-full max-w-sm overflow-hidden rounded-3xl border border-amber-400/50 bg-[#1d1536] shadow-[0_0_50px_rgba(251,191,36,0.28)]">
            <div className="relative flex h-44 w-full items-center justify-center bg-[#251a44]">
              {gameState.activeCard.deck === "treasure" ? (
                <div className="flex flex-col items-center justify-center">
                  <GoldenChestIcon className="h-24 w-24 drop-shadow-[0_6px_20px_rgba(251,191,36,0.6)]" />
                </div>
              ) : (
                gameState.activeCard.image && (
                  <img
                    src={gameState.activeCard.image}
                    alt={gameState.activeCard.title}
                    className="h-full w-full object-cover brightness-110"
                  />
                )
              )}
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
                  : "🧰 Rương Khí Vận"}
              </span>
            </div>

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
          /* 3. SỔ ĐỎ CHI TIẾT Ô ĐẤT: GHI RÕ TỪNG NHÀ BAO NHIÊU TIỀN PHẠT KHI NÂNG CẤP! */
          <div className="relative z-20 w-full max-w-sm overflow-hidden rounded-3xl border border-purple-400/45 bg-[#1b1530] shadow-2xl">
            <div className="relative flex h-40 w-full items-center justify-center bg-[#241c40]">
              {selectedTile.type === "airport" ? (
                <Plane className="h-20 w-20 text-sky-300 drop-shadow-[0_4px_20px_rgba(56,189,248,0.6)]" />
              ) : selectedTile.type === "treasure" ? (
                <GoldenChestIcon className="h-24 w-24" />
              ) : (
                selectedTile.image && (
                  <img
                    src={selectedTile.image}
                    alt={selectedTile.name}
                    className="h-full w-full object-cover brightness-110"
                  />
                )
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#1b1530] via-black/15 to-transparent" />
              {selectedTile.color && (
                <div
                  className="absolute top-0 left-0 h-3.5 w-full shadow-md"
                  style={{ backgroundColor: selectedTile.color }}
                />
              )}
              <div className="absolute bottom-2.5 left-4 right-4 flex items-end justify-between">
                <h3 className="text-xl font-black text-white drop-shadow-lg">
                  {selectedTile.name}
                </h3>
                {selectedTile.price && (
                  <span className="rounded-xl bg-black/85 px-3 py-1 text-xs font-black text-amber-300">
                    {formatVNDShort(selectedTile.price)}
                  </span>
                )}
              </div>
            </div>

            <div className="p-4 pt-2 space-y-2 text-xs">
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

              {/* BẢNG CHI TIẾT TỪNG CẤP NHÀ BAO NHIÊU TIỀN PHẠT */}
              {selectedTile.rent && (
                <div className="rounded-2xl border border-white/10 bg-[#140f25] p-2.5 space-y-1 text-gray-300">
                  {[
                    {
                      houses: 0,
                      label: "Tiền thuê đất trống",
                      amount: selectedTile.rent[0],
                    },
                    {
                      houses: 1,
                      label: "Khi xây 1 Nhà 🏠",
                      amount: selectedTile.rent[1],
                    },
                    {
                      houses: 2,
                      label: "Khi xây 2 Nhà 🏠🏠",
                      amount: selectedTile.rent[2],
                    },
                    {
                      houses: 3,
                      label: "Khi xây 3 Nhà 🏠🏠🏠",
                      amount: selectedTile.rent[3],
                    },
                    {
                      houses: 4,
                      label: "Khi xây 4 Nhà 🏠🏠🏠🏠",
                      amount: selectedTile.rent[4],
                    },
                    {
                      houses: 5,
                      label: "Khách sạn 🏨 (Tối đa)",
                      amount: selectedTile.rent[5],
                    },
                  ].map((tier) => {
                    const isCurrentTier =
                      Boolean(selectedProp?.ownerId) &&
                      (selectedProp?.houses || 0) === tier.houses;
                    return (
                      <div
                        key={tier.houses}
                        className={`flex items-center justify-between rounded-lg px-2 py-0.5 ${
                          isCurrentTier
                            ? "bg-purple-500/25 font-extrabold text-amber-300 ring-1 ring-purple-400/50"
                            : tier.houses === 5
                            ? "text-emerald-300 font-bold"
                            : ""
                        }`}
                      >
                        <span>
                          {tier.label}
                          {isCurrentTier ? " (Hiện tại)" : ""}
                        </span>
                        <span className="font-extrabold text-white">
                          {formatVNDFull(tier.amount)}
                        </span>
                      </div>
                    );
                  })}

                  {gameState?.rules.x2FullSet && (
                    <div className="flex justify-between px-2 pt-0.5 text-[11px] text-sky-300">
                      <span>Đủ bộ màu (chưa xây nhà, x2)</span>
                      <span className="font-bold">
                        {formatVNDFull(selectedTile.rent[0] * 2)}
                      </span>
                    </div>
                  )}

                  {selectedTile.houseCost && (
                    <div className="flex justify-between border-t border-white/10 px-2 pt-1.5 text-purple-300">
                      <span>Giá xây / nâng cấp mỗi cấp</span>
                      <span className="font-extrabold">
                        {formatVNDFull(selectedTile.houseCost)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {selectedTile.type === "airport" && (
                <div className="rounded-2xl border border-white/10 bg-[#140f25] p-2.5 space-y-1 text-gray-300">
                  {[
                    { c: 1, v: "2.500.000 ₫" },
                    { c: 2, v: "5.000.000 ₫" },
                    { c: 3, v: "10.000.000 ₫" },
                    { c: 4, v: "20.000.000 ₫" },
                    ...(totalAirportsOnMap >= 5
                      ? [{ c: 5, v: "30.000.000 ₫" }]
                      : []),
                    ...(totalAirportsOnMap >= 6
                      ? [{ c: 6, v: "40.000.000 ₫" }]
                      : []),
                  ].map((r) => (
                    <div key={r.c} className="flex justify-between px-1">
                      <span>Sở hữu {r.c} Sân bay ✈️</span>
                      <span className="font-bold text-white">{r.v}</span>
                    </div>
                  ))}
                </div>
              )}

              {selectedTile.type === "utility" && (
                <div className="rounded-2xl border border-white/10 bg-[#140f25] p-2.5 space-y-1 text-gray-300">
                  <div className="flex justify-between px-1">
                    <span>Sở hữu 1 Công ty</span>
                    <span className="font-bold text-white">400.000 ₫ × Tổng nút</span>
                  </div>
                  <div className="flex justify-between px-1 text-emerald-300">
                    <span>Sở hữu 2 Công ty</span>
                    <span className="font-extrabold">1.000.000 ₫ × Tổng nút</span>
                  </div>
                  {totalUtilitiesOnMap >= 3 && (
                    <div className="flex justify-between px-1 text-amber-300">
                      <span>Sở hữu 3+ Công ty</span>
                      <span className="font-extrabold">1.8 Tr – 2.8 Tr × Tổng nút</span>
                    </div>
                  )}
                </div>
              )}

              {selectedTile.type === "prison" && (
                <div className="rounded-xl bg-white/5 p-2.5 text-[11px] text-gray-300 space-y-1 text-left">
                  <p>• <b>Thăm tù:</b> Đi ngang qua bình thường, không mất gì.</p>
                  <p>• <b>Vào tù:</b> Muốn ra sớm phải nộp <b>5.000.000 ₫</b> (hoặc dùng <b>Vé Ra Tù</b> từ Khí Vận). Hết 3 lượt bắt buộc nộp <b>5.000.000 ₫</b>.</p>
                </div>
              )}

              {selectedTile.type === "vacation" && (
                <div className="rounded-xl bg-white/5 p-2.5 text-[11px] text-gray-300 space-y-1 text-left">
                  <p>• Hũ thưởng hiện tại: <b className="text-emerald-300">{formatVNDFull(gameState?.vacationPot || 0)}</b></p>
                  <p>• Vào Trạm Nghỉ Dưỡng sẽ nhận toàn bộ hũ tiền, tự hủy hành động (không được xây nhà), nghỉ 1 lượt kế tiếp và tự chuyển lượt!</p>
                </div>
              )}

              {gameState &&
                canControl &&
                selectedProp &&
                selectedProp.ownerId === myId && (
                  <div className="flex flex-wrap justify-center gap-1.5 border-t border-white/10 pt-2">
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
          /* 5. TRUNG TÂM TRẬN ĐẤU: ĐĨA + BÁT ÚP XÚC XẮC 3D ("XIN MỜI NẶN") + NÚT HÀNH ĐỘNG + LỊCH SỬ COPY */
          <div className="relative z-20 flex h-full w-full max-w-lg flex-col items-center justify-center space-y-2">
            {/* Quỹ Nghỉ dưỡng + Đồng hồ 3 phút */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full border border-emerald-500/35 bg-emerald-950/45 px-3 py-0.5 text-[11px] font-bold text-emerald-300">
                🏝️ Hũ Nghỉ dưỡng: {formatVNDShort(gameState.vacationPot)}
              </span>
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

            {/* ĐĨA ĐEN VIỀN HOA VĂN VÀNG + XÚC XẮC ĐỎ PHA LÊ + BÁT SỨ TRẮNG NGÀ CHUẨN VIDEO */}
            <DiceBowlArena
              dice={trueDice}
              spinCount={diceSpinCount}
              bowlStage={bowlStage}
              canSqueeze={canControl}
              rollerName={currentPlayer.name}
              isDouble={isDoubleNow}
              justRevealed={justRevealed}
              autoOpenBowl={autoOpenBowl}
              onToggleAutoOpen={handleToggleAutoOpen}
              onRollClick={
                canControl &&
                gameState.turnPhase === "roll" &&
                bowlStage === "open" &&
                !currentPlayer.inPrison
                  ? handleRollClick
                  : undefined
              }
              onManualOpenComplete={handleManualOpenComplete}
            />

            {/* Thanh thời gian mảnh */}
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

            {/* CÁC NÚT HÀNH ĐỘNG */}
            {!canControl ? (
              <div className="flex items-center justify-center gap-2 py-0.5 text-sm font-bold text-white">
                <PlayerAvatar color={currentPlayer.color} size="xs" glow />
                <span>{currentPlayer.name} đang chơi...</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                {gameState.turnPhase === "roll" && !currentPlayer.inPrison && (
                  <button
                    disabled={bowlStage !== "open"}
                    onClick={handleRollClick}
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#dc2626] via-[#ef4444] to-[#b91c1c] px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_8px_25px_rgba(220,38,38,0.45)] hover:brightness-110 disabled:opacity-45 active:scale-95 transition"
                  >
                    <Dices className="h-4 w-4" />
                    {bowlStage !== "open"
                      ? "Đang lắc xúc xắc..."
                      : autoOpenBowl
                      ? "Tung xúc xắc"
                      : "Tung & Úp bát (Để nặn)"}
                  </button>
                )}

                {/* ĐANG Ở TRONG TÙ: Trả 5 Tr / Dùng Vé Ra Tù Khí Vận / Hoặc Chờ hết 3 lượt bắt buộc trả 5 Tr */}
                {gameState.turnPhase === "roll" && currentPlayer.inPrison && (
                  <div className="flex flex-col items-center space-y-2 rounded-2xl border border-amber-400/30 bg-[#1f1636] px-4 py-2.5">
                    <div className="text-xs font-bold text-amber-200">
                      ⛓️ Bạn đang bị giam ở Nhà Tù (Lượt{" "}
                      {currentPlayer.prisonTurns + 1}/3)
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {(currentPlayer.jailFreeCards || 0) > 0 && (
                        <button
                          onClick={() => {
                            sound.playClick();
                            onUseJailCard?.();
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black text-[#120d1d] shadow hover:bg-emerald-400 transition"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Dùng Vé Ra Tù (
                          {currentPlayer.jailFreeCards})
                        </button>
                      )}
                      <button
                        disabled={currentPlayer.money < JAIL_FINE}
                        onClick={() => {
                          sound.playClick();
                          onPayJail?.();
                        }}
                        className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-black hover:bg-amber-300 disabled:opacity-40 transition"
                      >
                        Trả 5 Tr ra tù ngay
                      </button>
                      <button
                        onClick={() => {
                          sound.playClick();
                          onWaitJail?.();
                        }}
                        className="rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-gray-200 hover:bg-white/20 transition"
                      >
                        {currentPlayer.prisonTurns >= 2
                          ? "Đủ 3 lượt → Bắt buộc nộp 5 Tr"
                          : `Chờ trong tù (${currentPlayer.prisonTurns + 1}/3)`}
                      </button>
                    </div>
                  </div>
                )}

                {gameState.turnPhase === "action" && standingTile && (
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      onClick={() => {
                        sound.playClick();
                        onSkip?.();
                      }}
                      className="flex items-center gap-1.5 rounded-xl bg-[#6941e2] px-5 py-2 text-xs sm:text-sm font-extrabold text-white shadow-lg hover:bg-[#7c55f0] active:scale-95 transition"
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
                      onClick={() => onBuy?.()}
                      disabled={
                        currentPlayer.money < (standingTile.price || 0)
                      }
                      className="flex items-center gap-1.5 rounded-xl bg-[#7c4dff] px-5 py-2 text-xs sm:text-sm font-extrabold text-white shadow-[0_8px_25px_rgba(124,77,255,0.5)] hover:bg-[#8d62ff] disabled:opacity-35 active:scale-95 transition"
                    >
                      <Home className="h-4 w-4" /> Mua{" "}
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
                        className="flex items-center gap-1.5 rounded-xl bg-[#7c4dff] px-6 py-2 text-sm font-extrabold text-white shadow-[0_8px_25px_rgba(124,77,255,0.45)] hover:bg-[#8d62ff] active:scale-95 transition"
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

            {/* LỊCH SỬ CHƠI GIỮA BÀN CỜ DƯỚI BÁT XÚC XẮC + BÔI ĐEN COPY */}
            <div className="relative w-full max-w-md pt-0.5 select-text cursor-text">
              <div className="mb-0.5 flex items-center justify-end pr-1">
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

              <div className="max-h-32 sm:max-h-36 overflow-y-auto px-2 space-y-1 text-center text-xs">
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
          /* 6. MÀN HÌNH CHỜ LOBBY GIỮA BÀN CỜ */
          <div className="relative z-20 flex flex-col items-center space-y-4 select-text">
            <DicePair3D dice={[1, 1]} spinCount={0} sizePx={86} />

            <div className="rounded-full border border-purple-400/30 bg-purple-950/35 px-3.5 py-1 text-xs font-bold text-purple-200">
              🗺️ {map.name} • {map.tiles.length} Ô
            </div>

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
