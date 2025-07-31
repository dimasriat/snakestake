import Phaser from 'phaser';
import { NetworkManager } from '../network/NetworkManager';
import { GAME_CONSTANTS } from '@snakestake/shared';
import { GameConfig } from '../utils/GameConfig';

export class RoomSelectionScene extends Phaser.Scene {
  private networkManager!: NetworkManager;
  private mode: 'create' | 'join' = 'create';
  private playerName: string = '';
  private roomCodeInput: string = '';
  private currentRoomCode: string = '';
  private isCreator: boolean = false;
  private keyboardHandler?: (event: KeyboardEvent) => void;
  
  // UI Elements
  private titleText!: Phaser.GameObjects.Text;
  private roomCodeDisplay!: Phaser.GameObjects.Text;
  private roomCodeInputDisplay!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private startGameButton!: Phaser.GameObjects.Rectangle;
  private startGameButtonText!: Phaser.GameObjects.Text;
  private backButton!: Phaser.GameObjects.Rectangle;
  private backButtonText!: Phaser.GameObjects.Text;
  
  constructor() {
    super({ key: 'RoomSelectionScene' });
  }
  
  init(data: any) {
    this.mode = data.mode || 'create';
    this.playerName = data.playerName || localStorage.getItem('playerName') || `Player${Math.floor(Math.random() * 1000)}`;
    localStorage.setItem('playerName', this.playerName);
    
    // Reset room code input state
    this.roomCodeInput = '';
    this.currentRoomCode = '';
    this.isCreator = false;
    
    console.log(`RoomSelectionScene initialized in ${this.mode} mode for player ${this.playerName}`);
  }
  
  create() {
    console.log(`Creating room selection scene in ${this.mode} mode`);
    
    // Background
    this.cameras.main.setBackgroundColor(GAME_CONSTANTS.COLORS.BACKGROUND);
    this.createGrid();
    
    // Create UI
    this.createUI();
    
    // Set up network manager with cleanup check
    if (this.networkManager) {
      console.log('Cleaning up existing NetworkManager');
      try {
        this.networkManager.disconnect();
        // Note: NetworkManager doesn't have removeAllListeners method
        // Individual listeners are cleaned up when we create a new instance
      } catch (error) {
        console.warn('Error during NetworkManager cleanup:', error);
      }
    }
    
    this.networkManager = new NetworkManager();
    this.setupNetworkHandlers();
    
    // Set up keyboard input for room code
    this.setupKeyboardInput();
    
    // Auto-action based on mode - but wait for connection first
    if (this.mode === 'create') {
      // Room will be created when connection is established
      this.statusText.setText('Connecting to server...');
    }
  }
  
  private createUI() {
    // Title
    this.titleText = this.add.text(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      100,
      this.mode === 'create' ? 'Creating Room...' : 'Join Room',
      {
        fontSize: '36px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff',
        fontStyle: 'bold'
      }
    ).setOrigin(0.5);
    
    // Room code display (for created rooms)
    this.roomCodeDisplay = this.add.text(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      200,
      '',
      {
        fontSize: '48px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#00ff00',
        fontStyle: 'bold'
      }
    ).setOrigin(0.5).setVisible(false);
    
    // Room code input display (for joining rooms)
    this.roomCodeInputDisplay = this.add.text(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      200,
      'Enter Room Code: ____',
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff'
      }
    ).setOrigin(0.5).setVisible(this.mode === 'join');
    
    // Status text
    this.statusText = this.add.text(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      300,
      this.mode === 'create' ? 'Connecting...' : `Playing as: ${this.playerName}`,
      {
        fontSize: '18px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffff00'
      }
    ).setOrigin(0.5);
    
    // Start Game button (hidden initially)
    this.startGameButton = this.add.rectangle(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      400,
      200,
      60,
      0x00ff00
    ).setInteractive({ useHandCursor: true }).setVisible(false);
    
