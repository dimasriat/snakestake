import Phaser from 'phaser';
import type { NetworkManager } from '../network/NetworkManager';
import type { GameStateUpdate, PlayerInput } from '@snakestake/shared';
import { GAME_CONSTANTS } from '@snakestake/shared';
import { MultiplayerBoundary } from '../entities/MultiplayerBoundary';
import { GameConfig } from '../utils/GameConfig';

interface RemotePlayer {
  id: string;
  name: string;
  headSprite: Phaser.GameObjects.Arc;
  bodySprites: Phaser.GameObjects.Arc[];
  nameText: Phaser.GameObjects.Text;
  currentAngle?: number; // Store current angle for debug display
}

interface RemoteFood {
  id: string;
  sprite: Phaser.GameObjects.Arc;
}

export class MultiplayerGameScene extends Phaser.Scene {
  private networkManager!: NetworkManager;
  private players: Map<string, RemotePlayer> = new Map();
  private food: Map<string, RemoteFood> = new Map();
  private myPlayerId: string | null = null;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private boundary!: MultiplayerBoundary;
  
  // Debug overlay
  private debugContainer!: Phaser.GameObjects.Container;
  private debugText!: Phaser.GameObjects.Text;
  private debugLog: string[] = [];
  private showDebug: boolean = false;
  
  // Connection lines for debug mode
  private connectionLines!: Phaser.GameObjects.Graphics;
  
  // UI elements
  private scoreText!: Phaser.GameObjects.Text;
  private leaderboardText!: Phaser.GameObjects.Text;
  private connectionStatus!: Phaser.GameObjects.Text;
  private connectionErrorOverlay?: Phaser.GameObjects.Rectangle;
  private connectionErrorText?: Phaser.GameObjects.Text;
  private reconnectButton?: Phaser.GameObjects.Rectangle;
  private reconnectButtonText?: Phaser.GameObjects.Text;
  
  // Input state
  private currentInput: PlayerInput = {
    turningLeft: false,
    turningRight: false,
    boosting: false,
    timestamp: Date.now()
  };
  
  constructor() {
    super({ key: 'MultiplayerGameScene' });
  }
  
  init(data: any) {
    if (data.networkManager) {
      this.networkManager = data.networkManager;
      console.log('Using existing network manager from room selection');
    }
  }
  
  create() {
    console.log('Creating multiplayer game scene');
    
    // Set up world bounds
    this.physics.world.setBounds(0, 0, GAME_CONSTANTS.WORLD_WIDTH, GAME_CONSTANTS.WORLD_HEIGHT);
    this.cameras.main.setBounds(0, 0, GAME_CONSTANTS.WORLD_WIDTH, GAME_CONSTANTS.WORLD_HEIGHT);
    this.cameras.main.setBackgroundColor(GAME_CONSTANTS.COLORS.BACKGROUND);
    
    // Create grid
    this.createGrid();
    
    // Create boundary
    this.boundary = new MultiplayerBoundary(this);
    
    // Create UI
    this.createUI();
    
    // Create connection lines graphics for debug mode
    this.connectionLines = this.add.graphics();
    this.connectionLines.setDepth(20); // Above everything
    this.connectionLines.setVisible(false); // Hidden by default
    
    // Create a test circle to verify rendering works
    const testCircle = this.add.circle(
      GAME_CONSTANTS.WORLD_WIDTH / 2,
      GAME_CONSTANTS.WORLD_HEIGHT / 2,
      50,
      0xff0000
    );
    testCircle.setDepth(100);
    console.log('Created test circle at center of world:', testCircle);
    
    // Set up keyboard input
    this.cursors = this.input.keyboard!.createCursorKeys();
    
    // M key to return to menu
    this.input.keyboard?.on('keydown-M', () => {
      console.log('🔑 M key pressed - returning to menu from game');
      try {
        this.networkManager.disconnect();
        console.log('✅ NetworkManager disconnected from game scene');
      } catch (error) {
        console.warn('⚠️ Error disconnecting NetworkManager from game scene:', error);
      }
      console.log('🎬 Starting MenuScene from game');
      this.scene.start('MenuScene');
    });
    
    // D key to toggle debug overlay
    this.input.keyboard?.on('keydown-D', () => {
      this.toggleDebugOverlay();
    });
    
    // C key to copy debug log to clipboard
    this.input.keyboard?.on('keydown-C', () => {
      if (this.showDebug) {
        const debugData = this.debugLog.join('\n');
        navigator.clipboard.writeText(debugData).then(() => {
          this.addDebugLog('Debug log copied to clipboard!');
          this.updateDebugOverlay();
        });
      }
    });
    
    // Set up network manager (if not already provided)
    if (!this.networkManager) {
      const { NetworkManager } = require('../network/NetworkManager');
      this.networkManager = new NetworkManager();
    }
    this.setupNetworkHandlers();
  }
  
