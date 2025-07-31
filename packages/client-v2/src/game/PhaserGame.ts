import Phaser from 'phaser';
import { HelloWorldScene } from './scenes/HelloWorldScene';

export interface PhaserGameConfig {
  parent: string | HTMLElement;
  width?: number;
  height?: number;
}

export class PhaserGameManager {
  private game: Phaser.Game | null = null;

  public init(config: PhaserGameConfig): Phaser.Game {
    const gameConfig: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: config.width || 800,
      height: config.height || 600,
      parent: config.parent,
      backgroundColor: '#2c3e50',
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scene: [HelloWorldScene],
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
    };

    this.game = new Phaser.Game(gameConfig);
    return this.game;
  }

  public destroy(): void {
    if (this.game) {
      this.game.destroy(true);
      this.game = null;
    }
  }

  public getGame(): Phaser.Game | null {
    return this.game;
  }
}