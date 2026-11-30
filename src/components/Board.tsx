"use client";

import React from "react";
import { GameMap, GameState, Tile } from "@/types/game";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { Dices } from "lucide-react";

interface BoardProps {
  map: GameMap;
  gameState: GameState | null;
  selectedTile: Tile | null;
  canControl?: boolean;
  onSelectTile: (tile: Tile | null) => void;
  onRoll?: () => void;
  onPayJail?: () => void;
  onBuy?: () => void;
  onSkip?: () => void;
  onEndTurn?: () => void;
  onCloseCard?: () => void;
}

function getGridPosition(id: number): {
  row: number;
  col: number;
  side: "top" | "right" | "bottom" | "left" | "corner";
} {
  if (id === 0) return { row: 1, col: 1, side: "corner" };
  if (id > 0 && id < 10) return { row: 1, col: id + 1, side: "top" };
  if (id === 10) return { row: 1, col: 11, side: "corner" };
  if (id > 10 && id < 20) return { row: id - 9, col: 11, side: "right" };
  if (id === 20) return { row: 11, col: 11, side: "corner" };
  if (id > 20 && id < 30) return { row: 11, col: 11 - (id - 20), side: "bottom" };
  if (id === 30) return { row: 11, col: 1, side: "corner" };
  return { row: 11 - (id - 30), col: 1, side: "left" };
}