  private setupNetworkHandlers() {
    this.networkManager.on('connected', () => {
      console.log('🎮 Game scene: Connected to server');
      this.connectionStatus.setText('Connected - Joining game...').setColor('#ffff00');
    });
    
    this.networkManager.on('disconnected', (reason: string) => {
      console.log('❌ Game scene: Disconnected:', reason);
      this.connectionStatus.setText(`Disconnected: ${reason}`).setColor('#ff0000');
      this.showConnectionError('Connection lost. Click to reconnect.', true);
    });
    
    this.networkManager.on('connectionError', (error: any) => {
      console.error('🚫 Game scene: Connection error:', error);
      this.connectionStatus.setText('Connection Failed').setColor('#ff0000');
      this.showConnectionError(`Failed to connect: ${error.message}. Click to retry.`, true);
    });
    
    this.networkManager.on('connectionTimeout', () => {
      console.error('⏰ Game scene: Connection timeout');
      this.connectionStatus.setText('Connection Timeout').setColor('#ff0000');
      this.showConnectionError('Server is not responding. Click to retry.', true);
    });
    
    this.networkManager.on('roomJoined', (data: any) => {
      console.log('🎮 Game scene: Successfully joined room:', data.roomCode, 'as player:', data.playerId);
      this.myPlayerId = data.playerId;
      this.connectionStatus.setText('Playing').setColor('#00ff00');
      this.hideConnectionError();
    });
    
    this.networkManager.on('gameState', (gameState: GameStateUpdate) => {
      this.updateGameState(gameState);
    });
    
    this.networkManager.on('playerDied', (data: any) => {
      console.log('💀 Player died:', data.playerId);
      if (data.playerId === this.myPlayerId) {
        this.showDeathScreen();
      }
    });
    
    this.networkManager.on('error', (message: string) => {
      console.error('⚠️ Network error:', message);
      this.connectionStatus.setText(`Error: ${message}`).setColor('#ff0000');
    });
    
    this.networkManager.on('debugInfo', (data: any) => {
      this.addDebugLog(`[${data.event}] Player: ${data.playerId}`);
      
      if (data.event === 'death') {
        this.addDebugLog(`Death reason: ${data.reason}`);
        this.addDebugLog(`Position: (${data.position.x.toFixed(2)}, ${data.position.y.toFixed(2)})`);
        this.addDebugLog(`Alive time: ${data.details.aliveTime}ms`);
      } else if (data.event === 'spawn') {
        this.addDebugLog(`Spawn at: (${data.position.x.toFixed(2)}, ${data.position.y.toFixed(2)})`);
        this.addDebugLog(`Angle: ${data.details.angle.toFixed(2)} rad`);
        this.addDebugLog(`Safe margin: ${data.details.safeMargin}`);
      }
      
      this.updateDebugOverlay();
    });
  }
  
  private updateGameState(gameState: GameStateUpdate) {
    // Update players
    this.updatePlayers(gameState.players);
    
    // Update food
    this.updateFood(gameState.food);
    
    // Update leaderboard
    this.updateLeaderboard(gameState.leaderboard);
    
    // Update boundary if present
    if (gameState.boundary) {
      this.boundary.updateFromServer(gameState.boundary);
    }
    
    // Update camera to follow own player - use yourId from server
    if (gameState.yourId) {
      const myPlayer = gameState.players.find(p => p.id === gameState.yourId);
      if (myPlayer && myPlayer.isAlive) {
        // Debug camera movement
        console.log(`Moving camera to player ${gameState.yourId} at (${myPlayer.head.x}, ${myPlayer.head.y})`);
        console.log(`Current camera position: (${this.cameras.main.scrollX}, ${this.cameras.main.scrollY})`);
        
        this.cameras.main.centerOn(myPlayer.head.x, myPlayer.head.y);
        
        // Update score display
        this.scoreText.setText(`Score: ${myPlayer.score} | Length: ${myPlayer.segments.length}`);
        
        // Store myPlayerId if not set
        if (!this.myPlayerId) {
          this.myPlayerId = gameState.yourId;
          console.log('Set myPlayerId to:', this.myPlayerId);
        }
      }
    } else {
      console.log('No yourId in gameState!');
    }
  }
  
