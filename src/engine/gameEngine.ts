import { MAPS } from "@/data/maps";
import { CHANCE_CARDS, TREASURE_CARDS } from "@/data/cards";
import { formatVNDFull } from "@/lib/format";
import {
  Card,
  GameMap,
  GameRules,
  GameState,
  LogEntry,
  Player,
  PropertyState,
  Tile,
  TradeOffer,
} from "@/types/game";

const START_BONUS = 20_000_000;
const JAIL_FINE = 5_000_000;
const PRISON_TILE = 10;

// Giới hạn thời gian mỗi bước thao tác: 3 phút (180 giây)
export const TURN_LIMIT_MS = 3 * 60 * 1000;

// 12 màu nhân vật phát sáng (3 hàng x 4 cột chuẩn giao diện chọn ngoại hình)
export const PLAYER_COLORS = [
  "#a3e635", // Xanh cốm
  "#facc15", // Vàng nắng
  "#fb923c", // Cam tươi
  "#ef4444", // Đỏ rực
  "#60a5fa", // Xanh dương
  "#67e8f9", // Xanh băng
  "#14b8a6", // Ngọc lục bảo
  "#4ade80", // Xanh lá
  "#a16207", // Nâu đồng
  "#c026d3", // Tím hồng
  "#f472b6", // Hồng phấn
  "#8b5cf6", // Tím Hoàng gia
];

function getMap(mapId: string): GameMap {
  return MAPS.find((m) => m.id === mapId) || MAPS[0];
}

function addLog(
  logs: LogEntry[],
  text: string,
  tone: LogEntry["tone"] = "info"
): LogEntry[] {
  const entry: LogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    tone,
  };
  return [entry, ...logs].slice(0, 60);
}

function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

function nextDeadline(): number {
  return Date.now() + TURN_LIMIT_MS;
}

export function createInitialGameState(
  mapId: string,
  rules: GameRules,
  playerConfigs: { id?: string; name: string; color: string; isBot?: boolean }[]
): GameState {
  let players: Player[] = playerConfigs.map((cfg, idx) => ({
    id: cfg.id || `p-${idx + 1}`,
    name: cfg.name.trim() || `Người chơi ${idx + 1}`,
    color: cfg.color,
    money: rules.startingCash,
    position: 0,
    inPrison: false,
    prisonTurns: 0,
    bankrupt: false,
    isBot: Boolean(cfg.isBot),
  }));

  if (rules.randomizeOrder) {
    players = [...players].sort(() => Math.random() - 0.5);
  }

  return {
    phase: "playing",
    mapId,
    rules,
    players,
    currentPlayerIndex: 0,
    properties: {},
    dice: null,
    doublesCount: 0,
    rolledDouble: false,
    turnPhase: "roll",
    turnDeadline: nextDeadline(),
    vacationPot: 0,
    activeCard: null,
    auction: null,
    trades: [],
    logs: addLog([], `Ván đấu bắt đầu! Lượt của ${players[0].name}.`, "special"),
    winnerId: null,
    lastEvent: null,
  };
}

export function ownsFullGroup(
  map: GameMap,
  properties: Record<number, PropertyState>,
  ownerId: string,
  group?: string
): boolean {
  if (!group) return false;
  const groupTiles = map.tiles.filter((t) => t.group === group);
  return (
    groupTiles.length > 0 &&
    groupTiles.every((t) => properties[t.id]?.ownerId === ownerId)
  );
}

export function groupHasAnyHouses(
  map: GameMap,
  properties: Record<number, PropertyState>,
  group?: string
): boolean {
  if (!group) return false;
  return map.tiles.some(
    (t) => t.group === group && (properties[t.id]?.houses || 0) > 0
  );
}

export function calculatePlayerNetWorth(
  map: GameMap,
  state: GameState,
  playerId: string
): number {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return 0;

  let total = player.money;
  for (const tile of map.tiles) {
    const prop = state.properties[tile.id];
    if (prop?.ownerId === playerId) {
      const baseValue = tile.price || 0;
      total += prop.mortgaged ? Math.floor(baseValue * 0.5) : baseValue;
      if (prop.houses > 0 && tile.houseCost) {
        total += prop.houses * Math.floor(tile.houseCost * 0.5);
      }
    }
  }
  return total;
}

