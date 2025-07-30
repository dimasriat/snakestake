import Phaser from 'phaser';
import { GameConfig } from '../utils/GameConfig';

export class PreloadScene extends Phaser.Scene {
  private loadingText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload() {
    // Set background color
    this.cameras.main.setBackgroundColor(GameConfig.COLORS.BACKGROUND);

    // Create loading text
    this.loadingText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      'Loading...',
      {
        fontSize: '32px',
        color: GameConfig.UI_TEXT,
        fontFamily: 'Arial, sans-serif' // Use default font for loading screen
      }
    ).setOrigin(0.5);

    // Load the custom font
    this.load.font('m6x11', '/assets/m6x11.ttf');
    
    // Optional: Add loading progress
    this.load.on('progress', (value: number) => {
      this.loadingText.setText(`Loading... ${Math.round(value * 100)}%`);
    });

    this.load.on('complete', () => {
      this.loadingText.setText('Ready!');
    });
  }

  create() {
    // Wait a moment then go to menu scene
    this.time.delayedCall(500, () => {
      this.scene.start('MenuScene');
    });
  }
}