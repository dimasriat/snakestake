import Phaser from 'phaser';
import { GameConfig } from '../utils/GameConfig';

export class MenuScene extends Phaser.Scene {
  private highScore: number = 0;

  constructor() {
    super({ key: 'MenuScene' });
  }

  create() {
    // Load high score
    const savedHighScore = localStorage.getItem(GameConfig.HIGH_SCORE_KEY);
    this.highScore = savedHighScore ? parseInt(savedHighScore) : 0;

    // Create background
    this.cameras.main.setBackgroundColor(GameConfig.COLORS.BACKGROUND);

    // Add grid pattern
    this.createGrid();

    // Title
    const title = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 3,
      'SNAKE STAKE',
      {
        fontSize: '64px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT,
        fontStyle: 'bold'
      }
    ).setOrigin(0.5);

    // Add title animation
    this.tweens.add({
      targets: title,
      scale: { from: 0.8, to: 1.1 },
      duration: 2000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Play button
    const playButton = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      200,
      60,
      GameConfig.COLORS.SNAKE_HEAD
    ).setInteractive({ useHandCursor: true });

    const playText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      'PLAY',
      {
        fontSize: '32px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5);

    // Play button hover effect
    playButton.on('pointerover', () => {
      playButton.setScale(1.1);
      playText.setScale(1.1);
    });

    playButton.on('pointerout', () => {
      playButton.setScale(1);
      playText.setScale(1);
    });

    playButton.on('pointerdown', () => {
      this.scene.start('GameScene');
    });

    // High score display
    if (this.highScore > 0) {
      this.add.text(
        GameConfig.VIEWPORT_WIDTH / 2,
        GameConfig.VIEWPORT_HEIGHT * 0.7,
        `High Score: ${this.highScore}`,
        {
          fontSize: '24px',
          fontFamily: GameConfig.UI_FONT_FAMILY,
          color: GameConfig.UI_TEXT
        }
      ).setOrigin(0.5);
    }

    // Instructions
    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT * 0.85,
      'Use Arrow Keys to turn left and right',
      {
        fontSize: '18px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5).setAlpha(0.7);

    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT * 0.9,
      'Survive the shrinking zone! Eat food to grow.',
      {
        fontSize: '18px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5).setAlpha(0.7);

    // Add some decorative snakes
    this.createDecorativeSnake();
  }

  private createGrid() {
    const graphics = this.add.graphics();
    graphics.lineStyle(1, GameConfig.COLORS.GRID, 0.3);

    const gridSize = 50;
    
    // Vertical lines
    for (let x = 0; x <= GameConfig.VIEWPORT_WIDTH; x += gridSize) {
      graphics.moveTo(x, 0);
      graphics.lineTo(x, GameConfig.VIEWPORT_HEIGHT);
    }

    // Horizontal lines
    for (let y = 0; y <= GameConfig.VIEWPORT_HEIGHT; y += gridSize) {
      graphics.moveTo(0, y);
      graphics.lineTo(GameConfig.VIEWPORT_WIDTH, y);
    }

    graphics.strokePath();
  }

  private createDecorativeSnake() {
    const snakeY = GameConfig.VIEWPORT_HEIGHT * 0.6;
    const segmentCount = 8;
    const segmentSize = 20;
    const amplitude = 30;

    for (let i = 0; i < segmentCount; i++) {
      const x = (GameConfig.VIEWPORT_WIDTH * 0.3) + (i * segmentSize * 2);
      const y = snakeY + Math.sin(i * 0.5) * amplitude;
      const color = i === 0 ? GameConfig.COLORS.SNAKE_HEAD : GameConfig.COLORS.SNAKE_BODY;
      
      const segment = this.add.circle(x, y, segmentSize, color);
      segment.setAlpha(0.6);

      this.tweens.add({
        targets: segment,
        y: y + Math.sin(i * 0.5 + Math.PI) * amplitude,
        duration: 2000 + (i * 100),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }
  }
}