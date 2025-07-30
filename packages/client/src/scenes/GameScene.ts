import Phaser from 'phaser';
import { Snake } from '../entities/Snake';
import { Food } from '../entities/Food';
import { Boundary } from '../entities/Boundary';
import { GameState } from '../types';
import { GameConfig } from '../utils/GameConfig';

export class GameScene extends Phaser.Scene {
  private snake!: Snake;
  private food!: Food;
  private boundary!: Boundary;
  private gameState: GameState = {
    score: 0,
    highScore: 0,
    isGameOver: false,
    isPaused: false,
    currentSpeed: GameConfig.SNAKE_INITIAL_SPEED
  };
  private scoreText!: Phaser.GameObjects.Text;
  private lengthText!: Phaser.GameObjects.Text;
  private zoneText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private minimap!: Phaser.Cameras.Scene2D.Camera;
  private minimapBg!: Phaser.GameObjects.Rectangle;

  constructor() {
    super({ key: 'GameScene' });
  }
  
  init() {
    // Ensure clean initialization
    this.gameState = {
      score: 0,
      highScore: 0,
      isGameOver: false,
      isPaused: false,
      currentSpeed: GameConfig.SNAKE_INITIAL_SPEED
    };
  }

  create() {
    // Load and preserve high score
    const savedHighScore = localStorage.getItem(GameConfig.HIGH_SCORE_KEY);
    this.gameState.highScore = savedHighScore ? parseInt(savedHighScore) : 0;

    // Set up game world bounds
    this.physics.world.setBounds(0, 0, GameConfig.WORLD_WIDTH, GameConfig.WORLD_HEIGHT);
    
    // Set up main camera
    this.cameras.main.setBounds(0, 0, GameConfig.WORLD_WIDTH, GameConfig.WORLD_HEIGHT);
    this.cameras.main.setBackgroundColor(GameConfig.COLORS.BACKGROUND);
    
    // Create grid for the entire world
    this.createGrid();

    // Create entities
    this.snake = new Snake(this, GameConfig.WORLD_WIDTH / 2, GameConfig.WORLD_HEIGHT / 2);
    this.boundary = new Boundary(this);
    this.food = new Food(this);
    this.food.spawnInitialFood();

    // Make camera follow snake (center at snake position initially)
    const head = this.snake.getHead();
    this.cameras.main.centerOn(head.x, head.y);

    // Create UI (fixed to camera)
    this.createUI();
    
    // Create minimap
    this.createMinimap();

    // Set up keyboard input
    this.cursors = this.input.keyboard!.createCursorKeys();
  }

  update(time: number, delta: number) {
    if (this.gameState.isGameOver || this.gameState.isPaused) return;

    // Handle keyboard input
    const left = this.cursors.left?.isDown || false;
    const right = this.cursors.right?.isDown || false;
    this.snake.setTurning(left, right);

    // Update entities
    this.snake.update(delta);
    this.boundary.update();
    this.food.update();

    // Update camera to follow snake head
    const head = this.snake.getHead();
    this.cameras.main.centerOn(head.x, head.y);

    // Check collisions
    this.checkCollisions();

    // Update UI
    this.updateUI();
  }

  private checkCollisions() {
    const snakeHead = this.snake.getHead();
    
    // Check boundary collision
    if (this.boundary.checkCollision(snakeHead.x, snakeHead.y, GameConfig.SNAKE_SEGMENT_SIZE)) {
      this.gameOver();
      return;
    }

    // Check food collision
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

    const gridSize = 100;
    
    // Vertical lines
    for (let x = 0; x <= GameConfig.WORLD_WIDTH; x += gridSize) {
      graphics.moveTo(x, 0);
      graphics.lineTo(x, GameConfig.WORLD_HEIGHT);
    }

    // Horizontal lines
    for (let y = 0; y <= GameConfig.WORLD_HEIGHT; y += gridSize) {
      graphics.moveTo(0, y);
      graphics.lineTo(GameConfig.WORLD_WIDTH, y);
    }

    graphics.strokePath();
  }

