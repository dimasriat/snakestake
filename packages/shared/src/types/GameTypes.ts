export interface Position {
  x: number;
  y: number;
}

export interface SnakeSegment {
  x: number;
  y: number;
  size: number;
}

export interface PlayerState {
  id: string;
  name: string;
  segments: SnakeSegment[];
  angle: number;
  speed: number;
  color: number;
  score: number;
  isAlive: boolean;
}

export interface FoodItem {
  id: string;
  x: number;
  y: number;
  value: number;
  size: number;
  color: number;
  isSpecial: boolean;
}

export interface GameState {
  players: Map<string, PlayerState>;
  food: Map<string, FoodItem>;
  worldWidth: number;
  worldHeight: number;
  leaderboard: LeaderboardEntry[];
  serverTime: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  length: number;
}

export interface PlayerInput {
  turningLeft: boolean;
  turningRight: boolean;
  boosting: boolean;
  timestamp: number;
}

export interface GameConfig {
  WORLD_WIDTH: number;
  WORLD_HEIGHT: number;
  VIEWPORT_WIDTH: number;
  VIEWPORT_HEIGHT: number;
  SNAKE_INITIAL_SIZE: number;
  SNAKE_INITIAL_SPEED: number;
  SNAKE_MAX_SPEED: number;
  SNAKE_TURN_RATE: number;
  SNAKE_SEGMENT_SIZE: number;
  SNAKE_MIN_DISTANCE: number;
  FOOD_MIN_SIZE: number;
  FOOD_MAX_SIZE: number;
  SPECIAL_FOOD_CHANCE: number;
  MAX_FOOD_COUNT: number;
  SERVER_TICK_RATE: number;
  NETWORK_UPDATE_RATE: number;
}