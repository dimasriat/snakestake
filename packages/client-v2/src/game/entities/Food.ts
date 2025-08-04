import Phaser from 'phaser';
import type { FoodItem } from '../types';
import { GameConfig } from '../utils/GameConfig';

export class Food {
  private scene: Phaser.Scene;
  private foodItems: FoodItem[] = [];
  private particles?: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    
    // Particle system will be created later when we have proper assets
    // For now, we'll use visual effects without particles
  }

  spawnInitialFood() {
    for (let i = 0; i < GameConfig.FOOD_COUNT; i++) {
      this.spawnFood();
    }
  }

  spawnFood() {
    const isSpecial = Math.random() < GameConfig.SPECIAL_FOOD_CHANCE;
    const size = isSpecial ? GameConfig.SPECIAL_FOOD_SIZE : GameConfig.FOOD_SIZE;
    const color = isSpecial ? GameConfig.COLORS.SPECIAL_FOOD : GameConfig.COLORS.FOOD;
    const value = isSpecial ? GameConfig.SPECIAL_FOOD_VALUE : GameConfig.FOOD_VALUE;

    const x = Phaser.Math.Between(size, GameConfig.WORLD_WIDTH - size);
    const y = Phaser.Math.Between(size, GameConfig.WORLD_HEIGHT - size);

    const sprite = this.scene.add.circle(x, y, size, color);
    
    // Add glow effect
    sprite.setStrokeStyle(2, color, 0.5);
    
    // Add pulsing animation
    this.scene.tweens.add({
      targets: sprite,
      scale: { from: 0.8, to: 1.2 },
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Add spinning animation for special food
    if (isSpecial) {
      this.scene.tweens.add({
        targets: sprite,
        angle: 360,
        duration: 3000,
        repeat: -1,
        ease: 'Linear'
      });
    }

    const foodItem: FoodItem = {
      id: Math.random().toString(36).substr(2, 9),
      x,
      y,
      value,
      size: isSpecial ? 10 : 8,
      color: isSpecial ? 0xffd700 : 0x00ff00,
      isSpecial,
      sprite
    };

    this.foodItems.push(foodItem);
  }

  checkCollision(x: number, y: number, radius: number): FoodItem | null {
    for (let i = 0; i < this.foodItems.length; i++) {
      const food = this.foodItems[i];
      const distance = Phaser.Math.Distance.Between(x, y, food.x, food.y);
      const collisionDistance = radius + (food.isSpecial ? GameConfig.SPECIAL_FOOD_SIZE : GameConfig.FOOD_SIZE);

      if (distance < collisionDistance) {
        return food;
      }
    }
    return null;
  }

  collectFood(food: FoodItem) {
    // Create a visual effect for collection
    const collectEffect = this.scene.add.circle(food.x, food.y, food.isSpecial ? GameConfig.SPECIAL_FOOD_SIZE : GameConfig.FOOD_SIZE, food.isSpecial ? GameConfig.COLORS.SPECIAL_FOOD : GameConfig.COLORS.FOOD);
    collectEffect.setAlpha(0.8);
    
    this.scene.tweens.add({
      targets: collectEffect,
      scale: 3,
      alpha: 0,
      duration: 300,
      ease: 'Power2',
      onComplete: () => {
        collectEffect.destroy();
      }
    });

    // Remove food from array
    const index = this.foodItems.indexOf(food);
    if (index > -1) {
      this.foodItems.splice(index, 1);
    }

    // Destroy sprite with animation
    this.scene.tweens.add({
      targets: food.sprite,
      scale: 0,
      alpha: 0,
      duration: 200,
      ease: 'Power2',
      onComplete: () => {
        food.sprite.destroy();
      }
    });

    // Spawn new food to maintain count
    this.spawnFood();
  }

  update() {
    // Update food positions if needed (for future features like moving food)
    this.foodItems.forEach(food => {
      food.x = food.sprite.x;
      food.y = food.sprite.y;
    });
  }

  destroy() {
    this.foodItems.forEach(food => food.sprite.destroy());
    this.foodItems = [];
  }
}