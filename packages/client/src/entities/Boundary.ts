import Phaser from 'phaser';
import { GameConfig } from '../utils/GameConfig';

export class Boundary {
  private scene: Phaser.Scene;
  private currentRadius: number;
  private targetRadius: number;
  private centerX: number;
  private centerY: number;
  private graphics: Phaser.GameObjects.Graphics;
  private dangerZone: Phaser.GameObjects.Graphics;
  private shrinkTimer: Phaser.Time.TimerEvent;
  private warningTimer?: Phaser.Time.TimerEvent;
  private isWarning: boolean = false;
  private shrinkCount: number = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.currentRadius = GameConfig.BOUNDARY_INITIAL_RADIUS;
    this.targetRadius = this.currentRadius;
    this.centerX = GameConfig.WORLD_WIDTH / 2;
    this.centerY = GameConfig.WORLD_HEIGHT / 2;

    // Create danger zone graphics (outside the safe zone)
    this.dangerZone = scene.add.graphics();
    this.dangerZone.setDepth(1);

    // Create boundary circle graphics
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(2);

    // Start shrink timer
    this.shrinkTimer = scene.time.addEvent({
      delay: GameConfig.BOUNDARY_SHRINK_INTERVAL,
      callback: this.startShrink,
      callbackScope: this,
      loop: true
    });

    // Initial draw
    this.draw();
  }

  private startShrink() {
    if (this.currentRadius <= GameConfig.BOUNDARY_MIN_RADIUS) {
      return;
    }

    // Start warning phase
    this.isWarning = true;
    this.shrinkCount++;

    // Calculate new target radius
    this.targetRadius = Math.max(
      this.currentRadius - GameConfig.BOUNDARY_SHRINK_AMOUNT,
      GameConfig.BOUNDARY_MIN_RADIUS
    );

    // Start warning timer
    this.warningTimer = this.scene.time.addEvent({
      delay: GameConfig.BOUNDARY_WARNING_TIME,
      callback: () => {
        this.isWarning = false;
        // Start actual shrinking
        this.scene.tweens.add({
          targets: this,
          currentRadius: this.targetRadius,
          duration: 3000,
          ease: 'Power2',
          onUpdate: () => this.draw()
        });
      },
      callbackScope: this
    });
  }

  update() {
    // Update warning animation
    if (this.isWarning) {
      this.draw();
    }
  }

  private draw() {
    // Clear previous graphics
    this.graphics.clear();
    this.dangerZone.clear();

    // Draw danger zone (everything outside the boundary)
    this.dangerZone.fillStyle(GameConfig.COLORS.DANGER_ZONE, 0.3);
    this.dangerZone.fillRect(0, 0, GameConfig.WORLD_WIDTH, GameConfig.WORLD_HEIGHT);
    
    // Cut out safe zone
    this.dangerZone.fillStyle(0x000000, 0);
    this.dangerZone.fillCircle(this.centerX, this.centerY, this.currentRadius);

    // Draw boundary circle
    const color = this.isWarning ? GameConfig.COLORS.BOUNDARY_WARNING : GameConfig.COLORS.BOUNDARY;
    const alpha = this.isWarning ? 0.8 + Math.sin(this.scene.time.now * 0.01) * 0.2 : 1;
    
    this.graphics.lineStyle(GameConfig.BOUNDARY_THICKNESS, color, alpha);
    this.graphics.strokeCircle(this.centerX, this.centerY, this.currentRadius);

    // Draw inner glow
    for (let i = 1; i <= 3; i++) {
      this.graphics.lineStyle(2, color, alpha * (0.5 / i));
      this.graphics.strokeCircle(this.centerX, this.centerY, this.currentRadius - i * 5);
    }
  }

  checkCollision(x: number, y: number, radius: number): boolean {
    const distance = Phaser.Math.Distance.Between(x, y, this.centerX, this.centerY);
    return distance + radius > this.currentRadius;
  }

  getCurrentRadius(): number {
    return this.currentRadius;
  }

  getTimeUntilNextShrink(): number {
    if (!this.shrinkTimer) return 0;
    return this.shrinkTimer.getRemaining();
  }

  getShrinkCount(): number {
    return this.shrinkCount;
  }

  destroy() {
    this.graphics.destroy();
    this.dangerZone.destroy();
    if (this.shrinkTimer) {
      this.shrinkTimer.destroy();
    }
    if (this.warningTimer) {
      this.warningTimer.destroy();
    }
  }
}