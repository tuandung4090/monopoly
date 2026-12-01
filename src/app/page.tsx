"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  get,
  limitToLast,
  query,
  ref,
  set,
} from "firebase/database";
import { db } from "@/lib/firebase";
import { sound } from "@/lib/sound";
import { MAPS } from "@/data/maps";
import { PLAYER_COLORS } from "@/engine/gameEngine";
import { RoomData } from "@/types/room";
import LoadingScreen from "@/components/LoadingScreen";
import PlayerAvatar from "@/components/PlayerAvatar";
import {
  ChevronsRight,
  Coins,
  Crown,
  Gem,
  Home,
  KeyRound,
  LogIn,
  Plane,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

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

// Khối xúc xắc trắng 3D nổi đặc trưng trên trang chủ
function HeroDice3D() {
  return (
    <div className="animate-float-dice relative mx-auto h-24 w-24 select-none">
      <div
        className="relative h-20 w-20 mx-auto rounded-[22px] bg-gradient-to-br from-white via-[#f3f0ff] to-[#c4b5fd] p-3.5"
        style={{
          transform: "rotateX(16deg) rotateY(-18deg) rotateZ(-8deg)",
          boxShadow:
            "8px 14px 0px #9ca3af, 0 24px 45px rgba(124,77,255,0.45), inset 0 3px 6px #ffffff",
        }}
      >
        <div className="grid h-full w-full grid-cols-2 gap-2 place-items-center">
          <span className="h-3 w-3 rounded-full bg-[#18122b]" />
          <span className="h-3 w-3 rounded-full bg-[#18122b]" />
          <span className="h-3 w-3 rounded-full bg-[#18122b]" />
          <span className="h-3 w-3 rounded-full bg-[#18122b]" />
          <span className="h-3 w-3 rounded-full bg-[#18122b]" />
          <span className="h-3 w-3 rounded-full bg-[#18122b]" />
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [playerName, setPlayerName] = useState("td");
  const [avatarColor, setAvatarColor] = useState(PLAYER_COLORS[3]);
  const [roomCode, setRoomCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);

  const [showRoomsModal, setShowRoomsModal] = useState(false);
  const [publicRooms, setPublicRooms] = useState<RoomData[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("ctp_player_name");
    if (saved) setPlayerName(saved);
    const savedColor = localStorage.getItem("ctp_player_color");
    if (savedColor) setAvatarColor(savedColor);
  }, []);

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

      const code = generateRoomCode();
      // Để lobbyPlayers rỗng lúc mới tạo để người chơi vào phòng được chọn ngoại hình phát sáng trên nền bàn cờ mờ
      const newRoom: RoomData = {
        id: code,
        hostId: playerId,
        mapId: MAPS[0].id,
        isPrivate,
        rules: {
          maxPlayers: 4,
          startingCash: 150_000_000,
          x2FullSet: true,
          vacationCash: true,
          auction: true,
          noRentInPrison: false,
          mortgage: true,
          evenBuild: true,
          randomizeOrder: true,
        },
        lobbyPlayers: {},
        gameState: null,
        createdAt: Date.now(),
      };

      await set(ref(db, `rooms/${code}`), newRoom);
      router.push(`/room/${code}`);
    } catch (err) {
      console.error(err);
      setError("Không thể kết nối Firebase. Hãy kiểm tra lại kết nối mạng!");
      setLoading(false);
    }
  };

  // Nút » Play: Tự tìm phòng công khai đang chờ còn chỗ, nếu chưa có thì tạo phòng công khai mới
  const handleQuickPlay = async () => {
    const name = playerName.trim() || "td";
    setLoading(true);
    setError("");
    try {
      getOrCreatePlayerId();
      localStorage.setItem("ctp_player_name", name);
      localStorage.setItem("ctp_player_color", avatarColor);

      const snap = await get(query(ref(db, "rooms"), limitToLast(20)));
      if (snap.exists()) {
        const roomsObj = snap.val() as Record<string, RoomData>;
        const openRoom = Object.values(roomsObj)
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
          .find((r) => {
            const count = Object.keys(r.lobbyPlayers || {}).length;
            const recent = Date.now() - (r.createdAt || 0) < 3 * 60 * 60 * 1000;
            return (
              recent &&
              !r.isPrivate &&
              !r.gameState &&
              count < (r.rules?.maxPlayers || 4)
            );
          });

        if (openRoom) {
          router.push(`/room/${openRoom.id}`);
          return;
        }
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
      const snap = await get(query(ref(db, "rooms"), limitToLast(25)));
      if (snap.exists()) {
        const roomsObj = snap.val() as Record<string, RoomData>;
        const list = Object.values(roomsObj)
          .filter((r) => !r.isPrivate && !r.gameState)
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setPublicRooms(list);
      } else {
        setPublicRooms([]);
      }
    } catch {
      setPublicRooms([]);
    } finally {
      setLoadingRooms(false);
    }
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
        setError(`Không tìm thấy phòng "${code}". Phòng đã đóng hoặc không tồn tại.`);
        setLoading(false);
        return;
      }
      const name = playerName.trim() || "td";
      getOrCreatePlayerId();
      localStorage.setItem("ctp_player_name", name);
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
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#120d1d] px-4 text-white select-none">
      {/* Thanh trên cùng tối giản */}
      <header className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between px-6 py-5">
        <button
          onClick={toggleMute}
          title={muted ? "Bật âm thanh" : "Tắt âm thanh"}
          className="rounded-xl p-2 text-gray-400 hover:bg-white/5 hover:text-white transition"
        >
          {muted ? (
            <VolumeX className="h-5 w-5 text-rose-400" />
          ) : (
            <Volume2 className="h-5 w-5" />
          )}
        </button>

        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs text-gray-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Online Server VN</span>
        </div>
      </header>

      {/* Hoạ tiết icon chìm dưới đáy mang phong cách tối giản */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-center gap-10 pb-8 opacity-[0.07]">
        <Home className="h-12 w-12 -rotate-12" />
        <Coins className="h-16 w-16 rotate-12" />
        <Plane className="h-20 w-20 -rotate-6" />
        <Crown className="h-16 w-16 rotate-6" />
        <Gem className="h-14 w-14 -rotate-12" />
        <Sparkles className="h-12 w-12 rotate-12" />
      </div>

      {/* Cụm trung tâm P35 by td */}
      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center space-y-7">
        <div className="space-y-2">
          <HeroDice3D />

          <h1 className="text-5xl sm:text-6xl font-black tracking-tight text-white">
            P35
            <span className="ml-2 text-2xl sm:text-3xl font-extrabold text-[#9d8df1]">
              by td
            </span>
          </h1>
          <p className="text-sm sm:text-base font-medium text-[#8e82ad]">
            Rule the economy • Làm chủ cuộc chơi
          </p>
        </div>

        {/* Khung Playing as ... */}
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#1a132b]/90 px-4 py-2.5 shadow-lg">
          <button
            type="button"
            title="Đổi màu đại diện"
            onClick={() => {
              const nextIdx =
                (PLAYER_COLORS.indexOf(avatarColor) + 1) % PLAYER_COLORS.length;
              setAvatarColor(PLAYER_COLORS[nextIdx]);
            }}
          >
            <PlayerAvatar color={avatarColor} size="md" glow />
          </button>
          <div className="text-left">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8e82ad]">
              Playing as
            </div>
            <input
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Nhập tên của bạn..."
              maxLength={18}
              className="w-40 bg-transparent text-sm font-bold text-white focus:outline-none"
            />
          </div>
        </div>

        {/* Nút » Play chính + 2 nút phụ All rooms / Create a private game */}
        <div className="w-full max-w-xs space-y-3.5">
          <button
            onClick={handleQuickPlay}
            className="mx-auto flex w-52 items-center justify-center gap-2 rounded-2xl bg-[#7c4dff] py-4 text-lg font-extrabold text-white shadow-[0_10px_35px_rgba(124,77,255,0.5)] hover:bg-[#8c62ff] hover:scale-[1.02] active:scale-95 transition"
          >
            <ChevronsRight className="h-5 w-5" /> Play
          </button>

          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              onClick={handleOpenAllRooms}
              className="flex items-center gap-2 rounded-xl border border-purple-400/20 bg-[#241a3d] px-4 py-2.5 text-xs font-bold text-purple-100 hover:bg-[#2f2250] transition"
            >
              <Users className="h-4 w-4 text-purple-300" /> All rooms
            </button>
            <button
              onClick={() => createNewRoom(true)}
              className="flex items-center gap-2 rounded-xl border border-purple-400/20 bg-[#241a3d] px-4 py-2.5 text-xs font-bold text-purple-100 hover:bg-[#2f2250] transition"
            >
              <KeyRound className="h-4 w-4 text-purple-300" /> Create a private game
            </button>
          </div>

          {/* Nhập mã phòng nhanh */}
          <form
            onSubmit={handleJoinByCode}
            className="flex items-center gap-2 pt-2"
          >
            <input
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Nhập mã phòng (VD: AB12CD)..."
              maxLength={6}
              className="flex-1 rounded-xl border border-white/10 bg-[#1a132b] px-3.5 py-2.5 text-xs font-bold tracking-widest text-white uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-gray-500 focus:border-purple-400 focus:outline-none"
            />
            <button
              type="submit"
              className="flex items-center gap-1 rounded-xl bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
            >
              <LogIn className="h-3.5 w-3.5" /> Vào
            </button>
          </form>
        </div>
      </div>

      {/* Toast thông báo lỗi giống mẫu dưới đáy màn hình */}
      {error && (
        <div className="fixed bottom-6 z-30 flex items-center gap-4 rounded-2xl border border-purple-400/25 bg-[#221938]/95 px-5 py-3.5 text-left shadow-2xl backdrop-blur-md">
          <div>
            <div className="text-xs font-bold text-white">{error}</div>
            <div className="text-[11px] text-gray-400">
              Hãy kiểm tra lại mã 6 ký tự hoặc tạo phòng mới.
            </div>
          </div>
          <button
            onClick={() => setError("")}
            className="text-gray-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Modal Danh sách phòng công khai (All rooms) */}
      {showRoomsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-purple-500/30 bg-[#181229] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-base font-extrabold text-white">
                <Users className="h-5 w-5 text-purple-400" /> Phòng đang mở
              </div>
              <button
                onClick={() => setShowRoomsModal(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {loadingRooms ? (
                <p className="py-8 text-center text-xs text-gray-400">
                  Đang tìm phòng...
                </p>
              ) : publicRooms.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-xs text-gray-400">
                    Hiện chưa có phòng công khai nào đang chờ.
                  </p>
                  <button
                    onClick={() => {
                      setShowRoomsModal(false);
                      createNewRoom(false);
                    }}
                    className="rounded-xl bg-[#7c4dff] px-4 py-2 text-xs font-bold text-white hover:bg-[#8d62ff]"
                  >
                    + Tạo phòng công khai đầu tiên
                  </button>
                </div>
              ) : (
                publicRooms.map((r) => {
                  const count = Object.keys(r.lobbyPlayers || {}).length;
                  const mapObj =
                    MAPS.find((m) => m.id === r.mapId) || MAPS[0];
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#211938] px-4 py-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-white">
                            Phòng #{r.id}
                          </span>
                          <span className="rounded-full bg-purple-500/20 px-2 py-0.5 text-[10px] font-semibold text-purple-300">
                            {mapObj.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-gray-400">
                          Người chơi: {count}/{r.rules?.maxPlayers || 4}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          localStorage.setItem(
                            "ctp_player_name",
                            playerName.trim() || "td"
                          );
                          router.push(`/room/${r.id}`);
                        }}
                        className="rounded-xl bg-[#7c4dff] px-4 py-2 text-xs font-bold text-white hover:bg-[#8d62ff]"
                      >
                        Vào ngay
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
