import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData, PlayerInput, GameStateUpdate, LeaderboardEntry } from '@snakestake/shared';
import { GAME_CONSTANTS } from '@snakestake/shared';
import { Player } from './entities/Player.js';
import { Food } from './entities/Food.js';
import { CollisionSystem } from './systems/CollisionSystem.js';

export class GameRoom {
  private id: string;
  private io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
  private players: Map<string, Player> = new Map();
  private food: Map<string, Food> = new Map();
  private collisionSystem: CollisionSystem;
  private lastUpdateTime: number = 0;
  private networkUpdateAccumulator: number = 0;
  private gameLoopInterval?: NodeJS.Timeout;
  private foodSpawnAccumulator: number = 0;
  
  constructor(id: string, io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) {
    this.id = id;
    this.io = io;
    this.collisionSystem = new CollisionSystem();
  }
  
  start() {
    this.lastUpdateTime = Date.now();
    this.spawnInitialFood();
    
    // Start game loop
    const tickRate = 1000 / GAME_CONSTANTS.SERVER_TICK_RATE;
    this.gameLoopInterval = setInterval(() => this.update(), tickRate);
  }
  
  stop() {
    if (this.gameLoopInterval) {
      clearInterval(this.gameLoopInterval);
    }
  }
  
  private update() {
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
          this.killPlayer(player);
        }
      }
    });
    
    // Check self collision
    if (player.checkSelfCollision()) {
      this.killPlayer(player);
    }
    
    // Check boundary collision
    const head = player.getHead();
    if (head.x < 0 || head.x > GAME_CONSTANTS.WORLD_WIDTH ||
        head.y < 0 || head.y > GAME_CONSTANTS.WORLD_HEIGHT) {
      this.killPlayer(player);
    }
  }
  
  private killPlayer(player: Player) {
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
        const gameState: GameStateUpdate = {
          players: Array.from(this.players.values()).map(p => ({
            id: p.id,
            name: p.name,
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
          yourId: playerId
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
  
  addPlayer(playerId: string, name: string, socket: Socket) {
    const player = new Player(
      playerId,
      name,
      Math.random() * GAME_CONSTANTS.WORLD_WIDTH,
      Math.random() * GAME_CONSTANTS.WORLD_HEIGHT,
      socket
    );
    
    this.players.set(playerId, player);
  }
  
  removePlayer(playerId: string) {
    const player = this.players.get(playerId);
    if (player && player.isAlive) {
      this.killPlayer(player);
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
}