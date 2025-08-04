import { io, Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents, GameStateUpdate, PlayerInput } from '@snakestake/shared';
import { getWalletState } from '../../hooks/useGameWallet';
import { requestSignatureForAddress } from '../../hooks/useSignatureManager';

export class NetworkManager {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents>;
  private connected: boolean = false;
  private playerId: string | null = null;
  private callbacks: Map<string, Function[]> = new Map();
  private connectionTimeout: NodeJS.Timeout | null = null;
  private pendingRoomOperation: { type: 'create' | 'join'; data: any } | null = null;
  
  constructor(serverUrl?: string) {
    // Use environment variable, fallback to parameter, then to localhost
    const url = serverUrl || import.meta.env.VITE_SERVER_URL || 'http://localhost:3004';
    console.log('🔌 Attempting to connect to server:', url);
    this.socket = io(url, {
      timeout: 10000, // 10 second timeout
      transports: ['websocket', 'polling'] // Try websocket first, fallback to polling
    });
    this.setupEventHandlers();
    this.startConnectionTimeout();
  }
  
  private setupEventHandlers() {
    this.socket.on('connect', () => {
      console.log('✅ Connected to server successfully');
      this.connected = true;
      this.clearConnectionTimeout();
      this.emit('connected');
      
      // Process pending room operation
      if (this.pendingRoomOperation) {
        console.log('🎮 Processing pending room operation:', this.pendingRoomOperation.type);
        if (this.pendingRoomOperation.type === 'create') {
          console.log('📤 Sending queued create room request');
          this.socket.emit('createRoom', this.pendingRoomOperation.data);
        } else if (this.pendingRoomOperation.type === 'join') {
          console.log('📤 Sending queued join room request');
          this.socket.emit('joinRoom', this.pendingRoomOperation.data);
        }
        this.pendingRoomOperation = null;
      }
    });
    
    this.socket.on('disconnect', (reason) => {
      console.log('❌ Disconnected from server:', reason);
      this.connected = false;
      this.playerId = null;
      this.emit('disconnected', reason);
    });
    
    this.socket.on('connect_error', (error) => {
      console.error('🚫 Connection error:', error.message);
      this.connected = false;
      this.emit('connectionError', error);
    });
    
    this.socket.on('connect_timeout' as any, () => {
      console.error('⏰ Connection timeout');
      this.connected = false;
      this.emit('connectionTimeout');
    });
    
    this.socket.on('roomCreated', (data) => {
      console.log('🏠 Room created:', data);
      this.emit('roomCreated', data);
    });
    
    this.socket.on('roomJoined', (data) => {
      console.log('🚪 Room joined:', data);
      this.playerId = data.playerId;
      this.emit('roomJoined', data);
    });
    
    this.socket.on('roomNotFound', () => {
      console.log('❌ Room not found');
      this.emit('roomNotFound');
    });
    
    this.socket.on('roomFull', () => {
      console.log('🚫 Room is full');
      this.emit('roomFull');
    });
    
    this.socket.on('gameStarted', () => {
      console.log('🚀 Game started!');
      this.emit('gameStarted');
    });
    
    this.socket.on('gameState', (data: GameStateUpdate) => {
      this.emit('gameState', data);
    });
    
    this.socket.on('playerDied', (data) => {
      console.log('💀 Player died:', data.playerId);
      this.emit('playerDied', data);
    });
    
    this.socket.on('playerLeft', (data) => {
      console.log('👋 Player left:', data.playerId);
      this.emit('playerLeft', data);
    });
    
    this.socket.on('foodEaten', (data) => {
      this.emit('foodEaten', data);
    });
    
    this.socket.on('pong', (data) => {
      this.emit('pong', data);
    });
    
    this.socket.on('error', (message) => {
      console.error('⚠️ Server error:', message);
      this.emit('error', message);
    });
    
    this.socket.on('gameEnded', (data) => {
      console.log('🏆 Game ended! Winner:', data.winner);
      this.emit('gameEnded', data);
    });
    
    this.socket.on('debugInfo', (data) => {
      console.log('🐞 Debug info:', data);
      this.emit('debugInfo', data);
    });
  }
  
  private startConnectionTimeout() {
    this.connectionTimeout = setTimeout(() => {
      if (!this.connected) {
        console.error('⏰ Connection timeout - no response from server');
        this.emit('connectionTimeout');
      }
    }, 15000); // 15 second timeout
  }
  
