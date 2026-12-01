"use client";

import React, { useState } from "react";
import { GameMap, GameState } from "@/types/game";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { groupHasAnyHouses } from "@/engine/gameEngine";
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
  const maxTargetTr = Math.max(0, Math.floor(target.money / 1_000_000));

  const myTiles = map.tiles.filter((t) => gameState.properties[t.id]?.ownerId === me.id);
  const theirTiles = map.tiles.filter(
    (t) => gameState.properties[t.id]?.ownerId === target.id
  );

  const toggleId = (list: number[], id: number, setter: (v: number[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const clampValue = (val: number, max: number) => {
    if (Number.isNaN(val) || val < 0) return 0;
    return Math.min(Math.floor(val), max);
  };

  const safeOfferTr = clampValue(offerTr, maxMyTr);
  const safeRequestTr = clampValue(requestTr, maxTargetTr);

  const isEmptyTrade =
    safeOfferTr === 0 &&
    safeRequestTr === 0 &&
    offerTiles.length === 0 &&
    requestTiles.length === 0;

  const offerTotalEst =
    safeOfferTr * 1_000_000 +
    offerTiles.reduce((sum, id) => sum + (map.tiles[id]?.price || 0), 0);
  const requestTotalEst =
    safeRequestTr * 1_000_000 +
    requestTiles.reduce((sum, id) => sum + (map.tiles[id]?.price || 0), 0);

  const handleSend = () => {
    if (isEmptyTrade) return;
    onSubmit(
      target.id,
      safeOfferTr * 1_000_000,
      safeRequestTr * 1_000_000,
      offerTiles,
      requestTiles
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-purple-500/40 bg-[#181329] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2 text-base font-extrabold text-white">
            <ArrowLeftRight className="h-5 w-5 text-purple-400" /> Tạo đề nghị Giao dịch
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Chọn đối tác */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-gray-400">Giao dịch với:</span>
          {others.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                setTargetId(p.id);
                setRequestTiles([]);
                setRequestTr(0);
              }}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition ${
                target.id === p.id
                  ? "border-purple-400 bg-purple-600/30 text-white"
                  : "border-white/10 bg-[#221c3a] text-gray-300 hover:border-purple-400/40"
              }`}
            >
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: p.color }}
              />
              {p.name} ({formatVNDShort(p.money)})
            </button>
          ))}
        </div>

        {/* 2 Cột: Bạn đưa vs Bạn muốn nhận */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Cột của bạn */}
          <div className="rounded-xl border border-white/10 bg-[#1e1933] p-3 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
              <span>Bạn đưa ra ({me.name})</span>
              <span className="text-[11px] text-gray-400">
                Ước tính: {formatVNDShort(offerTotalEst)}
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
                value={safeOfferTr}
                onChange={(e) => setOfferTr(clampValue(Number(e.target.value), maxMyTr))}
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#130f20] px-3 py-1.5 text-sm font-bold text-amber-300 focus:border-emerald-400 focus:outline-none"
              />
              <div className="mt-1.5 flex gap-1">
                {[5, 10, 20].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setOfferTr(clampValue(safeOfferTr + step, maxMyTr))}
                    className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-gray-300 hover:bg-white/15"
                  >
                    +{step} Tr
                  </button>
                ))}
                {safeOfferTr > 0 && (
                  <button
                    type="button"
                    onClick={() => setOfferTr(0)}
                    className="rounded bg-rose-950/50 px-2 py-0.5 text-[10px] text-rose-300 hover:bg-rose-900/60"
                  >
                    Xóa
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[11px] text-gray-400">Chọn đất muốn đưa:</div>
              <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                {myTiles.length === 0 ? (
                  <p className="text-[11px] text-gray-500">Bạn chưa có đất.</p>
                ) : (
                  myTiles.map((t) => {
                    const checked = offerTiles.includes(t.id);
                    const prop = gameState.properties[t.id];
                    const lockedByHouses = groupHasAnyHouses(
                      map,
                      gameState.properties,
                      t.group
                    );
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={lockedByHouses}
                        onClick={() => toggleId(offerTiles, t.id, setOfferTiles)}
                        className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition ${
                          lockedByHouses
                            ? "cursor-not-allowed border-white/5 bg-black/25 text-gray-500 opacity-55"
                            : checked
                            ? "border-emerald-400 bg-emerald-600/25 text-white"
                            : "border-white/10 bg-[#151126] text-gray-300 hover:border-emerald-400/40"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 text-left">
                          {t.color && (
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm"
                              style={{ backgroundColor: t.color }}
                            />
                          )}
                          <span>{t.name}</span>
                          {prop?.mortgaged && (
                            <span className="text-[10px] text-rose-300">🔒</span>
                          )}
                        </span>
                        <span className="text-[10px] text-amber-300">
                          {lockedByHouses ? "🏠 Có nhà" : formatVNDShort(t.price)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Cột đối phương */}
          <div className="rounded-xl border border-white/10 bg-[#1e1933] p-3 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-purple-300">
              <span>Bạn muốn nhận ({target.name})</span>
              <span className="text-[11px] text-gray-400">
                Ước tính: {formatVNDShort(requestTotalEst)}
              </span>
            </div>
            <div>
              <label className="text-[11px] text-gray-400">
                Tiền mặt (Triệu VNĐ — tối đa {maxTargetTr} Tr)
              </label>
              <input
                type="number"
                min={0}
                max={maxTargetTr}
                value={safeRequestTr}
                onChange={(e) =>
                  setRequestTr(clampValue(Number(e.target.value), maxTargetTr))
                }
                className="mt-1 w-full rounded-lg border border-white/15 bg-[#130f20] px-3 py-1.5 text-sm font-bold text-amber-300 focus:border-purple-400 focus:outline-none"
              />
              <div className="mt-1.5 flex gap-1">
                {[5, 10, 20].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() =>
                      setRequestTr(clampValue(safeRequestTr + step, maxTargetTr))
                    }
                    className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-gray-300 hover:bg-white/15"
                  >
                    +{step} Tr
                  </button>
                ))}
                {safeRequestTr > 0 && (
                  <button
                    type="button"
                    onClick={() => setRequestTr(0)}
                    className="rounded bg-rose-950/50 px-2 py-0.5 text-[10px] text-rose-300 hover:bg-rose-900/60"
                  >
                    Xóa
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[11px] text-gray-400">Chọn đất muốn nhận:</div>
              <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                {theirTiles.length === 0 ? (
                  <p className="text-[11px] text-gray-500">{target.name} chưa có đất.</p>
                ) : (
                  theirTiles.map((t) => {
                    const checked = requestTiles.includes(t.id);
                    const prop = gameState.properties[t.id];
                    const lockedByHouses = groupHasAnyHouses(
                      map,
                      gameState.properties,
                      t.group
                    );
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={lockedByHouses}
                        onClick={() => toggleId(requestTiles, t.id, setRequestTiles)}
                        className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs transition ${
                          lockedByHouses
                            ? "cursor-not-allowed border-white/5 bg-black/25 text-gray-500 opacity-55"
                            : checked
                            ? "border-purple-400 bg-purple-600/25 text-white"
                            : "border-white/10 bg-[#151126] text-gray-300 hover:border-purple-400/40"
                        }`}
                      >
                        <span className="flex items-center gap-1.5 text-left">
                          {t.color && (
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm"
                              style={{ backgroundColor: t.color }}
                            />
                          )}
                          <span>{t.name}</span>
                          {prop?.mortgaged && (
                            <span className="text-[10px] text-rose-300">🔒</span>
                          )}
                        </span>
                        <span className="text-[10px] text-amber-300">
                          {lockedByHouses ? "🏠 Có nhà" : formatVNDShort(t.price)}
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
          <span className="text-[11px] text-gray-400">
            Đưa {formatVNDFull(safeOfferTr * 1_000_000)} + {offerTiles.length} đất ⇄ Nhận{" "}
            {formatVNDFull(safeRequestTr * 1_000_000)} + {requestTiles.length} đất
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/20"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={isEmptyTrade}
              onClick={handleSend}
              className="rounded-xl bg-purple-600 px-5 py-2 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-40 transition"
            >
              Gửi đề nghị
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
