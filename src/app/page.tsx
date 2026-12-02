"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  get,
  limitToLast,
  query,
  ref,
  remove,
  set,
} from "firebase/database";
import { db } from "@/lib/firebase";
import { sound } from "@/lib/sound";
import {
  WALLPAPER_PRESETS,
  compressImageToAvatarDataUrl,
  compressImageToWallpaperDataUrl,
} from "@/lib/avatar";
import { MAPS } from "@/data/maps";
import {
  PLAYER_COLORS,
  getRecommendedStartingCash,
} from "@/engine/gameEngine";
import { RoomData } from "@/types/room";
import LoadingScreen from "@/components/LoadingScreen";
import PlayerAvatar from "@/components/PlayerAvatar";
import { SingleDie3D } from "@/components/Dice3D";
import {
  Camera,
  ChevronsRight,
  Coins,
  Crown,
  Gem,
  Home,
  Image as ImageIcon,
  KeyRound,
  LogIn,
  Plane,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const PRESENCE_STALE_MS = 40_000;
const NEW_ROOM_GRACE_MS = 35_000;

function getOrCreatePlayerId(): string {
  let id = localStorage.getItem("ctp_player_id");
  if (!id) {
    id = "u_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("ctp_player_id", id);
  }
  return id;
}

function generateRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function getActiveOnlinePlayerCount(
  room: RoomData,
  now: number
): { onlineHumans: number; activeTotal: number; isGhostRoom: boolean } {
  const lobbyEntries = Object.values(room.lobbyPlayers || {});
  const presence = room.presence || {};
  const isVeryNew = now - (room.createdAt || 0) < NEW_ROOM_GRACE_MS;

  let onlineHumans = 0;
  let bots = 0;
  for (const p of lobbyEntries) {
    if (p.isBot) {
      bots++;
    } else {
      const lastSeen = presence[p.id] || 0;
      if (lastSeen > 0 && now - lastSeen < PRESENCE_STALE_MS) {
        onlineHumans++;
      }
    }
  }

  for (const [pid, ts] of Object.entries(presence)) {
    if (now - ts < PRESENCE_STALE_MS && !room.lobbyPlayers?.[pid]) {
      onlineHumans++;
    }
  }

  const isGhostRoom = !isVeryNew && onlineHumans === 0;
  return {
    onlineHumans,
    activeTotal: onlineHumans + (onlineHumans > 0 ? bots : 0),
    isGhostRoom,
  };
}

function HeroDice3D() {
  return (
    <div className="animate-float-dice relative mx-auto flex h-32 w-32 items-center justify-center select-none">
      <div className="pointer-events-none absolute inset-3 rounded-full bg-white/15 blur-2xl" />
      <SingleDie3D
        value={1}
        spinCount={0}
        variant="left"
        sizePx={82}
        skin="ivory"
      />
    </div>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [myId, setMyId] = useState("");
  const [playerName, setPlayerName] = useState("td");
  const [avatarColor, setAvatarColor] = useState(PLAYER_COLORS[3]);
  const [avatarImg, setAvatarImg] = useState<string | null>(null);
  const [customBg, setCustomBg] = useState<string>("");
  const [bgDim, setBgDim] = useState<number>(58);
  const [showBgModal, setShowBgModal] = useState(false);

  const [roomCode, setRoomCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);

  const [showRoomsModal, setShowRoomsModal] = useState(false);
  const [publicRooms, setPublicRooms] = useState<
    { room: RoomData; activeCount: number }[]
  >([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMyId(getOrCreatePlayerId());
    const saved = localStorage.getItem("ctp_player_name");
    if (saved) setPlayerName(saved);
    const savedColor = localStorage.getItem("ctp_player_color");
    if (savedColor) setAvatarColor(savedColor);
    const savedAvatar = localStorage.getItem("ctp_player_avatar");
    if (savedAvatar) setAvatarImg(savedAvatar);
    const savedTheme = localStorage.getItem("ctp_ui_theme") || "bw";
    document.documentElement.setAttribute("data-theme", savedTheme);
    const savedBg = localStorage.getItem("ctp_custom_bg") || "";
    const savedDim = Number(localStorage.getItem("ctp_custom_bg_dim") || "58");
    setCustomBg(savedBg);
    setBgDim(Number.isFinite(savedDim) ? savedDim : 58);
  }, []);

  const applyWallpaper = (url: string) => {
    setCustomBg(url);
    if (url) {
      localStorage.setItem("ctp_custom_bg", url);
    } else {
      localStorage.removeItem("ctp_custom_bg");
    }
  };

  const handleUploadWallpaper = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToWallpaperDataUrl(file, 1440);
      applyWallpaper(dataUrl);
      sound.playClick();
    } catch {
      setError("Không thể tải ảnh nền này. Hãy chọn file ảnh khác!");
    } finally {
      e.target.value = "";
    }
  };

  const handleUploadAvatarFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToAvatarDataUrl(file, 96);
      setAvatarImg(dataUrl);
      localStorage.setItem("ctp_player_avatar", dataUrl);
      sound.playClick();
    } catch {
      setError("Không thể xử lý ảnh Avatar. Vui lòng thử ảnh khác!");
    } finally {
      e.target.value = "";
    }
  };

  const handleClearAvatar = () => {
    setAvatarImg(null);
    localStorage.removeItem("ctp_player_avatar");
    sound.playClick();
  };

  const toggleMute = () => {
    sound.muted = !muted;
    setMuted(!muted);
  };

  const createNewRoom = async (isPrivate: boolean) => {
    const name = playerName.trim() || "td";
    setLoading(true);
    setError("");
    try {
      const playerId = getOrCreatePlayerId();
      localStorage.setItem("ctp_player_name", name);
      localStorage.setItem("ctp_player_color", avatarColor);
      if (avatarImg) {
        localStorage.setItem("ctp_player_avatar", avatarImg);
      }

      const code = generateRoomCode();
      const now = Date.now();
      const defaultRec = getRecommendedStartingCash(MAPS[0]);
      const newRoom: RoomData = {
        id: code,
        hostId: playerId,
        mapId: MAPS[0].id,
        isPrivate,
        rules: {
          maxPlayers: 4,
          startingCash: defaultRec.recommended,
          x2FullSet: true,
          vacationCash: true,
          auction: true,
          noRentInPrison: true,
          mortgage: true,
          evenBuild: true,
          randomizeOrder: true,
        },
        lobbyPlayers: {},
        presence: { [playerId]: now },
        gameState: null,
        createdAt: now,
      };

      await set(ref(db, `rooms/${code}`), newRoom);
      router.push(`/room/${code}`);
    } catch (err) {
      console.error(err);
      setError("Không thể kết nối Firebase. Hãy kiểm tra lại kết nối mạng!");
      setLoading(false);
    }
  };

  const fetchAndCleanPublicRooms = async (): Promise<
    { room: RoomData; activeCount: number }[]
  > => {
    const snap = await get(query(ref(db, "rooms"), limitToLast(35)));
    if (!snap.exists()) return [];

    const now = Date.now();
    const roomsObj = snap.val() as Record<string, RoomData>;
    const validRooms: { room: RoomData; activeCount: number }[] = [];
    const cleanupPromises: Promise<void>[] = [];

    for (const r of Object.values(roomsObj)) {
      if (!r || !r.id) continue;
      const { activeTotal, isGhostRoom } = getActiveOnlinePlayerCount(r, now);
      if (isGhostRoom) {
        cleanupPromises.push(remove(ref(db, `rooms/${r.id}`)).catch(() => {}));
        continue;
      }
      if (!r.isPrivate && !r.gameState) {
        validRooms.push({ room: r, activeCount: activeTotal });
      }
    }

    if (cleanupPromises.length > 0) {
      await Promise.all(cleanupPromises);
    }

    return validRooms.sort(
      (a, b) => (b.room.createdAt || 0) - (a.room.createdAt || 0)
    );
  };

  const handleQuickPlay = async () => {
    const name = playerName.trim() || "td";
    setLoading(true);
    setError("");
    try {
      getOrCreatePlayerId();
      localStorage.setItem("ctp_player_name", name);
      localStorage.setItem("ctp_player_color", avatarColor);

      const cleanList = await fetchAndCleanPublicRooms();
      const openItem = cleanList.find(
        (item) => item.activeCount < (item.room.rules?.maxPlayers || 4)
      );

      if (openItem) {
        router.push(`/room/${openItem.room.id}`);
        return;
      }
      await createNewRoom(false);
    } catch {
      await createNewRoom(false);
    }
  };

  const handleOpenAllRooms = async () => {
    setShowRoomsModal(true);
    setLoadingRooms(true);
    try {
      const list = await fetchAndCleanPublicRooms();
      setPublicRooms(list);
    } catch {
      setPublicRooms([]);
    } finally {
      setLoadingRooms(false);
    }
  };

  const handleDeleteRoomFromList = async (id: string) => {
    await remove(ref(db, `rooms/${id}`)).catch(() => {});
    setPublicRooms((prev) => prev.filter((x) => x.room.id !== id));
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = roomCode.trim().toUpperCase();
    if (!code) return;

    setLoading(true);
    setError("");
    try {
      const snap = await get(ref(db, `rooms/${code}`));
      if (!snap.exists()) {
        setError(
          `Không tìm thấy phòng "${code}". Phòng đã đóng hoặc không tồn tại.`
        );
        setLoading(false);
        return;
      }
      const val = snap.val() as RoomData;
      const { isGhostRoom } = getActiveOnlinePlayerCount(val, Date.now());
      if (isGhostRoom) {
        await remove(ref(db, `rooms/${code}`)).catch(() => {});
        setError(`Phòng "${code}" đã giải tán do mọi người đã rời đi.`);
        setLoading(false);
        return;
      }

      const name = playerName.trim() || "td";
      getOrCreatePlayerId();
      localStorage.setItem("ctp_player_name", name);
      localStorage.setItem("ctp_player_color", avatarColor);
      router.push(`/room/${code}`);
    } catch {
      setError("Lỗi kết nối máy chủ phòng chơi.");
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingScreen message="Loading game..." />;
  }

  return (
    <div className={customBg ? "has-custom-wallpaper" : ""}>
      {customBg && (
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <img
            src={customBg}
            alt=""
            className="h-full w-full object-cover scale-105"
          />
          <div
            style={{ backgroundColor: `rgba(4, 4, 7, ${bgDim / 100})` }}
            className="absolute inset-0"
          />
        </div>
      )}

      <main className="theme-shell relative z-10 flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 select-none">
        <input
          ref={bgFileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadWallpaper}
          className="hidden"
        />

        <header className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between px-6 py-5">
          <div className="flex items-center gap-2">
            <button
              onClick={toggleMute}
              title={muted ? "Bật âm thanh" : "Tắt âm thanh"}
              className="liquid-pill rounded-xl p-2 text-zinc-200 hover:text-white transition"
            >
              {muted ? (
                <VolumeX className="h-5 w-5 text-rose-400" />
              ) : (
                <Volume2 className="h-5 w-5" />
              )}
            </button>
            <button
              onClick={() => setShowBgModal(true)}
              title="Tùy chỉnh Ảnh nền Kính Lỏng"
              className="liquid-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-zinc-200 hover:text-white transition"
            >
              <ImageIcon className="h-4 w-4" />
              <span>Ảnh nền</span>
            </button>
          </div>

          <div className="liquid-pill flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-zinc-200">
            <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
            <span>Online Server VN</span>
          </div>
        </header>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-center gap-10 pb-8 opacity-[0.06]">
          <Home className="h-12 w-12 -rotate-12" />
          <Coins className="h-16 w-16 rotate-12" />
          <Plane className="h-20 w-20 -rotate-6" />
          <Crown className="h-16 w-16 rotate-6" />
          <Gem className="h-14 w-14 -rotate-12" />
          <Sparkles className="h-12 w-12 rotate-12" />
        </div>

        <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center space-y-6">
          <div className="space-y-2">
            <HeroDice3D />

            <h1 className="text-5xl sm:text-6xl font-black tracking-tight text-white">
              P35
              <span className="ml-2 text-2xl sm:text-3xl font-extrabold text-zinc-400">
                by td
              </span>
            </h1>
            <p className="text-sm sm:text-base font-medium text-zinc-400">
              Rule the economy • Làm chủ cuộc chơi
            </p>
          </div>

          {/* KHUNG HỒ SƠ KÍNH LỎNG TRONG SUỐT */}
          <div className="theme-panel flex flex-col items-center gap-2.5 rounded-2xl px-5 py-3.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadAvatarFile}
              className="hidden"
            />

            <div className="flex items-center gap-3.5">
              <div className="relative">
                <button
                  type="button"
                  title="Bấm để đổi màu viền nhân vật"
                  onClick={() => {
                    const nextIdx =
                      (PLAYER_COLORS.indexOf(avatarColor) + 1) %
                      PLAYER_COLORS.length;
                    const nextC = PLAYER_COLORS[nextIdx];
                    setAvatarColor(nextC);
                    localStorage.setItem("ctp_player_color", nextC);
                  }}
                >
                  <PlayerAvatar
                    color={avatarColor}
                    avatar={avatarImg}
                    size="lg"
                    glow
                  />
                </button>
                <button
                  type="button"
                  title="Tải ảnh Avatar của bạn lên"
                  onClick={() => fileInputRef.current?.click()}
                  className="liquid-btn-primary absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full shadow-md transition"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="text-left">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Playing as
                </div>
                <input
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Nhập tên của bạn..."
                  maxLength={18}
                  className="w-40 bg-transparent text-sm font-bold text-white focus:outline-none"
                />
                <div className="mt-1 flex items-center gap-2 text-[10px]">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-bold text-zinc-200 hover:text-white hover:underline"
                  >
                    Đổi ảnh Avatar
                  </button>
                  {avatarImg && (
                    <button
                      type="button"
                      onClick={handleClearAvatar}
                      className="inline-flex items-center gap-0.5 text-zinc-400 hover:text-rose-300"
                    >
                      <RotateCcw className="h-2.5 w-2.5" /> Mặc định
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="w-full max-w-xs space-y-3.5">
            <button
              onClick={handleQuickPlay}
              className="liquid-btn-primary mx-auto flex w-52 items-center justify-center gap-2 rounded-2xl py-4 text-lg font-black hover:scale-[1.02] active:scale-95 transition"
            >
              <ChevronsRight className="h-5 w-5" /> Play
            </button>

            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                onClick={handleOpenAllRooms}
                className="liquid-pill flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white hover:brightness-125 transition"
              >
                <Users className="h-4 w-4 text-zinc-200" /> All rooms
              </button>
              <button
                onClick={() => createNewRoom(true)}
                className="liquid-pill flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white hover:brightness-125 transition"
              >
                <KeyRound className="h-4 w-4 text-zinc-200" /> Create a private
                game
              </button>
            </div>

            <form
              onSubmit={handleJoinByCode}
              className="flex items-center gap-2 pt-2"
            >
              <input
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="Nhập mã phòng (VD: AB12CD)..."
                maxLength={6}
                className="theme-panel flex-1 rounded-xl px-3.5 py-2.5 text-xs font-bold tracking-widest uppercase text-white placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-zinc-500 focus:outline-none"
              />
              <button
                type="submit"
                className="liquid-btn-primary flex items-center gap-1 rounded-xl px-3.5 py-2.5 text-xs font-extrabold transition"
              >
                <LogIn className="h-3.5 w-3.5" /> Vào
              </button>
            </form>
          </div>
        </div>

        {error && (
          <div className="theme-panel fixed bottom-6 z-30 flex items-center gap-4 rounded-2xl px-5 py-3.5 text-left">
            <div>
              <div className="text-xs font-bold text-white">{error}</div>
              <div className="text-[11px] text-zinc-400">
                Hãy kiểm tra lại hoặc tạo phòng mới.
              </div>
            </div>
            <button
              onClick={() => setError("")}
              className="text-zinc-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* MODAL CHỌN ẢNH NỀN TRANG CHỦ */}
        {showBgModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
            <div className="theme-panel w-full max-w-md rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 text-base font-extrabold text-white">
                  <ImageIcon className="h-5 w-5 text-zinc-200" /> Tùy chỉnh Ảnh nền
                </div>
                <button
                  onClick={() => setShowBgModal(false)}
                  className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {WALLPAPER_PRESETS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => applyWallpaper(wp.url)}
                    className={`liquid-pill rounded-xl p-2.5 text-xs font-bold text-left transition ${
                      customBg === wp.url ? "ring-2 ring-white text-white" : "text-zinc-300"
                    }`}
                  >
                    {wp.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => bgFileInputRef.current?.click()}
                  className="liquid-btn-primary flex-1 rounded-xl py-2.5 text-xs font-extrabold transition"
                >
                  Tải ảnh từ máy tính
                </button>
                {customBg && (
                  <button
                    type="button"
                    onClick={() => applyWallpaper("")}
                    className="liquid-pill rounded-xl px-3.5 py-2.5 text-xs font-bold text-zinc-200"
                  >
                    Xóa nền
                  </button>
                )}
              </div>

              {customBg && (
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between text-zinc-300 font-semibold">
                    <span>Độ phủ tối nền</span>
                    <span>{bgDim}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={88}
                    value={bgDim}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setBgDim(v);
                      localStorage.setItem("ctp_custom_bg_dim", String(v));
                    }}
                    className="w-full accent-white"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {showRoomsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md">
            <div className="theme-panel w-full max-w-md rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 text-base font-extrabold text-white">
                  <Users className="h-5 w-5 text-zinc-200" /> Phòng đang mở
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={handleOpenAllRooms}
                    title="Làm mới & dọn phòng trống"
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${loadingRooms ? "animate-spin" : ""}`}
                    />
                  </button>
                  <button
                    onClick={() => setShowRoomsModal(false)}
                    className="rounded-lg p-1 text-zinc-400 hover:bg-white/10"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="max-h-72 space-y-2 overflow-y-auto">
                {loadingRooms ? (
                  <p className="py-8 text-center text-xs text-zinc-400">
                    Đang quét & dọn dẹp phòng trống...
                  </p>
                ) : publicRooms.length === 0 ? (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-xs text-zinc-400">
                      Hiện chưa có phòng công khai nào đang có người chờ.
                    </p>
                    <button
                      onClick={() => {
                        setShowRoomsModal(false);
                        createNewRoom(false);
                      }}
                      className="liquid-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold"
                    >
                      + Tạo phòng công khai đầu tiên
                    </button>
                  </div>
                ) : (
                  publicRooms.map(({ room: r, activeCount }) => {
                    const mapObj =
                      MAPS.find((m) => m.id === r.mapId) || MAPS[0];
                    const isMine = r.hostId === myId;
                    return (
                      <div
                        key={r.id}
                        className="theme-sub flex items-center justify-between rounded-2xl px-4 py-3"
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-white">
                              Phòng #{r.id}
                            </span>
                            <span className="liquid-pill truncate rounded-full px-2 py-0.5 text-[10px] font-semibold text-zinc-200">
                              {mapObj.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-300">
                            Đang online: {activeCount}/{r.rules?.maxPlayers || 4}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isMine && (
                            <button
                              onClick={() => handleDeleteRoomFromList(r.id)}
                              title="Xóa phòng này"
                              className="rounded-xl bg-rose-500/15 p-2 text-rose-400 hover:bg-rose-500/30 transition"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              localStorage.setItem(
                                "ctp_player_name",
                                playerName.trim() || "td"
                              );
                              router.push(`/room/${r.id}`);
                            }}
                            className="liquid-btn-primary rounded-xl px-4 py-2 text-xs font-extrabold"
                          >
                            Vào ngay
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