    this.startGameButtonText = this.add.text(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      400,
      'START GAME',
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#000000',
        fontStyle: 'bold'
      }
    ).setOrigin(0.5).setVisible(false);
    
    // Back button
    this.backButton = this.add.rectangle(
      100,
      GAME_CONSTANTS.VIEWPORT_HEIGHT - 50,
      120,
      40,
      0x666666
    ).setInteractive({ useHandCursor: true });
    
    this.backButtonText = this.add.text(
      100,
      GAME_CONSTANTS.VIEWPORT_HEIGHT - 50,
      'BACK',
      {
        fontSize: '18px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff'
      }
    ).setOrigin(0.5);
    
    // Button interactions
    this.setupButtonInteractions();
    
    // Instructions
    this.add.text(
      GAME_CONSTANTS.VIEWPORT_WIDTH / 2,
      GAME_CONSTANTS.VIEWPORT_HEIGHT - 80,
      this.mode === 'join' ? 'Type 4-digit room code and press Enter' : 'Share your room code with friends!',
      {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff'
      }
    ).setOrigin(0.5).setAlpha(0.7);
  }
  
  private setupButtonInteractions() {
    // Start Game button
    this.startGameButton.on('pointerover', () => {
      this.startGameButton.setScale(1.1);
      this.startGameButtonText.setScale(1.1);
    });
    
    this.startGameButton.on('pointerout', () => {
      this.startGameButton.setScale(1);
      this.startGameButtonText.setScale(1);
    });
    
    this.startGameButton.on('pointerdown', () => {
      this.startGame();
    });
    
    // Back button
    this.backButton.on('pointerover', () => {
      this.backButton.setScale(1.1);
      this.backButtonText.setScale(1.1);
    });
    
    this.backButton.on('pointerout', () => {
      this.backButton.setScale(1);
      this.backButtonText.setScale(1);
    });
    
    this.backButton.on('pointerdown', () => {
      this.goBack();
    });
  }
  
  private setupKeyboardInput() {
    if (this.mode === 'join') {
      // Remove any existing keyboard handler first
      if (this.keyboardHandler) {
        this.input.keyboard?.off('keydown', this.keyboardHandler);
      }
      
      // Create new keyboard handler
      this.keyboardHandler = (event: KeyboardEvent) => {
        console.log(`Room code input - Key pressed: ${event.key}, current input: ${this.roomCodeInput}`);
        
        if (event.key >= '0' && event.key <= '9' && this.roomCodeInput.length < 4) {
          this.roomCodeInput += event.key;
          this.updateRoomCodeInputDisplay();
          console.log(`Added digit: ${event.key}, new input: ${this.roomCodeInput}`);
        } else if (event.key === 'Backspace') {
          this.roomCodeInput = this.roomCodeInput.slice(0, -1);
          this.updateRoomCodeInputDisplay();
          console.log(`Backspace pressed, new input: ${this.roomCodeInput}`);
        } else if (event.key === 'Enter' && this.roomCodeInput.length === 4) {
          console.log(`Enter pressed with complete code: ${this.roomCodeInput}`);
          this.joinRoom();
        }
      };
      
      // Add the new keyboard handler
      this.input.keyboard?.on('keydown', this.keyboardHandler);
      console.log('Keyboard input handler set up for join mode');
    }
  }
  
  private updateRoomCodeInputDisplay() {
    const displayCode = this.roomCodeInput.padEnd(4, '_');
    this.roomCodeInputDisplay.setText(`Enter Room Code: ${displayCode}`);
  }
  
  private setupNetworkHandlers() {
    this.networkManager.on('connected', () => {
      console.log('🎮 Room selection: Connected to server');
      
      // Auto-create room if in create mode
      if (this.mode === 'create') {
        this.statusText.setText('Creating room...');
        this.createRoom();
      } else {
        this.statusText.setText(`Playing as: ${this.playerName}`);
      }
    });
    
    this.networkManager.on('roomCreated', (data: any) => {
      console.log('🏠 Room created:', data.roomCode, 'isCreator:', data.isCreator);
      this.currentRoomCode = data.roomCode;
      this.isCreator = data.isCreator;
      this.titleText.setText('Room Created!');
      this.roomCodeDisplay.setText(`Room Code: ${data.roomCode}`).setVisible(true);
      this.statusText.setText('Waiting for players...');
      this.showStartButton();
    });
    
    this.networkManager.on('roomJoined', (data: any) => {
      console.log('🚪 Joined room:', data.roomCode, 'isCreator:', data.isCreator);
      this.currentRoomCode = data.roomCode;
      this.isCreator = data.isCreator;
      this.titleText.setText('Joined Room!');
      this.roomCodeDisplay.setText(`Room Code: ${data.roomCode}`).setVisible(true);
      this.roomCodeInputDisplay.setVisible(false);
      this.statusText.setText(this.isCreator ? 'Ready to start!' : 'Waiting for host to start...');
      this.showStartButton();
    });
    
    this.networkManager.on('roomNotFound', () => {
      console.log('❌ Room not found');
      this.statusText.setText('Room not found! Try a different code.').setColor('#ff0000');
      this.roomCodeInput = '';
      this.updateRoomCodeInputDisplay();
    });
    
    this.networkManager.on('roomFull', () => {
      console.log('🚫 Room is full');
      this.statusText.setText('Room is full! Try a different room.').setColor('#ff0000');
      this.roomCodeInput = '';
      this.updateRoomCodeInputDisplay();
    });
    
    this.networkManager.on('connectionError', (error: any) => {
      console.error('🚫 Room selection: Connection error:', error);
      this.statusText.setText('Connection failed! Check server is running.').setColor('#ff0000');
      this.titleText.setText('Connection Failed');
    });
    
    this.networkManager.on('connectionTimeout', () => {
      console.error('⏰ Room selection: Connection timeout');
      this.statusText.setText('Server not responding. Try again later.').setColor('#ff0000');
      this.titleText.setText('Connection Timeout');
    });
    
    this.networkManager.on('gameStarted', () => {
      console.log('🚀 Game started! Transitioning to game scene');
      console.log('📦 Passing data to MultiplayerGameScene:', {
        roomCode: this.currentRoomCode,
        playerName: this.playerName,
        hasNetworkManager: !!this.networkManager
      });
      this.scene.start('MultiplayerGameScene', { 
        roomCode: this.currentRoomCode,
        playerName: this.playerName,
        networkManager: this.networkManager 
      });
    });
  }
  
  private createRoom() {
    console.log('🏠 Creating room for player:', this.playerName);
    this.networkManager.createRoom(this.playerName);
  }
  
  private joinRoom() {
    if (this.roomCodeInput.length === 4) {
      console.log('🚪 Joining room:', this.roomCodeInput);
      this.statusText.setText('Joining room...').setColor('#ffff00');
      this.networkManager.joinRoom(this.roomCodeInput, this.playerName);
    }
  }
  
  private showStartButton() {
    if (this.isCreator) {
      this.startGameButton.setVisible(true);
      this.startGameButtonText.setVisible(true);
    } else {
      // Non-creators see waiting message
      this.startGameButton.setVisible(false);
      this.startGameButtonText.setVisible(false);
    }
  }
  
  private startGame() {
    if (this.isCreator) {
      console.log('🎮 Requesting game start in room:', this.currentRoomCode);
      this.statusText.setText('Starting game...');
      this.networkManager.startGame();
    }
  }
  
  private goBack() {
    console.log('🔙 Going back to menu - cleaning up room selection scene');
    if (this.networkManager) {
      try {
        this.networkManager.disconnect();
        console.log('✅ NetworkManager disconnected successfully');
      } catch (error) {
        console.warn('⚠️ Error disconnecting NetworkManager:', error);
      }
    }
    console.log('🎬 Starting MenuScene');
    this.scene.start('MenuScene');
  }
  
  private createGrid() {
    const graphics = this.add.graphics();
    graphics.lineStyle(1, GAME_CONSTANTS.COLORS.GRID, 0.1);
    
    const gridSize = 100;
    
    for (let x = 0; x <= GAME_CONSTANTS.VIEWPORT_WIDTH; x += gridSize) {
      graphics.moveTo(x, 0);
      graphics.lineTo(x, GAME_CONSTANTS.VIEWPORT_HEIGHT);
    }
    
    for (let y = 0; y <= GAME_CONSTANTS.VIEWPORT_HEIGHT; y += gridSize) {
      graphics.moveTo(0, y);
      graphics.lineTo(GAME_CONSTANTS.VIEWPORT_WIDTH, y);
    }
    
    graphics.strokePath();
  }
  
  shutdown() {
    console.log('RoomSelectionScene shutting down - cleaning up resources');
    
    // Clean up specific keyboard handler
    if (this.keyboardHandler) {
      this.input.keyboard?.off('keydown', this.keyboardHandler);
      this.keyboardHandler = undefined;
      console.log('Removed specific keyboard handler');
    }
    
    // Clean up network manager
    if (this.networkManager) {
      try {
        this.networkManager.disconnect();
        // Note: NetworkManager doesn't have removeAllListeners method
        // The disconnect() call handles the cleanup
        console.log('Cleaned up NetworkManager');
      } catch (error) {
        console.warn('Error during NetworkManager shutdown cleanup:', error);
      }
    }
  }
}