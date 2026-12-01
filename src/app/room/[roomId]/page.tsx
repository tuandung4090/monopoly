"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { onValue, push, ref, remove, set, update } from "firebase/database";
import { db } from "@/lib/firebase";
import { sound } from "@/lib/sound";
import { useVoiceChat } from "@/hooks/useVoiceChat";
import Board, { UtilityVectorIcon } from "@/components/Board";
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
  completeMovement,
  createInitialGameState,
  createTradeOffer,
  declareBankruptcy,
  declineTradeOffer,
  endTurn,
  groupHasAnyHouses,
  handleTurnTimeout,
  ownsFullGroup,
  passAuction,
  payJailFine,
  placeAuctionBid,
  revealBowlAndMove,
  rollDiceAndMove,
  sellHouse,
  shakeBowlForRoll,
  skipBuying,
  stepBotActions,
  toggleMortgage,
  useJailFreeCard,
  waitInPrison,
} from "@/engine/gameEngine";
import {
  ArrowLeftRight,
  ArrowRight,
  Bot,
  Check,
  Coins,
  Copy,
  Crown,
  Eye,
  Home,
  KeyRound,
  Lock,
  Map as MapIcon,
  Maximize2,
  Mic,
  MicOff,
  Palette,
  Palmtree,
  Plane,
  Play,
  RotateCcw,
  Send,
  Settings,
  Skull,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";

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
    activeCard: raw.activeCard || null,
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

  const { micOn, micError, speakingMap, micPeers, toggleMic } = useVoiceChat(
    roomId,
    myId
  );

  const lastStateSigRef = useRef<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let id = localStorage.getItem("ctp_player_id");
    if (!id) {
      id = "u_" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("ctp_player_id", id);
    }
    const savedName = localStorage.getItem("ctp_player_name") || "td";
    const savedColor =
      localStorage.getItem("ctp_player_color") || PLAYER_COLORS[3];
    setMyId(id);
    setMyName(savedName);
    setMyColor(savedColor);
  }, []);

  useEffect(() => {
    if (!roomId) return;
    const roomRef = ref(db, `rooms/${roomId}`);
    const unsub = onValue(roomRef, (snap) => {
      if (!snap.exists()) {
        setNotFound(true);
        setRoom(null);
      } else {
        setNotFound(false);
        const val = snap.val() as RoomData;
        setRoom(val);

        const gs = normalizeGameState(val.gameState);
        if (gs) {
          const sig = `${gs.logs?.[0]?.id || ""}_${gs.currentPlayerIndex}_${gs.turnPhase}`;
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
  }, [roomId]);

  const chatCount = Object.keys(room?.chat || {}).length;
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatCount]);

  // Chủ phòng điều khiển Bot AI (đợi hiệu ứng nhảy quân cờ xong mới bước tiếp)
  useEffect(() => {
    if (!room || !myId) return;
    if (room.hostId !== myId) return;
    const gs = normalizeGameState(room.gameState);
    if (!gs || gs.phase !== "playing") return;

    const hopSteps = Math.abs(gs.lastMove?.steps || 6);
    const delayMs =
      gs.turnPhase === "moving"
        ? 1350 + hopSteps * 105 + 160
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

  if (notFound) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#120d1d] text-white space-y-4 px-4 text-center">
        <div className="text-3xl font-black">
          P35 <span className="text-lg text-[#9d8df1]">by td</span>
        </div>
        <p className="text-base font-semibold text-gray-300">
          Không tìm thấy phòng <b className="text-purple-300">{roomId}</b>.
        </p>
        <button
          onClick={() => router.push("/")}
          className="rounded-2xl bg-[#7c4dff] px-6 py-3 text-sm font-bold hover:bg-[#8d62ff] transition"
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

  const isLargeMap = currentMap.tiles.length > 40;

  return (
    <main
      className={`min-h-screen ${
        isLargeMap ? "" : "lg:h-screen lg:overflow-hidden"
      } bg-[#120d1d] text-gray-100 p-1.5`}
    >
      <div
        className={`mx-auto grid h-full w-full grid-cols-1 gap-2 items-start ${
          expandedBoard || isLargeMap
            ? "lg:grid-cols-[208px_minmax(0,1fr)_248px]"
            : "lg:grid-cols-[248px_minmax(0,1fr)_292px]"
        }`}
      >
        {/* ==================== CỘT TRÁI ==================== */}
        <aside className="flex flex-col gap-2 lg:sticky lg:top-1.5 lg:h-[calc(100vh-12px)] lg:overflow-hidden">
          <div className="shrink-0 rounded-2xl border border-white/[0.07] bg-[#181229] p-3 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <button
                onClick={() => router.push("/")}
                className="text-left group"
              >
                <span className="text-2xl font-black tracking-tight text-white group-hover:text-purple-300 transition">
                  P35
                </span>
                <span className="ml-1.5 text-xs font-extrabold text-[#9d8df1]">
                  by td
                </span>
              </button>
              <span className="rounded-lg bg-white/5 px-2 py-0.5 text-[10px] font-mono font-bold text-purple-300">
                #{roomId}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={toggleMic}
                title={
                  micOn
                    ? "Đang bật Micro đàm thoại (Bấm để tắt)"
                    : "Bật Micro giao tiếp với phòng"
                }
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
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
                  <Volume2 className="h-4 w-4 text-purple-300" />
                )}
              </button>

              <button
                onClick={() => setExpandedBoard(!expandedBoard)}
                title="Phóng to bàn cờ"
                className="hidden lg:flex rounded-xl bg-white/[0.06] p-2 text-gray-300 hover:bg-white/10 transition"
              >
                <Maximize2 className="h-4 w-4" />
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

          <div className="shrink-0 rounded-2xl border border-white/[0.07] bg-[#181229] p-3 space-y-2">
            <div className="text-[11px] font-semibold text-[#9b8ec0]">
              Share this game
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 truncate rounded-xl bg-[#110c1d] px-3 py-2 text-[11px] font-mono text-gray-300">
                p35.td/room/{roomId}
              </div>
              <button
                onClick={handleCopyInvite}
                className="flex shrink-0 items-center gap-1 rounded-xl bg-[#261d42] px-3 py-2 text-xs font-bold text-white hover:bg-[#332758] transition"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>

          {!gameState && isHost && (
            <div className="shrink-0 rounded-2xl border border-purple-500/25 bg-[#181229] p-3 space-y-2">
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
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-bold text-purple-200 hover:bg-white/10 transition"
                >
                  <Bot className="h-4 w-4 text-purple-400" /> + Thêm Bot AI
                </button>
              )}
            </div>
          )}

          {/* Khung Chat */}
          <div className="flex min-h-[240px] flex-1 flex-col rounded-2xl border border-white/[0.07] bg-[#181229] p-3">
            <div className="mb-2 text-center text-xs font-bold text-[#9b8ec0]">
              Chat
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
                    className="rounded-xl bg-[#120d1d]/80 px-2.5 py-1.5 break-words"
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
                placeholder="Say something..."
                className="flex-1 rounded-xl border border-white/10 bg-[#110c1d] px-3 py-2 text-xs text-white focus:border-purple-400 focus:outline-none"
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

        {/* ==================== CỘT GIỮA: BÀN CỜ MỞ RỘNG CỠ ĐẠI ==================== */}
        <section className="flex items-center justify-center">
          <Board
            map={currentMap}
            gameState={gameState}
            lobbyPlayers={lobbyList}
            hostId={room.hostId}
            roomId={roomId}
            myId={myId}
            isHost={isHost}
            expanded={expandedBoard}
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

        {/* ==================== CỘT PHẢI ==================== */}
        <aside className="flex flex-col gap-2 lg:sticky lg:top-1.5 lg:h-[calc(100vh-12px)] lg:overflow-y-auto pr-0.5">
          {!gameState ? (
            <>
              <div className="rounded-2xl border border-white/[0.07] bg-[#181229] p-3.5 space-y-2.5">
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
                        className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#211938] px-3 py-2 text-xs"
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
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              <Crown className="h-3 w-3" /> Host
                            </span>
                          )}
                          {p.isBot && (
                            <>
                              <span className="rounded-lg bg-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-purple-200">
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

              <div className="rounded-2xl border border-white/[0.07] bg-[#181229] p-4 space-y-4 text-xs">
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
                    className="rounded-xl border border-white/10 bg-[#241b3d] px-3 py-1.5 font-bold text-white"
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

                <div className="space-y-2 border-t border-white/[0.07] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-white">
                      <Coins className="h-3.5 w-3.5 text-amber-400" /> Tiền khởi điểm
                    </span>
                    <span className="font-extrabold text-amber-300">
                      {formatVNDShort(room.rules.startingCash)}
                    </span>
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
                      className="w-full rounded-xl border border-white/10 bg-[#110c1d] px-3 py-1.5 text-xs font-bold text-amber-300 focus:border-purple-400 focus:outline-none disabled:opacity-60"
                    />
                    <span className="shrink-0 text-[11px] font-bold text-gray-400">
                      Triệu ₫
                    </span>
                  </div>

                  {isHost && (
                    <div className="flex flex-wrap gap-1">
                      {[100, 150, 300, 500, 1000].map((tr) => (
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

                {/* Danh sách 9 Bản đồ từ 40 Ô đến 60 Ô Cực Đại */}
                <div className="space-y-2 border-t border-white/[0.07] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-white">
                      <MapIcon className="h-3.5 w-3.5 text-purple-400" /> Chọn Bản đồ ({MAPS.length} map)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 max-h-60 overflow-y-auto pr-1">
                    {MAPS.map((m) => (
                      <button
                        key={m.id}
                        disabled={!isHost}
                        onClick={() => handleSelectMap(m.id)}
                        className={`rounded-xl border p-2 text-left transition ${
                          m.id === room.mapId
                            ? "border-purple-400 bg-purple-600/20 text-white"
                            : "border-white/5 bg-[#120d1d] text-gray-300 hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-extrabold">
                            {m.name}
                          </span>
                          <span className="shrink-0 rounded-md bg-purple-500/20 px-1.5 py-0.5 text-[9px] font-bold text-purple-200">
                            {m.badge}
                          </span>
                        </div>
                        <div className="mt-0.5 line-clamp-1 text-[10px] text-gray-400">
                          {m.description}
                        </div>
                      </button>
                    ))}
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
              {/* Danh sách người chơi trong trận (DI CHUỘT VÀO NHÂN VẬT ĐỂ RỌI SÁNG NHÀ CỦA NGƯỜI ĐÓ!) */}
              <div className="rounded-2xl border border-white/[0.07] bg-[#181229] p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px] text-[#9b8ec0]">
                  <span className="font-bold uppercase tracking-wider">
                    Tỷ phú trong bàn
                  </span>
                  <span>💡 Di chuột vào ảnh để soi đất</span>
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
                      className={`flex items-center justify-between rounded-2xl border p-2.5 transition-all cursor-pointer ${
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
                                className="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1 text-[9px] text-amber-300"
                              >
                                <Lock className="h-2.5 w-2.5" />
                                {p.prisonTurns}/3
                              </span>
                            )}
                            {(p.vacationTurns || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1 text-[9px] text-emerald-300">
                                <Palmtree className="h-2.5 w-2.5" /> Nghỉ
                              </span>
                            )}
                            {(p.jailFreeCards || 0) > 0 && (
                              <span
                                title="Đang giữ Vé Ra Tù Miễn Phí"
                                className="inline-flex items-center gap-0.5 rounded bg-sky-500/25 px-1 text-[9px] text-sky-300"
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
                            p.money < 0 ? "text-rose-400" : "text-white"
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

              {/* GIAO DỊCH (TRADES) — MỌI NGƯỜI TRONG BÀN ĐỀU BẤM "XEM" ĐƯỢC TRADE CỦA NGƯỜI KHÁC! */}
              <div className="rounded-2xl border border-white/[0.07] bg-[#181229] p-3.5 space-y-2.5">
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
                          className="rounded-xl border border-purple-400/30 bg-[#211938] p-2.5 text-[11px] space-y-1.5"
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
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-purple-200 hover:bg-purple-500/35 transition"
                            >
                              <Eye className="h-3 w-3" /> Xem
                            </button>
                          </div>

                          <div className="text-emerald-300">
                            {fromP?.name} đưa: {formatVNDShort(tr.offerMoney)}{" "}
                            {tr.offerTileIds.length > 0 &&
                              `+ ${tr.offerTileIds
                                .map((id) => currentMap.tiles[id]?.name)
                                .join(", ")}`}
                          </div>
                          <div className="text-amber-300">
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
              <div className="flex-1 rounded-2xl border border-white/[0.07] bg-[#181229] p-3.5 space-y-2.5">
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
                          className="rounded-xl border border-white/[0.07] bg-[#1f1836] p-2 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <button
                              onClick={() => setSelectedTile(t)}
                              className="flex items-center gap-2.5 font-bold text-white hover:text-purple-300 truncate text-left"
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
                                <div className="text-[10px] text-amber-300">
                                  {formatVNDShort(t.price)}
                                </div>
                              </div>
                            </button>
                            <span className="text-[10px] shrink-0 font-bold text-emerald-300">
                              {prop.mortgaged
                                ? "🔒 Cầm cố"
                                : prop.houses === 5
                                ? "🏨 KS"
                                : prop.houses > 0
                                ? `🏠 ×${prop.houses}`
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
