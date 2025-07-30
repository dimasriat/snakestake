import Phaser from 'phaser';

import { GameConfig } from './utils/GameConfig';

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GameConfig.VIEWPORT_WIDTH,
  height: GameConfig.VIEWPORT_HEIGHT,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false
    }
  },
  scene: []
};