  private clearConnectionTimeout() {
    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
      this.connectionTimeout = null;
    }
  }
  
  async createRoom(entryFee?: number) {
    const walletState = getWalletState();
    if (!walletState.address) {
      console.error('❌ Cannot create room: wallet not connected');
      this.emit('error', 'Wallet not connected');
      return;
    }
    
    console.log('🏠 Creating room for wallet:', walletState.shortAddress, 'Entry fee:', entryFee || 0);
    
    // Request signature
    try {
      const signatureData = await requestSignatureForAddress(walletState.address);
      if (!signatureData) {
        console.error('❌ Signature request failed or was rejected');
        this.emit('error', 'Please sign the message to verify your wallet');
        return;
      }
      
      const roomData = {
        walletAddress: walletState.address,
        signature: signatureData.signature,
        message: signatureData.message,
        nonce: signatureData.nonce,
        timestamp: signatureData.timestamp,
        entryFee: entryFee || 0
      };
      
      if (this.connected) {
        console.log('📤 Sending create room request with signature and entry fee:', entryFee || 0);
        this.socket.emit('createRoom', roomData);
      } else {
        console.log('⏳ Connection not ready, queuing create room request');
        this.pendingRoomOperation = { type: 'create', data: roomData };
      }
    } catch (error) {
      console.error('❌ Error requesting signature:', error);
      this.emit('error', 'Failed to request signature');
    }
  }
  
  async joinRoom(roomCode: string) {
    const walletState = getWalletState();
    if (!walletState.address) {
      console.error('❌ Cannot join room: wallet not connected');
      this.emit('error', 'Wallet not connected');
      return;
    }
    
    console.log('🚪 Joining room:', roomCode, 'as wallet:', walletState.shortAddress);
    
    // Request signature
    try {
      const signatureData = await requestSignatureForAddress(walletState.address);
      if (!signatureData) {
        console.error('❌ Signature request failed or was rejected');
        this.emit('error', 'Please sign the message to verify your wallet');
        return;
      }
      
      const roomData = {
        roomCode,
        walletAddress: walletState.address,
        signature: signatureData.signature,
        message: signatureData.message,
        nonce: signatureData.nonce,
        timestamp: signatureData.timestamp
      };
      
      if (this.connected) {
        console.log('📤 Sending join room request with signature');
        this.socket.emit('joinRoom', roomData);
      } else {
        console.log('⏳ Connection not ready, queuing join room request');
        this.pendingRoomOperation = { type: 'join', data: roomData };
      }
    } catch (error) {
      console.error('❌ Error requesting signature:', error);
      this.emit('error', 'Failed to request signature');
    }
  }
  
  startGame() {
    console.log('🎮 Requesting game start');
    if (this.connected) {
      console.log('📤 Sending start game request');
      this.socket.emit('startGame');
    } else {
      console.error('❌ Cannot start game: not connected');
    }
  }
  
  reconnect() {
    console.log('🔄 Attempting to reconnect...');
    this.socket.connect();
    this.startConnectionTimeout();
  }
  
  sendInput(input: PlayerInput) {
    if (this.connected) {
      this.socket.emit('input', input);
    }
  }
  
  ping() {
    if (this.connected) {
      this.socket.emit('ping', Date.now());
    }
  }
  
  confirmStake(transactionHash: string) {
    if (this.connected) {
      console.log('💰 Confirming stake transaction:', transactionHash);
      this.socket.emit('confirmStake', { transactionHash });
    } else {
      console.error('❌ Cannot confirm stake: not connected');
    }
  }
  
  on(event: string, callback: Function) {
    if (!this.callbacks.has(event)) {
      this.callbacks.set(event, []);
    }
    this.callbacks.get(event)!.push(callback);
  }
  
  off(event: string, callback?: Function) {
    if (!callback) {
      this.callbacks.delete(event);
    } else {
      const callbacks = this.callbacks.get(event);
      if (callbacks) {
        const index = callbacks.indexOf(callback);
        if (index !== -1) {
          callbacks.splice(index, 1);
        }
      }
    }
  }
  
  private emit(event: string, ...args: any[]) {
    const callbacks = this.callbacks.get(event);
    if (callbacks) {
      callbacks.forEach(callback => callback(...args));
    }
  }
  
  isConnected(): boolean {
    return this.connected;
  }
  
  getPlayerId(): string | null {
    return this.playerId;
  }
  
  disconnect() {
    console.log('🔌 Disconnecting from server');
    this.clearConnectionTimeout();
    this.connected = false;
    this.playerId = null;
    this.pendingRoomOperation = null;
    this.socket.disconnect();
  }
  
  removeAllListeners(event?: string) {
    if (event) {
      this.callbacks.delete(event);
    } else {
      this.callbacks.clear();
    }
  }
}