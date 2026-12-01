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
  TaiXiuChoice,
  Tile,
  TradeOffer,
} from "@/types/game";

export const PASS_START_BONUS = 20_000_000; // Đi ngang qua ô Bắt đầu: +20 Triệu
export const EXACT_START_BONUS = 30_000_000; // Đáp dừng ĐÚNG tại ô Bắt đầu: +30 Triệu
export const JAIL_FINE = 5_000_000;
export const TAI_XIU_STAKE = 5_000_000;

export const TURN_LIMIT_MS = 3 * 60 * 1000;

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

// Tính gợi ý số tiền khởi điểm hợp lý theo độ lớn bản đồ & giá ô đất đắt nhất
export function getRecommendedStartingCash(map: GameMap): {
  recommended: number;
  recommendedTr: number;
  maxTileName: string;
  maxTilePrice: number;
  multiplierText: string;
} {
  let maxTile: Tile | null = null;
  let buyableCount = 0;
  for (const t of map.tiles) {
    if (t.price) {
      buyableCount++;
      if (!maxTile || t.price > (maxTile.price || 0)) {
        maxTile = t;
      }
    }
  }
  const maxPrice = maxTile?.price || 40_000_000;
  // Bản đồ 40 ô chuẩn gấp ~3.75 lần ô đắt nhất (VD: 40Tr -> 150Tr); bản đồ càng nhiều đất (44..60 ô) tăng hệ số lên ~4.2x..5.7x
  const factor = 3.75 + Math.max(0, buyableCount - 28) * 0.075;
  const rawTr = Math.round((maxPrice * factor) / 10_000_000) * 10;
  const recommendedTr = Math.max(100, rawTr);
  const recommended = recommendedTr * 1_000_000;
  const actualMult = (recommended / maxPrice).toFixed(1);

  return {
    recommended,
    recommendedTr,
    maxTileName: maxTile?.name || "Đô thị trung tâm",
    maxTilePrice: maxPrice,
    multiplierText: `gấp ~${actualMult} lần ô đắt nhất (${maxTile?.name || ""})`,
  };
}

function getMap(mapId: string): GameMap {
  return MAPS.find((m) => m.id === mapId) || MAPS[0];
}

function getPrisonTileId(map: GameMap): number {
  const found = map.tiles.find((t) => t.type === "prison");
  return found ? found.id : Math.floor(map.tiles.length / 4);
}

function addLog(
  logs: LogEntry[],
  text: string,
  tone: LogEntry["tone"] = "info",
  actor?: Pick<Player, "id" | "name" | "color"> | null,
  target?: Pick<Player, "name" | "color"> | null
): LogEntry[] {
  const entry: LogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text,
    tone,
    ...(actor
      ? {
          playerId: actor.id,
          playerName: actor.name,
          playerColor: actor.color,
        }
      : {}),
    ...(target
      ? {
          targetName: target.name,
          targetColor: target.color,
        }
      : {}),
  };
  return [entry, ...logs].slice(0, 90);
}

function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

function nextDeadline(): number {
  return Date.now() + TURN_LIMIT_MS;
}

