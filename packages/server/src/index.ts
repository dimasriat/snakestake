import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { GameServer } from './GameServer.js';
import { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData } from '@snakestake/shared';

const app = express();
const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(httpServer, {
  cors: {
    origin: ["http://localhost:5173", "http://localhost:3001"], // Vite dev server on either port
    methods: ["GET", "POST"]
  }
});

// Serve static files in production
app.use(express.static('public'));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', players: gameServer.getPlayerCount() });
});

// Create game server
const gameServer = new GameServer(io);

// Start the server
const PORT = process.env.PORT || 3004;
httpServer.listen(PORT, () => {
  console.log(`🐍 SnakeStake server running on port ${PORT}`);
  gameServer.start();
});