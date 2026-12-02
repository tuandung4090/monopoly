"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  GameMap,
  GameState,
  LastDefeatNotice,
  LastFullSetInfo,
  LastLandedInfo,
  TaiXiuChoice,
  Tile,
} from "@/types/game";
import { LobbyPlayer } from "@/types/room";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { sound } from "@/lib/sound";
import {
  EXACT_START_BONUS,
  JAIL_FINE,
  PASS_START_BONUS,
  TURN_LIMIT_MS,
  calculatePlayerNetWorth,
  getMatchActiveDurationSec,
  getPauseVoteStats,
  groupHasAnyHouses,
  ownsFullGroup,
} from "@/engine/gameEngine";
import PlayerAvatar from "./PlayerAvatar";
import DicePair3D, { BowlStage, DiceBowlArena, DiceSkin } from "./Dice3D";
import TaiXiuDuelArena from "./TaiXiuDuelArena";
import {
  Check,
  ChevronsRight,
  Clock,
  Crown,
  Dices,
  Droplets,
  Footprints,
  Gavel,
  Gem,
  HelpCircle,
  KeyRound,
  Lock,
  Palmtree,
  Pause,
  Percent,
  Plane,
  Play,
  RadioTower,
  RotateCcw,
  Ship,
  Siren,
  Sparkles,
  Sun,
  TrainFront,
  Trophy,
  Zap,
} from "lucide-react";

// Icon Ngôi Nhà đặc sắc nét (thay cho chữ "Nhà x1")
export function HouseSolidIcon({
  className = "h-3.5 w-3.5",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 3.2L2.8 11.1c-.5.4-.2 1.2.5 1.2H5v7.5c0 .7.5 1.2 1.2 1.2h4.1v-5.2h3.4V21h4.1c.7 0 1.2-.5 1.2-1.2v-7.5h1.7c.7 0 1-.8.5-1.2L12 3.2z" />
    </svg>
  );
}

// Icon Khách Sạn đặc sắc nét (thay cho chữ "Khách sạn / KS 5★")
export function HotelSolidIcon({
  className = "h-4 w-4",
}: {
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M5 3c-.6 0-1 .4-1 1v16H2.5v2h19v-2H20V4c0-.6-.4-1-1-1H5zm3 3h2.5v2.5H8V6zm5.5 0H16v2.5h-2.5V6zM8 10.5h2.5V13H8v-2.5zm5.5 0H16V13h-2.5v-2.5zM10.2 16h3.6v4h-3.6v-4z" />
    </svg>
  );
}