function advanceToNextPlayer(state: GameState): GameState {
  state.activeCard = null;
  state.taiXiuDuel = null;
  state.doublesCount = 0;
  state.rolledDouble = false;
  state.pendingMove = null;
  state.turnDeadline = nextDeadline();

  const totalPlayers = state.players.length;
  let idx = state.currentPlayerIndex;
  let guard = 0;

  while (guard < totalPlayers * 3) {
    guard++;
    idx = (idx + 1) % totalPlayers;
    const candidate = state.players[idx];
    if (candidate.bankrupt) continue;

    if ((candidate.vacationTurns || 0) > 0) {
      candidate.vacationTurns = Math.max(0, (candidate.vacationTurns || 0) - 1);
      state.logs = addLog(
        state.logs,
        `đang nghỉ dưỡng nên mất 1 lượt — tự động nhường lượt sang người kế tiếp!`,
        "info",
        candidate
      );
      continue;
    }

    state.currentPlayerIndex = idx;
    state.turnPhase = "roll";
    return state;
  }

  for (let i = 0; i < totalPlayers; i++) {
    idx = (idx + 1) % totalPlayers;
    if (!state.players[idx].bankrupt) {
      state.currentPlayerIndex = idx;
      break;
    }
  }
  state.turnPhase = "roll";
  return state;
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
    jailFreeCards: 0,
    vacationTurns: 0,
    bankrupt: false,
    isBot: Boolean(cfg.isBot),
  }));

  if (rules.randomizeOrder) {
    players = [...players].sort(() => Math.random() - 0.5);
  }

  return {
    phase: "playing",
    mapId,
    rules: {
      ...rules,
      noRentInPrison: true,
      vacationCash: true,
    },
    players,
    currentPlayerIndex: 0,
    properties: {},
    dice: [1, 1],
    doublesCount: 0,
    rolledDouble: false,
    turnPhase: "roll",
    turnDeadline: nextDeadline(),
    vacationPot: 0,
    chanceIndex: 0,
    treasureIndex: 0,
    activeCard: null,
    auction: null,
    taiXiuDuel: null,
    trades: [],
    logs: addLog(
      [],
      `Ván đấu bắt đầu! Chúc các tỷ phú may mắn!`,
      "special",
      players[0]
    ),
    winnerId: null,
    lastEvent: "turn",
    lastMove: null,
    pendingMove: null,
    lastPurchased: null,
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
  if (owner?.inPrison) return 0;

  if (tile.type === "airport") {
    const ownedAirports = map.tiles.filter(
      (t) =>
        t.type === "airport" &&
        state.properties[t.id]?.ownerId === ownerId &&
        !state.properties[t.id]?.mortgaged
    ).length;
    const table = [
      0,
      2_500_000,
      5_000_000,
      10_000_000,
      20_000_000,
      30_000_000,
      40_000_000,
    ];
    return table[Math.min(ownedAirports, 6)];
  }

  if (tile.type === "utility") {
    const ownedUtilities = map.tiles.filter(
      (t) =>
        t.type === "utility" &&
        state.properties[t.id]?.ownerId === ownerId &&
        !state.properties[t.id]?.mortgaged
    ).length;
    const multipliers = [0, 400_000, 1_000_000, 1_800_000, 2_800_000];
    return diceSum * multipliers[Math.min(ownedUtilities, 4)];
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
  const prisonTileId = getPrisonTileId(map);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[player.position];
  state.turnDeadline = nextDeadline();

  if (tile.type === "start" || tile.type === "prison") {
    state.turnPhase = "end";
    return state;
  }

  if (tile.type === "go_to_prison") {
    player.position = prisonTileId;
    player.inPrison = true;
    player.prisonTurns = 0;
    state.rolledDouble = false;
    state.doublesCount = 0;
    state.turnPhase = "end";
    state.lastEvent = "jail";
    state.logs = addLog(
      state.logs,
      `bị bắt VÀO TÙ — "Bạn đã chạy quá nhanh nhưng phải chịu thôi...!"`,
      "bad",
      player
    );
    return state;
  }

  if (tile.type === "vacation") {
    if (state.vacationPot > 0) {
      const pot = state.vacationPot;
      player.money += pot;
      state.vacationPot = 0;
      state.lastEvent = "coin";
      state.logs = addLog(
        state.logs,
        `bước vào Trạm Nghỉ Dưỡng lấy trọn Hũ thưởng +${formatVNDFull(pot)}! (Nghỉ 1 lượt & tự chuyển lượt)`,
        "good",
        player
      );
    } else {
      state.lastEvent = "turn";
      state.logs = addLog(
        state.logs,
        `vào Trạm Nghỉ Dưỡng! (Hủy hành động, nghỉ 1 lượt & tự chuyển sang người kế tiếp)`,
        "info",
        player
      );
    }
    player.vacationTurns = 1;
    state.rolledDouble = false;
    state.doublesCount = 0;
    return advanceToNextPlayer(state);
  }

  if (tile.type === "tax") {
    let fee = 0;
    if (tile.taxPercent) {
      fee = Math.max(
        0,
        Math.round((Math.max(0, player.money) * tile.taxPercent) / 100)
      );
      player.money -= fee;
      state.vacationPot += fee;
      state.lastEvent = "rent";
      state.logs = addLog(
        state.logs,
        `nộp ${tile.name} (-${tile.taxPercent}% tài khoản = -${formatVNDFull(fee)}) → bỏ vào Hũ Nghỉ dưỡng`,
        "bad",
        player
      );
    } else {
      fee = tile.taxAmount || 10_000_000;
      player.money -= fee;
      state.vacationPot += fee;
      state.lastEvent = "rent";
      state.logs = addLog(
        state.logs,
        `nộp ${tile.name} -${formatVNDFull(fee)} → bỏ vào Hũ Nghỉ dưỡng`,
        "bad",
        player
      );
    }
    state.turnPhase = "end";
    return state;
  }

  // RÚT THẺ THEO ĐÚNG THỨ TỰ TUẦN TỰ (KHÍ VẬN & CƠ HỘI ĐỀU LẦN LƯỢT TỪ ĐẦU ĐẾN CUỐI BỘ!)
  if (tile.type === "chance" || tile.type === "treasure") {
    const isChance = tile.type === "chance";
    const deck = isChance ? CHANCE_CARDS : TREASURE_CARDS;
    const seqIdx = isChance
      ? state.chanceIndex || 0
      : state.treasureIndex || 0;
    const card: Card = structuredClone(deck[seqIdx % deck.length]);

    if (isChance) {
      state.chanceIndex = seqIdx + 1;
    } else {
      state.treasureIndex = seqIdx + 1;
    }

    state.activeCard = card;
    state.logs = addLog(
      state.logs,
      `rút ${isChance ? "Thẻ Cơ Hội" : "Rương Khí Vận"} #${(seqIdx % deck.length) + 1}: "${card.title}" — ${card.description}`,
      "special",
      player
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
    if (owner?.inPrison) {
      state.logs = addLog(
        state.logs,
        `đến ${tile.name} — miễn trả tiền thuê vì chủ đất đang ở trong tù`,
        "info",
        player,
        owner
      );
      state.turnPhase = "end";
      return state;
    }

    const rent = calculateRent(state, map, tile, prop.ownerId, diceSum);
    if (rent > 0 && owner) {
      player.money -= rent;
      owner.money += rent;
      state.lastEvent = "rent";
      state.logs = addLog(
        state.logs,
        `trả ${formatVNDFull(rent)} tiền thuê ${tile.name} cho`,
        "bad",
        player,
        owner
      );
    } else if (prop.mortgaged) {
      state.logs = addLog(
        state.logs,
        `đến ${tile.name} (đang cầm cố, miễn tiền thuê)`,
        "info",
        player
      );
    }
    state.turnPhase = "end";
    return state;
  }

  state.turnPhase = "end";
  return state;
}

function applyCardEffect(
  state: GameState,
  card: Card,
  _diceSum: number
): GameState {
  const map = getMap(state.mapId);
  const totalTiles = map.tiles.length;
  const prisonTileId = getPrisonTileId(map);
  const player = state.players[state.currentPlayerIndex];
  const ef = card.effect;
  state.turnDeadline = nextDeadline();

  // LÁ CƠ HỘI ĐẶC BIỆT: "TÀI XỈU NGAY!" — KÉO 1 ĐỐI THỦ VÀO LÃNH ĐỊA TỬ CHIẾN 1V1 (KIỂU ULTI ISO VALORANT)
  if (ef.type === "tai_xiu_duel") {
    const opponents = state.players.filter(
      (p) => !p.bankrupt && p.id !== player.id
    );
    if (opponents.length === 0) {
      state.turnPhase = "end";
      return state;
    }
    state.activeCard = null;
    state.turnPhase = "duel";
    state.lastEvent = "trade";
    const autoTarget = opponents.length === 1 ? opponents[0] : null;
    state.taiXiuDuel = {
      id: `duel_${Date.now().toString(36)}`,
      dealerId: player.id,
      targetId: autoTarget ? autoTarget.id : null,
      stake: ef.stake || TAI_XIU_STAKE,
      stage: autoTarget ? "pick_choice" : "select_target",
      choice: null,
      dice: null,
      outcome: null,
      winnerId: null,
    };
    if (autoTarget) {
      state.logs = addLog(
        state.logs,
        `khai mở Lãnh Địa TÀI XỈU 1v1 — cưỡng chế kéo đối thủ vào sới cược ${formatVNDFull(ef.stake || TAI_XIU_STAKE)}:`,
        "special",
        player,
        autoTarget
      );
    }
    return state;
  }

  if (ef.type === "get_out_of_jail_free") {
    player.jailFreeCards = (player.jailFreeCards || 0) + 1;
    state.lastEvent = "coin";
    state.turnPhase = "end";
    return state;
  }

  if (ef.type === "money") {
    player.money += ef.amount;
    if (ef.amount < 0) {
      const bankFee = Math.abs(ef.amount);
      state.vacationPot += bankFee;
      state.logs = addLog(
        state.logs,
        `nộp ${formatVNDFull(bankFee)} cho Ngân hàng → bỏ vào Hũ Nghỉ dưỡng`,
        "bad",
        player
      );
    }
    state.lastEvent = ef.amount >= 0 ? "coin" : "bad";
    state.turnPhase = "end";
    return state;
  }

  if (ef.type === "go_to_prison") {
    player.position = prisonTileId;
    player.inPrison = true;
    player.prisonTurns = 0;
    state.rolledDouble = false;
    state.doublesCount = 0;
    state.lastEvent = "jail";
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
      state.vacationPot += fee;
      state.lastEvent = "rent";
      state.logs = addLog(
        state.logs,
        `trả phí bảo trì nhà đất -${formatVNDFull(fee)} → bỏ vào Hũ Nghỉ dưỡng`,
        "bad",
        player
      );
    }
    state.turnPhase = "end";
    return state;
  }

  if (ef.type === "move_to") {
    const targetTileId =
      ef.tileId < 0 || ef.tileId >= totalTiles ? totalTiles - 1 : ef.tileId;
    const oldPos = player.position;
    const rawSteps = (targetTileId - oldPos + totalTiles) % totalTiles;
    const animSteps = Math.max(1, Math.min(rawSteps, 14));

    state.turnPhase = "moving";
    state.pendingMove = {
      from: oldPos,
      to: targetTileId,
      steps: rawSteps,
      d1: state.dice?.[0] || 1,
      d2: state.dice?.[1] || 1,
      isDouble: false,
      isCardMove: true,
      passStartBonus: Boolean(ef.passStartBonus),
    };
    state.lastMove = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      playerId: player.id,
      from: oldPos,
      to: targetTileId,
      steps: animSteps,
    };
    return state;
  }

  if (ef.type === "move_relative") {
    const oldPos = player.position;
    const newPos = (oldPos + ef.steps + totalTiles) % totalTiles;
    state.turnPhase = "moving";
    state.pendingMove = {
      from: oldPos,
      to: newPos,
      steps: ef.steps,
      d1: state.dice?.[0] || 1,
      d2: state.dice?.[1] || 1,
      isDouble: false,
      isCardMove: true,
      passStartBonus: false,
    };
    state.lastMove = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      playerId: player.id,
      from: oldPos,
      to: newPos,
      steps: ef.steps,
    };
    return state;
  }

  state.turnPhase = "end";
  return state;
}

