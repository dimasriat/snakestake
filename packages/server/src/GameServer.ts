import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData, PlayerInput } from '@snakestake/shared';
import { GameRoom } from './GameRoom.js';
import { GAME_CONSTANTS } from '@snakestake/shared';
import { SignatureVerifier } from './services/SignatureVerifier.js';
import { ContractService } from './services/ContractService.js';

export class GameServer {
  private io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
  private rooms: Map<string, GameRoom> = new Map();
  private playerToRoom: Map<string, string> = new Map();
  private signatureVerifier: SignatureVerifier;
  private contractService: ContractService;
  
  constructor(io: Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) {
    this.io = io;
    this.signatureVerifier = new SignatureVerifier();
    this.contractService = new ContractService();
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
        
        // Deploy contract if enabled
        let contractAddress: string | null = null;
        let entryFeeStr = '0';
        
        if (this.contractService.isEnabled() && data.entryFee && data.entryFee > 0) {
          contractAddress = await this.contractService.createRoomContract(roomCode, data.entryFee);
          if (contractAddress) {
            entryFeeStr = data.entryFee.toString();
            room.setContractInfo(contractAddress, entryFeeStr);
            console.log(`💰 Room ${roomCode} has entry fee: ${entryFeeStr} tokens`);
          }
        }
        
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
        
        // If contract is enabled, mark creator as staked (they'll need to stake from frontend)
        if (contractAddress && data.entryFee && data.entryFee > 0) {
          // Creator needs to stake too
          console.log(`⏳ Waiting for creator ${displayName} to stake ${entryFeeStr} tokens`);
        }
        
        // Send room created confirmation
        socket.emit('roomCreated', { 
          roomCode, 
          isCreator: true,
          contractAddress: contractAddress || undefined,
          entryFee: entryFeeStr,
          stakingToken: this.contractService.getStakingTokenAddress() || undefined
        });
        
        // Send joined confirmation
        socket.emit('roomJoined', {
          roomCode,
          playerId,
          gameConfig: GAME_CONSTANTS,
          isCreator: true,
          contractAddress: contractAddress || undefined,
          entryFee: entryFeeStr,
          stakingToken: this.contractService.getStakingTokenAddress() || undefined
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
        
        // Get contract info if available
        const contractAddress = room.getContractAddress();
        const entryFee = room.getEntryFee();
        
        // If room has a contract, player needs to stake
        if (contractAddress && entryFee && parseFloat(entryFee) > 0) {
          console.log(`⏳ Waiting for ${displayName} to stake ${entryFee} tokens`);
        }
        
        // Send join confirmation
        socket.emit('roomJoined', {
          roomCode: data.roomCode,
          playerId,
          gameConfig: GAME_CONSTANTS,
          isCreator: false,
          contractAddress: contractAddress || undefined,
          entryFee: entryFee || undefined,
          stakingToken: this.contractService.getStakingTokenAddress() || undefined
        });
        
        console.log(`✅ Verified wallet ${displayName} (${playerId}) joined room ${data.roomCode}`);
      });
      
      socket.on('startGame', () => {
        const { playerId, roomId } = socket.data;
        if (playerId && roomId) {
          const room = this.rooms.get(roomId);
          if (room && room.canStartGame(playerId)) {
            // Check if room has a contract and all players have staked
            const contractAddress = room.getContractAddress();
            if (contractAddress && room.getEntryFee() && parseFloat(room.getEntryFee()!) > 0) {
              if (!room.areAllPlayersStaked()) {
                socket.emit('error', 'All players must stake before starting the game');
                return;
              }
            }
            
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
      
      socket.on('confirmStake', async (data) => {
        const { playerId, roomId } = socket.data;
        if (!playerId || !roomId) {
          socket.emit('error', 'Not in a room');
          return;
        }
        
        const room = this.rooms.get(roomId);
        if (!room) {
          socket.emit('error', 'Room not found');
          return;
        }
        
        const player = room.getPlayer(playerId);
        if (!player) {
          socket.emit('error', 'Player not found');
          return;
        }
        
        const contractAddress = room.getContractAddress();
        if (!contractAddress) {
          socket.emit('error', 'Room has no contract');
          return;
        }
        
        // Verify the player has actually staked by checking the contract
        const hasStaked = await this.contractService.checkPlayerStaked(
          contractAddress as any,
          player.walletAddress as any
        );
        
        if (hasStaked) {
          room.markPlayerStaked(playerId);
          console.log(`✅ Player ${player.name} successfully staked`);
          
          // Check if all players have staked
          if (room.areAllPlayersStaked()) {
            console.log(`🎮 All players staked in room ${roomId}, game can start!`);
          }
        } else {
          socket.emit('error', 'Stake not confirmed on blockchain');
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