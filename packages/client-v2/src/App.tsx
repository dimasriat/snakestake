import { useEffect } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { GameCanvas } from './components/GameCanvas'
import { WalletGate } from './components/WalletGate'
import { MintButton } from './components/MintButton'
import { WinnersFeed } from './components/WinnersFeed'
import { useGameWallet } from './hooks/useGameWallet'
import { useWalletSignature } from './hooks/useWalletSignature'
import { setSignatureRequestCallback } from './hooks/useSignatureManager'
import './App.css'

function App() {
  const { isConnected } = useGameWallet();
  const { requestSignature } = useWalletSignature();
  
  // Set up signature callback for non-React code
  useEffect(() => {
    setSignatureRequestCallback(requestSignature);
  }, [requestSignature]);

  return (
    <div className="app">
      <main className="app-main">
        <div className="game-wrapper">
          <header className="game-header">
            <h1 className="game-title">Snake Stake</h1>
            <p className="game-subtitle">Multiplayer Battle Royale Snake Game</p>
            <div className="wallet-section">
              <ConnectButton />
              <MintButton />
            </div>
          </header>
          <WalletGate>
            <GameCanvas />
          </WalletGate>
          <WinnersFeed />
        </div>
      </main>
    </div>
  )
}

export default App
