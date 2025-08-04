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
  
  // Local player visuals (temporary for debugging)
  private localPlayerHead?: Phaser.GameObjects.Arc;
  private localPlayerBody: Phaser.GameObjects.Arc[] = [];
  private localPlayerName?: Phaser.GameObjects.Text;
  
  // Game stats tracking
  private gameStartTime: number = 0;
  private gameEndTime: number = 0;
  private maxScore: number = 0;
  private maxLength: number = 0;
  private finalRank: number = 0;
  private totalPlayers: number = 0;
  private initialPlayerCount: number = 0; // Track starting player count
  private hasWon: boolean = false; // Prevent duplicate victory modals
  private gameEnded: boolean = false; // Track if game has ended (victory or death)
  
  // Contract and wallet info for claiming prizes
  private roomContractAddress?: string;
  private playerWalletAddress?: string;
  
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
  
  // Game Over Modal elements
  private gameOverModal?: Phaser.GameObjects.Container;
  private gameOverOverlay?: Phaser.GameObjects.Rectangle;
  private gameOverEscapeHandler?: (event: KeyboardEvent) => void;
  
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
    // Store contract and wallet info if available
    if (data.contractAddress) {
      this.roomContractAddress = data.contractAddress;
      console.log('Room contract address:', this.roomContractAddress);
    }
    if (data.walletAddress) {
      this.playerWalletAddress = data.walletAddress;
      console.log('Player wallet address:', this.playerWalletAddress);
    }
  }
  
  create() {
    console.log('Creating multiplayer game scene');
    
    // CRITICAL: Reset myPlayerId for new game
    this.myPlayerId = null;
    console.log('🔄 Reset myPlayerId to null for new game');
    
    // Clean up any existing local player visuals from previous game
    if (this.localPlayerHead) {
      console.log('🧹 Cleaning up existing local player head visual');
      this.localPlayerHead.destroy();
      this.localPlayerHead = undefined;
    }
    if (this.localPlayerName) {
      console.log('🧹 Cleaning up existing local player name visual');
      this.localPlayerName.destroy();
      this.localPlayerName = undefined;
    }
    this.localPlayerBody.forEach(sprite => sprite.destroy());
    this.localPlayerBody = [];
    console.log('🧹 Cleaned up local player body segments');
    
    // CRITICAL: Reset game over modal state for new game
    if (this.gameOverModal) {
      console.log('🧹 Cleaning up existing game over modal');
      this.hideGameOverModal();
    }
    this.gameOverModal = undefined;
    this.gameOverOverlay = undefined;
    this.gameOverEscapeHandler = undefined;
    console.log('🔄 Reset game over modal state for new game');
    
    // Initialize game stats
    this.gameStartTime = Date.now();
    this.gameEndTime = 0;
    this.maxScore = 0;
    this.maxLength = 0;
    this.finalRank = 0;
    this.totalPlayers = 0;
    this.initialPlayerCount = 0;
    this.hasWon = false;
    this.gameEnded = false;
    console.log('🔄 Reset victory and game state for new game');
    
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
    
    // Set up keyboard input
    this.cursors = this.input.keyboard!.createCursorKeys();
    
    // ESC key to quit game and return to menu
    this.input.keyboard?.on('keydown-ESC', () => {
      console.log('🔑 ESC key pressed - showing quit confirmation');
      this.showGameOverModal('quit', {
        reason: 'Quit Game',
        showStats: true
      });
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
      this.showGameOverModal('disconnect', {
        reason: 'Connection lost',
        details: reason
      });
    });
    
    this.networkManager.on('connectionError', (error: any) => {
      console.error('🚫 Game scene: Connection error:', error);
      this.connectionStatus.setText('Connection Failed').setColor('#ff0000');
      this.showGameOverModal('error', {
        reason: 'Failed to connect to server',
        details: error.message
      });
    });
    
    this.networkManager.on('connectionTimeout', () => {
      console.error('⏰ Game scene: Connection timeout');
      this.connectionStatus.setText('Connection Timeout').setColor('#ff0000');
      this.showGameOverModal('disconnect', {
        reason: 'Server not responding',
        details: 'Connection timeout'
      });
    });
    
    this.networkManager.on('roomJoined', (data: any) => {
      console.log('🎮 Game scene: Successfully joined room:', data.roomCode, 'as player:', data.playerId);
      // NOTE: Do NOT set myPlayerId here - let gameState.yourId be the authoritative source
      console.log('🎯 Received roomJoined playerId:', data.playerId, 'but waiting for gameState.yourId');
      this.connectionStatus.setText('Playing').setColor('#00ff00');
      this.hideConnectionError();
    });
    
    this.networkManager.on('gameState', (gameState: GameStateUpdate) => {
      this.updateGameState(gameState);
    });
    
    this.networkManager.on('playerDied', (data: any) => {
      console.log('💀 Player died event received:', {
        diedPlayerId: data.playerId,
        myPlayerId: this.myPlayerId,
        exactMatch: data.playerId === this.myPlayerId,
        dataKeys: Object.keys(data)
      });
      
      // Primary check: exact match
      let isLocalPlayer = data.playerId === this.myPlayerId;
      
      // Fallback check: substring matching for different ID formats
      if (!isLocalPlayer && this.myPlayerId && data.playerId) {
        const myId = String(this.myPlayerId);
        const diedId = String(data.playerId);
        
        // Check if either ID contains the other (handles different formats)
        const substringMatch = myId.includes(diedId) || diedId.includes(myId);
        if (substringMatch) {
          console.log('💀 Found player match via substring:', { myId, diedId });
          isLocalPlayer = true;
        }
        
        // Check if they share a common suffix/prefix (last 8 chars)
        if (!isLocalPlayer && myId.length >= 8 && diedId.length >= 8) {
          const myIdSuffix = myId.slice(-8);
          const diedIdSuffix = diedId.slice(-8);
          if (myIdSuffix === diedIdSuffix) {
            console.log('💀 Found player match via ID suffix:', { myIdSuffix, diedIdSuffix });
            isLocalPlayer = true;
          }
        }
      }
      
      console.log('💀 Final death check result:', {
        isLocalPlayer,
        willShowModal: isLocalPlayer,
        currentModalExists: !!this.gameOverModal
      });
      
      if (isLocalPlayer) {
        console.log('💀 LOCAL PLAYER DIED - showing game over modal');
        this.gameEnded = true;
        
        // Hide local player visuals (snake disappears)
        this.hideLocalPlayerVisuals();
        
        this.showGameOverModal('death', {
          reason: 'You were eliminated!',
          deathData: data
        });
      } else {
        console.log('💀 Other player died, no modal needed');
      }
    });
    
    this.networkManager.on('error', (message: string) => {
      console.error('⚠️ Network error:', message);
      this.connectionStatus.setText(`Error: ${message}`).setColor('#ff0000');
      this.showGameOverModal('error', {
        reason: 'Network error occurred',
        details: message
      });
    });
    
    this.networkManager.on('gameEnded', (data: any) => {
      console.log('🏆 Game ended event received:', data);
      
      // Mark game as ended to stop input processing
      this.gameEnded = true;
      
      // Check if current player is the winner
      if (data.winner && data.contractAddress) {
        const isWinner = data.winner.walletAddress === this.playerWalletAddress || 
                        data.winner.playerId === this.myPlayerId ||
                        data.winner.id === this.myPlayerId;
        
        console.log('🏆 Winner check:', {
          winner: data.winner,
          myWalletAddress: this.playerWalletAddress,
          myPlayerId: this.myPlayerId,
          isWinner
        });
        
        if (isWinner && !this.hasWon) {
          console.log('🎉 You are the winner! Showing claim modal...');
          this.hasWon = true;
          this.roomContractAddress = data.contractAddress;
          
          // Hide local player visuals since game is over
          this.hideLocalPlayerVisuals();
          
          // Show victory message first, then claim modal
          this.showGameOverModal('victory', {
            reason: 'You Won!',
            showClaimButton: true,
            contractAddress: data.contractAddress
          });
        } else if (!isWinner) {
          console.log('😔 You did not win. Winner:', data.winner);
          // Hide any remaining visuals
          this.hideLocalPlayerVisuals();
        }
      }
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
    // Add comprehensive logging
    console.log('📊 Received gameState update:', {
      playerCount: gameState.players?.length || 0,
      foodCount: gameState.food?.length || 0,
      yourId: gameState.yourId,
      hasBoundary: !!gameState.boundary,
      hasLeaderboard: !!gameState.leaderboard
    });
    
    // CRITICAL: Set myPlayerId from yourId BEFORE processing players
    if (gameState.yourId) {
      if (!this.myPlayerId) {
        this.myPlayerId = gameState.yourId;
        console.log('🎯 FIRST TIME: Set myPlayerId from gameState.yourId:', this.myPlayerId);
      } else if (this.myPlayerId !== gameState.yourId) {
        console.log('⚠️ WARNING: myPlayerId mismatch! Current:', this.myPlayerId, 'Server says:', gameState.yourId);
        this.myPlayerId = gameState.yourId;
        console.log('🔄 Updated myPlayerId to match server:', this.myPlayerId);
      }
    } else {
      console.log('❌ ERROR: No yourId in gameState! Cannot identify local player');
    }
    
    // Log player data details
    if (gameState.players) {
      console.log('👥 Players in gameState:');
      gameState.players.forEach(p => {
        const isMe = p.id === this.myPlayerId ? ' (ME)' : '';
        console.log(`  - ${p.id}${isMe}: ${p.name} | alive: ${p.isAlive} | score: ${p.score} | pos: (${p.head?.x?.toFixed(0)}, ${p.head?.y?.toFixed(0)})`);
      });
    }
    
    // Update players (will now correctly skip local player)
    this.updatePlayers(gameState.players);
    
    // Update food
    this.updateFood(gameState.food);
    
    // Update leaderboard
    this.updateLeaderboard(gameState.leaderboard);
    
    // Check for victory condition (last man standing)
    this.checkVictoryCondition(gameState.players);
    
    // Update boundary if present
    if (gameState.boundary) {
      this.boundary.updateFromServer(gameState.boundary);
    }
    
    // Update camera to follow own player - use yourId from server
    if (gameState.yourId && !this.gameEnded) {
      const myPlayer = gameState.players.find(p => p.id === gameState.yourId);
      if (myPlayer && myPlayer.isAlive) {
        // Debug camera movement
        console.log(`📷 Moving camera to player ${gameState.yourId} at (${myPlayer.head.x}, ${myPlayer.head.y})`);
        console.log(`📷 Current camera position: (${this.cameras.main.scrollX}, ${this.cameras.main.scrollY})`);
        
        this.cameras.main.centerOn(myPlayer.head.x, myPlayer.head.y);
        
        // Update score display
        this.scoreText.setText(`Score: ${myPlayer.score} | Length: ${myPlayer.segments.length}`);
        
        // Track max stats
        this.maxScore = Math.max(this.maxScore, myPlayer.score);
        this.maxLength = Math.max(this.maxLength, myPlayer.segments.length);
        
        // Store myPlayerId if not set
        if (!this.myPlayerId) {
          this.myPlayerId = gameState.yourId;
          console.log('✅ Set myPlayerId to:', this.myPlayerId);
        }
        
        // Create a visual indicator for the local player (temporary debug)
        console.log('🎨 About to render local player:', { 
          playerId: gameState.yourId, 
          playerName: myPlayer.name,
          hasExistingVisual: !!this.localPlayerHead 
        });
        this.renderLocalPlayer(myPlayer);
      } else {
        console.log('⚠️ myPlayer not found or not alive:', { yourId: gameState.yourId, found: !!myPlayer, alive: myPlayer?.isAlive });
      }
    } else if (gameState.yourId && this.gameEnded) {
      console.log('📷 Camera movement disabled - game has ended');
    } else {
      console.log('❌ No yourId in gameState!');
    }
  }
  
  private updatePlayers(playersData: any[]) {
    console.log(`\n🔄 UPDATE PLAYERS - Received ${playersData?.length || 0} players`);
    
    if (!playersData || !Array.isArray(playersData)) {
      console.error('❌ Invalid playersData:', playersData);
      return;
    }
    
    // Log all player data
    console.log('📋 All players in update:');
    playersData.forEach((p, idx) => {
      console.log(`  [${idx}] ID: ${p.id} | Name: ${p.name} | Alive: ${p.isAlive} | MyPlayer: ${p.id === this.myPlayerId}`);
    });
    
    // Log current tracked players
    console.log(`📦 Currently tracking ${this.players.size} players:`, Array.from(this.players.keys()));
    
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
    const playersToRemove: string[] = [];
    this.players.forEach((player, id) => {
      if (!playersData.find(p => p.id === id)) {
        console.log(`🗑️ Removing disconnected player: ${id}`);
        playersToRemove.push(id);
      }
    });
    playersToRemove.forEach(id => this.removePlayer(id));
    
    // Update existing players and add new ones
    playersData.forEach(playerData => {
      // IMPORTANT: Skip the local player - we don't create sprites for ourselves!
      if (playerData.id === this.myPlayerId) {
        console.log(`⏭️ Skipping local player: ${playerData.id} (that's me!)`);
        return; // Skip to next player
      }
      
      let player = this.players.get(playerData.id);
      
      if (!player) {
        console.log(`➕ Creating NEW player: ${playerData.id} (${playerData.name})`);
        // Create new player
        player = this.createRemotePlayer(playerData);
        this.players.set(playerData.id, player);
        console.log(`✅ Player ${playerData.id} added to players map. Total players: ${this.players.size}`);
      } else {
        console.log(`🔄 Updating existing player: ${playerData.id}`);
      }
      
      // Update player visuals
      this.updateRemotePlayer(player, playerData);
    });
    
    // Verify all players are visible
    console.log('👁️ Player visibility check:');
    this.players.forEach((player, id) => {
      console.log(`  - ${id}: sprite visible=${player.headSprite.visible}, name visible=${player.nameText.visible}`);
    });
    
    // Draw connection lines between all snake heads (debug mode only)
    this.drawConnectionLines();
  }
  
  private createRemotePlayer(playerData: any): RemotePlayer {
    // Enhanced debug logging
    console.log(`🎮 Creating player sprite for ${playerData.id}`);
    console.log(`  - Name: ${playerData.name || 'NO NAME'}`);
    console.log(`  - Color: 0x${playerData.color?.toString(16) || 'NO COLOR'}`);
    console.log(`  - Head position: (${playerData.head?.x || 0}, ${playerData.head?.y || 0})`);
    console.log(`  - Is alive: ${playerData.isAlive}`);
    console.log(`  - Segments count: ${playerData.segments?.length || 0}`);
    
    // Validate player data
    if (!playerData.head || typeof playerData.head.x !== 'number' || typeof playerData.head.y !== 'number') {
      console.error('❌ Invalid player head data:', playerData.head);
      // Create at default position
      playerData.head = { x: GAME_CONSTANTS.WORLD_WIDTH / 2, y: GAME_CONSTANTS.WORLD_HEIGHT / 2 };
    }
    
    // Create head sprite with error handling
    let headSprite;
    try {
      headSprite = this.add.circle(
        playerData.head.x,
        playerData.head.y,
        GAME_CONSTANTS.SNAKE_SEGMENT_SIZE,
        playerData.color || 0x00ff00 // Default to green if no color
      );
      
      // Make sure the sprite is on top
      headSprite.setDepth(10);
      
      // Add stroke for better visibility
      headSprite.setStrokeStyle(3, 0xffffff, 1); // White stroke for contrast
      
      // Ensure sprite is visible
      headSprite.setVisible(true);
      headSprite.setAlpha(1);
      
      // Add a bright fill to ensure visibility
      headSprite.setFillStyle(playerData.color || 0x00ff00, 1);
      
      console.log(`✅ Head sprite created successfully at (${headSprite.x}, ${headSprite.y})`);
    } catch (error) {
      console.error('❌ Error creating head sprite:', error);
      // Create a fallback sprite
      headSprite = this.add.circle(
        GAME_CONSTANTS.WORLD_WIDTH / 2,
        GAME_CONSTANTS.WORLD_HEIGHT / 2,
        GAME_CONSTANTS.SNAKE_SEGMENT_SIZE,
        0xff0000 // Red for error
      );
    }
    
    // Create name text with null checks
    const displayName = playerData.name || `Player ${playerData.id.substring(0, 6)}`;
    const nameText = this.add.text(
      playerData.head.x,
      playerData.head.y - 30,
      displayName,
      {
        fontSize: '14px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff',
        stroke: '#000000',
        strokeThickness: 2
      }
    ).setOrigin(0.5).setDepth(11);
    
    // Debug sprite creation results
    console.log(`📍 Sprite verification:`);
    console.log(`  - Head sprite exists: ${!!headSprite}`);
    console.log(`  - Position: (${headSprite.x}, ${headSprite.y})`);
    console.log(`  - Visible: ${headSprite.visible}`);
    console.log(`  - Alpha: ${headSprite.alpha}`);
    console.log(`  - Depth: ${headSprite.depth}`);
    console.log(`  - Name text: "${displayName}"`);
    
    // Check if sprite is within camera bounds
    const cameraBounds = this.cameras.main.getBounds();
    console.log(`📷 Camera bounds: (${cameraBounds.x}, ${cameraBounds.y}) to (${cameraBounds.right}, ${cameraBounds.bottom})`);
    const inView = headSprite.x >= cameraBounds.x && headSprite.x <= cameraBounds.right &&
                   headSprite.y >= cameraBounds.y && headSprite.y <= cameraBounds.bottom;
    console.log(`  - Sprite in camera view: ${inView}`);
    
    return {
      id: playerData.id,
      name: displayName,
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
    this.totalPlayers = leaderboard.length;
    
    leaderboard.slice(0, 5).forEach((entry, index) => {
      const isMe = entry.id === this.myPlayerId;
      const prefix = isMe ? '> ' : '  ';
      leaderboardText += `${prefix}${index + 1}. ${entry.name}: ${entry.score}\n`;
      
      // Track our rank
      if (isMe) {
        this.finalRank = index + 1;
      }
    });
    
    // If we're not in top 5, find our rank in the full leaderboard
    if (this.finalRank === 0) {
      const myEntry = leaderboard.find(entry => entry.id === this.myPlayerId);
      if (myEntry) {
        this.finalRank = leaderboard.indexOf(myEntry) + 1;
      }
    }
    
    this.leaderboardText.setText(leaderboardText);
  }
  
  private checkVictoryCondition(players: any[]) {
    // Skip if already won, game ended, or no players data
    if (this.hasWon || this.gameEnded || !players || !this.myPlayerId) {
      return;
    }
    
    // Track initial player count (when we first see more than 1 player)
    if (this.initialPlayerCount === 0 && players.length > 1) {
      this.initialPlayerCount = players.length;
      console.log('🎮 Game started with', this.initialPlayerCount, 'players');
    }
    
    // Only check victory if game started with multiple players
    if (this.initialPlayerCount <= 1) {
      return;
    }
    
    // Find local player and count alive players
    let localPlayer = null;
    let aliveCount = 0;
    let alivePlayerIds: string[] = [];
    
    players.forEach(player => {
      if (player.isAlive) {
        aliveCount++;
        alivePlayerIds.push(player.id);
        if (player.id === this.myPlayerId) {
          localPlayer = player;
        }
      }
    });
    
    // Don't log victory check every frame - too noisy
    // Only log when conditions might trigger
    if (aliveCount <= 2) {
      console.log('🏆 Victory check:', {
        initialPlayerCount: this.initialPlayerCount,
        aliveCount,
        localPlayerAlive: !!localPlayer,
        alivePlayerIds: alivePlayerIds.map(id => id.substring(0, 8)),
        hasWon: this.hasWon
      });
    }
    
    // Victory condition: local player alive and only 1 total player alive
    // Note: Server will send gameEnded event for staked games
    // This is mainly for non-staked games or as a backup
    if (localPlayer && aliveCount === 1 && this.initialPlayerCount > 1 && !this.roomContractAddress) {
      console.log('🏆 VICTORY! Local player is last man standing (non-staked game)!');
      this.hasWon = true;
      this.gameEnded = true;
      
      // Hide local player visuals (snake disappears)
      this.hideLocalPlayerVisuals();
      
      this.showGameOverModal('victory', {
        reason: 'Last man standing!',
        opponentsDefeated: this.initialPlayerCount - 1,
        victoryData: {
          aliveCount,
          initialPlayerCount: this.initialPlayerCount
        }
      });
    }
  }
  
  private hideLocalPlayerVisuals() {
    console.log('🫥 Hiding local player visuals (snake disappears)');
    
    // Hide local player head
    if (this.localPlayerHead) {
      this.localPlayerHead.setVisible(false);
      console.log('🫥 Hidden local player head');
    }
    
    // Hide local player name
    if (this.localPlayerName) {
      this.localPlayerName.setVisible(false);
      console.log('🫥 Hidden local player name');
    }
    
    // Hide all local player body segments
    this.localPlayerBody.forEach((sprite, index) => {
      if (sprite) {
        sprite.setVisible(false);
      }
    });
    if (this.localPlayerBody.length > 0) {
      console.log(`🫥 Hidden ${this.localPlayerBody.length} local player body segments`);
    }
    
    console.log('✅ Local player visuals completely hidden');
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
      'Arrow Keys: Turn | Space: Boost | Esc: Quit | D: Debug',
      {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff'
      }
    ).setOrigin(0.5, 1).setScrollFactor(0).setAlpha(0.7);
    
    // Create debug overlay (hidden by default)
    this.createDebugOverlay();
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
    
    // Skip input handling if game has ended (victory or death)
    if (this.gameEnded) {
      return;
    }
    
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
    console.log('🔄 MultiplayerGameScene shutting down - cleaning up all resources');
    
    if (this.networkManager) {
      // CRITICAL: Remove all event listeners to prevent memory leaks and conflicts
      console.log('🧹 Removing all network event listeners');
      this.networkManager.removeAllListeners('connected');
      this.networkManager.removeAllListeners('disconnected');
      this.networkManager.removeAllListeners('connectionError');
      this.networkManager.removeAllListeners('connectionTimeout');
      this.networkManager.removeAllListeners('roomJoined');
      this.networkManager.removeAllListeners('gameState');
      this.networkManager.removeAllListeners('playerDied');
      this.networkManager.removeAllListeners('error');
      this.networkManager.removeAllListeners('debugInfo');
      
      this.networkManager.disconnect();
      console.log('✅ Network manager cleaned up and disconnected');
    }
    
    // Clean up connection error UI
    this.hideConnectionError();
    
    // Clean up game over modal (this also cleans up DOM listeners)
    this.hideGameOverModal();
    
    // Clean up any remaining DOM event listeners
    if (this.gameOverEscapeHandler) {
      document.removeEventListener('keydown', this.gameOverEscapeHandler);
      this.gameOverEscapeHandler = undefined;
    }
    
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
    
    // Clean up local player visuals
    if (this.localPlayerHead) {
      this.localPlayerHead.destroy();
      this.localPlayerHead = undefined;
    }
    if (this.localPlayerName) {
      this.localPlayerName.destroy();
      this.localPlayerName = undefined;
    }
    this.localPlayerBody.forEach(sprite => sprite.destroy());
    this.localPlayerBody = [];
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
  
  private showGameOverModal(reason: 'death' | 'quit' | 'disconnect' | 'error' | 'victory', options: any = {}) {
    console.log('🎮 showGameOverModal called:', {
      reason,
      options,
      modalExists: !!this.gameOverModal,
      overlayExists: !!this.gameOverOverlay,
      myPlayerId: this.myPlayerId,
      sceneActive: this.scene.isActive()
    });
    
    // Prevent multiple modals from being created
    if (this.gameOverModal) {
      console.log('⚠️ Game over modal already exists, ignoring duplicate call');
      console.log('⚠️ Existing modal details:', {
        modalVisible: this.gameOverModal.visible,
        modalActive: this.gameOverModal.active,
        modalDepth: this.gameOverModal.depth
      });
      return;
    }
    
    // Set end time for survival calculation
    this.gameEndTime = Date.now();
    const survivalTime = Math.floor((this.gameEndTime - this.gameStartTime) / 1000);
    
    console.log('🎮 PROCEEDING to show game over modal:', {
      reason,
      survivalTime,
      gameStartTime: this.gameStartTime,
      gameEndTime: this.gameEndTime
    });
    
    // Remove any existing modal (safety check)
    this.hideGameOverModal();
    
    // Create overlay
    this.gameOverOverlay = this.add.rectangle(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      GameConfig.VIEWPORT_WIDTH,
      GameConfig.VIEWPORT_HEIGHT,
      0x000000,
      0.85
    ).setScrollFactor(0).setDepth(1000);
    
    // Create modal container
    this.gameOverModal = this.add.container(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2
    ).setScrollFactor(0).setDepth(1001);
    
    // Modal background
    const modalBg = this.add.rectangle(0, 0, 400, 500, 0x1a1a1a, 1);
    modalBg.setStrokeStyle(3, 0x333333, 1);
    this.gameOverModal.add(modalBg);
    
    // Title and icon based on reason
    let titleText = 'Game Over';
    let titleColor = '#ff4444';
    let icon = '💀';
    
    switch (reason) {
      case 'victory':
        titleText = 'Victory!';
        titleColor = '#00ff44';
        icon = '🏆';
        break;
      case 'death':
        titleText = 'You Died!';
        titleColor = '#ff4444';
        icon = '💀';
        break;
      case 'quit':
        titleText = 'Game Quit';
        titleColor = '#ffaa44';
        icon = '🚪';
        break;
      case 'disconnect':
        titleText = 'Connection Lost';
        titleColor = '#ff6666';
        icon = '📡';
        break;
      case 'error':
        titleText = 'Game Error';
        titleColor = '#ff4444';
        icon = '⚠️';
        break;
    }
    
    // Title
    const title = this.add.text(0, -200, `${icon} ${titleText}`, {
      fontSize: '32px',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: titleColor,
      fontStyle: 'bold'
    }).setOrigin(0.5);
    this.gameOverModal.add(title);
    
    // Stats section
    const statsY = -100;
    const lineHeight = 35;
    
    // Final Score
    const scoreText = this.add.text(0, statsY, `Final Score: ${this.maxScore}`, {
      fontSize: '20px',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: '#ffffff'
    }).setOrigin(0.5);
    this.gameOverModal.add(scoreText);
    
    // Snake Length
    const lengthText = this.add.text(0, statsY + lineHeight, `Max Length: ${this.maxLength}`, {
      fontSize: '20px',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: '#ffffff'
    }).setOrigin(0.5);
    this.gameOverModal.add(lengthText);
    
    // Survival Time
    const minutes = Math.floor(survivalTime / 60);
    const seconds = survivalTime % 60;
    const timeString = minutes > 0 ? `${minutes}m ${seconds}s` : `${seconds}s`;
    const timeText = this.add.text(0, statsY + lineHeight * 2, `Survival Time: ${timeString}`, {
      fontSize: '20px',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: '#ffffff'
    }).setOrigin(0.5);
    this.gameOverModal.add(timeText);
    
    // Rank (if available) or Victory stats
    if (reason === 'victory' && options.opponentsDefeated) {
      // Victory-specific stats
      const victoryText = this.add.text(0, statsY + lineHeight * 3, `🏆 CHAMPION! 🏆`, {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#00ff44',
        fontStyle: 'bold'
      }).setOrigin(0.5);
      this.gameOverModal.add(victoryText);
      
      const opponentsText = this.add.text(0, statsY + lineHeight * 4, `Opponents Defeated: ${options.opponentsDefeated}`, {
        fontSize: '20px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffdd44'
      }).setOrigin(0.5);
      this.gameOverModal.add(opponentsText);
    } else if (this.finalRank > 0 && this.totalPlayers > 1) {
      const rankText = this.add.text(0, statsY + lineHeight * 3, `Final Rank: #${this.finalRank} / ${this.totalPlayers}`, {
        fontSize: '20px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffdd44'
      }).setOrigin(0.5);
      this.gameOverModal.add(rankText);
    }
    
    // Check if we should show claim button for staked games
    const showClaimButton = options.showClaimButton && options.contractAddress;
    
    // Back to Menu button - positioned in world space for reliable clicking
    const buttonX = GameConfig.VIEWPORT_WIDTH / 2;
    // Adjust button position based on content (victory modal has extra content)
    const buttonY = reason === 'victory' && options.opponentsDefeated 
      ? GameConfig.VIEWPORT_HEIGHT / 2 + 180 
      : GameConfig.VIEWPORT_HEIGHT / 2 + 150;
    
    // Create claim prize button for staked game winners
    if (showClaimButton) {
      const claimButtonBg = this.add.rectangle(buttonX, buttonY, 200, 50, 0xFFD700, 1); // Gold color for claim
      claimButtonBg.setStrokeStyle(3, 0xFFFF00, 1);
      claimButtonBg.setScrollFactor(0).setDepth(1002);
      claimButtonBg.setInteractive({ useHandCursor: true });
      
      const claimButtonText = this.add.text(buttonX, buttonY, 'Claim Prize!', {
        fontSize: '20px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#000000',
        fontStyle: 'bold'
      }).setOrigin(0.5).setScrollFactor(0).setDepth(1003);
      
      // Store references
      (this.gameOverModal as any).claimButtonBg = claimButtonBg;
      (this.gameOverModal as any).claimButtonText = claimButtonText;
      
      // Claim button interactions
      claimButtonBg.on('pointerover', () => {
        claimButtonBg.setScale(1.05);
        claimButtonText.setScale(1.05);
      });
      
      claimButtonBg.on('pointerout', () => {
        claimButtonBg.setScale(1);
        claimButtonText.setScale(1);
      });
      
      claimButtonBg.on('pointerdown', () => {
        console.log('💰 Claim button clicked - showing claim modal');
        this.hideGameOverModal();
        this.showClaimModal(options.contractAddress);
      });
      
      // Also add Back to Menu button below claim button
      const menuButtonY = buttonY + 60;
      const menuButtonBg = this.add.rectangle(buttonX, menuButtonY, 200, 40, 0x666666, 1);
      menuButtonBg.setStrokeStyle(2, 0x999999, 1);
      menuButtonBg.setScrollFactor(0).setDepth(1002);
      menuButtonBg.setInteractive({ useHandCursor: true });
      
      const menuButtonText = this.add.text(buttonX, menuButtonY, 'Skip (Menu)', {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff'
      }).setOrigin(0.5).setScrollFactor(0).setDepth(1003);
      
      // Store references
      (this.gameOverModal as any).menuButtonBg = menuButtonBg;
      (this.gameOverModal as any).menuButtonText = menuButtonText;
      
      menuButtonBg.on('pointerover', () => {
        menuButtonBg.setScale(1.05);
        menuButtonText.setScale(1.05);
      });
      
      menuButtonBg.on('pointerout', () => {
        menuButtonBg.setScale(1);
        menuButtonText.setScale(1);
      });
      
      menuButtonBg.on('pointerdown', () => {
        console.log('🏠 Skip claim - returning to menu');
        this.returnToMenu();
      });
    } else {
      // Normal back to menu button
      const buttonBg = this.add.rectangle(buttonX, buttonY, 200, 50, 0x4a90e2, 1);
      buttonBg.setStrokeStyle(3, 0x6bb6ff, 1); // Thicker stroke for visibility
      buttonBg.setScrollFactor(0).setDepth(1002); // Higher depth than modal
      
      // Add unique identifier for debugging
      const buttonId = `gameOverButton_${Date.now()}`;
      (buttonBg as any).buttonId = buttonId;
      
      console.log(`🔘 Creating button "${buttonId}" at (${buttonX}, ${buttonY}) with depth ${buttonBg.depth}`);
      
      buttonBg.setInteractive({ useHandCursor: true });
      
      console.log(`🔘 Button made interactive: ${buttonBg.input !== null}`);
      console.log(`🔘 Button interactive area: ${buttonBg.input?.hitArea?.width}x${buttonBg.input?.hitArea?.height}`);
      console.log(`🔘 Button cursor enabled: ${(buttonBg.input as any)?.cursor === 'pointer'}`);
      
      const buttonText = this.add.text(buttonX, buttonY, 'Back to Menu', {
        fontSize: '20px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff',
        fontStyle: 'bold'
      }).setOrigin(0.5).setScrollFactor(0).setDepth(1003); // Highest depth
      
      // Store button references for cleanup
      (this.gameOverModal as any).buttonBg = buttonBg;
      (this.gameOverModal as any).buttonText = buttonText;
      
      // Button interactions with debug logging
      buttonBg.on('pointerover', () => {
        console.log(`🔘 Button "${buttonId}" hover - pointerover event fired`);
        buttonBg.setFillStyle(0x5ba0f2);
        buttonBg.setScale(1.05);
        buttonText.setScale(1.05);
      });
      
      buttonBg.on('pointerout', () => {
        console.log(`🔘 Button "${buttonId}" unhover - pointerout event fired`);
        buttonBg.setFillStyle(0x4a90e2);
        buttonBg.setScale(1);
        buttonText.setScale(1);
      });
      
      buttonBg.on('pointerdown', () => {
        console.log(`🔘 Button "${buttonId}" clicked - pointerdown event fired`);
        console.log('🏠 Returning to menu from game over modal');
        this.returnToMenu();
      });
      
      // Also add click event as backup
      buttonBg.on('pointerup', () => {
        console.log(`🔘 Button "${buttonId}" release - pointerup event fired`);
      });
    }
    
    // Animate modal entrance
    this.gameOverModal.setScale(0.8);
    this.gameOverModal.setAlpha(0);
    
    this.tweens.add({
      targets: this.gameOverModal,
      scale: 1,
      alpha: 1,
      duration: 300,
      ease: 'Back.easeOut'
    });
    
    // Also allow ESC or Enter to return to menu
    // Clean up any existing handler first
    if (this.gameOverEscapeHandler) {
      document.removeEventListener('keydown', this.gameOverEscapeHandler);
    }
    
    this.gameOverEscapeHandler = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter') {
        console.log('🔑 Keyboard shortcut triggered:', event.key);
        if (this.gameOverEscapeHandler) {
          document.removeEventListener('keydown', this.gameOverEscapeHandler);
          this.gameOverEscapeHandler = undefined;
        }
        this.returnToMenu();
      }
    };
    document.addEventListener('keydown', this.gameOverEscapeHandler);
  }
  
  private hideGameOverModal() {
    console.log('🧹 Cleaning up game over modal');
    
    // Clean up DOM event listener first
    if (this.gameOverEscapeHandler) {
      console.log('🧹 Removing keyboard event listener');
      document.removeEventListener('keydown', this.gameOverEscapeHandler);
      this.gameOverEscapeHandler = undefined;
    }
    
    if (this.gameOverModal) {
      // Clean up button elements that are outside the container
      const buttonBg = (this.gameOverModal as any).buttonBg;
      const buttonText = (this.gameOverModal as any).buttonText;
      const claimButtonBg = (this.gameOverModal as any).claimButtonBg;
      const claimButtonText = (this.gameOverModal as any).claimButtonText;
      const menuButtonBg = (this.gameOverModal as any).menuButtonBg;
      const menuButtonText = (this.gameOverModal as any).menuButtonText;
      
      if (buttonBg) {
        console.log('🧹 Cleaning up button background');
        // Remove all event listeners before destroying
        buttonBg.removeAllListeners();
        buttonBg.destroy();
      }
      if (buttonText) {
        console.log('🧹 Cleaning up button text');
        buttonText.destroy();
      }
      
      // Clean up claim button if it exists
      if (claimButtonBg) {
        console.log('🧹 Cleaning up claim button background');
        claimButtonBg.removeAllListeners();
        claimButtonBg.destroy();
      }
      if (claimButtonText) {
        console.log('🧹 Cleaning up claim button text');
        claimButtonText.destroy();
      }
      
      // Clean up menu button if it exists
      if (menuButtonBg) {
        console.log('🧹 Cleaning up menu button background');
        menuButtonBg.removeAllListeners();
        menuButtonBg.destroy();
      }
      if (menuButtonText) {
        console.log('🧹 Cleaning up menu button text');
        menuButtonText.destroy();
      }
      
      this.gameOverModal.destroy();
      this.gameOverModal = undefined;
    }
    if (this.gameOverOverlay) {
      this.gameOverOverlay.destroy();
      this.gameOverOverlay = undefined;
    }
  }
  
  private showClaimModal(contractAddress: string) {
    console.log('💰 Showing claim prize modal for contract:', contractAddress);
    
    // Create a React root to render the modal
    const modalContainer = document.createElement('div');
    modalContainer.id = 'claim-modal-container';
    document.body.appendChild(modalContainer);
    
    // Import and render the ClaimModal component with error handling
    import('../../components/ClaimModal')
      .then(({ ClaimModal }) => {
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
          
          console.log('✅ React components and providers loaded, rendering claim modal...');
          
          // Wrap ClaimModal with all necessary providers
          root.render(
            createElement(WagmiProvider, { config: wagmiConfig },
              createElement(QueryClientProvider, { client: queryClient },
                createElement(RainbowKitProvider, {},
                  createElement(ClaimModal, {
                    isOpen: true,
                    onClose: () => {
                      root.unmount();
                      document.body.removeChild(modalContainer);
                      // Return to menu after claiming
                      this.returnToMenu();
                    },
                    roomAddress: contractAddress as `0x${string}`,
                    onClaimComplete: () => {
                      console.log('✅ Prize claimed successfully!');
                      // Auto close after successful claim
                      setTimeout(() => {
                        root.unmount();
                        document.body.removeChild(modalContainer);
                        this.returnToMenu();
                      }, 3000);
                    }
                  })
                )
              )
            )
          );
        }).catch(err => {
          console.error('❌ Failed to import providers:', err);
          // Still return to menu even if modal fails
          this.returnToMenu();
        });
      })
      .catch(err => {
        console.error('❌ Failed to import ClaimModal:', err);
        // Still return to menu even if modal fails
        this.returnToMenu();
      });
  }
  
  private returnToMenu() {
    console.log('🔌 Disconnecting and returning to menu');
    
    // Clean up modal
    this.hideGameOverModal();
    
    // Disconnect from server
    try {
      this.networkManager.disconnect();
      console.log('✅ NetworkManager disconnected successfully');
    } catch (error) {
      console.warn('⚠️ Error disconnecting NetworkManager:', error);
    }
    
    // Return to menu
    this.scene.start('MenuScene');
  }
  
  private renderLocalPlayer(playerData: any) {
    // Create or update local player visuals (temporary for debugging)
    console.log('🎨 renderLocalPlayer called with:', {
      playerId: playerData.id,
      playerName: playerData.name,
      headPosition: `(${playerData.head.x}, ${playerData.head.y})`,
      color: playerData.color,
      hasExistingHead: !!this.localPlayerHead,
      hasExistingName: !!this.localPlayerName
    });
    
    if (!this.localPlayerHead) {
      console.log('🎨 Creating local player visual for the first time');
      const displayName = playerData.name + ' (YOU)';
      console.log('🏷️ Local player display name will be:', displayName);
      
      this.localPlayerHead = this.add.circle(
        playerData.head.x,
        playerData.head.y,
        GAME_CONSTANTS.SNAKE_SEGMENT_SIZE,
        playerData.color || 0x00ff00
      );
      this.localPlayerHead.setDepth(10);
      this.localPlayerHead.setStrokeStyle(3, 0xffffff, 1);
      
      this.localPlayerName = this.add.text(
        playerData.head.x,
        playerData.head.y - 30,
        displayName,
        {
          fontSize: '14px',
          fontFamily: GameConfig.UI_FONT_FAMILY,
          color: '#ffff00',
          stroke: '#000000',
          strokeThickness: 2
        }
      ).setOrigin(0.5).setDepth(11);
      
      console.log('✅ Created local player visuals:', {
        headVisible: this.localPlayerHead.visible,
        nameVisible: this.localPlayerName.visible,
        nameText: this.localPlayerName.text
      });
    } else {
      console.log('🔄 Updating existing local player visual position');
      // Update position
      this.localPlayerHead.setPosition(playerData.head.x, playerData.head.y);
      this.localPlayerName?.setPosition(playerData.head.x, playerData.head.y - 30);
      
      // Ensure name text is correct (in case it got reset)
      const expectedName = playerData.name + ' (YOU)';
      if (this.localPlayerName && this.localPlayerName.text !== expectedName) {
        console.log('🏷️ Correcting local player name from', this.localPlayerName.text, 'to', expectedName);
        this.localPlayerName.setText(expectedName);
      }
    }
    
    // Update body segments
    while (this.localPlayerBody.length > playerData.segments.length - 1) {
      const sprite = this.localPlayerBody.pop();
      sprite?.destroy();
    }
    
    while (this.localPlayerBody.length < playerData.segments.length - 1) {
      const sprite = this.add.circle(0, 0, GAME_CONSTANTS.SNAKE_SEGMENT_SIZE, playerData.color || 0x00ff00);
      sprite.setAlpha(0.8);
      sprite.setDepth(9);
      this.localPlayerBody.push(sprite);
    }
    
    // Position body segments
    for (let i = 1; i < playerData.segments.length; i++) {
      const segment = playerData.segments[i];
      const sprite = this.localPlayerBody[i - 1];
      if (sprite) {
        sprite.setPosition(segment.x, segment.y);
      }
    }
  }
}