// Icon Vector Rương Kho Báu Vàng đồng bộ phong cách Sân bay
export function GoldenChestIcon({
  className = "h-8 w-8",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <path
        d="M8 26C8 16.5 16 11 32 11C48 11 56 16.5 56 26H8Z"
        fill="url(#chestLid)"
        stroke="#fbbf24"
        strokeWidth="2.8"
      />
      <rect x="20" y="11.5" width="5" height="14.5" rx="1" fill="#fde047" />
      <rect x="39" y="11.5" width="5" height="14.5" rx="1" fill="#fde047" />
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
      <rect
        x="20"
        y="26"
        width="5"
        height="27"
        fill="#facc15"
        opacity="0.92"
      />
      <rect
        x="39"
        y="26"
        width="5"
        height="27"
        fill="#facc15"
        opacity="0.92"
      />
      <rect x="7" y="24.5" width="50" height="4.5" rx="2" fill="#fde047" />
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
        <linearGradient
          id="chestLid"
          x1="32"
          y1="11"
          x2="32"
          y2="26"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#d97706" />
          <stop offset="1" stopColor="#92400e" />
        </linearGradient>
        <linearGradient
          id="chestBody"
          x1="32"
          y1="26"
          x2="32"
          y2="53"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#b45309" />
          <stop offset="1" stopColor="#78350f" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function UtilityVectorIcon({
  name,
  className = "h-6 w-6",
}: {
  name: string;
  className?: string;
}) {
  if (name.includes("nước") || name.includes("SAWACO")) {
    return (
      <Droplets
        className={`${className} text-cyan-300 drop-shadow-[0_2px_10px_rgba(34,211,238,0.75)]`}
      />
    );
  }
  if (name.includes("Đường sắt")) {
    return (
      <TrainFront
        className={`${className} text-sky-300 drop-shadow-[0_2px_10px_rgba(56,189,248,0.75)]`}
      />
    );
  }
  if (name.includes("Cảng")) {
    return (
      <Ship
        className={`${className} text-teal-300 drop-shadow-[0_2px_10px_rgba(45,212,191,0.75)]`}
      />
    );
  }
  if (name.includes("Viễn thông")) {
    return (
      <RadioTower
        className={`${className} text-purple-300 drop-shadow-[0_2px_10px_rgba(192,132,252,0.75)]`}
      />
    );
  }
  if (name.includes("Mặt trời")) {
    return (
      <Sun
        className={`${className} text-amber-300 drop-shadow-[0_2px_10px_rgba(251,191,36,0.8)]`}
      />
    );
  }
  return (
    <Zap
      className={`${className} text-amber-300 drop-shadow-[0_2px_10px_rgba(250,204,21,0.8)]`}
    />
  );
}

interface BoardProps {
  map: GameMap;
  gameState: GameState | null;
  lobbyPlayers?: LobbyPlayer[];
  hostId?: string;
  roomId?: string;
  myId?: string;
  isHost?: boolean;
  expanded?: boolean;
  boardScale?: number;
  boardOffsetY?: number;
  diceSkin?: DiceSkin;
  remoteBowlDrag?: { x: number; y: number } | null;
  onDragBowlMove?: (offset: { x: number; y: number } | null) => void;
  remoteDuelBowlDrag?: { x: number; y: number } | null;
  onDragDuelBowl?: (offset: { x: number; y: number } | null) => void;
  hoveredPlayerId?: string | null;
  spotlightTileId?: number | null;
  onHoverPlayer?: (playerId: string | null) => void;
  selectedTile: Tile | null;
  canControl?: boolean;
  preGameOverlay?: React.ReactNode;
  onSelectTile: (tile: Tile | null) => void;
  onRoll?: (manualBowl: boolean) => void;
  onRevealBowl?: () => void;
  onMovementComplete?: () => void;
  onPayJail?: () => void;
  onUseJailCard?: () => void;
  onWaitJail?: () => void;
  onBuy?: () => void;
  onSkip?: () => void;
  onEndTurn?: () => void;
  onCloseCard?: () => void;
  onBid?: (increment: number) => void;
  onPassAuction?: () => void;
  onSelectDuelTarget?: (dealerId: string) => void;
  onSubmitDuelChoice?: (choice: TaiXiuChoice) => void;
  onRevealDuelBowl?: () => void;
  onCloseDuel?: () => void;
  onBuildHouse?: (tileId: number) => void;
  onSellHouse?: (tileId: number) => void;
  onSellProperty?: (tileId: number) => void;
  onToggleMortgage?: (tileId: number) => void;
  onOpenTrade?: () => void;
  onTogglePause?: () => void;
  onResetToLobby?: () => void;
}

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

function formatSummaryDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h} giờ ${String(m).padStart(2, "0")} phút ${String(s).padStart(2, "0")} giây`;
  }
  return `${m} phút ${String(s).padStart(2, "0")} giây`;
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
  boardScale = 1,
  boardOffsetY = 0,
  diceSkin = "ivory",
  remoteBowlDrag = null,
  onDragBowlMove,
  remoteDuelBowlDrag = null,
  onDragDuelBowl,
  hoveredPlayerId = null,
  spotlightTileId = null,
  onHoverPlayer,
  selectedTile,
  preGameOverlay,
  onSelectTile,
  onRoll,
  onRevealBowl,
  onMovementComplete,
  onPayJail,
  onUseJailCard,
  onWaitJail,
  onBuy,
  onSkip,
  onEndTurn,
  onCloseCard,
  onBid,
  onPassAuction,
  onSelectDuelTarget,
  onSubmitDuelChoice,
  onRevealDuelBowl,
  onCloseDuel,
  onBuildHouse,
  onSellHouse,
  onSellProperty,
  onToggleMortgage,
  onOpenTrade,
  onTogglePause,
  onResetToLobby,
  canControl = true,
}: BoardProps) {
  const [diceSpinCount, setDiceSpinCount] = useState(0);
  const [bowlStage, setBowlStage] = useState<BowlStage>("open");
  const [justRevealed, setJustRevealed] = useState(false);
  const [autoOpenBowl, setAutoOpenBowl] = useState(true);
  const [animPositions, setAnimPositions] = useState<Record<string, number>>(
    {}
  );
  const [hoppingPlayerId, setHoppingPlayerId] = useState<string | null>(null);
  const [recentBuyTileId, setRecentBuyTileId] = useState<number | null>(null);
  const [recentLanded, setRecentLanded] = useState<LastLandedInfo | null>(null);
  const [celebratingSet, setCelebratingSet] = useState<LastFullSetInfo | null>(
    null
  );
  const [defeatBanner, setDefeatBanner] = useState<LastDefeatNotice | null>(
    null
  );
  const [nowMs, setNowMs] = useState<number>(0);

  // KHỞI TẠO "__ready__" ĐỂ LƯỢT ĐỔ XÚC XẮC ĐẦU TIÊN KHÔNG BAO GIỜ BỊ BỎ QUA HOẠT ẢNH CHẠY QUÂN!
  const prevMoveIdRef = useRef<string>(gameState?.lastMove?.id || "__ready__");
  const prevLandedIdRef = useRef<string>(
    gameState?.lastLanded?.id || "__ready__"
  );
  const prevPurchaseIdRef = useRef<string>(
    gameState?.lastPurchased?.id || "__ready__"
  );
  const prevFullSetIdRef = useRef<string>(
    gameState?.lastFullSet?.id || "__ready__"
  );
  const prevDefeatIdRef = useRef<string>(
    gameState?.lastDefeat?.id || "__ready__"
  );
  const prevTurnPhaseRef = useRef<string | null>(null);
  const localRollActiveRef = useRef(false);
  const onMovementCompleteRef = useRef(onMovementComplete);

  useEffect(() => {
    onMovementCompleteRef.current = onMovementComplete;
  }, [onMovementComplete]);

  const totalTiles = map.tiles.length;
  const perSide = Math.max(2, Math.round(totalTiles / 4));
  const gridDim = perSide + 1;
  const middleCount = perSide - 1;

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

  const lastEvent = gameState?.lastEvent || null;
  const turnPhase = gameState?.turnPhase || null;

  // Quản lý timer độc lập bằng Ref (tránh bị cleanup giữa chừng khi Firebase cập nhật object mới khiến hiệu ứng bị dính mãi không tắt!)
  const bowlTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const buyClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const landedClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fullSetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const defeatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearBowlTimers = () => {
    bowlTimersRef.current.forEach((tm) => clearTimeout(tm));
    bowlTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearBowlTimers();
      if (buyClearTimerRef.current) clearTimeout(buyClearTimerRef.current);
      if (landedClearTimerRef.current) clearTimeout(landedClearTimerRef.current);
      if (fullSetTimerRef.current) clearTimeout(fullSetTimerRef.current);
      if (defeatTimerRef.current) clearTimeout(defeatTimerRef.current);
    };
  }, []);

  // Chống kẹt bát cục bộ: mỗi khi sang lượt mới ở pha "roll", đảm bảo bát luôn mở sẵn sàng!
  useEffect(() => {
    if (turnPhase === "roll" && !localRollActiveRef.current) {
      clearBowlTimers();
      const t = setTimeout(() => {
        setBowlStage("open");
      }, 0);
      return () => clearTimeout(t);
    }
  }, [turnPhase, gameState?.currentPlayerIndex]);

  useEffect(() => {
    const prevPhase = prevTurnPhaseRef.current;
    prevTurnPhaseRef.current = turnPhase;

    if (
      prevPhase === null &&
      turnPhase === "squeeze" &&
      !localRollActiveRef.current
    ) {
      const t = setTimeout(() => setBowlStage("covered"), 0);
      bowlTimersRef.current.push(t);
      return;
    }

    if (
      prevPhase !== null &&
      prevPhase !== "squeeze" &&
      turnPhase === "squeeze" &&
      !localRollActiveRef.current
    ) {
      clearBowlTimers();
      bowlTimersRef.current.push(
        setTimeout(() => {
          setDiceSpinCount((c) => c + 1);
          setJustRevealed(false);
          setBowlStage("tumbling");
          sound.playBowlShake();
        }, 0),
        setTimeout(() => {
          sound.playBowlCover();
          setBowlStage("dropping");
        }, 760),
        setTimeout(() => setBowlStage("covered"), 980)
      );
      return;
    }

    if (
      prevPhase === "squeeze" &&
      turnPhase &&
      turnPhase !== "squeeze" &&
      !localRollActiveRef.current
    ) {
      clearBowlTimers();
      bowlTimersRef.current.push(
        setTimeout(() => {
          setBowlStage("sliding_open");
          sound.playBowlOpen(lastEvent === "double");
        }, 0),
        setTimeout(() => {
          setBowlStage("open");
          setJustRevealed(true);
        }, 460),
        setTimeout(() => setJustRevealed(false), 1350)
      );
      return;
    }

    if (
      prevPhase === "roll" &&
      (turnPhase === "moving" || (turnPhase === "end" && lastEvent === "dice")) &&
      !localRollActiveRef.current
    ) {
      clearBowlTimers();
      bowlTimersRef.current.push(
        setTimeout(() => {
          setDiceSpinCount((c) => c + 1);
          setJustRevealed(false);
          setBowlStage("tumbling");
          sound.playBowlShake();
        }, 0),
        setTimeout(() => {
          sound.playBowlCover();
          setBowlStage("dropping");
        }, 620),
        setTimeout(() => {
          setBowlStage("sliding_open");
          sound.playBowlOpen(lastEvent === "double");
        }, 840),
        setTimeout(() => {
          setBowlStage("open");
          setJustRevealed(true);
        }, 1260),
        setTimeout(() => setJustRevealed(false), 2050)
      );
    }
  }, [turnPhase, lastEvent]);

  useEffect(() => {
    if (turnPhase !== "moving") {
      const t = setTimeout(() => {
        setHoppingPlayerId(null);
        setAnimPositions({});
      }, 60);
      return () => clearTimeout(t);
    }
  }, [turnPhase]);

  // HIỆU ỨNG QUÂN CỜ NHẢY TỪNG Ô
  const lastMove = gameState?.lastMove || null;
  useEffect(() => {
    if (!lastMove) return;
    if (lastMove.id === prevMoveIdRef.current) {
      if (turnPhase === "moving") {
        const rescue = setTimeout(() => {
          onMovementCompleteRef.current?.();
        }, 650);
        return () => clearTimeout(rescue);
      }
      return;
    }
    prevMoveIdRef.current = lastMove.id;

    // Ngay khi bất kỳ người chơi nào bắt đầu di chuyển sang ô khác -> tắt ngay hiệu ứng đáp/mua cũ để không bao giờ gây nhầm lẫn!
    if (buyClearTimerRef.current) {
      clearTimeout(buyClearTimerRef.current);
      buyClearTimerRef.current = null;
    }
    if (landedClearTimerRef.current) {
      clearTimeout(landedClearTimerRef.current);
      landedClearTimerRef.current = null;
    }
    setTimeout(() => {
      setRecentBuyTileId(null);
      setRecentLanded(null);
    }, 0);

    const totalSteps = Math.abs(lastMove.steps);
    if (totalSteps <= 0) {
      const immediate = setTimeout(() => {
        onMovementCompleteRef.current?.();
      }, 100);
      return () => clearTimeout(immediate);
    }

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

    const startDelay = localRollActiveRef.current ? 180 : 1180;
    const stepMs = 102;

    for (let i = 1; i <= totalSteps; i++) {
      const t = setTimeout(() => {
        const isFinalStep = i === totalSteps;
        const pos = isFinalStep
          ? lastMove.to
          : (lastMove.from + dir * i + totalTiles) % totalTiles;
        setHoppingPlayerId(lastMove.playerId);
        setAnimPositions((prev) => ({
          ...prev,
          [lastMove.playerId]: pos,
        }));
        sound.playStep(i);
      }, startDelay + i * stepMs);
      timers.push(t);
    }

    const finishTimer = setTimeout(() => {
      setHoppingPlayerId(null);
      localRollActiveRef.current = false;
      onMovementCompleteRef.current?.();
    }, startDelay + totalSteps * stepMs + 85);
    timers.push(finishTimer);

    return () => {
      timers.forEach((tm) => clearTimeout(tm));
    };
  }, [lastMove, totalTiles, turnPhase]);

  // Cũng tự xóa hiệu ứng mua/đáp ô ngay khi chuyển sang lượt người tiếp theo!
  const currentTurnIdx = gameState?.currentPlayerIndex ?? -1;
  useEffect(() => {
    const t = setTimeout(() => {
      setRecentBuyTileId(null);
      setRecentLanded(null);
    }, 0);
    return () => clearTimeout(t);
  }, [currentTurnIdx]);

  // HIỆU ỨNG VÒNG SÁNG + TÊN NGƯỜI CHƠI MỖI KHI DI CHUYỂN ĐÁP XUỐNG BẤT KỲ Ô NÀO (tự tắt gọn sau 2.3 giây!)
  const lastLandedId = gameState?.lastLanded?.id || "";
  useEffect(() => {
    const info = gameState?.lastLanded;
    if (!lastLandedId || !info || lastLandedId === prevLandedIdRef.current) {
      return;
    }
    prevLandedIdRef.current = lastLandedId;

    if (landedClearTimerRef.current) clearTimeout(landedClearTimerRef.current);
    const snap = structuredClone(info);
    setTimeout(() => setRecentLanded(snap), 0);
    landedClearTimerRef.current = setTimeout(() => {
      setRecentLanded(null);
      landedClearTimerRef.current = null;
    }, 2300);
  }, [lastLandedId, gameState?.lastLanded]);

  // Sóng sáng khi vừa mua đất: tự tắt gọn sau 1.8 giây (không bao giờ bị kẹt tại chỗ!)
  const lastPurchasedId = gameState?.lastPurchased?.id || "";
  const lastPurchasedTileId = gameState?.lastPurchased?.tileId ?? null;
  useEffect(() => {
    if (
      !lastPurchasedId ||
      lastPurchasedTileId === null ||
      lastPurchasedId === prevPurchaseIdRef.current
    ) {
      return;
    }
    prevPurchaseIdRef.current = lastPurchasedId;

    if (buyClearTimerRef.current) clearTimeout(buyClearTimerRef.current);
    setTimeout(() => setRecentBuyTileId(lastPurchasedTileId), 0);
    buyClearTimerRef.current = setTimeout(() => {
      setRecentBuyTileId(null);
      buyClearTimerRef.current = null;
    }, 1800);
  }, [lastPurchasedId, lastPurchasedTileId]);

  // HIỆU ỨNG ĐỦ BỘ ĐẤT CÙNG MÀU: Hiện đúng 5 GIÂY (5000ms) rồi tự tắt trả bàn cờ về bình thường!
  const lastFullSetId = gameState?.lastFullSet?.id || "";
  useEffect(() => {
    const info = gameState?.lastFullSet;
    if (!lastFullSetId || !info || lastFullSetId === prevFullSetIdRef.current) {
      return;
    }
    prevFullSetIdRef.current = lastFullSetId;

    sound.play("win");
    if (fullSetTimerRef.current) clearTimeout(fullSetTimerRef.current);
    const snapshot = structuredClone(info);
    setTimeout(() => setCelebratingSet(snapshot), 0);
    fullSetTimerRef.current = setTimeout(() => {
      setCelebratingSet(null);
      fullSetTimerRef.current = null;
    }, 5000);
  }, [lastFullSetId, gameState?.lastFullSet]);

  // Thông báo khi bấm "Tôi là thằng thất bại" -> hiện 5 giây rồi tự tắt!
  const lastDefeatId = gameState?.lastDefeat?.id || "";
  useEffect(() => {
    const info = gameState?.lastDefeat;
    if (!lastDefeatId || !info || lastDefeatId === prevDefeatIdRef.current) {
      return;
    }
    prevDefeatIdRef.current = lastDefeatId;

    if (defeatTimerRef.current) clearTimeout(defeatTimerRef.current);
    const snapshot = structuredClone(info);
    setTimeout(() => setDefeatBanner(snapshot), 0);
    defeatTimerRef.current = setTimeout(() => {
      setDefeatBanner(null);
      defeatTimerRef.current = null;
    }, 5000);
  }, [lastDefeatId, gameState?.lastDefeat]);

  const handleRollClick = () => {
    if (bowlStage !== "open") return;
    const useManualSqueeze = !autoOpenBowl;
    localRollActiveRef.current = true;
    setJustRevealed(false);
    setDiceSpinCount((c) => c + 1);
    setBowlStage("tumbling");
    sound.playBowlShake();

    if (useManualSqueeze) {
      onRoll?.(true);
      setTimeout(() => {
        sound.playBowlCover();
        setBowlStage("dropping");
      }, 980);
      setTimeout(() => {
        setBowlStage("covered");
        localRollActiveRef.current = false;
      }, 1200);
    } else {
      setTimeout(() => {
        sound.playBowlCover();
        setBowlStage("dropping");
      }, 960);
      setTimeout(() => {
        setBowlStage("covered");
      }, 1180);
      setTimeout(() => {
        setBowlStage("sliding_open");
        sound.playBowlOpen(false);
        onRoll?.(false);
      }, 1500);
      setTimeout(() => {
        setBowlStage("open");
        setJustRevealed(true);
      }, 1960);
      setTimeout(() => {
        setJustRevealed(false);
        localRollActiveRef.current = false;
      }, 2800);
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
    }, 1200);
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

  const totalAirportsOnMap = map.tiles.filter(
    (t) => t.type === "airport"
  ).length;
  const totalUtilitiesOnMap = map.tiles.filter(
    (t) => t.type === "utility"
  ).length;

  const cornerRatio = totalTiles >= 52 ? "1.68fr" : "1.75fr";
  const maxBoardWidthPx = expanded ? 1680 : 1420;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `${cornerRatio} repeat(${middleCount}, minmax(0, 1fr)) ${cornerRatio}`,
        gridTemplateRows: `${cornerRatio} repeat(${middleCount}, minmax(0, 1fr)) ${cornerRatio}`,
        gap: totalTiles >= 52 ? "2.5px" : "3px",
        maxWidth: `${maxBoardWidthPx}px`,
        backgroundColor: "var(--board-bg)",
        transform:
          boardScale !== 1 || boardOffsetY !== 0
            ? `translateY(${boardOffsetY}px) scale(${boardScale})`
            : undefined,
        transformOrigin: "center center",
      }}
      className={`liquid-glass relative w-full ${
        expanded
          ? "aspect-square lg:aspect-auto lg:h-[calc(100vh-8px)]"
          : "aspect-square lg:aspect-auto lg:h-[calc(100vh-14px)]"
      } min-h-[600px] rounded-2xl p-1.5 transition-transform duration-150`}
    >
      {/* BANNER CHÚC MỪNG ĐẶC BIỆT KHI SỞ HỮU ĐỦ BỘ NHÀ 3 MÀU / FULL NHÓM MÀU! */}
      {celebratingSet && (
        <div
          style={{
            borderColor: celebratingSet.groupColor,
            boxShadow: `0 12px 45px rgba(0,0,0,0.85), 0 0 35px ${celebratingSet.groupColor}`,
          }}
          className="liquid-glass animate-fullset-banner pointer-events-none absolute top-14 left-1/2 z-50 flex items-center gap-3 rounded-2xl px-5 py-3 text-left"
        >
          <PlayerAvatar
            color={celebratingSet.playerColor}
            avatar={celebratingSet.playerAvatar}
            size="md"
            glow
          />
          <div>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase tracking-wide text-amber-300">
              <Crown className="h-4 w-4 text-amber-400" />
              <span>Chúc mừng {celebratingSet.playerName} đủ bộ đất!</span>
            </div>
            <div className="text-[11px] font-bold text-white">
              {celebratingSet.tileNames.join(" • ")}{" "}
              <span className="text-emerald-300">
                (Mở khóa Xây Nhà & x2 Tiền Thuê!)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* BANNER THÔNG BÁO "người chơi: tôi tạ quá TvT" KHI ĐẦU HÀNG / THẤT BẠI */}
      {defeatBanner && (
        <div className="liquid-glass animate-fullset-banner pointer-events-none absolute top-16 left-1/2 z-50 flex items-center gap-2.5 rounded-2xl border border-rose-400/60 px-5 py-2.5 shadow-[0_12px_40px_rgba(225,29,72,0.45)]">
          <PlayerAvatar
            color={defeatBanner.playerColor}
            avatar={defeatBanner.playerAvatar}
            size="sm"
            glow
          />
          <span className="text-sm font-black text-rose-200">
            <b className="text-white">{defeatBanner.playerName}</b>: tôi tạ quá TvT
          </span>
        </div>
      )}

      {/* ==================== CÁC Ô BÀN CỜ (40 → 60 Ô) ==================== */}
      {map.tiles.map((tile) => {
        const { row, col, side } = getGridPosition(tile.id, totalTiles);
        const isSelected = selectedTile?.id === tile.id;
        const prop = gameState?.properties[tile.id];
        const owner = prop?.ownerId
          ? gameState?.players.find((p) => p.id === prop.ownerId)
          : null;
        const isJustBought = recentBuyTileId === tile.id;
        const isJustLanded = recentLanded?.tileId === tile.id;
        const activeRingColor =
          isJustBought && owner
            ? owner.color
            : isJustLanded && recentLanded
            ? recentLanded.color
            : null;
        const activeRingLabel =
          isJustBought && owner
            ? owner.name
            : isJustLanded && recentLanded
            ? recentLanded.playerName
            : null;

        const isFullColorSet = Boolean(
          gameState &&
            owner &&
            tile.type === "property" &&
            tile.group &&
            ownsFullGroup(map, gameState.properties, owner.id, tile.group)
        );

        // Chế độ soi sáng: khi di chuột vào người chơi, khi bấm vào đất ở mục Tài sản của bạn, HOẶC khi vừa đủ bộ màu!
        const isCelebratingThisTile = Boolean(
          celebratingSet && celebratingSet.tileIds.includes(tile.id)
        );
        const isHoverMatch = Boolean(
          hoveredPlayerId && owner && owner.id === hoveredPlayerId
        );
        const isDirectTileSpotlight =
          spotlightTileId !== null &&
          spotlightTileId !== undefined &&
          spotlightTileId === tile.id;
        const isSpotlightMatch =
          isCelebratingThisTile || isHoverMatch || isDirectTileSpotlight;
        const isDimmedBySpotlight = celebratingSet
          ? !isCelebratingThisTile
          : isDirectTileSpotlight
          ? false
          : spotlightTileId !== null && spotlightTileId !== undefined
          ? true
          : Boolean(hoveredPlayerId && (!owner || owner.id !== hoveredPlayerId));

        const playersHere =
          gameState?.players.filter((p) => {
            if (p.bankrupt) return false;
            const visualPos =
              animPositions[p.id] !== undefined
                ? animPositions[p.id]
                : p.position;
            return visualPos === tile.id;
          }) || (!gameState && tile.id === 0 ? lobbyPlayers : []);

        // ==================== Ô NHÀ TÙ CHIA ĐÔI ====================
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
              className={`group relative overflow-visible rounded-lg border text-center select-none transition-all duration-300 bg-[#14151a]/90 ${
                isSelected
                  ? "border-white ring-2 ring-white z-30 scale-[1.03]"
                  : activeRingColor
                  ? "z-30 scale-[1.05]"
                  : "border-white/15 hover:border-white/60"
              }`}
            >
              {activeRingColor && activeRingLabel && (
                <>
                  <div
                    style={{
                      borderColor: activeRingColor,
                      boxShadow: `0 0 22px ${activeRingColor}`,
                    }}
                    className="pointer-events-none absolute -inset-1 z-40 rounded-xl border-4 animate-purchase-ring"
                  />
                  <div
                    style={{ backgroundColor: activeRingColor }}
                    className="pointer-events-none absolute -top-6 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-black text-[#120d1d] shadow-xl animate-bounce"
                  >
                    {activeRingLabel}!
                  </div>
                </>
              )}

              {/* Lớp nền Nhà Tù (Đen-Trắng tối giản, không làm mờ nhân vật!) */}
              <div
                className={`absolute inset-0 overflow-hidden rounded-lg transition-opacity duration-200 ${
                  isDimmedBySpotlight ? "opacity-20 saturate-50" : ""
                }`}
              >
                <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#202229] to-[#111216] p-1">
                  <div className="flex items-center justify-center gap-1">
                    <Footprints className="h-3 w-3 text-sky-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.7)]" />
                    <span className="text-[8.5px] sm:text-[9.5px] font-extrabold uppercase tracking-wider text-sky-200">
                      Thăm tù
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(90deg, rgba(226,232,240,0.34) 0px, rgba(226,232,240,0.34) 2.5px, transparent 2.5px, transparent 9px)",
                  }}
                  className="absolute bottom-0.5 left-0.5 h-[68%] w-[70%] overflow-hidden rounded-md border-2 border-amber-500/70 bg-orange-950/85 flex flex-col items-center justify-end pb-0.5 shadow-inner"
                >
                  <Lock className="absolute top-1 left-1 h-3 w-3 text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.75)]" />
                  <span className="relative z-10 rounded bg-black/75 px-1.5 text-[7.5px] sm:text-[8.5px] font-black uppercase text-amber-300">
                    Vào tù
                  </span>
                </div>
              </div>

              {visitingHere.length > 0 && (
                <div className="pointer-events-none absolute top-4 right-1 z-40 flex flex-col items-center gap-0.5">
                  {visitingHere.map((p) => {
                    const isHoveredToken = hoveredPlayerId === p.id;
                    return (
                      <div
                        key={p.id}
                        onMouseEnter={() => onHoverPlayer?.(p.id)}
                        onMouseLeave={() => onHoverPlayer?.(null)}
                        className={`pointer-events-auto transition-transform duration-200 ${
                          hoppingPlayerId === p.id ? "animate-token-hop" : ""
                        } ${
                          isHoveredToken
                            ? "scale-[1.48] z-50 brightness-125"
                            : ""
                        }`}
                      >
                        <PlayerAvatar
                          color={p.color}
                          avatar={p.avatar}
                          size="xs"
                          boardToken
                          glow={currentPlayer?.id === p.id || isHoveredToken}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {jailedHere.length > 0 && (
                <div className="pointer-events-none absolute bottom-4 left-0.5 z-40 flex w-[70%] flex-wrap items-center justify-center gap-0.5 p-0.5">
                  {jailedHere.map((p) => {
                    const isHoveredToken = hoveredPlayerId === p.id;
                    return (
                      <div
                        key={p.id}
                        onMouseEnter={() => onHoverPlayer?.(p.id)}
                        onMouseLeave={() => onHoverPlayer?.(null)}
                        className={`pointer-events-auto relative transition-transform duration-200 ${
                          isHoveredToken
                            ? "scale-[1.48] z-50 brightness-125"
                            : ""
                        }`}
                      >
                        <PlayerAvatar
                          color={p.color}
                          avatar={p.avatar}
                          size="xs"
                          boardToken
                          glow={currentPlayer?.id === p.id || isHoveredToken}
                        />
                        <span className="absolute -bottom-1 -right-1 rounded bg-rose-600 px-0.5 text-[7px] font-black text-white">
                          {p.prisonTurns}/3
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </button>
          );
        }

        const hasOuterBand = Boolean(
          tile.price || tile.taxAmount || tile.taxPercent
        );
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

        const colorBarSizeClass =
          side === "top"
            ? "bottom-0 inset-x-0 h-3.5"
            : side === "bottom"
            ? "top-0 inset-x-0 h-3.5"
            : side === "left"
            ? "right-0 inset-y-0 w-3.5"
            : "left-0 inset-y-0 w-3.5";

        const spotlightColor =
          isCelebratingThisTile && celebratingSet
            ? celebratingSet.groupColor
            : owner?.color || tile.color || "#ffffff";

        return (
          <button
            key={tile.id}
            onClick={() => onSelectTile(tile)}
            style={{
              gridRow: row,
              gridColumn: col,
              borderColor: isSpotlightMatch
                ? "#ffffff"
                : tile.type === "start"
                ? "rgba(250, 204, 21, 0.7)"
                : owner
                ? owner.color
                : undefined,
              boxShadow: isSpotlightMatch
                ? `0 0 36px ${spotlightColor}, 0 0 14px #ffffff, inset 0 0 0 2.5px #ffffff`
                : tile.type === "start"
                ? "0 0 26px rgba(250,204,21,0.35), inset 0 0 18px rgba(16,185,129,0.28)"
                : owner
                ? isJustBought
                  ? `0 0 35px ${owner.color}, inset 0 0 0 2px ${owner.color}`
                  : isFullColorSet
                  ? `0 0 22px ${owner.color}aa, inset 0 0 0 2px ${owner.color}`
                  : `0 0 14px ${owner.color}75, inset 0 0 0 1.5px ${owner.color}`
                : undefined,
            }}
            className={`group relative overflow-visible rounded-lg border text-center select-none transition-all duration-250 ${
              isSpotlightMatch
                ? "z-40 scale-[1.09] brightness-125"
                : isDimmedBySpotlight
                ? "scale-[0.98]"
                : isSelected
                ? "border-white ring-2 ring-white z-30 scale-[1.04]"
                : owner
                ? "z-10 hover:z-30 hover:scale-[1.03]"
                : "border-white/15 hover:border-white/65 hover:z-20"
            } ${activeRingColor ? "scale-108 z-30" : ""} bg-[#16171c]/90`}
          >
            {activeRingColor && activeRingLabel && (
              <>
                <div
                  style={{
                    borderColor: activeRingColor,
                    boxShadow: `0 0 22px ${activeRingColor}`,
                  }}
                  className="pointer-events-none absolute -inset-1 z-40 rounded-xl border-4 animate-purchase-ring"
                />
                <div
                  style={{ backgroundColor: activeRingColor }}
                  className="pointer-events-none absolute -top-6 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-black text-[#120d1d] shadow-xl animate-bounce"
                >
                  {activeRingLabel}!
                </div>
              </>
            )}

            {/* 1. KHỐI MÀU CHỦ SỞ HỮU / GIÁ TIỀN (Khi cầm cố đất: VẪN GIỮ MÀU SÁNG RỰC CỦA CHỦ ĐẤT!) */}
            {hasOuterBand && (
              <div
                style={{
                  backgroundColor: owner
                    ? owner.color
                    : tile.taxPercent || tile.taxAmount
                    ? "rgba(136, 19, 55, 0.9)"
                    : "#24262f",
                }}
                className={`absolute ${outerBandPosClass} z-20 flex items-center justify-center overflow-hidden rounded-[inherit] transition-all duration-300 ${
                  isCelebratingThisTile ? "animate-fullset-flash" : ""
                } ${isDimmedBySpotlight ? "opacity-20 saturate-50" : ""}`}
              >
                <span
                  className={`inline-flex items-center justify-center gap-0.5 font-black leading-none tracking-tight ${
                    isHorizontalTile
                      ? "-rotate-90 whitespace-nowrap text-[9px] sm:text-[11px]"
                      : "text-[9px] sm:text-[11px]"
                  } ${
                    owner
                      ? "text-[#110c1d] drop-shadow-[0_1px_0_rgba(255,255,255,0.45)]"
                      : tile.taxPercent || tile.taxAmount
                      ? "text-rose-200"
                      : "text-gray-100"
                  }`}
                >
                  {prop && prop.houses > 0 ? (
                    prop.houses === 5 ? (
                      <HotelSolidIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    ) : (
                      <>
                        <HouseSolidIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                        <span>×{prop.houses}</span>
                      </>
                    )
                  ) : tile.price ? (
                    formatVNDShort(tile.price)
                  ) : tile.taxPercent ? (
                    `-${tile.taxPercent}%`
                  ) : (
                    `-${formatVNDShort(tile.taxAmount)}`
                  )}
                </span>
              </div>
            )}

            {/* 2. PHẦN THÂN Ô CỜ (Chỉ phần đất đen/tối lại khi cầm cố — dải màu chủ đất & nhân vật luôn sáng rực!) */}
            <div
              className={`absolute ${bodyMarginClass} overflow-hidden rounded-[inherit] transition-all duration-200 ${
                prop?.mortgaged ? "grayscale brightness-[0.36] contrast-110" : ""
              } ${isDimmedBySpotlight ? "opacity-20 saturate-50" : ""}`}
            >
              {tile.type === "start" ? (
                <div
                  style={{
                    background:
                      "radial-gradient(circle at 32% 26%, rgba(250,204,21,0.42) 0%, rgba(16,185,129,0.34) 45%, #181c36 100%)",
                  }}
                  className="relative flex h-full w-full flex-col items-center justify-center px-1"
                >
                  <div className="pointer-events-none absolute inset-1 rounded-md border border-amber-300/35" />
                  <div className="relative flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-emerald-400 shadow-[0_0_20px_rgba(250,204,21,0.85)] transition-transform duration-300 group-hover:scale-115">
                    <ChevronsRight className="h-6 w-6 sm:h-7 sm:w-7 text-[#130e24] stroke-[2.8]" />
                    <Sparkles className="absolute -top-1 -right-1 h-3.5 w-3.5 text-amber-200 drop-shadow-[0_0_6px_rgba(255,255,255,0.9)] animate-pulse" />
                  </div>
                  <span className="mt-1 text-[10px] sm:text-xs font-black tracking-wide text-amber-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
                    BẮT ĐẦU
                  </span>
                  <span className="mt-0.5 rounded-full bg-black/65 px-1.5 py-0.5 text-[7.5px] sm:text-[9px] font-extrabold text-emerald-300 border border-emerald-400/35">
                    Đúng ô +30 Tr
                  </span>
                </div>
              ) : tile.type === "airport" ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#2a2349] via-[#211b3a] to-[#17122b] px-0.5">
                  <Plane className="h-5 w-5 sm:h-7 sm:w-7 text-sky-300 drop-shadow-[0_2px_10px_rgba(56,189,248,0.75)] transition-transform duration-300 group-hover:scale-115 group-hover:-translate-y-0.5" />
                  <span className="mt-0.5 text-[8.5px] sm:text-[10px] font-extrabold leading-tight text-white line-clamp-2">
                    {tile.name}
                  </span>
                </div>
              ) : tile.type === "treasure" ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#352315] via-[#26192c] to-[#191229] px-0.5">
                  <GoldenChestIcon className="h-7 w-7 sm:h-9 sm:w-9 drop-shadow-[0_3px_10px_rgba(251,191,36,0.6)] transition-transform duration-300 group-hover:scale-115" />
                  <span className="text-[8.5px] sm:text-[10px] font-extrabold leading-tight text-amber-200">
                    {tile.name}
                  </span>
                </div>
              ) : tile.type === "chance" ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#371942] via-[#251738] to-[#17122b] px-0.5">
                  <HelpCircle className="h-5 w-5 sm:h-7 sm:w-7 text-pink-300 drop-shadow-[0_2px_12px_rgba(244,114,182,0.8)] transition-transform duration-300 group-hover:scale-115" />
                  <span className="mt-0.5 text-[8.5px] sm:text-[10px] font-extrabold leading-tight text-pink-100">
                    {tile.name}
                  </span>
                </div>
              ) : tile.type === "utility" ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#26234a] via-[#1d1938] to-[#151129] px-0.5">
                  <UtilityVectorIcon
                    name={tile.name}
                    className="h-5 w-5 sm:h-7 sm:w-7 transition-transform duration-300 group-hover:scale-115"
                  />
                  <span className="mt-0.5 text-[8.5px] sm:text-[10px] font-extrabold leading-tight text-white line-clamp-2">
                    {tile.name}
                  </span>
                </div>
              ) : tile.type === "tax" ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#3b162d] via-[#27152f] to-[#171128] px-0.5">
                  {tile.taxPercent ? (
                    <Percent className="h-5 w-5 sm:h-7 sm:w-7 text-rose-300 drop-shadow-[0_2px_10px_rgba(251,113,133,0.8)] transition-transform duration-300 group-hover:scale-115" />
                  ) : (
                    <Gem className="h-5 w-5 sm:h-7 sm:w-7 text-fuchsia-300 drop-shadow-[0_2px_10px_rgba(232,121,249,0.8)] transition-transform duration-300 group-hover:scale-115" />
                  )}
                  <span className="mt-0.5 text-[8.5px] sm:text-[10px] font-extrabold leading-tight text-rose-100 line-clamp-2">
                    {tile.name}
                  </span>
                </div>
              ) : tile.type === "vacation" ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#123836] via-[#182938] to-[#151229] px-1">
                  <Palmtree className="h-6 w-6 sm:h-8 sm:w-8 text-emerald-300 drop-shadow-[0_2px_12px_rgba(52,211,153,0.8)] transition-transform duration-300 group-hover:scale-115" />
                  <span className="mt-0.5 text-[9.5px] sm:text-[11px] font-black leading-tight text-emerald-100">
                    NGHỈ DƯỠNG
                  </span>
                  {(gameState?.vacationPot || 0) > 0 && (
                    <span className="mt-0.5 rounded-full bg-amber-400/95 px-1.5 py-0.5 text-[7.5px] sm:text-[9px] font-black text-[#140e24] shadow">
                      +{formatVNDShort(gameState!.vacationPot)}
                    </span>
                  )}
                </div>
              ) : tile.type === "go_to_prison" ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#3d1524] via-[#251636] to-[#161129] px-1">
                  <Siren className="h-6 w-6 sm:h-8 sm:w-8 text-rose-400 drop-shadow-[0_2px_12px_rgba(251,113,133,0.85)] transition-transform duration-300 group-hover:scale-115" />
                  <span className="mt-1 text-[9.5px] sm:text-[11px] font-black leading-tight text-rose-200">
                    VÀO TÙ
                  </span>
                </div>
              ) : (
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
                      <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/30 to-black/75" />
                    </>
                  )}

                  {tile.color && (
                    <div
                      style={{
                        backgroundColor: tile.color,
                        boxShadow: `0 0 14px ${tile.color}, inset 0 1px 1px rgba(255,255,255,0.45)`,
                      }}
                      className={`absolute z-10 ${colorBarSizeClass} ${
                        isCelebratingThisTile ? "animate-fullset-flash" : ""
                      }`}
                    />
                  )}

                  <div className="relative z-10 flex h-full w-full flex-col items-center justify-center px-0.5">
                    <span className="text-[8.5px] sm:text-[10.5px] font-extrabold leading-tight text-white drop-shadow-[0_1.5px_3px_rgba(0,0,0,1)] line-clamp-2">
                      {tile.name}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Huy hiệu tròn viền màu bộ đất nhô vào mép trong bàn cờ */}
            {tile.color && tile.image && (
              <div
                style={{
                  borderColor: tile.color,
                  boxShadow: `0 2px 8px rgba(0,0,0,0.8), 0 0 10px ${tile.color}`,
                }}
                className={`pointer-events-none absolute z-20 hidden sm:block h-7 w-7 border-[3px] overflow-hidden rounded-full bg-[#1a1330] ${
                  isCelebratingThisTile ? "animate-fullset-flash" : ""
                } ${
                  prop?.mortgaged ? "grayscale brightness-50" : ""
                } ${
                  isDimmedBySpotlight ? "opacity-20 saturate-50" : ""
                } ${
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
              <div
                className={`pointer-events-none absolute ${bodyMarginClass} z-20 flex items-center justify-center bg-black/55 ${
                  isDimmedBySpotlight ? "opacity-20" : ""
                }`}
              >
                <Lock className="h-4 w-4 text-amber-300 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]" />
              </div>
            )}

            {/* 3. QUÂN CỜ TRÊN BÀN CỜ (LUÔN SÁNG RỰC, TỰ TỎA VÒNG HÀO QUANG MÀU RIÊNG & PHÓNG TO SÁNG HƠN KHI DI CHUỘT VÀO AVATAR!) */}
            {playersHere.length > 0 && (
              <div className="pointer-events-none absolute inset-0 z-40 flex flex-wrap items-center justify-center gap-0.5 p-0.5">
                {playersHere.map((p) => {
                  const isTurnHere = currentPlayer?.id === p.id;
                  const isHopping = hoppingPlayerId === p.id;
                  const isHoveredToken = hoveredPlayerId === p.id;
                  return (
                    <div
                      key={p.id}
                      onMouseEnter={() => onHoverPlayer?.(p.id)}
                      onMouseLeave={() => onHoverPlayer?.(null)}
                      className={`pointer-events-auto transition-transform duration-200 ${
                        isHopping ? "animate-token-hop" : ""
                      } ${
                        isHoveredToken
                          ? "scale-[1.48] z-50 brightness-125"
                          : ""
                      }`}
                    >
                      <PlayerAvatar
                        color={p.color}
                        avatar={p.avatar}
                        size="sm"
                        boardToken
                        glow={isTurnHere || isHoveredToken || !gameState}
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
          backgroundColor: "var(--center-bg)",
        }}
        className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl px-3 py-2.5 text-center"
      >
        {/* 1. Phiên ĐẤU GIÁ (Kính Lỏng Trong Suốt) */}
        {gameState?.turnPhase === "auction" &&
        gameState.auction &&
        auctionTile ? (
          <div className="liquid-glass relative z-20 w-full max-w-md overflow-hidden rounded-3xl text-white">
            <div className="relative flex h-36 w-full items-center justify-center bg-black/35">
              {auctionTile.type === "airport" ? (
                <Plane className="h-16 w-16 text-sky-300 drop-shadow-[0_4px_20px_rgba(56,189,248,0.65)]" />
              ) : auctionTile.type === "utility" ? (
                <UtilityVectorIcon
                  name={auctionTile.name}
                  className="h-16 w-16"
                />
              ) : (
                auctionTile.image && (
                  <img
                    src={auctionTile.image}
                    alt={auctionTile.name}
                    className="h-full w-full object-cover brightness-110"
                  />
                )
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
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
                <div className="flex items-center justify-center gap-2 text-xs text-zinc-200">
                  {highestBidder ? (
                    <>
                      <PlayerAvatar
                        color={highestBidder.color}
                        avatar={highestBidder.avatar}
                        size="xs"
                        glow
                      />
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
        ) : gameState?.activeCard && gameState.turnPhase !== "moving" ? (
          /* 2. Thẻ CƠ HỘI / RƯƠNG KHÍ VẬN (Kính Lỏng Trong Suốt) */
          <div className="liquid-glass relative z-20 w-full max-w-sm overflow-hidden rounded-3xl text-white">
            <div className="relative flex h-44 w-full items-center justify-center bg-black/35">
              {gameState.activeCard.deck === "treasure" ? (
                <GoldenChestIcon className="h-24 w-24 drop-shadow-[0_6px_20px_rgba(251,191,36,0.6)]" />
              ) : gameState.activeCard.image ? (
                <img
                  src={gameState.activeCard.image}
                  alt={gameState.activeCard.title}
                  className="h-full w-full object-cover brightness-110"
                />
              ) : (
                <HelpCircle className="h-20 w-20 text-zinc-200" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20" />
              <span
                className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-black uppercase tracking-wider shadow-lg ${
                  gameState.activeCard.deck === "chance"
                    ? "bg-pink-400 text-black"
                    : "bg-amber-400 text-black"
                }`}
              >
                {gameState.activeCard.deck === "chance" ? (
                  <>
                    <HelpCircle className="h-3.5 w-3.5" /> Thẻ Cơ Hội
                  </>
                ) : (
                  <>Rương Khí Vận</>
                )}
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
                  Đang chờ {currentPlayer?.name} xác nhận...
                </p>
              )}
            </div>
          </div>
        ) : selectedTile ? (
          /* 3. SỔ ĐỎ CHI TIẾT VIỆT HÓA (Kính Lỏng Trong Suốt) */
          <div className="liquid-glass relative z-20 w-full max-w-[330px] overflow-hidden rounded-3xl text-white">
            {selectedTile.color && (
              <div
                className="h-3 w-full"
                style={{ backgroundColor: selectedTile.color }}
              />
            )}

            {/* Nền mờ tinh tế từ ảnh địa danh / quốc kỳ phía sau giống hệt mẫu San Francisco */}
            {selectedTile.image && selectedTile.type === "property" && (
              <div className="pointer-events-none absolute inset-x-0 top-3 h-48 overflow-hidden opacity-22">
                <img
                  src={selectedTile.image}
                  alt=""
                  className="h-full w-full object-cover blur-[2px] scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/70 to-black/95" />
              </div>
            )}

            <div className="relative z-10 p-5 space-y-3 text-xs">
              {/* Tiêu đề ô */}
              <div className="text-center space-y-1.5">
                {selectedTile.type !== "property" && (
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 border border-white/10">
                    {selectedTile.type === "start" ? (
                      <ChevronsRight className="h-8 w-8 text-amber-300" />
                    ) : selectedTile.type === "airport" ? (
                      <Plane className="h-8 w-8 text-sky-300" />
                    ) : selectedTile.type === "treasure" ? (
                      <GoldenChestIcon className="h-9 w-9" />
                    ) : selectedTile.type === "chance" ? (
                      <HelpCircle className="h-8 w-8 text-pink-300" />
                    ) : selectedTile.type === "utility" ? (
                      <UtilityVectorIcon
                        name={selectedTile.name}
                        className="h-8 w-8"
                      />
                    ) : selectedTile.type === "tax" ? (
                      selectedTile.taxPercent ? (
                        <Percent className="h-8 w-8 text-rose-300" />
                      ) : (
                        <Gem className="h-8 w-8 text-fuchsia-300" />
                      )
                    ) : selectedTile.type === "vacation" ? (
                      <Palmtree className="h-8 w-8 text-emerald-300" />
                    ) : selectedTile.type === "go_to_prison" ? (
                      <Siren className="h-8 w-8 text-rose-400" />
                    ) : (
                      <Lock className="h-8 w-8 text-amber-300" />
                    )}
                  </div>
                )}

                <h3 className="text-2xl font-black tracking-tight text-white drop-shadow">
                  {selectedTile.name}
                </h3>

                {selectedOwner && (
                  <div
                    style={{
                      backgroundColor: `${selectedOwner.color}22`,
                      borderColor: selectedOwner.color,
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-full border px-3 py-1 text-[11px] text-white"
                  >
                    <PlayerAvatar
                      color={selectedOwner.color}
                      avatar={selectedOwner.avatar}
                      size="xs"
                      glow
                    />
                    <b>{selectedOwner.name}</b>
                    {selectedOwner.inPrison && (
                      <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                        Ở tù (Miễn thuê)
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* BẢNG THUÊ NHÀ VIỆT HÓA CHUẨN MẪU (KHI VÀO Ô / TIỀN THUÊ + GIÁ MUA | ICON NHÀ | ICON KHÁCH SẠN) */}
              {selectedTile.rent && (
                <>
                  <div className="space-y-1.5 pt-1 text-[13px]">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#9e93bd] pb-1">
                      <span className="border-b border-[#9e93bd]/50 pb-0.5">
                        Khi vào ô
                      </span>
                      <span className="border-b border-[#9e93bd]/50 pb-0.5">
                        Tiền thuê
                      </span>
                    </div>

                    {[
                      {
                        houses: 0,
                        label: "Đất trống",
                        amount: selectedTile.rent[0],
                      },
                      {
                        houses: 1,
                        label: "Có 1 nhà",
                        amount: selectedTile.rent[1],
                      },
                      {
                        houses: 2,
                        label: "Có 2 nhà",
                        amount: selectedTile.rent[2],
                      },
                      {
                        houses: 3,
                        label: "Có 3 nhà",
                        amount: selectedTile.rent[3],
                      },
                      {
                        houses: 4,
                        label: "Có 4 nhà",
                        amount: selectedTile.rent[4],
                      },
                      {
                        houses: 5,
                        label: "Có khách sạn",
                        amount: selectedTile.rent[5],
                      },
                    ].map((tier) => {
                      const isCurrentTier =
                        Boolean(selectedProp?.ownerId) &&
                        (selectedProp?.houses || 0) === tier.houses;
                      const isFullUnbuilt =
                        tier.houses === 0 &&
                        selectedOwner &&
                        gameState?.rules.x2FullSet &&
                        ownsFullGroup(
                          map,
                          gameState.properties,
                          selectedOwner.id,
                          selectedTile.group
                        ) &&
                        (selectedProp?.houses || 0) === 0;

                      return (
                        <div
                          key={tier.houses}
                          className={`flex items-center justify-between rounded-lg px-2 py-0.5 transition ${
                            isCurrentTier
                              ? "liquid-pill font-black text-white ring-1 ring-white/50"
                              : "text-gray-200"
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            {tier.houses >= 1 && tier.houses <= 4 && (
                              <HouseSolidIcon className="h-3.5 w-3.5 text-emerald-400/90" />
                            )}
                            {tier.houses === 5 && (
                              <HotelSolidIcon className="h-3.5 w-3.5 text-amber-400" />
                            )}
                            <span>{tier.label}</span>
                          </span>
                          <span className="font-extrabold text-white">
                            {isFullUnbuilt
                              ? `${formatVNDShort(tier.amount * 2)} (x2)`
                              : formatVNDShort(tier.amount)}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Hàng đáy 3 cột: Giá mua | Icon Nhà | Icon Khách Sạn */}
                  <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
                    <div>
                      <div className="text-[11px] font-semibold text-[#9e93bd]">
                        Giá mua
                      </div>
                      <div className="mt-0.5 text-sm font-black text-white">
                        {formatVNDShort(selectedTile.price)}
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-center text-[#9e93bd]">
                        <HouseSolidIcon className="h-4 w-4" />
                      </div>
                      <div className="mt-0.5 text-sm font-black text-white">
                        {formatVNDShort(selectedTile.houseCost)}
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-center text-[#9e93bd]">
                        <HotelSolidIcon className="h-4 w-4" />
                      </div>
                      <div className="mt-0.5 text-sm font-black text-white">
                        {formatVNDShort(selectedTile.houseCost)}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {selectedTile.type === "start" && (
                <div className="rounded-xl bg-white/5 p-2.5 text-[11px] text-gray-200 space-y-1 text-left">
                  <p>
                    • Đi ngang qua ô Bắt Đầu:{" "}
                    <b className="text-emerald-300">
                      +{formatVNDFull(PASS_START_BONUS)}
                    </b>
                  </p>
                  <p>
                    • Dừng <b>ĐÚNG tại ô Bắt Đầu</b>:{" "}
                    <b className="text-amber-300">
                      +{formatVNDFull(EXACT_START_BONUS)}
                    </b>
                  </p>
                </div>
              )}

              {selectedTile.type === "tax" && (
                <div className="rounded-xl bg-white/5 p-2.5 text-[11px] text-gray-200 space-y-1 text-left">
                  {selectedTile.taxPercent ? (
                    <p>
                      • Khấu trừ <b>{selectedTile.taxPercent}%</b> số tiền hiện
                      có của người chơi.
                    </p>
                  ) : (
                    <p>
                      • Khấu trừ cố định{" "}
                      <b>{formatVNDFull(selectedTile.taxAmount || 0)}</b>.
                    </p>
                  )}
                  <p className="text-emerald-300">
                    • Tiền thu được bỏ thẳng vào <b>Hũ Nghỉ Dưỡng</b>!
                  </p>
                </div>
              )}

              {selectedTile.type === "airport" && (
                <div className="rounded-2xl border border-white/10 bg-black/35 p-2.5 space-y-1 text-zinc-200">
                  {[
                    { c: 1, v: "2,5 Tr" },
                    { c: 2, v: "5 Tr" },
                    { c: 3, v: "10 Tr" },
                    { c: 4, v: "20 Tr" },
                    ...(totalAirportsOnMap >= 5 ? [{ c: 5, v: "30 Tr" }] : []),
                    ...(totalAirportsOnMap >= 6 ? [{ c: 6, v: "40 Tr" }] : []),
                  ].map((r) => (
                    <div key={r.c} className="flex justify-between px-1">
                      <span>Sở hữu {r.c} Sân bay</span>
                      <span className="font-bold text-white">{r.v}</span>
                    </div>
                  ))}
                </div>
              )}

              {selectedTile.type === "utility" && (
                <div className="rounded-2xl border border-white/10 bg-black/35 p-2.5 space-y-1 text-zinc-200">
                  <div className="flex justify-between px-1">
                    <span>Sở hữu 1 Công ty</span>
                    <span className="font-bold text-white">
                      400 K × Tổng nút
                    </span>
                  </div>
                  <div className="flex justify-between px-1 text-emerald-300">
                    <span>Sở hữu 2 Công ty</span>
                    <span className="font-extrabold">1 Tr × Tổng nút</span>
                  </div>
                  {totalUtilitiesOnMap >= 3 && (
                    <div className="flex justify-between px-1 text-amber-300">
                      <span>Sở hữu 3+ Công ty</span>
                      <span className="font-extrabold">
                        1,8 Tr – 2,8 Tr × Tổng nút
                      </span>
                    </div>
                  )}
                </div>
              )}

              {selectedTile.type === "prison" && (
                <div className="rounded-xl bg-white/5 p-2.5 text-[11px] text-gray-300 space-y-1 text-left">
                  <p>
                    • <b>Thăm tù:</b> Đi ngang qua bình thường.
                  </p>
                  <p>
                    • <b>Vào tù:</b> Muốn ra sớm nộp <b>5 Tr</b> (vào Hũ Nghỉ
                    dưỡng) hoặc dùng <b>Vé Ra Tù</b>; hết 3 lượt bắt buộc nộp{" "}
                    <b>5 Tr</b>.
                  </p>
                  <p className="text-amber-300">
                    • Khi chủ đất ở tù, người khác đi vào đất được{" "}
                    <b>miễn tiền thuê</b>!
                  </p>
                </div>
              )}

              {selectedTile.type === "go_to_prison" && (
                <div className="rounded-xl border border-rose-400/35 bg-rose-950/40 p-3 text-xs text-rose-100 space-y-1.5 text-center">
                  <p className="text-sm font-black italic text-amber-300">
                    &ldquo;Bạn đã chạy quá nhanh nhưng phải chịu thôi...!&rdquo;
                  </p>
                  <p className="text-[11px] text-gray-300">
                    Đạp trúng ô này sẽ bị áp giải ngay vào khu giam giữ{" "}
                    <b>NHÀ TÙ</b>.
                  </p>
                </div>
              )}

              {selectedTile.type === "vacation" && (
                <div className="rounded-xl bg-white/5 p-2.5 text-[11px] text-gray-300 space-y-1 text-left">
                  <p>
                    • Hũ Nghỉ dưỡng hiện có:{" "}
                    <b className="text-emerald-300">
                      {formatVNDFull(gameState?.vacationPot || 0)}
                    </b>
                  </p>
                  <p>
                    • Ai bước vào ô này sẽ <b>lấy trọn toàn bộ Hũ tiền</b>, hủy
                    hành động, nghỉ 1 lượt và tự chuyển lượt!
                  </p>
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
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                        >
                          {selectedProp.houses === 4 ? (
                            <HotelSolidIcon className="h-3.5 w-3.5" />
                          ) : (
                            <HouseSolidIcon className="h-3.5 w-3.5" />
                          )}
                          <span>+ Nâng cấp</span>
                        </button>
                      )}
                    {selectedTile.type === "property" &&
                      selectedProp.houses > 0 && (
                        <button
                          onClick={() => onSellHouse?.(selectedTile.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500"
                        >
                          <HouseSolidIcon className="h-3.5 w-3.5" />
                          <span>- Bán nhà</span>
                        </button>
                      )}
                    {selectedProp.houses === 0 &&
                      !selectedProp.mortgaged &&
                      !groupHasAnyHouses(
                        map,
                        gameState.properties,
                        selectedTile.group
                      ) && (
                        <button
                          onClick={() => {
                            onSellProperty?.(selectedTile.id);
                            onSelectTile(null);
                          }}
                          className="rounded-xl bg-rose-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-600"
                        >
                          Bán đất (+50%)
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
                className="liquid-btn-primary w-full rounded-xl py-2 text-xs font-extrabold transition"
              >
                Đóng thẻ
              </button>
            </div>
          </div>
        ) : winner && gameState ? (
          /* 4. BẢNG TỔNG KẾT TRẬN ĐẤU (KÍNH LỎNG TRONG SUỐT: AI HẠNG NHẤT, TỔNG TÀI SẢN TOÀN BÀN & TỔNG THỜI GIAN CHƠI KHÔNG TÍNH LÚC TẠM DỪNG!) */
          <div className="liquid-glass relative z-20 w-full max-w-md rounded-3xl p-5 text-white space-y-3.5">
            <div className="flex items-center justify-center gap-3">
              <PlayerAvatar
                color={winner.color}
                avatar={winner.avatar}
                size="lg"
                glow
              />
              <div className="text-left">
                <div className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-300/40 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-300">
                  <Trophy className="h-3 w-3" /> Quán Quân Hạng Nhất
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  {winner.name}
                </h2>
                <div className="text-xs text-zinc-300">
                  Tổng tài sản:{" "}
                  <b className="text-emerald-300">
                    {formatVNDFull(
                      calculatePlayerNetWorth(map, gameState, winner.id)
                    )}
                  </b>
                </div>
              </div>
            </div>

            <div className="liquid-pill flex items-center justify-between rounded-2xl px-3.5 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-zinc-300 font-semibold">
                <Clock className="h-3.5 w-3.5 text-white" />
                Tổng thời gian thực ván đấu:
              </span>
              <b className="font-mono text-white">
                {formatSummaryDuration(getMatchActiveDurationSec(gameState))}
              </b>
            </div>

            <div className="space-y-1.5 text-left">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Bảng xếp hạng tổng kết tài sản
              </div>
              <div className="max-h-40 space-y-1.5 overflow-y-auto">
                {[...gameState.players]
                  .map((pl) => ({
                    player: pl,
                    worth: pl.bankrupt
                      ? -1
                      : calculatePlayerNetWorth(map, gameState, pl.id),
                  }))
                  .sort((a, b) => b.worth - a.worth)
                  .map((entry, rankIdx) => (
                    <div
                      key={entry.player.id}
                      className="liquid-pill flex items-center justify-between rounded-xl px-3 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-5 text-center font-black ${
                            rankIdx === 0
                              ? "text-amber-300"
                              : rankIdx === 1
                              ? "text-zinc-200"
                              : "text-zinc-400"
                          }`}
                        >
                          #{rankIdx + 1}
                        </span>
                        <PlayerAvatar
                          color={entry.player.color}
                          avatar={entry.player.avatar}
                          size="xs"
                          glow={rankIdx === 0}
                        />
                        <span className="truncate font-bold text-white">
                          {entry.player.name}
                        </span>
                      </div>
                      <span
                        className={`font-extrabold shrink-0 ${
                          entry.player.bankrupt
                            ? "text-rose-400"
                            : "text-emerald-300"
                        }`}
                      >
                        {entry.player.bankrupt
                          ? "Phá sản (0 ₫)"
                          : formatVNDFull(entry.worth)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {isHost && onResetToLobby && (
              <button
                onClick={onResetToLobby}
                className="liquid-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-sm font-black transition"
              >
                <RotateCcw className="h-4 w-4" /> Chơi ván mới
              </button>
            )}
          </div>
        ) : currentPlayer && gameState ? (
          /* 5. TRUNG TÂM TRẬN ĐẤU (KÍNH LỎNG TRONG SUỐT) */
          <div className="relative z-20 flex h-full w-full max-w-lg flex-col items-center justify-center space-y-2">
            {/* Thanh thông báo đang Vote dừng trò chơi (cần đủ 50%) */}
            {(gameState.pauseVotes?.length || 0) > 0 && !gameState.paused && (
              <div className="liquid-pill flex flex-wrap items-center justify-center gap-2 rounded-full px-3.5 py-1 text-[11px] text-white">
                <span>
                  🗳️ Vote dừng trận:{" "}
                  <b>
                    {getPauseVoteStats(gameState).votes.length}/
                    {getPauseVoteStats(gameState).required}
                  </b>{" "}
                  (đủ 50% sẽ dừng)
                </span>
                {myPlayer && !myPlayer.bankrupt && onTogglePause && (
                  <button
                    type="button"
                    onClick={onTogglePause}
                    className="liquid-btn-primary rounded-full px-2.5 py-0.5 text-[10px] font-black"
                  >
                    {gameState.pauseVotes?.includes(myId)
                      ? "Hủy vote"
                      : "Đồng ý dừng"}
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-bold text-white">
                <Palmtree className="h-3.5 w-3.5 text-zinc-200" />
                Hũ Nghỉ dưỡng: {formatVNDFull(gameState.vacationPot)}
              </span>
              {gameState.doublesCount > 0 && (
                <span className="liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                  <Dices className="h-3 w-3 text-zinc-200" />
                  Đôi: {gameState.doublesCount}/3
                </span>
              )}
              {msRemaining !== null && !currentPlayer.isBot && (
                <span
                  className={`liquid-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-mono font-bold ${
                    msRemaining < 30_000
                      ? "text-rose-400 animate-pulse"
                      : "text-white"
                  }`}
                >
                  <Clock className="h-3 w-3 text-zinc-300" />
                  {formatCountdown(msRemaining)}
                </span>
              )}
            </div>

            {/* ĐĨA ĐEN HOA VĂN CHÌM + XÚC XẮC BO TRÒN + BÁT ĐỎ SƠN MÀI VIỀN VÀNG */}
            <DiceBowlArena
              dice={trueDice}
              spinCount={diceSpinCount}
              bowlStage={bowlStage}
              canSqueeze={canControl}
              rollerName={currentPlayer.name}
              isDouble={isDoubleNow}
              justRevealed={justRevealed}
              autoOpenBowl={autoOpenBowl}
              diceSkin={diceSkin}
              remoteDragOffset={remoteBowlDrag}
              onDragBowlMove={onDragBowlMove}
              onToggleAutoOpen={handleToggleAutoOpen}
              onRollClick={
                canControl &&
                gameState.turnPhase === "roll" &&
                bowlStage === "open"
                  ? handleRollClick
                  : undefined
              }
              onManualOpenComplete={handleManualOpenComplete}
            />

            {msRemaining !== null && !currentPlayer.isBot && (
              <div className="h-1 w-44 overflow-hidden rounded-full bg-white/15">
                <div
                  style={{ width: `${timerProgress}%` }}
                  className={`h-full transition-all duration-500 ${
                    msRemaining < 30_000 ? "bg-rose-400" : "bg-white"
                  }`}
                />
              </div>
            )}

            {/* CÁC NÚT HÀNH ĐỘNG (Kính Lỏng Đen Trắng sang trọng) */}
            {gameState.turnPhase === "moving" || !canControl ? (
              <div className="flex items-center justify-center gap-2 py-1 text-sm font-bold text-white">
                <PlayerAvatar
                  color={currentPlayer.color}
                  avatar={currentPlayer.avatar}
                  size="xs"
                  glow
                />
                <span>{currentPlayer.name} đang chơi...</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                {gameState.turnPhase === "roll" && !currentPlayer.inPrison && (
                  <button
                    disabled={bowlStage !== "open"}
                    onClick={handleRollClick}
                    className="liquid-btn-primary flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-black disabled:opacity-45 active:scale-95 transition"
                  >
                    <Dices className="h-4 w-4" />
                    {bowlStage !== "open"
                      ? "Đang lắc xúc xắc..."
                      : autoOpenBowl
                      ? "Tung xúc xắc"
                      : "Tung & Úp bát (Để nặn)"}
                  </button>
                )}

                {gameState.turnPhase === "roll" && currentPlayer.inPrison && (
                  <div className="liquid-glass flex flex-col items-center space-y-2 rounded-2xl px-4 py-2.5">
                    <div className="flex items-center gap-1.5 text-center text-xs font-bold text-amber-200">
                      <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span>
                        Đang ở Nhà Tù (Lượt {currentPlayer.prisonTurns + 1}/3) —
                        Tung ra đôi để ra tù luôn!
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        disabled={bowlStage !== "open"}
                        onClick={handleRollClick}
                        className="liquid-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black disabled:opacity-45 active:scale-95 transition"
                      >
                        <Dices className="h-3.5 w-3.5" />
                        {bowlStage !== "open"
                          ? "Đang lắc xúc xắc..."
                          : autoOpenBowl
                          ? "Tung xúc xắc (Ra đôi thoát tù)"
                          : "Tung & Nặn (Ra đôi thoát tù)"}
                      </button>
                      {(currentPlayer.jailFreeCards || 0) > 0 && (
                        <button
                          disabled={bowlStage !== "open"}
                          onClick={() => {
                            sound.playClick();
                            onUseJailCard?.();
                          }}
                          className="liquid-pill inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black text-white hover:bg-white/20 disabled:opacity-40 transition"
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Dùng Vé Ra Tù (
                          {currentPlayer.jailFreeCards})
                        </button>
                      )}
                      <button
                        disabled={
                          bowlStage !== "open" ||
                          currentPlayer.money < JAIL_FINE
                        }
                        onClick={() => {
                          sound.playClick();
                          onPayJail?.();
                        }}
                        className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-black hover:bg-amber-300 disabled:opacity-40 transition"
                      >
                        Trả 5 Tr ra tù ngay
                      </button>
                      <button
                        disabled={bowlStage !== "open"}
                        onClick={() => {
                          sound.playClick();
                          onWaitJail?.();
                        }}
                        className="liquid-pill rounded-xl px-3.5 py-2 text-xs font-bold text-white hover:bg-white/15 disabled:opacity-40 transition"
                      >
                        {currentPlayer.prisonTurns >= 2
                          ? "Đủ 3 lượt → Bắt buộc nộp 5 Tr"
                          : `Đợi trong tù (${currentPlayer.prisonTurns + 1}/3)`}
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
                      className="liquid-pill flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs sm:text-sm font-extrabold text-white hover:bg-white/15 active:scale-95 transition"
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
                      className="liquid-btn-primary flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs sm:text-sm font-black disabled:opacity-35 active:scale-95 transition"
                    >
                      <HouseSolidIcon className="h-4 w-4" /> Mua{" "}
                      {formatVNDShort(standingTile.price || 0)}
                    </button>
                  </div>
                )}

                {gameState.turnPhase === "end" && (
                  <div>
                    {currentPlayer.money < 0 ? (
                      <div className="liquid-glass flex flex-col items-center gap-2 rounded-2xl px-4 py-2.5">
                        <p className="text-xs font-bold text-rose-300">
                          Đang âm {formatVNDFull(currentPlayer.money)}! Hãy bán
                          nhà/đất, cầm cố, Trade gỡ nợ hoặc nhận thua.
                        </p>
                        {onOpenTrade && (
                          <button
                            type="button"
                            onClick={() => {
                              sound.playClick();
                              onOpenTrade();
                            }}
                            className="liquid-btn-primary rounded-xl px-4 py-1.5 text-xs font-black transition"
                          >
                            + Mở Trade bán đất gỡ nợ
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          sound.playClick();
                          onEndTurn?.();
                        }}
                        className="liquid-btn-primary flex items-center gap-1.5 rounded-xl px-6 py-2 text-sm font-black active:scale-95 transition"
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

            {/* LỊCH SỬ CHƠI MƯỢT NHƯ VIDEO MẪU (Đã xóa nút Copy lịch sử, trượt mượt & mờ dần ở đáy!) */}
            <div
              style={{
                maskImage:
                  "linear-gradient(to bottom, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 100%)",
                WebkitMaskImage:
                  "linear-gradient(to bottom, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 100%)",
              }}
              className="relative w-full max-w-md pt-1 select-none"
            >
              <div className="max-h-32 sm:max-h-36 overflow-y-auto px-2 pb-4 space-y-1 text-center text-xs">
                {gameState.logs.slice(0, 14).map((log, idx) => (
                  <div
                    key={log.id}
                    style={{
                      opacity: Math.max(0.22, 1 - idx * 0.085),
                    }}
                    className={`animate-log-smooth leading-relaxed transition-all duration-300 ${
                      log.tone === "good"
                        ? "text-emerald-400 font-medium"
                        : log.tone === "bad"
                        ? "text-rose-400 font-medium"
                        : log.tone === "special"
                        ? "text-amber-300 font-semibold"
                        : "opacity-90"
                    }`}
                  >
                    {log.playerName && log.playerColor && (
                      <span className="mr-1 inline-flex items-center gap-1 align-middle font-extrabold">
                        <PlayerAvatar
                          color={log.playerColor}
                          avatar={log.playerAvatar}
                          size="xs"
                          className="inline-flex scale-90"
                        />
                        <span>{log.playerName}</span>
                      </span>
                    )}
                    <span className="align-middle">{log.text}</span>
                    {log.targetName && log.targetColor && (
                      <span className="ml-1 inline-flex items-center gap-1 align-middle font-extrabold">
                        <PlayerAvatar
                          color={log.targetColor}
                          avatar={log.targetAvatar}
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
            <DicePair3D
              dice={[1, 1]}
              spinCount={0}
              sizePx={84}
              skin={diceSkin}
            />

            <div className="liquid-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold text-zinc-100">
              <span>
                {map.name} • {map.tiles.length} Ô
              </span>
            </div>

            {hostLobbyPlayer ? (
              <div className="flex flex-wrap items-center justify-center gap-2 text-sm sm:text-base">
                <span>Đang chờ</span>
                <span className="inline-flex items-center gap-1.5 font-extrabold">
                  <PlayerAvatar
                    color={hostLobbyPlayer.color}
                    avatar={hostLobbyPlayer.avatar}
                    size="xs"
                    glow
                  />
                  {hostLobbyPlayer.name}
                </span>
                <span>bắt đầu ván đấu...</span>
              </div>
            ) : (
              <p className="text-sm">
                Bản đồ: <b>{map.name}</b>
              </p>
            )}

            {lobbyPlayers.length > 0 && (
              <div className="space-y-1.5 text-xs opacity-85">
                {[...lobbyPlayers].reverse().map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-center gap-1.5"
                  >
                    <PlayerAvatar
                      color={p.color}
                      avatar={p.avatar}
                      size="xs"
                      className="scale-90"
                    />
                    <b>{p.name}</b>
                    <span>đã tham gia bàn chơi</span>
                  </div>
                ))}
                {roomId && (
                  <div className="pt-1 text-[11px] opacity-65">
                    Joined room #{roomId}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* LÃNH ĐỊA TỬ CHIẾN TÀI XỈU 1V1 */}
      {gameState?.turnPhase === "duel" && gameState.taiXiuDuel && (
        <TaiXiuDuelArena
          gameState={gameState}
          myId={myId}
          diceSkin={diceSkin}
          remoteDuelBowlDrag={remoteDuelBowlDrag}
          onDragDuelBowl={onDragDuelBowl}
          onSelectTarget={(dealerId) => onSelectDuelTarget?.(dealerId)}
          onSubmitChoice={(ch) => onSubmitDuelChoice?.(ch)}
          onRevealBowl={() => onRevealDuelBowl?.()}
          onCloseDuel={() => onCloseDuel?.()}
        />
      )}

      {/* LỚP PHỦ TẠM DỪNG TRẬN ĐẤU (KÍNH LỎNG TRONG SUỐT — ĐỒNG HỒ VÁN ĐẤU ĐÓNG BĂNG KHÔNG TÍNH GIỜ!) */}
      {gameState?.paused && gameState.phase === "playing" && (
        <div className="absolute inset-0 z-40 flex items-center justify-center rounded-2xl bg-black/55 p-4 backdrop-blur-md">
          <div className="liquid-glass w-full max-w-sm rounded-3xl p-6 text-center space-y-4">
            <div className="liquid-pill mx-auto flex h-14 w-14 items-center justify-center rounded-2xl">
              <Pause className="h-7 w-7 text-white" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-black uppercase tracking-wide text-white">
                Trận đấu đang tạm dừng
              </h3>
              <p className="text-xs text-zinc-300">
                Đạt đủ ≥50% phiếu đồng thuận. Thời gian chơi của ván đang được
                tạm ngưng không tính giờ.
              </p>
            </div>
            {onTogglePause && (
              <button
                onClick={onTogglePause}
                className="liquid-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-black transition"
              >
                <Play className="h-4 w-4 fill-current" />
                Tiếp tục trận đấu
              </button>
            )}
          </div>
        </div>
      )}

      {/* LỚP PHỦ CHỌN NHÂN VẬT & AVATAR TRƯỚC KHI VÀO BÀN (KÍNH LỎNG) */}
      {preGameOverlay && (
        <div className="absolute inset-0 z-40 flex items-center justify-center rounded-2xl bg-black/55 p-4 backdrop-blur-md">
          <div className="liquid-glass rounded-3xl p-6">{preGameOverlay}</div>
        </div>
      )}
    </div>
  );
}