  private updatePlayers(playersData: any[]) {
    // Log opponent angle data reception
    const opponents = playersData.filter(p => p.id !== this.myPlayerId);
    if (opponents.length > 0) {
      console.log(`📊 Received data for ${opponents.length} opponents:`);
      opponents.forEach(opponent => {
        const angleInfo = opponent.angle !== undefined 
          ? `${opponent.angle.toFixed(2)} rad (${(opponent.angle * 180 / Math.PI).toFixed(1)}°)`
          : 'NO ANGLE DATA';
        console.log(`  - ${opponent.id.substring(0, 8)}: angle=${angleInfo}, alive=${opponent.isAlive}`);
      });
    }
    
    // Remove disconnected players
    this.players.forEach((player, id) => {
      if (!playersData.find(p => p.id === id)) {
        this.removePlayer(id);
      }
    });
    
    // Update existing players and add new ones
    playersData.forEach(playerData => {
      let player = this.players.get(playerData.id);
      
      if (!player) {
        // Create new player
        player = this.createRemotePlayer(playerData);
        this.players.set(playerData.id, player);
      }
      
      // Update player visuals
      this.updateRemotePlayer(player, playerData);
    });
    
    // Draw connection lines between all snake heads (debug mode only)
    this.drawConnectionLines();
  }
  
  private createRemotePlayer(playerData: any): RemotePlayer {
    // Debug logging
    console.log(`Creating player ${playerData.id} with color: 0x${playerData.color.toString(16)}`);
    console.log(`Position: (${playerData.head.x}, ${playerData.head.y})`);
    console.log(`Segments:`, playerData.segments);
    
    const headSprite = this.add.circle(
      playerData.head.x,
      playerData.head.y,
      GAME_CONSTANTS.SNAKE_SEGMENT_SIZE,
      playerData.color
    );
    
    // Make sure the sprite is on top
    headSprite.setDepth(10);
    
    // Add stroke for better visibility
    headSprite.setStrokeStyle(3, playerData.color, 1);
    
    // Ensure sprite is visible
    headSprite.setVisible(true);
    headSprite.setAlpha(1);
    
    // Add a bright fill to ensure visibility
    headSprite.setFillStyle(playerData.color, 1);
    
    const nameText = this.add.text(
      playerData.head.x,
      playerData.head.y - 30,
      playerData.name,
      {
        fontSize: '14px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 2
      }
    ).setOrigin(0.5).setDepth(11);
    
    
    // Debug sprite creation
    console.log(`Head sprite created:`, headSprite);
    console.log(`- Position: (${headSprite.x}, ${headSprite.y})`);
    console.log(`- Visible: ${headSprite.visible}`);
    console.log(`- Alpha: ${headSprite.alpha}`);
    console.log(`- Depth: ${headSprite.depth}`);
    
    return {
      id: playerData.id,
      name: playerData.name,
      headSprite,
      bodySprites: [],
      nameText
    };
  }
  
  private drawConnectionLines() {
    this.connectionLines.clear();
    
    if (!this.showDebug) {
      return; // Don't draw lines if debug mode is off
    }
    
    this.connectionLines.lineStyle(2, 0xff00ff, 0.7); // Thin magenta lines
    
    // Get all players including local player
    const allPlayers: Array<{id: string, x: number, y: number}> = [];
    
    // Add remote players
    this.players.forEach((player, playerId) => {
      if (player.headSprite.visible) {
        allPlayers.push({
          id: playerId,
          x: player.headSprite.x,
          y: player.headSprite.y
        });
      }
    });
    
    // Draw lines connecting all snake heads to each other
    for (let i = 0; i < allPlayers.length; i++) {
      for (let j = i + 1; j < allPlayers.length; j++) {
        const player1 = allPlayers[i];
        const player2 = allPlayers[j];
        
        // Draw line between the two snake heads
        this.connectionLines.moveTo(player1.x, player1.y);
        this.connectionLines.lineTo(player2.x, player2.y);
      }
    }
    
    this.connectionLines.strokePath();
    console.log(`Drew connection lines between ${allPlayers.length} players`);
  }

