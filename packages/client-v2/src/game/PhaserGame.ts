import Phaser from 'phaser';
import { PreloadScene } from './scenes/PreloadScene';
import { MenuScene } from './scenes/MenuScene';
import { RoomSelectionScene } from './scenes/RoomSelectionScene';
import { MultiplayerGameScene } from './scenes/MultiplayerGameScene';
import { MatchmakingScene } from './scenes/MatchmakingScene';
import { GameConfig } from './utils/GameConfig';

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
      width: config.width || GameConfig.VIEWPORT_WIDTH,
      height: config.height || GameConfig.VIEWPORT_HEIGHT,
      parent: config.parent,
      backgroundColor: GameConfig.COLORS.BACKGROUND,
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scene: [PreloadScene, MenuScene, RoomSelectionScene, MultiplayerGameScene, MatchmakingScene],
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: config.width || GameConfig.VIEWPORT_WIDTH,
        height: config.height || GameConfig.VIEWPORT_HEIGHT,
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