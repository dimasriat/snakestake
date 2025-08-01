import { Socket } from 'socket.io';
import { Position, SnakeSegment, PlayerInput } from '@snakestake/shared';
import { GAME_CONSTANTS } from '@snakestake/shared';

export class Player {
  id: string;
  name: string;
  walletAddress?: string;
  socket: Socket;
  segments: SnakeSegment[] = [];
  angle: number = 0;
  speed: number;
  color: number;
  score: number = 0;
  isAlive: boolean = true;
  
  private input: PlayerInput = {
    turningLeft: false,
    turningRight: false,
    boosting: false,
    timestamp: Date.now()
  };
  
  private path: Position[] = [];
  private aliveTime: number = 0;
  private spawnTime: number;
  
  constructor(id: string, name: string, x: number, y: number, socket: Socket, walletAddress?: string) {
    this.id = id;
    this.name = name || `Player${id.substring(0, 4)}`;
    this.walletAddress = walletAddress;
    this.socket = socket;
    this.speed = GAME_CONSTANTS.SNAKE_INITIAL_SPEED;
    this.color = this.generateColor();
    this.spawnTime = Date.now();
    
    // Random initial angle
    this.angle = Math.random() * Math.PI * 2;
    
    // Initialize snake segments in the opposite direction of movement
    for (let i = 0; i < GAME_CONSTANTS.SNAKE_INITIAL_SIZE; i++) {
      const segmentX = x - (i * GAME_CONSTANTS.SNAKE_MIN_DISTANCE * Math.cos(this.angle));
      const segmentY = y - (i * GAME_CONSTANTS.SNAKE_MIN_DISTANCE * Math.sin(this.angle));
      this.segments.push({
        x: segmentX,
        y: segmentY,
        size: GAME_CONSTANTS.SNAKE_SEGMENT_SIZE
      });
      this.path.push({ x: segmentX, y: segmentY });
    }
  }
  
  update(deltaTime: number) {
    if (!this.isAlive) return;
    
    // Cap deltaTime to prevent huge jumps (max 100ms)
    const cappedDeltaTime = Math.min(deltaTime, 100);
    
    this.aliveTime += cappedDeltaTime;
    
    // Update angle based on input
    if (this.input.turningLeft) {
      this.angle -= (GAME_CONSTANTS.SNAKE_TURN_RATE * Math.PI / 180) * (cappedDeltaTime / 16.67);
    }
    if (this.input.turningRight) {
      this.angle += (GAME_CONSTANTS.SNAKE_TURN_RATE * Math.PI / 180) * (cappedDeltaTime / 16.67);
    }
    
    // Normalize angle
    while (this.angle < 0) this.angle += Math.PI * 2;
    while (this.angle > Math.PI * 2) this.angle -= Math.PI * 2;
    
    // Calculate speed (with boost)
    const currentSpeed = this.input.boosting ? 
      GAME_CONSTANTS.SNAKE_BOOST_SPEED : 
      this.speed;
    
    // Handle boost cost
    if (this.input.boosting && this.segments.length > GAME_CONSTANTS.SNAKE_INITIAL_SIZE) {
      // Lose segments while boosting
      const segmentsToLose = GAME_CONSTANTS.SNAKE_BOOST_COST * (cappedDeltaTime / 1000);
      if (segmentsToLose >= 1) {
        this.segments.pop();
      }
    }
    
    // Move head
    const head = this.segments[0];
    const moveDistance = currentSpeed * (cappedDeltaTime / 1000);
    const newHeadX = head.x + Math.cos(this.angle) * moveDistance;
    const newHeadY = head.y + Math.sin(this.angle) * moveDistance;
    
    // Add to path
    this.path.push({ x: newHeadX, y: newHeadY });
    if (this.path.length > 1000) {
      this.path.shift();
    }
    
    // Update head position
    head.x = newHeadX;
    head.y = newHeadY;
    
    // Update body segments
    this.updateBodySegments();
  }
  
  private updateBodySegments() {
    let currentDistance = 0;
    
    for (let i = 1; i < this.segments.length; i++) {
      currentDistance += GAME_CONSTANTS.SNAKE_MIN_DISTANCE;
      
      // Find position on path
      let pathDistance = 0;
      
      for (let j = this.path.length - 1; j > 0; j--) {
        const dx = this.path[j].x - this.path[j - 1].x;
        const dy = this.path[j].y - this.path[j - 1].y;
        const segmentDistance = Math.sqrt(dx * dx + dy * dy);
        
        if (pathDistance + segmentDistance >= currentDistance) {
          const ratio = (currentDistance - pathDistance) / segmentDistance;
          this.segments[i].x = this.path[j - 1].x + dx * ratio;
          this.segments[i].y = this.path[j - 1].y + dy * ratio;
          break;
        }
        
        pathDistance += segmentDistance;
      }
    }
  }
  
  grow(amount: number) {
    for (let i = 0; i < amount; i++) {
      const lastSegment = this.segments[this.segments.length - 1];
      this.segments.push({
        x: lastSegment.x,
        y: lastSegment.y,
        size: GAME_CONSTANTS.SNAKE_SEGMENT_SIZE
      });
    }
    
    // Increase speed slightly
    this.speed = Math.min(
      this.speed + GAME_CONSTANTS.SNAKE_SPEED_INCREMENT,
      GAME_CONSTANTS.SNAKE_MAX_SPEED
    );
  }
  
  checkSelfCollision(): boolean {
    if (this.aliveTime < GAME_CONSTANTS.SELF_COLLISION_IMMUNITY_TIME) {
      return false;
    }
    
    const head = this.segments[0];
    
    // Check collision with own body (skip first few segments)
    for (let i = 4; i < this.segments.length; i++) {
      const segment = this.segments[i];
      const dx = head.x - segment.x;
      const dy = head.y - segment.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance < GAME_CONSTANTS.SNAKE_SEGMENT_SIZE * 1.5) {
        return true;
      }
    }
    
    return false;
  }
  
  die() {
    this.isAlive = false;
  }
  
  setInput(input: PlayerInput) {
    this.input = input;
  }
  
  getHead(): Position {
    const head = this.segments[0];
    return { x: head.x, y: head.y };
  }
  
  getSegments(): SnakeSegment[] {
    return this.segments;
  }
  
  getLength(): number {
    return this.segments.length;
  }
  
  addScore(points: number) {
    this.score += points;
  }
  
  getAliveTime(): number {
    return Date.now() - this.spawnTime;
  }
  
  private generateColor(): number {
    const colors = [
      0x00ff00, 0x00ffff, 0xff00ff, 0xffff00,
      0xff8800, 0x88ff00, 0x0088ff, 0xff0088,
      0x8800ff, 0x00ff88
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  }
}