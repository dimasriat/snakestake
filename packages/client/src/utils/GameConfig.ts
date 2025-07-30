export const GameConfig = {
  // Game dimensions
  GAME_WIDTH: 1200,
  GAME_HEIGHT: 800,
  
  // Snake configuration
  SNAKE_INITIAL_SIZE: 5,
  SNAKE_SEGMENT_SIZE: 20,
  SNAKE_INITIAL_SPEED: 200,
  SNAKE_MAX_SPEED: 400,
  SNAKE_SPEED_INCREMENT: 10,
  SNAKE_TURN_SPEED: 0.1,
  SNAKE_MIN_DISTANCE: 20, // Minimum distance between segments
  
  // Food configuration
  FOOD_SIZE: 10,
  FOOD_VALUE: 10,
  FOOD_COUNT: 20,
  SPECIAL_FOOD_CHANCE: 0.1,
  SPECIAL_FOOD_VALUE: 50,
  SPECIAL_FOOD_SIZE: 15,
  
  // Game rules
  BOUNDARY_COLLISION: false, // false = wrap around, true = death
  SELF_COLLISION: false,
  
  // Colors
  COLORS: {
    SNAKE_HEAD: 0x00FF00,  // Bright green
    SNAKE_BODY: 0x00CC00,  // Slightly darker green
    FOOD: 0xFFFF00,        // Bright yellow
    SPECIAL_FOOD: 0xFF0080, // Hot pink
    BACKGROUND: 0x0a0a0a,   // Very dark
    GRID: 0x1a1a1a,
  },
  
  // UI
  UI_TEXT: '#FFFFFF',
  UI_FONT_SIZE: '24px',
  UI_FONT_FAMILY: 'Arial, sans-serif',
  
  // Gameplay
  POINTS_PER_FOOD: 10,
  POINTS_PER_SPECIAL: 50,
  HIGH_SCORE_KEY: 'snakestake_highscore',
} as const;