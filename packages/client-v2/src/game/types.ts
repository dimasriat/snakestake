// Game-related TypeScript types

export interface GameConfig {
  width: number;
  height: number;
  backgroundColor?: string;
}

export interface GameState {
  isRunning: boolean;
  isPaused: boolean;
  score: number;
}

export interface PlayerData {
  id: string;
  name: string;
  walletAddress?: string;
  score: number;
}

// Future wallet integration types
export interface WalletConnection {
  address: string;
  isConnected: boolean;
  chainId?: number;
}

// Snake game types
export interface Position {
  x: number;
  y: number;
}

export interface SnakeSegment extends Position {
  size?: number;
  sprite?: Phaser.GameObjects.Arc;
}

export interface FoodItem extends Position {
  id: string;
  value: number;
  size: number;
  color: number;
  isSpecial: boolean;
  sprite?: Phaser.GameObjects.Arc;
}