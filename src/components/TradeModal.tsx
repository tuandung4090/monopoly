"use client";

import React, { useState } from "react";
import { GameMap, GameState, TradeOffer } from "@/types/game";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { JAIL_FINE, groupHasAnyHouses } from "@/engine/gameEngine";
import PlayerAvatar from "./PlayerAvatar";
import { HouseSolidIcon, UtilityVectorIcon } from "./Board";
import { X, ArrowLeftRight, Eye, Lock, Plane, KeyRound } from "lucide-react";

interface TradeModalProps {
  map: GameMap;
  gameState: GameState;
  myId: string;
  onClose: () => void;
  onSubmit: (
    toPlayerId: string,
    offerMoney: number,
    requestMoney: number,
    offerTileIds: number[],
    requestTileIds: number[],
    offerJailCards: number,
    requestJailCards: number
  ) => void;
}

export default function TradeModal({
  map,
  gameState,
  myId,
  onClose,
  onSubmit,
}: TradeModalProps) {
  const me = gameState.players.find((p) => p.id === myId);
  const others = gameState.players.filter((p) => p.id !== myId && !p.bankrupt);

  const [targetId, setTargetId] = useState<string>(others[0]?.id || "");
  const [offerTr, setOfferTr] = useState<number>(0);
  const [requestTr, setRequestTr] = useState<number>(0);
  const [offerTiles, setOfferTiles] = useState<number[]>([]);
  const [requestTiles, setRequestTiles] = useState<number[]>([]);
  const [offerJailCards, setOfferJailCards] = useState<number>(0);
  const [requestJailCards, setRequestJailCards] = useState<number>(0);

  if (!me || others.length === 0) return null;

  const target = others.find((p) => p.id === targetId) || others[0];
  const maxMyTr = Math.max(0, Math.floor(me.money / 1_000_000));
  const maxTheirTr = Math.max(0, Math.floor(target.money / 1_000_000));
  const maxMyJailCards = Math.max(0, me.jailFreeCards || 0);
  const maxTheirJailCards = Math.max(0, target.jailFreeCards || 0);

  const myTiles = map.tiles.filter(
    (t) => gameState.properties[t.id]?.ownerId === me.id
  );
  const theirTiles = map.tiles.filter(
    (t) => gameState.properties[t.id]?.ownerId === target.id
  );

  const toggleId = (
    list: number[],
    id: number,
    setter: (v: number[]) => void
  ) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const safeOfferTr = Math.min(maxMyTr, Math.max(0, offerTr));
  const safeReqTr = Math.min(maxTheirTr, Math.max(0, requestTr));
  const safeOfferCards = Math.min(maxMyJailCards, Math.max(0, offerJailCards));
  const safeReqCards = Math.min(
    maxTheirJailCards,
    Math.max(0, requestJailCards)
  );

  const offerTotalValue =
    safeOfferTr * 1_000_000 +
    safeOfferCards * JAIL_FINE +
    offerTiles.reduce((s, id) => s + (map.tiles[id]?.price || 0), 0);
  const reqTotalValue =
    safeReqTr * 1_000_000 +
    safeReqCards * JAIL_FINE +
    requestTiles.reduce((s, id) => s + (map.tiles[id]?.price || 0), 0);

  const isEmptyTrade =
    safeOfferTr <= 0 &&
    safeReqTr <= 0 &&
    safeOfferCards <= 0 &&
    safeReqCards <= 0 &&
    offerTiles.length === 0 &&
    requestTiles.length === 0;

  const handleSend = () => {
    if (isEmptyTrade) return;
    onSubmit(
      target.id,
      safeOfferTr * 1_000_000,
      safeReqTr * 1_000_000,
      offerTiles,
      requestTiles,
      safeOfferCards,
      safeReqCards
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="theme-panel w-full max-w-2xl rounded-3xl border border-purple-500/30 bg-[#161126] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5 text-base font-bold text-white">
            <ArrowLeftRight className="h-5 w-5 text-purple-400" />
            Thương lượng Giao dịch
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-gray-400">Đối tác:</span>
          {others.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setTargetId(p.id);
                setRequestTiles([]);
                setRequestTr(0);
                setRequestJailCards(0);
              }}
              className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 font-semibold transition ${
                target.id === p.id
                  ? "border-purple-400 bg-purple-600/25 text-white"
                  : "theme-sub border-white/10 bg-[#1e1833] text-gray-300 hover:border-white/25"
              }`}
            >
              <PlayerAvatar
                color={p.color}
                avatar={p.avatar}
                size="xs"
                glow={target.id === p.id}
              />
              <span>{p.name}</span>
              <span className="text-amber-300">({formatVNDShort(p.money)})</span>
              {(p.jailFreeCards || 0) > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  <KeyRound className="h-2.5 w-2.5" />
                  {p.jailFreeCards}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* CỘT TRÁI: BẠN ĐƯA */}
          <div className="theme-sub rounded-2xl border border-white/10 bg-[#1c1630] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-400">
                Bạn đưa ({me.name})
              </span>
              <span className="text-[11px] text-gray-400">
                Tổng:{" "}
                <b className="text-white">{formatVNDShort(offerTotalValue)}</b>
              </span>
            </div>

            {/* THANH GẠT TIỀN ĐƯA RA */}
            <div className="rounded-xl border border-white/10 bg-black/25 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400 font-medium">Tiền đưa ra:</span>
                <span className="rounded-lg bg-emerald-500/20 px-2.5 py-0.5 text-sm font-black text-emerald-300">
                  {safeOfferTr === 0 ? "0 ₫" : `${safeOfferTr} Tr`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxMyTr}
                step={1}
                disabled={maxMyTr <= 0}
                value={safeOfferTr}
                onChange={(e) => setOfferTr(Number(e.target.value) || 0)}
                className="w-full h-2 cursor-pointer accent-emerald-400 rounded-lg"
              />
              <div className="flex items-center justify-between text-[10px] text-gray-400 font-semibold">
                <span>0 Tr</span>
                <span>Tối đa: {maxMyTr} Tr</span>
              </div>
            </div>

            {/* VÉ RA TÙ MIỄN PHÍ ĐƯA RA */}
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                Vé ra tù ({maxMyJailCards} vé):
              </span>
              {maxMyJailCards > 0 ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setOfferJailCards(Math.max(0, safeOfferCards - 1))
                    }
                    className="h-6 w-6 rounded-lg bg-white/10 font-black text-white hover:bg-white/20"
                  >
                    -
                  </button>
                  <span className="min-w-[24px] text-center font-black text-emerald-300">
                    {safeOfferCards}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setOfferJailCards(
                        Math.min(maxMyJailCards, safeOfferCards + 1)
                      )
                    }
                    className="h-6 w-6 rounded-lg bg-emerald-600 font-black text-white hover:bg-emerald-500"
                  >
                    +
                  </button>
                </div>
              ) : (
                <span className="text-[11px] text-gray-500">Chưa có vé</span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-gray-400">Chọn tài sản đưa ra:</div>
              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {myTiles.length === 0 ? (
                  <p className="text-[11px] text-gray-500">Bạn chưa sở hữu đất.</p>
                ) : (
                  myTiles.map((t) => {
                    const checked = offerTiles.includes(t.id);
                    const lockedByHouse = groupHasAnyHouses(
                      map,
                      gameState.properties,
                      t.group
                    );
                    const isMortgaged = gameState.properties[t.id]?.mortgaged;
                    return (
                      <button
                        key={t.id}
                        disabled={lockedByHouse}
                        onClick={() => toggleId(offerTiles, t.id, setOfferTiles)}
                        className={`flex w-full items-center justify-between rounded-xl border p-2 text-xs transition ${
                          lockedByHouse
                            ? "border-white/5 bg-black/20 text-gray-500 opacity-50 cursor-not-allowed"
                            : checked
                            ? "border-emerald-400 bg-emerald-600/25 text-white"
                            : "border-white/10 bg-black/20 text-gray-300 hover:border-white/25"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          {t.type === "airport" ? (
                            <span className="flex h-9 w-12 items-center justify-center rounded-lg bg-[#241c40] shrink-0">
                              <Plane className="h-5 w-5 text-sky-300" />
                            </span>
                          ) : t.type === "utility" ? (
                            <span className="flex h-9 w-12 items-center justify-center rounded-lg bg-[#241c40] shrink-0">
                              <UtilityVectorIcon name={t.name} className="h-5 w-5" />
                            </span>
                          ) : t.image ? (
                            <img
                              src={t.image}
                              alt={t.name}
                              className="h-9 w-12 rounded-lg object-cover brightness-110 shrink-0"
                            />
                          ) : (
                            t.color && (
                              <span
                                className="h-4 w-4 rounded-sm shrink-0"
                                style={{ backgroundColor: t.color }}
                              />
                            )
                          )}
                          <span className="truncate font-bold">{t.name}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold shrink-0 text-amber-300">
                          {lockedByHouse ? (
                            <>
                              <HouseSolidIcon className="h-3 w-3" /> Có nhà
                            </>
                          ) : isMortgaged ? (
                            <>
                              <Lock className="h-3 w-3" /> Cầm cố
                            </>
                          ) : (
                            formatVNDShort(t.price)
                          )}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: BẠN NHẬN */}
          <div className="theme-sub rounded-2xl border border-white/10 bg-[#1c1630] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-purple-300">
                Bạn nhận ({target.name})
              </span>
              <span className="text-[11px] text-gray-400">
                Tổng:{" "}
                <b className="text-white">{formatVNDShort(reqTotalValue)}</b>
              </span>
            </div>

            {/* THANH GẠT TIỀN MUỐN NHẬN */}
            <div className="rounded-xl border border-white/10 bg-black/25 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400 font-medium">Tiền nhận về:</span>
                <span className="rounded-lg bg-purple-500/20 px-2.5 py-0.5 text-sm font-black text-purple-300">
                  {safeReqTr === 0 ? "0 ₫" : `${safeReqTr} Tr`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxTheirTr}
                step={1}
                disabled={maxTheirTr <= 0}
                value={safeReqTr}
                onChange={(e) => setRequestTr(Number(e.target.value) || 0)}
                className="w-full h-2 cursor-pointer accent-purple-400 rounded-lg"
              />
              <div className="flex items-center justify-between text-[10px] text-gray-400 font-semibold">
                <span>0 Tr</span>
                <span>Tối đa: {maxTheirTr} Tr</span>
              </div>
            </div>

            {/* VÉ RA TÙ MIỄN PHÍ MUỐN NHẬN */}
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-purple-200">
                <KeyRound className="h-3.5 w-3.5 text-purple-400" />
                Vé ra tù ({maxTheirJailCards} vé):
              </span>
              {maxTheirJailCards > 0 ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setRequestJailCards(Math.max(0, safeReqCards - 1))
                    }
                    className="h-6 w-6 rounded-lg bg-white/10 font-black text-white hover:bg-white/20"
                  >
                    -
                  </button>
                  <span className="min-w-[24px] text-center font-black text-purple-300">
                    {safeReqCards}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRequestJailCards(
                        Math.min(maxTheirJailCards, safeReqCards + 1)
                      )
                    }
                    className="h-6 w-6 rounded-lg bg-purple-600 font-black text-white hover:bg-purple-500"
                  >
                    +
                  </button>
                </div>
              ) : (
                <span className="text-[11px] text-gray-500">Chưa có vé</span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-gray-400">
                Chọn tài sản muốn nhận:
              </div>
              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {theirTiles.length === 0 ? (
                  <p className="text-[11px] text-gray-500">
                    {target.name} chưa sở hữu đất.
                  </p>
                ) : (
                  theirTiles.map((t) => {
                    const checked = requestTiles.includes(t.id);
                    const lockedByHouse = groupHasAnyHouses(
                      map,
                      gameState.properties,
                      t.group
                    );
                    const isMortgaged = gameState.properties[t.id]?.mortgaged;
                    return (
                      <button
                        key={t.id}
                        disabled={lockedByHouse}
                        onClick={() =>
                          toggleId(requestTiles, t.id, setRequestTiles)
                        }
                        className={`flex w-full items-center justify-between rounded-xl border p-2 text-xs transition ${
                          lockedByHouse
                            ? "border-white/5 bg-black/20 text-gray-500 opacity-50 cursor-not-allowed"
                            : checked
                            ? "border-purple-400 bg-purple-600/25 text-white"
                            : "border-white/10 bg-black/20 text-gray-300 hover:border-white/25"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          {t.type === "airport" ? (
                            <span className="flex h-9 w-12 items-center justify-center rounded-lg bg-[#241c40] shrink-0">
                              <Plane className="h-5 w-5 text-sky-300" />
                            </span>
                          ) : t.type === "utility" ? (
                            <span className="flex h-9 w-12 items-center justify-center rounded-lg bg-[#241c40] shrink-0">
                              <UtilityVectorIcon name={t.name} className="h-5 w-5" />
                            </span>
                          ) : t.image ? (
                            <img
                              src={t.image}
                              alt={t.name}
                              className="h-9 w-12 rounded-lg object-cover brightness-110 shrink-0"
                            />
                          ) : (
                            t.color && (
                              <span
                                className="h-4 w-4 rounded-sm shrink-0"
                                style={{ backgroundColor: t.color }}
                              />
                            )
                          )}
                          <span className="truncate font-bold">{t.name}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold shrink-0 text-amber-300">
                          {lockedByHouse ? (
                            <>
                              <HouseSolidIcon className="h-3 w-3" /> Có nhà
                            </>
                          ) : isMortgaged ? (
                            <>
                              <Lock className="h-3 w-3" /> Cầm cố
                            </>
                          ) : (
                            formatVNDShort(t.price)
                          )}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-white/10 pt-3">
          <button
            onClick={onClose}
            className="rounded-2xl bg-white/10 px-5 py-2.5 text-xs font-bold text-gray-200 hover:bg-white/20"
          >
            Hủy
          </button>
          <button
            disabled={isEmptyTrade}
            onClick={handleSend}
            className="rounded-2xl bg-[#7c4dff] px-6 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-purple-600/30 hover:bg-[#8d62ff] disabled:opacity-40"
          >
            Gửi đề nghị giao dịch
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== CỬA SỔ XEM CHI TIẾT GIAO DỊCH ====================

export function TradeViewModal({
  map,
  gameState,
  trade,
  myId,
  onClose,
  onAccept,
  onDecline,
}: {
  map: GameMap;
  gameState: GameState;
  trade: TradeOffer;
  myId: string;
  onClose: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
}) {
  const fromPlayer = gameState.players.find((p) => p.id === trade.fromPlayerId);
  const toPlayer = gameState.players.find((p) => p.id === trade.toPlayerId);
  if (!fromPlayer || !toPlayer) return null;

  const isRecipient = myId === trade.toPlayerId;
  const isSender = myId === trade.fromPlayerId;
  const isSpectator = !isRecipient && !isSender;

  const offerTiles = trade.offerTileIds
    .map((id) => map.tiles[id])
    .filter(Boolean);
  const reqTiles = trade.requestTileIds
    .map((id) => map.tiles[id])
    .filter(Boolean);

  const offerCards = Math.max(0, trade.offerJailCards || 0);
  const reqCards = Math.max(0, trade.requestJailCards || 0);

  const offerTotal =
    trade.offerMoney +
    offerCards * JAIL_FINE +
    offerTiles.reduce((s, t) => s + (t.price || 0), 0);
  const reqTotal =
    trade.requestMoney +
    reqCards * JAIL_FINE +
    reqTiles.reduce((s, t) => s + (t.price || 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="theme-panel w-full max-w-xl rounded-3xl border border-purple-400/35 bg-[#161126] p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2 text-base font-bold text-white">
            <Eye className="h-5 w-5 text-purple-400" />
            <span>Chi tiết Giao dịch</span>
            {isRecipient && (
              <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                Đề nghị mới cho bạn!
              </span>
            )}
            {isSpectator && (
              <span className="rounded-full bg-amber-400/15 border border-amber-400/40 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                Chỉ xem
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-gray-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="theme-sub rounded-2xl border border-emerald-400/25 bg-[#1c1630] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PlayerAvatar
                  color={fromPlayer.color}
                  avatar={fromPlayer.avatar}
                  size="xs"
                  glow
                />
                <span className="text-xs font-extrabold text-white">
                  {fromPlayer.name} đưa
                </span>
              </div>
              <span className="text-[11px] font-bold text-emerald-400">
                Tổng: {formatVNDShort(offerTotal)}
              </span>
            </div>

            <div className="rounded-xl bg-black/25 px-3 py-2 text-xs">
              Tiền mặt:{" "}
              <b className="text-amber-300">
                {formatVNDFull(trade.offerMoney)}
              </b>
            </div>

            {offerCards > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200">
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-emerald-300" />
                  Vé Ra Tù Miễn Phí
                </span>
                <span className="text-emerald-300">×{offerCards}</span>
              </div>
            )}

            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {offerTiles.length === 0 && offerCards === 0 ? (
                <p className="text-[11px] text-gray-500">Không kèm nhà đất.</p>
              ) : (
                offerTiles.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-black/20 p-2 text-xs"
                  >
                    <span className="flex items-center gap-2 truncate">
                      {t.type === "airport" ? (
                        <span className="flex h-8 w-10 items-center justify-center rounded-md bg-[#241c40] shrink-0">
                          <Plane className="h-4 w-4 text-sky-300" />
                        </span>
                      ) : t.type === "utility" ? (
                        <span className="flex h-8 w-10 items-center justify-center rounded-md bg-[#241c40] shrink-0">
                          <UtilityVectorIcon name={t.name} className="h-4 w-4" />
                        </span>
                      ) : (
                        t.image && (
                          <img
                            src={t.image}
                            alt={t.name}
                            className="h-8 w-10 rounded-md object-cover shrink-0"
                          />
                        )
                      )}
                      <b className="truncate text-white">{t.name}</b>
                    </span>
                    <span className="text-[11px] font-bold text-amber-300">
                      {formatVNDShort(t.price)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="theme-sub rounded-2xl border border-purple-400/25 bg-[#1c1630] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PlayerAvatar
                  color={toPlayer.color}
                  avatar={toPlayer.avatar}
                  size="xs"
                  glow
                />
                <span className="text-xs font-extrabold text-white">
                  {toPlayer.name} đưa lại
                </span>
              </div>
              <span className="text-[11px] font-bold text-purple-300">
                Tổng: {formatVNDShort(reqTotal)}
              </span>
            </div>

            <div className="rounded-xl bg-black/25 px-3 py-2 text-xs">
              Tiền mặt:{" "}
              <b className="text-amber-300">
                {formatVNDFull(trade.requestMoney)}
              </b>
            </div>

            {reqCards > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-purple-400/35 bg-purple-500/15 px-3 py-2 text-xs font-bold text-purple-200">
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-purple-300" />
                  Vé Ra Tù Miễn Phí
                </span>
                <span className="text-purple-300">×{reqCards}</span>
              </div>
            )}

            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {reqTiles.length === 0 && reqCards === 0 ? (
                <p className="text-[11px] text-gray-500">Không kèm nhà đất.</p>
              ) : (
                reqTiles.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-black/20 p-2 text-xs"
                  >
                    <span className="flex items-center gap-2 truncate">
                      {t.type === "airport" ? (
                        <span className="flex h-8 w-10 items-center justify-center rounded-md bg-[#241c40] shrink-0">
                          <Plane className="h-4 w-4 text-sky-300" />
                        </span>
                      ) : t.type === "utility" ? (
                        <span className="flex h-8 w-10 items-center justify-center rounded-md bg-[#241c40] shrink-0">
                          <UtilityVectorIcon name={t.name} className="h-4 w-4" />
                        </span>
                      ) : (
                        t.image && (
                          <img
                            src={t.image}
                            alt={t.name}
                            className="h-8 w-10 rounded-md object-cover shrink-0"
                          />
                        )
                      )}
                      <b className="truncate text-white">{t.name}</b>
                    </span>
                    <span className="text-[11px] font-bold text-amber-300">
                      {formatVNDShort(t.price)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2.5 border-t border-white/10 pt-3">
          {isSpectator ? (
            <>
              <span className="text-[11px] text-gray-400">
                Bạn đang xem giao dịch giữa <b>{fromPlayer.name}</b> và{" "}
                <b>{toPlayer.name}</b>.
              </span>
              <button
                onClick={onClose}
                className="rounded-xl bg-[#7c4dff] px-5 py-2 text-xs font-bold text-white hover:bg-[#8d62ff]"
              >
                Đóng
              </button>
            </>
          ) : isRecipient ? (
            <div className="flex w-full justify-end gap-2">
              <button
                onClick={() => {
                  onDecline?.();
                  onClose();
                }}
                className="rounded-xl bg-rose-700 px-5 py-2 text-xs font-bold text-white hover:bg-rose-600"
              >
                Từ chối
              </button>
              <button
                onClick={() => {
                  onAccept?.();
                  onClose();
                }}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-emerald-500"
              >
                Đồng ý giao dịch
              </button>
            </div>
          ) : (
            <div className="flex w-full justify-end gap-2">
              <button
                onClick={() => {
                  onDecline?.();
                  onClose();
                }}
                className="rounded-xl bg-rose-900/80 px-4 py-2 text-xs font-bold text-rose-200 hover:bg-rose-800"
              >
                Thu hồi đề nghị
              </button>
              <button
                onClick={onClose}
                className="rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
              >
                Đóng
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