// ==================== LÃNH ĐỊA TỬ CHIẾN TÀI XỈU 1V1 (KIỂU ULTI ISO VALORANT) ====================

export function selectTaiXiuTarget(
  prev: GameState,
  actorId: string,
  targetId: string
): GameState {
  if (
    prev.phase !== "playing" ||
    prev.turnPhase !== "duel" ||
    !prev.taiXiuDuel ||
    prev.taiXiuDuel.stage !== "select_target"
  ) {
    return prev;
  }
  if (prev.taiXiuDuel.dealerId !== actorId || actorId === targetId) return prev;

  const state = cloneState(prev);
  const dealer = state.players.find((p) => p.id === actorId && !p.bankrupt);
  const target = state.players.find((p) => p.id === targetId && !p.bankrupt);
  if (!dealer || !target || !state.taiXiuDuel) return prev;

  state.taiXiuDuel.targetId = target.id;
  state.taiXiuDuel.stage = "pick_choice";
  state.turnDeadline = nextDeadline();
  state.lastEvent = "jail";
  state.logs = addLog(
    state.logs,
    `tung Lãnh Địa TÀI XỈU 1v1 — cưỡng chế kéo đối thủ vào sới cược ${formatVNDFull(state.taiXiuDuel.stake)}:`,
    "special",
    dealer,
    target
  );
  return state;
}

