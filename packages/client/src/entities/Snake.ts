import Phaser from 'phaser';
import { SnakeSegment, Position } from '../types';
import { GameConfig } from '../utils/GameConfig';

export class Snake {
  private scene: Phaser.Scene;
  private segments: SnakeSegment[] = [];
  private targetPosition: Position;
  private currentAngle: number = 0;
  private speed: number;
  private isAlive: boolean = true;
  private path: Position[] = [];
  private pathIndex: number = 0;
  private aliveTime: number = 0;
  private hasStartedMoving: boolean = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.speed = GameConfig.SNAKE_INITIAL_SPEED;
    this.targetPosition = { x, y };

    // Create initial snake segments
    for (let i = 0; i < GameConfig.SNAKE_INITIAL_SIZE; i++) {
      const segmentX = x - (i * GameConfig.SNAKE_MIN_DISTANCE);
      const segment: SnakeSegment = {
        x: segmentX,
        y: y,
        sprite: scene.add.circle(
          segmentX,
          y,
          GameConfig.SNAKE_SEGMENT_SIZE,
          i === 0 ? GameConfig.COLORS.SNAKE_HEAD : GameConfig.COLORS.SNAKE_BODY
        )
      };
      
      // Add glow effect to head
      if (i === 0) {
        segment.sprite.setStrokeStyle(2, GameConfig.COLORS.SNAKE_HEAD, 0.5);
      }
      
      this.segments.push(segment);
      this.path.push({ x: segmentX, y });
    }
  }

  update(pointer: Position, delta: number) {
    if (!this.isAlive) return;

    // Update alive time
    this.aliveTime += delta;

    // Update target position to follow pointer
    this.targetPosition = pointer;

    // Check if mouse has moved significantly from the center
    const head = this.segments[0];
    if (!this.hasStartedMoving) {
      const distanceFromStart = Phaser.Math.Distance.Between(
        pointer.x, pointer.y, 
        GameConfig.GAME_WIDTH / 2, GameConfig.GAME_HEIGHT / 2
      );
      if (distanceFromStart > 50) {
        this.hasStartedMoving = true;
      } else {
        return; // Don't move until player moves mouse
      }
    }

    // Calculate angle to target
    const dx = this.targetPosition.x - head.x;
    const dy = this.targetPosition.y - head.y;
    const targetAngle = Math.atan2(dy, dx);

    // Smooth angle transition
    let angleDiff = targetAngle - this.currentAngle;
    while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
    while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
    this.currentAngle += angleDiff * GameConfig.SNAKE_TURN_SPEED;

    // Move head
    const moveDistance = this.speed * (delta / 1000); // Convert delta from ms to seconds
    const newHeadX = head.x + Math.cos(this.currentAngle) * moveDistance;
    const newHeadY = head.y + Math.sin(this.currentAngle) * moveDistance;

    // Add new position to path
    this.path.push({ x: newHeadX, y: newHeadY });
    if (this.path.length > 1000) {
      this.path.shift(); // Remove old path points to prevent memory issues
    }

    // Update head position
    head.x = newHeadX;
    head.y = newHeadY;
    head.sprite.setPosition(newHeadX, newHeadY);

    // Handle boundary wrapping if enabled
    if (!GameConfig.BOUNDARY_COLLISION) {
      if (head.x < 0) {
        head.x = GameConfig.GAME_WIDTH - 1;
      } else if (head.x >= GameConfig.GAME_WIDTH) {
        head.x = 0;
      }
      
      if (head.y < 0) {
        head.y = GameConfig.GAME_HEIGHT - 1;
      } else if (head.y >= GameConfig.GAME_HEIGHT) {
        head.y = 0;
      }
      
      head.sprite.setPosition(head.x, head.y);
    }

    // Update body segments to follow the path
    let currentDistance = 0;
    for (let i = 1; i < this.segments.length; i++) {
      currentDistance += GameConfig.SNAKE_MIN_DISTANCE;
      
      // Find the position on the path at the required distance
      let pathDistance = 0;
      let targetPathIndex = this.path.length - 1;
      
      for (let j = this.path.length - 1; j > 0; j--) {
        const dx = this.path[j].x - this.path[j - 1].x;
        const dy = this.path[j].y - this.path[j - 1].y;
        const segmentDistance = Math.sqrt(dx * dx + dy * dy);
        
        if (pathDistance + segmentDistance >= currentDistance) {
          // Interpolate position on this path segment
          const ratio = (currentDistance - pathDistance) / segmentDistance;
          this.segments[i].x = this.path[j - 1].x + dx * ratio;
          this.segments[i].y = this.path[j - 1].y + dy * ratio;
          this.segments[i].sprite.setPosition(this.segments[i].x, this.segments[i].y);
          break;
        }
        
        pathDistance += segmentDistance;
      }
    }
  }

  grow(amount: number = 1) {
    for (let i = 0; i < amount; i++) {
      const lastSegment = this.segments[this.segments.length - 1];
      const newSegment: SnakeSegment = {
        x: lastSegment.x,
        y: lastSegment.y,
        sprite: this.scene.add.circle(
          lastSegment.x,
          lastSegment.y,
          GameConfig.SNAKE_SEGMENT_SIZE,
          GameConfig.COLORS.SNAKE_BODY
        )
      };
      this.segments.push(newSegment);
    }
    
    // Increase speed slightly
    this.speed = Math.min(this.speed + GameConfig.SNAKE_SPEED_INCREMENT, GameConfig.SNAKE_MAX_SPEED);
  }

  checkSelfCollision(): boolean {
    if (!GameConfig.SELF_COLLISION) return false;
    
    // Grace period: Don't check collision for first 2 seconds
    if (this.aliveTime < 2000) return false;
    
    const head = this.segments[0];
    
    // Check collision with body segments (skip first few to prevent instant collision)
    for (let i = 4; i < this.segments.length; i++) {
      const segment = this.segments[i];
      const distance = Phaser.Math.Distance.Between(head.x, head.y, segment.x, segment.y);
      
      if (distance < GameConfig.SNAKE_SEGMENT_SIZE * 1.5) {
        return true;
      }
    }
    
    return false;
  }

  checkBoundaryCollision(): boolean {
    if (!GameConfig.BOUNDARY_COLLISION) return false;
    
    const head = this.segments[0];
    return (
      head.x < 0 || 
      head.x > GameConfig.GAME_WIDTH || 
      head.y < 0 || 
      head.y > GameConfig.GAME_HEIGHT
    );
  }

  checkFoodCollision(foodX: number, foodY: number, foodSize: number): boolean {
    const head = this.segments[0];
    const distance = Phaser.Math.Distance.Between(head.x, head.y, foodX, foodY);
    return distance < (GameConfig.SNAKE_SEGMENT_SIZE + foodSize);
  }

  die() {
    this.isAlive = false;
    
    // Death animation
    this.segments.forEach((segment, index) => {
      this.scene.tweens.add({
        targets: segment.sprite,
        alpha: 0,
        scale: 0,
        duration: 300 + (index * 20),
        ease: 'Power2'
      });
    });
  }

  getHead(): Position {
    return { x: this.segments[0].x, y: this.segments[0].y };
  }

  getLength(): number {
    return this.segments.length;
  }

  getSpeed(): number {
    return this.speed;
  }

  destroy() {
    this.segments.forEach(segment => segment.sprite.destroy());
    this.segments = [];
  }
}