import { ConnectButton } from '@rainbow-me/rainbowkit'
import { GameCanvas } from './components/GameCanvas'
import './App.css'

function App() {
  return (
    <div className="app">
      <main className="app-main">
        <div className="game-wrapper">
          <header className="game-header">
            <h1 className="game-title">Snake Stake</h1>
            <p className="game-subtitle">Multiplayer Battle Royale Snake Game</p>
            <div className="wallet-section">
              <ConnectButton />
            </div>
          </header>
          <GameCanvas />
        </div>
      </main>
    </div>
  )
}

export default App
