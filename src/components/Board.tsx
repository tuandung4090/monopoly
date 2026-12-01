"use client";

import React from "react";
import { GameMap, GameState, Tile } from "@/types/game";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import {
  calculatePlayerNetWorth,
  groupHasAnyHouses,
  ownsFullGroup,
} from "@/engine/gameEngine";
import { Dices, Gavel, RotateCcw } from "lucide-react";

interface BoardProps {
  map: GameMap;
  gameState: GameState | null;
  myId?: string;
  isHost?: boolean;
  selectedTile: Tile | null;
  canControl?: boolean;
  onSelectTile: (tile: Tile | null) => void;
  onRoll?: () => void;
  onPayJail?: () => void;
  onBuy?: () => void;
  onSkip?: () => void;
  onEndTurn?: () => void;
  onCloseCard?: () => void;
  onBid?: (increment: number) => void;
  onPassAuction?: () => void;
  onBuildHouse?: (tileId: number) => void;
  onSellHouse?: (tileId: number) => void;
  onToggleMortgage?: (tileId: number) => void;
  onResetToLobby?: () => void;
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

// Vẽ mặt xúc xắc có chấm tròn giống Richup.io + hiệu ứng nảy khi vừa đổ
function DiceFace({ value, animate }: { value: number; animate?: boolean }) {
  const dotsMap: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const dots = dotsMap[value] || [4];

  return (
    <div
      className={`grid h-14 w-14 grid-cols-3 grid-rows-3 gap-1 rounded-2xl border-2 border-purple-300/60 bg-white p-2.5 shadow-[0_6px_20px_rgba(168,85,247,0.35)] transition-transform duration-300 ${
        animate ? "animate-bounce" : ""
      }`}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-center">
          {dots.includes(idx) && (
            <span className="h-2.5 w-2.5 rounded-full bg-[#1a132c]" />
          )}
        </div>
      ))}
    </div>
  );
}

