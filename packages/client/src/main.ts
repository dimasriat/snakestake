import Phaser from 'phaser';
import { gameConfig } from './config';
import { PreloadScene } from './scenes/PreloadScene';
import { MenuScene } from './scenes/MenuScene';
import { MultiplayerGameScene } from './scenes/MultiplayerGameScene';
import { RoomSelectionScene } from './scenes/RoomSelectionScene';

// Add scenes to the game configuration (PreloadScene first to load fonts)
gameConfig.scene = [PreloadScene, MenuScene, RoomSelectionScene, MultiplayerGameScene];

// Create the game
const game = new Phaser.Game(gameConfig);

// Export the game instance if needed
export { game };