function calculateRent(
  state: GameState,
  map: GameMap,
  tile: Tile,
  ownerId: string,
  diceSum: number
): number {
  const prop = state.properties[tile.id];
  if (!prop || prop.mortgaged) return 0;

  const owner = state.players.find((p) => p.id === ownerId);
  if (owner?.inPrison && state.rules.noRentInPrison) return 0;

  if (tile.type === "airport") {
    const ownedAirports = map.tiles.filter(
      (t) =>
        t.type === "airport" &&
        state.properties[t.id]?.ownerId === ownerId &&
        !state.properties[t.id]?.mortgaged
    ).length;
    const table = [0, 2_500_000, 5_000_000, 10_000_000, 20_000_000];
    return table[Math.min(ownedAirports, 4)];
  }

  if (tile.type === "utility") {
    const ownedUtilities = map.tiles.filter(
      (t) =>
        t.type === "utility" &&
        state.properties[t.id]?.ownerId === ownerId &&
        !state.properties[t.id]?.mortgaged
    ).length;
    return ownedUtilities >= 2 ? diceSum * 1_000_000 : diceSum * 400_000;
  }

  if (tile.type === "property" && tile.rent) {
    const houses = prop.houses;
    if (
      houses === 0 &&
      state.rules.x2FullSet &&
      ownsFullGroup(map, state.properties, ownerId, tile.group)
    ) {
      return tile.rent[0] * 2;
    }
    return tile.rent[Math.min(houses, 5)];
  }

  return 0;
}

function resolveLanding(state: GameState, diceSum: number): GameState {
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[player.position];
  state.turnDeadline = nextDeadline();

  if (tile.type === "start" || tile.type === "prison") {
    state.turnPhase = "end";
    return state;
  }

  if (tile.type === "go_to_prison") {
    player.position = PRISON_TILE;
    player.inPrison = true;
    player.prisonTurns = 0;
    state.rolledDouble = false;
    state.doublesCount = 0;
    state.turnPhase = "end";
    state.lastEvent = "bad";
    state.logs = addLog(state.logs, `🚓 ${player.name} bị bắt vào NHÀ TÙ!`, "bad");
    return state;
  }

  if (tile.type === "vacation") {
    if (state.rules.vacationCash && state.vacationPot > 0) {
      player.money += state.vacationPot;
      state.lastEvent = "coin";
      state.logs = addLog(
        state.logs,
        `🏝️ ${player.name} trúng hũ Nghỉ dưỡng +${formatVNDFull(state.vacationPot)}!`,
        "good"
      );
      state.vacationPot = 0;
    } else {
      state.logs = addLog(
        state.logs,
        `🏝️ ${player.name} đang thư giãn tại ô Nghỉ dưỡng.`,
        "info"
      );
    }
    state.turnPhase = "end";
    return state;
  }

  if (tile.type === "tax") {
    const fee = tile.taxAmount || 10_000_000;
    player.money -= fee;
    if (state.rules.vacationCash) state.vacationPot += fee;
    state.lastEvent = "bad";
    state.logs = addLog(
      state.logs,
      `💸 ${player.name} nộp ${tile.name}: -${formatVNDFull(fee)}.`,
      "bad"
    );
    state.turnPhase = "end";
    return state;
  }

  if (tile.type === "chance" || tile.type === "treasure") {
    const deck = tile.type === "chance" ? CHANCE_CARDS : TREASURE_CARDS;
    const card: Card = structuredClone(
      deck[Math.floor(Math.random() * deck.length)]
    );
    state.activeCard = card;
    state.logs = addLog(
      state.logs,
      `${tile.type === "chance" ? "❓ Cơ Hội" : "🧰 Khí Vận"}: ${player.name} rút thẻ "${card.title}".`,
      "special"
    );
    return applyCardEffect(state, card, diceSum);
  }

  if (
    tile.type === "property" ||
    tile.type === "airport" ||
    tile.type === "utility"
  ) {
    const prop = state.properties[tile.id];
    if (!prop || !prop.ownerId) {
      state.turnPhase = "action";
      return state;
    }

    if (prop.ownerId === player.id) {
      state.turnPhase = "end";
      return state;
    }

    const owner = state.players.find((p) => p.id === prop.ownerId);
    const rent = calculateRent(state, map, tile, prop.ownerId, diceSum);
    if (rent > 0 && owner) {
      player.money -= rent;
      owner.money += rent;
      state.lastEvent = "bad";
      state.logs = addLog(
        state.logs,
        `💰 ${player.name} trả tiền thuê ${tile.name} cho ${owner.name}: ${formatVNDFull(rent)}.`,
        "bad"
      );
    } else if (prop.mortgaged) {
      state.logs = addLog(
        state.logs,
        `🔒 ${tile.name} đang bị cầm cố nên không thu tiền thuê.`,
        "info"
      );
    } else if (owner?.inPrison && state.rules.noRentInPrison) {
      state.logs = addLog(
        state.logs,
        `⛓️ ${owner.name} đang ở tù nên không được thu tiền thuê.`,
        "info"
      );
    }
    state.turnPhase = "end";
    return state;
  }

  state.turnPhase = "end";
  return state;
}

