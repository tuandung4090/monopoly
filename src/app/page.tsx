"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ref, set, get } from "firebase/database";
import { db } from "@/lib/firebase";
import { MAPS } from "@/data/maps";
import { PLAYER_COLORS } from "@/engine/gameEngine";
import { RoomData } from "@/types/room";
import { Dices, Plus, LogIn } from "lucide-react";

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

export default function HomePage() {
  const router = useRouter();
  const [playerName, setPlayerName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("ctp_player_name");
    if (saved) setPlayerName(saved);
  }, []);

  const handleCreateRoom = async () => {
    const name = playerName.trim() || "Tỷ Phú 1";
    setLoading(true);
    setError("");
    try {
      const playerId = getOrCreatePlayerId();
      localStorage.setItem("ctp_player_name", name);

      const code = generateRoomCode();
      const newRoom: RoomData = {
        id: code,
        hostId: playerId,
        mapId: MAPS[0].id,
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
        lobbyPlayers: {
          [playerId]: {
            id: playerId,
            name,
            color: PLAYER_COLORS[0],
            joinedAt: Date.now(),
            isBot: false,
          },
        },
        gameState: null,
        createdAt: Date.now(),
      };

      await set(ref(db, `rooms/${code}`), newRoom);
      router.push(`/room/${code}`);
    } catch (err) {
      console.error(err);
      setError("Không thể kết nối Firebase. Hãy kiểm tra lại file .env.local!");
      setLoading(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = roomCode.trim().toUpperCase();
    if (!code) return setError("Vui lòng nhập mã phòng!");

    setLoading(true);
    setError("");
    try {
      const snap = await get(ref(db, `rooms/${code}`));
      if (!snap.exists()) {
        setError(`Không tìm thấy phòng "${code}".`);
        setLoading(false);
        return;
      }
      const name = playerName.trim() || "Khách";
      getOrCreatePlayerId();
      localStorage.setItem("ctp_player_name", name);
      router.push(`/room/${code}`);
    } catch (err) {
      console.error(err);
      setError("Lỗi kết nối Firebase.");
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0d0a17] p-4 text-gray-100">
      <div className="w-full max-w-md rounded-3xl border border-purple-500/30 bg-[#161224] p-7 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-600/20 text-purple-400">
            <Dices className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white">
            CỜ TỶ PHÚ <span className="text-purple-400">VN</span>
          </h1>
          <p className="text-xs text-gray-400">
            Chơi Online miễn phí cùng bạn bè • Tiền VNĐ • Đấu giá & Giao dịch
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-purple-300">
              Tên hiển thị của bạn
            </label>
            <input
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Ví dụ: Tuấn Dũng..."
              maxLength={20}
              className="w-full rounded-xl border border-white/15 bg-[#1e1933] px-4 py-3 text-sm text-white focus:border-purple-400 focus:outline-none"
            />
          </div>

          <button
            onClick={handleCreateRoom}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 py-3.5 text-sm font-bold text-white shadow-lg hover:bg-purple-500 disabled:opacity-50 transition"
          >
            <Plus className="h-4 w-4" />
            {loading ? "Đang xử lý..." : "Tạo phòng mới"}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-white/10" />
            <span className="mx-3 text-[11px] uppercase text-gray-500">
              hoặc vào phòng có sẵn
            </span>
            <div className="flex-grow border-t border-white/10" />
          </div>

          <form onSubmit={handleJoinRoom} className="flex gap-2">
            <input
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="Nhập mã 6 ký tự..."
              maxLength={6}
              className="flex-1 rounded-xl border border-white/15 bg-[#1e1933] px-4 py-3 text-sm font-bold tracking-widest text-white uppercase focus:border-purple-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50 transition"
            >
              <LogIn className="h-4 w-4" /> Vào
            </button>
          </form>

          {error && (
            <p className="rounded-xl bg-rose-950/60 px-3 py-2 text-center text-xs font-semibold text-rose-300">
              {error}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
