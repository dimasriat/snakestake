import Phaser from 'phaser';
import { GameConfig } from '../utils/GameConfig';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create() {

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


    // Quick Matchmaking button
    const quickMatchButton = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2 - 60,
      250,
      50,
      0x00FF88  // Green color for quick match
    ).setInteractive({ useHandCursor: true });

    const quickMatchText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2 - 60,
      'QUICK MATCHMAKING',
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5);
    
    // Create Custom Room button (formerly Staked Room)
    const createCustomRoomButton = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      250,
      50,
      0xFFD700  // Gold color for custom rooms
    ).setInteractive({ useHandCursor: true });

    const createCustomRoomText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      'CREATE CUSTOM ROOM',
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#000000'  // Black text on gold
      }
    ).setOrigin(0.5);

    // Join Room button
    const joinRoomButton = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2 + 60,
      250,
      50,
      0x0088ff
    ).setInteractive({ useHandCursor: true });

    const joinRoomText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2 + 60,
      'JOIN ROOM',
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5);

    // Button hover effects
    [quickMatchButton, createCustomRoomButton, joinRoomButton].forEach((button, index) => {
      const texts = [quickMatchText, createCustomRoomText, joinRoomText];
      const text = texts[index];
      
      button.on('pointerover', () => {
        button.setScale(1.05);
        text.setScale(1.05);
      });

      button.on('pointerout', () => {
        button.setScale(1);
        text.setScale(1);
      });
    });

    quickMatchButton.on('pointerdown', () => {
      console.log('🎮 QUICK MATCHMAKING button clicked - starting MatchmakingScene');
      this.scene.start('MatchmakingScene');
    });
    
    createCustomRoomButton.on('pointerdown', () => {
      console.log('💰 CREATE CUSTOM ROOM button clicked - starting RoomSelectionScene with stakes');
      this.scene.start('RoomSelectionScene', { mode: 'create', staked: true });
    });

    joinRoomButton.on('pointerdown', () => {
      console.log('🚪 JOIN ROOM button clicked - starting RoomSelectionScene');
      this.scene.start('RoomSelectionScene', { mode: 'join' });
    });


    // Instructions
    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT * 0.8,
      'Compete with other players in real-time!',
      {
        fontSize: '18px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: GameConfig.UI_TEXT
      }
    ).setOrigin(0.5).setAlpha(0.7);

    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT * 0.85,
      'Use Arrow Keys to turn • Survive the shrinking zone!',
      {
        fontSize: '16px',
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