import { GAME_CONSTANTS } from '@snakestake/shared';

export class Food {
  id: string;
  x: number;
  y: number;
  value: number;
  size: number;
  color: number;
  isSpecial: boolean;
  
  constructor(x: number, y: number, isSpecial: boolean = false) {
    this.id = `food_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    this.x = x;
    this.y = y;
    this.isSpecial = isSpecial;
    
    if (isSpecial) {
      this.value = GAME_CONSTANTS.FOOD_BASE_VALUE * GAME_CONSTANTS.SPECIAL_FOOD_MULTIPLIER;
      this.size = GAME_CONSTANTS.FOOD_MAX_SIZE;
      this.color = GAME_CONSTANTS.COLORS.FOOD_SPECIAL;
    } else {
      this.value = GAME_CONSTANTS.FOOD_BASE_VALUE;
      this.size = GAME_CONSTANTS.FOOD_MIN_SIZE + 
        Math.random() * (GAME_CONSTANTS.FOOD_MAX_SIZE - GAME_CONSTANTS.FOOD_MIN_SIZE);
      this.color = GAME_CONSTANTS.COLORS.FOOD_NORMAL;
    }
  }
}