function choiceLabelVN(c: TaiXiuChoice): string {
  if (c === "tai") return "TÀI (11–17)";
  if (c === "xiu") return "XỈU (4–10)";
  return "BÃO (Bộ ba)";
}

export function submitTaiXiuChoice(
  prev: GameState,
  actorId: string,
  choice: TaiXiuChoice
): GameState {
  if (
    prev.phase !== "playing" ||
    prev.turnPhase !== "duel" ||
    !prev.taiXiuDuel ||
    prev.taiXiuDuel.stage !== "pick_choice"
  ) {
    return prev;
  }
  if (prev.taiXiuDuel.targetId !== actorId) return prev;

  const state = cloneState(prev);
  const duel = state.taiXiuDuel!;
  const dealer = state.players.find((p) => p.id === duel.dealerId);
  const target = state.players.find((p) => p.id === duel.targetId);
  if (!dealer || !target) return prev;

  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const d3 = Math.floor(Math.random() * 6) + 1;
  const sum = d1 + d2 + d3;
  const isBao = d1 === d2 && d2 === d3;
  const outcome: TaiXiuChoice = isBao ? "bao" : sum >= 11 ? "tai" : "xiu";

  const stake = duel.stake || TAI_XIU_STAKE;
  const targetWon = choice === outcome;

  if (targetWon) {
    // Người bị cưỡng chế đoán đúng -> thắng +5 Tr từ Nhà Cái!
    dealer.money -= stake;
    target.money += stake;
    duel.winnerId = target.id;
    state.lastEvent = "win";
    state.logs = addLog(
      state.logs,
      `chọn ${choiceLabelVN(choice)} → mở 3 xúc xắc [${d1}-${d2}-${d3} = ${sum} • ${choiceLabelVN(outcome)}]: ĐOÁN ĐÚNG! Thắng +${formatVNDFull(stake)} từ Nhà Cái`,
      "good",
      target,
      dealer
    );
  } else {
    // Ra Bão (khi chọn Tài/Xỉu) hoặc ra ngược lựa chọn -> Nhà Cái ăn +5 Tr!
    target.money -= stake;
    dealer.money += stake;
    duel.winnerId = dealer.id;
    state.lastEvent = "rent";
    state.logs = addLog(
      state.logs,
      `(Nhà Cái) thắng sới Tài Xỉu [${d1}-${d2}-${d3} = ${sum} • ${choiceLabelVN(outcome)}] khi đối thủ chọn ${choiceLabelVN(choice)} — thu +${formatVNDFull(stake)} từ`,
      "good",
      dealer,
      target
    );
  }

  duel.choice = choice;
  duel.dice = [d1, d2, d3];
  duel.outcome = outcome;
  duel.stage = "revealed";
  state.turnDeadline = nextDeadline();
  return state;
}

