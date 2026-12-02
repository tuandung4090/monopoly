import { GameRules, GameState } from "./game";

export interface LobbyPlayer {
  id: string;
  name: string;
  color: string;
  avatar?: string | null;
  joinedAt: number;
  isBot?: boolean;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  senderColor: string;
  text: string;
  createdAt: number;
}

export interface BowlDragSync {
  x: number;
  y: number;
  updatedAt: number;
}

export interface TypingStatus {
  name: string;
  color: string;
  updatedAt: number;
}

export interface RoomData {
  id: string;
  hostId: string;
  mapId: string;
  isPrivate?: boolean;
  rules: GameRules;
  lobbyPlayers?: Record<string, LobbyPlayer>;
  presence?: Record<string, number>;
  typing?: Record<string, TypingStatus> | null;
  bowlDrag?: BowlDragSync | null;
  duelBowlDrag?: BowlDragSync | null;
  gameState?: GameState | null;
  chat?: Record<string, ChatMessage>;
  createdAt: number;
}
