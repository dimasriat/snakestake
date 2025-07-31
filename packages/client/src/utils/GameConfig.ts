export const GameConfig = {
  // Game dimensions (updated to match shared constants)
  VIEWPORT_WIDTH: 1200,
  VIEWPORT_HEIGHT: 800,
  WORLD_WIDTH: 2000,
  WORLD_HEIGHT: 2000,
  
  // Snake configuration
  SNAKE_INITIAL_SIZE: 5,
  SNAKE_SEGMENT_SIZE: 20,
  SNAKE_INITIAL_SPEED: 200,
  SNAKE_MAX_SPEED: 400,
  SNAKE_SPEED_INCREMENT: 10,
  SNAKE_TURN_RATE: 3, // Degrees per frame when turning
  SNAKE_MIN_DISTANCE: 20, // Minimum distance between segments
  
  // Food configuration
  FOOD_SIZE: 10,
  FOOD_VALUE: 10,
  FOOD_COUNT: 20,
  SPECIAL_FOOD_CHANCE: 0.1,
  SPECIAL_FOOD_VALUE: 50,
  SPECIAL_FOOD_SIZE: 15,
  
  // Game rules
  BOUNDARY_COLLISION: true, // true = death when touching boundary
  SELF_COLLISION: false,
  
  // Boundary configuration (updated to match shared constants)
  BOUNDARY_INITIAL_RADIUS: 800,
  BOUNDARY_MIN_RADIUS: 150,
  BOUNDARY_SHRINK_INTERVAL: 30000, // 30 seconds
  BOUNDARY_SHRINK_AMOUNT: 60,
  BOUNDARY_WARNING_TIME: 5000, // 5 seconds warning before shrink
  BOUNDARY_THICKNESS: 10,
  
  // Colors
  COLORS: {
    SNAKE_HEAD: 0x00FF00,  // Bright green
    SNAKE_BODY: 0x00CC00,  // Slightly darker green
    FOOD: 0xFFFF00,        // Bright yellow
    SPECIAL_FOOD: 0xFF0080, // Hot pink
    BACKGROUND: 0x0a0a0a,   // Very dark
    GRID: 0x1a1a1a,
    BOUNDARY: 0xFF0000,     // Red boundary
    BOUNDARY_WARNING: 0xFFAA00, // Orange when about to shrink
    DANGER_ZONE: 0x330000,  // Dark red for danger area
  },
  
  // UI
  UI_TEXT: '#FFFFFF',
  UI_FONT_SIZE: '24px',
  UI_FONT_FAMILY: 'm6x11, monospace',
  
  // Gameplay
  POINTS_PER_FOOD: 10,
  POINTS_PER_SPECIAL: 50,
  HIGH_SCORE_KEY: 'snakestake_highscore',
} as const;