export function closeTaiXiuDuel(prev: GameState): GameState {
  if (prev.turnPhase !== "duel" || !prev.taiXiuDuel) return prev;
  const state = cloneState(prev);
  state.taiXiuDuel = null;
  state.turnPhase = "end";
  state.turnDeadline = nextDeadline();
  return state;
}

// ==================== RỜI PHÒNG GIỮA TRẬN SẠCH SẼ ====================

export function removePlayerFromMatch(
  prev: GameState,
  leavingPlayerId: string
): GameState {
  const state = cloneState(prev);
  const pIdx = state.players.findIndex((p) => p.id === leavingPlayerId);
  if (pIdx === -1) return prev;
  const player = state.players[pIdx];
  if (player.bankrupt) return prev;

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

  if (
    state.taiXiuDuel &&
    (state.taiXiuDuel.dealerId === player.id ||
      state.taiXiuDuel.targetId === player.id)
  ) {
    state.taiXiuDuel = null;
    if (state.turnPhase === "duel") state.turnPhase = "end";
  }

  state.logs = addLog(state.logs, `đã rời khỏi phòng chơi.`, "bad", player);

  const alive = state.players.filter((p) => !p.bankrupt);
  if (alive.length <= 1) {
    state.phase = "finished";
    state.winnerId = alive[0]?.id || null;
    state.turnDeadline = null;
    if (alive[0]) {
      state.logs = addLog(
        state.logs,
        `TRỞ THÀNH TỶ PHÚ CHIẾN THẮNG!`,
        "special",
        alive[0]
      );
    }
    return state;
  }

  if (state.currentPlayerIndex === pIdx) {
    state.auction = null;
    return advanceToNextPlayer(state);
  }
  return state;
}

// ==================== LUẬT NHÀ TÙ ====================

export function payJailFine(prev: GameState): GameState {
  const state = cloneState(prev);
  const player = state.players[state.currentPlayerIndex];
  if (
    !player.inPrison ||
    state.turnPhase !== "roll" ||
    player.money < JAIL_FINE
  )
    return prev;

  player.money -= JAIL_FINE;
  state.vacationPot += JAIL_FINE;
  player.inPrison = false;
  player.prisonTurns = 0;
  state.rolledDouble = false;
  state.doublesCount = 0;
  state.turnPhase = "end";
  state.lastEvent = "coin";
  state.turnDeadline = nextDeadline();
  state.logs = addLog(
    state.logs,
    `nộp ${formatVNDFull(JAIL_FINE)} để ra tù (tiền phạt bỏ vào Hũ Nghỉ dưỡng, lượt sau bắt đầu đi)`,
    "info",
    player
  );
  return state;
}

export function useJailFreeCard(prev: GameState): GameState {
  const state = cloneState(prev);
  const player = state.players[state.currentPlayerIndex];
  if (
    !player.inPrison ||
    state.turnPhase !== "roll" ||
    (player.jailFreeCards || 0) <= 0
  ) {
    return prev;
  }

  player.jailFreeCards = Math.max(0, (player.jailFreeCards || 0) - 1);
  player.inPrison = false;
  player.prisonTurns = 0;
  state.rolledDouble = false;
  state.doublesCount = 0;
  state.turnPhase = "end";
  state.lastEvent = "coin";
  state.turnDeadline = nextDeadline();
  state.logs = addLog(
    state.logs,
    `sử dụng Vé Ra Tù Miễn Phí để mở khóa khỏi Nhà Tù! (Lượt sau bắt đầu đi)`,
    "good",
    player
  );
  return state;
}

export function waitInPrison(prev: GameState): GameState {
  const state = cloneState(prev);
  const player = state.players[state.currentPlayerIndex];
  if (!player.inPrison || state.turnPhase !== "roll") return prev;

  state.activeCard = null;
  state.lastMove = null;
  state.rolledDouble = false;
  state.doublesCount = 0;
  state.turnDeadline = nextDeadline();

  player.prisonTurns += 1;
  if (player.prisonTurns >= 3) {
    player.inPrison = false;
    player.prisonTurns = 0;
    player.money -= JAIL_FINE;
    state.vacationPot += JAIL_FINE;
    state.turnPhase = "end";
    state.lastEvent = "rent";
    state.logs = addLog(
      state.logs,
      `đã hết 3 lượt tù — bắt buộc nộp ${formatVNDFull(JAIL_FINE)} vào Hũ Nghỉ dưỡng để ra tù!`,
      "bad",
      player
    );
    return state;
  }

  state.turnPhase = "end";
  state.lastEvent = "jail";
  state.logs = addLog(
    state.logs,
    `ngồi trong tù lượt ${player.prisonTurns}/3 (sau 3 lượt bắt buộc trả ${formatVNDFull(JAIL_FINE)})`,
    "info",
    player
  );
  return state;
}

// ==================== DI CHUYỂN 2 BƯỚC: ĐI XONG MỚI TÍNH TIỀN & GHI LỊCH SỬ ====================

