import Phaser from 'phaser';
import { GameConfig } from '../utils/GameConfig';

interface MockPlayer {
  id: string;
  name: string;
  wallet: string;
  joinTime: number;
}

export class MatchmakingScene extends Phaser.Scene {
  private playersJoined: MockPlayer[] = [];
  private maxPlayers: number = 8;
  private playerSlots: Phaser.GameObjects.Container[] = [];
  private statusText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private startTime: number = 0;
  private mockJoinInterval?: Phaser.Time.TimerEvent;
  private updateInterval?: Phaser.Time.TimerEvent;
  
  constructor() {
    super({ key: 'MatchmakingScene' });
  }
  
  create() {
    // Background
    this.cameras.main.setBackgroundColor(GameConfig.COLORS.BACKGROUND);
    this.createGrid();
    
    // Title
    const title = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      60,
      'QUICK MATCHMAKING',
      {
        fontSize: '42px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#00FF88',
        fontStyle: 'bold'
      }
    ).setOrigin(0.5);
    
    // Animated glow effect for title
    this.tweens.add({
      targets: title,
      alpha: { from: 0.7, to: 1 },
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    
    // Status text
    this.statusText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      120,
      'Finding players...',
      {
        fontSize: '24px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff'
      }
    ).setOrigin(0.5);
    
    // Timer
    this.timerText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      150,
      'Time elapsed: 0s',
      {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#888888'
      }
    ).setOrigin(0.5);
    
