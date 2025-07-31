import { Position, SnakeSegment } from '@snakestake/shared';
import { GAME_CONSTANTS } from '@snakestake/shared';

export class CollisionSystem {
  
  checkCircleCollision(
    pos1: Position, 
    radius1: number, 
    pos2: Position, 
    radius2: number
  ): boolean {
    const dx = pos1.x - pos2.x;
    const dy = pos1.y - pos2.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance < (radius1 + radius2);
  }
  
  checkSnakeHeadToBodyCollision(
    head: Position,
    headRadius: number,
    segments: SnakeSegment[]
  ): boolean {
    // Skip first few segments to avoid immediate collision
    for (let i = 4; i < segments.length; i++) {
      const segment = segments[i];
      if (this.checkCircleCollision(
        head,
        headRadius,
        { x: segment.x, y: segment.y },
        segment.size
      )) {
        return true;
      }
    }
    return false;
  }
  
  checkSnakeToSnakeCollision(
    head: Position,
    headRadius: number,
    otherSegments: SnakeSegment[]
  ): boolean {
    for (const segment of otherSegments) {
      if (this.checkCircleCollision(
        head,
        headRadius,
        { x: segment.x, y: segment.y },
        segment.size
      )) {
        return true;
      }
    }
    return false;
  }
  
  checkBoundaryCollision(pos: Position, radius: number, worldWidth: number, worldHeight: number): boolean {
    return pos.x - radius < 0 ||
           pos.x + radius > worldWidth ||
           pos.y - radius < 0 ||
           pos.y + radius > worldHeight;
  }
}