  private createUI() {
    const textStyle = {
      fontSize: GameConfig.UI_FONT_SIZE,
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: GameConfig.UI_TEXT
    };

    // Score (fixed to camera)
    this.scoreText = this.add.text(20, 20, `Score: ${this.gameState.score}`, textStyle)
      .setScrollFactor(0);
    
    // Length
    this.lengthText = this.add.text(20, 50, `Length: ${this.snake.getLength()}`, textStyle)
      .setScrollFactor(0);
    
    // Zone info
    this.zoneText = this.add.text(20, 80, `Zone: Phase 1`, textStyle)
      .setScrollFactor(0);
    
    // Timer
    this.timerText = this.add.text(20, 110, `Next shrink: 30s`, textStyle)
      .setScrollFactor(0);

    // High score (top right)
    if (this.gameState.highScore > 0) {
      this.add.text(
        GameConfig.VIEWPORT_WIDTH - 20, 
        20, 
        `High Score: ${this.gameState.highScore}`, 
        textStyle
      ).setOrigin(1, 0).setScrollFactor(0);
    }

    // Game controls instructions
    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT - 20,
      'Arrow Keys to turn | ESC to pause | M for menu',
      {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5, 1).setAlpha(0.5).setScrollFactor(0);

    // Clean up any existing keyboard listeners
    this.input.keyboard?.removeAllListeners();
    
    // Set up keyboard controls
    this.input.keyboard?.on('keydown-ESC', () => {
      this.togglePause();
    });

    this.input.keyboard?.on('keydown-M', () => {
      this.scene.start('MenuScene');
    });
  }

  private updateUI() {
    this.scoreText.setText(`Score: ${this.gameState.score}`);
    this.lengthText.setText(`Length: ${this.snake.getLength()}`);
    this.zoneText.setText(`Zone: Phase ${this.boundary.getShrinkCount() + 1}`);
    
    const timeUntilShrink = Math.ceil(this.boundary.getTimeUntilNextShrink() / 1000);
    this.timerText.setText(`Next shrink: ${timeUntilShrink}s`);
    
    if (timeUntilShrink <= 5) {
      this.timerText.setColor('#FFAA00');
    } else {
      this.timerText.setColor(GameConfig.UI_TEXT);
    }
  }
  
  private createMinimap() {
    const minimapSize = 200;
    const minimapX = GameConfig.VIEWPORT_WIDTH - minimapSize - 20;
    const minimapY = GameConfig.VIEWPORT_HEIGHT - minimapSize - 20;
    
    // Create minimap background
    this.minimapBg = this.add.rectangle(
      minimapX + minimapSize / 2,
      minimapY + minimapSize / 2,
      minimapSize,
      minimapSize,
      0x000000,
      0.7
    ).setScrollFactor(0).setDepth(10);
    
    // Remove existing minimap if any
    const existingMinimap = this.cameras.getCamera('minimap');
    if (existingMinimap) {
      this.cameras.remove(existingMinimap);
    }
    
    // Create minimap camera
    this.minimap = this.cameras.add(minimapX, minimapY, minimapSize, minimapSize)
      .setZoom(minimapSize / GameConfig.WORLD_WIDTH)
      .setName('minimap')
      .setBackgroundColor(0x002200);
    
    // Minimap border
    this.add.rectangle(
      minimapX + minimapSize / 2,
      minimapY + minimapSize / 2,
      minimapSize,
      minimapSize
    ).setStrokeStyle(2, 0x00FF00).setScrollFactor(0).setDepth(11).setFillStyle();
  }

  private togglePause() {
    this.gameState.isPaused = !this.gameState.isPaused;

    if (this.gameState.isPaused) {
      // Show pause overlay (fixed to camera)
      const pauseOverlay = this.add.rectangle(
        GameConfig.VIEWPORT_WIDTH / 2,
        GameConfig.VIEWPORT_HEIGHT / 2,
        GameConfig.VIEWPORT_WIDTH,
        GameConfig.VIEWPORT_HEIGHT,
        0x000000, 0.7
      ).setScrollFactor(0);

      const pauseText = this.add.text(
        GameConfig.VIEWPORT_WIDTH / 2,
        GameConfig.VIEWPORT_HEIGHT / 2,
        'PAUSED',
        {
          fontSize: '48px',
          fontFamily: GameConfig.UI_FONT_FAMILY,
          color: GameConfig.UI_TEXT
        }
      ).setOrigin(0.5).setScrollFactor(0);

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
    // Stop camera following
    this.cameras.main.stopFollow();
    
    // Clean up entities
    if (this.snake) {
      this.snake.destroy();
    }
    if (this.food) {
      this.food.destroy();
    }
    if (this.boundary) {
      this.boundary.destroy();
    }
    
    // Remove minimap camera if it exists
    if (this.minimap) {
      this.cameras.remove(this.minimap);
    }
  }
}