    // Prize pool info
    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      190,
      '💰 Entry Fee: 100 USDC | Prize Pool: 800 USDC',
      {
        fontSize: '20px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#FFD700'
      }
    ).setOrigin(0.5);
    
    // Create player slots UI
    this.createPlayerSlots();
    
    // Back button
    const backButton = this.add.rectangle(
      100,
      GameConfig.VIEWPORT_HEIGHT - 50,
      120,
      40,
      0x666666
    ).setInteractive({ useHandCursor: true });
    
    const backButtonText = this.add.text(
      100,
      GameConfig.VIEWPORT_HEIGHT - 50,
      'CANCEL',
      {
        fontSize: '18px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff'
      }
    ).setOrigin(0.5);
    
    backButton.on('pointerover', () => {
      backButton.setScale(1.1);
      backButtonText.setScale(1.1);
    });
    
    backButton.on('pointerout', () => {
      backButton.setScale(1);
      backButtonText.setScale(1);
    });
    
    backButton.on('pointerdown', () => {
      this.cleanup();
      this.scene.start('MenuScene');
    });
    
    // Instructions
    this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT - 80,
      'Waiting for 8 players to start the match...',
      {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#ffffff'
      }
    ).setOrigin(0.5).setAlpha(0.7);
    
    // Start mock matchmaking
    this.startTime = Date.now();
    this.startMockMatchmaking();
    
    // Update timer
    this.updateInterval = this.time.addEvent({
      delay: 100,
      callback: this.updateTimer,
      callbackScope: this,
      loop: true
    });
  }
  
  private createPlayerSlots() {
    const startX = GameConfig.VIEWPORT_WIDTH / 2 - 180;
    const startY = 250;
    const slotWidth = 180;
    const slotHeight = 60;
    const spacing = 10;
    const cols = 2;
    
    for (let i = 0; i < this.maxPlayers; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (slotWidth + spacing * 2);
      const y = startY + row * (slotHeight + spacing);
      
      const container = this.add.container(x, y);
      
      // Slot background
      const bg = this.add.rectangle(0, 0, slotWidth, slotHeight, 0x222222, 0.8);
      bg.setStrokeStyle(2, 0x444444);
      container.add(bg);
      
      // Slot number
      const slotNumber = this.add.text(-80, -20, `#${i + 1}`, {
        fontSize: '14px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#666666'
      });
      container.add(slotNumber);
      
      // Waiting text (will be replaced with player info)
      const waitingText = this.add.text(0, 0, 'Waiting...', {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#666666'
      }).setOrigin(0.5);
      container.add(waitingText);
      
      this.playerSlots.push(container);
    }
  }
  
  private startMockMatchmaking() {
    // Add yourself immediately
    this.addMockPlayer();
    
    // Add other players gradually but never reach 8
    let joinDelay = 2000;
    this.mockJoinInterval = this.time.addEvent({
      delay: joinDelay,
      callback: () => {
        const currentCount = this.playersJoined.length;
        
        // Never let it reach 8 players - max out at 6 or 7
        const maxAllowed = Math.random() > 0.5 ? 6 : 7;
        
        // Random chance to add or remove a player
        const action = Math.random();
        
        if (action > 0.6 && currentCount < maxAllowed) {
          // Add a player (but not if we're at the soft limit)
          this.addMockPlayer();
        } else if (action < 0.15 && currentCount > 2) {
          // Sometimes remove a player (but never remove "You")
          this.removeMockPlayer();
        }
        
        // Vary the join delay to make it feel more realistic
        if (currentCount >= 4) {
          joinDelay = Math.random() * 3000 + 1000; // 1-4 seconds
        } else {
          joinDelay = Math.random() * 4000 + 2000; // 2-6 seconds
        }
        
        // Never start the match - always keep waiting
      },
      callbackScope: this,
      loop: true
    });
  }
  
  private addMockPlayer() {
    const playerNumber = this.playersJoined.length + 1;
    const isYou = playerNumber === 1;
    
    const mockPlayer: MockPlayer = {
      id: `player${playerNumber}`,
      name: isYou ? 'You' : this.generateRandomName(),
      wallet: this.generateRandomWallet(),
      joinTime: Date.now()
    };
    
    this.playersJoined.push(mockPlayer);
    this.updatePlayerSlot(this.playersJoined.length - 1, mockPlayer);
    this.updateStatus();
  }
  
  private removeMockPlayer() {
    // Never remove the first player (You)
    if (this.playersJoined.length <= 1) return;
    
    // Remove a random player (not the first one)
    const indexToRemove = Math.floor(Math.random() * (this.playersJoined.length - 1)) + 1;
    this.playersJoined.splice(indexToRemove, 1);
    
    // Update all slots
    this.updateAllSlots();
    this.updateStatus();
  }
  
  private updateAllSlots() {
    // Clear all slots first
    this.playerSlots.forEach((slot, index) => {
      slot.removeAll(true);
      
      // Reset to empty slot
      const bg = this.add.rectangle(0, 0, 180, 60, 0x222222, 0.8);
      bg.setStrokeStyle(2, 0x444444);
      slot.add(bg);
      
      const slotNumber = this.add.text(-80, -20, `#${index + 1}`, {
        fontSize: '14px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#666666'
      });
      slot.add(slotNumber);
      
      const waitingText = this.add.text(0, 0, 'Waiting...', {
        fontSize: '16px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#666666'
      }).setOrigin(0.5);
      slot.add(waitingText);
    });
    
    // Re-add current players
    this.playersJoined.forEach((player, index) => {
      this.updatePlayerSlot(index, player);
    });
  }
  
  private updatePlayerSlot(index: number, player: MockPlayer) {
    const slot = this.playerSlots[index];
    if (!slot) return;
    
    // Clear existing content
    slot.removeAll(true);
    
    // Determine if this is the first player (you)
    const isYou = index === 0;
    
    // Slot background with joined color
    const bg = this.add.rectangle(0, 0, 180, 60, isYou ? 0x00FF88 : 0x0088FF, 0.3);
    bg.setStrokeStyle(2, isYou ? 0x00FF88 : 0x0088FF);
    slot.add(bg);
    
    // Slot number
    const slotNumber = this.add.text(-80, -20, `#${index + 1}`, {
      fontSize: '14px',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: '#00FF88'
    });
    slot.add(slotNumber);
    
    // Wallet address (centered and larger)
    const walletText = this.add.text(0, 0, player.wallet, {
      fontSize: '14px',
      fontFamily: GameConfig.UI_FONT_FAMILY,
      color: '#ffffff',
      fontStyle: isYou ? 'bold' : 'normal'
    }).setOrigin(0.5);
    slot.add(walletText);
    
    // Add "You" indicator for first player
    if (isYou) {
      const youText = this.add.text(0, 18, '(You)', {
        fontSize: '11px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#00FF88'
      }).setOrigin(0.5);
      slot.add(youText);
    }
    
    // Add join animation
    this.tweens.add({
      targets: slot,
      scale: { from: 0.8, to: 1 },
      alpha: { from: 0, to: 1 },
      duration: 300,
      ease: 'Back.easeOut'
    });
  }
  
  private updateStatus() {
    const remaining = this.maxPlayers - this.playersJoined.length;
    if (remaining > 0) {
      this.statusText.setText(`Waiting for ${remaining} more player${remaining > 1 ? 's' : ''}...`);
    } else {
      this.statusText.setText('Match found! Starting game...');
      this.statusText.setColor('#00FF88');
    }
  }
  
  private updateTimer() {
    const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
    this.timerText.setText(`Time elapsed: ${elapsed}s`);
  }
  
  private _startMatch() {
    // Stop adding more players
    if (this.mockJoinInterval) {
      this.mockJoinInterval.remove();
    }
    
    // Show starting message
    const startingText = this.add.text(
      GameConfig.VIEWPORT_WIDTH / 2,
      GameConfig.VIEWPORT_HEIGHT / 2,
      'MATCH STARTING!',
      {
        fontSize: '48px',
        fontFamily: GameConfig.UI_FONT_FAMILY,
        color: '#00FF88',
        fontStyle: 'bold'
      }
    ).setOrigin(0.5).setAlpha(0);
    
    // Animate starting text
    this.tweens.add({
      targets: startingText,
      alpha: 1,
      scale: { from: 0.5, to: 1.2 },
      duration: 1000,
      ease: 'Power2',
      onComplete: () => {
        // Wait a bit then go back to menu (since this is mock)
        this.time.delayedCall(2000, () => {
          this.cleanup();
          this.scene.start('MenuScene');
        });
      }
    });
  }
  
  private generateRandomName(): string {
    const names = [
      'SnakeMaster', 'ProGamer', 'NoobSlayer', 'ElitePlayer',
      'CryptoKing', 'BlockchainBro', 'Web3Warrior', 'DeFiDegen',
      'SnakeCharmer', 'ApexPredator', 'ToxicVenom', 'SpeedDemon'
    ];
    return names[Math.floor(Math.random() * names.length)] + Math.floor(Math.random() * 999);
  }
  
  private generateRandomWallet(): string {
    const hex = '0123456789ABCDEF';
    let wallet = '0x';
    // Generate first 4 characters
    for (let i = 0; i < 4; i++) {
      wallet += hex[Math.floor(Math.random() * hex.length)];
    }
    wallet += '...';
    // Generate last 4 characters
    for (let i = 0; i < 4; i++) {
      wallet += hex[Math.floor(Math.random() * hex.length)];
    }
    return wallet;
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
  
  private cleanup() {
    if (this.mockJoinInterval) {
      this.mockJoinInterval.remove();
    }
    if (this.updateInterval) {
      this.updateInterval.remove();
    }
  }
  
  shutdown() {
    this.cleanup();
  }
}