function beginMovementWithDice(
  state: GameState,
  d1: number,
  d2: number
): GameState {
  const map = getMap(state.mapId);
  const totalTiles = map.tiles.length;
  const prisonTileId = getPrisonTileId(map);
  const player = state.players[state.currentPlayerIndex];
  const sum = d1 + d2;
  const isDouble = d1 === d2;

  state.dice = [d1, d2];
  state.lastEvent = isDouble ? "double" : "dice";
  state.turnDeadline = nextDeadline();

  if (isDouble) {
    state.doublesCount += 1;
    if (state.doublesCount >= 3) {
      player.position = prisonTileId;
      player.inPrison = true;
      player.prisonTurns = 0;
      state.doublesCount = 0;
      state.rolledDouble = false;
      state.turnPhase = "end";
      state.lastEvent = "jail";
      state.lastMove = null;
      state.pendingMove = null;
      state.logs = addLog(
        state.logs,
        `đổ đôi 3 lần liên tiếp [${d1}-${d2}] → bị bắt VÀO TÙ! ("Bạn đã chạy quá nhanh nhưng phải chịu thôi...!")`,
        "bad",
        player
      );
      return state;
    }
    state.rolledDouble = true;
  } else {
    state.rolledDouble = false;
  }

  const oldPos = player.position;
  const newPos = (oldPos + sum) % totalTiles;

  state.turnPhase = "moving";
  state.pendingMove = {
    from: oldPos,
    to: newPos,
    steps: sum,
    d1,
    d2,
    isDouble,
  };
  state.lastMove = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    playerId: player.id,
    from: oldPos,
    to: newPos,
    steps: sum,
  };

  return state;
}

export function completeMovement(prev: GameState): GameState {
  if (
    prev.phase !== "playing" ||
    prev.turnPhase !== "moving" ||
    !prev.pendingMove
  ) {
    return prev;
  }

  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const totalTiles = map.tiles.length;
  const player = state.players[state.currentPlayerIndex];
  const pm = state.pendingMove!;
  state.pendingMove = null;
  state.turnDeadline = nextDeadline();

  player.position = pm.to;

  if (!pm.isCardMove) {
    state.logs = addLog(
      state.logs,
      `đổ ${pm.d1} + ${pm.d2} = ${pm.steps}${pm.isDouble ? " (ĐÔI!)" : ""} → đến ${map.tiles[pm.to].name}`,
      "info",
      player
    );
  }

  if (pm.to === 0 && (!pm.isCardMove || pm.passStartBonus !== false)) {
    player.money += EXACT_START_BONUS;
    state.lastEvent = "pass_start";
    state.logs = addLog(
      state.logs,
      `đến đúng ô BẮT ĐẦU — nhận thưởng rực rỡ +${formatVNDFull(EXACT_START_BONUS)}!`,
      "good",
      player
    );
  } else if (
    (!pm.isCardMove && pm.from + pm.steps > totalTiles) ||
    (pm.isCardMove && pm.passStartBonus && pm.to < pm.from)
  ) {
    player.money += PASS_START_BONUS;
    state.lastEvent = "pass_start";
    state.logs = addLog(
      state.logs,
      `đi qua ô Bắt đầu nhận +${formatVNDFull(PASS_START_BONUS)}`,
      "good",
      player
    );
  }

  return resolveLanding(state, pm.d1 + pm.d2);
}

export function shakeBowlForRoll(prev: GameState): GameState {
  if (prev.phase !== "playing" || prev.turnPhase !== "roll") return prev;
  const current = prev.players[prev.currentPlayerIndex];
  if (current.inPrison) return waitInPrison(prev);

  const state = cloneState(prev);
  state.activeCard = null;
  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  state.dice = [d1, d2];
  state.turnPhase = "squeeze";
  state.turnDeadline = nextDeadline();
  state.lastEvent = "dice";
  return state;
}

export function revealBowlAndMove(prev: GameState): GameState {
  if (prev.phase !== "playing" || prev.turnPhase !== "squeeze") return prev;
  const state = cloneState(prev);
  const [d1, d2] = state.dice || [1, 1];
  return beginMovementWithDice(state, d1, d2);
}

