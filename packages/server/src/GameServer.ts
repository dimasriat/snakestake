import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData, PlayerInput } from '@snakestake/shared';
import { GameRoom } from './GameRoom.js';
import { GAME_CONSTANTS } from '@snakestake/shared';
import { SignatureVerifier } from './services/SignatureVerifier.js';

export class GameServer {
  private io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
  private rooms: Map<string, GameRoom> = new Map();
  private playerToRoom: Map<string, string> = new Map();
  private signatureVerifier: SignatureVerifier;
  
  constructor(io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) {
    this.io = io;
    this.signatureVerifier = new SignatureVerifier();
    this.setupSocketHandlers();
  }
  
  start() {
    console.log('Game server started - rooms will be created on demand');
  }
  
  private generateRoomCode(): string {
    let roomCode: string;
    do {
      roomCode = Math.floor(1000 + Math.random() * 9000).toString(); // 4-digit code
    } while (this.rooms.has(roomCode));
    return roomCode;
  }
  
  private setupSocketHandlers() {
    this.io.on('connection', (socket: Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) => {
      console.log(`Player connected: ${socket.id}`);
      
      socket.on('createRoom', async (data) => {
        // Verify signature first
        const verification = await this.signatureVerifier.verifySignature(
          data.walletAddress,
          data.signature,
          data.message,
          data.nonce,
          data.timestamp
        );
        
        if (!verification.valid) {
          socket.emit('error', `Invalid signature: ${verification.error || 'Unknown error'}`);
          console.log(`❌ Invalid signature from ${data.walletAddress}: ${verification.error}`);
          return;
        }
        
        const roomCode = this.generateRoomCode();
        const room = new GameRoom(roomCode, this.io);
        this.rooms.set(roomCode, room);
        
        // Add creator to the room
        const playerId = socket.id;
        socket.data.playerId = playerId;
        socket.data.roomId = roomCode;
        
        // Set creator
        room.setCreator(playerId);
        
        // Join socket.io room
        socket.join(roomCode);
        
        // Add player to game room with wallet address
        const displayName = `${data.walletAddress.slice(0, 6)}...${data.walletAddress.slice(-4)}`;
        room.addPlayer(playerId, displayName, socket, data.walletAddress);
        this.playerToRoom.set(playerId, roomCode);
        
        // Send room created confirmation
        socket.emit('roomCreated', { roomCode, isCreator: true });
        
        // Send joined confirmation
        socket.emit('roomJoined', {
          roomCode,
          playerId,
          gameConfig: GAME_CONSTANTS,
          isCreator: true
        });
        
        console.log(`✅ Verified wallet ${displayName} (${playerId}) created room ${roomCode}`);
      });
      
      socket.on('joinRoom', async (data) => {
        // Verify signature first
        const verification = await this.signatureVerifier.verifySignature(
          data.walletAddress,
          data.signature,
          data.message,
          data.nonce,
          data.timestamp
        );
        
        if (!verification.valid) {
          socket.emit('error', `Invalid signature: ${verification.error || 'Unknown error'}`);
          console.log(`❌ Invalid signature from ${data.walletAddress}: ${verification.error}`);
          return;
        }
        
        const room = this.rooms.get(data.roomCode);
        
        if (!room) {
          socket.emit('roomNotFound');
          console.log(`Player tried to join non-existent room: ${data.roomCode}`);
          return;
        }
        
        if (room.getPlayerCount() >= 8) { // Max 8 players per room
          socket.emit('roomFull');
          console.log(`Player tried to join full room: ${data.roomCode}`);
          return;
        }
        
        const playerId = socket.id;
        socket.data.playerId = playerId;
        socket.data.roomId = data.roomCode;
        
        // Join socket.io room
        socket.join(data.roomCode);
        
        // Add player to game room with wallet address
        const displayName = `${data.walletAddress.slice(0, 6)}...${data.walletAddress.slice(-4)}`;
        room.addPlayer(playerId, displayName, socket, data.walletAddress);
        this.playerToRoom.set(playerId, data.roomCode);
        
        // Send join confirmation
        socket.emit('roomJoined', {
          roomCode: data.roomCode,
          playerId,
          gameConfig: GAME_CONSTANTS,
          isCreator: false
        });
        
        console.log(`✅ Verified wallet ${displayName} (${playerId}) joined room ${data.roomCode}`);
      });
      
      socket.on('startGame', () => {
        const { playerId, roomId } = socket.data;
        if (playerId && roomId) {
          const room = this.rooms.get(roomId);
          if (room && room.canStartGame(playerId)) {
            room.start();
            console.log(`Game started in room ${roomId} by creator ${playerId}`);
          } else {
            socket.emit('error', 'Only the room creator can start the game');
          }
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
          if (room) {
            room.removePlayer(playerId);
            
            // Clean up empty rooms
            if (room.getPlayerCount() === 0) {
              room.stop();
              this.rooms.delete(roomId);
              console.log(`Removed empty room: ${roomId}`);
            }
          }
          this.playerToRoom.delete(playerId);
          console.log(`Player ${playerId} disconnected from room ${roomId}`);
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