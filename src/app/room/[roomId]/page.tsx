"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  set,
  update,
} from "firebase/database";
import { db } from "@/lib/firebase";
import { sound } from "@/lib/sound";
import { useVoiceChat } from "@/hooks/useVoiceChat";
import Board, { UtilityVectorIcon } from "@/components/Board";
import { DiceSkin } from "@/components/Dice3D";
import TradeModal, { TradeViewModal } from "@/components/TradeModal";
import LoadingScreen from "@/components/LoadingScreen";
import PlayerAvatar from "@/components/PlayerAvatar";
import { MAPS } from "@/data/maps";
import { GameRules, GameState, Tile } from "@/types/game";
import { ChatMessage, LobbyPlayer, RoomData } from "@/types/room";
import { formatVNDShort } from "@/lib/format";
import {
  PLAYER_COLORS,
  acceptTradeOffer,
  buildHouse,
  buyCurrentTile,
  calculatePlayerNetWorth,
  closeTaiXiuDuel,
  completeMovement,
  createInitialGameState,
  createTradeOffer,
  declareBankruptcy,
  declineTradeOffer,
  endTurn,
  getRecommendedStartingCash,
  groupHasAnyHouses,
  handleTurnTimeout,
  ownsFullGroup,
  passAuction,
  payJailFine,
  placeAuctionBid,
  removePlayerFromMatch,
  revealBowlAndMove,
  rollDiceAndMove,
  selectTaiXiuTarget,
  sellHouse,
  shakeBowlForRoll,
  skipBuying,
  stepBotActions,
  submitTaiXiuChoice,
  toggleMortgage,
  useJailFreeCard,
  waitInPrison,
} from "@/engine/gameEngine";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  Bot,
  Check,
  Coins,
  Copy,
  Crown,
  Eye,
  GripHorizontal,
  Home,
  KeyRound,
  Lightbulb,
  Lock,
  LogOut,
  Map as MapIcon,
  Maximize2,
  Mic,
  MicOff,
  Monitor,
  Palette,
  Palmtree,
  Plane,
  Play,
  RotateCcw,
  Send,
  Settings,
  Skull,
  SlidersHorizontal,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

type UIThemeId = "purple" | "dark" | "light" | "emerald" | "midnight";

const UI_THEMES: { id: UIThemeId; name: string; swatch: string }[] = [
  { id: "purple", name: "Tím Hoàng Gia", swatch: "#26184a" },
  { id: "dark", name: "Tối Huyền Đen", swatch: "#11131c" },
  { id: "light", name: "Sáng Thanh Lịch", swatch: "#eef2fa" },
  { id: "emerald", name: "Ngọc Lục Bảo", swatch: "#0e2f29" },
  { id: "midnight", name: "Xanh Đại Dương", swatch: "#102344" },
];

const PRESENCE_STALE_MS = 40_000;

function normalizeGameState(raw?: GameState | null): GameState | null {
  if (!raw) return null;
  return {
    ...raw,
    players: (raw.players || []).map((p) => ({
      ...p,
      jailFreeCards: p.jailFreeCards || 0,
      vacationTurns: p.vacationTurns || 0,
    })),
    properties: raw.properties || {},
    logs: raw.logs || [],
    dice: raw.dice || [1, 1],
    chanceIndex: raw.chanceIndex || 0,
    treasureIndex: raw.treasureIndex || 0,
    activeCard: raw.activeCard || null,
    taiXiuDuel: raw.taiXiuDuel
      ? {
          ...raw.taiXiuDuel,
          targetId: raw.taiXiuDuel.targetId || null,
          choice: raw.taiXiuDuel.choice || null,
          dice: raw.taiXiuDuel.dice || null,
          outcome: raw.taiXiuDuel.outcome || null,
          winnerId: raw.taiXiuDuel.winnerId || null,
        }
      : null,
    winnerId: raw.winnerId || null,
    lastEvent: raw.lastEvent || null,
    lastMove: raw.lastMove || null,
    pendingMove: raw.pendingMove || null,
    lastPurchased: raw.lastPurchased || null,
    turnDeadline: raw.turnDeadline || null,
    auction: raw.auction
      ? {
          ...raw.auction,
          highestBidderId: raw.auction.highestBidderId || null,
          passedPlayerIds: raw.auction.passedPlayerIds || [],
        }
      : null,
    trades: (raw.trades || []).map((t) => ({
      ...t,
      offerTileIds: t.offerTileIds || [],
      requestTileIds: t.requestTileIds || [],
    })),
  };
}

function sanitizeForFirebase<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

