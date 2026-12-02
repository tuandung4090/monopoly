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
import { compressImageToAvatarDataUrl } from "@/lib/avatar";
import { useVoiceChat } from "@/hooks/useVoiceChat";
import Board, {
  HotelSolidIcon,
  HouseSolidIcon,
  UtilityVectorIcon,
} from "@/components/Board";
import { DiceSkin } from "@/components/Dice3D";
import TradeModal, { TradeViewModal } from "@/components/TradeModal";
import LoadingScreen from "@/components/LoadingScreen";
import PlayerAvatar from "@/components/PlayerAvatar";
import { MAPS } from "@/data/maps";
import { GameRules, GameState, Tile } from "@/types/game";
import { ChatMessage, LobbyPlayer, RoomData } from "@/types/room";
import { formatMoneyDelta, formatVNDShort } from "@/lib/format";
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
  forceUnstickGame,
  getRecommendedStartingCash,
  groupHasAnyHouses,
  handleTurnTimeout,
  ownsFullGroup,
  passAuction,
  payJailFine,
  placeAuctionBid,
  removePlayerFromMatch,
  revealBowlAndMove,
  revealTaiXiuBowl,
  rollDiceAndMove,
  selectTaiXiuTarget,
  sellHouse,
  sellPropertyToBank,
  shakeBowlForRoll,
  skipBuying,
  stepBotActions,
  submitTaiXiuChoice,
  toggleMortgage,
  togglePauseGame,
  useJailFreeCard,
  waitInPrison,
} from "@/engine/gameEngine";
import {
  ArrowLeftRight,
  ArrowRight,
  Bot,
  Camera,
  Check,
  Clock,
  Coins,
  Copy,
  Crown,
  Eye,
  GripHorizontal,
  HelpCircle,
  Home,
  KeyRound,
  Lightbulb,
  Lock,
  LogOut,
  Map as MapIcon,
  Maximize2,
  MessageCircle,
  Mic,
  MicOff,
  Monitor,
  Palette,
  Palmtree,
  Pause,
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
  Wrench,
  X,
} from "lucide-react";

type UIThemeId = "bw";

const UI_THEMES: { id: UIThemeId; name: string; swatch: string }[] = [
  { id: "bw", name: "Đen trắng", swatch: "#101114" },
];

const PRESENCE_STALE_MS = 40_000;

function normalizeGameState(raw?: GameState | null): GameState | null {
  if (!raw) return null;
  return {
    ...raw,
    players: (raw.players || []).map((p) => ({
      ...p,
      avatar: p.avatar || null,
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
          dealerId: raw.taiXiuDuel.dealerId || null,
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
    lastLanded: raw.lastLanded || null,
    lastPurchased: raw.lastPurchased || null,
    lastFullSet: raw.lastFullSet || null,
    lastDefeat: raw.lastDefeat || null,
    turnDeadline: raw.turnDeadline || null,
    paused: Boolean(raw.paused),
    pausedBy: raw.pausedBy || null,
    pausedRemainingMs: raw.pausedRemainingMs || null,
    pauseStartedAt: raw.pauseStartedAt || null,
    pausedAccumulatedMs: raw.pausedAccumulatedMs || 0,
    startedAt: raw.startedAt || 0,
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
      offerJailCards: t.offerJailCards || 0,
      requestJailCards: t.requestJailCards || 0,
    })),
  };
}

function formatPlayDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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
  const [myAvatar, setMyAvatar] = useState<string | null>(null);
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

  // Cài đặt giao diện + Trạng thái TRONG SUỐT khi đang kéo thanh chỉnh + Nút "?" Giải thích luật
  const [showUISettings, setShowUISettings] = useState(false);
  const [showGameGuide, setShowGameGuide] = useState(false);
  const [isDraggingSettingSlider, setIsDraggingSettingSlider] = useState(false);
  const [uiTheme, setUiTheme] = useState<UIThemeId>("bw");
  const [diceSkin, setDiceSkin] = useState<DiceSkin>("obsidian");
  const [leftWidth, setLeftWidth] = useState<number>(244);
  const [rightWidth, setRightWidth] = useState<number>(288);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatPosition, setChatPosition] = useState({ x: 20, y: 20 });
  const [chatHeightPx, setChatHeightPx] = useState<number | null>(null);
  const [wallpaper, setWallpaper] = useState<string | null>(null);
  const [confirmDefeat, setConfirmDefeat] = useState(false);
  const [propertySort, setPropertySort] = useState<"board" | "price" | "name">("board");
  const [spotlightTileId, setSpotlightTileId] = useState<number | null>(null);
  const [boardScale, setBoardScale] = useState<number>(1);
  const [boardOffsetY, setBoardOffsetY] = useState<number>(0);
  const [cashDraft, setCashDraft] = useState<string | null>(null);
  const [matchElapsedSec, setMatchElapsedSec] = useState<number>(0);
  const [typingTick, setTypingTick] = useState<number>(0);

  // Hoạt ảnh +Tiền / -Tiền bay mượt cạnh số tiền của từng người chơi (chuẩn video!)
  const [moneyPopups, setMoneyPopups] = useState<
    Record<string, { id: string; delta: number }>
  >({});

  const { micOn, micError, speakingMap, micPeers, toggleMic } = useVoiceChat(
    roomId,
    myId
  );

  const lastStateSigRef = useRef<string | null>(null);
  const prevMoneyMapRef = useRef<Record<string, number> | null>(null);
  const seenTradeIdsRef = useRef<Set<string> | null>(null);
  const lastTypingSentRef = useRef<number>(0);
  const typingIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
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
    const savedAvatar = localStorage.getItem("ctp_player_avatar") || null;
    const savedTheme: UIThemeId = "bw";
    const savedSkin =
      (localStorage.getItem("ctp_dice_skin") as DiceSkin) || "obsidian";
    const savedWallpaper = localStorage.getItem("ctp_wallpaper");

    document.documentElement.setAttribute("data-theme", savedTheme);
    setMyId(id);
    setMyName(savedName);
    setMyColor(savedColor);
    setMyAvatar(savedAvatar);
    setUiTheme(savedTheme);
    setDiceSkin(savedSkin);
    setWallpaper(savedWallpaper);
  }, []);

  // Tự nhả trạng thái trong suốt ngay khi người chơi thả chuột / ngón tay sau khi kéo thanh trượt Cài đặt
  useEffect(() => {
    if (!isDraggingSettingSlider) return;
    const stopDrag = () => setIsDraggingSettingSlider(false);
    window.addEventListener("pointerup", stopDrag);
    window.addEventListener("mouseup", stopDrag);
    window.addEventListener("touchend", stopDrag);
    return () => {
      window.removeEventListener("pointerup", stopDrag);
      window.removeEventListener("mouseup", stopDrag);
      window.removeEventListener("touchend", stopDrag);
    };
  }, [isDraggingSettingSlider]);

  const handleSelectTheme = (theme: UIThemeId) => {
    setUiTheme(theme);
    localStorage.setItem("ctp_ui_theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
    sound.playClick();
  };

  const handleSelectDiceSkin = (skin: DiceSkin) => {
    setDiceSkin(skin);
    localStorage.setItem("ctp_dice_skin", skin);
    sound.playClick();
  };

  const handleResetLayoutToFitPC = () => {
    setExpandedBoard(false);
    setLeftWidth(244);
    setRightWidth(288);
    setChatPosition({ x: 20, y: 20 });
    setBoardScale(1);
    setBoardOffsetY(0);
    sound.playClick();
  };

  const handleUploadWallpaper = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    if (file.size > 1_500_000) {
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const next = typeof reader.result === "string" ? reader.result : null;
      setWallpaper(next);
      if (next) localStorage.setItem("ctp_wallpaper", next);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const startChatDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const origin = chatPosition;
    const move = (event: PointerEvent) => {
      setChatPosition({
        x: Math.max(8, Math.min(window.innerWidth - 320, origin.x + event.clientX - startX)),
        y: Math.max(8, Math.min(window.innerHeight - 88, origin.y + event.clientY - startY)),
      });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleUploadLobbyAvatar = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToAvatarDataUrl(file, 96);
      setMyAvatar(dataUrl);
      localStorage.setItem("ctp_player_avatar", dataUrl);
      if (room?.lobbyPlayers?.[myId]) {
        await update(ref(db, `rooms/${roomId}/lobbyPlayers/${myId}`), {
          avatar: dataUrl,
        });
      }
      sound.playClick();
    } catch {
      // Bỏ qua nếu ảnh lỗi
    } finally {
      e.target.value = "";
    }
  };

  const handleClearLobbyAvatar = async () => {
    setMyAvatar(null);
    localStorage.removeItem("ctp_player_avatar");
    if (room?.lobbyPlayers?.[myId]) {
      await update(ref(db, `rooms/${roomId}/lobbyPlayers/${myId}`), {
        avatar: null,
      });
    }
    sound.playClick();
  };

  // ==================== HỆ THỐNG HIỆN DIỆN (PRESENCE) & ONDISCONNECT ====================
  useEffect(() => {
    if (!roomId || !myId) return;

    const myPresenceRef = ref(db, `rooms/${roomId}/presence/${myId}`);
    const myLobbyRef = ref(db, `rooms/${roomId}/lobbyPlayers/${myId}`);
    const myTypingRef = ref(db, `rooms/${roomId}/typing/${myId}`);

    const dcPresence = onDisconnect(myPresenceRef);
    const dcLobby = onDisconnect(myLobbyRef);
    const dcTyping = onDisconnect(myTypingRef);
    dcPresence.remove().catch(() => {});
    dcLobby.remove().catch(() => {});
    dcTyping.remove().catch(() => {});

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
      dcTyping.cancel().catch(() => {});
      remove(myPresenceRef).catch(() => {});
      remove(myTypingRef).catch(() => {});
    };
  }, [roomId, myId]);

  // Ghi nhận khách đang xem để phòng có thể hiển thị số người theo dõi.
  useEffect(() => {
    if (!roomId || !myId) return;
    const viewerRef = ref(db, `rooms/${roomId}/viewers/${myId}`);
    const disconnect = onDisconnect(viewerRef);
    disconnect.remove().catch(() => {});
    set(viewerRef, {
      id: myId,
      name: myName || "Khán giả",
      color: myColor,
      avatar: myAvatar,
      updatedAt: Date.now(),
    }).catch(() => {});
    return () => {
      disconnect.cancel().catch(() => {});
      remove(viewerRef).catch(() => {});
    };
  }, [roomId, myId, myName, myColor, myAvatar]);

  // ĐẾM THỜI GIAN THỰC ĐANG CHƠI (VÁN HIỆN TẠI) + TỔNG THỜI GIAN ĐÃ CHƠI TÍCH LŨY
  useEffect(() => {
    const timer = setInterval(() => {
      setTypingTick((t) => t + 1);
      const gs = normalizeGameState(room?.gameState);
      if (gs && gs.phase === "playing") {
        if (gs.startedAt && gs.startedAt > 0) {
          const currentPauseDelta =
            gs.paused && gs.pauseStartedAt
              ? Math.max(0, Date.now() - gs.pauseStartedAt)
              : 0;
          const activeMs = Math.max(
            0,
            Date.now() -
              gs.startedAt -
              (gs.pausedAccumulatedMs || 0) -
              currentPauseDelta
          );
          setMatchElapsedSec(Math.floor(activeMs / 1000));
        }
      } else if (!gs) {
        setMatchElapsedSec(0);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [room?.gameState]);

  // LẬP TỨC BẬT CỬA SỔ GIAO DỊCH KHI CÓ NGƯỜI GỬI TRADE TỚI MÌNH!
  useEffect(() => {
    const gs = normalizeGameState(room?.gameState);
    if (!gs || !myId) {
      seenTradeIdsRef.current = null;
      return;
    }

    if (seenTradeIdsRef.current === null) {
      seenTradeIdsRef.current = new Set(gs.trades.map((t) => t.id));
      const recentIncoming = gs.trades.find(
        (t) => t.toPlayerId === myId && Date.now() - t.createdAt < 10_000
      );
      if (recentIncoming) {
        setViewingTradeId(recentIncoming.id);
      }
      return;
    }

    for (const tr of gs.trades) {
      if (!seenTradeIdsRef.current.has(tr.id)) {
        seenTradeIdsRef.current.add(tr.id);
        if (tr.toPlayerId === myId) {
          setViewingTradeId(tr.id);
          sound.play("trade");
        }
      }
    }
  }, [room?.gameState, myId]);

  // Lắng nghe dữ liệu phòng + Bắt chênh lệch +Tiền / -Tiền để bắn hoạt ảnh mượt!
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
        if (!gs) {
          prevMoneyMapRef.current = null;
        } else {
          // Phát hiện biến động tiền (+ / -) cho từng người chơi
          const prevMoney = prevMoneyMapRef.current;
          const nextMoneyMap: Record<string, number> = {};
          const newlyChanged: Record<string, { id: string; delta: number }> = {};

          for (const p of gs.players) {
            nextMoneyMap[p.id] = p.money;
            if (prevMoney && prevMoney[p.id] !== undefined) {
              const delta = p.money - prevMoney[p.id];
              if (delta !== 0 && !p.bankrupt) {
                newlyChanged[p.id] = {
                  id: `${Date.now()}_${p.id}_${Math.random().toString(36).slice(2, 5)}`,
                  delta,
                };
              }
            }
          }
          prevMoneyMapRef.current = nextMoneyMap;

          const changedIds = Object.keys(newlyChanged);
          if (changedIds.length > 0) {
            setMoneyPopups((old) => ({ ...old, ...newlyChanged }));
            setTimeout(() => {
              setMoneyPopups((curr) => {
                const copy = { ...curr };
                for (const pid of changedIds) {
                  if (copy[pid]?.id === newlyChanged[pid].id) {
                    delete copy[pid];
                  }
                }
                return copy;
              });
            }, 2000);
          }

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

  // Tự động dọn người mất kết nối & chuyển quyền Host
  useEffect(() => {
    if (!room || !myId) return;
    const now = Date.now();
    const presence = room.presence || {};
    const lobbyMap = room.lobbyPlayers || {};

    for (const lp of Object.values(lobbyMap)) {
      if (lp.isBot || lp.id === myId) continue;
      const lastSeen = presence[lp.id] || 0;
      const joinedLongAgo = now - (lp.joinedAt || 0) > 25_000;
      if (joinedLongAgo && (lastSeen === 0 || now - lastSeen > PRESENCE_STALE_MS)) {
        remove(ref(db, `rooms/${roomId}/lobbyPlayers/${lp.id}`)).catch(() => {});
      }
    }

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

  // CHỐNG KẸT TUYỆT ĐỐI CHO PHA DI CHUYỂN ("moving"): Nếu quá 4.2s mà tab người đi bị ẩn / mạng trễ chưa kịp gọi completeMovement thì tự động chốt luôn!
  useEffect(() => {
    if (!room || !myId) return;
    const gs = normalizeGameState(room.gameState);
    if (!gs || gs.phase !== "playing" || gs.turnPhase !== "moving") return;

    const activePlayer = gs.players[gs.currentPlayerIndex];
    const shouldWatchdog = activePlayer?.id === myId || room.hostId === myId;
    if (!shouldWatchdog) return;

    const steps = Math.abs(gs.lastMove?.steps || 6);
    const maxExpectedMs = 1550 + steps * 115 + 950;

    const rescueTimer = setTimeout(() => {
      const next = completeMovement(gs);
      if (next !== gs) {
        set(ref(db, `rooms/${roomId}/gameState`), sanitizeForFirebase(next));
      }
    }, maxExpectedMs);

    return () => clearTimeout(rescueTimer);
  }, [room, myId, roomId]);

  // Chủ phòng điều khiển Bot AI (kèm bộ nhịp dự phòng chống đứng yên!)
  useEffect(() => {
    if (!room || !myId) return;
    if (room.hostId !== myId) return;
    const gs = normalizeGameState(room.gameState);
    if (!gs || gs.phase !== "playing") return;

    const hopSteps = Math.abs(gs.lastMove?.steps || 6);
    const delayMs =
      gs.turnPhase === "moving"
        ? 1350 + hopSteps * 105 + 180
        : gs.turnPhase === "duel"
        ? gs.taiXiuDuel?.stage === "revealed"
          ? 2700
          : gs.taiXiuDuel?.stage === "squeeze"
          ? 1650
          : 1400
        : gs.turnPhase === "action" || gs.turnPhase === "end"
        ? 1300
        : 1100;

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

  // Kéo chỉnh độ rộng cột Trái / Phải / Chiều cao khung Chat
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

  if (notFound) {
    return (
      <main className="theme-shell flex min-h-screen flex-col items-center justify-center space-y-4 px-4 text-center">
        <p className="text-base font-semibold opacity-80">
          Phòng <b className="text-purple-400">{roomId}</b> đã giải tán hoặc
          không tồn tại.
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
  const playerIds = new Set((gameState?.players || []).map((p) => p.id));
  const activeViewerCount = new Set([
    ...Object.keys(room.viewers || {}),
    ...Object.entries(room.presence || {})
      .filter(([, lastSeen]) => Date.now() - lastSeen < PRESENCE_STALE_MS)
      .map(([id]) => id),
  ]).size - [...playerIds].filter((id) =>
    (room.presence || {})[id] || (room.viewers || {})[id]
  ).length;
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

  // Nút hỗ trợ gỡ kẹt lượt / cho Bot đi tiếp ngay trong Cài đặt
  const handleForceUnstick = async () => {
    if (!gameState || gameState.phase !== "playing") return;
    sound.playClick();
    const unstuck = forceUnstickGame(gameState);
    if (unstuck !== gameState) {
      await pushGameState(unstuck);
    }
  };

  // Bấm "Tôi là thằng thất bại" -> gửi thông báo "{tên người chơi}: tôi tạ quá TvT" lên cả phòng và Chat!
  const handleDeclareDefeat = async () => {
    if (!gameState || !isMyTurn || !myInGamePlayer) return;
    setConfirmDefeat(false);
    const msgRef = push(ref(db, `rooms/${roomId}/chat`));
    await set(msgRef, {
      id: msgRef.key || Date.now().toString(),
      senderName: myInGamePlayer.name,
      senderColor: myInGamePlayer.color,
      text: "tôi tạ quá TvT",
      createdAt: Date.now(),
    }).catch(() => {});
    await pushGameState(declareBankruptcy(gameState));
  };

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
    if (myAvatar) {
      localStorage.setItem("ctp_player_avatar", myAvatar);
    }

    await set(ref(db, `rooms/${roomId}/presence/${myId}`), Date.now());
    await set(ref(db, `rooms/${roomId}/lobbyPlayers/${myId}`), {
      id: myId,
      name: cleanName,
      color: chosenColor,
      avatar: myAvatar || null,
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
      name: `Bot #${botNum}`,
      color: botColor,
      avatar: null,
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
        avatar: p.avatar || null,
        isBot: Boolean(p.isBot),
      }))
    );
    await pushGameState(initial);
  };

  const clearMyTyping = () => {
    if (typingIdleTimerRef.current) {
      clearTimeout(typingIdleTimerRef.current);
      typingIdleTimerRef.current = null;
    }
    lastTypingSentRef.current = 0;
    if (roomId && myId) {
      remove(ref(db, `rooms/${roomId}/typing/${myId}`)).catch(() => {});
    }
  };

  const handleChatInputChange = (val: string) => {
    setChatInput(val);
    if (!roomId || !myId) return;
    if (!val.trim()) {
      clearMyTyping();
      return;
    }

    const now = Date.now();
    if (now - lastTypingSentRef.current > 1300) {
      lastTypingSentRef.current = now;
      const me = room.lobbyPlayers?.[myId];
      set(ref(db, `rooms/${roomId}/typing/${myId}`), {
        name: me?.name || myInGamePlayer?.name || myName || "Người chơi",
        color: me?.color || myInGamePlayer?.color || myColor || "#9d8df1",
        updatedAt: now,
      }).catch(() => {});
    }

    if (typingIdleTimerRef.current) clearTimeout(typingIdleTimerRef.current);
    typingIdleTimerRef.current = setTimeout(() => {
      clearMyTyping();
    }, 3600);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    clearMyTyping();
    const me = room.lobbyPlayers?.[myId];
    const msgRef = push(ref(db, `rooms/${roomId}/chat`));
    await set(msgRef, {
      id: msgRef.key || Date.now().toString(),
      senderName: me?.name || myInGamePlayer?.name || myName || "Khách",
      senderColor: me?.color || myInGamePlayer?.color || "#9d8df1",
      text,
      createdAt: Date.now(),
    });
    setChatInput("");
  };

  const handleTogglePause = async () => {
    if (!gameState || gameState.phase !== "playing") return;
    if (!amIAlive && !isHost) return;
    sound.playClick();
    const actor =
      myInGamePlayer?.name ||
      room.lobbyPlayers?.[myId]?.name ||
      myName ||
      "Người chơi";
    await pushGameState(togglePauseGame(gameState, actor));
  };

  void typingTick;
  const activeTypers = Object.entries(room.typing || {})
    .filter(
      ([uid, info]) =>
        uid !== myId && Boolean(info?.name) && Date.now() - (info?.updatedAt || 0) < 4200
    )
    .map(([, info]) => info);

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
  const sortedOwnedTiles = [...myOwnedTiles].sort((a, b) => {
    if (propertySort === "price") return (b.price || 0) - (a.price || 0);
    if (propertySort === "name") return a.name.localeCompare(b.name, "vi");
    return a.id - b.id;
  });

  const startingCashTr = Math.round(room.rules.startingCash / 1_000_000);

  const showAppearanceModal =
    !gameState && (!isJoinedLobby || editingAppearance);

  // KHUNG CHỌN NGOẠI HÌNH & CẬP NHẬT AVATAR Ở NGOÀI SẢNH CHỜ PHÒNG
  const appearanceSelectorNode = showAppearanceModal ? (
    <div className="flex w-full max-w-sm flex-col items-center space-y-5 text-center text-white">
      <div className="space-y-1">
        <h3 className="text-base sm:text-lg font-bold">
          Chọn ngoại hình & Avatar sảnh chờ
        </h3>
        <p className="text-xs text-[#9b8ec0]">
          Tải ảnh đại diện riêng của bạn và chọn màu viền phát sáng
        </p>
      </div>

      {/* Preview Avatar lớn + nút Tải ảnh ngay tại Sảnh chờ */}
      <div className="flex flex-col items-center gap-2">
        <div className="relative">
          <PlayerAvatar color={myColor} avatar={myAvatar} size="xl" glow />
          <button
            type="button"
            onClick={() => avatarFileInputRef.current?.click()}
            title="Tải ảnh Avatar từ máy"
            className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#7c4dff] text-white shadow-lg hover:bg-[#8d62ff] transition"
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-[11px]">
          <button
            type="button"
            onClick={() => avatarFileInputRef.current?.click()}
            className="rounded-lg bg-white/10 px-2.5 py-1 font-bold text-purple-200 hover:bg-white/20 transition"
          >
            Tải ảnh Avatar
          </button>
          {myAvatar && (
            <button
              type="button"
              onClick={handleClearLobbyAvatar}
              className="rounded-lg bg-rose-500/20 px-2.5 py-1 font-bold text-rose-200 hover:bg-rose-500/35 transition"
            >
              Dùng mắt mặc định
            </button>
          )}
        </div>
      </div>

      <input
        value={myName}
        onChange={(e) => setMyName(e.target.value)}
        placeholder="Tên hiển thị..."
        maxLength={18}
        className="w-56 rounded-xl border border-white/15 bg-[#1b1430]/90 px-4 py-2 text-center text-sm font-bold text-white focus:border-purple-400 focus:outline-none"
      />

      <div className="grid grid-cols-4 gap-3.5 sm:gap-4 py-0.5">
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
              <PlayerAvatar color={color} size="md" glow={selected} />
            </button>
          );
        })}
      </div>

      <button
        onClick={handleJoinOrSaveAppearance}
        disabled={!isJoinedLobby && lobbyList.length >= room.rules.maxPlayers}
        className="inline-flex items-center gap-2 rounded-xl bg-[#7c4dff] px-7 py-3 text-sm font-extrabold text-white shadow-[0_8px_28px_rgba(124,77,255,0.5)] hover:bg-[#8d62ff] disabled:opacity-40 transition"
      >
        <span>{isJoinedLobby ? "Lưu Avatar & Màu" : "Vào bàn chơi"}</span>
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  ) : null;

  const effectiveLeftW = expandedBoard ? 196 : leftWidth;
  const effectiveRightW = expandedBoard ? 232 : rightWidth;

  return (
    <main
      className={`theme-shell min-h-screen lg:h-screen lg:overflow-hidden p-1.5 ${wallpaper ? "has-custom-wallpaper" : ""}`}
      style={wallpaper ? { backgroundImage: `linear-gradient(rgba(0,0,0,.50), rgba(0,0,0,.65)), url(${wallpaper})`, backgroundSize: "cover", backgroundPosition: "center", backgroundAttachment: "fixed" } : undefined}
    >
      <input
        ref={avatarFileInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadLobbyAvatar}
        className="hidden"
      />
      <input
        ref={wallpaperInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadWallpaper}
        className="hidden"
      />

      <div
        style={
          {
            "--left-col": `${effectiveLeftW}px`,
            "--right-col": `${effectiveRightW}px`,
          } as React.CSSProperties
        }
        className="mx-auto flex h-full w-full flex-col gap-2 lg:flex-row lg:items-stretch lg:gap-0"
      >
        {/* ==================== CỘT TRÁI ==================== */}
        <aside className="flex w-full shrink-0 flex-col gap-2 lg:h-[calc(100vh-12px)] lg:w-[var(--left-col)] lg:overflow-hidden">
          <div className="theme-panel shrink-0 rounded-2xl border p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div />

              <div className="flex items-center gap-1">
                <span title="Người đang xem phòng" className="theme-sub inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-zinc-200">
                  <Eye className="h-3.5 w-3.5" /> {Math.max(0, activeViewerCount)} xem
                </span>
                <span className="rounded-lg bg-purple-500/15 px-2 py-0.5 text-[10px] font-mono font-bold text-purple-400">
                  #{roomId}
                </span>
                <button
                  onClick={handleLeaveRoom}
                  title="Rời phòng (nếu phòng trống sẽ tự xóa)"
                  className="rounded-lg bg-rose-500/15 p-1.5 text-rose-400 hover:bg-rose-500 hover:text-white transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
                {isHost && (
                  <button
                    onClick={handleDeleteRoom}
                    title="Xóa hẳn phòng này"
                    className="rounded-lg bg-rose-600/20 p-1.5 text-rose-400 hover:bg-rose-600 hover:text-white transition"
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
                    : "theme-sub text-gray-300 hover:brightness-110"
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
                className="theme-sub rounded-xl p-2 text-gray-300 hover:brightness-110 transition"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-purple-400" />
                )}
              </button>

              <button
                onClick={() => {
                  setShowGameGuide(false);
                  setShowUISettings(true);
                }}
                title="Cài đặt Giao diện, Chỉnh sân chơi, Gỡ kẹt Bot & Giải thích luật (?)"
                className="rounded-xl bg-purple-500/20 p-2 text-purple-400 hover:bg-purple-500/35 transition"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>

              {gameState && gameState.phase === "playing" && (amIAlive || isHost) && (
                <button
                  onClick={handleTogglePause}
                  title={
                    gameState.paused
                      ? "Tiếp tục trận đấu"
                      : "Tạm dừng trận đấu"
                  }
                  className={`rounded-xl p-2 transition ${
                    gameState.paused
                      ? "bg-amber-500 text-[#120d1d] shadow-[0_0_14px_rgba(245,158,11,0.55)]"
                      : "theme-sub text-amber-300 hover:brightness-110"
                  }`}
                >
                  {gameState.paused ? (
                    <Play className="h-4 w-4 fill-current" />
                  ) : (
                    <Pause className="h-4 w-4" />
                  )}
                </button>
              )}

              {gameState && isHost && (
                <button
                  onClick={handleResetToLobby}
                  title="Về sảnh chờ / Đổi luật"
                  className="theme-sub rounded-xl p-2 text-gray-300 hover:brightness-110 transition"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Thời gian trận hiện tại, tự dừng khi trận bị pause */}
            <div className="theme-sub flex items-center justify-between rounded-xl border px-2.5 py-1.5 text-[10px] font-semibold text-gray-300">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 text-emerald-400" />
                <span>Ván này:</span>
                <b className="font-mono text-emerald-400">
                  {formatPlayDuration(matchElapsedSec)}
                </b>
              </span>
            </div>

            {micError && (
              <p className="rounded-lg bg-rose-950/60 px-2.5 py-1.5 text-[10px] text-rose-300">
                {micError}
              </p>
            )}
          </div>

          <div className="theme-panel shrink-0 rounded-2xl border p-3 space-y-1.5">
            <div className="text-[11px] font-semibold text-[#9b8ec0]">
              Share this game
            </div>
            <div className="flex items-center gap-1.5">
              <div className="theme-sub flex-1 truncate rounded-xl px-2.5 py-1.5 text-[11px] font-mono text-gray-300">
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
            <div className="theme-panel shrink-0 rounded-2xl border p-3 space-y-2">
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
                  className="theme-sub flex w-full items-center justify-center gap-2 rounded-xl border py-2 text-xs font-bold text-purple-400 hover:brightness-110 transition"
                >
                  <Bot className="h-4 w-4" /> + Thêm Bot AI
                </button>
              )}
            </div>
          )}

          {/* Khung chat đã chuyển thành cửa sổ nổi kéo-thả */}
          <div
            onPointerDown={startChatHeightResize}
            title="Giữ chuột kéo lên / kéo xuống để chỉnh chiều cao khung Chat"
            className="hidden"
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
            className="hidden"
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
                    className="theme-sub rounded-xl px-2.5 py-1.5 break-words"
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

            {/* HIỆN NGƯỜI ĐANG SOẠN TIN NHẮN */}
            {activeTypers.length > 0 && (
              <div className="mt-1.5 flex items-center gap-1.5 truncate px-1 text-[10px] font-semibold text-purple-300">
                <span className="inline-flex items-center gap-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-purple-400 animate-bounce" />
                  <span
                    style={{ animationDelay: "120ms" }}
                    className="h-1.5 w-1.5 rounded-full bg-purple-400 animate-bounce"
                  />
                  <span
                    style={{ animationDelay: "240ms" }}
                    className="h-1.5 w-1.5 rounded-full bg-purple-400 animate-bounce"
                  />
                </span>
                <span className="truncate">
                  <b
                    style={{ color: activeTypers[0].color }}
                    className="font-extrabold"
                  >
                    {activeTypers.map((t) => t.name).join(", ")}
                  </b>{" "}
                  đang soạn tin nhắn...
                </span>
              </div>
            )}

            <form onSubmit={handleSendChat} className="mt-2 flex gap-1.5">
              <input
                value={chatInput}
                onChange={(e) => handleChatInputChange(e.target.value)}
                onBlur={clearMyTyping}
                placeholder="Nhắn tin..."
                className="theme-sub flex-1 rounded-xl border px-3 py-2 text-xs text-white focus:border-purple-400 focus:outline-none"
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

        {/* ==================== CỘT GIỮA: SÂN CHƠI SẠCH THOÁNG (ĐÃ ĐƯA PHẦN CHỈNH VÀO CÀI ĐẶT!) ==================== */}
        <section className="relative flex min-w-0 flex-1 items-center justify-center overflow-hidden">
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
            remoteBowlDrag={
              room.bowlDrag
                ? { x: room.bowlDrag.x, y: room.bowlDrag.y }
                : null
            }
            onDragBowlMove={(pos) => {
              if (!isMyTurn) return;
              set(
                ref(db, `rooms/${roomId}/bowlDrag`),
                pos ? { x: pos.x, y: pos.y, updatedAt: Date.now() } : null
              ).catch(() => {});
            }}
            remoteDuelBowlDrag={
              room.duelBowlDrag
                ? { x: room.duelBowlDrag.x, y: room.duelBowlDrag.y }
                : null
            }
            onDragDuelBowl={(pos) => {
              set(
                ref(db, `rooms/${roomId}/duelBowlDrag`),
                pos ? { x: pos.x, y: pos.y, updatedAt: Date.now() } : null
              ).catch(() => {});
            }}
            hoveredPlayerId={hoveredPlayerId}
            onHoverPlayer={setHoveredPlayerId}
            selectedTile={selectedTile}
            spotlightTileId={spotlightTileId}
            preGameOverlay={appearanceSelectorNode}
            onSelectTile={setSelectedTile}
            canControl={isMyTurn}
            onRoll={(manualBowl) => {
              if (!gameState || !isMyTurn) return;
              set(ref(db, `rooms/${roomId}/bowlDrag`), null).catch(() => {});
              pushGameState(
                manualBowl
                  ? shakeBowlForRoll(gameState)
                  : rollDiceAndMove(gameState)
              );
            }}
            onRevealBowl={() => {
              if (!gameState || !isMyTurn) return;
              set(ref(db, `rooms/${roomId}/bowlDrag`), null).catch(() => {});
              pushGameState(revealBowlAndMove(gameState));
            }}
            onMovementComplete={() => {
              if (!gameState || gameState.turnPhase !== "moving") return;
              if (!isMyTurn && !isHost) return;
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
            onSelectDuelTarget={(dealerId) =>
              gameState &&
              pushGameState(selectTaiXiuTarget(gameState, myId, dealerId))
            }
            onSubmitDuelChoice={(choice) => {
              if (!gameState) return;
              set(ref(db, `rooms/${roomId}/duelBowlDrag`), null).catch(() => {});
              pushGameState(submitTaiXiuChoice(gameState, myId, choice));
            }}
            onRevealDuelBowl={() => {
              if (!gameState) return;
              set(ref(db, `rooms/${roomId}/duelBowlDrag`), null).catch(() => {});
              pushGameState(revealTaiXiuBowl(gameState, myId));
            }}
            onCloseDuel={() => {
              if (!gameState) return;
              set(ref(db, `rooms/${roomId}/duelBowlDrag`), null).catch(() => {});
              pushGameState(closeTaiXiuDuel(gameState));
            }}
            onBuildHouse={(tid) =>
              gameState &&
              canBuildNow &&
              pushGameState(buildHouse(gameState, tid))
            }
            onSellHouse={(tid) =>
              gameState && isMyTurn && pushGameState(sellHouse(gameState, tid))
            }
            onSellProperty={(tid) =>
              gameState &&
              isMyTurn &&
              pushGameState(sellPropertyToBank(gameState, tid))
            }
            onToggleMortgage={(tid) =>
              gameState &&
              isMyTurn &&
              pushGameState(toggleMortgage(gameState, tid))
            }
            onTogglePause={handleTogglePause}
            onResetToLobby={handleResetToLobby}
          />
        </section>

        {/* ==================== CỘT PHẢI ==================== */}
        <aside className="flex w-full shrink-0 flex-col gap-2 lg:h-[calc(100vh-12px)] lg:w-[var(--right-col)] lg:overflow-y-auto pr-0.5">
          {!gameState ? (
            <>
              <div className="theme-panel rounded-2xl border p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#9b8ec0]">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" /> Players ({lobbyList.length}/
                    {room.rules.maxPlayers})
                  </span>
                </div>

                {lobbyList.length === 0 ? (
                  <p className="py-2 text-xs text-gray-500">
                    Hãy chọn ngoại hình & Avatar trên bàn cờ để tham gia!
                  </p>
                ) : (
                  lobbyList.map((p) => {
                    const isSpeaking = Boolean(speakingMap[p.id]);
                    const hasMic = Boolean(micPeers[p.id]);
                    return (
                      <div
                        key={p.id}
                        className="theme-sub flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar
                            color={p.color}
                            avatar={p.avatar}
                            size="sm"
                            glow
                            speaking={isSpeaking}
                          />
                          <div className="flex items-center gap-1.5 font-bold text-white truncate">
                            <span className="truncate">{p.name}</span>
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
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {p.id === myId && (
                            <button
                              onClick={() => setEditingAppearance(true)}
                              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[10px] font-semibold text-white hover:bg-white/20"
                            >
                              <Palette className="h-3 w-3" /> Avatar
                            </button>
                          )}
                          {p.id === room.hostId && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                              <Crown className="h-3 w-3" /> Host
                            </span>
                          )}
                          {p.isBot && (
                            <>
                              <span className="rounded-lg bg-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-purple-400">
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

              <div className="theme-panel rounded-2xl border p-4 space-y-4 text-xs">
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
                    className="theme-sub rounded-xl border px-3 py-1.5 font-bold text-white"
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
                        : "bg-gray-600 justify-start"
                    }`}
                  >
                    <span className="h-4 w-4 rounded-full bg-white shadow" />
                  </button>
                </div>

                {/* TIỀN KHỞI ĐIỂM + NÚT GỢI Ý GẤP 1,5 LẦN Ô ĐẤT ĐẮT NHẤT */}
                <div className="space-y-2 border-t border-white/[0.07] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-white">
                      <Coins className="h-3.5 w-3.5 text-amber-400" /> Tiền khởi điểm
                    </span>
                    <span className="font-extrabold text-amber-400">
                      {formatVNDShort(room.rules.startingCash)}
                    </span>
                  </div>

                  <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 space-y-1.5">
                    <div className="flex items-start gap-1.5 text-[11px] leading-snug text-amber-500">
                      <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-400 mt-0.5" />
                      <span>
                        Gợi ý: <b>{cashRec.recommendedTr} Triệu ₫</b>{" "}
                        <span className="text-[10px] opacity-90">
                          ({cashRec.multiplierText})
                        </span>
                      </span>
                    </div>
                    {isHost &&
                      room.rules.startingCash !== cashRec.recommended && (
                        <button
                          type="button"
                          onClick={() => {
                            setCashDraft(null);
                            handleUpdateRules({
                              startingCash: cashRec.recommended,
                            });
                          }}
                          className="w-full rounded-lg bg-amber-400 py-1 text-[11px] font-black text-[#161026] hover:bg-amber-300 transition"
                        >
                          Áp dụng mức gợi ý {cashRec.recommendedTr} Tr (×1,5)
                        </button>
                      )}
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="0"
                      disabled={!isHost}
                      value={
                        cashDraft !== null ? cashDraft : String(startingCashTr)
                      }
                      onFocus={() => setCashDraft(String(startingCashTr))}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/[^\d]/g, "");
                        // Cho phép xóa trắng "" để gõ số mới, cho phép nhập "0", và tự bỏ số 0 ở đầu khi gõ tiếp số khác (VD "0" -> gõ "5" thành "5")!
                        const cleaned =
                          digitsOnly.length > 1
                            ? digitsOnly.replace(/^0+/, "") || "0"
                            : digitsOnly;
                        setCashDraft(cleaned);
                        if (cleaned !== "") {
                          const valTr = Math.min(100000, Number(cleaned));
                          handleUpdateRules({
                            startingCash: valTr * 1_000_000,
                          });
                        }
                      }}
                      onBlur={() => {
                        if (cashDraft === "") {
                          handleUpdateRules({ startingCash: 0 });
                        }
                        setCashDraft(null);
                      }}
                      className="theme-sub w-full rounded-xl border px-3 py-1.5 text-xs font-bold text-amber-400 focus:border-purple-400 focus:outline-none disabled:opacity-60"
                    />
                    <span className="shrink-0 text-[11px] font-bold text-gray-400">
                      Triệu ₫
                    </span>
                  </div>

                  {isHost && (
                    <div className="flex flex-wrap gap-1">
                      {[0, 60, 75, 90, 120, 150, 300].map((tr) => (
                        <button
                          key={tr}
                          type="button"
                          onClick={() => {
                            setCashDraft(null);
                            handleUpdateRules({ startingCash: tr * 1_000_000 });
                          }}
                          className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                            startingCashTr === tr && cashDraft === null
                              ? "bg-[#7c4dff] text-white"
                              : "theme-sub text-gray-400 hover:text-white"
                          }`}
                        >
                          {tr} Tr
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
                              : "theme-sub text-gray-300 hover:border-white/20"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[11px] font-extrabold text-white">
                              {m.name}
                            </span>
                            <span className="shrink-0 rounded-md bg-purple-500/20 px-1.5 py-0.5 text-[9px] font-bold text-purple-400">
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
                              : "bg-gray-600 justify-start"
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
              {/* DANH SÁCH NGƯỜI CHƠI TRONG TRẬN + HOẠT ẢNH +TIỀN / -TIỀN NHƯ VIDEO! */}
              <div className="theme-panel rounded-2xl border p-3 space-y-2">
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
                  const popup = moneyPopups[p.id];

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
                      className={`theme-sub relative flex items-center justify-between rounded-2xl border p-2.5 transition-all cursor-pointer ${
                        p.bankrupt
                          ? "opacity-35 line-through cursor-default"
                          : isHovered
                          ? "scale-[1.01]"
                          : ""
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar
                          color={p.color}
                          avatar={p.avatar}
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

                      {/* SỐ TIỀN + HOẠT ẢNH +TIỀN XANH / -TIỀN ĐỎ BAY MƯỢT CHUẨN VIDEO! */}
                      <div className="relative text-right shrink-0 pl-2">
                        {popup && popup.delta > 0 && (
                          <span
                            key={popup.id}
                            className="animate-money-gain pointer-events-none absolute -top-3.5 right-0 z-30 whitespace-nowrap text-xs font-black text-emerald-400 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                          >
                            {formatMoneyDelta(popup.delta)}
                          </span>
                        )}

                        <div
                          className={`text-sm font-black transition-colors duration-300 ${
                            popup
                              ? popup.delta > 0
                                ? "text-emerald-400"
                                : "text-rose-400"
                              : p.money < 0
                              ? "text-rose-500"
                              : "text-white"
                          }`}
                        >
                          {formatVNDShort(p.money)}
                        </div>

                        {popup && popup.delta < 0 && (
                          <span
                            key={popup.id}
                            className="animate-money-loss pointer-events-none absolute -bottom-3 right-0 z-30 whitespace-nowrap text-xs font-black text-rose-400 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                          >
                            {formatMoneyDelta(popup.delta)}
                          </span>
                        )}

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
                      onClick={() => setConfirmDefeat(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600/90 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-500 transition"
                    >
                      <Skull className="h-3.5 w-3.5" /> Tôi là thằng thất bại
                    </button>
                  </div>
                )}
              </div>

              {/* GIAO DỊCH (TRADES) */}
              <div className="theme-panel rounded-2xl border p-3.5 space-y-2.5">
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
                          className="theme-sub rounded-xl border p-2.5 text-[11px] space-y-1.5"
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
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-purple-400 hover:bg-purple-500/35 transition"
                            >
                              <Eye className="h-3 w-3" /> Xem
                            </button>
                          </div>

                          <div className="text-emerald-400 font-medium">
                            {fromP?.name} đưa: {formatVNDShort(tr.offerMoney)}{" "}
                            {(tr.offerJailCards || 0) > 0 &&
                              `+ ${tr.offerJailCards} Vé ra tù `}
                            {tr.offerTileIds.length > 0 &&
                              `+ ${tr.offerTileIds
                                .map((id) => currentMap.tiles[id]?.name)
                                .join(", ")}`}
                          </div>
                          <div className="text-amber-400 font-medium">
                            {toP?.name} đưa: {formatVNDShort(tr.requestMoney)}{" "}
                            {(tr.requestJailCards || 0) > 0 &&
                              `+ ${tr.requestJailCards} Vé ra tù `}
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

              {/* TÀI SẢN CỦA BẠN (ĐỒNG BỘ ICON NGÔI NHÀ & ICON KHÁCH SẠN!) */}
              <div className="theme-panel flex-1 rounded-2xl border p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                  <span className="flex items-center gap-1.5"><Home className="h-3.5 w-3.5 text-purple-400" /> Tài sản của bạn ({myOwnedTiles.length})</span>
                  <select
                    value={propertySort}
                    onChange={(e) => setPropertySort(e.target.value as typeof propertySort)}
                    className="theme-sub rounded-lg px-1.5 py-1 text-[10px] text-white"
                    title="Sắp xếp tài sản"
                  >
                    <option value="board">Theo bàn cờ</option>
                    <option value="price">Giá cao</option>
                    <option value="name">Tên A–Z</option>
                  </select>
                </div>

                {myOwnedTiles.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    Chưa sở hữu bất động sản nào.
                  </p>
                ) : (
                  <div className="space-y-2 overflow-y-auto pr-1">
                    {sortedOwnedTiles.map((t) => {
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
                          className={`theme-sub rounded-xl border p-2 text-xs space-y-2 transition ${spotlightTileId === t.id ? "ring-2 ring-white/75 brightness-125" : ""}`}
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <button
                              onClick={() => {
                                setSelectedTile(t);
                                setSpotlightTileId((current) => current === t.id ? null : t.id);
                              }}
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

                            <span className="inline-flex items-center gap-1 text-[11px] shrink-0 font-black text-emerald-400">
                              {prop.mortgaged ? (
                                "Cầm cố"
                              ) : prop.houses === 5 ? (
                                <HotelSolidIcon className="h-4 w-4 text-amber-400" />
                              ) : prop.houses > 0 ? (
                                <>
                                  <HouseSolidIcon className="h-3.5 w-3.5" />
                                  <span>×{prop.houses}</span>
                                </>
                              ) : (
                                ""
                              )}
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
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-500"
                                  >
                                    {prop.houses === 4 ? (
                                      <HotelSolidIcon className="h-3 w-3" />
                                    ) : (
                                      <HouseSolidIcon className="h-3 w-3" />
                                    )}
                                    <span>+ Xây ({formatVNDShort(t.houseCost)})</span>
                                  </button>
                                )}
                              {t.type === "property" && prop.houses > 0 && (
                                <button
                                  onClick={() =>
                                    pushGameState(sellHouse(gameState, t.id))
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-amber-500"
                                >
                                  <HouseSolidIcon className="h-3 w-3" />
                                  <span>- Bán nhà</span>
                                </button>
                              )}
                              {prop.houses === 0 &&
                                !prop.mortgaged &&
                                !hasGroupHouses && (
                                  <button
                                    onClick={() =>
                                      pushGameState(
                                        sellPropertyToBank(gameState, t.id)
                                      )
                                    }
                                    className="rounded-lg bg-rose-700 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-600"
                                  >
                                    Bán đất (+50%)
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

      {/* Cục chat nổi: bấm để mở, giữ phần tiêu đề để kéo đi vị trí khác. */}
      <div
        className="fixed z-40 w-[min(320px,calc(100vw-16px))]"
        style={{ left: chatPosition.x, bottom: chatPosition.y }}
      >
        {chatOpen ? (
          <div className="liquid-glass overflow-hidden rounded-2xl p-3 shadow-2xl">
            <div onPointerDown={startChatDrag} className="mb-2 flex cursor-grab touch-none items-center justify-between gap-2 border-b border-white/15 pb-2 text-xs font-black text-white active:cursor-grabbing">
              <span className="flex items-center gap-1.5"><GripHorizontal className="h-4 w-4 text-zinc-300" /> Chat</span>
              <button type="button" onClick={() => setChatOpen(false)} className="rounded-lg p-1 text-zinc-300 hover:bg-white/15"><X className="h-4 w-4" /></button>
            </div>
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {chatList.length === 0 ? <p className="py-6 text-center text-zinc-400">Chưa có tin nhắn.</p> : chatList.map((msg) => (
                <div key={msg.id} className="theme-sub rounded-xl px-2.5 py-1.5 break-words">
                  <span className="font-bold" style={{ color: msg.senderColor }}>{msg.senderName}: </span><span className="text-zinc-100">{msg.text}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            {activeTypers.length > 0 && <p className="mt-2 truncate text-[10px] text-zinc-300">{activeTypers.map((t) => t.name).join(", ")} đang soạn...</p>}
            <form onSubmit={handleSendChat} className="mt-2 flex gap-1.5">
              <input value={chatInput} onChange={(e) => handleChatInputChange(e.target.value)} onBlur={clearMyTyping} placeholder="Nhắn tin..." className="theme-sub min-w-0 flex-1 rounded-xl px-3 py-2 text-xs text-white outline-none" />
              <button type="submit" className="liquid-btn-primary rounded-xl px-3"><Send className="h-3.5 w-3.5" /></button>
            </form>
          </div>
        ) : (
          <button type="button" onClick={() => setChatOpen(true)} className="liquid-glass flex items-center gap-2 rounded-full px-4 py-3 text-xs font-black text-white shadow-xl transition hover:scale-105">
            <MessageCircle className="h-4 w-4" /> Chat {chatList.length > 0 && <span className="rounded-full bg-white/20 px-1.5 py-0.5">{chatList.length}</span>}
          </button>
        )}
      </div>

      {confirmDefeat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md">
          <div className="liquid-glass w-full max-w-sm rounded-3xl p-6 text-center">
            <Skull className="mx-auto mb-3 h-9 w-9 text-rose-300" />
            <h2 className="text-lg font-black text-white">Xác nhận đầu hàng?</h2>
            <p className="mt-2 text-xs text-zinc-300">Bạn sẽ bị tính là phá sản và không thể quay lại ván này.</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={() => setConfirmDefeat(false)} className="theme-sub rounded-xl py-2.5 text-xs font-bold text-white">Không</button>
              <button onClick={handleDeclareDefeat} className="rounded-xl bg-rose-600 py-2.5 text-xs font-black text-white hover:bg-rose-500">Xác nhận</button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL CÀI ĐẶT ==================== */}
      {showUISettings && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-all duration-200 ${
            isDraggingSettingSlider
              ? "bg-transparent backdrop-blur-none"
              : "bg-black/75 backdrop-blur-sm"
          }`}
        >
          <div
            className={`theme-panel w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-purple-400/35 p-6 shadow-2xl space-y-4 transition-opacity duration-150 ${
              isDraggingSettingSlider ? "opacity-20" : "opacity-100"
            }`}
          >
            {/* Header Cài đặt + Nút "?" Giải thích luật game */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-base font-extrabold text-white">
                <SlidersHorizontal className="h-5 w-5 text-purple-400" />
                <span>
                  {showGameGuide
                    ? "Giải thích Luật chơi & Cơ chế"
                    : "Cài đặt Giao diện & Sân chơi"}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setShowGameGuide(!showGameGuide);
                  }}
                  title="Xem chú thích giải thích luật chơi (?)"
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-black transition ${
                    showGameGuide
                      ? "border-amber-400 bg-amber-400 text-[#140e24]"
                      : "border-purple-400/40 bg-purple-500/20 text-purple-300 hover:bg-purple-500/35"
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>? Luật chơi</span>
                </button>
                <button
                  onClick={() => setShowUISettings(false)}
                  className="rounded-xl p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {showGameGuide ? (
              /* TRANG "?" CHÚ THÍCH GIẢI THÍCH CHI TIẾT GAME */
              <div className="space-y-2.5 text-xs leading-relaxed text-gray-200">
                <div className="theme-sub rounded-2xl border p-3 space-y-1">
                  <div className="font-extrabold text-amber-400">
                    1. Khởi hành & Vốn gợi ý
                  </div>
                  <p>
                    • Mức tiền khởi điểm gợi ý bằng <b>1,5 lần</b> giá ô đất đắt
                    nhất của bản đồ. Đi qua ô <b>BẮT ĐẦU</b> nhận{" "}
                    <b className="text-emerald-400">+20 Tr</b>; đáp dừng{" "}
                    <b>ĐÚNG ô BẮT ĐẦU</b> nhận{" "}
                    <b className="text-amber-400">+30 Tr</b>.
                  </p>
                </div>

                <div className="theme-sub rounded-2xl border p-3 space-y-1">
                  <div className="font-extrabold text-emerald-400">
                    2. Sở hữu Đủ Bộ Màu, Xây Nhà & Khách Sạn
                  </div>
                  <p>
                    • Gom đủ toàn bộ các ô đất cùng màu sẽ kích hoạt{" "}
                    <b>nháy sáng màu bộ đất</b>, <b>nhân đôi (x2)</b> tiền thuê
                    đất trống và mở khóa nâng cấp từ <b>1 → 4 Nhà</b> lên{" "}
                    <b>Khách Sạn</b>. Mỗi ô đất có bảng giá mua và tiền thuê
                    riêng biệt.
                  </p>
                </div>

                <div className="theme-sub rounded-2xl border p-3 space-y-1">
                  <div className="font-extrabold text-rose-400">
                    3. Luật Nhà Tù & Hũ Nghỉ Dưỡng
                  </div>
                  <p>
                    • <b>Nhà Tù:</b> Khi chủ đất đang ở tù, người khác đạp vào
                    đất của họ được <b>miễn tiền thuê</b>. Nộp <b>5 Tr</b> hoặc
                    dùng <b>Vé Ra Tù</b> để thoát sớm (hết 3 lượt bắt buộc nộp 5
                    Tr).
                  </p>
                  <p>
                    • <b>Thuế & Nghỉ Dưỡng:</b> Thuế TNCN trừ <b>10%</b> tổng
                    tiền mặt. Mọi khoản thuế & tiền phạt đều gom vào{" "}
                    <b>Hũ Nghỉ Dưỡng</b> — ai bước vào Trạm Nghỉ Dưỡng sẽ{" "}
                    <b>ôm trọn toàn bộ Hũ tiền</b> và nghỉ 1 lượt.
                  </p>
                </div>

                <div className="theme-sub rounded-2xl border p-3 space-y-1">
                  <div className="font-extrabold text-purple-400">
                    4. Khí Vận, Cơ Hội & Lãnh Địa TÀI XỈU NGAY 1v1
                  </div>
                  <p>
                    • Các thẻ <b>Khí Vận</b> và <b>Cơ Hội</b> được rút lần lượt
                    theo thứ tự. Khi trúng thẻ <b>TÀI XỈU NGAY!</b>, bạn kéo 1
                    đối thủ vào Lãnh Địa làm Nhà Cái (cược bắt buộc <b>5 Tr</b>
                    ), tự chọn cửa <b>TÀI (11–17) / XỈU (4–10) / BÃO (Bộ 3)</b>{" "}
                    và trực tiếp kéo nặn mở bát 3 xúc xắc!
                  </p>
                </div>

                <div className="theme-sub rounded-2xl border p-3 space-y-1">
                  <div className="font-extrabold text-sky-400">
                    5. Đấu Giá, Giao Dịch & Xử lý Kẹt Lượt
                  </div>
                  <p>
                    • Bỏ qua ô đất trống sẽ mở phiên <b>Đấu Giá</b> cho cả bàn.
                    Dùng thanh gạt tiền trong mục <b>Tạo Trade</b> để thương
                    lượng nhà đất. Nếu mạng chập chờn làm Bot hoặc xúc xắc đứng
                    yên, bấm nút <b>Gỡ kẹt lượt / Cho Bot đi tiếp</b> ngay trong
                    Cài đặt.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowGameGuide(false)}
                  className="w-full rounded-xl bg-[#7c4dff] py-2.5 text-xs font-extrabold text-white hover:bg-[#8d62ff] transition"
                >
                  Quay lại Cài đặt
                </button>
              </div>
            ) : (
              /* TRANG CÀI ĐẶT CHÍNH */
              <>
                {/* 1. Chọn Chủ đề màu nền (Hoạt động cho TẤT CẢ các màu!) */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-gray-300">
                    Chủ đề màu giao diện (Giữ nguyên 100% màu các bộ đất):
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
                            : "theme-sub text-gray-300 hover:border-white/30"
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

                <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                  <div>
                    <div className="text-xs font-bold text-gray-200">Ảnh nền bàn chơi</div>
                    <div className="mt-0.5 text-[10px] text-gray-400">Ảnh dưới 1.5 MB, chỉ lưu trên thiết bị này.</div>
                  </div>
                  <div className="flex gap-1.5">
                    {wallpaper && <button type="button" onClick={() => { setWallpaper(null); localStorage.removeItem("ctp_wallpaper"); }} className="theme-sub rounded-lg px-2 py-1.5 text-[10px] font-bold text-white">Bỏ nền</button>}
                    <button type="button" onClick={() => wallpaperInputRef.current?.click()} className="liquid-btn-primary rounded-lg px-2.5 py-1.5 text-[10px] font-black">Chọn ảnh</button>
                  </div>
                </div>

                {/* 2. Xúc xắc 3D */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-gray-300">
                    Chất liệu cục xúc xắc bo tròn:
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectDiceSkin("ivory")}
                      className={`rounded-xl border p-2.5 text-xs font-bold transition ${
                        diceSkin === "ivory"
                          ? "border-amber-400 bg-amber-500/20 text-white"
                          : "theme-sub text-gray-300"
                      }`}
                    >
                      Ngà Đúc Bo Tròn (Chấm Đỏ/Đen)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectDiceSkin("crimson")}
                      className={`rounded-xl border p-2.5 text-xs font-bold transition ${
                        diceSkin === "crimson"
                          ? "border-rose-400 bg-rose-500/20 text-white"
                          : "theme-sub text-gray-300"
                      }`}
                    >
                      Đá Đỏ Lì Bo Tròn (Chấm Trắng)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectDiceSkin("obsidian")}
                      className={`col-span-2 rounded-xl border p-2.5 text-xs font-bold transition ${
                        diceSkin === "obsidian"
                          ? "border-white bg-white/20 text-white"
                          : "theme-sub text-gray-300"
                      }`}
                    >
                      Obsidian khắc chìm (3D chân thực)
                    </button>
                  </div>
                </div>

                {/* 3. Chỉnh kích thước & Vị trí sân chơi (TRONG LÚC KÉO BẢNG SẼ TỰ ĐỘNG TRONG SUỐT!) */}
                <div className="space-y-3 border-t border-white/10 pt-3 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-purple-400 font-semibold">
                    <span>
                      Giữ kéo thanh gạt bên dưới — bảng sẽ tự mờ trong suốt để
                      nhìn trực tiếp sân chơi:
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-white">
                      Thu phóng sân chơi ({Math.round(boardScale * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={70}
                      max={135}
                      value={Math.round(boardScale * 100)}
                      onPointerDown={() => setIsDraggingSettingSlider(true)}
                      onTouchStart={() => setIsDraggingSettingSlider(true)}
                      onChange={(e) =>
                        setBoardScale(Number(e.target.value) / 100)
                      }
                      className="w-44 cursor-pointer accent-purple-500"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-white">
                      Kéo sân chơi Lên / Xuống ({boardOffsetY}px)
                    </span>
                    <input
                      type="range"
                      min={-160}
                      max={160}
                      value={boardOffsetY}
                      onPointerDown={() => setIsDraggingSettingSlider(true)}
                      onTouchStart={() => setIsDraggingSettingSlider(true)}
                      onChange={(e) => setBoardOffsetY(Number(e.target.value))}
                      className="w-44 cursor-pointer accent-purple-500"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-white">
                      Chế độ mở rộng bàn cờ cực đại
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedBoard(!expandedBoard)}
                      className={`inline-flex h-5 w-10 items-center rounded-full p-0.5 transition ${
                        expandedBoard
                          ? "bg-[#7c4dff] justify-end"
                          : "bg-gray-600 justify-start"
                      }`}
                    >
                      <span className="h-4 w-4 rounded-full bg-white shadow" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleToggleFullscreen}
                      className="theme-sub inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-bold text-white hover:brightness-110 transition"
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

                {/* 4. NÚT HỖ TRỢ ĐỂ BOT ĐI TIẾP / GỠ KẸT LƯỢT NẾU ĐỨNG YÊN */}
                {gameState && gameState.phase === "playing" && (
                  <div className="border-t border-white/10 pt-3">
                    <button
                      type="button"
                      onClick={handleForceUnstick}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/45 bg-amber-500/15 py-2.5 text-xs font-extrabold text-amber-400 hover:bg-amber-500/25 transition"
                    >
                      <Wrench className="h-4 w-4" />
                      <span>Hỗ trợ gỡ kẹt lượt / Cho Bot đi tiếp ngay</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {showTradeModal && gameState && (
        <TradeModal
          map={currentMap}
          gameState={gameState}
          myId={myId}
          onClose={() => setShowTradeModal(false)}
          onSubmit={(
            toId,
            offerMoney,
            reqMoney,
            offerTiles,
            reqTiles,
            offerJailCards,
            reqJailCards
          ) => {
            pushGameState(
              createTradeOffer(
                gameState,
                myId,
                toId,
                offerMoney,
                reqMoney,
                offerTiles,
                reqTiles,
                offerJailCards,
                reqJailCards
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
