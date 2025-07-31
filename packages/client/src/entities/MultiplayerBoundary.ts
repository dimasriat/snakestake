import Phaser from 'phaser';
import { GAME_CONSTANTS } from '@snakestake/shared';

export class MultiplayerBoundary {
  private scene: Phaser.Scene;
  private graphics: Phaser.GameObjects.Graphics;
  private dangerZone: Phaser.GameObjects.Graphics;
  
  // Boundary state from server
  private centerX: number = GAME_CONSTANTS.WORLD_WIDTH / 2;
  private centerY: number = GAME_CONSTANTS.WORLD_HEIGHT / 2;
  private radius: number = GAME_CONSTANTS.BOUNDARY_INITIAL_RADIUS;
  private shrinking: boolean = false;
  private nextShrinkTime: number = 0;
  
  // Animation
  private currentRadius: number;
  private targetRadius: number;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.currentRadius = this.radius;
    this.targetRadius = this.radius;

    // Create danger zone graphics (outside the safe zone)
    this.dangerZone = scene.add.graphics();
    this.dangerZone.setDepth(1);

    // Create boundary circle graphics
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(2);

    // Initial draw
    this.draw();
  }

  updateFromServer(boundaryData: {
    centerX: number;
    centerY: number;
    radius: number;
    shrinking: boolean;
    nextShrinkTime: number;
  }) {
    this.centerX = boundaryData.centerX;
    this.centerY = boundaryData.centerY;
    this.shrinking = boundaryData.shrinking;
    this.nextShrinkTime = boundaryData.nextShrinkTime;
    
    // If server radius changed, animate to new radius
    if (this.targetRadius !== boundaryData.radius) {
      this.targetRadius = boundaryData.radius;
      
      // Animate radius change
      this.scene.tweens.add({
        targets: this,
        currentRadius: this.targetRadius,
        duration: 1000,
        ease: 'Power2',
        onUpdate: () => this.draw()
      });
    }
  }

  update() {
    // Always redraw to update warning animation
    this.draw();
  }

  private draw() {
    // Clear previous graphics
    this.graphics.clear();
    this.dangerZone.clear();

    // Draw danger zone (everything outside the boundary)
    this.dangerZone.fillStyle(GAME_CONSTANTS.COLORS.BOUNDARY, 0.3);
    this.dangerZone.fillRect(0, 0, GAME_CONSTANTS.WORLD_WIDTH, GAME_CONSTANTS.WORLD_HEIGHT);
    
    // Cut out safe zone
    this.dangerZone.fillStyle(0x000000, 0);
    this.dangerZone.fillCircle(this.centerX, this.centerY, this.currentRadius);

    // Draw boundary circle
    const color = this.shrinking ? 0xFFAA00 : GAME_CONSTANTS.COLORS.BOUNDARY;
    const alpha = this.shrinking ? 0.8 + Math.sin(this.scene.time.now * 0.01) * 0.2 : 1;
    
    this.graphics.lineStyle(GAME_CONSTANTS.BOUNDARY_THICKNESS, color, alpha);
    this.graphics.strokeCircle(this.centerX, this.centerY, this.currentRadius);

    // Draw inner glow
    for (let i = 1; i <= 3; i++) {
      this.graphics.lineStyle(2, color, alpha * (0.5 / i));
      this.graphics.strokeCircle(this.centerX, this.centerY, this.currentRadius - i * 5);
    }
  }

  getTimeUntilNextShrink(): number {
    const now = Date.now();
    return Math.max(0, this.nextShrinkTime - now);
  }

  isWarning(): boolean {
    return this.shrinking;
  }

  getCurrentRadius(): number {
    return this.currentRadius;
  }

  destroy() {
    this.graphics.destroy();
    this.dangerZone.destroy();
  }
}