function RoomContent() {
  const params = useParams<{ roomId: string }>();
  const router = useRouter();
  const roomId = (params?.roomId || "").toUpperCase();

  const [myId, setMyId] = useState<string>("");
  const [myName, setMyName] = useState<string>("td");
  const [myColor, setMyColor] = useState<string>(PLAYER_COLORS[3]);
  const [room, setRoom] = useState<RoomData | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [selectedTile, setSelectedTile] = useState<Tile | null>(null);
  const [copied, setCopied] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [muted, setMuted] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [viewingTradeId, setViewingTradeId] = useState<string | null>(null);
  const [hoveredPlayerId, setHoveredPlayerId] = useState<string | null>(null);
  const [expandedBoard, setExpandedBoard] = useState(false);
  const [editingAppearance, setEditingAppearance] = useState(false);

  // Tùy chỉnh giao diện & Tự kéo chỉnh kích thước khung màn hình máy tính
  const [showUISettings, setShowUISettings] = useState(false);
  const [uiTheme, setUiTheme] = useState<UIThemeId>("purple");
  const [diceSkin, setDiceSkin] = useState<DiceSkin>("ivory");
  const [leftWidth, setLeftWidth] = useState<number>(244);
  const [rightWidth, setRightWidth] = useState<number>(288);
  const [chatHeightPx, setChatHeightPx] = useState<number | null>(null);
  const [boardScale, setBoardScale] = useState<number>(1);
  const [boardOffsetY, setBoardOffsetY] = useState<number>(0);

  const { micOn, micError, speakingMap, micPeers, toggleMic } = useVoiceChat(
    roomId,
    myId
  );

  const lastStateSigRef = useRef<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const leavingIntentionallyRef = useRef(false);

  useEffect(() => {
    let id = localStorage.getItem("ctp_player_id");
    if (!id) {
      id = "u_" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("ctp_player_id", id);
    }
    const savedName = localStorage.getItem("ctp_player_name") || "td";
    const savedColor =
      localStorage.getItem("ctp_player_color") || PLAYER_COLORS[3];
    const savedTheme =
      (localStorage.getItem("ctp_ui_theme") as UIThemeId) || "purple";
    const savedSkin =
      (localStorage.getItem("ctp_dice_skin") as DiceSkin) || "ivory";

    document.documentElement.setAttribute("data-theme", savedTheme);
    setMyId(id);
    setMyName(savedName);
    setMyColor(savedColor);
    setUiTheme(savedTheme);
    setDiceSkin(savedSkin);
  }, []);

  const handleSelectTheme = (theme: UIThemeId) => {
    setUiTheme(theme);
    localStorage.setItem("ctp_ui_theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  };

  const handleSelectDiceSkin = (skin: DiceSkin) => {
    setDiceSkin(skin);
    localStorage.setItem("ctp_dice_skin", skin);
  };

  const handleResetLayoutToFitPC = () => {
    setExpandedBoard(false);
    setLeftWidth(244);
    setRightWidth(288);
    setChatHeightPx(null);
    setBoardScale(1);
    setBoardOffsetY(0);
    sound.playClick();
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // ==================== HỆ THỐNG HIỆN DIỆN (PRESENCE) & ONDISCONNECT CHỐNG DÍNH PHÒNG ====================
  useEffect(() => {
    if (!roomId || !myId) return;

    const myPresenceRef = ref(db, `rooms/${roomId}/presence/${myId}`);
    const myLobbyRef = ref(db, `rooms/${roomId}/lobbyPlayers/${myId}`);

    // Khi đóng tab / tắt trình duyệt / mất mạng -> Firebase Server tự động xóa người chơi ngay lập tức!
    const dcPresence = onDisconnect(myPresenceRef);
    const dcLobby = onDisconnect(myLobbyRef);
    dcPresence.remove().catch(() => {});
    dcLobby.remove().catch(() => {});

    const writeHeartbeat = () => {
      if (!leavingIntentionallyRef.current) {
        set(myPresenceRef, Date.now()).catch(() => {});
      }
    };
    writeHeartbeat();
    const hbInterval = setInterval(writeHeartbeat, 10_000);

    return () => {
      clearInterval(hbInterval);
      dcPresence.cancel().catch(() => {});
      dcLobby.cancel().catch(() => {});
      remove(myPresenceRef).catch(() => {});
    };
  }, [roomId, myId]);

  // Lắng nghe dữ liệu phòng
  useEffect(() => {
    if (!roomId) return;
    const roomRef = ref(db, `rooms/${roomId}`);
    const unsub = onValue(roomRef, (snap) => {
      if (!snap.exists()) {
        if (leavingIntentionallyRef.current) {
          router.push("/");
          return;
        }
        setNotFound(true);
        setRoom(null);
      } else {
        setNotFound(false);
        const val = snap.val() as RoomData;
        setRoom(val);

        const gs = normalizeGameState(val.gameState);
        if (gs) {
          const sig = `${gs.logs?.[0]?.id || ""}_${gs.currentPlayerIndex}_${gs.turnPhase}_${gs.taiXiuDuel?.stage || ""}`;
          if (sig !== lastStateSigRef.current) {
            if (
              lastStateSigRef.current !== null &&
              gs.lastEvent &&
              gs.lastEvent !== "dice" &&
              gs.lastEvent !== "double"
            ) {
              sound.play(gs.lastEvent);
            }
            lastStateSigRef.current = sig;
          }
        }
      }
    });
    return () => unsub();
  }, [roomId, router]);

  // Tự động dọn người chơi mất kết nối khỏi sảnh & chuyển quyền Chủ phòng nếu Host thoát
  useEffect(() => {
    if (!room || !myId) return;
    const now = Date.now();
    const presence = room.presence || {};
    const lobbyMap = room.lobbyPlayers || {};

    // 1. Dọn người chơi thật đã mất tín hiệu > 40s trong sảnh chờ
    for (const lp of Object.values(lobbyMap)) {
      if (lp.isBot || lp.id === myId) continue;
      const lastSeen = presence[lp.id] || 0;
      const joinedLongAgo = now - (lp.joinedAt || 0) > 25_000;
      if (joinedLongAgo && (lastSeen === 0 || now - lastSeen > PRESENCE_STALE_MS)) {
        remove(ref(db, `rooms/${roomId}/lobbyPlayers/${lp.id}`)).catch(() => {});
      }
    }

    // 2. Nếu Chủ phòng cũ đã thoát hẳn, tự chuyển Host sang người thật đang online đầu tiên
    const hostLastSeen = presence[room.hostId] || 0;
    const hostOffline =
      room.hostId !== myId &&
      now - (room.createdAt || 0) > 25_000 &&
      (hostLastSeen === 0 || now - hostLastSeen > PRESENCE_STALE_MS);

    if (hostOffline) {
      const onlineHumanIds = Object.keys(presence)
        .filter((pid) => now - (presence[pid] || 0) < PRESENCE_STALE_MS)
        .sort();
      if (onlineHumanIds[0] === myId) {
        set(ref(db, `rooms/${roomId}/hostId`), myId).catch(() => {});
      }
    }
  }, [room, myId, roomId]);

  const chatCount = Object.keys(room?.chat || {}).length;
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatCount]);

  // Chủ phòng điều khiển Bot AI (hỗ trợ cả Lãnh địa Tài Xỉu 1v1!)
  useEffect(() => {
    if (!room || !myId) return;
    if (room.hostId !== myId) return;
    const gs = normalizeGameState(room.gameState);
    if (!gs || gs.phase !== "playing") return;

    const hopSteps = Math.abs(gs.lastMove?.steps || 6);
    const delayMs =
      gs.turnPhase === "moving"
        ? 1350 + hopSteps * 105 + 160
        : gs.turnPhase === "duel"
        ? gs.taiXiuDuel?.stage === "revealed"
          ? 2800
          : 1500
        : gs.turnPhase === "action" || gs.turnPhase === "end"
        ? 1350
        : 1150;

    const timer = setTimeout(() => {
      const next = stepBotActions(gs);
      if (next !== gs) {
        set(ref(db, `rooms/${roomId}/gameState`), sanitizeForFirebase(next));
      }
    }, delayMs);

    return () => clearTimeout(timer);
  }, [room, myId, roomId]);

  // Chủ phòng kiểm tra giới hạn 3 phút
  useEffect(() => {
    if (!room || !myId) return;
    if (room.hostId !== myId) return;
    const gs = normalizeGameState(room.gameState);
    if (!gs || gs.phase !== "playing" || !gs.turnDeadline) return;

    const interval = setInterval(() => {
      if (gs.turnDeadline && Date.now() >= gs.turnDeadline) {
        const next = handleTurnTimeout(gs);
        if (next !== gs) {
          set(ref(db, `rooms/${roomId}/gameState`), sanitizeForFirebase(next));
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [room, myId, roomId]);

  const toggleSound = () => {
    sound.muted = !muted;
    setMuted(!muted);
  };

  // Kéo chỉnh độ rộng cột Trái / Phải / Chiều cao khung Chat / Sân chơi
  const startHorizontalResize = (
    side: "left" | "right",
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    const startX = e.clientX;
    const startVal = side === "left" ? leftWidth : rightWidth;

    const onMove = (ev: PointerEvent) => {
      const delta = ev.clientX - startX;
      if (side === "left") {
        setLeftWidth(Math.min(390, Math.max(185, startVal + delta)));
      } else {
        setRightWidth(Math.min(420, Math.max(215, startVal - delta)));
      }
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const startChatHeightResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const baseH = chatHeightPx ?? 340;
    const onMove = (ev: PointerEvent) => {
      const delta = startY - ev.clientY;
      setChatHeightPx(Math.min(620, Math.max(140, baseH + delta)));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const startBoardVerticalDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const baseOffset = boardOffsetY;
    const onMove = (ev: PointerEvent) => {
      setBoardOffsetY(
        Math.min(180, Math.max(-180, baseOffset + (ev.clientY - startY)))
      );
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  if (notFound) {
    return (
      <main className="theme-shell flex min-h-screen flex-col items-center justify-center space-y-4 px-4 text-center">
        <div className="text-3xl font-black">
          P35 <span className="text-lg text-[#9d8df1]">by td</span>
        </div>
        <p className="text-base font-semibold text-gray-300">
          Phòng <b className="text-purple-300">{roomId}</b> đã giải tán hoặc không tồn tại.
        </p>
        <button
          onClick={() => router.push("/")}
          className="rounded-2xl bg-[#7c4dff] px-6 py-3 text-sm font-bold text-white hover:bg-[#8d62ff] transition"
        >
          Về trang chủ
        </button>
      </main>
    );
  }

  if (!room || !myId) {
    return <LoadingScreen message="Loading game..." />;
  }

  const gameState = normalizeGameState(room.gameState);
  const isHost = room.hostId === myId;
  const lobbyList: LobbyPlayer[] = Object.values(room.lobbyPlayers || {}).sort(
    (a, b) => a.joinedAt - b.joinedAt
  );
  const isJoinedLobby = Boolean(room.lobbyPlayers?.[myId]);
  const currentMap =
    MAPS.find((m) => m.id === (gameState?.mapId || room.mapId)) || MAPS[0];

  const cashRec = getRecommendedStartingCash(currentMap);

  const currentPlayer =
    gameState && gameState.phase === "playing"
      ? gameState.players[gameState.currentPlayerIndex]
      : null;
  const isMyTurn = Boolean(currentPlayer && currentPlayer.id === myId);
  const amIAlive = Boolean(
    gameState?.players.find((p) => p.id === myId && !p.bankrupt)
  );
  const myInGamePlayer = gameState?.players.find((p) => p.id === myId);
  const canBuildNow = Boolean(
    isMyTurn &&
      myInGamePlayer &&
      !(myInGamePlayer.vacationTurns || 0) &&
      currentMap.tiles[myInGamePlayer.position]?.type !== "vacation"
  );

  const chatList: ChatMessage[] = Object.values(room.chat || {}).sort(
    (a, b) => a.createdAt - b.createdAt
  );

  const viewingTrade =
    viewingTradeId && gameState
      ? gameState.trades.find((t) => t.id === viewingTradeId) || null
      : null;

  const pushGameState = async (next: GameState) => {
    await set(ref(db, `rooms/${roomId}/gameState`), sanitizeForFirebase(next));
  };

  // RỜI PHÒNG SẠCH SẼ: Xóa người chơi ngay lập tức; nếu không còn người thật nào trong phòng thì XÓA PHÒNG LUÔN!
  const handleLeaveRoom = async () => {
    leavingIntentionallyRef.current = true;
    const now = Date.now();
    const presence = room.presence || {};
    const otherOnlineHumans = Object.keys(presence).filter(
      (pid) => pid !== myId && now - (presence[pid] || 0) < PRESENCE_STALE_MS
    );
    const remainingHumanLobby = lobbyList.filter(
      (p) => !p.isBot && p.id !== myId
    );

    try {
      if (otherOnlineHumans.length === 0 && remainingHumanLobby.length === 0) {
        // Mình là người thật cuối cùng -> xóa sạch phòng khỏi Firebase luôn!
        await remove(ref(db, `rooms/${roomId}`));
      } else {
        await remove(ref(db, `rooms/${roomId}/presence/${myId}`));
        await remove(ref(db, `rooms/${roomId}/lobbyPlayers/${myId}`));
        if (isHost) {
          const nextHost =
            otherOnlineHumans[0] || remainingHumanLobby[0]?.id || "";
          if (nextHost) {
            await set(ref(db, `rooms/${roomId}/hostId`), nextHost);
          }
        }
        if (gameState && gameState.phase === "playing") {
          const nextGs = removePlayerFromMatch(gameState, myId);
          await pushGameState(nextGs);
        }
      }
    } catch {}
    router.push("/");
  };

  // XÓA HẲN PHÒNG (Dành cho Chủ phòng)
  const handleDeleteRoom = async () => {
    if (!isHost) return;
    leavingIntentionallyRef.current = true;
    await remove(ref(db, `rooms/${roomId}`)).catch(() => {});
    router.push("/");
  };

  const handleResetToLobby = async () => {
    if (!isHost) return;
    setSelectedTile(null);
    setShowTradeModal(false);
    setViewingTradeId(null);
    await set(ref(db, `rooms/${roomId}/gameState`), null);
  };

  const usedColorsByOthers = lobbyList
    .filter((p) => p.id !== myId)
    .map((p) => p.color);

  const handleJoinOrSaveAppearance = async () => {
    if (!isJoinedLobby && lobbyList.length >= room.rules.maxPlayers) return;
    const chosenColor = usedColorsByOthers.includes(myColor)
      ? PLAYER_COLORS.find((c) => !usedColorsByOthers.includes(c)) || myColor
      : myColor;

    const cleanName = myName.trim() || "td";
    localStorage.setItem("ctp_player_name", cleanName);
    localStorage.setItem("ctp_player_color", chosenColor);

    await set(ref(db, `rooms/${roomId}/presence/${myId}`), Date.now());
    await set(ref(db, `rooms/${roomId}/lobbyPlayers/${myId}`), {
      id: myId,
      name: cleanName,
      color: chosenColor,
      joinedAt: room.lobbyPlayers?.[myId]?.joinedAt || Date.now(),
      isBot: false,
    });
    setEditingAppearance(false);
  };

  const handleUpdateRules = async (patch: Partial<GameRules>) => {
    if (!isHost || gameState) return;
    await update(ref(db, `rooms/${roomId}/rules`), patch);
  };

  const handleTogglePrivate = async () => {
    if (!isHost || gameState) return;
    await set(ref(db, `rooms/${roomId}/isPrivate`), !room.isPrivate);
  };

  const handleSelectMap = async (mapId: string) => {
    if (!isHost || gameState) return;
    await set(ref(db, `rooms/${roomId}/mapId`), mapId);
  };

  const handleAddBot = async () => {
    if (!isHost || gameState || lobbyList.length >= room.rules.maxPlayers)
      return;
    const usedColors = lobbyList.map((p) => p.color);
    const botColor =
      PLAYER_COLORS.find((c) => !usedColors.includes(c)) ||
      PLAYER_COLORS[lobbyList.length % PLAYER_COLORS.length];
    const botNum = lobbyList.filter((p) => p.isBot).length + 1;
    const botId = `bot_${Date.now().toString(36)}`;

    await set(ref(db, `rooms/${roomId}/lobbyPlayers/${botId}`), {
      id: botId,
      name: `Bot P35 #${botNum}`,
      color: botColor,
      joinedAt: Date.now(),
      isBot: true,
    });
  };

  const handleRemoveBot = async (botId: string) => {
    if (!isHost || gameState) return;
    await remove(ref(db, `rooms/${roomId}/lobbyPlayers/${botId}`));
  };

  const handleStartGame = async () => {
    if (!isHost || lobbyList.length < 2) return;
    const initial = createInitialGameState(
      room.mapId,
      room.rules,
      lobbyList.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: Boolean(p.isBot),
      }))
    );
    await pushGameState(initial);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    const me = room.lobbyPlayers?.[myId];
    const msgRef = push(ref(db, `rooms/${roomId}/chat`));
    await set(msgRef, {
      id: msgRef.key || Date.now().toString(),
      senderName: me?.name || myName || "Khách",
      senderColor: me?.color || "#9d8df1",
      text,
      createdAt: Date.now(),
    });
    setChatInput("");
  };

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const myOwnedTiles =
    gameState && myId
      ? currentMap.tiles.filter(
          (t) => gameState.properties[t.id]?.ownerId === myId
        )
      : [];

  const startingCashTr = Math.round(room.rules.startingCash / 1_000_000);

  const showAppearanceModal =
    !gameState && (!isJoinedLobby || editingAppearance);

  const appearanceSelectorNode = showAppearanceModal ? (
    <div className="flex w-full max-w-sm flex-col items-center space-y-6 text-center">
      <div className="space-y-1">
        <h3 className="text-base sm:text-lg font-bold text-white">
          Select your player appearance:
        </h3>
        <p className="text-xs text-[#9b8ec0]">
          Chọn nhân vật phát sáng và tên hiển thị của bạn
        </p>
      </div>

      <input
        value={myName}
        onChange={(e) => setMyName(e.target.value)}
        placeholder="Tên hiển thị..."
        maxLength={18}
        className="w-56 rounded-xl border border-white/15 bg-[#1b1430]/90 px-4 py-2 text-center text-sm font-bold text-white focus:border-purple-400 focus:outline-none"
      />

      <div className="grid grid-cols-4 gap-4 sm:gap-5 py-1">
        {PLAYER_COLORS.map((color) => {
          const taken = usedColorsByOthers.includes(color);
          const selected = myColor === color;
          return (
            <button
              key={color}
              type="button"
              disabled={taken}
              onClick={() => setMyColor(color)}
              className={`relative flex items-center justify-center rounded-full p-1 transition-transform duration-200 ${
                taken
                  ? "opacity-20 cursor-not-allowed scale-75"
                  : selected
                  ? "scale-125"
                  : "opacity-80 hover:opacity-100 hover:scale-110"
              }`}
            >
              <PlayerAvatar color={color} size="lg" glow={selected} />
            </button>
          );
        })}
      </div>

      <button
        onClick={handleJoinOrSaveAppearance}
        disabled={!isJoinedLobby && lobbyList.length >= room.rules.maxPlayers}
        className="inline-flex items-center gap-2 rounded-xl bg-[#7c4dff] px-7 py-3 text-sm font-extrabold text-white shadow-[0_8px_28px_rgba(124,77,255,0.5)] hover:bg-[#8d62ff] disabled:opacity-40 transition"
      >
        <span>{isJoinedLobby ? "Lưu ngoại hình" : "Join game"}</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  ) : null;

  const effectiveLeftW = expandedBoard ? 196 : leftWidth;
  const effectiveRightW = expandedBoard ? 232 : rightWidth;

  return (
    <main className="theme-shell min-h-screen lg:h-screen lg:overflow-hidden p-1.5">
      <div
        style={
          {
            "--left-col": `${effectiveLeftW}px`,
            "--right-col": `${effectiveRightW}px`,
          } as React.CSSProperties
        }
        className="mx-auto flex h-full w-full flex-col gap-2 lg:flex-row lg:items-stretch lg:gap-0"
      >
        {/* ==================== CỘT TRÁI (CÓ THỂ KÉO RỘNG HẸP & KÉO LÊN XUỐNG KHUNG CHAT!) ==================== */}
        <aside
          style={{ width: undefined }}
          className="flex w-full shrink-0 flex-col gap-2 lg:h-[calc(100vh-12px)] lg:w-[var(--left-col)] lg:overflow-hidden"
        >
          <div className="theme-panel shrink-0 rounded-2xl border border-white/[0.07] bg-[#181229] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline">
                <button
                  onClick={handleLeaveRoom}
                  title="Rời phòng về trang chủ"
                  className="text-left group"
                >
                  <span className="text-2xl font-black tracking-tight text-white group-hover:text-purple-400 transition">
                    P35
                  </span>
                  <span className="ml-1.5 text-xs font-extrabold text-[#9d8df1]">
                    by td
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                <span className="rounded-lg bg-purple-500/15 px-2 py-0.5 text-[10px] font-mono font-bold text-purple-300">
                  #{roomId}
                </span>
                <button
                  onClick={handleLeaveRoom}
                  title="Rời phòng (nếu phòng trống sẽ tự xóa)"
                  className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500 hover:text-white transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
                {isHost && (
                  <button
                    onClick={handleDeleteRoom}
                    title="Xóa hẳn phòng này"
                    className="rounded-lg bg-rose-600/20 p-1.5 text-rose-300 hover:bg-rose-600 hover:text-white transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={toggleMic}
                title={
                  micOn
                    ? "Đang bật Micro đàm thoại (Bấm để tắt)"
                    : "Bật Micro giao tiếp với phòng"
                }
                className={`flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
                  micOn
                    ? "bg-emerald-600 text-white shadow-[0_0_18px_rgba(16,185,129,0.5)]"
                    : "bg-white/[0.06] text-gray-300 hover:bg-white/10"
                }`}
              >
                {micOn ? (
                  <>
                    <Mic className="h-3.5 w-3.5 animate-pulse" /> Mic ON
                  </>
                ) : (
                  <>
                    <MicOff className="h-3.5 w-3.5 text-gray-400" /> Mic
                  </>
                )}
              </button>

              <button
                onClick={toggleSound}
                title={muted ? "Bật âm thanh game" : "Tắt âm thanh game"}
                className="rounded-xl bg-white/[0.06] p-2 text-gray-300 hover:bg-white/10 transition"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-purple-400" />
                )}
              </button>

              <button
                onClick={() => setShowUISettings(true)}
                title="Cài đặt Giao diện (Tối / Sáng / Tím...) & Cân chỉnh màn hình"
                className="rounded-xl bg-purple-500/20 p-2 text-purple-300 hover:bg-purple-500/35 transition"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>

              {gameState && isHost && (
                <button
                  onClick={handleResetToLobby}
                  title="Về sảnh chờ / Đổi luật"
                  className="rounded-xl bg-white/[0.06] p-2 text-gray-300 hover:bg-white/10 transition"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>

            {micError && (
              <p className="rounded-lg bg-rose-950/60 px-2.5 py-1.5 text-[10px] text-rose-300">
                {micError}
              </p>
            )}
          </div>

          <div className="theme-panel shrink-0 rounded-2xl border border-white/[0.07] bg-[#181229] p-3 space-y-1.5">
            <div className="text-[11px] font-semibold text-[#9b8ec0]">
              Share this game
            </div>
            <div className="flex items-center gap-1.5">
              <div className="theme-sub flex-1 truncate rounded-xl bg-[#110c1d] px-2.5 py-1.5 text-[11px] font-mono text-gray-300">
                p35.td/room/{roomId}
              </div>
              <button
                onClick={handleCopyInvite}
                className="flex shrink-0 items-center gap-1 rounded-xl bg-[#7c4dff] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#8d62ff] transition"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>

          {!gameState && isHost && (
            <div className="theme-panel shrink-0 rounded-2xl border border-purple-500/25 bg-[#181229] p-3 space-y-2">
              <button
                onClick={handleStartGame}
                disabled={lobbyList.length < 2}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7c4dff] py-2.5 text-sm font-extrabold text-white shadow-lg shadow-purple-600/30 hover:bg-[#8d62ff] disabled:opacity-40 transition"
              >
                <Play className="h-4 w-4" />
                {lobbyList.length < 2
                  ? "Cần ít nhất 2 người"
                  : "Bắt đầu ván đấu"}
              </button>
              {lobbyList.length < room.rules.maxPlayers && (
                <button
                  onClick={handleAddBot}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-bold text-purple-300 hover:bg-white/10 transition"
                >
                  <Bot className="h-4 w-4 text-purple-400" /> + Thêm Bot AI
                </button>
              )}
            </div>
          )}

          {/* Thanh nắm KÉO LÊN KÉO XUỐNG điều chỉnh chiều cao Khung Chat */}
          <div
            onPointerDown={startChatHeightResize}
            title="Giữ chuột kéo lên / kéo xuống để chỉnh chiều cao khung Chat"
            className="hidden lg:flex h-3 shrink-0 cursor-row-resize items-center justify-center rounded-full hover:bg-purple-500/25 transition"
          >
            <GripHorizontal className="h-3.5 w-3.5 text-gray-500" />
          </div>

          {/* Khung Chat */}
          <div
            style={
              chatHeightPx
                ? { height: `${chatHeightPx}px`, flex: "none" }
                : undefined
            }
            className="theme-panel flex min-h-[160px] flex-1 flex-col rounded-2xl border border-white/[0.07] bg-[#181229] p-3 overflow-hidden"
          >
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#9b8ec0]">
              <span>Chat</span>
              {chatHeightPx !== null && (
                <button
                  type="button"
                  onClick={() => setChatHeightPx(null)}
                  className="text-[10px] font-semibold text-purple-400 hover:underline"
                >
                  Tự giãn
                </button>
              )}
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {chatList.length === 0 ? (
                <div className="flex h-full items-center justify-center text-[11px] text-gray-500">
                  No messages yet
                </div>
              ) : (
                chatList.map((msg) => (
                  <div
                    key={msg.id}
                    className="theme-sub rounded-xl bg-[#120d1d]/80 px-2.5 py-1.5 break-words"
                  >
                    <span
                      className="font-bold"
                      style={{ color: msg.senderColor }}
                    >
                      {msg.senderName}:{" "}
                    </span>
                    <span className="text-gray-200">{msg.text}</span>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSendChat} className="mt-2 flex gap-1.5">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn tin..."
                className="theme-sub flex-1 rounded-xl border border-white/10 bg-[#110c1d] px-3 py-2 text-xs text-white focus:border-purple-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#7c4dff] px-3 text-white hover:bg-[#8d62ff] transition"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </aside>

        {/* Thanh kéo dọc chỉnh độ rộng Cột Trái */}
        <div
          onPointerDown={(e) => startHorizontalResize("left", e)}
          title="Giữ kéo qua trái/phải để chỉnh độ rộng cột Chat"
          className="hidden lg:flex w-2.5 shrink-0 cursor-col-resize items-center justify-center hover:bg-purple-500/20 transition"
        >
          <div className="h-12 w-0.5 rounded-full bg-white/15" />
        </div>

        {/* ==================== CỘT GIỮA: SÂN CHƠI TỰ CÂN BẰNG + THANH KÉO THU PHÓNG NHANH ==================== */}
        <section className="relative flex min-w-0 flex-1 items-center justify-center overflow-hidden">
          {/* Cụm điều khiển nhanh Sân chơi ở góc trên trái bàn cờ: Kéo lên xuống, Thu phóng & Về đúng khung màn hình PC */}
          <div className="absolute top-2 left-2 z-30 hidden lg:flex items-center gap-1 rounded-xl border border-white/15 bg-black/65 px-2 py-1 text-[11px] text-gray-200 backdrop-blur">
            <button
              type="button"
              onClick={() =>
                setBoardScale((s) => Math.max(0.7, Number((s - 0.06).toFixed(2))))
              }
              title="Thu nhỏ sân chơi"
              className="rounded p-1 hover:bg-white/15"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[38px] text-center font-mono text-[10px] font-bold">
              {Math.round(boardScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setBoardScale((s) => Math.min(1.4, Number((s + 0.06).toFixed(2))))
              }
              title="Phóng to sân chơi"
              className="rounded p-1 hover:bg-white/15"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onPointerDown={startBoardVerticalDrag}
              title="Giữ chuột kéo sân chơi lên / xuống"
              className="cursor-ns-resize rounded p-1 text-purple-300 hover:bg-white/15"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
            </button>
            {(boardScale !== 1 ||
              boardOffsetY !== 0 ||
              leftWidth !== 244 ||
              rightWidth !== 288 ||
              chatHeightPx !== null ||
              expandedBoard) && (
              <button
                type="button"
                onClick={handleResetLayoutToFitPC}
                title="Tự chỉnh về đúng chuẩn khung màn hình máy tính"
                className="ml-0.5 inline-flex items-center gap-1 rounded-lg bg-[#7c4dff] px-2 py-0.5 text-[10px] font-extrabold text-white hover:bg-[#8d62ff]"
              >
                <Monitor className="h-3 w-3" /> Chuẩn khung PC
              </button>
            )}
          </div>

          <Board
            map={currentMap}
            gameState={gameState}
            lobbyPlayers={lobbyList}
            hostId={room.hostId}
            roomId={roomId}
            myId={myId}
            isHost={isHost}
            expanded={expandedBoard}
            boardScale={boardScale}
            boardOffsetY={boardOffsetY}
            diceSkin={diceSkin}
            hoveredPlayerId={hoveredPlayerId}
            onHoverPlayer={setHoveredPlayerId}
            onToggleExpand={() => setExpandedBoard(!expandedBoard)}
            selectedTile={selectedTile}
            preGameOverlay={appearanceSelectorNode}
            onSelectTile={setSelectedTile}
            canControl={isMyTurn}
            onRoll={(manualBowl) => {
              if (!gameState || !isMyTurn) return;
              pushGameState(
                manualBowl
                  ? shakeBowlForRoll(gameState)
                  : rollDiceAndMove(gameState)
              );
            }}
            onRevealBowl={() => {
              if (!gameState || !isMyTurn) return;
              pushGameState(revealBowlAndMove(gameState));
            }}
            onMovementComplete={() => {
              if (!gameState || !isMyTurn || gameState.turnPhase !== "moving")
                return;
              pushGameState(completeMovement(gameState));
            }}
            onPayJail={() =>
              gameState && isMyTurn && pushGameState(payJailFine(gameState))
            }
            onUseJailCard={() =>
              gameState && isMyTurn && pushGameState(useJailFreeCard(gameState))
            }
            onWaitJail={() =>
              gameState && isMyTurn && pushGameState(waitInPrison(gameState))
            }
            onBuy={() =>
              gameState && isMyTurn && pushGameState(buyCurrentTile(gameState))
            }
            onSkip={() =>
              gameState && isMyTurn && pushGameState(skipBuying(gameState))
            }
            onEndTurn={() =>
              gameState && isMyTurn && pushGameState(endTurn(gameState))
            }
            onCloseCard={() =>
              gameState &&
              isMyTurn &&
              pushGameState({ ...gameState, activeCard: null })
            }
            onBid={(inc) =>
              gameState && pushGameState(placeAuctionBid(gameState, myId, inc))
            }
            onPassAuction={() =>
              gameState && pushGameState(passAuction(gameState, myId))
            }
            onSelectDuelTarget={(targetId) =>
              gameState &&
              pushGameState(selectTaiXiuTarget(gameState, myId, targetId))
            }
            onSubmitDuelChoice={(choice) =>
              gameState &&
              pushGameState(submitTaiXiuChoice(gameState, myId, choice))
            }
            onCloseDuel={() =>
              gameState && pushGameState(closeTaiXiuDuel(gameState))
            }
            onBuildHouse={(tid) =>
              gameState &&
              canBuildNow &&
              pushGameState(buildHouse(gameState, tid))
            }
            onSellHouse={(tid) =>
              gameState && isMyTurn && pushGameState(sellHouse(gameState, tid))
            }
            onToggleMortgage={(tid) =>
              gameState &&
              isMyTurn &&
              pushGameState(toggleMortgage(gameState, tid))
            }
            onResetToLobby={handleResetToLobby}
          />
        </section>

        {/* Thanh kéo dọc chỉnh độ rộng Cột Phải */}
        <div
          onPointerDown={(e) => startHorizontalResize("right", e)}
          title="Giữ kéo qua trái/phải để chỉnh độ rộng cột Bảng xếp hạng"
          className="hidden lg:flex w-2.5 shrink-0 cursor-col-resize items-center justify-center hover:bg-purple-500/20 transition"
        >
          <div className="h-12 w-0.5 rounded-full bg-white/15" />
        </div>

        {/* ==================== CỘT PHẢI ==================== */}
        <aside className="flex w-full shrink-0 flex-col gap-2 lg:h-[calc(100vh-12px)] lg:w-[var(--right-col)] lg:overflow-y-auto pr-0.5">
          {!gameState ? (
            <>
              <div className="theme-panel rounded-2xl border border-white/[0.07] bg-[#181229] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#9b8ec0]">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" /> Players ({lobbyList.length}/
                    {room.rules.maxPlayers})
                  </span>
                </div>

                {lobbyList.length === 0 ? (
                  <p className="py-2 text-xs text-gray-500">
                    Hãy chọn ngoại hình nhân vật trên bàn cờ để tham gia!
                  </p>
                ) : (
                  lobbyList.map((p) => {
                    const isSpeaking = Boolean(speakingMap[p.id]);
                    const hasMic = Boolean(micPeers[p.id]);
                    return (
                      <div
                        key={p.id}
                        className="theme-sub flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#211938] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar
                            color={p.color}
                            size="sm"
                            glow
                            speaking={isSpeaking}
                          />
                          <div className="flex items-center gap-1.5 font-bold text-white">
                            <span>{p.name}</span>
                            {hasMic && (
                              <Mic
                                className={`h-3 w-3 ${
                                  isSpeaking
                                    ? "text-emerald-400 animate-bounce"
                                    : "text-emerald-400/60"
                                }`}
                              />
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {p.id === myId && (
                            <button
                              onClick={() => setEditingAppearance(true)}
                              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-semibold text-gray-200 hover:bg-white/15"
                            >
                              <Palette className="h-3 w-3" /> Đổi màu
                            </button>
                          )}
                          {p.id === room.hostId && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                              <Crown className="h-3 w-3" /> Host
                            </span>
                          )}
                          {p.isBot && (
                            <>
                              <span className="rounded-lg bg-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-purple-300">
                                BOT
                              </span>
                              {isHost && (
                                <button
                                  onClick={() => handleRemoveBot(p.id)}
                                  className="rounded p-1 text-gray-400 hover:text-rose-400"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="theme-panel rounded-2xl border border-white/[0.07] bg-[#181229] p-4 space-y-4 text-xs">
                <div className="flex items-center justify-between font-bold text-[#9b8ec0]">
                  <span className="flex items-center gap-1.5">
                    <Settings className="h-3.5 w-3.5" /> Game settings
                  </span>
                  {!isHost && (
                    <span className="text-[10px] text-gray-500">Chỉ xem</span>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-white">Maximum players</div>
                    <div className="text-[10px] text-gray-400">
                      Số người tối đa trong bàn
                    </div>
                  </div>
                  <select
                    disabled={!isHost}
                    value={room.rules.maxPlayers}
                    onChange={(e) =>
                      handleUpdateRules({
                        maxPlayers: Math.max(
                          lobbyList.length,
                          Number(e.target.value)
                        ),
                      })
                    }
                    className="theme-sub rounded-xl border border-white/10 bg-[#241b3d] px-3 py-1.5 font-bold text-white"
                  >
                    {[2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-gray-400" />
                    <div>
                      <div className="font-semibold text-white">Private room</div>
                      <div className="text-[10px] text-gray-400">
                        Chỉ vào được bằng mã / link mời
                      </div>
                    </div>
                  </div>
                  <button
                    disabled={!isHost}
                    onClick={handleTogglePrivate}
                    className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                      room.isPrivate
                        ? "bg-[#7c4dff] justify-end"
                        : "bg-gray-700 justify-start"
                    }`}
                  >
                    <span className="h-4 w-4 rounded-full bg-white shadow" />
                  </button>
                </div>

                {/* TIỀN KHỞI ĐIỂM + NÚT GỢI Ý THEO BẢN ĐỒ */}
                <div className="space-y-2 border-t border-white/[0.07] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-white">
                      <Coins className="h-3.5 w-3.5 text-amber-400" /> Tiền khởi điểm
                    </span>
                    <span className="font-extrabold text-amber-400">
                      {formatVNDShort(room.rules.startingCash)}
                    </span>
                  </div>

                  {/* Nút Gợi ý số tiền phù hợp với Map đang chọn */}
                  <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2.5 space-y-1.5">
                    <div className="flex items-start gap-1.5 text-[11px] leading-snug text-amber-200">
                      <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-400 mt-0.5" />
                      <span>
                        Gợi ý cho <b>{currentMap.name}</b>:{" "}
                        <b className="text-amber-300">
                          {cashRec.recommendedTr} Triệu ₫
                        </b>{" "}
                        <span className="text-[10px] opacity-85">
                          ({cashRec.multiplierText}:{" "}
                          {formatVNDShort(cashRec.maxTilePrice)})
                        </span>
                      </span>
                    </div>
                    {isHost &&
                      room.rules.startingCash !== cashRec.recommended && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateRules({
                              startingCash: cashRec.recommended,
                            })
                          }
                          className="w-full rounded-lg bg-amber-400 py-1 text-[11px] font-black text-[#161026] hover:bg-amber-300 transition"
                        >
                          Áp dụng mức gợi ý {cashRec.recommendedTr} Tr
                        </button>
                      )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={10}
                      max={10000}
                      step={10}
                      disabled={!isHost}
                      value={startingCashTr}
                      onChange={(e) => {
                        const valTr = Math.max(
                          10,
                          Math.min(10000, Number(e.target.value) || 10)
                        );
                        handleUpdateRules({ startingCash: valTr * 1_000_000 });
                      }}
                      className="theme-sub w-full rounded-xl border border-white/10 bg-[#110c1d] px-3 py-1.5 text-xs font-bold text-amber-400 focus:border-purple-400 focus:outline-none disabled:opacity-60"
                    />
                    <span className="shrink-0 text-[11px] font-bold text-gray-400">
                      Triệu ₫
                    </span>
                  </div>

                  {isHost && (
                    <div className="flex flex-wrap gap-1">
                      {[100, 150, 220, 300, 500, 1000].map((tr) => (
                        <button
                          key={tr}
                          type="button"
                          onClick={() =>
                            handleUpdateRules({ startingCash: tr * 1_000_000 })
                          }
                          className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                            startingCashTr === tr
                              ? "bg-[#7c4dff] text-white"
                              : "bg-white/5 text-gray-400 hover:bg-white/15 hover:text-white"
                          }`}
                        >
                          {tr >= 1000 ? `${tr / 1000} Tỷ` : `${tr} Tr`}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Danh sách 9 Bản đồ */}
                <div className="space-y-2 border-t border-white/[0.07] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-white">
                      <MapIcon className="h-3.5 w-3.5 text-purple-400" /> Chọn Bản đồ ({MAPS.length} map)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
                    {MAPS.map((m) => {
                      const recM = getRecommendedStartingCash(m);
                      return (
                        <button
                          key={m.id}
                          disabled={!isHost}
                          onClick={() => handleSelectMap(m.id)}
                          className={`rounded-xl border p-2 text-left transition ${
                            m.id === room.mapId
                              ? "border-purple-400 bg-purple-600/20 text-white"
                              : "theme-sub border-white/5 bg-[#120d1d] text-gray-300 hover:border-white/20"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[11px] font-extrabold">
                              {m.name}
                            </span>
                            <span className="shrink-0 rounded-md bg-purple-500/20 px-1.5 py-0.5 text-[9px] font-bold text-purple-300">
                              Gợi ý: {recM.recommendedTr} Tr
                            </span>
                          </div>
                          <div className="mt-0.5 line-clamp-1 text-[10px] text-gray-400">
                            {m.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 border-t border-white/[0.07] pt-3">
                  <div className="font-semibold text-[#9b8ec0]">
                    Gameplay rules
                  </div>
                  {[
                    { key: "x2FullSet", label: "x2 tiền thuê đủ bộ màu" },
                    { key: "vacationCash", label: "Hũ thưởng Nghỉ dưỡng" },
                    { key: "auction", label: "Đấu giá khi bỏ qua đất" },
                    { key: "noRentInPrison", label: "Ở tù không thu tiền thuê" },
                    { key: "mortgage", label: "Cầm cố tài sản (50%)" },
                    { key: "evenBuild", label: "Xây nhà đồng đều" },
                    { key: "randomizeOrder", label: "Xáo trộn lượt đi" },
                  ].map((item) => {
                    const k = item.key as keyof GameRules;
                    const active = Boolean(room.rules[k]);
                    return (
                      <button
                        key={item.key}
                        disabled={!isHost}
                        onClick={() => handleUpdateRules({ [k]: !active })}
                        className="flex w-full items-center justify-between py-1 text-left disabled:opacity-75"
                      >
                        <span className="text-gray-300">{item.label}</span>
                        <span
                          className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
                            active
                              ? "bg-[#7c4dff] justify-end"
                              : "bg-gray-700 justify-start"
                          }`}
                        >
                          <span className="h-4 w-4 rounded-full bg-white shadow" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Danh sách người chơi trong trận */}
              <div className="theme-panel rounded-2xl border border-white/[0.07] bg-[#181229] p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px] text-[#9b8ec0]">
                  <span className="font-bold uppercase tracking-wider">
                    Tỷ phú trong bàn
                  </span>
                  <span>Di chuột vào ảnh để soi đất</span>
                </div>

                {gameState.players.map((p, idx) => {
                  const isTurn =
                    idx === gameState.currentPlayerIndex &&
                    gameState.phase === "playing";
                  const netWorth = calculatePlayerNetWorth(
                    currentMap,
                    gameState,
                    p.id
                  );
                  const isSpeaking = Boolean(speakingMap[p.id]);
                  const hasMic = Boolean(micPeers[p.id]);
                  const isHovered = hoveredPlayerId === p.id;

                  return (
                    <div
                      key={p.id}
                      onMouseEnter={() =>
                        !p.bankrupt && setHoveredPlayerId(p.id)
                      }
                      onMouseLeave={() => setHoveredPlayerId(null)}
                      style={{
                        borderColor:
                          isHovered || isTurn ? p.color : undefined,
                        boxShadow: isHovered
                          ? `0 0 24px ${p.color}65, inset 0 0 14px ${p.color}30`
                          : isTurn
                          ? `0 0 20px ${p.color}40, inset 0 0 10px ${p.color}20`
                          : undefined,
                      }}
                      className={`theme-sub flex items-center justify-between rounded-2xl border p-2.5 transition-all cursor-pointer ${
                        p.bankrupt
                          ? "border-white/5 bg-black/30 opacity-35 line-through cursor-default"
                          : isHovered
                          ? "bg-[#2a1f47] scale-[1.01]"
                          : isTurn
                          ? "bg-[#241b3d]"
                          : "border-white/[0.06] bg-[#1d1632]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar
                          color={p.color}
                          size="sm"
                          glow={isTurn || isHovered}
                          speaking={isSpeaking}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-xs font-bold text-white truncate">
                            <span className="truncate">{p.name}</span>
                            {p.id === room.hostId && (
                              <Crown className="h-3 w-3 shrink-0 text-amber-400" />
                            )}
                            {p.inPrison && (
                              <span
                                title={`Đang ở tù (${p.prisonTurns}/3)`}
                                className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1 text-[9px] text-amber-400"
                              >
                                <Lock className="h-2.5 w-2.5" />
                                {p.prisonTurns}/3
                              </span>
                            )}
                            {(p.vacationTurns || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1 text-[9px] text-emerald-400">
                                <Palmtree className="h-2.5 w-2.5" /> Nghỉ
                              </span>
                            )}
                            {(p.jailFreeCards || 0) > 0 && (
                              <span
                                title="Đang giữ Vé Ra Tù Miễn Phí"
                                className="inline-flex items-center gap-0.5 rounded bg-sky-500/25 px-1 text-[9px] text-sky-400"
                              >
                                <KeyRound className="h-2.5 w-2.5" />×
                                {p.jailFreeCards}
                              </span>
                            )}
                            {hasMic && (
                              <Mic
                                className={`h-3 w-3 shrink-0 ${
                                  isSpeaking
                                    ? "text-emerald-400 animate-bounce"
                                    : "text-emerald-400/60"
                                }`}
                              />
                            )}
                          </div>
                          <div className="truncate text-[10px] text-gray-400">
                            {currentMap.tiles[p.position]?.name}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 pl-2">
                        <div
                          className={`text-sm font-black ${
                            p.money < 0 ? "text-rose-500" : "text-white"
                          }`}
                        >
                          {formatVNDShort(p.money)}
                        </div>
                        {!p.bankrupt && (
                          <div className="text-[10px] text-gray-400">
                            TS: {formatVNDShort(netWorth)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isMyTurn && (
                  <div className="pt-1 flex justify-end">
                    <button
                      onClick={() => pushGameState(declareBankruptcy(gameState))}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/90 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-500 transition"
                    >
                      <Skull className="h-3.5 w-3.5" /> Phá sản
                    </button>
                  </div>
                )}
              </div>

              {/* GIAO DỊCH (TRADES) */}
              <div className="theme-panel rounded-2xl border border-white/[0.07] bg-[#181229] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                    Trades ({gameState.trades.length})
                  </span>
                  {amIAlive && gameState.phase === "playing" && (
                    <button
                      onClick={() => setShowTradeModal(true)}
                      className="rounded-xl bg-[#7c4dff] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#8d62ff] transition"
                    >
                      + Tạo Trade
                    </button>
                  )}
                </div>

                {gameState.trades.length === 0 ? (
                  <p className="text-[11px] text-gray-500">
                    Chưa có giao dịch nào đang mở.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {gameState.trades.map((tr) => {
                      const fromP = gameState.players.find(
                        (p) => p.id === tr.fromPlayerId
                      );
                      const toP = gameState.players.find(
                        (p) => p.id === tr.toPlayerId
                      );
                      const isOtherPeopleTrade =
                        tr.fromPlayerId !== myId && tr.toPlayerId !== myId;
                      return (
                        <div
                          key={tr.id}
                          className="theme-sub rounded-xl border border-purple-400/30 bg-[#211938] p-2.5 text-[11px] space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5 font-bold text-white truncate">
                              <ArrowLeftRight className="h-3 w-3 shrink-0 text-purple-400" />
                              <span className="truncate">
                                {fromP?.name} ⇄ {toP?.name}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setViewingTradeId(tr.id)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-purple-300 hover:bg-purple-500/35 transition"
                            >
                              <Eye className="h-3 w-3" /> Xem
                            </button>
                          </div>

                          <div className="text-emerald-400 font-medium">
                            {fromP?.name} đưa: {formatVNDShort(tr.offerMoney)}{" "}
                            {tr.offerTileIds.length > 0 &&
                              `+ ${tr.offerTileIds
                                .map((id) => currentMap.tiles[id]?.name)
                                .join(", ")}`}
                          </div>
                          <div className="text-amber-400 font-medium">
                            {toP?.name} đưa: {formatVNDShort(tr.requestMoney)}{" "}
                            {tr.requestTileIds.length > 0 &&
                              `+ ${tr.requestTileIds
                                .map((id) => currentMap.tiles[id]?.name)
                                .join(", ")}`}
                          </div>

                          {tr.toPlayerId === myId && (
                            <div className="flex gap-1.5 pt-1">
                              <button
                                onClick={() =>
                                  pushGameState(
                                    acceptTradeOffer(gameState, tr.id, myId)
                                  )
                                }
                                className="flex-1 rounded-lg bg-emerald-600 py-1 font-bold text-white hover:bg-emerald-500"
                              >
                                Đồng ý
                              </button>
                              <button
                                onClick={() =>
                                  pushGameState(
                                    declineTradeOffer(gameState, tr.id, myId)
                                  )
                                }
                                className="flex-1 rounded-lg bg-rose-700 py-1 font-bold text-white hover:bg-rose-600"
                              >
                                Từ chối
                              </button>
                            </div>
                          )}

                          {tr.fromPlayerId === myId && (
                            <button
                              onClick={() =>
                                pushGameState(
                                  declineTradeOffer(gameState, tr.id, myId)
                                )
                              }
                              className="w-full rounded-lg bg-white/10 py-1 font-semibold text-gray-300 hover:bg-white/20"
                            >
                              Thu hồi
                            </button>
                          )}

                          {isOtherPeopleTrade && (
                            <div className="text-[10px] italic text-gray-400">
                              Bấm &ldquo;Xem&rdquo; để soi chi tiết thương vụ này
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Tài sản của bạn */}
              <div className="theme-panel flex-1 rounded-2xl border border-white/[0.07] bg-[#181229] p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Home className="h-3.5 w-3.5 text-purple-400" /> Tài sản của bạn (
                  {myOwnedTiles.length})
                </div>

                {myOwnedTiles.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    Chưa sở hữu bất động sản nào.
                  </p>
                ) : (
                  <div className="space-y-2 overflow-y-auto pr-1">
                    {myOwnedTiles.map((t) => {
                      const prop = gameState.properties[t.id];
                      const fullSet = ownsFullGroup(
                        currentMap,
                        gameState.properties,
                        myId,
                        t.group
                      );
                      const hasGroupHouses = groupHasAnyHouses(
                        currentMap,
                        gameState.properties,
                        t.group
                      );
                      return (
                        <div
                          key={t.id}
                          className="theme-sub rounded-xl border border-white/[0.07] bg-[#1f1836] p-2 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <button
                              onClick={() => setSelectedTile(t)}
                              className="flex items-center gap-2.5 font-bold text-white hover:text-purple-400 truncate text-left"
                            >
                              {t.type === "airport" ? (
                                <span className="flex h-11 w-14 items-center justify-center rounded-lg bg-[#241c40] border border-white/15 shrink-0">
                                  <Plane className="h-6 w-6 text-sky-300" />
                                </span>
                              ) : t.type === "utility" ? (
                                <span className="flex h-11 w-14 items-center justify-center rounded-lg bg-[#241c40] border border-white/15 shrink-0">
                                  <UtilityVectorIcon
                                    name={t.name}
                                    className="h-6 w-6"
                                  />
                                </span>
                              ) : t.image ? (
                                <img
                                  src={t.image}
                                  alt={t.name}
                                  className="h-11 w-14 rounded-lg object-cover brightness-110 shrink-0 border border-white/15"
                                />
                              ) : (
                                t.color && (
                                  <span
                                    className="h-5 w-5 rounded-md shrink-0"
                                    style={{ backgroundColor: t.color }}
                                  />
                                )
                              )}
                              <div className="truncate">
                                <div className="flex items-center gap-1.5 truncate text-xs font-extrabold">
                                  {t.color && (
                                    <span
                                      className="h-2.5 w-2.5 rounded-full shrink-0"
                                      style={{ backgroundColor: t.color }}
                                    />
                                  )}
                                  <span className="truncate">{t.name}</span>
                                </div>
                                <div className="text-[10px] text-amber-400 font-bold">
                                  {formatVNDShort(t.price)}
                                </div>
                              </div>
                            </button>
                            <span className="text-[10px] shrink-0 font-bold text-emerald-400">
                              {prop.mortgaged
                                ? "Cầm cố"
                                : prop.houses === 5
                                ? "KS 5★"
                                : prop.houses > 0
                                ? `Nhà ×${prop.houses}`
                                : ""}
                            </span>
                          </div>

                          {isMyTurn && (
                            <div className="flex flex-wrap gap-1.5">
                              {t.type === "property" &&
                                canBuildNow &&
                                fullSet &&
                                !prop.mortgaged &&
                                prop.houses < 5 && (
                                  <button
                                    onClick={() =>
                                      pushGameState(buildHouse(gameState, t.id))
                                    }
                                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-500"
                                  >
                                    + Xây ({formatVNDShort(t.houseCost)})
                                  </button>
                                )}
                              {t.type === "property" && prop.houses > 0 && (
                                <button
                                  onClick={() =>
                                    pushGameState(sellHouse(gameState, t.id))
                                  }
                                  className="rounded-lg bg-amber-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-amber-500"
                                >
                                  - Bán nhà
                                </button>
                              )}
                              {gameState.rules.mortgage &&
                                prop.houses === 0 &&
                                !hasGroupHouses && (
                                  <button
                                    onClick={() =>
                                      pushGameState(
                                        toggleMortgage(gameState, t.id)
                                      )
                                    }
                                    className="rounded-lg bg-slate-700 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-slate-600"
                                  >
                                    {prop.mortgaged ? "Chuộc đất" : "Cầm cố"}
                                  </button>
                                )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </aside>
      </div>

      {/* ==================== MODAL CÀI ĐẶT GIAO DIỆN & CÂN BẰNG KHUNG MÀN HÌNH ==================== */}
      {showUISettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-purple-400/35 bg-[#161126] p-6 text-white shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-base font-extrabold">
                <SlidersHorizontal className="h-5 w-5 text-purple-400" />
                <span>Tùy chỉnh Giao diện & Màn hình</span>
              </div>
              <button
                onClick={() => setShowUISettings(false)}
                className="rounded-xl p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 1. Chọn Chủ đề màu nền (giữ nguyên màu ô đất) */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-purple-200">
                Giao diện nền (Màu các bộ đất & chủ đất được giữ nguyên):
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {UI_THEMES.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => handleSelectTheme(th.id)}
                    className={`flex items-center gap-2 rounded-xl border p-2 text-xs font-bold transition ${
                      uiTheme === th.id
                        ? "border-purple-400 bg-purple-600/25 text-white ring-1 ring-purple-400"
                        : "border-white/10 bg-white/[0.04] text-gray-300 hover:border-white/25"
                    }`}
                  >
                    <span
                      style={{ backgroundColor: th.swatch }}
                      className="h-4 w-4 shrink-0 rounded-full border border-white/30"
                    />
                    <span className="truncate">{th.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Chất liệu Xúc xắc đúc nguyên khối */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-purple-200">
                Chất liệu cục xúc xắc đúc đặc:
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectDiceSkin("ivory")}
                  className={`rounded-xl border p-2.5 text-xs font-bold transition ${
                    diceSkin === "ivory"
                      ? "border-amber-300 bg-amber-500/20 text-white"
                      : "border-white/10 bg-white/[0.04] text-gray-300"
                  }`}
                >
                  Ngà Đúc Nguyên Khối (Chấm Đỏ/Đen)
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectDiceSkin("crimson")}
                  className={`rounded-xl border p-2.5 text-xs font-bold transition ${
                    diceSkin === "crimson"
                      ? "border-rose-400 bg-rose-500/20 text-white"
                      : "border-white/10 bg-white/[0.04] text-gray-300"
                  }`}
                >
                  Đá Đỏ Lì Nguyên Khối (Chấm Trắng)
                </button>
              </div>
            </div>

            {/* 3. Chỉnh kích thước & Vị trí sân chơi trên màn hình PC */}
            <div className="space-y-3 border-t border-white/10 pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-200">
                  Thu phóng sân chơi ({Math.round(boardScale * 100)}%)
                </span>
                <input
                  type="range"
                  min={70}
                  max={135}
                  value={Math.round(boardScale * 100)}
                  onChange={(e) => setBoardScale(Number(e.target.value) / 100)}
                  className="w-40 accent-purple-500"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-200">
                  Kéo sân chơi Lên / Xuống ({boardOffsetY}px)
                </span>
                <input
                  type="range"
                  min={-160}
                  max={160}
                  value={boardOffsetY}
                  onChange={(e) => setBoardOffsetY(Number(e.target.value))}
                  className="w-40 accent-purple-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 py-2.5 font-bold text-white hover:bg-white/20 transition"
                >
                  <Maximize2 className="h-3.5 w-3.5" /> Toàn màn hình (F11)
                </button>
                <button
                  type="button"
                  onClick={handleResetLayoutToFitPC}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7c4dff] py-2.5 font-extrabold text-white hover:bg-[#8d62ff] transition"
                >
                  <Monitor className="h-3.5 w-3.5" /> Về chuẩn khung PC
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showTradeModal && gameState && (
        <TradeModal
          map={currentMap}
          gameState={gameState}
          myId={myId}
          onClose={() => setShowTradeModal(false)}
          onSubmit={(toId, offerMoney, reqMoney, offerTiles, reqTiles) => {
            pushGameState(
              createTradeOffer(
                gameState,
                myId,
                toId,
                offerMoney,
                reqMoney,
                offerTiles,
                reqTiles
              )
            );
          }}
        />
      )}

      {viewingTrade && gameState && (
        <TradeViewModal
          map={currentMap}
          gameState={gameState}
          trade={viewingTrade}
          myId={myId}
          onClose={() => setViewingTradeId(null)}
          onAccept={() =>
            pushGameState(acceptTradeOffer(gameState, viewingTrade.id, myId))
          }
          onDecline={() =>
            pushGameState(declineTradeOffer(gameState, viewingTrade.id, myId))
          }
        />
      )}
    </main>
  );
}

export default function RoomPage() {
  return (
    <Suspense fallback={<LoadingScreen message="Loading game..." />}>
      <RoomContent />
    </Suspense>
  );
}