export default function Board({
  map,
  gameState,
  selectedTile,
  onSelectTile,
  onRoll,
  onPayJail,
  onBuy,
  onSkip,
  onEndTurn,
  onCloseCard,
  canControl = true,
}: BoardProps) {
  const currentPlayer =
    gameState && gameState.phase === "playing"
      ? gameState.players[gameState.currentPlayerIndex]
      : null;

  const standingTile = currentPlayer ? map.tiles[currentPlayer.position] : null;
  const winner =
    gameState?.winnerId
      ? gameState.players.find((p) => p.id === gameState.winnerId)
      : null;

  return (
    <div
      className="relative aspect-square w-full max-w-[760px] rounded-2xl border border-purple-500/25 bg-[#161224] p-1.5 shadow-2xl select-none"
      style={{
        display: "grid",
        gridTemplateColumns: "1.45fr repeat(9, 1fr) 1.45fr",
        gridTemplateRows: "1.45fr repeat(9, 1fr) 1.45fr",
        gap: "3px",
      }}
    >
      {map.tiles.map((tile) => {
        const { row, col, side } = getGridPosition(tile.id);
        const isSelected = selectedTile?.id === tile.id;
        const prop = gameState?.properties[tile.id];
        const owner = prop?.ownerId
          ? gameState?.players.find((p) => p.id === prop.ownerId)
          : null;
        const playersHere =
          gameState?.players.filter((p) => !p.bankrupt && p.position === tile.id) || [];

        return (
          <button
            key={tile.id}
            onClick={() => onSelectTile(tile)}
            style={{
              gridRow: row,
              gridColumn: col,
              boxShadow: owner ? `inset 0 0 0 2px ${owner.color}` : undefined,
            }}
            className={`group relative flex flex-col items-center justify-between overflow-hidden rounded-lg border text-center transition-all ${
              isSelected
                ? "border-purple-400 bg-[#2b2247] ring-2 ring-purple-500/60"
                : "border-white/10 bg-[#1e1933] hover:border-purple-400/60 hover:bg-[#261f42]"
            } ${prop?.mortgaged ? "opacity-50" : ""}`}
          >
            {/* Dải màu nhóm đất */}
            {tile.color && (
              <div
                style={{ backgroundColor: tile.color }}
                className={
                  side === "top"
                    ? "h-2 w-full"
                    : side === "bottom"
                    ? "order-last h-2 w-full"
                    : side === "left"
                    ? "absolute right-0 top-0 h-full w-2"
                    : "absolute left-0 top-0 h-full w-2"
                }
              />
            )}

            {/* Hiển thị nhà / khách sạn */}
            {prop && prop.houses > 0 && (
              <div className="absolute top-0.5 right-0.5 z-10 rounded bg-black/70 px-1 text-[8px] font-bold text-emerald-300">
                {prop.houses === 5 ? "🏨" : `🏠${prop.houses}`}
              </div>
            )}

            {prop?.mortgaged && (
              <div className="absolute top-0.5 left-0.5 z-10 text-[9px]">🔒</div>
            )}

            {/* Nội dung ô */}
            <div className="flex flex-1 flex-col items-center justify-center px-0.5 py-0.5">
              {tile.icon && (
                <span className={side === "corner" ? "text-lg sm:text-2xl" : "text-xs sm:text-sm"}>
                  {tile.icon}
                </span>
              )}
              <span
                className={`leading-tight font-semibold text-gray-100 ${
                  side === "corner" ? "text-[9px] sm:text-xs" : "text-[8px] sm:text-[9px]"
                } line-clamp-2`}
              >
                {tile.name}
              </span>
            </div>

            {/* Quân cờ người chơi đang đứng tại ô */}
            {playersHere.length > 0 && (
              <div className="absolute inset-0 z-20 flex flex-wrap items-center justify-center gap-0.5 bg-black/20 p-1 pointer-events-none">
                {playersHere.map((p) => (
                  <div
                    key={p.id}
                    title={p.name}
                    style={{ backgroundColor: p.color }}
                    className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full border-2 border-white text-[8px] font-extrabold text-white shadow-lg"
                  >
                    {p.name.slice(0, 1).toUpperCase()}
                  </div>
                ))}
              </div>
            )}

            {/* Giá tiền */}
            {tile.price && (
              <div className="w-full bg-black/40 py-0.5 text-[8px] sm:text-[9px] font-bold text-amber-300">
                {formatVNDShort(tile.price)}
              </div>
            )}
            {tile.taxAmount && !tile.price && (
              <div className="w-full bg-rose-950/60 py-0.5 text-[8px] sm:text-[9px] font-bold text-rose-300">
                -{formatVNDShort(tile.taxAmount)}
              </div>
            )}
          </button>
        );
      })}

      {/* TRUNG TÂM BÀN CỜ */}
      <div
        style={{ gridRow: "2 / 11", gridColumn: "2 / 11" }}
        className="relative flex flex-col items-center justify-center rounded-xl bg-[#130f20]/95 p-4 text-center"
      >
        {/* 1. Popup thẻ Cơ Hội / Khí Vận */}
        {gameState?.activeCard ? (
          <div className="w-full max-w-xs rounded-2xl border border-amber-400/50 bg-[#221a3b] p-5 shadow-2xl space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
              {gameState.activeCard.deck === "chance" ? "❓ Thẻ Cơ Hội" : "🧰 Thẻ Khí Vận"}
            </div>
            <h3 className="text-lg font-extrabold text-white">{gameState.activeCard.title}</h3>
            <p className="text-xs text-gray-300">{gameState.activeCard.description}</p>
            {canControl ? (
              <button
                onClick={onCloseCard}
                className="w-full rounded-xl bg-amber-500 py-2 text-xs font-bold text-black hover:bg-amber-400 transition"
              >
                Đã hiểu
              </button>
            ) : (
              <p className="text-[11px] text-amber-200/80">
                ⏳ Đang chờ {currentPlayer?.name} xác nhận...
              </p>
            )}
          </div>
        ) : selectedTile ? (
          /* 2. Xem chi tiết ô đất khi bấm vào */
          <div className="w-full max-w-xs rounded-xl border border-purple-500/30 bg-[#1e1834] p-4 shadow-xl">
            {selectedTile.color && (
              <div
                className="mb-3 h-3 w-full rounded-full"
                style={{ backgroundColor: selectedTile.color }}
              />
            )}
            <div className="text-2xl mb-1">{selectedTile.icon || "🏙️"}</div>
            <h3 className="text-lg font-bold text-white">{selectedTile.name}</h3>

            {selectedTile.price && (
              <p className="mt-1 text-sm font-semibold text-amber-300">
                Giá mua: {formatVNDFull(selectedTile.price)}
              </p>
            )}

            {selectedTile.rent && (
              <div className="mt-3 space-y-1 border-t border-white/10 pt-2 text-xs text-gray-300">
                <div className="flex justify-between">
                  <span>Đất trống</span>
                  <span className="font-semibold text-white">{formatVNDFull(selectedTile.rent[0])}</span>
                </div>
                <div className="flex justify-between">
                  <span>1 → 4 Nhà</span>
                  <span className="font-semibold text-white">
                    {formatVNDShort(selectedTile.rent[1])} → {formatVNDShort(selectedTile.rent[4])}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-300">
                  <span>Khách sạn 🏨</span>
                  <span className="font-bold">{formatVNDFull(selectedTile.rent[5])}</span>
                </div>
                {selectedTile.houseCost && (
                  <div className="flex justify-between border-t border-white/10 pt-1 text-purple-300">
                    <span>Giá xây 1 nhà</span>
                    <span>{formatVNDFull(selectedTile.houseCost)}</span>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={() => onSelectTile(null)}
              className="mt-4 w-full rounded-lg bg-purple-600 py-1.5 text-xs font-semibold text-white hover:bg-purple-500 transition"
            >
              Đóng thẻ
            </button>
          </div>
        ) : winner ? (
          /* 3. Kết thúc ván đấu */
          <div className="space-y-3">
            <div className="text-5xl">🏆</div>
            <h2 className="text-2xl font-extrabold text-amber-300">{winner.name} CHIẾN THẮNG!</h2>
            <p className="text-sm text-gray-300">Tài sản tiền mặt: {formatVNDFull(winner.money)}</p>
          </div>
        ) : currentPlayer && gameState ? (
          /* 4. Bảng điều khiển lượt chơi (Xúc xắc + Nút hành động) */
          <div className="flex flex-col items-center space-y-4 w-full max-w-sm">
            {gameState.rules.vacationCash && (
              <div className="rounded-full border border-emerald-500/30 bg-emerald-950/40 px-3 py-1 text-xs font-semibold text-emerald-300">
                🏝️ Hũ Nghỉ dưỡng: {formatVNDFull(gameState.vacationPot)}
              </div>
            )}

            {/* Lượt của ai */}
            <div className="flex items-center gap-2">
              <span
                className="h-4 w-4 rounded-full border-2 border-white"
                style={{ backgroundColor: currentPlayer.color }}
              />
              <span className="text-base font-extrabold text-white">
                Lượt của {currentPlayer.name}
              </span>
            </div>

            {/* 2 Viên xúc xắc */}
            <div className="flex items-center gap-4">
              {(gameState.dice || [1, 1]).map((val, idx) => (
                <div
                  key={idx}
                  className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-purple-400/50 bg-[#231b3d] text-2xl font-black text-white shadow-lg"
                >
                  {val}
                </div>
              ))}
            </div>

            {/* Nút hành động theo pha */}
            {!canControl ? (
              <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-gray-300">
                ⏳ Đang chờ <b className="text-white">{currentPlayer.name}</b> thao tác...
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {gameState.turnPhase === "roll" && (
                  <>
                    <button
                      onClick={onRoll}
                      className="flex items-center gap-2 rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg hover:bg-purple-500 transition"
                    >
                      <Dices className="h-4 w-4" /> Tung xúc xắc
                    </button>
                    {currentPlayer.inPrison && currentPlayer.money >= 5_000_000 && (
                      <button
                        onClick={onPayJail}
                        className="rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-black hover:bg-amber-400 transition"
                      >
                        Trả 5 Tr ra tù
                      </button>
                    )}
                  </>
                )}

                {gameState.turnPhase === "action" && standingTile && (
                  <div className="space-y-2">
                    <p className="text-xs text-gray-300">
                      Đất trống: <b className="text-white">{standingTile.name}</b> ({formatVNDFull(standingTile.price || 0)})
                    </p>
                    <div className="flex justify-center gap-2">
                      <button
                        onClick={onBuy}
                        disabled={currentPlayer.money < (standingTile.price || 0)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-40 transition"
                      >
                        Mua ngay
                      </button>
                      <button
                        onClick={onSkip}
                        className="rounded-xl bg-gray-700 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-gray-600 transition"
                      >
                        Bỏ qua
                      </button>
                    </div>
                  </div>
                )}

                {gameState.turnPhase === "end" && (
                  <div className="space-y-2">
                    {currentPlayer.money < 0 ? (
                      <p className="text-xs font-bold text-rose-400">
                        ⚠️ Bạn đang âm tiền ({formatVNDFull(currentPlayer.money)})! Hãy bán nhà/cầm cố đất ở cột phải hoặc tuyên bố phá sản.
                      </p>
                    ) : (
                      <button
                        onClick={onEndTurn}
                        className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-indigo-500 transition"
                      >
                        {gameState.rolledDouble && !currentPlayer.inPrison
                          ? "✨ Tung tiếp (Đổ đôi!)"
                          : "Kết thúc lượt →"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* 5. Màn hình chờ (Lobby) */
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-purple-400 font-semibold">
              Bản đồ đang chọn
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">{map.name}</h2>
            <p className="max-w-xs text-xs sm:text-sm text-gray-400">{map.description}</p>
            <p className="pt-3 text-xs text-purple-300/80">
              👆 Bấm vào ô đất để xem giá, hoặc bấm Bắt đầu ở cột trái để chơi thử ngay!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}