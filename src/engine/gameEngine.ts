import { MAPS } from "@/data/maps";
import { CHANCE_CARDS, TREASURE_CARDS } from "@/data/cards";
import { formatVNDFull, formatVNDShort } from "@/lib/format";
import { randInt, randUnit, rollDicePair, rollTrioDice } from "@/lib/mt19937_64";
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

// Gợi ý tiền khởi điểm trước khi bắt đầu = GẤP 1,5 LẦN GIÁ Ô ĐẤT CAO NHẤT CỦA MAP!
export function getRecommendedStartingCash(map: GameMap): {
  recommended: number;
  recommendedTr: number;
  maxTileName: string;
  maxTilePrice: number;
  multiplierText: string;
} {
  let maxTile: Tile | null = null;
  for (const t of map.tiles) {
    if (t.price && (!maxTile || t.price > (maxTile.price || 0))) {
      maxTile = t;
    }
  }
  const maxPrice = maxTile?.price || 40_000_000;
  const recommendedTr = Math.max(10, Math.round((maxPrice * 1.5) / 1_000_000));
  const recommended = recommendedTr * 1_000_000;

  return {
    recommended,
    recommendedTr,
    maxTileName: maxTile?.name || "Đô thị trung tâm",
    maxTilePrice: maxPrice,
    multiplierText: `gấp 1,5 lần ô đắt nhất (${maxTile?.name || ""}: ${formatVNDShort(maxPrice)})`,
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
  actor?: Pick<Player, "id" | "name" | "color" | "avatar"> | null,
  target?: Pick<Player, "name" | "color" | "avatar"> | null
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
          playerAvatar: actor.avatar || null,
        }
      : {}),
    ...(target
      ? {
          targetName: target.name,
          targetColor: target.color,
          targetAvatar: target.avatar || null,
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

// Kiểm tra xem người chơi có vừa hoàn thành ĐỦ BỘ MÀU (đặc biệt bộ 3 ô màu / full nhóm màu) không để phát hiệu ứng chúc mừng & soi sáng!
function recordNewlyCompletedSet(
  prevProperties: Record<number, PropertyState>,
  state: GameState,
  map: GameMap,
  owner: Player,
  candidateTileIds: number[]
): void {
  const checkedGroups = new Set<string>();
  for (const tid of candidateTileIds) {
    const tile = map.tiles[tid];
    if (!tile || tile.type !== "property" || !tile.group) continue;
    if (checkedGroups.has(tile.group)) continue;
    checkedGroups.add(tile.group);

    const groupTiles = map.tiles.filter(
      (t) => t.type === "property" && t.group === tile.group
    );
    if (groupTiles.length < 2) continue;

    const ownedBefore = groupTiles.every(
      (t) => prevProperties[t.id]?.ownerId === owner.id
    );
    const ownedNow = groupTiles.every(
      (t) => state.properties[t.id]?.ownerId === owner.id
    );

    if (!ownedBefore && ownedNow) {
      state.lastFullSet = {
        id: `full_${Date.now()}_${tile.group}`,
        playerId: owner.id,
        playerName: owner.name,
        playerColor: owner.color,
        playerAvatar: owner.avatar || null,
        group: tile.group,
        groupColor: tile.color || owner.color,
        tileIds: groupTiles.map((t) => t.id),
        tileNames: groupTiles.map((t) => t.name),
      };
      state.lastEvent = "win";
      state.logs = addLog(
        state.logs,
        `đã gom ĐỦ BỘ ĐẤT (${groupTiles.map((t) => t.name).join(" • ")})! Mở khóa Xây Nhà & x2 Tiền Thuê!`,
        "special",
        owner
      );
      break;
    }
  }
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
        `đang nghỉ dưỡng nên mất 1 lượt`,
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
  playerConfigs: {
    id?: string;
    name: string;
    color: string;
    avatar?: string | null;
    isBot?: boolean;
  }[]
): GameState {
  let players: Player[] = playerConfigs.map((cfg, idx) => ({
    id: cfg.id || `p-${idx + 1}`,
    name: cfg.name.trim() || `Người chơi ${idx + 1}`,
    color: cfg.color,
    avatar: cfg.avatar || null,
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
    // Fisher-Yates shuffle bằng bộ sinh mt19937_64 không thiên lệch
    players = [...players];
    for (let i = players.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [players[i], players[j]] = [players[j], players[i]];
    }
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
    paused: false,
    pausedBy: null,
    pauseVotes: [],
    pausedRemainingMs: null,
    pauseStartedAt: null,
    pausedAccumulatedMs: 0,
    startedAt: Date.now(),
    finishedAt: null,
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
    lastLanded: null,
    lastPurchased: null,
    lastFullSet: null,
    lastDefeat: null,
  };
}

export function getPauseVoteStats(state: GameState): {
  eligibleIds: string[];
  votes: string[];
  required: number;
  total: number;
} {
  const aliveHumans = state.players
    .filter((p) => !p.bankrupt && !p.isBot)
    .map((p) => p.id);
  const eligibleIds =
    aliveHumans.length > 0
      ? aliveHumans
      : state.players.filter((p) => !p.bankrupt).map((p) => p.id);
  const total = Math.max(1, eligibleIds.length);
  // Để tránh 1 người tự dừng khi có 2 người chơi thật mà chưa có đồng thuận thì:
  // Nếu chỉ có 1 người thật -> cần 1 phiếu (100%). Nếu >= 2 người thật -> cần ít nhất 50% (ceil(total * 0.5), riêng bàn 2 người thật cần 1/2 = 50% hoặc 2? "vote đủ 50% là dừng được" -> ceil(total * 0.5) nhưng nếu total === 2 thì 1/2 = 50%!).
  // Chuẩn xác 50%: Math.max(1, Math.ceil(total * 0.5)) -> 4 người cần 2 phiếu (50%), 3 người cần 2 phiếu (67%), 2 người cần 1 phiếu (50%), 6 người cần 3 phiếu (50%).
  const required = Math.max(1, Math.ceil(total * 0.5));
  const votes = (state.pauseVotes || []).filter((id) =>
    eligibleIds.includes(id)
  );
  return { eligibleIds, votes, required, total };
}

export function getMatchActiveDurationSec(
  state: GameState,
  nowMs = Date.now()
): number {
  if (!state.startedAt || state.startedAt <= 0) return 0;
  const endRef =
    state.phase === "finished" && state.finishedAt ? state.finishedAt : nowMs;
  const livePause =
    state.paused && state.pauseStartedAt
      ? Math.max(0, endRef - state.pauseStartedAt)
      : 0;
  const activeMs = Math.max(
    0,
    endRef - state.startedAt - (state.pausedAccumulatedMs || 0) - livePause
  );
  return Math.floor(activeMs / 1000);
}

// Vote đủ >= 50% người chơi trong bàn thì tạm dừng trận đấu; khi đang tạm dừng bấm Tiếp tục sẽ mở lại ngay!
export function togglePauseGame(
  prev: GameState,
  actorName: string,
  voterId?: string
): GameState {
  if (prev.phase !== "playing") return prev;
  const state = cloneState(prev);
  const now = Date.now();

  if (state.paused) {
    const delta = state.pauseStartedAt
      ? Math.max(0, now - state.pauseStartedAt)
      : 0;
    state.pausedAccumulatedMs = (state.pausedAccumulatedMs || 0) + delta;
    state.paused = false;
    state.pausedBy = null;
    state.pauseStartedAt = null;
    state.pauseVotes = [];
    state.turnDeadline = now + (state.pausedRemainingMs || TURN_LIMIT_MS);
    state.pausedRemainingMs = null;
    state.logs = addLog(
      state.logs,
      `▶️ ${actorName || "Người chơi"} đã tiếp tục trận đấu!`,
      "good"
    );
    return state;
  }

  const { eligibleIds, required, total } = getPauseVoteStats(state);
  const cleanVotes = (state.pauseVotes || []).filter((id) =>
    eligibleIds.includes(id)
  );

  if (voterId && eligibleIds.includes(voterId)) {
    const existingIdx = cleanVotes.indexOf(voterId);
    if (existingIdx >= 0) {
      cleanVotes.splice(existingIdx, 1);
      state.pauseVotes = cleanVotes;
      state.logs = addLog(
        state.logs,
        `đã hủy phiếu tạm dừng (${cleanVotes.length}/${required})`,
        "info"
      );
      return state;
    }
    cleanVotes.push(voterId);
  }

  state.pauseVotes = cleanVotes;

  if (!voterId || cleanVotes.length >= required) {
    state.paused = true;
    state.pausedBy = actorName || "Bỏ phiếu 50%";
    state.pauseStartedAt = now;
    state.pauseVotes = [];
    state.pausedRemainingMs = state.turnDeadline
      ? Math.max(5_000, state.turnDeadline - now)
      : TURN_LIMIT_MS;
    state.turnDeadline = null;
    state.logs = addLog(
      state.logs,
      `⏸️ Đủ phiếu tạm dừng (${Math.max(1, cleanVotes.length)}/${total} ≥ 50%) — Trận đấu tạm dừng.`,
      "special"
    );
  } else {
    state.logs = addLog(
      state.logs,
      `🗳️ ${actorName || "Người chơi"} vote tạm dừng trận đấu (${cleanVotes.length}/${required} phiếu cần đạt 50%).`,
      "special"
    );
  }

  return state;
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
        `nhận trọn Hũ Nghỉ Dưỡng +${formatVNDFull(pot)} (nghỉ 1 lượt)`,
        "good",
        player
      );
    } else {
      state.lastEvent = "turn";
      state.logs = addLog(
        state.logs,
        `vào Trạm Nghỉ Dưỡng (nghỉ 1 lượt)`,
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
        `nộp ${tile.name} (-${tile.taxPercent}% = -${formatVNDFull(fee)})`,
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
        `nộp ${tile.name} -${formatVNDFull(fee)}`,
        "bad",
        player
      );
    }
    state.turnPhase = "end";
    return state;
  }

  // RÚT THẺ THEO ĐÚNG THỨ TỰ TUẦN TỰ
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
      `nhận ${isChance ? "Thẻ Cơ Hội" : "Rương Khí Vận"}: ${card.title} — ${card.description}`,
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
        `được miễn tiền thuê ${tile.name} (chủ đất đang ở tù)`,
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
        `được miễn tiền thuê ${tile.name} (đang cầm cố)`,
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

  // LÁ CƠ HỘI ĐẶC BIỆT: "TÀI XỈU NGAY!" (ĐỔI VAI: Người vào ô Cơ Hội được chọn cửa Tài/Xỉu/Bão & tự mở bát!)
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
    const autoDealer = opponents.length === 1 ? opponents[0] : null;
    state.taiXiuDuel = {
      id: `duel_${Date.now().toString(36)}`,
      challengerId: player.id,
      dealerId: autoDealer ? autoDealer.id : null,
      stake: ef.stake || TAI_XIU_STAKE,
      stage: autoDealer ? "pick_choice" : "select_target",
      choice: null,
      dice: null,
      outcome: null,
      winnerId: null,
    };
    if (autoDealer) {
      state.logs = addLog(
        state.logs,
        `mở Lãnh Địa TÀI XỈU 1v1 (cược ${formatVNDFull(ef.stake || TAI_XIU_STAKE)}) — chỉ định làm Nhà Cái:`,
        "special",
        player,
        autoDealer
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
        `nộp phí bảo trì nhà đất -${formatVNDFull(fee)}`,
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

// ==================== LÃNH ĐỊA TỬ CHIẾN TÀI XỈU 1V1 (NGƯỜI ĐẠP TRÚNG ĐẶT CỬA & MỞ BÁT!) ====================

export function selectTaiXiuTarget(
  prev: GameState,
  actorId: string,
  dealerId: string
): GameState {
  if (
    prev.phase !== "playing" ||
    prev.turnPhase !== "duel" ||
    !prev.taiXiuDuel ||
    prev.taiXiuDuel.stage !== "select_target"
  ) {
    return prev;
  }
  if (prev.taiXiuDuel.challengerId !== actorId || actorId === dealerId)
    return prev;

  const state = cloneState(prev);
  const challenger = state.players.find((p) => p.id === actorId && !p.bankrupt);
  const dealer = state.players.find((p) => p.id === dealerId && !p.bankrupt);
  if (!challenger || !dealer || !state.taiXiuDuel) return prev;

  state.taiXiuDuel.dealerId = dealer.id;
  state.taiXiuDuel.stage = "pick_choice";
  state.turnDeadline = nextDeadline();
  state.lastEvent = "jail";
  state.logs = addLog(
    state.logs,
    `kéo vào Lãnh Địa TÀI XỈU 1v1 làm Nhà Cái (cược ${formatVNDFull(state.taiXiuDuel.stake)}):`,
    "special",
    challenger,
    dealer
  );
  return state;
}

function choiceLabelVN(c: TaiXiuChoice): string {
  if (c === "tai") return "TÀI (11–17)";
  if (c === "xiu") return "XỈU (4–10)";
  return "BÃO (Bộ ba)";
}

// Bước 2: Người vào ô Cơ Hội (Challenger) chọn TÀI / XỈU / BÃO -> lắc 3 xúc xắc và ÚP BÁT chờ nặn mở bát!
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
  if (prev.taiXiuDuel.challengerId !== actorId) return prev;

  const state = cloneState(prev);
  const duel = state.taiXiuDuel!;
  const challenger = state.players.find((p) => p.id === duel.challengerId);
  const dealer = state.players.find((p) => p.id === duel.dealerId);
  if (!challenger || !dealer) return prev;

  // Tung 3 xúc xắc Tài Xỉu bằng bộ sinh mt19937_64 64-bit chuẩn xác kèm trộn entropy mới
  const [d1, d2, d3] = rollTrioDice();
  const sum = d1 + d2 + d3;
  const isBao = d1 === d2 && d2 === d3;
  const outcome: TaiXiuChoice = isBao ? "bao" : sum >= 11 ? "tai" : "xiu";

  duel.choice = choice;
  duel.dice = [d1, d2, d3];
  duel.outcome = outcome;
  duel.stage = "squeeze";
  state.lastEvent = "dice";
  state.turnDeadline = nextDeadline();
  return state;
}

// Bước 3: Người chơi (Challenger) nặn / kéo mở bát -> Chốt thắng thua +-5 Triệu ngay khi mở bát!
export function revealTaiXiuBowl(prev: GameState, actorId?: string): GameState {
  if (
    prev.phase !== "playing" ||
    prev.turnPhase !== "duel" ||
    !prev.taiXiuDuel ||
    prev.taiXiuDuel.stage !== "squeeze"
  ) {
    return prev;
  }
  if (actorId && prev.taiXiuDuel.challengerId !== actorId) return prev;

  const state = cloneState(prev);
  const duel = state.taiXiuDuel!;
  const challenger = state.players.find((p) => p.id === duel.challengerId);
  const dealer = state.players.find((p) => p.id === duel.dealerId);
  if (!challenger || !dealer || !duel.dice || !duel.choice || !duel.outcome) {
    return prev;
  }

  const [d1, d2, d3] = duel.dice;
  const sum = d1 + d2 + d3;
  const stake = duel.stake || TAI_XIU_STAKE;
  const challengerWon = duel.choice === duel.outcome;

  if (challengerWon) {
    dealer.money -= stake;
    challenger.money += stake;
    duel.winnerId = challenger.id;
    state.lastEvent = "win";
    state.logs = addLog(
      state.logs,
      `chọn ${choiceLabelVN(duel.choice)} → mở bát ${sum} nút (${choiceLabelVN(duel.outcome)}): THẮNG +${formatVNDFull(stake)} từ Nhà Cái`,
      "good",
      challenger,
      dealer
    );
  } else {
    challenger.money -= stake;
    dealer.money += stake;
    duel.winnerId = dealer.id;
    state.lastEvent = "rent";
    state.logs = addLog(
      state.logs,
      `chọn ${choiceLabelVN(duel.choice)} → mở bát ${sum} nút (${choiceLabelVN(duel.outcome)}): thua -${formatVNDFull(stake)} cho Nhà Cái`,
      "bad",
      challenger,
      dealer
    );
  }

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
    (state.taiXiuDuel.challengerId === player.id ||
      state.taiXiuDuel.dealerId === player.id)
  ) {
    state.taiXiuDuel = null;
    if (state.turnPhase === "duel") state.turnPhase = "end";
  }

  state.logs = addLog(state.logs, `đã rời khỏi phòng chơi.`, "bad", player);

  const alive = state.players.filter((p) => !p.bankrupt);
  if (alive.length <= 1) {
    const finishNow = Date.now();
    if (state.paused && state.pauseStartedAt) {
      state.pausedAccumulatedMs =
        (state.pausedAccumulatedMs || 0) +
        Math.max(0, finishNow - state.pauseStartedAt);
      state.paused = false;
      state.pauseStartedAt = null;
    }
    state.pauseVotes = [];
    state.phase = "finished";
    state.finishedAt = finishNow;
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
    `nộp ${formatVNDFull(JAIL_FINE)} để ra tù`,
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
    `dùng Vé Ra Tù Miễn Phí thoát khỏi Nhà Tù`,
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
      `hết 3 lượt tù — nộp phạt ${formatVNDFull(JAIL_FINE)} để ra tù`,
      "bad",
      player
    );
    return state;
  }

  state.turnPhase = "end";
  state.lastEvent = "jail";
  state.logs = addLog(
    state.logs,
    `ở trong tù lượt ${player.prisonTurns}/3`,
    "info",
    player
  );
  return state;
}

// ==================== DI CHUYỂN 2 BƯỚC: ĐI XONG MỚI TÍNH TIỀN & GHI LỊCH SỬ GỌN MƯỢT ====================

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
  state.turnDeadline = nextDeadline();

  // Trong thời gian ở Nhà Tù: tung được ĐÔI sẽ thoát tù miễn phí & di chuyển ngay; nếu không ra đôi sẽ tính là đã qua 1 lượt chờ tù.
  if (player.inPrison) {
    state.doublesCount = 0;
    state.rolledDouble = false;

    if (isDouble) {
      player.inPrison = false;
      player.prisonTurns = 0;
      state.lastEvent = "double";

      const oldPos = player.position;
      const newPos = (oldPos + sum) % totalTiles;
      state.turnPhase = "moving";
      state.pendingMove = {
        from: oldPos,
        to: newPos,
        steps: sum,
        d1,
        d2,
        isDouble: false,
        escapedPrison: true,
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

    state.lastMove = null;
    state.pendingMove = null;
    player.prisonTurns += 1;

    if (player.prisonTurns >= 3) {
      player.inPrison = false;
      player.prisonTurns = 0;
      player.money -= JAIL_FINE;
      state.vacationPot += JAIL_FINE;
      state.turnPhase = "end";
      state.lastEvent = "dice";
      state.logs = addLog(
        state.logs,
        `tung [${d1}-${d2}] không ra đôi — hết 3 lượt tù, nộp phạt ${formatVNDFull(JAIL_FINE)} để ra tù`,
        "bad",
        player
      );
      return state;
    }

    state.turnPhase = "end";
    state.lastEvent = "dice";
    state.logs = addLog(
      state.logs,
      `tung [${d1}-${d2}] không ra đôi — tiếp tục ở tù (${player.prisonTurns}/3)`,
      "info",
      player
    );
    return state;
  }

  state.lastEvent = isDouble ? "double" : "dice";

  if (isDouble) {
    state.doublesCount = (state.doublesCount || 0) + 1;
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
      state.lastLanded = {
        id: `land_${Date.now()}_${prisonTileId}`,
        tileId: prisonTileId,
        playerId: player.id,
        playerName: player.name,
        color: player.color,
      };
      state.logs = addLog(
        state.logs,
        `tung 3 ĐÔI liên tiếp [${d1}-${d2}] → VÀO TÙ NGAY! ("Bạn đã chạy quá nhanh nhưng phải chịu thôi...!")`,
        "bad",
        player
      );
      return state;
    }
    state.rolledDouble = true;
  } else {
    state.doublesCount = 0;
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
    prev.paused ||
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
  state.lastLanded = {
    id: `land_${Date.now()}_${pm.to}_${Math.random().toString(36).slice(2, 5)}`,
    tileId: pm.to,
    playerId: player.id,
    playerName: player.name,
    color: player.color,
  };

  // GHI LỊCH SỬ GỌN MƯỢT: "người chơi: tung được {tổng}" — BỎ phép cộng và BỎ dòng di chuyển từ đâu đến đâu!
  if (!pm.isCardMove) {
    state.logs = addLog(
      state.logs,
      pm.escapedPrison
        ? `: tung được ${pm.steps} (ĐÔI [${pm.d1}-${pm.d2}] → Thoát Tù Miễn Phí!)`
        : `: tung được ${pm.steps}${
            pm.isDouble
              ? ` (Đôi ${Math.max(1, state.doublesCount)}/3!)`
              : ""
          }`,
      pm.escapedPrison ? "good" : "info",
      player
    );
  }

  if (pm.to === 0 && (!pm.isCardMove || pm.passStartBonus !== false)) {
    player.money += EXACT_START_BONUS;
    state.lastEvent = "pass_start";
    state.logs = addLog(
      state.logs,
      `đáp đúng ô BẮT ĐẦU +${formatVNDFull(EXACT_START_BONUS)}`,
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
      `qua ô Bắt đầu +${formatVNDFull(PASS_START_BONUS)}`,
      "good",
      player
    );
  }

  return resolveLanding(state, pm.d1 + pm.d2);
}

export function shakeBowlForRoll(prev: GameState): GameState {
  if (prev.paused || prev.phase !== "playing" || prev.turnPhase !== "roll")
    return prev;

  const state = cloneState(prev);
  state.activeCard = null;
  const [d1, d2] = rollDicePair(prev.doublesCount || 0);
  state.dice = [d1, d2];
  state.turnPhase = "squeeze";
  state.turnDeadline = nextDeadline();
  state.lastEvent = "dice";
  return state;
}

export function revealBowlAndMove(prev: GameState): GameState {
  if (prev.paused || prev.phase !== "playing" || prev.turnPhase !== "squeeze")
    return prev;
  const state = cloneState(prev);
  const [d1, d2] = state.dice || [1, 1];
  return beginMovementWithDice(state, d1, d2);
}

export function rollDiceAndMove(prev: GameState): GameState {
  if (prev.paused || prev.phase !== "playing") return prev;
  if (prev.turnPhase === "squeeze") return revealBowlAndMove(prev);
  if (prev.turnPhase === "moving") return completeMovement(prev);
  if (prev.turnPhase !== "roll") return prev;

  const state = cloneState(prev);
  state.activeCard = null;
  const [d1, d2] = rollDicePair(prev.doublesCount || 0);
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

  const prevPropsSnapshot = structuredClone(prev.properties);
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
    `đã mua ${tile.name}`,
    "good",
    player
  );

  recordNewlyCompletedSet(prevPropsSnapshot, state, map, player, [tile.id]);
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
      `bỏ qua ${tile.name} → mở ĐẤU GIÁ`,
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
    const prevPropsSnapshot = structuredClone(state.properties);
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
    recordNewlyCompletedSet(prevPropsSnapshot, state, map, winner, [tile.id]);
    return state;
  }

  if (remaining.length === 0) {
    if (state.auction.highestBidderId) {
      const winner = state.players.find(
        (p) => p.id === state.auction!.highestBidderId
      );
      if (winner) {
        const prevPropsSnapshot = structuredClone(state.properties);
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
        recordNewlyCompletedSet(prevPropsSnapshot, state, map, winner, [tile.id]);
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
  requestTileIds: number[],
  offerJailCards = 0,
  requestJailCards = 0
): GameState {
  if (fromPlayerId === toPlayerId) return prev;
  const cleanOfferMoney = Math.max(0, Math.floor(offerMoney));
  const cleanReqMoney = Math.max(0, Math.floor(requestMoney));
  const cleanOfferCards = Math.max(0, Math.floor(offerJailCards));
  const cleanReqCards = Math.max(0, Math.floor(requestJailCards));

  if (
    cleanOfferMoney === 0 &&
    cleanReqMoney === 0 &&
    offerTileIds.length === 0 &&
    requestTileIds.length === 0 &&
    cleanOfferCards === 0 &&
    cleanReqCards === 0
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
  // Âm tiền vẫn có thể Trade (ví dụ bán đất / đổi Vé ra tù lấy tiền mặt để gỡ nợ); chỉ kiểm tra số dư nếu đưa ra tiền mặt > 0
  if (
    (cleanOfferMoney > 0 && fromPlayer.money < cleanOfferMoney) ||
    (cleanReqMoney > 0 && toPlayer.money < cleanReqMoney)
  ) {
    return prev;
  }
  if (
    (fromPlayer.jailFreeCards || 0) < cleanOfferCards ||
    (toPlayer.jailFreeCards || 0) < cleanReqCards
  ) {
    return prev;
  }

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
    offerJailCards: cleanOfferCards,
    requestJailCards: cleanReqCards,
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

  const offerCards = Math.max(0, trade.offerJailCards || 0);
  const reqCards = Math.max(0, trade.requestJailCards || 0);

  if (
    (trade.offerMoney > 0 && fromP.money < trade.offerMoney) ||
    (trade.requestMoney > 0 && toP.money < trade.requestMoney)
  ) {
    return prev;
  }
  if (
    (fromP.jailFreeCards || 0) < offerCards ||
    (toP.jailFreeCards || 0) < reqCards
  ) {
    return prev;
  }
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

  const prevPropsSnapshot = structuredClone(state.properties);
  fromP.money = fromP.money - trade.offerMoney + trade.requestMoney;
  toP.money = toP.money - trade.requestMoney + trade.offerMoney;
  fromP.jailFreeCards = Math.max(
    0,
    (fromP.jailFreeCards || 0) - offerCards + reqCards
  );
  toP.jailFreeCards = Math.max(
    0,
    (toP.jailFreeCards || 0) - reqCards + offerCards
  );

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

  state.trades = state.trades.filter((t) => {
    if (t.id === tradeId) return false;
    if (
      t.offerTileIds.some((id) => movedTiles.has(id)) ||
      t.requestTileIds.some((id) => movedTiles.has(id))
    ) {
      return false;
    }
    const f = state.players.find((p) => p.id === t.fromPlayerId);
    const to = state.players.find((p) => p.id === t.toPlayerId);
    if (
      (t.offerJailCards || 0) > (f?.jailFreeCards || 0) ||
      (t.requestJailCards || 0) > (to?.jailFreeCards || 0)
    ) {
      return false;
    }
    return true;
  });

  state.lastEvent = "buy";
  state.logs = addLog(
    state.logs,
    `chấp nhận giao dịch với`,
    "good",
    toP,
    fromP
  );

  if (trade.offerTileIds.length > 0) {
    recordNewlyCompletedSet(prevPropsSnapshot, state, map, toP, trade.offerTileIds);
  }
  if (trade.requestTileIds.length > 0) {
    recordNewlyCompletedSet(prevPropsSnapshot, state, map, fromP, trade.requestTileIds);
  }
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
      `thu hồi đề nghị giao dịch`,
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

// ==================== XÂY NHÀ / CẦM CỐ / KẾT THÚC LƯỢT / THẤT BẠI ====================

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
    `nâng cấp ${prop.houses === 5 ? "Khách sạn" : `Nhà cấp ${prop.houses}`} tại ${tile.name}`,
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

// Bán đứt ô đất / sân bay / tiện ích về lại cho Ngân hàng (thu hồi 50% giá gốc khi chưa xây nhà & chưa cầm cố)
export function sellPropertyToBank(prev: GameState, tileId: number): GameState {
  if (prev.paused || prev.phase !== "playing") return prev;
  const state = cloneState(prev);
  const map = getMap(state.mapId);
  const player = state.players[state.currentPlayerIndex];
  const tile = map.tiles[tileId];
  const prop = state.properties[tileId];

  if (!tile?.price || !prop || prop.ownerId !== player.id) return prev;
  if (prop.houses > 0 || prop.mortgaged) return prev;
  if (groupHasAnyHouses(map, state.properties, tile.group)) return prev;

  const refund = Math.floor(tile.price * 0.5);
  player.money += refund;
  delete state.properties[tileId];

  state.trades = (state.trades || []).filter(
    (t) =>
      !t.offerTileIds.includes(tileId) && !t.requestTileIds.includes(tileId)
  );

  state.lastEvent = "coin";
  state.logs = addLog(
    state.logs,
    `bán đất ${tile.name} cho Ngân hàng (+${formatVNDFull(refund)})`,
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
    return state;
  }

  state.lastEvent = "turn";
  return advanceToNextPlayer(state);
}

// Đổi nút Phá Sản thành "Tôi là thằng thất bại" -> gửi thông báo "{tên người chơi}: tôi tạ quá TvT"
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
  state.lastDefeat = {
    id: `defeat_${Date.now()}`,
    playerId: player.id,
    playerName: player.name,
    playerColor: player.color,
    playerAvatar: player.avatar || null,
  };
  state.logs = addLog(state.logs, `: tôi tạ quá TvT`, "bad", player);

  const alive = state.players.filter((p) => !p.bankrupt);
  if (alive.length === 1) {
    const finishNow = Date.now();
    if (state.paused && state.pauseStartedAt) {
      state.pausedAccumulatedMs =
        (state.pausedAccumulatedMs || 0) +
        Math.max(0, finishNow - state.pauseStartedAt);
      state.paused = false;
      state.pauseStartedAt = null;
    }
    state.pauseVotes = [];
    state.phase = "finished";
    state.finishedAt = finishNow;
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
  if (prev.paused || prev.phase !== "playing" || !prev.turnDeadline)
    return prev;
  if (Date.now() < prev.turnDeadline) return prev;

  let state = cloneState(prev);
  state.activeCard = null;
  const player = state.players[state.currentPlayerIndex];

  if (state.turnPhase === "duel" && state.taiXiuDuel) {
    if (state.taiXiuDuel.stage === "select_target") {
      const opp = state.players.find(
        (p) => !p.bankrupt && p.id !== state.taiXiuDuel!.challengerId
      );
      if (opp) {
        state = selectTaiXiuTarget(state, state.taiXiuDuel.challengerId, opp.id);
      }
    }
    if (state.taiXiuDuel?.stage === "pick_choice") {
      state = submitTaiXiuChoice(state, state.taiXiuDuel.challengerId, "tai");
    }
    if (state.taiXiuDuel?.stage === "squeeze") {
      state = revealTaiXiuBowl(state);
    }
    state = closeTaiXiuDuel(state);
    return player.money >= 0 ? endTurn(state) : state;
  }

  if (state.turnPhase === "moving") {
    return completeMovement(state);
  }

  if (state.turnPhase === "roll") {
    const rolled = rollDiceAndMove(state);
    return rolled.turnPhase === "moving" ? completeMovement(rolled) : rolled;
  }

  if (state.turnPhase === "squeeze") {
    const revealed = revealBowlAndMove(state);
    return revealed.turnPhase === "moving"
      ? completeMovement(revealed)
      : revealed;
  }

  if (state.turnPhase === "action") {
    state.turnPhase = "end";
    state.turnDeadline = nextDeadline();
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
        const prevPropsSnapshot = structuredClone(state.properties);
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
        recordNewlyCompletedSet(prevPropsSnapshot, state, map, winner, [tile.id]);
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

// ==================== BOT AI & NÚT GỠ KẸT LƯỢT TRONG CÀI ĐẶT ====================

export function stepBotActions(prev: GameState): GameState {
  if (prev.paused || prev.phase !== "playing") return prev;
  const map = getMap(prev.mapId);

  // Xử lý Lãnh Địa TÀI XỈU 1v1 khi người đi vào ô Cơ Hội (Challenger) là Bot!
  if (prev.turnPhase === "duel" && prev.taiXiuDuel) {
    const duel = prev.taiXiuDuel;
    const challenger = prev.players.find((p) => p.id === duel.challengerId);

    if (duel.stage === "select_target" && challenger?.isBot) {
      const candidates = prev.players
        .filter((p) => !p.bankrupt && p.id !== challenger.id)
        .sort((a, b) => b.money - a.money);
      if (candidates[0]) {
        return selectTaiXiuTarget(prev, challenger.id, candidates[0].id);
      }
      return closeTaiXiuDuel(prev);
    }

    if (duel.stage === "pick_choice" && challenger?.isBot) {
      const roll = randUnit();
      const botPick: TaiXiuChoice =
        roll < 0.46 ? "tai" : roll < 0.92 ? "xiu" : "bao";
      return submitTaiXiuChoice(prev, challenger.id, botPick);
    }

    if (duel.stage === "squeeze" && challenger?.isBot) {
      return revealTaiXiuBowl(prev, challenger.id);
    }

    if (duel.stage === "revealed" && challenger?.isBot) {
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
        (trade.offerJailCards || 0) * JAIL_FINE +
        trade.offerTileIds.reduce((s, id) => s + (map.tiles[id]?.price || 0), 0);
      const requestValue =
        trade.requestMoney +
        (trade.requestJailCards || 0) * JAIL_FINE +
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
        (trade.requestMoney === 0 || target.money >= trade.requestMoney) &&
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
      return rollDiceAndMove(prev);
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

    if (player.money > 30_000_000) {
      for (const id of ownedIds) {
        const next = buildHouse(prev, id);
        if (next !== prev) return next;
      }
    }

    return endTurn(prev);
  }

  return prev;
}

// Nút hỗ trợ gỡ kẹt lượt / cho Bot đi tiếp ngay lập tức trong mục Cài đặt!
export function forceUnstickGame(prev: GameState): GameState {
  if (prev.phase !== "playing") return prev;

  if (prev.turnPhase === "moving") {
    return completeMovement(prev);
  }
  if (prev.turnPhase === "squeeze") {
    const revealed = revealBowlAndMove(prev);
    return revealed.turnPhase === "moving"
      ? completeMovement(revealed)
      : revealed;
  }

  const botNext = stepBotActions(prev);
  if (botNext !== prev) {
    return botNext.turnPhase === "moving"
      ? completeMovement(botNext)
      : botNext;
  }

  if (prev.activeCard) {
    return { ...prev, activeCard: null };
  }

  const current = prev.players[prev.currentPlayerIndex];
  if (current?.bankrupt) {
    return advanceToNextPlayer(cloneState(prev));
  }

  return prev;
}
