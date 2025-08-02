import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData, PlayerInput, GameStateUpdate, LeaderboardEntry } from '@snakestake/shared';
import { GAME_CONSTANTS } from '@snakestake/shared';
import { Player } from './entities/Player.js';
import { Food } from './entities/Food.js';
import { CollisionSystem } from './systems/CollisionSystem.js';
import { BoundarySystem } from './systems/BoundarySystem.js';

export class GameRoom {
  private id: string;
  private io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
  private players: Map<string, Player> = new Map();
  private food: Map<string, Food> = new Map();
  private collisionSystem: CollisionSystem;
  private boundarySystem: BoundarySystem;
  private lastUpdateTime: number = 0;
  private networkUpdateAccumulator: number = 0;
  private gameLoopInterval?: NodeJS.Timeout;
  private foodSpawnAccumulator: number = 0;
  private creatorId: string | null = null;
  private gameStarted: boolean = false;
  private contractAddress: string | null = null;
  private entryFee: string | null = null;
  private playerStakes: Map<string, boolean> = new Map();
  
  constructor(id: string, io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) {
    this.id = id;
    this.io = io;
    this.collisionSystem = new CollisionSystem();
    this.boundarySystem = new BoundarySystem();
  }
  
  start() {
    if (this.gameStarted) return;
    
    this.gameStarted = true;
    this.spawnInitialFood();
    
    // Start boundary system
    this.boundarySystem.start();
    
    // Notify all players game has started
    this.io.to(this.id).emit('gameStarted');
    
    // Set lastUpdateTime right before starting the game loop
    // This prevents huge deltaTime on first update
    this.lastUpdateTime = Date.now();
    
    // Start game loop
    const tickRate = 1000 / GAME_CONSTANTS.SERVER_TICK_RATE;
    this.gameLoopInterval = setInterval(() => this.update(), tickRate);
  }
  
  stop() {
    if (this.gameLoopInterval) {
      clearInterval(this.gameLoopInterval);
    }
    
    // Stop boundary system
    this.boundarySystem.stop();
  }
  
  private update() {
    if (!this.gameStarted) return;
    
    const now = Date.now();
    const deltaTime = now - this.lastUpdateTime;
    this.lastUpdateTime = now;
    
    // Update all players
    this.players.forEach(player => {
      if (player.isAlive) {
        player.update(deltaTime);
        
        // Check collisions
        this.checkPlayerCollisions(player);
      }
    });
    
    // Spawn food periodically
    this.foodSpawnAccumulator += deltaTime;
    if (this.foodSpawnAccumulator >= GAME_CONSTANTS.FOOD_SPAWN_RATE) {
      this.foodSpawnAccumulator = 0;
      this.spawnFood();
    }
    
    // Send network updates at lower rate
    this.networkUpdateAccumulator += deltaTime;
    const networkUpdateInterval = 1000 / GAME_CONSTANTS.NETWORK_UPDATE_RATE;
    if (this.networkUpdateAccumulator >= networkUpdateInterval) {
      this.networkUpdateAccumulator = 0;
      this.sendGameState();
    }
  }
  
  private checkPlayerCollisions(player: Player) {
    // Debug logging for boundary check
    const head = player.getHead();
    
    // Check food collisions
    this.food.forEach((food, foodId) => {
      if (this.collisionSystem.checkCircleCollision(
        player.getHead(),
        GAME_CONSTANTS.SNAKE_SEGMENT_SIZE,
        { x: food.x, y: food.y },
        food.size
      )) {
        // Player ate food
        player.grow(food.isSpecial ? 3 : 1);
        player.addScore(food.value);
        
        // Remove food and notify clients
        this.food.delete(foodId);
        this.io.to(this.id).emit('foodEaten', {
          playerId: player.id,
          foodId: foodId,
          newSegments: food.isSpecial ? 3 : 1
        });
      }
    });
    
    // Check collisions with other players
    this.players.forEach(otherPlayer => {
      if (otherPlayer.id !== player.id && otherPlayer.isAlive) {
        const collision = this.collisionSystem.checkSnakeHeadToBodyCollision(
          player.getHead(),
          GAME_CONSTANTS.SNAKE_SEGMENT_SIZE,
          otherPlayer.getSegments()
        );
        
        if (collision) {
          this.killPlayer(player, `Collision with player ${otherPlayer.name}`);
        }
      }
    });
    
    // Check self collision
    if (player.checkSelfCollision()) {
      console.log(`Player ${player.id} died from self collision`);
      this.killPlayer(player, 'Self collision');
    }
    
    // Check boundary collision - circular boundary
    if (this.boundarySystem.isCircleOutsideBoundary(head.x, head.y, GAME_CONSTANTS.SNAKE_SEGMENT_SIZE)) {
      const boundaryState = this.boundarySystem.getState();
      console.log(`Killing player ${player.id} - outside circular boundary at (${head.x}, ${head.y})`);
      console.log(`Boundary center: (${boundaryState.centerX}, ${boundaryState.centerY}), radius: ${boundaryState.radius}`);
      this.killPlayer(player, `Outside boundary at (${head.x.toFixed(2)}, ${head.y.toFixed(2)})`);
    }
    
    // Also check world bounds to prevent going completely off-map
    if (head.x < -100 || head.x > GAME_CONSTANTS.WORLD_WIDTH + 100 ||
        head.y < -100 || head.y > GAME_CONSTANTS.WORLD_HEIGHT + 100) {
      console.log(`Killing player ${player.id} - way out of world bounds at (${head.x}, ${head.y})`);
      this.killPlayer(player, `Out of world at (${head.x.toFixed(2)}, ${head.y.toFixed(2)})`);
    }
  }
  
