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
  effect:
    | { type: "money"; amount: number }
    | { type: "move_to"; tileId: number; passStartBonus?: boolean }
    | { type: "move_relative"; steps: number }
    | { type: "go_to_prison" }
    | { type: "collect_from_all"; amount: number }
    | { type: "pay_per_house"; houseFee: number; hotelFee: number };
}

export interface LogEntry {
  id: string;
  text: string;
  tone?: "info" | "good" | "bad" | "special";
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
  turnPhase: "roll" | "action" | "end";
  vacationPot: number;
  activeCard: Card | null;
  logs: LogEntry[];
  winnerId: string | null;
}