function applyCardEffect(state: GameState, card: Card, diceSum: number): GameState {
  const player = state.players[state.currentPlayerIndex];
  const ef = card.effect;
  state.turnDeadline = nextDeadline();

  if (ef.type === "money") {
    player.money += ef.amount;
    if (ef.amount < 0 && state.rules.vacationCash) {
      state.vacationPot += Math.abs(ef.amount);
    }
    state.lastEvent = ef.amount >= 0 ? "coin" : "bad";
    state.turnPhase = "end";
    return state;
  }

  if (ef.type === "go_to_prison") {
    player.position = PRISON_TILE;
    player.inPrison = true;
    player.prisonTurns = 0;
    state.rolledDouble = false;
    state.doublesCount = 0;
    state.lastEvent = "bad";
    state.turnPhase = "end";
    return state;
  }

  if (ef.type === "collect_from_all") {
    let total = 0;
    for (const p of state.players) {
      if (p.id !== player.id && !p.bankrupt) {
        p.money -= ef.amount;
        total += ef.amount;
      }
    }
    player.money += total;
    state.lastEvent = "coin";
    state.turnPhase = "end";
    return state;
  }

  if (ef.type === "pay_per_house") {
    let fee = 0;
    Object.values(state.properties).forEach((prop) => {
      if (prop.ownerId === player.id) {
        if (prop.houses === 5) fee += ef.hotelFee;
        else fee += prop.houses * ef.houseFee;
      }
    });
    if (fee > 0) {
      player.money -= fee;
      if (state.rules.vacationCash) state.vacationPot += fee;
      state.lastEvent = "bad";
      state.logs = addLog(
        state.logs,
        `🔧 ${player.name} trả phí bảo trì ${formatVNDFull(fee)}.`,
        "bad"
      );
    } else {
      state.logs = addLog(
        state.logs,
        `🔧 ${player.name} chưa xây nhà/khách sạn nên không tốn phí bảo trì.`,
        "info"
      );
    }
    state.turnPhase = "end";
    return state;
  }

  if (ef.type === "move_to") {
    if (ef.passStartBonus && ef.tileId < player.position) {
      player.money += START_BONUS;
      state.logs = addLog(
        state.logs,
        `⏩ ${player.name} qua ô Bắt đầu +${formatVNDFull(START_BONUS)}.`,
        "good"
      );
    }
    player.position = ef.tileId;
    return resolveLanding(state, diceSum);
  }

  if (ef.type === "move_relative") {
    player.position = (player.position + ef.steps + 40) % 40;
    return resolveLanding(state, diceSum);
  }

  state.turnPhase = "end";
  return state;
}

export function payJailFine(prev: GameState): GameState {
  const state = cloneState(prev);
  const player = state.players[state.currentPlayerIndex];
  if (!player.inPrison || state.turnPhase !== "roll" || player.money < JAIL_FINE)
    return prev;

  player.money -= JAIL_FINE;
  if (state.rules.vacationCash) state.vacationPot += JAIL_FINE;
  player.inPrison = false;
  player.prisonTurns = 0;
  state.lastEvent = "coin";
  state.turnDeadline = nextDeadline();
  state.logs = addLog(
    state.logs,
    `🔓 ${player.name} đóng bảo lãnh ${formatVNDFull(JAIL_FINE)} để ra tù.`,
    "info"
  );
  return state;
}

export function rollDiceAndMove(prev: GameState): GameState {
  if (prev.phase !== "playing" || prev.turnPhase !== "roll") return prev;
  const state = cloneState(prev);
  state.activeCard = null;

  const player = state.players[state.currentPlayerIndex];
  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const sum = d1 + d2;
  const isDouble = d1 === d2;

  state.dice = [d1, d2];
  state.lastEvent = isDouble ? "double" : "dice";
  state.turnDeadline = nextDeadline();

  if (player.inPrison) {
    if (isDouble) {
      player.inPrison = false;
      player.prisonTurns = 0;
      state.rolledDouble = false;
      state.logs = addLog(
        state.logs,
        `🎲 ${player.name} đổ đôi [${d1}-${d2}] và thoát tù!`,
        "good"
      );
    } else {
      player.prisonTurns += 1;
      if (player.prisonTurns >= 3) {
        player.inPrison = false;
        player.prisonTurns = 0;
        player.money -= JAIL_FINE;
        if (state.rules.vacationCash) state.vacationPot += JAIL_FINE;
        state.logs = addLog(
          state.logs,
          `⛓️ ${player.name} hết 3 lượt tù, tự động đóng ${formatVNDFull(JAIL_FINE)} và đi tiếp ${sum} ô.`,
          "bad"
        );
      } else {
        state.logs = addLog(
          state.logs,
          `⛓️ ${player.name} đổ [${d1}-${d2}] không đôi, ở lại tù (lượt ${player.prisonTurns}/3).`,
          "info"
        );
        state.turnPhase = "end";
        return state;
      }
    }
  } else {
    if (isDouble) {
      state.doublesCount += 1;
      if (state.doublesCount >= 3) {
        player.position = PRISON_TILE;
        player.inPrison = true;
        player.prisonTurns = 0;
        state.doublesCount = 0;
        state.rolledDouble = false;
        state.turnPhase = "end";
        state.lastEvent = "bad";
        state.logs = addLog(
          state.logs,
          `🚓 ${player.name} đổ đôi 3 lần liên tiếp → VÀO TÙ!`,
          "bad"
        );
        return state;
      }
      state.rolledDouble = true;
    } else {
      state.rolledDouble = false;
    }
  }

  const oldPos = player.position;
  const newPos = (oldPos + sum) % 40;
  if (oldPos + sum >= 40) {
    player.money += START_BONUS;
    state.logs = addLog(
      state.logs,
      `⏩ ${player.name} qua ô Bắt đầu +${formatVNDFull(START_BONUS)}.`,
      "good"
    );
  }
  player.position = newPos;

  const map = getMap(state.mapId);
  state.logs = addLog(
    state.logs,
    `🎲 ${player.name} đổ [${d1} + ${d2} = ${sum}]${isDouble ? " (ĐÔI!)" : ""} → đến ${map.tiles[newPos].name}.`,
    "info"
  );

  return resolveLanding(state, sum);
}