  private killPlayer(player: Player, reason: string = 'unknown') {
    const deathInfo = {
      playerId: player.id,
      event: 'death' as const,
      reason,
      position: player.getHead(),
      details: {
        aliveTime: player.getAliveTime(),
        segments: player.getSegments().map(s => ({ x: s.x, y: s.y })),
        worldBounds: { width: GAME_CONSTANTS.WORLD_WIDTH, height: GAME_CONSTANTS.WORLD_HEIGHT }
      },
      timestamp: Date.now()
    };
    
    console.log(`\n=== KILLING PLAYER ${player.id} ===`);
    console.log(`Reason: ${reason}`);
    console.log(`Player alive time: ${deathInfo.details.aliveTime}ms`);
    console.log(`Head position: (${deathInfo.position.x}, ${deathInfo.position.y})`);
    console.log(`All segments:`, player.getSegments().map(s => `(${s.x.toFixed(2)}, ${s.y.toFixed(2)})`));
    console.log(`=== END KILL INFO ===\n`);
    
    // Send debug info to all clients in the room
    this.io.to(this.id).emit('debugInfo', deathInfo);
    
    player.die();
    
    // Drop food where the snake died
    const droppedFood: Food[] = [];
    const segments = player.getSegments();
    
    segments.forEach((segment, index) => {
      if (index % 2 === 0) { // Drop food every other segment
        const food = new Food(
          segment.x + (Math.random() - 0.5) * 20,
          segment.y + (Math.random() - 0.5) * 20,
          false
        );
        this.food.set(food.id, food);
        droppedFood.push(food);
      }
    });
    
    // Notify clients
    this.io.to(this.id).emit('playerDied', {
      playerId: player.id,
      droppedFood: droppedFood.map(f => ({
        id: f.id,
        x: f.x,
        y: f.y,
        value: f.value,
        size: f.size,
        color: f.color,
        isSpecial: f.isSpecial
      }))
    });
    
    // Check if we have a winner
    const winner = this.getWinner();
    if (winner && this.contractAddress) {
      console.log(`🏆 Game ended! Winner: ${winner.walletAddress}`);
      this.io.to(this.id).emit('gameEnded', {
        winner,
        contractAddress: this.contractAddress
      });
      
      // Trigger contract to end game
      this.endGameOnContract(winner.walletAddress);
    }
  }
  
  private async endGameOnContract(winnerAddress: string) {
    if (!this.contractAddress) return;
    
    try {
      // Import ContractService to call endGame
      const { ContractService } = await import('./services/ContractService.js');
      const contractService = new ContractService();
      
      const success = await contractService.endGame(
        this.contractAddress as any,
        winnerAddress as any
      );
      
      if (success) {
        console.log(`✅ Game ended on contract for winner ${winnerAddress}`);
      } else {
        console.error(`❌ Failed to end game on contract`);
      }
    } catch (error) {
      console.error(`❌ Error ending game on contract:`, error);
    }
  }
  
  private spawnInitialFood() {
    for (let i = 0; i < GAME_CONSTANTS.MAX_FOOD_COUNT; i++) {
      this.spawnFood();
    }
  }
  
  private spawnFood() {
    if (this.food.size >= GAME_CONSTANTS.MAX_FOOD_COUNT) return;
    
    const food = new Food(
      Math.random() * GAME_CONSTANTS.WORLD_WIDTH,
      Math.random() * GAME_CONSTANTS.WORLD_HEIGHT,
      Math.random() < GAME_CONSTANTS.SPECIAL_FOOD_CHANCE
    );
    
    this.food.set(food.id, food);
  }
  
  private sendGameState() {
    const leaderboard = this.getLeaderboard();
    
    // Send personalized game state to each player
    this.players.forEach((player, playerId) => {
      const socket = player.socket;
      if (socket && socket.connected) {
        const boundaryState = this.boundarySystem.getState();
        const gameState: GameStateUpdate = {
          players: Array.from(this.players.values()).map(p => ({
            id: p.id,
            name: p.name,
            walletAddress: p.walletAddress || '',
            head: p.getHead(),
            segments: p.getSegments().map(s => ({ x: s.x, y: s.y })),
            angle: p.angle,
            speed: p.speed,
            color: p.color,
            score: p.score,
            isAlive: p.isAlive
          })),
          food: Array.from(this.food.values()).map(f => ({
            id: f.id,
            x: f.x,
            y: f.y,
            value: f.value,
            size: f.size,
            color: f.color,
            isSpecial: f.isSpecial
          })),
          leaderboard,
          serverTime: Date.now(),
          yourId: playerId,
          boundary: {
            centerX: boundaryState.centerX,
            centerY: boundaryState.centerY,
            radius: boundaryState.radius,
            shrinking: boundaryState.shrinking,
            nextShrinkTime: boundaryState.nextShrinkTime
          }
        };
        
        socket.emit('gameState', gameState);
      }
    });
  }
  
