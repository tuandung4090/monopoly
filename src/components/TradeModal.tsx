"use client";

import React, { useState } from "react";
import { GameMap, GameState } from "@/types/game";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { groupHasAnyHouses } from "@/engine/gameEngine";
import PlayerAvatar from "./PlayerAvatar";
import { X, ArrowLeftRight } from "lucide-react";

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
    requestTileIds: number[]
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

  if (!me || others.length === 0) return null;

  const target = others.find((p) => p.id === targetId) || others[0];
  const maxMyTr = Math.max(0, Math.floor(me.money / 1_000_000));
  const maxTheirTr = Math.max(0, Math.floor(target.money / 1_000_000));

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

  const offerTotalValue =
    Math.min(maxMyTr, Math.max(0, offerTr)) * 1_000_000 +
    offerTiles.reduce((s, id) => s + (map.tiles[id]?.price || 0), 0);
  const reqTotalValue =
    Math.min(maxTheirTr, Math.max(0, requestTr)) * 1_000_000 +
    requestTiles.reduce((s, id) => s + (map.tiles[id]?.price || 0), 0);

  const isEmptyTrade =
    offerTr <= 0 &&
    requestTr <= 0 &&
    offerTiles.length === 0 &&
    requestTiles.length === 0;

  const handleSend = () => {
    if (isEmptyTrade) return;
    onSubmit(
      target.id,
      Math.min(maxMyTr, Math.max(0, offerTr)) * 1_000_000,
      Math.min(maxTheirTr, Math.max(0, requestTr)) * 1_000_000,
      offerTiles,
      requestTiles
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="w-full max-w-2xl rounded-3xl border border-purple-500/30 bg-[#161126] p-6 shadow-2xl space-y-4">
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

        {/* Chọn đối tác */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-gray-400">Đối tác:</span>
          {others.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setTargetId(p.id);
                setRequestTiles([]);
                setRequestTr(0);
              }}
              className={`flex items-center gap-2 rounded-2xl border px-3 py-1.5 font-semibold transition ${
                target.id === p.id
                  ? "border-purple-400 bg-purple-600/25 text-white"
                  : "border-white/10 bg-[#1e1833] text-gray-300 hover:border-white/25"
              }`}
            >
              <PlayerAvatar color={p.color} size="xs" glow={target.id === p.id} />
              <span>{p.name}</span>
              <span className="text-amber-300">({formatVNDShort(p.money)})</span>
            </button>
          ))}
        </div>

        {/* 2 Cột: Bạn đưa vs Bạn muốn nhận */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Cột của bạn */}
          <div className="rounded-2xl border border-white/10 bg-[#1c1630] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-300">
                Bạn đưa ({me.name})
              </span>
              <span className="text-[11px] text-gray-400">
                Định giá: <b className="text-white">{formatVNDShort(offerTotalValue)}</b>
              </span>
            </div>

            <div>
              <label className="text-[11px] text-gray-400">
                Tiền mặt (Triệu VNĐ — tối đa {maxMyTr} Tr)
              </label>
              <input
                type="number"
                min={0}
                max={maxMyTr}
                value={offerTr}
                onChange={(e) =>
                  setOfferTr(
                    Math.min(maxMyTr, Math.max(0, Number(e.target.value) || 0))
                  )
                }
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#120d1d] px-3 py-2 text-sm font-bold text-amber-300 focus:border-purple-400 focus:outline-none"
              />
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
                        className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-1.5 text-xs transition ${
                          lockedByHouse
                            ? "border-white/5 bg-black/20 text-gray-500 opacity-50 cursor-not-allowed"
                            : checked
                            ? "border-emerald-400 bg-emerald-600/25 text-white"
                            : "border-white/10 bg-[#140f24] text-gray-300 hover:border-white/25"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {t.image ? (
                            <img
                              src={t.image}
                              alt={t.name}
                              className="h-6 w-6 rounded-md object-cover shrink-0"
                            />
                          ) : (
                            t.color && (
                              <span
                                className="h-3 w-3 rounded-sm shrink-0"
                                style={{ backgroundColor: t.color }}
                              />
                            )
                          )}
                          <span className="truncate font-medium">{t.name}</span>
                        </span>
                        <span className="text-[10px] shrink-0 text-amber-300">
                          {lockedByHouse
                            ? "🏠 Có nhà"
                            : isMortgaged
                            ? "🔒 Cầm cố"
                            : formatVNDShort(t.price)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Cột đối phương */}
          <div className="rounded-2xl border border-white/10 bg-[#1c1630] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-purple-300">
                Bạn nhận ({target.name})
              </span>
              <span className="text-[11px] text-gray-400">
                Định giá: <b className="text-white">{formatVNDShort(reqTotalValue)}</b>
              </span>
            </div>

            <div>
              <label className="text-[11px] text-gray-400">
                Tiền mặt (Triệu VNĐ — tối đa {maxTheirTr} Tr)
              </label>
              <input
                type="number"
                min={0}
                max={maxTheirTr}
                value={requestTr}
                onChange={(e) =>
                  setRequestTr(
                    Math.min(maxTheirTr, Math.max(0, Number(e.target.value) || 0))
                  )
                }
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#120d1d] px-3 py-2 text-sm font-bold text-amber-300 focus:border-purple-400 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] text-gray-400">Chọn tài sản muốn nhận:</div>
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
                        className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-1.5 text-xs transition ${
                          lockedByHouse
                            ? "border-white/5 bg-black/20 text-gray-500 opacity-50 cursor-not-allowed"
                            : checked
                            ? "border-purple-400 bg-purple-600/25 text-white"
                            : "border-white/10 bg-[#140f24] text-gray-300 hover:border-white/25"
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {t.image ? (
                            <img
                              src={t.image}
                              alt={t.name}
                              className="h-6 w-6 rounded-md object-cover shrink-0"
                            />
                          ) : (
                            t.color && (
                              <span
                                className="h-3 w-3 rounded-sm shrink-0"
                                style={{ backgroundColor: t.color }}
                              />
                            )
                          )}
                          <span className="truncate font-medium">{t.name}</span>
                        </span>
                        <span className="text-[10px] shrink-0 text-amber-300">
                          {lockedByHouse
                            ? "🏠 Có nhà"
                            : isMortgaged
                            ? "🔒 Cầm cố"
                            : formatVNDShort(t.price)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <span className="text-xs text-gray-400">
            Đưa <b className="text-emerald-300">{formatVNDFull(offerTr * 1_000_000)}</b> +{" "}
            {offerTiles.length} đất ⇄ Nhận{" "}
            <b className="text-purple-300">{formatVNDFull(requestTr * 1_000_000)}</b> +{" "}
            {requestTiles.length} đất
          </span>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/20"
            >
              Hủy
            </button>
            <button
              disabled={isEmptyTrade}
              onClick={handleSend}
              className="rounded-xl bg-[#7c4dff] px-5 py-2 text-xs font-bold text-white shadow-lg shadow-purple-600/30 hover:bg-[#8d62ff] disabled:opacity-40 transition"
            >
              Gửi đề nghị
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