export function buyCurrentTile(prev: GameState): GameState {
  if (prev.turnPhase !== "action") return prev;
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[player.position];

  if (!tile.price || player.money < tile.price) return prev;
  if (state.properties[tile.id]?.ownerId) return prev;

  player.money -= tile.price;
  state.properties[tile.id] = { ownerId: player.id, houses: 0, mortgaged: false };
  state.turnPhase = "end";
  state.turnDeadline = nextDeadline();
  state.lastEvent = "buy";
  state.logs = addLog(
    state.logs,
    `🏠 ${player.name} đã mua ${tile.name} với giá ${formatVNDFull(tile.price)}.`,
    "good"
  );
  return state;
}

export function skipBuying(prev: GameState): GameState {
  if (prev.turnPhase !== "action") return prev;
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[player.position];
  state.turnDeadline = nextDeadline();

  if (state.rules.auction && tile.price) {
    state.turnPhase = "auction";
    state.auction = {
      tileId: tile.id,
      currentBid: 0,
      highestBidderId: null,
      passedPlayerIds: [],
    };
    state.lastEvent = "bid";
    state.logs = addLog(
      state.logs,
      `🔨 ${player.name} không mua ${tile.name} → MỞ ĐẤU GIÁ cho cả phòng!`,
      "special"
    );
    return state;
  }

  state.turnPhase = "end";
  state.logs = addLog(
    state.logs,
    `⏭️ ${player.name} bỏ qua không mua ${tile.name}.`,
    "info"
  );
  return state;
}

// ==================== ĐẤU GIÁ (AUCTION) ====================

function checkAuctionFinish(state: GameState): GameState {
  if (!state.auction) return state;
  const map = getMap(state.mapId);
  const tile = map.tiles[state.auction.tileId];
  const alivePlayers = state.players.filter((p) => !p.bankrupt);
  const remaining = alivePlayers.filter(
    (p) => !state.auction!.passedPlayerIds.includes(p.id)
  );

  if (
    remaining.length === 1 &&
    state.auction.highestBidderId === remaining[0].id
  ) {
    const winner = remaining[0];
    winner.money -= state.auction.currentBid;
    state.properties[tile.id] = {
      ownerId: winner.id,
      houses: 0,
      mortgaged: false,
    };
    state.logs = addLog(
      state.logs,
      `🔨 ${winner.name} thắng đấu giá ${tile.name} với giá ${formatVNDFull(state.auction.currentBid)}!`,
      "good"
    );
    state.auction = null;
    state.turnPhase = "end";
    state.turnDeadline = nextDeadline();
    state.lastEvent = "buy";
    return state;
  }

  if (remaining.length === 0) {
    if (state.auction.highestBidderId) {
      const winner = state.players.find(
        (p) => p.id === state.auction!.highestBidderId
      );
      if (winner) {
        winner.money -= state.auction.currentBid;
        state.properties[tile.id] = {
          ownerId: winner.id,
          houses: 0,
          mortgaged: false,
        };
        state.logs = addLog(
          state.logs,
          `🔨 ${winner.name} thắng đấu giá ${tile.name} với giá ${formatVNDFull(state.auction.currentBid)}!`,
          "good"
        );
        state.lastEvent = "buy";
      }
    } else {
      state.logs = addLog(
        state.logs,
        `🔨 Đấu giá ${tile.name} kết thúc: không có ai mua.`,
        "info"
      );
    }
    state.auction = null;
    state.turnPhase = "end";
    state.turnDeadline = nextDeadline();
  }

  return state;
}

export function placeAuctionBid(
  prev: GameState,
  playerId: string,
  increment: number
): GameState {
  if (prev.turnPhase !== "auction" || !prev.auction || increment <= 0)
    return prev;
  const state = cloneState(prev);
  const player = state.players.find((p) => p.id === playerId && !p.bankrupt);
  if (!player) return prev;
  if (state.auction!.passedPlayerIds.includes(playerId)) return prev;

  const nextBid = state.auction!.currentBid + increment;
  if (player.money < nextBid) return prev;

  state.auction!.currentBid = nextBid;
  state.auction!.highestBidderId = playerId;
  state.turnDeadline = nextDeadline();
  state.lastEvent = "bid";
  state.logs = addLog(
    state.logs,
    `🔨 ${player.name} trả giá ${formatVNDFull(nextBid)} cho ${getMap(state.mapId).tiles[state.auction!.tileId].name}.`,
    "info"
  );
  return checkAuctionFinish(state);
}