export function rollDiceAndMove(prev: GameState): GameState {
  if (prev.phase !== "playing") return prev;
  if (prev.turnPhase === "squeeze") return revealBowlAndMove(prev);
  if (prev.turnPhase === "moving") return completeMovement(prev);
  if (prev.turnPhase !== "roll") return prev;

  const current = prev.players[prev.currentPlayerIndex];
  if (current.inPrison) return waitInPrison(prev);

  const state = cloneState(prev);
  state.activeCard = null;
  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  return beginMovementWithDice(state, d1, d2);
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
  state.lastPurchased = {
    id: `${Date.now()}-${tile.id}`,
    tileId: tile.id,
    playerId: player.id,
    playerName: player.name,
    color: player.color,
  };
  state.logs = addLog(
    state.logs,
    `đã mua ${tile.name} (${formatVNDFull(tile.price)})`,
    "good",
    player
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
      `bỏ qua ${tile.name} → Mở phiên ĐẤU GIÁ!`,
      "special",
      player
    );
    return state;
  }

  state.turnPhase = "end";
  if (player.money >= 0) {
    return endTurn(state);
  }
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
    state.lastPurchased = {
      id: `${Date.now()}-${tile.id}`,
      tileId: tile.id,
      playerId: winner.id,
      playerName: winner.name,
      color: winner.color,
    };
    state.logs = addLog(
      state.logs,
      `thắng đấu giá ${tile.name} (${formatVNDFull(state.auction.currentBid)})`,
      "good",
      winner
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
        state.lastPurchased = {
          id: `${Date.now()}-${tile.id}`,
          tileId: tile.id,
          playerId: winner.id,
          playerName: winner.name,
          color: winner.color,
        };
        state.logs = addLog(
          state.logs,
          `thắng đấu giá ${tile.name} (${formatVNDFull(state.auction.currentBid)})`,
          "good",
          winner
        );
        state.lastEvent = "buy";
      }
    } else {
      state.logs = addLog(
        state.logs,
        `Đấu giá ${tile.name} kết thúc: không có ai mua.`,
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
    `trả giá ${formatVNDFull(nextBid)} cho ${getMap(state.mapId).tiles[state.auction!.tileId].name}`,
    "info",
    player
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
  state.logs = addLog(state.logs, `rút khỏi phiên đấu giá`, "info", player);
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
    `gửi đề nghị giao dịch tới`,
    "special",
    fromPlayer,
    toPlayer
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
    `chấp nhận giao dịch với`,
    "good",
    toP,
    fromP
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
  if (trade.toPlayerId !== actorId && trade.fromPlayerId !== actorId)
    return prev;

  const fromP = state.players.find((p) => p.id === trade.fromPlayerId);
  const toP = state.players.find((p) => p.id === trade.toPlayerId);
  state.trades.splice(idx, 1);

  if (actorId === trade.fromPlayerId) {
    state.logs = addLog(
      state.logs,
      `đã hủy đề nghị giao dịch`,
      "info",
      fromP
    );
  } else {
    state.logs = addLog(
      state.logs,
      `từ chối giao dịch của`,
      "bad",
      toP,
      fromP
    );
  }
  return state;
}

// ==================== XÂY NHÀ / CẦM CỐ / KẾT THÚC LƯỢT ====================

export function buildHouse(prev: GameState, tileId: number): GameState {
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];

  if (
    (player.vacationTurns || 0) > 0 ||
    map.tiles[player.position]?.type === "vacation"
  ) {
    return prev;
  }

  const tile = map.tiles[tileId];
  const prop = state.properties[tileId];

  if (!tile || tile.type !== "property" || !tile.houseCost || !prop)
    return prev;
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
    `xây ${prop.houses === 5 ? "Khách sạn" : `Nhà cấp ${prop.houses}`} tại ${tile.name}`,
    "good",
    player
  );
  return state;
}

