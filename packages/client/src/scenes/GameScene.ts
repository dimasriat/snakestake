import Phaser from 'phaser';
import { Snake } from '../entities/Snake';
import { Food } from '../entities/Food';
import { GameState, Position } from '../types';
import { GameConfig } from '../utils/GameConfig';

export class GameScene extends Phaser.Scene {
  private snake!: Snake;
  private food!: Food;
  private gameState: GameState = {
    score: 0,
    highScore: 0,
    isGameOver: false,
    isPaused: false,
    currentSpeed: GameConfig.SNAKE_INITIAL_SPEED
  };
  private scoreText!: Phaser.GameObjects.Text;
  private lengthText!: Phaser.GameObjects.Text;
  private speedText!: Phaser.GameObjects.Text;
  private pointerPosition: Position = { x: 0, y: 0 };
  private startText?: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'GameScene' });
  }

  create() {
    // Set up game world
    this.cameras.main.setBackgroundColor(GameConfig.COLORS.BACKGROUND);
    this.createGrid();

    // Load high score
    const savedHighScore = localStorage.getItem(GameConfig.HIGH_SCORE_KEY);
    this.gameState.highScore = savedHighScore ? parseInt(savedHighScore) : 0;

    // Create entities
    this.snake = new Snake(this, GameConfig.GAME_WIDTH / 2, GameConfig.GAME_HEIGHT / 2);
    this.food = new Food(this);
    this.food.spawnInitialFood();

    // Create UI
    this.createUI();

    // Set up input
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.pointerPosition = { x: pointer.x, y: pointer.y };
    });

    // Initial pointer position
    this.pointerPosition = { 
      x: GameConfig.GAME_WIDTH / 2, 
      y: GameConfig.GAME_HEIGHT / 2 
    };

    // Add start instruction
    this.startText = this.add.text(
      GameConfig.GAME_WIDTH / 2,
      GameConfig.GAME_HEIGHT / 2 + 100,
      'Move your mouse to start!',
      {
        fontSize: '32px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#FFFF00'
      }
    ).setOrigin(0.5);

    // Pulsing animation
    this.tweens.add({
      targets: this.startText,
      scale: { from: 0.9, to: 1.1 },
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  update(time: number, delta: number) {
    if (this.gameState.isGameOver || this.gameState.isPaused) return;

    // Hide start text when player moves mouse
    if (this.startText && this.startText.visible) {
      const distanceFromStart = Phaser.Math.Distance.Between(
        this.pointerPosition.x, this.pointerPosition.y,
        GameConfig.GAME_WIDTH / 2, GameConfig.GAME_HEIGHT / 2
      );
      if (distanceFromStart > 50) {
        this.startText.destroy();
        this.startText = undefined;
      }
    }

    // Update snake
    this.snake.update(this.pointerPosition, delta);

    // Check collisions
    this.checkCollisions();

    // Update food
    this.food.update();

    // Update UI
    this.updateUI();
  }

  private checkCollisions() {
    // Check self collision
    if (this.snake.checkSelfCollision()) {
      this.gameOver();
      return;
    }

    // Check boundary collision
    if (this.snake.checkBoundaryCollision()) {
      this.gameOver();
      return;
    }

    // Check food collision
    const snakeHead = this.snake.getHead();
    const eatenFood = this.food.checkCollision(
      snakeHead.x, 
      snakeHead.y, 
      GameConfig.SNAKE_SEGMENT_SIZE
    );

    if (eatenFood) {
      // Collect food
      this.food.collectFood(eatenFood);
      
      // Update score
      this.gameState.score += eatenFood.value;
      
      // Grow snake
      const growthAmount = eatenFood.isSpecial ? 3 : 1;
      this.snake.grow(growthAmount);

      // Play collection sound effect (if implemented)
      this.playCollectSound();

      // Update game state
      this.gameState.currentSpeed = this.snake.getSpeed();
    }
  }

  private createGrid() {
    const graphics = this.add.graphics();
    graphics.lineStyle(1, GameConfig.COLORS.GRID, 0.2);

    const gridSize = 40;
    
    // Vertical lines
    for (let x = 0; x <= GameConfig.GAME_WIDTH; x += gridSize) {
      graphics.moveTo(x, 0);
      graphics.lineTo(x, GameConfig.GAME_HEIGHT);
    }

    // Horizontal lines
    for (let y = 0; y <= GameConfig.GAME_HEIGHT; y += gridSize) {
      graphics.moveTo(0, y);
      graphics.lineTo(GameConfig.GAME_WIDTH, y);
    }

    graphics.strokePath();
  }

  private createUI() {
    const textStyle = {
      fontSize: GameConfig.UI_FONT_SIZE,
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: GameConfig.UI_TEXT
    };

    // Score
    this.scoreText = this.add.text(20, 20, `Score: ${this.gameState.score}`, textStyle);
    
    // Length
    this.lengthText = this.add.text(20, 50, `Length: ${this.snake.getLength()}`, textStyle);
    
    // Speed
    this.speedText = this.add.text(20, 80, `Speed: ${Math.round(this.gameState.currentSpeed)}`, textStyle);

    // High score (top right)
    if (this.gameState.highScore > 0) {
      this.add.text(
        GameConfig.GAME_WIDTH - 20, 
        20, 
        `High Score: ${this.gameState.highScore}`, 
        textStyle
      ).setOrigin(1, 0);
    }

    // Pause instructions
    this.add.text(
      GameConfig.GAME_WIDTH / 2,
      GameConfig.GAME_HEIGHT - 20,
      'Press ESC to pause',
      {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5, 1).setAlpha(0.5);

    // Set up pause key
    this.input.keyboard?.on('keydown-ESC', () => {
      this.togglePause();
    });
  }

  private updateUI() {
    this.scoreText.setText(`Score: ${this.gameState.score}`);
    this.lengthText.setText(`Length: ${this.snake.getLength()}`);
    this.speedText.setText(`Speed: ${Math.round(this.gameState.currentSpeed)}`);
  }

  private togglePause() {
    this.gameState.isPaused = !this.gameState.isPaused;

    if (this.gameState.isPaused) {
      // Show pause overlay
      const pauseOverlay = this.add.rectangle(
        0, 0,
        GameConfig.GAME_WIDTH,
        GameConfig.GAME_HEIGHT,
        0x000000, 0.7
      ).setOrigin(0);

      const pauseText = this.add.text(
        GameConfig.GAME_WIDTH / 2,
        GameConfig.GAME_HEIGHT / 2,
        'PAUSED',
        {
          fontSize: '48px',
          fontFamily: GameConfig.UI_FONT_FAMILY,
          color: GameConfig.UI_TEXT
        }
      ).setOrigin(0.5);

      pauseOverlay.setName('pauseOverlay');
      pauseText.setName('pauseText');
    } else {
      // Remove pause overlay
      this.children.getByName('pauseOverlay')?.destroy();
      this.children.getByName('pauseText')?.destroy();
    }
  }

  private gameOver() {
    if (this.gameState.isGameOver) return;
    
    this.gameState.isGameOver = true;

    // Update high score
    if (this.gameState.score > this.gameState.highScore) {
      this.gameState.highScore = this.gameState.score;
      localStorage.setItem(GameConfig.HIGH_SCORE_KEY, this.gameState.score.toString());
    }

    // Death animation
    this.snake.die();

    // Wait for animation then transition to game over scene
    this.time.delayedCall(1500, () => {
      this.scene.start('GameOverScene', {
        score: this.gameState.score,
        highScore: this.gameState.highScore,
        length: this.snake.getLength()
      });
    });
  }

  private playCollectSound() {
    // Add sound effect here when assets are loaded
    // this.sound.play('collect');
  }

  shutdown() {
    // Clean up
    this.snake?.destroy();
    this.food?.destroy();
  }
}