  private updateRemotePlayer(player: RemotePlayer, playerData: any) {
    if (!playerData.isAlive) {
      player.headSprite.setVisible(false);
      player.nameText.setVisible(false);
      player.bodySprites.forEach(sprite => sprite.setVisible(false));
      return;
    }
    
    // Update head
    player.headSprite.setPosition(playerData.head.x, playerData.head.y);
    player.headSprite.setVisible(true);
    
    // Update name position
    player.nameText.setPosition(playerData.head.x, playerData.head.y - 30);
    player.nameText.setVisible(true);
    
    // Store angle for debug display
    if (playerData.angle !== undefined) {
      player.currentAngle = playerData.angle;
    } else {
      player.currentAngle = undefined;
    }
    
    // Update body segments
    while (player.bodySprites.length > playerData.segments.length - 1) {
      const sprite = player.bodySprites.pop();
      sprite?.destroy();
    }
    
    while (player.bodySprites.length < playerData.segments.length - 1) {
      const sprite = this.add.circle(0, 0, GAME_CONSTANTS.SNAKE_SEGMENT_SIZE, playerData.color);
      sprite.setAlpha(0.8);
      sprite.setDepth(9);
      sprite.setFillStyle(playerData.color, 0.8);
      player.bodySprites.push(sprite);
    }
    
    // Position body segments
    for (let i = 1; i < playerData.segments.length; i++) {
      const segment = playerData.segments[i];
      const sprite = player.bodySprites[i - 1];
      if (sprite) {
        sprite.setPosition(segment.x, segment.y);
        sprite.setVisible(true);
      }
    }
  }
  
  private updateFood(foodData: any[]) {
    // Remove eaten food
    this.food.forEach((food, id) => {
      if (!foodData.find(f => f.id === id)) {
        food.sprite.destroy();
        this.food.delete(id);
      }
    });
    
    // Add new food
    foodData.forEach(foodItem => {
      if (!this.food.has(foodItem.id)) {
        const sprite = this.add.circle(
          foodItem.x,
          foodItem.y,
          foodItem.size,
          foodItem.color
        );
        
        this.food.set(foodItem.id, { id: foodItem.id, sprite });
      }
    });
  }
  
  private updateLeaderboard(leaderboard: any[]) {
    let leaderboardText = 'Leaderboard:\n';
    leaderboard.slice(0, 5).forEach((entry, index) => {
      const isMe = entry.id === this.myPlayerId;
      const prefix = isMe ? '> ' : '  ';
      leaderboardText += `${prefix}${index + 1}. ${entry.name}: ${entry.score}\n`;
    });
    
    this.leaderboardText.setText(leaderboardText);
  }
  
  private removePlayer(playerId: string) {
    const player = this.players.get(playerId);
    if (player) {
      player.headSprite.destroy();
      player.nameText.destroy();
      player.bodySprites.forEach(sprite => sprite.destroy());
      this.players.delete(playerId);
    }
  }
  
  private createGrid() {
    const graphics = this.add.graphics();
    graphics.lineStyle(1, GAME_CONSTANTS.COLORS.GRID, 0.1);
    
    const gridSize = 100;
    
    for (let x = 0; x <= GAME_CONSTANTS.WORLD_WIDTH; x += gridSize) {
      graphics.moveTo(x, 0);
      graphics.lineTo(x, GAME_CONSTANTS.WORLD_HEIGHT);
    }
    
    for (let y = 0; y <= GAME_CONSTANTS.WORLD_HEIGHT; y += gridSize) {
      graphics.moveTo(0, y);
      graphics.lineTo(GAME_CONSTANTS.WORLD_WIDTH, y);
    }
    
    graphics.strokePath();
  }
  
