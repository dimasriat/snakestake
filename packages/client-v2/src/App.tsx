import React from 'react'
import { GameCanvas } from './components/GameCanvas'
import './App.css'

function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Snake Stake - React + Phaser Integration</h1>
        <p>Hello World demo with Phaser embedded in React</p>
      </header>
      
      <main className="app-main">
        <GameCanvas width={800} height={600} />
      </main>
      
      <footer className="app-footer">
        <p>✅ React + Phaser integration working! Ready for wallet connection.</p>
      </footer>
    </div>
  )
}

export default App
