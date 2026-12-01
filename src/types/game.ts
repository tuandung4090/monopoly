export type TileType =
  | "start"
  | "property"
  | "airport"
  | "utility"
  | "tax"
  | "chance"
  | "treasure"
  | "prison"
  | "vacation"
  | "go_to_prison";

export type SoundEventName =
  | "dice"
  | "double"
  | "step"
  | "turn"
  | "pass_start"
  | "jail"
  | "buy"
  | "rent"
  | "coin"
  | "bad"
  | "build"
  | "bid"
  | "trade"
  | "win";

export interface Tile {
  id: number;
  name: string;
  type: TileType;
  group?: string;
  color?: string;
  price?: number;
  rent?: number[];
  houseCost?: number;
  taxAmount?: number;
  taxPercent?: number;
  icon?: string;
  image?: string;
}

export interface GameMap {
  id: string;
  name: string;
  description: string;
  badge: string;
  tiles: Tile[];
}

export interface GameRules {
  maxPlayers: number;
  startingCash: number;
  x2FullSet: boolean;
  vacationCash: boolean;
  auction: boolean;
  noRentInPrison: boolean;
  mortgage: boolean;
  evenBuild: boolean;
  randomizeOrder: boolean;
}

export interface Player {
  id: string;
  name: string;
  color: string;
  money: number;
  position: number;
  inPrison: boolean;
  prisonTurns: number;
  jailFreeCards?: number;
  vacationTurns?: number;
  bankrupt: boolean;
  isBot?: boolean;
}

export interface PropertyState {
  ownerId: string | null;
  houses: number; // 0..4 là nhà, 5 là khách sạn
  mortgaged: boolean;
}

export interface Card {
  id: string;
  deck: "chance" | "treasure";
  title: string;
  description: string;
  image?: string;
  effect:
    | { type: "money"; amount: number }
    | { type: "move_to"; tileId: number; passStartBonus?: boolean }
    | { type: "move_relative"; steps: number }
    | { type: "go_to_prison" }
    | { type: "collect_from_all"; amount: number }
    | { type: "pay_per_house"; houseFee: number; hotelFee: number }
    | { type: "get_out_of_jail_free" };
}

export interface LogEntry {
  id: string;
  text: string;
  tone?: "info" | "good" | "bad" | "special";
  playerId?: string;
  playerName?: string;
  playerColor?: string;
  targetName?: string;
  targetColor?: string;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerMoney: number;
  requestMoney: number;
  offerTileIds: number[];
  requestTileIds: number[];
  createdAt: number;
}

export interface AuctionState {
  tileId: number;
  currentBid: number;
  highestBidderId: string | null;
  passedPlayerIds: string[];
}

export interface LastMoveInfo {
  id: string;
  playerId: string;
  from: number;
  to: number;
  steps: number;
}

export interface LastPurchaseInfo {
  id: string;
  tileId: number;
  playerId: string;
  playerName: string;
  color: string;
}

export interface PendingMoveInfo {
  from: number;
  to: number;
  steps: number;
  d1: number;
  d2: number;
  isDouble: boolean;
  isCardMove?: boolean;
  passStartBonus?: boolean;
}

export interface GameState {
  phase: "lobby" | "playing" | "finished";
  mapId: string;
  rules: GameRules;
  players: Player[];
  currentPlayerIndex: number;
  properties: Record<number, PropertyState>;
  dice: [number, number] | null;
  doublesCount: number;
  rolledDouble: boolean;
  turnPhase: "roll" | "squeeze" | "moving" | "action" | "auction" | "end";
  turnDeadline: number | null;
  vacationPot: number;
  activeCard: Card | null;
  auction: AuctionState | null;
  trades: TradeOffer[];
  logs: LogEntry[];
  winnerId: string | null;
  lastEvent?: SoundEventName | null;
  lastMove?: LastMoveInfo | null;
  pendingMove?: PendingMoveInfo | null;
  lastPurchased?: LastPurchaseInfo | null;
}
