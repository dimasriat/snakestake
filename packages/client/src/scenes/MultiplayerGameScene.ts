import Phaser from 'phaser';
import { NetworkManager } from '../network/NetworkManager';
import { GameStateUpdate, PlayerInput } from '@snakestake/shared';
import { GAME_CONSTANTS } from '@snakestake/shared';

interface RemotePlayer {
  id: string;
  name: string;
  headSprite: Phaser.GameObjects.Arc;
  bodySprites: Phaser.GameObjects.Arc[];
  nameText: Phaser.GameObjects.Text;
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
  
  create() {
    console.log('Creating multiplayer game scene');
    
    // Set up world bounds
    this.physics.world.setBounds(0, 0, GAME_CONSTANTS.WORLD_WIDTH, GAME_CONSTANTS.WORLD_HEIGHT);
    this.cameras.main.setBounds(0, 0, GAME_CONSTANTS.WORLD_WIDTH, GAME_CONSTANTS.WORLD_HEIGHT);
    this.cameras.main.setBackgroundColor(GAME_CONSTANTS.COLORS.BACKGROUND);
    
    // Create grid
    this.createGrid();
    
    // Create UI
    this.createUI();
    
    // Set up keyboard input
    this.cursors = this.input.keyboard!.createCursorKeys();
    
    // Set up network manager
    this.networkManager = new NetworkManager();
    this.setupNetworkHandlers();
    
    // Try to join game
    const playerName = localStorage.getItem('playerName') || `Player${Math.floor(Math.random() * 1000)}`;
    this.networkManager.joinGame(playerName);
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
    
    this.networkManager.on('joined', (data: any) => {
      console.log('🎮 Game scene: Successfully joined as player:', data.playerId);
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
  }
  
  private updateGameState(gameState: GameStateUpdate) {
    // Update players
    this.updatePlayers(gameState.players);
    
    // Update food
    this.updateFood(gameState.food);
    
    // Update leaderboard
    this.updateLeaderboard(gameState.leaderboard);
    
    // Update camera to follow own player
    if (this.myPlayerId) {
      const myPlayer = gameState.players.find(p => p.id === this.myPlayerId);
      if (myPlayer && myPlayer.isAlive) {
        this.cameras.main.centerOn(myPlayer.head.x, myPlayer.head.y);
        
        // Update score display
        this.scoreText.setText(`Score: ${myPlayer.score} | Length: ${myPlayer.segments.length}`);
      }
    }
  }
  
  private updatePlayers(playersData: any[]) {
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
  }
  
  private createRemotePlayer(playerData: any): RemotePlayer {
    const headSprite = this.add.circle(
      playerData.head.x,
      playerData.head.y,
      GAME_CONSTANTS.SNAKE_SEGMENT_SIZE,
      playerData.color
    );
    
    const nameText = this.add.text(
      playerData.head.x,
      playerData.head.y - 30,
      playerData.name,
      {
        fontSize: '14px',
        color: '#ffffff'
      }
    ).setOrigin(0.5);
    
    return {
      id: playerData.id,
      name: playerData.name,
      headSprite,
      bodySprites: [],
      nameText
    };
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
    
    // Update body segments
    while (player.bodySprites.length > playerData.segments.length - 1) {
      const sprite = player.bodySprites.pop();
      sprite?.destroy();
    }
    
    while (player.bodySprites.length < playerData.segments.length - 1) {
      const sprite = this.add.circle(0, 0, GAME_CONSTANTS.SNAKE_SEGMENT_SIZE, playerData.color);
      sprite.setAlpha(0.8);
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
      color: '#ffffff'
    }).setScrollFactor(0);
    
    // Connection status
    this.connectionStatus = this.add.text(20, 50, 'Connecting...', {
      fontSize: '16px',
      color: '#ffff00'
    }).setScrollFactor(0);
    
    // Leaderboard
    this.leaderboardText = this.add.text(GAME_CONSTANTS.VIEWPORT_WIDTH - 20, 20, '', {
      fontSize: '14px',
      color: '#ffffff'
    }).setOrigin(1, 0).setScrollFactor(0);
    
    // Instructions
    this.add.text(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      GAME_CONSTANTS.VIEWPORT_HEIGHT - 20,
      'Arrow Keys: Turn | Space: Boost | M: Menu',
      {
        fontSize: '16px',
        color: '#ffffff'
      }
    ).setOrigin(0.5, 1).setScrollFactor(0).setAlpha(0.7);
  }
  
  private showDeathScreen() {
    // Simple death screen - can be enhanced later
    const overlay = this.add.rectangle(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      GAME_CONSTANTS.VIEWPORT_HEIGHT / 2,
      GAME_CONSTANTS.VIEWPORT_WIDTH,
      GAME_CONSTANTS.VIEWPORT_HEIGHT,
      0x000000,
      0.8
    ).setScrollFactor(0);
    
    const deathText = this.add.text(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      GAME_CONSTANTS.VIEWPORT_HEIGHT / 2,
      'You Died!\nPress R to Respawn',
      {
        fontSize: '32px',
        color: '#ff0000',
        align: 'center'
      }
    ).setOrigin(0.5).setScrollFactor(0);
    
    // Handle respawn
    this.input.keyboard?.once('keydown-R', () => {
      overlay.destroy();
      deathText.destroy();
      
      // Rejoin game
      const playerName = localStorage.getItem('playerName') || `Player${Math.floor(Math.random() * 1000)}`;
      this.networkManager.joinGame(playerName);
    });
  }
  
  private showConnectionError(message: string, showReconnectButton: boolean = false) {
    // Remove existing error UI
    this.hideConnectionError();
    
    // Create error overlay
    this.connectionErrorOverlay = this.add.rectangle(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      GAME_CONSTANTS.VIEWPORT_HEIGHT / 2,
      GAME_CONSTANTS.VIEWPORT_WIDTH,
      GAME_CONSTANTS.VIEWPORT_HEIGHT,
      0x000000,
      0.8
    ).setScrollFactor(0);
    
    // Error message
    this.connectionErrorText = this.add.text(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      GAME_CONSTANTS.VIEWPORT_HEIGHT / 2 - 50,
      message,
      {
        fontSize: '24px',
        color: '#ff0000',
        align: 'center',
        wordWrap: { width: GAME_CONSTANTS.VIEWPORT_WIDTH - 100 }
      }
    ).setOrigin(0.5).setScrollFactor(0);
    
    // Reconnect button
    if (showReconnectButton) {
      this.reconnectButton = this.add.rectangle(
        GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
        GAME_CONSTANTS.VIEWPORT_HEIGHT / 2 + 30,
        200,
        50,
        0x00ff00
      ).setInteractive({ useHandCursor: true }).setScrollFactor(0);
      
      this.reconnectButtonText = this.add.text(
        GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
        GAME_CONSTANTS.VIEWPORT_HEIGHT / 2 + 30,
        'RECONNECT',
        {
          fontSize: '20px',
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
        
        // Try to rejoin
        const playerName = localStorage.getItem('playerName') || `Player${Math.floor(Math.random() * 1000)}`;
        this.networkManager.joinGame(playerName);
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
}