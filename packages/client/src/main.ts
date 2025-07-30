import Phaser from 'phaser';
import { gameConfig } from './config';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';

// Add scenes to the game configuration
gameConfig.scene = [MenuScene, GameScene, GameOverScene];

// Create the game
const game = new Phaser.Game(gameConfig);

// Export the game instance if needed
export { game };