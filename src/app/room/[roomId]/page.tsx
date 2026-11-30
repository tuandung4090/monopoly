"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { onValue, push, ref, set, update } from "firebase/database";
import { db } from "@/lib/firebase";
import Board from "@/components/Board";
import { MAPS } from "@/data/maps";
import { GameRules, GameState, Tile } from "@/types/game";
import { ChatMessage, LobbyPlayer, RoomData } from "@/types/room";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import {
  PLAYER_COLORS,
  buildHouse,
  buyCurrentTile,
  createInitialGameState,
  declareBankruptcy,
  endTurn,
  ownsFullGroup,
  payJailFine,
  rollDiceAndMove,
  sellHouse,
  skipBuying,
  stepBotTurn,
  toggleMortgage,
} from "@/engine/gameEngine";
import {
  Bot,
  Check,
  Copy,
  Home,
  Map,
  Play,
  Send,
  Settings,
  Skull,
  Users,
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
  };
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
        setRoom(snap.val() as RoomData);
      }
    });
    return () => unsub();
  }, [roomId]);

  useEffect(() => {
    if (!room || !myId) return;
    if (room.hostId !== myId) return;
    const gs = normalizeGameState(room.gameState);
    if (!gs || gs.phase !== "playing") return;
    const activePlayer = gs.players[gs.currentPlayerIndex];
    if (!activePlayer?.isBot) return;

    const timer = setTimeout(() => {
      const next = stepBotTurn(gs);
      if (next !== gs) {
        set(ref(db, `rooms/${roomId}/gameState`), next);
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [room, myId, roomId]);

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

  const chatList: ChatMessage[] = Object.values(room.chat || {}).sort(
    (a, b) => a.createdAt - b.createdAt
  );

  const pushGameState = async (next: GameState) => {
    await set(ref(db, `rooms/${roomId}/gameState`), next);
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
      PLAYER_COLORS.find((c) => !usedColors.includes(c)) || PLAYER_COLORS[1];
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
        {/* CỘT TRÁI: Mã phòng, Mời bạn, Nhật ký & Chat */}
        <aside className="rounded-2xl border border-white/10 bg-[#161224] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-extrabold text-white">
                PHÒNG <span className="text-purple-400">{roomId}</span>
              </h1>
              <p className="text-[11px] text-gray-400">
                {gameState
                  ? "Đang thi đấu Online"
                  : `Sảnh chờ (${lobbyList.length}/${room.rules.maxPlayers})`}
              </p>
            </div>
            <button
              onClick={handleCopyInvite}
              className="flex items-center gap-1 rounded-lg bg-purple-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-purple-500"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Đã chép" : "Link"}
            </button>
          </div>

          {!gameState && !isJoinedLobby && (
            <div className="rounded-xl border border-purple-500/40 bg-[#1e1933] p-3 space-y-2.5">
              <div className="text-xs font-bold text-purple-300">Tham gia bàn chơi</div>
              <input
                value={myName}
                onChange={(e) => setMyName(e.target.value)}
                placeholder="Tên của bạn..."
                className="w-full rounded-lg border border-white/10 bg-[#141024] px-2.5 py-1.5 text-xs text-white"
              />
              <div className="flex gap-1.5">
                {PLAYER_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setMyColor(c)}
                    style={{ backgroundColor: c }}
                    className={`h-6 w-6 rounded-full border-2 ${
                      myColor === c ? "border-white scale-110" : "border-transparent opacity-70"
                    }`}
                  />
                ))}
              </div>
              <button
                onClick={handleJoinLobby}
                className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Vào ghế chơi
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

          {gameState && (
            <div className="space-y-1.5 border-t border-white/10 pt-3">
              <div className="text-xs font-bold uppercase text-purple-300">Nhật ký</div>
              <div className="max-h-[240px] space-y-1 overflow-y-auto pr-1 text-[11px]">
                {gameState.logs.map((log) => (
                  <div
                    key={log.id}
                    className={`rounded-lg px-2 py-1 ${
                      log.tone === "good"
                        ? "bg-emerald-950/50 text-emerald-200"
                        : log.tone === "bad"
                        ? "bg-rose-950/50 text-rose-200"
                        : log.tone === "special"
                        ? "bg-purple-950/70 text-purple-200 font-semibold"
                        : "bg-[#1e1933] text-gray-300"
                    }`}
                  >
                    {log.text}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-white/10 pt-3">
            <div className="text-xs font-bold uppercase text-purple-300">Chat phòng</div>
            <div className="max-h-[180px] space-y-1.5 overflow-y-auto pr-1 text-xs">
              {chatList.length === 0 ? (
                <p className="text-[11px] text-gray-500">Chưa có tin nhắn nào...</p>
              ) : (
                chatList.map((msg) => (
                  <div key={msg.id} className="rounded-lg bg-[#1e1933] px-2.5 py-1.5">
                    <span className="font-bold" style={{ color: msg.senderColor }}>
                      {msg.senderName}:{" "}
                    </span>
                    <span className="text-gray-200">{msg.text}</span>
                  </div>
                ))
              )}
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
            selectedTile={selectedTile}
            onSelectTile={setSelectedTile}
            canControl={isMyTurn}
            onRoll={() => gameState && isMyTurn && pushGameState(rollDiceAndMove(gameState))}
            onPayJail={() => gameState && isMyTurn && pushGameState(payJailFine(gameState))}
            onBuy={() => gameState && isMyTurn && pushGameState(buyCurrentTile(gameState))}
            onSkip={() => gameState && isMyTurn && pushGameState(skipBuying(gameState))}
            onEndTurn={() => gameState && isMyTurn && pushGameState(endTurn(gameState))}
            onCloseCard={() =>
              gameState && isMyTurn && pushGameState({ ...gameState, activeCard: null })
            }
          />
        </section>

        {/* CỘT PHẢI: Người chơi, Luật chơi & Tài sản */}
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
                      <span className="font-bold text-white">{p.name}</span>
                    </div>
                    {p.id === room.hostId && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        Chủ phòng
                      </span>
                    )}
                    {p.isBot && (
                      <span className="rounded bg-purple-500/25 px-1.5 py-0.5 text-[10px] font-bold text-purple-200">
                        BOT
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 border-t border-white/10 pt-3 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-purple-300">
                  <Settings className="h-4 w-4" /> Luật chơi {!isHost && "(Chỉ xem)"}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-gray-300">Tiền khởi điểm</span>
                  <select
                    disabled={!isHost}
                    value={room.rules.startingCash}
                    onChange={(e) => handleUpdateRules({ startingCash: Number(e.target.value) })}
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
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase text-purple-300">Người chơi</div>
                {gameState.players.map((p, idx) => {
                  const isTurn =
                    idx === gameState.currentPlayerIndex && gameState.phase === "playing";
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
                          className="h-4 w-4 rounded-full border border-white"
                          style={{ backgroundColor: p.color }}
                        />
                        <div>
                          <div className="text-xs font-bold text-white">
                            {p.name} {p.id === myId ? "(Bạn)" : ""} {p.inPrison ? "⛓️" : ""}
                          </div>
                          <div className="text-[10px] text-gray-400">
                            {currentMap.tiles[p.position].name}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`text-xs font-extrabold ${
                          p.money < 0 ? "text-rose-400" : "text-amber-300"
                        }`}
                      >
                        {formatVNDShort(p.money)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-purple-300">
                  <Home className="h-3.5 w-3.5" /> Tài sản của bạn ({myOwnedTiles.length})
                </div>

                {myOwnedTiles.length === 0 ? (
                  <p className="text-xs text-gray-500">Bạn chưa sở hữu ô đất nào.</p>
                ) : (
                  <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
                    {myOwnedTiles.map((t) => {
                      const prop = gameState.properties[t.id];
                      const fullSet = ownsFullGroup(
                        currentMap,
                        gameState.properties,
                        myId,
                        t.group
                      );
                      return (
                        <div
                          key={t.id}
                          className="rounded-xl border border-white/10 bg-[#1e1933] p-2 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 font-bold text-white">
                              {t.color && (
                                <span
                                  className="h-3 w-3 rounded-sm"
                                  style={{ backgroundColor: t.color }}
                                />
                              )}
                              <span>{t.name}</span>
                            </div>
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
                                    onClick={() => pushGameState(buildHouse(gameState, t.id))}
                                    className="rounded bg-emerald-600/80 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-500"
                                  >
                                    + Xây ({formatVNDShort(t.houseCost)})
                                  </button>
                                )}
                              {t.type === "property" && prop.houses > 0 && (
                                <button
                                  onClick={() => pushGameState(sellHouse(gameState, t.id))}
                                  className="rounded bg-amber-600/80 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-amber-500"
                                >
                                  - Bán nhà
                                </button>
                              )}
                              {gameState.rules.mortgage && prop.houses === 0 && (
                                <button
                                  onClick={() => pushGameState(toggleMortgage(gameState, t.id))}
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