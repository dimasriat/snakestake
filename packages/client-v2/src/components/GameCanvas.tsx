import React, { useEffect, useRef } from 'react';
import { PhaserGameManager } from '../game/PhaserGame';
import { GameConfig } from '../game/utils/GameConfig';

interface GameCanvasProps {
  width?: number;
  height?: number;
  className?: string;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  width = 1400,
  height = 800,
  className = '',
}) => {
  const gameRef = useRef<HTMLDivElement>(null);
  const phaserGameManager = useRef<PhaserGameManager | null>(null);

  useEffect(() => {
    if (gameRef.current && !phaserGameManager.current) {
      // Initialize Phaser game
      phaserGameManager.current = new PhaserGameManager();
      phaserGameManager.current.init({
        parent: gameRef.current,
        width,
        height,
      });

      console.log('✅ Phaser game initialized successfully!');
    }

    // Cleanup function
    return () => {
      if (phaserGameManager.current) {
        console.log('🧹 Cleaning up Phaser game...');
        phaserGameManager.current.destroy();
        phaserGameManager.current = null;
      }
    };
  }, [width, height]);

  return (
    <div className={`game-canvas-container ${className}`}>
      <div
        ref={gameRef}
        style={{
          width: '100vw',
          height: '80vh',
          maxWidth: 'none',
          border: 'none',
          outline: 'none',
          overflow: 'hidden',
        }}
      />
    </div>
  );
};