export function sellHouse(prev: GameState, tileId: number): GameState {
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[tileId];
  const prop = state.properties[tileId];

  if (!tile || tile.type !== "property" || !tile.houseCost || !prop)
    return prev;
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
    `bán 1 nhà tại ${tile.name} (+${formatVNDFull(refund)})`,
    "info",
    player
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
      `cầm cố ${tile.name} (+${formatVNDFull(gain)})`,
      "info",
      player
    );
  } else {
    const cost = Math.floor(tile.price * 0.55);
    if (player.money < cost) return prev;
    prop.mortgaged = false;
    player.money -= cost;
    state.lastEvent = "buy";
    state.logs = addLog(
      state.logs,
      `chuộc lại ${tile.name} (-${formatVNDFull(cost)})`,
      "good",
      player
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
  state.taiXiuDuel = null;
  state.turnDeadline = nextDeadline();

  if (state.rolledDouble && !current.inPrison && !(current.vacationTurns || 0)) {
    state.rolledDouble = false;
    state.turnPhase = "roll";
    state.lastEvent = "turn";
    state.logs = addLog(
      state.logs,
      `đổ đôi nên được tung xúc xắc tiếp!`,
      "special",
      current
    );
    return state;
  }

  state.lastEvent = "turn";
  return advanceToNextPlayer(state);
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
  state.taiXiuDuel = null;
  state.lastEvent = "bad";
  state.logs = addLog(state.logs, `đã tuyên bố PHÁ SẢN!`, "bad", player);

  const alive = state.players.filter((p) => !p.bankrupt);
  if (alive.length === 1) {
    state.phase = "finished";
    state.winnerId = alive[0].id;
    state.turnDeadline = null;
    state.lastEvent = "win";
    state.logs = addLog(
      state.logs,
      `TRỞ THÀNH TỶ PHÚ CHIẾN THẮNG!`,
      "special",
      alive[0]
    );
    return state;
  }

  state.auction = null;
  return advanceToNextPlayer(state);
}

// ==================== XỬ LÝ HẾT GIỜ 3 PHÚT ====================

export function handleTurnTimeout(prev: GameState): GameState {
  if (prev.phase !== "playing" || !prev.turnDeadline) return prev;
  if (Date.now() < prev.turnDeadline) return prev;

  let state = cloneState(prev);
  state.activeCard = null;
  const player = state.players[state.currentPlayerIndex];

  if (state.turnPhase === "duel" && state.taiXiuDuel) {
    if (state.taiXiuDuel.stage === "select_target") {
      const opp = state.players.find(
        (p) => !p.bankrupt && p.id !== state.taiXiuDuel!.dealerId
      );
      if (opp) {
        state = selectTaiXiuTarget(state, state.taiXiuDuel.dealerId, opp.id);
      }
    }
    if (state.taiXiuDuel?.stage === "pick_choice" && state.taiXiuDuel.targetId) {
      state = submitTaiXiuChoice(state, state.taiXiuDuel.targetId, "tai");
    }
    state = closeTaiXiuDuel(state);
    return player.money >= 0 ? endTurn(state) : state;
  }

  if (state.turnPhase === "moving") {
    return completeMovement(state);
  }

  if (state.turnPhase === "roll") {
    state.logs = addLog(
      state.logs,
      `hết 3 phút chờ, hệ thống tự xử lý lượt`,
      "info",
      player
    );
    const rolled = rollDiceAndMove(state);
    return rolled.turnPhase === "moving" ? completeMovement(rolled) : rolled;
  }

  if (state.turnPhase === "squeeze") {
    state.logs = addLog(
      state.logs,
      `hết 3 phút chờ nặn bát, hệ thống tự mở bát`,
      "info",
      player
    );
    const revealed = revealBowlAndMove(state);
    return revealed.turnPhase === "moving"
      ? completeMovement(revealed)
      : revealed;
  }

  if (state.turnPhase === "action") {
    const map = getMap(state.mapId);
    const tile = map.tiles[player.position];
    state.turnPhase = "end";
    state.turnDeadline = nextDeadline();
    state.logs = addLog(
      state.logs,
      `hết 3 phút chờ, tự bỏ qua ${tile.name}`,
      "bad",
      player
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
        state.lastPurchased = {
          id: `${Date.now()}-${tile.id}`,
          tileId: tile.id,
          playerId: winner.id,
          playerName: winner.name,
          color: winner.color,
        };
        state.logs = addLog(
          state.logs,
          `thắng đấu giá ${tile.name} (${formatVNDFull(state.auction.currentBid)})`,
          "good",
          winner
        );
        state.lastEvent = "buy";
      }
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

    let guard = 0;
    while (state.players[state.currentPlayerIndex].money < 0 && guard < 60) {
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

    return endTurn(state);
  }

  return prev;
}

// ==================== BOT AI ====================

export function stepBotActions(prev: GameState): GameState {
  if (prev.phase !== "playing") return prev;
  const map = getMap(prev.mapId);

  // Xử lý Lãnh Địa TÀI XỈU 1v1 khi Nhà Cái hoặc Người bị cưỡng chế là Bot!
  if (prev.turnPhase === "duel" && prev.taiXiuDuel) {
    const duel = prev.taiXiuDuel;
    const dealer = prev.players.find((p) => p.id === duel.dealerId);
    const target = duel.targetId
      ? prev.players.find((p) => p.id === duel.targetId)
      : null;

    if (duel.stage === "select_target" && dealer?.isBot) {
      const candidates = prev.players
        .filter((p) => !p.bankrupt && p.id !== dealer.id)
        .sort((a, b) => b.money - a.money);
      if (candidates[0]) {
        return selectTaiXiuTarget(prev, dealer.id, candidates[0].id);
      }
      return closeTaiXiuDuel(prev);
    }

    if (duel.stage === "pick_choice" && target?.isBot) {
      const roll = Math.random();
      const botPick: TaiXiuChoice =
        roll < 0.46 ? "tai" : roll < 0.92 ? "xiu" : "bao";
      return submitTaiXiuChoice(prev, target.id, botPick);
    }

    if (duel.stage === "revealed" && dealer?.isBot) {
      return closeTaiXiuDuel(prev);
    }

    return prev;
  }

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

  const player = prev.players[prev.currentPlayerIndex];
  if (!player || !player.isBot || player.bankrupt) return prev;

  if (prev.turnPhase === "moving") {
    return completeMovement(prev);
  }

  if (prev.activeCard) return { ...prev, activeCard: null };

  if (prev.turnPhase === "squeeze") {
    return revealBowlAndMove(prev);
  }

  if (prev.turnPhase === "roll") {
    if (player.inPrison) {
      if ((player.jailFreeCards || 0) > 0) return useJailFreeCard(prev);
      if (player.money >= 20_000_000) return payJailFine(prev);
      return waitInPrison(prev);
    }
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
