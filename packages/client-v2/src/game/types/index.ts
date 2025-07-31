export interface Position {
  x: number;
  y: number;
}

export interface SnakeSegment {
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Arc;
}

export interface FoodItem {
  x: number;
  y: number;
  value: number;
  isSpecial: boolean;
  sprite: Phaser.GameObjects.Arc;
}

export interface GameState {
  score: number;
  highScore: number;
  isGameOver: boolean;
  isPaused: boolean;
  currentSpeed: number;
}

export interface InputState {
  pointer: Position;
  isDown: boolean;
}

// Additional types for wallet integration
export interface PlayerData {
  id: string;
  name: string;
  walletAddress?: string;
  score: number;
}

export interface WalletConnection {
  address: string;
  isConnected: boolean;
  chainId?: number;
}