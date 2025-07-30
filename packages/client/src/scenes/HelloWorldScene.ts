import Phaser from 'phaser';

export class HelloWorldScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HelloWorldScene' });
  }

  preload() {
    // Load assets here if needed
  }

  create() {
    // Create "Hello World" text
    this.add.text(400, 300, 'Hello World!', {
      fontSize: '48px',
      color: '#ffffff'
    }).setOrigin(0.5);

    // Add some interactive elements
    const circle = this.add.circle(400, 400, 50, 0x00ff00);
    circle.setInteractive();
    
    circle.on('pointerdown', () => {
      this.tweens.add({
        targets: circle,
        scaleX: 1.5,
        scaleY: 1.5,
        duration: 100,
        yoyo: true,
        ease: 'Power1'
      });
    });

    // Add instructions
    this.add.text(400, 500, 'Click the green circle!', {
      fontSize: '16px',
      color: '#cccccc'
    }).setOrigin(0.5);
  }

  update() {
    // Game loop logic here
  }
}