export function passAuction(prev: GameState, playerId: string): GameState {
  if (prev.turnPhase !== "auction" || !prev.auction) return prev;
  const state = cloneState(prev);
  const player = state.players.find((p) => p.id === playerId && !p.bankrupt);
  if (!player) return prev;
  if (state.auction!.passedPlayerIds.includes(playerId)) return prev;
  if (state.auction!.highestBidderId === playerId) return prev;

  state.auction!.passedPlayerIds.push(playerId);
  state.logs = addLog(
    state.logs,
    `🏳️ ${player.name} rút khỏi phiên đấu giá.`,
    "info"
  );
  return checkAuctionFinish(state);
}

// ==================== GIAO DỊCH (TRADE) ====================

export function createTradeOffer(
  prev: GameState,
  fromPlayerId: string,
  toPlayerId: string,
  offerMoney: number,
  requestMoney: number,
  offerTileIds: number[],
  requestTileIds: number[]
): GameState {
  if (fromPlayerId === toPlayerId) return prev;
  const cleanOfferMoney = Math.max(0, Math.floor(offerMoney));
  const cleanReqMoney = Math.max(0, Math.floor(requestMoney));

  if (
    cleanOfferMoney === 0 &&
    cleanReqMoney === 0 &&
    offerTileIds.length === 0 &&
    requestTileIds.length === 0
  ) {
    return prev;
  }

  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const fromPlayer = state.players.find(
    (p) => p.id === fromPlayerId && !p.bankrupt
  );
  const toPlayer = state.players.find(
    (p) => p.id === toPlayerId && !p.bankrupt
  );
  if (!fromPlayer || !toPlayer) return prev;
  if (fromPlayer.money < cleanOfferMoney || toPlayer.money < cleanReqMoney)
    return prev;

  for (const tid of offerTileIds) {
    if (state.properties[tid]?.ownerId !== fromPlayer.id) return prev;
    if (groupHasAnyHouses(map, state.properties, map.tiles[tid]?.group))
      return prev;
  }
  for (const tid of requestTileIds) {
    if (state.properties[tid]?.ownerId !== toPlayer.id) return prev;
    if (groupHasAnyHouses(map, state.properties, map.tiles[tid]?.group))
      return prev;
  }

  const trade: TradeOffer = {
    id: `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    fromPlayerId,
    toPlayerId,
    offerMoney: cleanOfferMoney,
    requestMoney: cleanReqMoney,
    offerTileIds: [...offerTileIds],
    requestTileIds: [...requestTileIds],
    createdAt: Date.now(),
  };

  state.trades = [trade, ...(state.trades || [])];
  state.lastEvent = "trade";
  state.logs = addLog(
    state.logs,
    `🤝 ${fromPlayer.name} gửi đề nghị giao dịch cho ${toPlayer.name}.`,
    "special"
  );
  return state;
}

export function acceptTradeOffer(
  prev: GameState,
  tradeId: string,
  actorId: string
): GameState {
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const idx = (state.trades || []).findIndex((t) => t.id === tradeId);
  if (idx === -1) return prev;

  const trade = state.trades[idx];
  if (trade.toPlayerId !== actorId) return prev;

  const fromP = state.players.find(
    (p) => p.id === trade.fromPlayerId && !p.bankrupt
  );
  const toP = state.players.find(
    (p) => p.id === trade.toPlayerId && !p.bankrupt
  );
  if (!fromP || !toP) return prev;

  if (fromP.money < trade.offerMoney || toP.money < trade.requestMoney)
    return prev;
  for (const tid of trade.offerTileIds) {
    if (state.properties[tid]?.ownerId !== fromP.id) return prev;
    if (groupHasAnyHouses(map, state.properties, map.tiles[tid]?.group))
      return prev;
  }
  for (const tid of trade.requestTileIds) {
    if (state.properties[tid]?.ownerId !== toP.id) return prev;
    if (groupHasAnyHouses(map, state.properties, map.tiles[tid]?.group))
      return prev;
  }

  fromP.money = fromP.money - trade.offerMoney + trade.requestMoney;
  toP.money = toP.money - trade.requestMoney + trade.offerMoney;

  const movedTiles = new Set<number>([
    ...trade.offerTileIds,
    ...trade.requestTileIds,
  ]);
  for (const tid of trade.offerTileIds) {
    state.properties[tid].ownerId = toP.id;
  }
  for (const tid of trade.requestTileIds) {
    state.properties[tid].ownerId = fromP.id;
  }

  state.trades = state.trades.filter(
    (t) =>
      t.id !== tradeId &&
      !t.offerTileIds.some((id) => movedTiles.has(id)) &&
      !t.requestTileIds.some((id) => movedTiles.has(id))
  );

  state.lastEvent = "buy";
  state.logs = addLog(
    state.logs,
    `✅ ${toP.name} đã CHẤP NHẬN giao dịch với ${fromP.name}!`,
    "good"
  );
  return state;
}

export function declineTradeOffer(
  prev: GameState,
  tradeId: string,
  actorId: string
): GameState {
  const state = cloneState(prev);
  const idx = (state.trades || []).findIndex((t) => t.id === tradeId);
  if (idx === -1) return prev;

  const trade = state.trades[idx];
  if (trade.toPlayerId !== actorId && trade.fromPlayerId !== actorId) return prev;

  const fromP = state.players.find((p) => p.id === trade.fromPlayerId);
  const toP = state.players.find((p) => p.id === trade.toPlayerId);
  state.trades.splice(idx, 1);

  if (actorId === trade.fromPlayerId) {
    state.logs = addLog(
      state.logs,
      `❌ ${fromP?.name} đã hủy đề nghị giao dịch.`,
      "info"
    );
  } else {
    state.logs = addLog(
      state.logs,
      `❌ ${toP?.name} từ chối giao dịch của ${fromP?.name}.`,
      "bad"
    );
  }
  return state;
}

// ==================== XÂY NHÀ / CẦM CỐ / KẾT THÚC LƯỢT ====================

export function buildHouse(prev: GameState, tileId: number): GameState {
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[tileId];
  const prop = state.properties[tileId];

  if (!tile || tile.type !== "property" || !tile.houseCost || !prop) return prev;
  if (prop.ownerId !== player.id || prop.mortgaged || prop.houses >= 5)
    return prev;
  if (!ownsFullGroup(map, state.properties, player.id, tile.group)) return prev;
  if (player.money < tile.houseCost) return prev;

  const groupTiles = map.tiles.filter((t) => t.group === tile.group);
  if (groupTiles.some((t) => state.properties[t.id]?.mortgaged)) return prev;

  if (state.rules.evenBuild) {
    const minHouses = Math.min(
      ...groupTiles.map((t) => state.properties[t.id]?.houses || 0)
    );
    if (prop.houses > minHouses) return prev;
  }

  player.money -= tile.houseCost;
  prop.houses += 1;
  state.lastEvent = "build";
  state.logs = addLog(
    state.logs,
    `🏗️ ${player.name} xây ${prop.houses === 5 ? "Khách sạn 🏨" : `Nhà cấp ${prop.houses}`} tại ${tile.name} (-${formatVNDFull(tile.houseCost)}).`,
    "good"
  );
  return state;
}

export function sellHouse(prev: GameState, tileId: number): GameState {
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[tileId];
  const prop = state.properties[tileId];

  if (!tile || tile.type !== "property" || !tile.houseCost || !prop) return prev;
  if (prop.ownerId !== player.id || prop.houses <= 0) return prev;

  if (state.rules.evenBuild) {
    const groupTiles = map.tiles.filter((t) => t.group === tile.group);
    const maxHouses = Math.max(
      ...groupTiles.map((t) => state.properties[t.id]?.houses || 0)
    );
    if (prop.houses < maxHouses) return prev;
  }

  const refund = Math.floor(tile.houseCost * 0.5);
  player.money += refund;
  prop.houses -= 1;
  state.lastEvent = "coin";
  state.logs = addLog(
    state.logs,
    `🔨 ${player.name} bán 1 nhà tại ${tile.name} thu về +${formatVNDFull(refund)}.`,
    "info"
  );
  return state;
}

export function toggleMortgage(prev: GameState, tileId: number): GameState {
  if (!prev.rules.mortgage) return prev;
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[tileId];
  const prop = state.properties[tileId];

  if (!tile?.price || !prop || prop.ownerId !== player.id) return prev;
  if (prop.houses > 0) return prev;
  if (groupHasAnyHouses(map, state.properties, tile.group)) return prev;

  if (!prop.mortgaged) {
    const gain = Math.floor(tile.price * 0.5);
    prop.mortgaged = true;
    player.money += gain;
    state.lastEvent = "coin";
    state.logs = addLog(
      state.logs,
      `🔒 ${player.name} cầm cố ${tile.name} lấy +${formatVNDFull(gain)}.`,
      "info"
    );
  } else {
    const cost = Math.floor(tile.price * 0.55);
    if (player.money < cost) return prev;
    prop.mortgaged = false;
    player.money -= cost;
    state.lastEvent = "buy";
    state.logs = addLog(
      state.logs,
      `🔓 ${player.name} chuộc lại ${tile.name} với giá -${formatVNDFull(cost)}.`,
      "good"
    );
  }
  return state;
}

export function endTurn(prev: GameState): GameState {
  if (prev.turnPhase !== "end") return prev;
  const state = cloneState(prev);
  const current = state.players[state.currentPlayerIndex];

  if (current.money < 0) return prev;

  state.activeCard = null;
  state.lastEvent = null;
  state.turnDeadline = nextDeadline();

  if (state.rolledDouble && !current.inPrison) {
    state.rolledDouble = false;
    state.turnPhase = "roll";
    state.logs = addLog(
      state.logs,
      `✨ ${current.name} đổ đôi nên được tung xúc xắc tiếp!`,
      "special"
    );
    return state;
  }

  let nextIdx = state.currentPlayerIndex;
  for (let i = 0; i < state.players.length; i++) {
    nextIdx = (nextIdx + 1) % state.players.length;
    if (!state.players[nextIdx].bankrupt) break;
  }

  state.currentPlayerIndex = nextIdx;
  state.doublesCount = 0;
  state.rolledDouble = false;
  state.turnPhase = "roll";
  state.logs = addLog(
    state.logs,
    `➡️ Đến lượt của ${state.players[nextIdx].name}.`,
    "info"
  );
  return state;
}

export function declareBankruptcy(prev: GameState): GameState {
  const state = cloneState(prev);
  const player = state.players[state.currentPlayerIndex];
  player.bankrupt = true;
  player.money = 0;

  Object.keys(state.properties).forEach((k) => {
    const id = Number(k);
    if (state.properties[id].ownerId === player.id) {
      delete state.properties[id];
    }
  });

  state.trades = (state.trades || []).filter(
    (t) => t.fromPlayerId !== player.id && t.toPlayerId !== player.id
  );
  state.lastEvent = "bad";
  state.logs = addLog(
    state.logs,
    `💀 ${player.name} đã tuyên bố PHÁ SẢN!`,
    "bad"
  );

  const alive = state.players.filter((p) => !p.bankrupt);
  if (alive.length === 1) {
    state.phase = "finished";
    state.winnerId = alive[0].id;
    state.turnDeadline = null;
    state.lastEvent = "win";
    state.logs = addLog(
      state.logs,
      `🏆 CHÚC MỪNG ${alive[0].name} TRỞ THÀNH TỶ PHÚ!`,
      "special"
    );
    return state;
  }

  let nextIdx = state.currentPlayerIndex;
  for (let i = 0; i < state.players.length; i++) {
    nextIdx = (nextIdx + 1) % state.players.length;
    if (!state.players[nextIdx].bankrupt) break;
  }
  state.currentPlayerIndex = nextIdx;
  state.doublesCount = 0;
  state.rolledDouble = false;
  state.turnPhase = "roll";
  state.turnDeadline = nextDeadline();
  state.activeCard = null;
  state.auction = null;
  return state;
}

// ==================== XỬ LÝ HẾT GIỜ 3 PHÚT ====================

export function handleTurnTimeout(prev: GameState): GameState {
  if (prev.phase !== "playing" || !prev.turnDeadline) return prev;
  if (Date.now() < prev.turnDeadline) return prev;

  let state = cloneState(prev);
  state.activeCard = null;
  const player = state.players[state.currentPlayerIndex];

  if (state.turnPhase === "roll") {
    state.logs = addLog(
      state.logs,
      `⏰ Hết 3 phút chờ, hệ thống tự động tung xúc xắc cho ${player.name}.`,
      "info"
    );
    return rollDiceAndMove(state);
  }

  if (state.turnPhase === "action") {
    const map = getMap(state.mapId);
    const tile = map.tiles[player.position];
    state.turnPhase = "end";
    state.turnDeadline = nextDeadline();
    state.logs = addLog(
      state.logs,
      `⏰ Hết 3 phút suy nghĩ, tự động bỏ qua ${tile.name} và kết thúc lượt của ${player.name}.`,
      "bad"
    );
    return endTurn(state);
  }

  if (state.turnPhase === "auction" && state.auction) {
    const map = getMap(state.mapId);
    const tile = map.tiles[state.auction.tileId];
    if (state.auction.highestBidderId) {
      const winner = state.players.find(
        (p) => p.id === state.auction!.highestBidderId
      );
      if (winner && winner.money >= state.auction.currentBid) {
        winner.money -= state.auction.currentBid;
        state.properties[tile.id] = {
          ownerId: winner.id,
          houses: 0,
          mortgaged: false,
        };
        state.logs = addLog(
          state.logs,
          `⏰ Hết giờ đấu giá: ${winner.name} thắng ${tile.name} với giá ${formatVNDFull(state.auction.currentBid)}!`,
          "good"
        );
        state.lastEvent = "buy";
      }
    } else {
      state.logs = addLog(
        state.logs,
        `⏰ Hết giờ đấu giá ${tile.name}: không có ai mua.`,
        "info"
      );
    }
    state.auction = null;
    state.turnPhase = "end";
    state.turnDeadline = nextDeadline();
    return endTurn(state);
  }

  if (state.turnPhase === "end") {
    const ownedIds = Object.keys(state.properties)
      .map(Number)
      .filter((id) => state.properties[id].ownerId === player.id);

    // Nếu đang âm tiền thì tự động bán nhà / cầm cố cứu vãn trước khi phá sản
    let guard = 0;
    while (state.players[state.currentPlayerIndex].money < 0 && guard < 40) {
      guard++;
      let progressed = false;
      for (const id of ownedIds) {
        if (state.properties[id]?.houses > 0) {
          const next = sellHouse(state, id);
          if (next !== state) {
            state = next;
            progressed = true;
            break;
          }
        }
      }
      if (progressed) continue;

      if (state.rules.mortgage) {
        for (const id of ownedIds) {
          if (
            state.properties[id] &&
            !state.properties[id].mortgaged &&
            state.properties[id].houses === 0
          ) {
            const next = toggleMortgage(state, id);
            if (next !== state) {
              state = next;
              progressed = true;
              break;
            }
          }
        }
      }
      if (!progressed) break;
    }

    if (state.players[state.currentPlayerIndex].money < 0) {
      return declareBankruptcy(state);
    }

    state.logs = addLog(
      state.logs,
      `⏰ Hết 3 phút chờ, tự động kết thúc lượt của ${player.name}.`,
      "info"
    );
    return endTurn(state);
  }

  return prev;
}

// ==================== BOT AI ====================

export function stepBotActions(prev: GameState): GameState {
  if (prev.phase !== "playing") return prev;
  const map = getMap(prev.mapId);

  // 1. Bot xử lý đề nghị giao dịch gửi tới mình
  for (const trade of prev.trades || []) {
    const target = prev.players.find(
      (p) => p.id === trade.toPlayerId && p.isBot && !p.bankrupt
    );
    if (target) {
      const offerValue =
        trade.offerMoney +
        trade.offerTileIds.reduce((s, id) => s + (map.tiles[id]?.price || 0), 0);
      const requestValue =
        trade.requestMoney +
        trade.requestTileIds.reduce(
          (s, id) => s + (map.tiles[id]?.price || 0),
          0
        );

      const breaksBotMonopoly = trade.requestTileIds.some((id) =>
        ownsFullGroup(map, prev.properties, target.id, map.tiles[id]?.group)
      );
      const requiredMultiplier = breaksBotMonopoly ? 1.8 : 1.05;

      if (
        offerValue >= requestValue * requiredMultiplier &&
        target.money >= trade.requestMoney &&
        (requestValue > 0 || offerValue > 0)
      ) {
        const accepted = acceptTradeOffer(prev, trade.id, target.id);
        if (accepted !== prev) return accepted;
      }
      return declineTradeOffer(prev, trade.id, target.id);
    }
  }

  // 2. Bot tham gia Đấu giá
  if (prev.turnPhase === "auction" && prev.auction) {
    const tile = map.tiles[prev.auction.tileId];
    const basePrice = tile.price || 10_000_000;

    for (const p of prev.players) {
      if (!p.isBot || p.bankrupt) continue;
      if (prev.auction.passedPlayerIds.includes(p.id)) continue;
      if (prev.auction.highestBidderId === p.id) continue;

      let completesGroup = false;
      if (tile.group) {
        const groupTiles = map.tiles.filter((t) => t.group === tile.group);
        const ownedInGroup = groupTiles.filter(
          (t) => prev.properties[t.id]?.ownerId === p.id
        ).length;
        completesGroup = ownedInGroup === groupTiles.length - 1;
      }

      const maxWilling = Math.floor(basePrice * (completesGroup ? 1.35 : 1.15));
      const step = prev.auction.currentBid === 0 ? 1_000_000 : 2_000_000;

      if (
        prev.auction.currentBid + step <= maxWilling &&
        p.money >= prev.auction.currentBid + step + 8_000_000
      ) {
        return placeAuctionBid(prev, p.id, step);
      }
      return passAuction(prev, p.id);
    }
    return prev;
  }

  // 3. Lượt đi thông thường của Bot
  const player = prev.players[prev.currentPlayerIndex];
  if (!player || !player.isBot || player.bankrupt) return prev;

  if (prev.activeCard) return { ...prev, activeCard: null };

  if (prev.turnPhase === "roll") {
    if (player.inPrison && player.money >= 25_000_000) return payJailFine(prev);
    return rollDiceAndMove(prev);
  }

  if (prev.turnPhase === "action") {
    const tile = map.tiles[player.position];
    if (tile.price && player.money >= tile.price + 8_000_000) {
      return buyCurrentTile(prev);
    }
    return skipBuying(prev);
  }

  if (prev.turnPhase === "end") {
    const ownedIds = Object.keys(prev.properties)
      .map(Number)
      .filter((id) => prev.properties[id].ownerId === player.id);

    if (player.money < 0) {
      for (const id of ownedIds) {
        if (prev.properties[id].houses > 0) {
          const next = sellHouse(prev, id);
          if (next !== prev) return next;
        }
      }
      if (prev.rules.mortgage) {
        for (const id of ownedIds) {
          if (
            !prev.properties[id].mortgaged &&
            prev.properties[id].houses === 0
          ) {
            const next = toggleMortgage(prev, id);
            if (next !== prev) return next;
          }
        }
      }
      return declareBankruptcy(prev);
    }

    if (player.money > 45_000_000) {
      for (const id of ownedIds) {
        const next = buildHouse(prev, id);
        if (next !== prev) return next;
      }
    }

    return endTurn(prev);
  }

  return prev;
}
