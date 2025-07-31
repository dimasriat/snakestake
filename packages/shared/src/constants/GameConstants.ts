export const GAME_CONSTANTS = {
  // World settings (reduced for development)
  WORLD_WIDTH: 2000,
  WORLD_HEIGHT: 2000,
  VIEWPORT_WIDTH: 1200,
  VIEWPORT_HEIGHT: 800,
  
  // Snake settings
  SNAKE_INITIAL_SIZE: 5,
  SNAKE_INITIAL_SPEED: 150,
  SNAKE_MAX_SPEED: 300,
  SNAKE_BOOST_SPEED: 400,
  SNAKE_TURN_RATE: 3, // degrees per frame
  SNAKE_SEGMENT_SIZE: 15,
  SNAKE_MIN_DISTANCE: 18,
  SNAKE_SPEED_INCREMENT: 2,
  SNAKE_BOOST_COST: 0.05, // segments lost per second while boosting
  
  // Food settings
  FOOD_MIN_SIZE: 8,
  FOOD_MAX_SIZE: 12,
  FOOD_BASE_VALUE: 10,
  SPECIAL_FOOD_CHANCE: 0.1,
  SPECIAL_FOOD_MULTIPLIER: 3,
  MAX_FOOD_COUNT: 500,
  FOOD_SPAWN_RATE: 100, // milliseconds between spawns
  
  // Network settings
  SERVER_TICK_RATE: 60, // Server updates per second
  NETWORK_UPDATE_RATE: 30, // Network updates sent to clients per second
  CLIENT_INTERPOLATION_DELAY: 100, // ms
  
  // Collision settings
  COLLISION_CHECK_RADIUS: 100, // Only check collisions within this radius
  SELF_COLLISION_IMMUNITY_TIME: 2000, // ms after spawn before self-collision
  
  // Colors
  COLORS: {
    BACKGROUND: 0x0a0e27,
    GRID: 0x1a1e37,
    SNAKE_HEAD: 0x00ff00,
    SNAKE_BODY: 0x00cc00,
    FOOD_NORMAL: 0xffaa00,
    FOOD_SPECIAL: 0xff00ff,
    BOUNDARY: 0xff0000,
    UI_TEXT: '#FFFFFF'
  },
  
  // UI Settings
  UI_FONT_SIZE: '24px',
  UI_FONT_FAMILY: 'Arial',
  LEADERBOARD_SIZE: 10,
  
  // Gameplay
  RESPAWN_TIME: 3000, // ms
  HIGH_SCORE_KEY: 'snakestake_highscore',
  
  // Boundary configuration (adjusted for 2000x2000 world)
  BOUNDARY_INITIAL_RADIUS: 800, // Adjusted for 2000x2000 world
  BOUNDARY_MIN_RADIUS: 150,
  BOUNDARY_SHRINK_INTERVAL: 30000, // 30 seconds
  BOUNDARY_SHRINK_AMOUNT: 60, // Proportional to smaller world
  BOUNDARY_WARNING_TIME: 5000, // 5 seconds warning before shrink
  BOUNDARY_THICKNESS: 10,
  BOUNDARY_COLLISION: true, // true = death when touching boundary
  SELF_COLLISION: false
} as const;

export type GameConstants = typeof GAME_CONSTANTS;