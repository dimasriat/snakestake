import { GAME_CONSTANTS } from '@snakestake/shared';

export interface BoundaryState {
  centerX: number;
  centerY: number;
  radius: number;
  shrinking: boolean;
  nextShrinkTime: number;
  lastShrinkTime: number;
}

export class BoundarySystem {
  private state: BoundaryState;
  private shrinkInterval: NodeJS.Timeout | null = null;
  private warningTimeout: NodeJS.Timeout | null = null;

  constructor() {
    // Initialize boundary at center of world with initial radius
    this.state = {
      centerX: GAME_CONSTANTS.WORLD_WIDTH / 2,
      centerY: GAME_CONSTANTS.WORLD_HEIGHT / 2,
      radius: GAME_CONSTANTS.BOUNDARY_INITIAL_RADIUS,
      shrinking: false,
      nextShrinkTime: Date.now() + GAME_CONSTANTS.BOUNDARY_SHRINK_INTERVAL,
      lastShrinkTime: Date.now()
    };
  }

  start(): void {
    // Set up the shrink interval
    this.scheduleShrink();
  }

  stop(): void {
    if (this.shrinkInterval) {
      clearTimeout(this.shrinkInterval);
      this.shrinkInterval = null;
    }
    if (this.warningTimeout) {
      clearTimeout(this.warningTimeout);
      this.warningTimeout = null;
    }
  }

  private scheduleShrink(): void {
    // Schedule warning before shrink
    const warningTime = GAME_CONSTANTS.BOUNDARY_SHRINK_INTERVAL - GAME_CONSTANTS.BOUNDARY_WARNING_TIME;
    
    this.warningTimeout = setTimeout(() => {
      this.state.shrinking = true;
    }, warningTime);

    // Schedule actual shrink
    this.shrinkInterval = setTimeout(() => {
      this.shrink();
      // Schedule next shrink
      this.scheduleShrink();
    }, GAME_CONSTANTS.BOUNDARY_SHRINK_INTERVAL);
  }

  private shrink(): void {
    // Don't shrink below minimum radius
    if (this.state.radius > GAME_CONSTANTS.BOUNDARY_MIN_RADIUS) {
      this.state.radius = Math.max(
        GAME_CONSTANTS.BOUNDARY_MIN_RADIUS,
        this.state.radius - GAME_CONSTANTS.BOUNDARY_SHRINK_AMOUNT
      );
      
      console.log(`Boundary shrunk to radius: ${this.state.radius}`);
    }

    // Update times
    this.state.shrinking = false;
    this.state.lastShrinkTime = Date.now();
    this.state.nextShrinkTime = Date.now() + GAME_CONSTANTS.BOUNDARY_SHRINK_INTERVAL;
  }

  getState(): BoundaryState {
    return { ...this.state };
  }

  isInsideBoundary(x: number, y: number, margin: number = 0): boolean {
    const dx = x - this.state.centerX;
    const dy = y - this.state.centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance <= (this.state.radius - margin);
  }

  // Check if a circle (like snake head) is outside boundary
  isCircleOutsideBoundary(x: number, y: number, radius: number): boolean {
    const dx = x - this.state.centerX;
    const dy = y - this.state.centerY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance + radius > this.state.radius;
  }

  // Get a safe spawn position within the boundary
  getSafeSpawnPosition(margin: number = 100): { x: number; y: number } {
    const safeRadius = this.state.radius - margin;
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * safeRadius * 0.8; // Spawn within 80% of safe radius
    
    return {
      x: this.state.centerX + Math.cos(angle) * distance,
      y: this.state.centerY + Math.sin(angle) * distance
    };
  }

  // Force update for testing
  forceSetRadius(radius: number): void {
    this.state.radius = Math.max(GAME_CONSTANTS.BOUNDARY_MIN_RADIUS, radius);
    console.log(`Boundary radius force set to: ${this.state.radius}`);
  }
}