import React from 'react'
import { GameCanvas } from './components/GameCanvas'
import './App.css'

function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Snake Stake</h1>
        <p>Multiplayer Battle Royale Snake Game</p>
      </header>
      
      <main className="app-main">
        <GameCanvas />
      </main>
      
      <footer className="app-footer">
        <p>🎮 Ready to connect your wallet and compete!</p>
      </footer>
    </div>
  )
}

export default App
