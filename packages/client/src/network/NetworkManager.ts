import { io, Socket } from 'socket.io-client';
import { ClientToServerEvents, ServerToClientEvents, GameStateUpdate, PlayerInput } from '@snakestake/shared';

export class NetworkManager {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents>;
  private connected: boolean = false;
  private playerId: string | null = null;
  private callbacks: Map<string, Function[]> = new Map();
  private pendingJoinRequest: string | null = null;
  private connectionTimeout: NodeJS.Timeout | null = null;
  
  constructor(serverUrl: string = 'http://localhost:3000') {
    console.log('🔌 Attempting to connect to server:', serverUrl);
    this.socket = io(serverUrl, {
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
      
      // Process pending join request
      if (this.pendingJoinRequest) {
        console.log('🎮 Sending pending join request for:', this.pendingJoinRequest);
        this.socket.emit('join', { name: this.pendingJoinRequest });
        this.pendingJoinRequest = null;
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
    
    this.socket.on('joined', (data) => {
      console.log('🎮 Successfully joined game:', data);
      this.playerId = data.playerId;
      this.emit('joined', data);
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
  
  joinGame(playerName: string) {
    console.log('🎮 Attempting to join game as:', playerName);
    if (this.connected) {
      console.log('📤 Sending join request immediately');
      this.socket.emit('join', { name: playerName });
    } else {
      console.log('⏳ Connection not ready, queuing join request');
      this.pendingJoinRequest = playerName;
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
    this.pendingJoinRequest = null;
    this.socket.disconnect();
  }
}