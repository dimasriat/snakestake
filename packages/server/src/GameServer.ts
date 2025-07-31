import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData, PlayerInput } from '@snakestake/shared';
import { GameRoom } from './GameRoom.js';
import { GAME_CONSTANTS } from '@snakestake/shared';

export class GameServer {
  private io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
  private rooms: Map<string, GameRoom> = new Map();
  private playerToRoom: Map<string, string> = new Map();
  
  constructor(io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) {
    this.io = io;
    this.setupSocketHandlers();
  }
  
  start() {
    // Create default room
    const defaultRoom = new GameRoom('default', this.io);
    this.rooms.set('default', defaultRoom);
    defaultRoom.start();
    
    console.log('Game server started with default room');
  }
  
  private setupSocketHandlers() {
    this.io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) => {
      console.log(`Player connected: ${socket.id}`);
      
      socket.on('join', (data) => {
        const roomId = 'default'; // For now, everyone joins the default room
        const room = this.rooms.get(roomId);
        
        if (room) {
          const playerId = socket.id;
          socket.data.playerId = playerId;
          socket.data.roomId = roomId;
          
          // Join socket.io room
          socket.join(roomId);
          
          // Add player to game room
          room.addPlayer(playerId, data.name, socket);
          this.playerToRoom.set(playerId, roomId);
          
          // Send join confirmation with game config
          socket.emit('joined', {
            playerId,
            gameConfig: GAME_CONSTANTS
          });
          
          console.log(`Player ${data.name} (${playerId}) joined room ${roomId}`);
        }
      });
      
      socket.on('input', (data: PlayerInput) => {
        const { playerId, roomId } = socket.data;
        if (playerId && roomId) {
          const room = this.rooms.get(roomId);
          room?.handlePlayerInput(playerId, data);
        }
      });
      
      socket.on('ping', (timestamp) => {
        socket.emit('pong', {
          clientTime: timestamp,
          serverTime: Date.now()
        });
      });
      
      socket.on('disconnect', () => {
        const { playerId, roomId } = socket.data;
        if (playerId && roomId) {
          const room = this.rooms.get(roomId);
          room?.removePlayer(playerId);
          this.playerToRoom.delete(playerId);
          console.log(`Player ${playerId} disconnected`);
        }
      });
    });
  }
  
  getPlayerCount(): number {
    let count = 0;
    this.rooms.forEach(room => {
      count += room.getPlayerCount();
    });
    return count;
  }
}