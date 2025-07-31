import { PlayerState, FoodItem, PlayerInput, LeaderboardEntry, Position } from './GameTypes.js';

// Client to Server messages
export interface ClientToServerEvents {
  createRoom: (data: { playerName: string }) => void;
  joinRoom: (data: { roomCode: string; playerName: string }) => void;
  input: (data: PlayerInput) => void;
  ping: (timestamp: number) => void;
}

// Server to Client messages
export interface ServerToClientEvents {
  roomCreated: (data: { roomCode: string }) => void;
  roomJoined: (data: { roomCode: string; playerId: string; gameConfig: any }) => void;
  roomNotFound: () => void;
  roomFull: () => void;
  gameState: (data: GameStateUpdate) => void;
  playerDied: (data: { playerId: string; droppedFood: FoodItem[] }) => void;
  playerLeft: (data: { playerId: string }) => void;
  foodEaten: (data: { playerId: string; foodId: string; newSegments: number }) => void;
  pong: (data: { clientTime: number; serverTime: number }) => void;
  error: (message: string) => void;
}

export interface GameStateUpdate {
  players: Array<{
    id: string;
    name: string;
    head: Position;
    segments: Position[];
    angle: number;
    speed: number;
    color: number;
    score: number;
    isAlive: boolean;
  }>;
  food: Array<{
    id: string;
    x: number;
    y: number;
    value: number;
    size: number;
    color: number;
    isSpecial: boolean;
  }>;
  leaderboard: LeaderboardEntry[];
  serverTime: number;
  yourId?: string;
}

export interface InterServerEvents {
  // Events for server-to-server communication if needed
}

export interface SocketData {
  playerId: string;
  roomId: string;
}