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
  private isStakedRoom: boolean = false;
  private entryFee: number = 100; // Default 100 USDC
  private contractAddress?: string;
  private stakingToken?: string;
  
  // UI Elements
  private titleText!: Phaser.GameObjects.Text;
  private roomCodeDisplay!: Phaser.GameObjects.Text;
  private roomCodeInputDisplay!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private startGameButton!: Phaser.GameObjects.Rectangle;
  private startGameButtonText!: Phaser.GameObjects.Text;
  private backButton!: Phaser.GameObjects.Rectangle;
  private backButtonText!: Phaser.GameObjects.Text;
  private stakeButton!: Phaser.GameObjects.Rectangle;
  private stakeButtonText!: Phaser.GameObjects.Text;
  private hasStaked: boolean = false;
  private isModalShowing: boolean = false;
  
  constructor() {
    super({ key: 'RoomSelectionScene' });
  }
  
  init(data: any) {
    this.mode = data.mode || 'create';
    this.isStakedRoom = data.staked || false;
    this.playerName = data.playerName || localStorage.getItem('playerName') || `Player${Math.floor(Math.random() * 1000)}`;
    localStorage.setItem('playerName', this.playerName);
    
    // Reset room code input state
    this.roomCodeInput = '';
    this.currentRoomCode = '';
    this.isCreator = false;
    this.contractAddress = undefined;
    this.stakingToken = undefined;
    this.hasStaked = false; // Reset stake state for clean session
    this.isModalShowing = false; // Reset modal state
    
    console.log(`RoomSelectionScene initialized in ${this.mode} mode for player ${this.playerName}, staked: ${this.isStakedRoom}`);
  }
  
  create() {
    console.log(`Creating room selection scene in ${this.mode} mode`);
    
    // Background
    this.cameras.main.setBackgroundColor(GameConfig.COLORS.BACKGROUND);
    this.createGrid();
    
    // Create UI
    this.createUI();
    
    // Set up network manager with cleanup check
    if (this.networkManager) {
      console.log('Cleaning up existing NetworkManager');
      try {
        this.networkManager.disconnect();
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
      GameConfig.VIEWPORT_WIDTH / 2,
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
      GameConfig.VIEWPORT_WIDTH / 2,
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
      GameConfig.VIEWPORT_WIDTH / 2,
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
      GameConfig.VIEWPORT_WIDTH / 2,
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
      GameConfig.VIEWPORT_WIDTH / 2,
      400,
      200,
      60,
      0x00ff00
    ).setInteractive({ useHandCursor: true }).setVisible(false);
    
    this.startGameButtonText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      400,
      'START GAME',
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#000000',
        fontStyle: 'bold'
      }
    ).setOrigin(0.5).setVisible(false);
    
    // Stake button (hidden initially, shown when contract address exists)
    this.stakeButton = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2,
      320,
      200,
      50,
      0xFFD700  // Gold color for staking
    ).setInteractive({ useHandCursor: true }).setVisible(false);
    
    this.stakeButtonText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      320,
      'STAKE TO PLAY',
      {
        fontSize: '20px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#000000',
        fontStyle: 'bold'
      }
    ).setOrigin(0.5).setVisible(false);
    
    // Back button
    this.backButton = this.add.rectangle(
      100,
      GameConfig.VIEWPORT_HEIGHT - 50,
      120,
      40,
      0x666666
    ).setInteractive({ useHandCursor: true });
    
    this.backButtonText = this.add.text(
      100,
      GameConfig.VIEWPORT_HEIGHT - 50,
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
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT - 80,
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
    
    // Stake button
    this.stakeButton.on('pointerover', () => {
      this.stakeButton.setScale(1.05);
      this.stakeButtonText.setScale(1.05);
    });
    
    this.stakeButton.on('pointerout', () => {
      this.stakeButton.setScale(1);
      this.stakeButtonText.setScale(1);
    });
    
    this.stakeButton.on('pointerdown', () => {
      if (this.contractAddress) {
        console.log('Manual stake button clicked');
        // Use stakingToken if available, otherwise use fallback
        const tokenAddress = this.stakingToken || 
          import.meta.env.VITE_TOKEN_ADDRESS || 
          '0x4ce9dF90640F4BfCd45278fab76378AF049D29d0';
        this.showStakeModal(
          this.contractAddress, 
          tokenAddress,
          this.entryFee.toString()
        );
      }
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
      console.log('🏠 Room created:', data.roomCode, 'isCreator:', data.isCreator, 'contract:', data.contractAddress);
      this.currentRoomCode = data.roomCode;
      this.isCreator = data.isCreator;
      this.contractAddress = data.contractAddress;
      this.stakingToken = data.stakingToken || import.meta.env.VITE_TOKEN_ADDRESS || '0x4ce9dF90640F4BfCd45278fab76378AF049D29d0';
      this.titleText.setText('Room Created!');
      
      let roomText = `Room Code: ${data.roomCode}`;
      if (data.contractAddress && data.entryFee) {
        roomText += `\nEntry Fee: ${data.entryFee} USDC`;
        this.entryFee = parseInt(data.entryFee);
        // Creator also needs to stake
        console.log('💰 Created staked room. Creator needs to stake too!');
        
        // Show stake button as backup
        this.stakeButton.setVisible(true);
        this.stakeButtonText.setVisible(true);
        
        // Show stake modal immediately for consistent behavior
        this.showStakeModal(data.contractAddress, this.stakingToken, data.entryFee);
      }
      this.roomCodeDisplay.setText(roomText).setVisible(true);
      this.statusText.setText('Waiting for players...');
      this.showStartButton();
    });
    
    this.networkManager.on('roomJoined', (data: any) => {
      console.log('🚪 Joined room:', data.roomCode, 'isCreator:', data.isCreator, 'contract:', data.contractAddress);
      this.currentRoomCode = data.roomCode;
      this.isCreator = data.isCreator;
      this.contractAddress = data.contractAddress;
      this.stakingToken = data.stakingToken || import.meta.env.VITE_TOKEN_ADDRESS || '0x4ce9dF90640F4BfCd45278fab76378AF049D29d0';
      
      this.titleText.setText('Joined Room!');
      
      let roomText = `Room Code: ${data.roomCode}`;
      if (data.contractAddress && data.entryFee) {
        roomText += `\nEntry Fee: ${data.entryFee} USDC`;
        this.entryFee = parseInt(data.entryFee);
        
        // Show stake button as backup
        this.stakeButton.setVisible(true);
        this.stakeButtonText.setVisible(true);
        
        // Show stake modal for everyone who needs to stake
        console.log('💰 Room requires staking. Showing stake modal...');
        this.showStakeModal(data.contractAddress, this.stakingToken, data.entryFee);
      }
      
      this.roomCodeDisplay.setText(roomText).setVisible(true);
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
      // Get wallet address from local storage or game wallet
      const walletAddress = localStorage.getItem('walletAddress') || '';
      
      this.scene.start('MultiplayerGameScene', { 
        roomCode: this.currentRoomCode,
        playerName: this.playerName,
        networkManager: this.networkManager,
        contractAddress: this.contractAddress,
        walletAddress: walletAddress
      });
    });
    
    this.networkManager.on('error', (message: string) => {
      console.error('❌ Network error:', message);
      this.statusText.setText(message).setColor('#ff0000');
    });
    
    this.networkManager.on('playerStaked', (data: any) => {
      console.log('💰 Player staked:', data);
      if (data.playerId === this.networkManager.getPlayerId()) {
        this.hasStaked = true;
        this.stakeButton.setVisible(false);
        this.stakeButtonText.setVisible(false);
        this.statusText.setText('Stake confirmed! Waiting for other players...').setColor('#00ff00');
      }
    });
    
    this.networkManager.on('allPlayersStaked', () => {
      console.log('✅ All players have staked!');
      this.statusText.setText('All players ready! Host can start the game.').setColor('#00ff00');
      this.stakeButton.setVisible(false);
      this.stakeButtonText.setVisible(false);
    });
  }
  
  private async createRoom() {
    console.log('🏠 Creating room with wallet connection, staked:', this.isStakedRoom);
    this.statusText.setText('Please sign message to verify wallet...').setColor('#ffff00');
    
    // Pass entry fee if this is a staked room
    const entryFee = this.isStakedRoom ? this.entryFee : 0;
    await this.networkManager.createRoom(entryFee);
  }
  
  private showStakeModal(contractAddress: string, tokenAddress: string, entryFee: string) {
    console.log('💰 Showing stake modal for room:', contractAddress, 'Token:', tokenAddress, 'Fee:', entryFee);
    
    // Prevent duplicate modals
    if (this.isModalShowing) {
      console.log('⚠️ Modal already showing, skipping duplicate');
      return;
    }
    
    // Don't show modal if already staked
    if (this.hasStaked) {
      console.log('✅ Already staked, skipping modal');
      return;
    }
    
    // Validate inputs
    if (!contractAddress || !entryFee) {
      console.error('❌ Invalid stake modal parameters:', { contractAddress, tokenAddress, entryFee });
      this.statusText.setText('Error: Missing contract information').setColor('#ff0000');
      return;
    }
    
    // Mark modal as showing
    this.isModalShowing = true;
    
    // Get the actual token address from environment or use the one from server
    const actualTokenAddress = tokenAddress || '0x4ce9dF90640F4BfCd45278fab76378AF049D29d0';
    
    // Create a React root to render the modal
    const modalContainer = document.createElement('div');
    modalContainer.id = 'stake-modal-container';
    document.body.appendChild(modalContainer);
    
    // Import and render the StakeModal component with error handling
    import('../../components/StakeModal')
      .then(({ StakeModal }) => {
        // Import all necessary providers and config
        Promise.all([
          import('react-dom/client'),
          import('react'),
          import('wagmi'),
          import('@tanstack/react-query'),
          import('@rainbow-me/rainbowkit'),
          import('../../config/wagmi')
        ]).then(([
          { createRoot },
          { createElement },
          { WagmiProvider },
          { QueryClient, QueryClientProvider },
          { RainbowKitProvider },
          { wagmiConfig }
        ]) => {
          const root = createRoot(modalContainer);
          const queryClient = new QueryClient();
          
          console.log('✅ React components and providers loaded, rendering stake modal...');
          
          // Keep stake button visible as backup
          // Only hide it when stake is actually complete
          
          // Wrap StakeModal with all necessary providers
          root.render(
            createElement(WagmiProvider, { config: wagmiConfig },
              createElement(QueryClientProvider, { client: queryClient },
                createElement(RainbowKitProvider, {},
                  createElement(StakeModal, {
                isOpen: true,
                onClose: () => {
                  console.log('🔒 Stake modal closed');
                  this.isModalShowing = false; // Reset modal state
                  root.unmount();
                  document.body.removeChild(modalContainer);
                  // Show stake button again if not staked
                  if (!this.hasStaked && this.contractAddress) {
                    this.stakeButton.setVisible(true);
                    this.stakeButtonText.setVisible(true);
                  }
                },
                roomAddress: contractAddress as `0x${string}`,
                tokenAddress: actualTokenAddress as `0x${string}`,
                entryFee: entryFee,
                onStakeComplete: (txHash: string) => {
                  console.log('✅ Stake complete, confirming to server:', txHash);
                  this.hasStaked = true;
                  this.isModalShowing = false; // Reset modal state
                  this.networkManager.confirmStake(txHash);
                  this.statusText.setText('Stake confirmed! Waiting for game to start...').setColor('#00ff00');
                  this.stakeButton.setVisible(false);
                  this.stakeButtonText.setVisible(false);
                  root.unmount();
                  document.body.removeChild(modalContainer);
                }
              })
                )
              )
            )
          );
        }).catch(err => {
          console.error('❌ Failed to import providers:', err);
          this.isModalShowing = false; // Reset modal state on error
          this.statusText.setText('Error loading stake interface - use button to stake').setColor('#ff0000');
          // Show stake button as fallback
          this.stakeButton.setVisible(true);
          this.stakeButtonText.setVisible(true);
        });
      })
      .catch(err => {
        console.error('❌ Failed to import StakeModal:', err);
        this.isModalShowing = false; // Reset modal state on error
        this.statusText.setText('Error loading stake interface - use button to stake').setColor('#ff0000');
        // Show stake button as fallback
        this.stakeButton.setVisible(true);
        this.stakeButtonText.setVisible(true);
      });
  }
  
  private async joinRoom() {
    if (this.roomCodeInput.length === 4) {
      console.log('🚪 Joining room:', this.roomCodeInput);
      this.statusText.setText('Please sign message to verify wallet...').setColor('#ffff00');
      await this.networkManager.joinRoom(this.roomCodeInput);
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
    graphics.lineStyle(1, GameConfig.COLORS.GRID, 0.1);
    
    const gridSize = 100;
    
    for (let x = 0; x <= GameConfig.VIEWPORT_WIDTH; x += gridSize) {
      graphics.moveTo(x, 0);
      graphics.lineTo(x, GameConfig.VIEWPORT_HEIGHT);
    }
    
    for (let y = 0; y <= GameConfig.VIEWPORT_HEIGHT; y += gridSize) {
      graphics.moveTo(0, y);
      graphics.lineTo(GameConfig.VIEWPORT_WIDTH, y);
    }
    
    graphics.strokePath();
  }
  
  shutdown() {
    console.log('RoomSelectionScene shutting down - cleaning up resources');
    
    // Reset modal state
    this.isModalShowing = false;
    this.hasStaked = false;
    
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
        console.log('Cleaned up NetworkManager');
      } catch (error) {
        console.warn('Error during NetworkManager shutdown cleanup:', error);
      }
    }
  }
}