export default function Board({
  map,
  gameState,
  myId = "",
  isHost = false,
  selectedTile,
  onSelectTile,
  onRoll,
  onPayJail,
  onBuy,
  onSkip,
  onEndTurn,
  onCloseCard,
  onBid,
  onPassAuction,
  onBuildHouse,
  onSellHouse,
  onToggleMortgage,
  onResetToLobby,
  canControl = true,
}: BoardProps) {
  const currentPlayer =
    gameState && gameState.phase === "playing"
      ? gameState.players[gameState.currentPlayerIndex]
      : null;

  const standingTile = currentPlayer ? map.tiles[currentPlayer.position] : null;
  const winner = gameState?.winnerId
    ? gameState.players.find((p) => p.id === gameState.winnerId)
    : null;

  const myPlayer = gameState?.players.find((p) => p.id === myId);
  const auctionTile = gameState?.auction ? map.tiles[gameState.auction.tileId] : null;
  const highestBidder = gameState?.auction?.highestBidderId
    ? gameState.players.find((p) => p.id === gameState.auction!.highestBidderId)
    : null;
  const hasPassedAuction = Boolean(gameState?.auction?.passedPlayerIds.includes(myId));

  const selectedProp =
    selectedTile && gameState ? gameState.properties[selectedTile.id] : null;
  const selectedOwner = selectedProp?.ownerId
    ? gameState?.players.find((p) => p.id === selectedProp.ownerId)
    : null;

  const latestLogId = gameState?.logs?.[0]?.id || "init";
  const isFreshDiceRoll = gameState?.lastEvent === "dice";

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

            {prop && prop.houses > 0 && (
              <div className="absolute top-0.5 right-0.5 z-10 rounded bg-black/75 px-1 text-[8px] font-bold text-emerald-300">
                {prop.houses === 5 ? "🏨" : `🏠${prop.houses}`}
              </div>
            )}

            {prop?.mortgaged && (
              <div className="absolute top-0.5 left-0.5 z-10 text-[9px]">🔒</div>
            )}

            <div className="flex flex-1 flex-col items-center justify-center px-0.5 py-0.5">
              {tile.icon && (
                <span
                  className={
                    side === "corner" ? "text-lg sm:text-2xl" : "text-xs sm:text-sm"
                  }
                >
                  {tile.icon}
                </span>
              )}
              <span
                className={`leading-tight font-semibold text-gray-100 ${
                  side === "corner"
                    ? "text-[9px] sm:text-xs"
                    : "text-[8px] sm:text-[9px]"
                } line-clamp-2`}
              >
                {tile.name}
              </span>
            </div>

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
        {/* 1. Phiên ĐẤU GIÁ (Auction) */}
        {gameState?.turnPhase === "auction" && gameState.auction && auctionTile ? (
          <div className="w-full max-w-sm rounded-2xl border border-amber-400/50 bg-[#1f1736] p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Gavel className="h-4 w-4" /> ĐẤU GIÁ ĐẤT TRỰC TIẾP
            </div>
            {auctionTile.color && (
              <div
                className="mx-auto h-2 w-24 rounded-full"
                style={{ backgroundColor: auctionTile.color }}
              />
            )}
            <h3 className="text-xl font-black text-white">{auctionTile.name}</h3>
            <p className="text-xs text-gray-400">
              Giá niêm yết: {formatVNDFull(auctionTile.price || 0)}
            </p>

            <div className="rounded-xl bg-black/40 p-3 space-y-1">
              <div className="text-xs text-gray-400">Giá cao nhất hiện tại</div>
              <div className="text-2xl font-black text-emerald-300">
                {formatVNDFull(gameState.auction.currentBid)}
              </div>
              <div className="text-xs text-purple-200">
                {highestBidder
                  ? `Người giữ giá: ${highestBidder.name}`
                  : "Chưa có ai trả giá"}
              </div>
            </div>

            {/* Trạng thái người tham gia đấu giá */}
            <div className="flex flex-wrap justify-center gap-1.5 text-[10px]">
              {gameState.players
                .filter((p) => !p.bankrupt)
                .map((p) => {
                  const passed = gameState.auction!.passedPlayerIds.includes(p.id);
                  const leading = gameState.auction!.highestBidderId === p.id;
                  return (
                    <span
                      key={p.id}
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        passed
                          ? "bg-white/5 text-gray-500 line-through"
                          : leading
                          ? "bg-emerald-600/30 text-emerald-300 border border-emerald-400/40"
                          : "bg-purple-600/20 text-gray-200"
                      }`}
                    >
                      {p.name}
                    </span>
                  );
                })}
            </div>

            {myPlayer && !myPlayer.bankrupt && !hasPassedAuction ? (
              <div className="space-y-2">
                <div className="flex flex-wrap justify-center gap-2">
                  {[1, 2, 5, 10].map((tr) => {
                    const inc = tr * 1_000_000;
                    const cantAfford =
                      myPlayer.money < gameState.auction!.currentBid + inc;
                    return (
                      <button
                        key={tr}
                        disabled={cantAfford}
                        onClick={() => onBid?.(inc)}
                        className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-35 transition"
                      >
                        +{tr} Tr
                      </button>
                    );
                  })}
                </div>
                <button
                  disabled={gameState.auction.highestBidderId === myId}
                  onClick={onPassAuction}
                  className="w-full rounded-xl bg-rose-900/60 py-2 text-xs font-bold text-rose-200 hover:bg-rose-800/70 disabled:opacity-35 transition"
                >
                  {gameState.auction.highestBidderId === myId
                    ? "Bạn đang giữ giá cao nhất..."
                    : "Bỏ cuộc phiên đấu giá"}
                </button>
              </div>
            ) : (
              <p className="text-xs text-gray-400">
                {myPlayer?.bankrupt
                  ? "Bạn đã phá sản, đang theo dõi phiên đấu giá."
                  : hasPassedAuction
                  ? "Bạn đã rút khỏi phiên đấu giá này."
                  : "Đang diễn ra phiên đấu giá..."}
              </p>
            )}
          </div>
        ) : gameState?.activeCard ? (
          /* 2. Popup thẻ Cơ Hội / Khí Vận */
          <div className="w-full max-w-xs rounded-2xl border border-amber-400/50 bg-[#221a3b] p-5 shadow-2xl space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-amber-300">
              {gameState.activeCard.deck === "chance"
                ? "❓ Thẻ Cơ Hội"
                : "🧰 Thẻ Khí Vận"}
            </div>
            <h3 className="text-lg font-extrabold text-white">
              {gameState.activeCard.title}
            </h3>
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
          /* 3. Xem chi tiết ô đất (kèm nút Xây nhà / Cầm cố trực tiếp như Richup.io) */
          <div className="w-full max-w-xs rounded-xl border border-purple-500/30 bg-[#1e1834] p-4 shadow-xl">
            {selectedTile.color && (
              <div
                className="mb-3 h-3 w-full rounded-full"
                style={{ backgroundColor: selectedTile.color }}
              />
            )}
            <div className="text-2xl mb-1">{selectedTile.icon || "🏙️"}</div>
            <h3 className="text-lg font-bold text-white">{selectedTile.name}</h3>

            {selectedOwner && (
              <div className="mt-1 flex items-center justify-center gap-1.5 text-xs text-gray-300">
                <span>Chủ sở hữu:</span>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: selectedOwner.color }}
                />
                <b className="text-white">{selectedOwner.name}</b>
              </div>
            )}

            {selectedTile.price && (
              <p className="mt-1 text-sm font-semibold text-amber-300">
                Giá mua: {formatVNDFull(selectedTile.price)}
              </p>
            )}

            {selectedTile.rent && (
              <div className="mt-3 space-y-1 border-t border-white/10 pt-2 text-xs text-gray-300">
                <div className="flex justify-between">
                  <span>Đất trống</span>
                  <span className="font-semibold text-white">
                    {formatVNDFull(selectedTile.rent[0])}
                  </span>
                </div>
                <div className="flex justify-between text-amber-200/90">
                  <span>Đủ bộ màu (x2)</span>
                  <span className="font-semibold">
                    {formatVNDFull(selectedTile.rent[0] * 2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>1 → 4 Nhà</span>
                  <span className="font-semibold text-white">
                    {formatVNDShort(selectedTile.rent[1])} →{" "}
                    {formatVNDShort(selectedTile.rent[4])}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-300">
                  <span>Khách sạn 🏨</span>
                  <span className="font-bold">
                    {formatVNDFull(selectedTile.rent[5])}
                  </span>
                </div>
                {selectedTile.houseCost && (
                  <div className="flex justify-between border-t border-white/10 pt-1 text-purple-300">
                    <span>Giá xây 1 nhà</span>
                    <span>{formatVNDFull(selectedTile.houseCost)}</span>
                  </div>
                )}
              </div>
            )}

            {selectedTile.type === "airport" && (
              <div className="mt-3 space-y-1 border-t border-white/10 pt-2 text-xs text-gray-300">
                <div className="flex justify-between">
                  <span>Sở hữu 1 → 2 Sân bay</span>
                  <span className="font-semibold text-white">2.5 Tr → 5 Tr</span>
                </div>
                <div className="flex justify-between text-emerald-300">
                  <span>Sở hữu 3 → 4 Sân bay</span>
                  <span className="font-bold">10 Tr → 20 Tr</span>
                </div>
              </div>
            )}

            {selectedTile.type === "utility" && (
              <div className="mt-3 space-y-1 border-t border-white/10 pt-2 text-xs text-gray-300">
                <div className="flex justify-between">
                  <span>1 Công ty</span>
                  <span className="font-semibold text-white">400 K × Tổng xúc xắc</span>
                </div>
                <div className="flex justify-between text-emerald-300">
                  <span>Đủ 2 Công ty</span>
                  <span className="font-bold">1 Tr × Tổng xúc xắc</span>
                </div>
              </div>
            )}

            {/* Nút thao tác nhanh nếu là đất của mình và đang tới lượt */}
            {gameState && canControl && selectedProp && selectedProp.ownerId === myId && (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5 border-t border-white/10 pt-3">
                {selectedTile.type === "property" &&
                  ownsFullGroup(map, gameState.properties, myId, selectedTile.group) &&
                  !selectedProp.mortgaged &&
                  selectedProp.houses < 5 && (
                    <button
                      onClick={() => onBuildHouse?.(selectedTile.id)}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                    >
                      + Xây nhà
                    </button>
                  )}
                {selectedTile.type === "property" && selectedProp.houses > 0 && (
                  <button
                    onClick={() => onSellHouse?.(selectedTile.id)}
                    className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-500"
                  >
                    - Bán nhà
                  </button>
                )}
                {gameState.rules.mortgage &&
                  selectedProp.houses === 0 &&
                  !groupHasAnyHouses(map, gameState.properties, selectedTile.group) && (
                    <button
                      onClick={() => onToggleMortgage?.(selectedTile.id)}
                      className="rounded-lg bg-slate-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-500"
                    >
                      {selectedProp.mortgaged ? "Chuộc đất" : "Cầm cố 50%"}
                    </button>
                  )}
              </div>
            )}

            <button
              onClick={() => onSelectTile(null)}
              className="mt-3 w-full rounded-lg bg-purple-600 py-1.5 text-xs font-semibold text-white hover:bg-purple-500 transition"
            >
              Đóng thẻ
            </button>
          </div>
        ) : winner && gameState ? (
          /* 4. Kết thúc ván đấu */
          <div className="space-y-3">
            <div className="text-5xl">🏆</div>
            <h2 className="text-2xl font-extrabold text-amber-300">
              {winner.name} CHIẾN THẮNG!
            </h2>
            <p className="text-sm text-gray-300">
              Tiền mặt: {formatVNDFull(winner.money)} • Tổng tài sản:{" "}
              <b className="text-emerald-300">
                {formatVNDFull(calculatePlayerNetWorth(map, gameState, winner.id))}
              </b>
            </p>
            {isHost && onResetToLobby && (
              <button
                onClick={onResetToLobby}
                className="mx-auto mt-2 flex items-center gap-2 rounded-xl bg-purple-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-purple-500 transition"
              >
                <RotateCcw className="h-4 w-4" /> Về sảnh chờ chơi ván mới
              </button>
            )}
          </div>
        ) : currentPlayer && gameState ? (
          /* 5. Bảng điều khiển lượt chơi + 2 Xúc xắc chấm tròn + Nhật ký nhanh */
          <div className="flex flex-col items-center space-y-3 w-full max-w-md">
            {gameState.rules.vacationCash && (
              <div className="rounded-full border border-emerald-500/30 bg-emerald-950/40 px-3 py-1 text-xs font-semibold text-emerald-300">
                🏝️ Hũ Nghỉ dưỡng: {formatVNDFull(gameState.vacationPot)}
              </div>
            )}

            <div className="flex items-center gap-2">
              <span
                className="h-3.5 w-3.5 rounded-full border-2 border-white"
                style={{ backgroundColor: currentPlayer.color }}
              />
              <span className="text-sm sm:text-base font-extrabold text-white">
                {currentPlayer.name} đang chơi...
              </span>
            </div>

            <div className="flex items-center gap-4 py-1">
              {(gameState.dice || [1, 1]).map((val, idx) => (
                <DiceFace
                  key={`${idx}-${latestLogId}`}
                  value={val}
                  animate={isFreshDiceRoll}
                />
              ))}
            </div>

            {!canControl ? (
              <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs text-gray-300">
                ⏳ Đang chờ <b className="text-white">{currentPlayer.name}</b> thao tác...
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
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
                      Đất trống: <b className="text-white">{standingTile.name}</b> (
                      {formatVNDFull(standingTile.price || 0)})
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
                        className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500 transition"
                      >
                        {gameState.rules.auction ? "🔨 Đưa ra Đấu giá" : "Bỏ qua"}
                      </button>
                    </div>
                  </div>
                )}

                {gameState.turnPhase === "end" && (
                  <div className="space-y-2">
                    {currentPlayer.money < 0 ? (
                      <p className="text-xs font-bold text-rose-400">
                        ⚠️ Bạn đang âm tiền ({formatVNDFull(currentPlayer.money)})! Bán
                        nhà/cầm cố đất hoặc tuyên bố phá sản.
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

            {/* Nhật ký nhanh ngay dưới nút điều khiển giống Richup.io */}
            <div className="mt-2 w-full max-h-28 overflow-y-auto rounded-xl border border-white/5 bg-black/25 p-2 text-left text-[11px] space-y-1">
              {gameState.logs.slice(0, 6).map((log) => (
                <div
                  key={log.id}
                  className={
                    log.tone === "good"
                      ? "text-emerald-300"
                      : log.tone === "bad"
                      ? "text-rose-300"
                      : log.tone === "special"
                      ? "text-purple-300 font-semibold"
                      : "text-gray-400"
                  }
                >
                  {log.text}
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* 6. Màn hình chờ (Lobby) */
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-purple-400 font-semibold">
              Bản đồ đang chọn
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">{map.name}</h2>
            <p className="max-w-xs text-xs sm:text-sm text-gray-400">{map.description}</p>
            <p className="pt-3 text-xs text-purple-300/80">
              👆 Bấm vào ô đất để xem giá, hoặc bấm Bắt đầu ở cột trái để chơi ngay!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
