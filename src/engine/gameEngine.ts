import { MAPS } from "@/data/maps";
import { CHANCE_CARDS, TREASURE_CARDS } from "@/data/cards";
import { formatVNDFull } from "@/lib/format";
import { Card, GameMap, GameRules, GameState, LogEntry, Player, PropertyState, Tile } from "@/types/game";

const START_BONUS = 20_000_000;
const JAIL_FINE = 5_000_000;
const PRISON_TILE = 10;

export const PLAYER_COLORS = [
  "#ef4444", // Đỏ
  "#3b82f6", // Xanh dương
  "#22c55e", // Xanh lá
  "#eab308", // Vàng
  "#ec4899", // Hồng
  "#a855f7", // Tím
];

function getMap(mapId: string): GameMap {
  return MAPS.find((m) => m.id === mapId) || MAPS[0];
}

function addLog(logs: LogEntry[], text: string, tone: LogEntry["tone"] = "info"): LogEntry[] {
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
    vacationPot: 0,
    activeCard: null,
    logs: addLog([], `Ván đấu bắt đầu! Lượt của ${players[0].name}.`, "special"),
    winnerId: null,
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
  return groupTiles.every((t) => properties[t.id]?.ownerId === ownerId);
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
      (t) => t.type === "airport" && state.properties[t.id]?.ownerId === ownerId && !state.properties[t.id]?.mortgaged
    ).length;
    const table = [0, 2_500_000, 5_000_000, 10_000_000, 20_000_000];
    return table[Math.min(ownedAirports, 4)];
  }

  if (tile.type === "utility") {
    const ownedUtilities = map.tiles.filter(
      (t) => t.type === "utility" && state.properties[t.id]?.ownerId === ownerId && !state.properties[t.id]?.mortgaged
    ).length;
    return ownedUtilities >= 2 ? diceSum * 1_000_000 : diceSum * 400_000;
  }

  if (tile.type === "property" && tile.rent) {
    const houses = prop.houses;
    if (houses === 0 && state.rules.x2FullSet && ownsFullGroup(map, state.properties, ownerId, tile.group)) {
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
    state.logs = addLog(state.logs, `🚓 ${player.name} bị bắt vào NHÀ TÙ!`, "bad");
    return state;
  }

  if (tile.type === "vacation") {
    if (state.rules.vacationCash && state.vacationPot > 0) {
      player.money += state.vacationPot;
      state.logs = addLog(
        state.logs,
        `🏝️ ${player.name} trúng hũ Nghỉ dưỡng +${formatVNDFull(state.vacationPot)}!`,
        "good"
      );
      state.vacationPot = 0;
    } else {
      state.logs = addLog(state.logs, `🏝️ ${player.name} đang thư giãn tại ô Nghỉ dưỡng.`, "info");
    }
    state.turnPhase = "end";
    return state;
  }

  if (tile.type === "tax") {
    const fee = tile.taxAmount || 10_000_000;
    player.money -= fee;
    if (state.rules.vacationCash) state.vacationPot += fee;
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
    const card: Card = deck[Math.floor(Math.random() * deck.length)];
    state.activeCard = card;
    state.logs = addLog(
      state.logs,
      `${tile.type === "chance" ? "❓ Cơ Hội" : "🧰 Khí Vận"}: ${player.name} rút thẻ "${card.title}".`,
      "special"
    );
    return applyCardEffect(state, card, diceSum);
  }

  // Đất, Sân bay, Điện/Nước
  if (tile.type === "property" || tile.type === "airport" || tile.type === "utility") {
    const prop = state.properties[tile.id];
    if (!prop || !prop.ownerId) {
      state.turnPhase = "action"; // Chờ mua hoặc bỏ qua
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
      state.logs = addLog(
        state.logs,
        `💰 ${player.name} trả tiền thuê ${tile.name} cho ${owner.name}: ${formatVNDFull(rent)}.`,
        "bad"
      );
    } else if (prop.mortgaged) {
      state.logs = addLog(state.logs, `🔒 ${tile.name} đang bị cầm cố nên không thu tiền thuê.`, "info");
    } else if (owner?.inPrison && state.rules.noRentInPrison) {
      state.logs = addLog(state.logs, `⛓️ ${owner.name} đang ở tù nên không được thu tiền thuê.`, "info");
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

  if (ef.type === "money") {
    player.money += ef.amount;
    if (ef.amount < 0 && state.rules.vacationCash) {
      state.vacationPot += Math.abs(ef.amount);
    }
    state.turnPhase = "end";
    return state;
  }

  if (ef.type === "go_to_prison") {
    player.position = PRISON_TILE;
    player.inPrison = true;
    player.prisonTurns = 0;
    state.rolledDouble = false;
    state.doublesCount = 0;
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
      state.logs = addLog(state.logs, `🔧 ${player.name} trả phí bảo trì ${formatVNDFull(fee)}.`, "bad");
    }
    state.turnPhase = "end";
    return state;
  }

  if (ef.type === "move_to") {
    if (ef.passStartBonus && ef.tileId <= player.position) {
      player.money += START_BONUS;
      state.logs = addLog(state.logs, `⏩ ${player.name} qua ô Bắt đầu +${formatVNDFull(START_BONUS)}.`, "good");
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
  if (!player.inPrison || state.turnPhase !== "roll" || player.money < JAIL_FINE) return prev;

  player.money -= JAIL_FINE;
  if (state.rules.vacationCash) state.vacationPot += JAIL_FINE;
  player.inPrison = false;
  player.prisonTurns = 0;
  state.logs = addLog(state.logs, `🔓 ${player.name} đóng bảo lãnh ${formatVNDFull(JAIL_FINE)} để ra tù.`, "info");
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

  // Đang ở tù
  if (player.inPrison) {
    if (isDouble) {
      player.inPrison = false;
      player.prisonTurns = 0;
      state.rolledDouble = false; // Ra tù bằng đổ đôi không được tung thêm
      state.logs = addLog(state.logs, `🎲 ${player.name} đổ đôi [${d1}-${d2}] và thoát tù!`, "good");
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
        state.logs = addLog(state.logs, `🚓 ${player.name} đổ đôi 3 lần liên tiếp → VÀO TÙ!`, "bad");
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
    state.logs = addLog(state.logs, `⏩ ${player.name} qua ô Bắt đầu +${formatVNDFull(START_BONUS)}.`, "good");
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
  state.turnPhase = "end";
  state.logs = addLog(state.logs, `⏭️ ${player.name} bỏ qua không mua ${map.tiles[player.position].name}.`, "info");
  return state;
}

export function buildHouse(prev: GameState, tileId: number): GameState {
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[tileId];
  const prop = state.properties[tileId];

  if (!tile || tile.type !== "property" || !tile.houseCost || !prop) return prev;
  if (prop.ownerId !== player.id || prop.mortgaged || prop.houses >= 5) return prev;
  if (!ownsFullGroup(map, state.properties, player.id, tile.group)) return prev;
  if (player.money < tile.houseCost) return prev;

  const groupTiles = map.tiles.filter((t) => t.group === tile.group);
  if (groupTiles.some((t) => state.properties[t.id]?.mortgaged)) return prev;

  if (state.rules.evenBuild) {
    const minHouses = Math.min(...groupTiles.map((t) => state.properties[t.id]?.houses || 0));
    if (prop.houses > minHouses) return prev;
  }

  player.money -= tile.houseCost;
  prop.houses += 1;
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
    const maxHouses = Math.max(...groupTiles.map((t) => state.properties[t.id]?.houses || 0));
    if (prop.houses < maxHouses) return prev;
  }

  const refund = Math.floor(tile.houseCost * 0.5);
  player.money += refund;
  prop.houses -= 1;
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
  if (prop.houses > 0) return prev; // Phải bán hết nhà trước khi cầm cố

  if (!prop.mortgaged) {
    const gain = Math.floor(tile.price * 0.5);
    prop.mortgaged = true;
    player.money += gain;
    state.logs = addLog(state.logs, `🔒 ${player.name} cầm cố ${tile.name} lấy +${formatVNDFull(gain)}.`, "info");
  } else {
    const cost = Math.floor(tile.price * 0.55);
    if (player.money < cost) return prev;
    prop.mortgaged = false;
    player.money -= cost;
    state.logs = addLog(state.logs, `🔓 ${player.name} chuộc lại ${tile.name} với giá -${formatVNDFull(cost)}.`, "good");
  }
  return state;
}

export function endTurn(prev: GameState): GameState {
  if (prev.turnPhase !== "end") return prev;
  const state = cloneState(prev);
  const current = state.players[state.currentPlayerIndex];

  if (current.money < 0) return prev; // Đang âm tiền: phải bán nhà/cầm cố hoặc phá sản

  state.activeCard = null;

  // Đổ đôi được tung tiếp
  if (state.rolledDouble && !current.inPrison) {
    state.rolledDouble = false;
    state.turnPhase = "roll";
    state.logs = addLog(state.logs, `✨ ${current.name} đổ đôi nên được tung xúc xắc tiếp!`, "special");
    return state;
  }

  // Chuyển sang người chơi tiếp theo chưa phá sản
  let nextIdx = state.currentPlayerIndex;
  for (let i = 0; i < state.players.length; i++) {
    nextIdx = (nextIdx + 1) % state.players.length;
    if (!state.players[nextIdx].bankrupt) break;
  }

  state.currentPlayerIndex = nextIdx;
  state.doublesCount = 0;
  state.rolledDouble = false;
  state.turnPhase = "roll";
  state.logs = addLog(state.logs, `➡️ Đến lượt của ${state.players[nextIdx].name}.`, "info");
  return state;
}

export function declareBankruptcy(prev: GameState): GameState {
  const state = cloneState(prev);
  const player = state.players[state.currentPlayerIndex];
  player.bankrupt = true;
  player.money = 0;

  // Trả lại toàn bộ đất cho ngân hàng
  Object.keys(state.properties).forEach((k) => {
    const id = Number(k);
    if (state.properties[id].ownerId === player.id) {
      delete state.properties[id];
    }
  });

  state.logs = addLog(state.logs, `💀 ${player.name} đã tuyên bố PHÁ SẢN!`, "bad");

  const alive = state.players.filter((p) => !p.bankrupt);
  if (alive.length === 1) {
    state.phase = "finished";
    state.winnerId = alive[0].id;
    state.logs = addLog(state.logs, `🏆 CHÚC MỪNG ${alive[0].name} TRỞ THÀNH TỶ PHÚ!`, "special");
    return state;
  }

  // Chuyển lượt cho người tiếp theo
  let nextIdx = state.currentPlayerIndex;
  for (let i = 0; i < state.players.length; i++) {
    nextIdx = (nextIdx + 1) % state.players.length;
    if (!state.players[nextIdx].bankrupt) break;
  }
  state.currentPlayerIndex = nextIdx;
  state.doublesCount = 0;
  state.rolledDouble = false;
  state.turnPhase = "roll";
  state.activeCard = null;
  return state;
}
export function stepBotTurn(prev: GameState): GameState {
  if (prev.phase !== "playing") return prev;
  const player = prev.players[prev.currentPlayerIndex];
  if (!player || !player.isBot || player.bankrupt) return prev;

  // 1. Đóng thẻ Cơ Hội / Khí Vận nếu đang mở
  if (prev.activeCard) {
    return { ...prev, activeCard: null };
  }

  // 2. Pha tung xúc xắc
  if (prev.turnPhase === "roll") {
    if (player.inPrison && player.money >= 25_000_000) {
      return payJailFine(prev);
    }
    return rollDiceAndMove(prev);
  }

  // 3. Pha mua đất / bỏ qua
  if (prev.turnPhase === "action") {
    const map = getMap(prev.mapId);
    const tile = map.tiles[player.position];
    if (tile.price && player.money >= tile.price + 10_000_000) {
      return buyCurrentTile(prev);
    }
    return skipBuying(prev);
  }

  // 4. Pha kết thúc lượt (xử lý âm tiền hoặc xây nhà nếu dư dả)
  if (prev.turnPhase === "end") {
    const ownedIds = Object.keys(prev.properties)
      .map(Number)
      .filter((id) => prev.properties[id].ownerId === player.id);

    if (player.money < 0) {
      // Bán nhà trước
      for (const id of ownedIds) {
        if (prev.properties[id].houses > 0) {
          const next = sellHouse(prev, id);
          if (next !== prev) return next;
        }
      }
      // Cầm cố đất
      if (prev.rules.mortgage) {
        for (const id of ownedIds) {
          if (!prev.properties[id].mortgaged && prev.properties[id].houses === 0) {
            const next = toggleMortgage(prev, id);
            if (next !== prev) return next;
          }
        }
      }
      return declareBankruptcy(prev);
    }

    // Dư tiền (> 50 Triệu) thì thử xây 1 căn nhà
    if (player.money > 50_000_000) {
      for (const id of ownedIds) {
        const next = buildHouse(prev, id);
        if (next !== prev) return next;
      }
    }

    return endTurn(prev);
  }

  return prev;
}