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

export interface RoomData {
  id: string;
  hostId: string;
  mapId: string;
  isPrivate?: boolean;
  rules: GameRules;
  lobbyPlayers?: Record<string, LobbyPlayer>;
  presence?: Record<string, number>;
  gameState?: GameState | null;
  chat?: Record<string, ChatMessage>;
  createdAt: number;
}
