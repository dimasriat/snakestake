import { PlayerState, FoodItem, PlayerInput, LeaderboardEntry, Position } from './GameTypes.js';

// Client to Server messages
export interface ClientToServerEvents {
  createRoom: (data: { walletAddress: string; signature: string; message: string; nonce: string; timestamp: number; entryFee?: number }) => void;
  joinRoom: (data: { roomCode: string; walletAddress: string; signature: string; message: string; nonce: string; timestamp: number }) => void;
  confirmStake: (data: { transactionHash: string }) => void;
  startGame: () => void;
  input: (data: PlayerInput) => void;
  ping: (timestamp: number) => void;
}

// Server to Client messages
export interface ServerToClientEvents {
  roomCreated: (data: { roomCode: string; isCreator: boolean; contractAddress?: string; entryFee?: string; stakingToken?: string }) => void;
  roomJoined: (data: { roomCode: string; playerId: string; gameConfig: any; isCreator: boolean; contractAddress?: string; entryFee?: string; stakingToken?: string }) => void;
  playerStaked: (data: { playerId: string; walletAddress: string }) => void;
  gameEnded: (data: { winner: { playerId: string; walletAddress: string }; contractAddress: string }) => void;
  roomNotFound: () => void;
  roomFull: () => void;
  gameStarted: () => void;
  gameState: (data: GameStateUpdate) => void;
  playerDied: (data: { playerId: string; droppedFood: FoodItem[] }) => void;
  playerLeft: (data: { playerId: string }) => void;
  foodEaten: (data: { playerId: string; foodId: string; newSegments: number }) => void;
  pong: (data: { clientTime: number; serverTime: number }) => void;
  error: (message: string) => void;
  debugInfo: (data: {
    playerId: string;
    event: 'death' | 'spawn' | 'collision';
    reason?: string;
    position?: Position;
    details?: any;
    timestamp: number;
  }) => void;
}

export interface GameStateUpdate {
  players: Array<{
    id: string;
    name: string;
    walletAddress: string;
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
  boundary?: {
    centerX: number;
    centerY: number;
    radius: number;
    shrinking: boolean;
    nextShrinkTime: number;
  };
}

export interface InterServerEvents {
  // Events for server-to-server communication if needed
}

export interface SocketData {
  playerId: string;
  roomId: string;
}