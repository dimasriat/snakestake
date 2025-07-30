import Phaser from 'phaser';
import { GameConfig } from '../utils/GameConfig';

export class GameOverScene extends Phaser.Scene {
  private score: number = 0;
  private highScore: number = 0;
  private length: number = 0;

  constructor() {
    super({ key: 'GameOverScene' });
  }

  init(data: { score: number; highScore: number; length: number }) {
    this.score = data.score || 0;
    this.highScore = data.highScore || 0;
    this.length = data.length || 0;
  }

  create() {
    // Background
    this.cameras.main.setBackgroundColor(GameConfig.COLORS.BACKGROUND);
    this.createGrid();

    // Game Over text
    const gameOverText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 4,
      'GAME OVER',
      {
        fontSize: '64px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#FF5252',
        fontStyle: 'bold'
      }
    ).setOrigin(0.5);

    // Fade in animation
    gameOverText.setAlpha(0);
    this.tweens.add({
      targets: gameOverText,
      alpha: 1,
      duration: 500,
      ease: 'Power2'
    });

    // Score display
    const scoreY = GameConfig.VIEWPORT_HEIGHT / 2.5;
    
    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      scoreY,
      `Final Score: ${this.score}`,
      {
        fontSize: '36px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5);

    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      scoreY + 50,
      `Snake Length: ${this.length}`,
      {
        fontSize: '28px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5);

    // New high score celebration
    if (this.score === this.highScore && this.score > 0) {
      const newHighScoreText = this.add.text(
        GameConfig.VIEWPORT_WIDTH / 2,
        scoreY + 100,
        'NEW HIGH SCORE!',
        {
          fontSize: '32px',
          fontFamily: GameConfig.UI_FONT_FAMILY,
          color: '#FFD700',
          fontStyle: 'bold'
        }
      ).setOrigin(0.5);

      // Pulsing animation
      this.tweens.add({
        targets: newHighScoreText,
        scale: { from: 0.8, to: 1.2 },
        duration: 1000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    } else if (this.highScore > 0) {
      this.add.text(
        GameConfig.VIEWPORT_WIDTH / 2,
        scoreY + 100,
        `High Score: ${this.highScore}`,
        {
          fontSize: '24px',
          fontFamily: GameConfig.UI_FONT_FAMILY,
          color: GameConfig.UI_TEXT
        }
      ).setOrigin(0.5).setAlpha(0.7);
    }

    // Buttons
    const buttonY = GameConfig.VIEWPORT_HEIGHT * 0.7;

    // Play Again button
    const playAgainButton = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2 - 120,
      buttonY,
      200,
      60,
      GameConfig.COLORS.SNAKE_HEAD
    ).setInteractive({ useHandCursor: true });

    const playAgainText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2 - 120,
      buttonY,
      'PLAY AGAIN',
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5);

    // Menu button
    const menuButton = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2 + 120,
      buttonY,
      200,
      60,
      0x666666
    ).setInteractive({ useHandCursor: true });

    const menuText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2 + 120,
      buttonY,
      'MAIN MENU',
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5);

    // Button interactions
    this.setupButton(playAgainButton, playAgainText, () => {
      this.scene.start('GameScene');
    });

    this.setupButton(menuButton, menuText, () => {
      this.scene.start('MenuScene');
    });

    // Stats
    this.createStats();
  }

  private setupButton(
    button: Phaser.GameObjects.Rectangle,
    text: Phaser.GameObjects.Text,
    onClick: () => void
  ) {
    button.on('pointerover', () => {
      button.setScale(1.1);
      text.setScale(1.1);
    });

    button.on('pointerout', () => {
      button.setScale(1);
      text.setScale(1);
    });

    button.on('pointerdown', onClick);
  }

  private createGrid() {
    const graphics = this.add.graphics();
    graphics.lineStyle(1, GameConfig.COLORS.GRID, 0.1);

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

  private createStats() {
    const statsY = GameConfig.VIEWPORT_HEIGHT * 0.85;
    const foodEaten = Math.floor(this.score / GameConfig.POINTS_PER_FOOD);
    const specialFoodEaten = Math.floor((this.score % GameConfig.POINTS_PER_SPECIAL) / GameConfig.POINTS_PER_FOOD);

    const statsText = `Food Eaten: ${foodEaten} | Special Food: ${specialFoodEaten}`;
    
    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      statsY,
      statsText,
      {
        fontSize: '18px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5).setAlpha(0.7);
  }
}