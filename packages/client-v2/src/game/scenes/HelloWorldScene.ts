import Phaser from 'phaser';

export class HelloWorldScene extends Phaser.Scene {
  private bounceText?: Phaser.GameObjects.Text;
  private bounceBall?: Phaser.GameObjects.Arc;
  private rotatingSquare?: Phaser.GameObjects.Rectangle;

  constructor() {
    super({ key: 'HelloWorldScene' });
  }

  create() {
    // Set background color
    this.cameras.main.setBackgroundColor('#2c3e50');

    // Add title text
    const titleText = this.add.text(
      this.cameras.main.width / 2,
      80,
      'Hello Phaser + React!',
      {
        fontSize: '32px',
        color: '#ffffff',
      }
    ).setOrigin(0.5);

    // Add subtitle
    this.add.text(
      this.cameras.main.width / 2,
      120,
      'Click anywhere to make the ball bounce!',
      {
        fontSize: '16px',
        color: '#bdc3c7',
      }
    ).setOrigin(0.5);

    // Create bouncing text
    this.bounceText = this.add.text(
      this.cameras.main.width / 2,
      200,
      'Bouncing Text!',
      {
        fontSize: '24px',
        color: '#e74c3c',
      }
    ).setOrigin(0.5);

    // Animate bouncing text
    this.tweens.add({
      targets: this.bounceText,
      y: 250,
      duration: 1000,
      ease: 'Bounce',
      yoyo: true,
      repeat: -1,
    });

    // Create bouncing ball
    this.bounceBall = this.add.circle(
      this.cameras.main.width / 2,
      300,
      20,
      0x3498db
    );

    // Create rotating square
    this.rotatingSquare = this.add.rectangle(
      this.cameras.main.width / 2,
      400,
      40,
      40,
      0xf39c12
    );

    // Animate rotating square
    this.tweens.add({
      targets: this.rotatingSquare,
      rotation: Math.PI * 2,
      duration: 2000,
      repeat: -1,
    });

    // Add click interaction
    this.input.on('pointerdown', this.onScreenClick, this);

    // Add FPS text
    this.add.text(10, 10, 'FPS: 60', {
      fontSize: '14px',
      color: '#95a5a6',
    });

    // Add instructions
    this.add.text(
      this.cameras.main.width / 2,
      this.cameras.main.height - 50,
      'Integration working! Ready for wallet connection.',
      {
        fontSize: '14px',
        color: '#27ae60',
      }
    ).setOrigin(0.5);
  }

  private onScreenClick(pointer: Phaser.Input.Pointer) {
    if (this.bounceBall) {
      // Make ball bounce to click position
      this.tweens.add({
        targets: this.bounceBall,
        x: pointer.x,
        y: pointer.y,
        duration: 500,
        ease: 'Bounce.easeOut',
      });

      // Add ripple effect at click position
      const ripple = this.add.circle(pointer.x, pointer.y, 5, 0x9b59b6);
      this.tweens.add({
        targets: ripple,
        scaleX: 3,
        scaleY: 3,
        alpha: 0,
        duration: 600,
        onComplete: () => ripple.destroy(),
      });
    }
  }

  update() {
    // Update FPS display (optional)
    // Could add real-time data here
  }
}