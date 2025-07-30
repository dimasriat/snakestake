import Phaser from 'phaser';
import { gameConfig } from './config';
import { HelloWorldScene } from './scenes/HelloWorldScene';

// Add scenes to the game configuration
gameConfig.scene = [HelloWorldScene];

// Create the game
const game = new Phaser.Game(gameConfig);

// Export the game instance if needed
export { game };