  private createUI() {
    // Score and length
    this.scoreText = this.add.text(20, 20, 'Score: 0 | Length: 0', {
      fontSize: '20px',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: '#ffffff'
    }).setScrollFactor(0);
    
    // Connection status
    this.connectionStatus = this.add.text(20, 50, 'Connecting...', {
      fontSize: '16px',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: '#ffff00'
    }).setScrollFactor(0);
    
    // Leaderboard
    this.leaderboardText = this.add.text(GameConfig.VIEWPORT_WIDTH - 20, 20, '', {
      fontSize: '14px',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: '#ffffff'
    }).setOrigin(1, 0).setScrollFactor(0);
    
    // Instructions
    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT - 20,
      'Arrow Keys: Turn | Space: Boost | M: Menu | D: Debug',
      {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff'
      }
    ).setOrigin(0.5, 1).setScrollFactor(0).setAlpha(0.7);
    
    // Create debug overlay (hidden by default)
    this.createDebugOverlay();
  }
  
  private showDeathScreen() {
    // Simple death screen - can be enhanced later
    const overlay = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      GameConfig.VIEWPORT_WIDTH,
      GameConfig.VIEWPORT_HEIGHT,
      0x000000,
      0.8
    ).setScrollFactor(0);
    
    const deathText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      'You Died!\nPress R to Respawn',
      {
        fontSize: '32px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ff0000',
        align: 'center'
      }
    ).setOrigin(0.5).setScrollFactor(0);
    
    // Handle respawn
    this.input.keyboard?.once('keydown-R', () => {
      overlay.destroy();
      deathText.destroy();
      
      // Return to menu (death respawn in room mode should be handled differently)
      this.scene.start('MenuScene');
    });
  }
  
  private showConnectionError(message: string, showReconnectButton: boolean = false) {
    // Remove existing error UI
    this.hideConnectionError();
    
    // Create error overlay
    this.connectionErrorOverlay = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      GameConfig.VIEWPORT_WIDTH,
      GameConfig.VIEWPORT_HEIGHT,
      0x000000,
      0.8
    ).setScrollFactor(0);
    
    // Error message
    this.connectionErrorText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2 - 50,
      message,
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ff0000',
        align: 'center',
        wordWrap: { width: GameConfig.VIEWPORT_WIDTH - 100 }
      }
    ).setOrigin(0.5).setScrollFactor(0);
    
    // Reconnect button
    if (showReconnectButton) {
      this.reconnectButton = this.add.rectangle(
        GameConfig.VIEWPORT_WIDTH / 2,
        GameConfig.VIEWPORT_HEIGHT / 2 + 30,
        200,
        50,
        0x00ff00
      ).setInteractive({ useHandCursor: true }).setScrollFactor(0);
      
      this.reconnectButtonText = this.add.text(
        GameConfig.VIEWPORT_WIDTH / 2,
        GameConfig.VIEWPORT_HEIGHT / 2 + 30,
        'RECONNECT',
        {
          fontSize: '20px',
          fontFamily: GameConfig.UI_FONT_FAMILY,
          color: '#000000'
        }
      ).setOrigin(0.5).setScrollFactor(0);
      
      // Button interactions
      this.reconnectButton.on('pointerover', () => {
        this.reconnectButton?.setScale(1.1);
        this.reconnectButtonText?.setScale(1.1);
      });
      
      this.reconnectButton.on('pointerout', () => {
        this.reconnectButton?.setScale(1);
        this.reconnectButtonText?.setScale(1);
      });
      
      this.reconnectButton.on('pointerdown', () => {
        console.log('🔄 User clicked reconnect');
        this.hideConnectionError();
        this.connectionStatus.setText('Reconnecting...').setColor('#ffff00');
        this.networkManager.reconnect();
        
        // Return to menu for reconnection
        this.scene.start('MenuScene');
      });
    }
  }
  
  private hideConnectionError() {
    this.connectionErrorOverlay?.destroy();
    this.connectionErrorText?.destroy();
    this.reconnectButton?.destroy();
    this.reconnectButtonText?.destroy();
    
    this.connectionErrorOverlay = undefined;
    this.connectionErrorText = undefined;
    this.reconnectButton = undefined;
    this.reconnectButtonText = undefined;
  }
  
  update() {
    if (!this.networkManager.isConnected()) return;
    
    // Update boundary animation
    this.boundary.update();
    
    // Handle input
    const newInput: PlayerInput = {
      turningLeft: this.cursors.left?.isDown || false,
      turningRight: this.cursors.right?.isDown || false,
      boosting: this.cursors.space?.isDown || false,
      timestamp: Date.now()
    };
    
    // Only send input if it changed
    if (newInput.turningLeft !== this.currentInput.turningLeft ||
        newInput.turningRight !== this.currentInput.turningRight ||
        newInput.boosting !== this.currentInput.boosting) {
      
      this.currentInput = newInput;
      this.networkManager.sendInput(newInput);
    }
  }
  
  shutdown() {
    if (this.networkManager) {
      this.networkManager.disconnect();
    }
    
    // Clean up connection error UI
    this.hideConnectionError();
    
    // Clean up players
    this.players.forEach((player) => {
      player.headSprite.destroy();
      player.nameText.destroy();
      player.bodySprites.forEach(sprite => sprite.destroy());
    });
    this.players.clear();
    
    // Clean up food
    this.food.forEach((food) => {
      food.sprite.destroy();
    });
    this.food.clear();
  }
  
  private createDebugOverlay() {
    // Create container for debug overlay
    this.debugContainer = this.add.container(10, 100);
    this.debugContainer.setScrollFactor(0);
    
    // Background for debug text
    const bg = this.add.rectangle(0, 0, 400, 300, 0x000000, 0.8);
    bg.setOrigin(0, 0);
    this.debugContainer.add(bg);
    
    // Debug text
    this.debugText = this.add.text(10, 10, 'Debug Log:\n', {
      fontSize: '12px',
      color: '#00ff00',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      wordWrap: { width: 380 }
    });
    this.debugContainer.add(this.debugText);
    
    // Initially hidden
    this.debugContainer.setVisible(false);
  }
  
  private toggleDebugOverlay() {
    this.showDebug = !this.showDebug;
    this.debugContainer.setVisible(this.showDebug);
    
    // Toggle connection lines visibility
    this.connectionLines.setVisible(this.showDebug);
    
    if (this.showDebug) {
      this.addDebugLog('Debug overlay enabled - Connection lines shown');
      this.updateDebugOverlay();
      // Redraw connection lines
      this.drawConnectionLines();
    } else {
      this.addDebugLog('Debug overlay disabled - Connection lines hidden');
      // Clear connection lines
      this.connectionLines.clear();
    }
  }
  
  private addDebugLog(message: string) {
    const timestamp = new Date().toLocaleTimeString();
    this.debugLog.push(`[${timestamp}] ${message}`);
    
    // Keep only last 20 messages
    if (this.debugLog.length > 20) {
      this.debugLog.shift();
    }
  }
  
  private updateDebugOverlay() {
    if (!this.debugText) return;
    
    let debugDisplay = 'Debug Log:\n';
    debugDisplay += '--------------------\n';
    
    // Add player info if available
    if (this.myPlayerId) {
      const myPlayer = this.players.get(this.myPlayerId);
      if (myPlayer) {
        const pos = myPlayer.headSprite;
        debugDisplay += `Player ID: ${this.myPlayerId}\n`;
        debugDisplay += `Position: (${pos.x.toFixed(2)}, ${pos.y.toFixed(2)})\n`;
        debugDisplay += `--------------------\n`;
      }
    }
    
    // Add boundary info
    if (this.boundary) {
      debugDisplay += `Boundary Radius: ${this.boundary.getCurrentRadius().toFixed(2)}\n`;
      debugDisplay += `Time to Shrink: ${(this.boundary.getTimeUntilNextShrink() / 1000).toFixed(1)}s\n`;
      debugDisplay += `Warning: ${this.boundary.isWarning() ? 'YES' : 'NO'}\n`;
      debugDisplay += `--------------------\n`;
    }
    
    // Add world info
    debugDisplay += `World: ${GAME_CONSTANTS.WORLD_WIDTH}x${GAME_CONSTANTS.WORLD_HEIGHT}\n`;
    debugDisplay += `--------------------\n`;
    
    // Add player angles info
    debugDisplay += `Player Angles:\n`;
    this.players.forEach((player, playerId) => {
      const angleDisplay = player.currentAngle !== undefined 
        ? `${player.currentAngle.toFixed(2)} rad (${(player.currentAngle * 180 / Math.PI).toFixed(1)}°)`
        : 'N/A';
      debugDisplay += `${playerId.substring(0, 8)}: ${angleDisplay}\n`;
    });
    debugDisplay += `--------------------\n`;
    
    // Add debug log messages
    debugDisplay += this.debugLog.join('\n');
    
    this.debugText.setText(debugDisplay);
  }
}