  private getLeaderboard(): LeaderboardEntry[] {
    return Array.from(this.players.values())
      .filter(p => p.isAlive)
      .sort((a, b) => b.score - a.score)
      .slice(0, GAME_CONSTANTS.LEADERBOARD_SIZE)
      .map(p => ({
        id: p.id,
        name: p.name,
        score: p.score,
        length: p.getLength()
      }));
  }
  
  addPlayer(playerId: string, name: string, socket: Socket, walletAddress?: string) {
    // Calculate safe spawn area considering initial snake length
    // Need extra margin because snake can face any direction
    const safeMargin = GAME_CONSTANTS.SNAKE_INITIAL_SIZE * GAME_CONSTANTS.SNAKE_MIN_DISTANCE + 100;
    
    // Get safe spawn position within current boundary
    const spawnPos = this.boundarySystem.getSafeSpawnPosition(safeMargin);
    const spawnX = spawnPos.x;
    const spawnY = spawnPos.y;
    
    const boundaryState = this.boundarySystem.getState();
    console.log(`Spawning player ${playerId} at (${spawnX}, ${spawnY})`);
    console.log(`Boundary center: (${boundaryState.centerX}, ${boundaryState.centerY}), radius: ${boundaryState.radius}`);
    
    const player = new Player(
      playerId,
      name,
      spawnX,
      spawnY,
      socket,
      walletAddress
    );
    
    // Log initial segments
    console.log(`Player ${playerId} segments:`, player.getSegments().map(s => `(${s.x.toFixed(2)}, ${s.y.toFixed(2)})`));
    
    this.players.set(playerId, player);
    
    // Send spawn debug info
    const spawnInfo = {
      playerId,
      event: 'spawn' as const,
      position: { x: spawnX, y: spawnY },
      details: {
        segments: player.getSegments().map(s => ({ x: s.x, y: s.y })),
        angle: player.angle,
        worldBounds: { width: GAME_CONSTANTS.WORLD_WIDTH, height: GAME_CONSTANTS.WORLD_HEIGHT },
        boundary: {
          centerX: boundaryState.centerX,
          centerY: boundaryState.centerY,
          radius: boundaryState.radius
        },
        safeMargin
      },
      timestamp: Date.now()
    };
    
    this.io.to(this.id).emit('debugInfo', spawnInfo);
  }
  
  removePlayer(playerId: string) {
    const player = this.players.get(playerId);
    if (player && player.isAlive) {
      this.killPlayer(player, 'Player disconnected');
    }
    this.players.delete(playerId);
    
    // Notify other players
    this.io.to(this.id).emit('playerLeft', { playerId });
  }
  
  handlePlayerInput(playerId: string, input: PlayerInput) {
    const player = this.players.get(playerId);
    if (player && player.isAlive) {
      player.setInput(input);
    }
  }
  
  getPlayerCount(): number {
    return this.players.size;
  }
  
  setCreator(playerId: string) {
    this.creatorId = playerId;
  }
  
  isCreator(playerId: string): boolean {
    return this.creatorId === playerId;
  }
  
  canStartGame(playerId: string): boolean {
    return this.isCreator(playerId) && !this.gameStarted;
  }
  
  setContractInfo(contractAddress: string, entryFee: string) {
    this.contractAddress = contractAddress;
    this.entryFee = entryFee;
  }
  
  getContractAddress(): string | null {
    return this.contractAddress;
  }
  
  getEntryFee(): string | null {
    return this.entryFee;
  }
  
  markPlayerStaked(playerId: string) {
    this.playerStakes.set(playerId, true);
    const player = this.players.get(playerId);
    if (player) {
      this.io.to(this.id).emit('playerStaked', {
        playerId,
        walletAddress: player.walletAddress || ''
      });
    }
  }
  
  isPlayerStaked(playerId: string): boolean {
    return this.playerStakes.get(playerId) || false;
  }
  
  areAllPlayersStaked(): boolean {
    for (const playerId of this.players.keys()) {
      if (!this.playerStakes.get(playerId)) {
        return false;
      }
    }
    return true;
  }
  
  getWinner(): { playerId: string; walletAddress: string } | null {
    const alivePlayers = Array.from(this.players.values()).filter(p => p.isAlive);
    if (alivePlayers.length === 1) {
      const winner = alivePlayers[0];
      return {
        playerId: winner.id,
        walletAddress: winner.walletAddress || ''
      };
    }
    return null;
  }
  
  getRoomId(): string {
    return this.id;
  }
  
  getPlayer(playerId: string): Player | undefined {
    return this.players.get(playerId);
  }
}