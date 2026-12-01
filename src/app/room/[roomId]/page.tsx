"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { onValue, push, ref, remove, set, update } from "firebase/database";
import { db } from "@/lib/firebase";
import { sound } from "@/lib/sound";
import Board from "@/components/Board";
import TradeModal from "@/components/TradeModal";
import { MAPS } from "@/data/maps";
import { GameRules, GameState, Tile } from "@/types/game";
import { ChatMessage, LobbyPlayer, RoomData } from "@/types/room";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import {
  PLAYER_COLORS,
  acceptTradeOffer,
  buildHouse,
  buyCurrentTile,
  calculatePlayerNetWorth,
  createInitialGameState,
  createTradeOffer,
  declareBankruptcy,
  declineTradeOffer,
  endTurn,
  groupHasAnyHouses,
  ownsFullGroup,
  passAuction,
  payJailFine,
  placeAuctionBid,
  rollDiceAndMove,
  sellHouse,
  skipBuying,
  stepBotActions,
  toggleMortgage,
} from "@/engine/gameEngine";
import {
  ArrowLeftRight,
  Bot,
  Check,
  Copy,
  Home,
  LogOut,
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
    properties: raw.properties || {},
    logs: raw.logs || [],
    dice: raw.dice || null,
    activeCard: raw.activeCard || null,
    winnerId: raw.winnerId || null,
    lastEvent: raw.lastEvent || null,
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
  const [myName, setMyName] = useState<string>("");
  const [myColor, setMyColor] = useState<string>(PLAYER_COLORS[0]);
  const [room, setRoom] = useState<RoomData | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [selectedTile, setSelectedTile] = useState<Tile | null>(null);
  const [copied, setCopied] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [muted, setMuted] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);

  const lastLogIdRef = useRef<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let id = localStorage.getItem("ctp_player_id");
    if (!id) {
      id = "u_" + Math.random().toString(36).slice(2, 10);
      localStorage.setItem("ctp_player_id", id);
    }
    const savedName = localStorage.getItem("ctp_player_name") || "Người chơi";
    setMyId(id);
    setMyName(savedName);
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

        // Phát âm thanh khi có sự kiện mới trên bàn cờ
        const gs = normalizeGameState(val.gameState);
        const newestLogId = gs?.logs?.[0]?.id || null;
        if (newestLogId && newestLogId !== lastLogIdRef.current) {
          if (lastLogIdRef.current !== null && gs?.lastEvent) {
            sound.play(gs.lastEvent);
          }
          lastLogIdRef.current = newestLogId;
        }
      }
    });
    return () => unsub();
  }, [roomId]);

  // Tự động cuộn khung chat khi có tin nhắn mới
  const chatCount = Object.keys(room?.chat || {}).length;
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatCount]);

  // Chủ phòng tự chạy Bot (lượt đi, đấu giá, phản hồi giao dịch)
  useEffect(() => {
    if (!room || !myId) return;
    if (room.hostId !== myId) return;
    const gs = normalizeGameState(room.gameState);
    if (!gs || gs.phase !== "playing") return;

    const timer = setTimeout(() => {
      const next = stepBotActions(gs);
      if (next !== gs) {
        set(ref(db, `rooms/${roomId}/gameState`), sanitizeForFirebase(next));
      }
    }, 850);

    return () => clearTimeout(timer);
  }, [room, myId, roomId]);

  const toggleSound = () => {
    sound.muted = !muted;
    setMuted(!muted);
  };

  if (notFound) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#0d0a17] text-white space-y-4">
        <p className="text-lg font-bold">Phòng {roomId} không tồn tại!</p>
        <button
          onClick={() => router.push("/")}
          className="rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold hover:bg-purple-500"
        >
          Về trang chủ
        </button>
      </main>
    );
  }

  if (!room || !myId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0d0a17] text-purple-300">
        Đang tải phòng {roomId}...
      </main>
    );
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

  const chatList: ChatMessage[] = Object.values(room.chat || {}).sort(
    (a, b) => a.createdAt - b.createdAt
  );

  const pushGameState = async (next: GameState) => {
    await set(ref(db, `rooms/${roomId}/gameState`), sanitizeForFirebase(next));
  };

  const handleResetToLobby = async () => {
    if (!isHost) return;
    setSelectedTile(null);
    setShowTradeModal(false);
    await set(ref(db, `rooms/${roomId}/gameState`), null);
  };

  const handleJoinLobby = async () => {
    if (lobbyList.length >= room.rules.maxPlayers) return;
    const usedColors = lobbyList.map((p) => p.color);
    const chosenColor = usedColors.includes(myColor)
      ? PLAYER_COLORS.find((c) => !usedColors.includes(c)) || myColor
      : myColor;

    localStorage.setItem("ctp_player_name", myName.trim() || "Người chơi");
    await set(ref(db, `rooms/${roomId}/lobbyPlayers/${myId}`), {
      id: myId,
      name: myName.trim() || "Người chơi",
      color: chosenColor,
      joinedAt: Date.now(),
      isBot: false,
    });
  };

  const handleUpdateRules = async (patch: Partial<GameRules>) => {
    if (!isHost || gameState) return;
    await update(ref(db, `rooms/${roomId}/rules`), patch);
  };

  const handleSelectMap = async (mapId: string) => {
    if (!isHost || gameState) return;
    await set(ref(db, `rooms/${roomId}/mapId`), mapId);
  };

  const handleAddBot = async () => {
    if (!isHost || gameState || lobbyList.length >= room.rules.maxPlayers) return;
    const usedColors = lobbyList.map((p) => p.color);
    const botColor =
      PLAYER_COLORS.find((c) => !usedColors.includes(c)) ||
      PLAYER_COLORS[lobbyList.length % PLAYER_COLORS.length];
    const botNum = lobbyList.filter((p) => p.isBot).length + 1;
    const botId = `bot_${Date.now().toString(36)}`;

    await set(ref(db, `rooms/${roomId}/lobbyPlayers/${botId}`), {
      id: botId,
      name: `Bot Tỷ Phú ${botNum}`,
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
      senderColor: me?.color || "#a855f7",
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
      ? currentMap.tiles.filter((t) => gameState.properties[t.id]?.ownerId === myId)
      : [];

  return (
    <main className="min-h-screen bg-[#0d0a17] text-gray-100 p-3 sm:p-5">
      <div className="mx-auto grid max-w-[1480px] grid-cols-1 gap-4 lg:grid-cols-[280px_1fr_320px] items-start">
        {/* CỘT TRÁI: Mã phòng, Âm thanh, Mời bạn & Chat */}
        <aside className="rounded-2xl border border-white/10 bg-[#161224] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-extrabold text-white">
                PHÒNG <span className="text-purple-400">{roomId}</span>
              </h1>
              <p className="text-[11px] text-gray-400">
                {gameState
                  ? gameState.phase === "finished"
                    ? "Ván đấu đã kết thúc"
                    : "Đang thi đấu Online"
                  : `Sảnh chờ (${lobbyList.length}/${room.rules.maxPlayers})`}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => router.push("/")}
                title="Rời phòng về trang chủ"
                className="rounded-lg bg-white/10 p-1.5 text-gray-300 hover:bg-white/20"
              >
                <LogOut className="h-4 w-4" />
              </button>
              <button
                onClick={toggleSound}
                title={muted ? "Bật âm thanh" : "Tắt âm thanh"}
                className="rounded-lg bg-white/10 p-1.5 text-gray-200 hover:bg-white/20"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                )}
              </button>
              <button
                onClick={handleCopyInvite}
                className="flex items-center gap-1 rounded-lg bg-purple-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-purple-500"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Đã chép" : "Link"}
              </button>
            </div>
          </div>

          {gameState && isHost && (
            <button
              onClick={handleResetToLobby}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-semibold text-gray-300 hover:bg-white/15 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Về sảnh chờ / Đổi luật
            </button>
          )}

          {!gameState && !isJoinedLobby && (
            <div className="rounded-xl border border-purple-500/40 bg-[#1e1933] p-3 space-y-2.5">
              <div className="text-xs font-bold text-purple-300">Tham gia bàn chơi</div>
              <input
                value={myName}
                onChange={(e) => setMyName(e.target.value)}
                placeholder="Tên của bạn..."
                maxLength={20}
                className="w-full rounded-lg border border-white/10 bg-[#141024] px-2.5 py-1.5 text-xs text-white"
              />
              <div className="flex gap-1.5">
                {PLAYER_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setMyColor(c)}
                    style={{ backgroundColor: c }}
                    className={`h-6 w-6 rounded-full border-2 ${
                      myColor === c
                        ? "border-white scale-110"
                        : "border-transparent opacity-70"
                    }`}
                  />
                ))}
              </div>
              <button
                onClick={handleJoinLobby}
                disabled={lobbyList.length >= room.rules.maxPlayers}
                className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                {lobbyList.length >= room.rules.maxPlayers
                  ? "Phòng đã đầy"
                  : "Vào ghế chơi"}
              </button>
            </div>
          )}

          {!gameState && isHost && (
            <div className="space-y-2">
              <button
                onClick={handleStartGame}
                disabled={lobbyList.length < 2}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-40 transition"
              >
                <Play className="h-4 w-4" />
                {lobbyList.length < 2 ? "Cần tối thiểu 2 người" : "Bắt đầu ván đấu"}
              </button>
              {lobbyList.length < room.rules.maxPlayers && (
                <button
                  onClick={handleAddBot}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-purple-400/40 bg-purple-600/20 py-2 text-xs font-bold text-purple-200 hover:bg-purple-600/35 transition"
                >
                  <Bot className="h-4 w-4" /> + Thêm Bot vào phòng
                </button>
              )}
            </div>
          )}

          {!gameState && (
            <div className="space-y-2 border-t border-white/10 pt-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-purple-300">
                Bản đồ {!isHost && "(Chỉ chủ phòng đổi)"}
              </div>
              {MAPS.map((m) => (
                <button
                  key={m.id}
                  disabled={!isHost}
                  onClick={() => handleSelectMap(m.id)}
                  className={`w-full rounded-xl border p-2.5 text-left transition ${
                    m.id === room.mapId
                      ? "border-purple-400 bg-purple-600/20"
                      : "border-white/10 bg-[#1e1933]"
                  } ${!isHost ? "cursor-default" : "hover:border-purple-400/50"}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{m.name}</span>
                    <span className="rounded-full bg-purple-500/25 px-2 py-0.5 text-[10px] text-purple-200">
                      {m.badge}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Khung Chat Realtime */}
          <div className="space-y-2 border-t border-white/10 pt-3">
            <div className="text-xs font-bold uppercase text-purple-300">Chat phòng</div>
            <div className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1 text-xs">
              {chatList.length === 0 ? (
                <p className="text-[11px] text-gray-500">Chưa có tin nhắn nào...</p>
              ) : (
                chatList.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-lg bg-[#1e1933] px-2.5 py-1.5 break-words"
                  >
                    <span className="font-bold" style={{ color: msg.senderColor }}>
                      {msg.senderName}:{" "}
                    </span>
                    <span className="text-gray-200">{msg.text}</span>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSendChat} className="flex gap-1.5">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhắn tin..."
                className="flex-1 rounded-lg border border-white/10 bg-[#1e1933] px-2.5 py-1.5 text-xs text-white focus:border-purple-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-purple-600 px-2.5 text-white hover:bg-purple-500"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </aside>

        {/* CỘT GIỮA: Bàn cờ */}
        <section className="flex justify-center">
          <Board
            map={currentMap}
            gameState={gameState}
            myId={myId}
            isHost={isHost}
            selectedTile={selectedTile}
            onSelectTile={setSelectedTile}
            canControl={isMyTurn}
            onRoll={() =>
              gameState && isMyTurn && pushGameState(rollDiceAndMove(gameState))
            }
            onPayJail={() =>
              gameState && isMyTurn && pushGameState(payJailFine(gameState))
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
              gameState && isMyTurn && pushGameState(buildHouse(gameState, tid))
            }
            onSellHouse={(tid) =>
              gameState && isMyTurn && pushGameState(sellHouse(gameState, tid))
            }
            onToggleMortgage={(tid) =>
              gameState && isMyTurn && pushGameState(toggleMortgage(gameState, tid))
            }
            onResetToLobby={handleResetToLobby}
          />
        </section>

        {/* CỘT PHẢI: Người chơi, Giao dịch (Trades), Luật chơi & Tài sản */}
        <aside className="rounded-2xl border border-white/10 bg-[#161224] p-4 space-y-4">
          {!gameState ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-purple-300">
                  <Users className="h-4 w-4" /> Người chơi trong phòng ({lobbyList.length}/
                  {room.rules.maxPlayers})
                </div>
                {lobbyList.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-[#1e1933] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="font-bold text-white">
                        {p.name} {p.id === myId ? "(Bạn)" : ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {p.id === room.hostId && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          Chủ phòng
                        </span>
                      )}
                      {p.isBot && (
                        <>
                          <span className="rounded bg-purple-500/25 px-1.5 py-0.5 text-[10px] font-bold text-purple-200">
                            BOT
                          </span>
                          {isHost && (
                            <button
                              onClick={() => handleRemoveBot(p.id)}
                              title="Xóa Bot"
                              className="rounded p-1 text-gray-400 hover:bg-rose-500/20 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 border-t border-white/10 pt-3 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-purple-300">
                  <Settings className="h-4 w-4" /> Luật chơi {!isHost && "(Chỉ xem)"}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-300">Số người tối đa</span>
                  <select
                    disabled={!isHost}
                    value={room.rules.maxPlayers}
                    onChange={(e) =>
                      handleUpdateRules({
                        maxPlayers: Math.max(lobbyList.length, Number(e.target.value)),
                      })
                    }
                    className="rounded-lg border border-white/15 bg-[#221c3a] px-2 py-1 text-white font-semibold"
                  >
                    {[2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} người
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-300">Tiền khởi điểm</span>
                  <select
                    disabled={!isHost}
                    value={room.rules.startingCash}
                    onChange={(e) =>
                      handleUpdateRules({ startingCash: Number(e.target.value) })
                    }
                    className="rounded-lg border border-white/15 bg-[#221c3a] px-2 py-1 text-amber-300 font-semibold"
                  >
                    {[50, 100, 150, 200, 250, 300].map((tr) => (
                      <option key={tr} value={tr * 1_000_000}>
                        {formatVNDFull(tr * 1_000_000)}
                      </option>
                    ))}
                  </select>
                </div>

                {[
                  { key: "x2FullSet", label: "x2 tiền thuê khi đủ bộ màu" },
                  { key: "vacationCash", label: "Hũ tiền Nghỉ dưỡng" },
                  { key: "auction", label: "Đấu giá khi bỏ qua đất" },
                  { key: "noRentInPrison", label: "Ở tù không thu tiền thuê" },
                  { key: "mortgage", label: "Cho phép cầm cố đất (50%)" },
                  { key: "evenBuild", label: "Xây nhà đồng đều" },
                  { key: "randomizeOrder", label: "Xáo trộn thứ tự chơi" },
                ].map((item) => {
                  const k = item.key as keyof GameRules;
                  const active = Boolean(room.rules[k]);
                  return (
                    <button
                      key={item.key}
                      disabled={!isHost}
                      onClick={() => handleUpdateRules({ [k]: !active })}
                      className="flex w-full items-center justify-between rounded-lg bg-[#1e1933] px-3 py-2 text-left disabled:opacity-75"
                    >
                      <span className="text-gray-200">{item.label}</span>
                      <span
                        className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 transition ${
                          active ? "bg-purple-600 justify-end" : "bg-gray-600 justify-start"
                        }`}
                      >
                        <span className="h-4 w-4 rounded-full bg-white shadow" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              {/* Danh sách người chơi */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase text-purple-300">
                  Người chơi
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
                  return (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between rounded-xl border p-2.5 ${
                        p.bankrupt
                          ? "border-white/5 bg-black/30 opacity-40 line-through"
                          : isTurn
                          ? "border-purple-400 bg-purple-600/20"
                          : "border-white/10 bg-[#1e1933]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-white"
                          style={{ backgroundColor: p.color }}
                        />
                        <div>
                          <div className="text-xs font-bold text-white">
                            {p.name} {p.id === myId ? "(Bạn)" : ""}{" "}
                            {p.inPrison ? "⛓️" : ""}
                          </div>
                          <div className="text-[10px] text-gray-400">
                            {currentMap.tiles[p.position]?.name}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div
                          className={`text-xs font-extrabold ${
                            p.money < 0 ? "text-rose-400" : "text-amber-300"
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
              </div>

              {/* Khu vực GIAO DỊCH (Trades) giống Richup.io */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-purple-300">
                    <ArrowLeftRight className="h-3.5 w-3.5" /> Giao dịch (
                    {gameState.trades.length})
                  </span>
                  {amIAlive && gameState.phase === "playing" && (
                    <button
                      onClick={() => setShowTradeModal(true)}
                      className="rounded-lg bg-purple-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-purple-500"
                    >
                      + Tạo
                    </button>
                  )}
                </div>

                {gameState.trades.length === 0 ? (
                  <p className="text-[11px] text-gray-500">
                    Chưa có đề nghị giao dịch nào.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {gameState.trades.map((tr) => {
                      const fromP = gameState.players.find(
                        (p) => p.id === tr.fromPlayerId
                      );
                      const toP = gameState.players.find(
                        (p) => p.id === tr.toPlayerId
                      );
                      return (
                        <div
                          key={tr.id}
                          className="rounded-xl border border-purple-400/30 bg-[#1e1933] p-2.5 text-[11px] space-y-1.5"
                        >
                          <div className="font-bold text-white">
                            {fromP?.name} ⇄ {toP?.name}
                          </div>
                          <div className="text-emerald-300">
                            Đưa: {formatVNDShort(tr.offerMoney)}{" "}
                            {tr.offerTileIds.length > 0 &&
                              `+ ${tr.offerTileIds
                                .map((id) => currentMap.tiles[id]?.name)
                                .join(", ")}`}
                          </div>
                          <div className="text-amber-300">
                            Nhận: {formatVNDShort(tr.requestMoney)}{" "}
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
                                Chấp nhận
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
                              Hủy đề nghị
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Tài sản của bạn */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-purple-300">
                  <Home className="h-3.5 w-3.5" /> Tài sản của bạn (
                  {myOwnedTiles.length})
                </div>

                {myOwnedTiles.length === 0 ? (
                  <p className="text-xs text-gray-500">
                    Bạn chưa sở hữu ô đất nào.
                  </p>
                ) : (
                  <div className="max-h-[210px] space-y-2 overflow-y-auto pr-1">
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
                          className="rounded-xl border border-white/10 bg-[#1e1933] p-2 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <button
                              onClick={() => setSelectedTile(t)}
                              className="flex items-center gap-1.5 font-bold text-white hover:text-purple-300"
                            >
                              {t.color && (
                                <span
                                  className="h-3 w-3 rounded-sm"
                                  style={{ backgroundColor: t.color }}
                                />
                              )}
                              <span>{t.name}</span>
                            </button>
                            <span className="text-[10px] text-emerald-300">
                              {prop.mortgaged
                                ? "🔒 Cầm cố"
                                : prop.houses === 5
                                ? "🏨 Khách sạn"
                                : prop.houses > 0
                                ? `🏠 x${prop.houses}`
                                : ""}
                            </span>
                          </div>

                          {isMyTurn && (
                            <div className="flex flex-wrap gap-1">
                              {t.type === "property" &&
                                fullSet &&
                                !prop.mortgaged &&
                                prop.houses < 5 && (
                                  <button
                                    onClick={() =>
                                      pushGameState(buildHouse(gameState, t.id))
                                    }
                                    className="rounded bg-emerald-600/80 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500"
                                  >
                                    + Xây ({formatVNDShort(t.houseCost)})
                                  </button>
                                )}
                              {t.type === "property" && prop.houses > 0 && (
                                <button
                                  onClick={() =>
                                    pushGameState(sellHouse(gameState, t.id))
                                  }
                                  className="rounded bg-amber-600/80 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-amber-500"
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
                                    className="rounded bg-slate-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-slate-500"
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

                {isMyTurn && (
                  <button
                    onClick={() => pushGameState(declareBankruptcy(gameState))}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/40 py-2 text-xs font-bold text-rose-300 hover:bg-rose-900/60 transition"
                  >
                    <Skull className="h-3.5 w-3.5" /> Tuyên bố phá sản
                  </button>
                )}
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Modal Tạo Giao Dịch */}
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
    </main>
  );
}

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#0d0a17] text-purple-300">
          Đang tải phòng...
        </main>
      }
    >
      <RoomContent />
    </Suspense>
  );
}
