import { createPublicClient, createWalletClient, http, parseEther, formatEther, getContract, type Address, type Hash } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { SNAKE_STAKE_FACTORY_ABI, SNAKE_STAKE_ROOM_ABI, ERC20_ABI } from '../contracts/abis.js';

// Chain configuration for Etherlink testnet
const etherlinkTestnet = {
  id: 128123,
  name: 'Etherlink Testnet',
  nativeCurrency: { name: 'XTZ', symbol: 'XTZ', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://node.ghostnet.etherlink.com'] },
    public: { http: ['https://node.ghostnet.etherlink.com'] },
  },
  blockExplorers: {
    default: {
      name: 'Etherlink Testnet Explorer',
      url: 'https://testnet.explorer.etherlink.com',
    },
  },
} as const;

export class ContractService {
  private publicClient;
  private walletClient;
  private account;
  private factoryAddress: Address;
  private stakingToken: Address | null = null;
  
  constructor() {
    const rpcUrl = process.env.ETHERLINK_RPC_URL || etherlinkTestnet.rpcUrls.default.http[0];
    const privateKey = process.env.PRIVATE_KEY;
    
    if (!privateKey) {
      throw new Error('PRIVATE_KEY not set in environment variables');
    }
    
    this.factoryAddress = (process.env.FACTORY_CONTRACT_ADDRESS || '') as Address;
    if (!this.factoryAddress) {
      console.warn('⚠️ FACTORY_CONTRACT_ADDRESS not set - contract features disabled');
    }
    
    // Initialize viem clients
    this.publicClient = createPublicClient({
      chain: etherlinkTestnet,
      transport: http(rpcUrl),
    });
    
    this.account = privateKeyToAccount(privateKey as `0x${string}`);
    
    this.walletClient = createWalletClient({
      account: this.account,
      chain: etherlinkTestnet,
      transport: http(rpcUrl),
    });
    
    console.log('✅ Contract service initialized');
    console.log('📍 Factory address:', this.factoryAddress);
    console.log('👛 Server wallet:', this.account.address);
    
    // Initialize staking token
    this.initializeStakingToken();
  }
  
  private async initializeStakingToken() {
    if (!this.factoryAddress) return;
    
    try {
      const factory = getContract({
        address: this.factoryAddress,
        abi: SNAKE_STAKE_FACTORY_ABI,
        client: this.publicClient,
      });
      
      this.stakingToken = await factory.read.stakingToken() as Address;
      console.log('💰 Staking token:', this.stakingToken);
      
      if (this.stakingToken && this.stakingToken !== '0x0000000000000000000000000000000000000000') {
        const token = getContract({
          address: this.stakingToken,
          abi: ERC20_ABI,
          client: this.publicClient,
        });
        
        const [name, symbol, decimals] = await Promise.all([
          token.read.name(),
          token.read.symbol(),
          token.read.decimals(),
        ]);
        
        console.log(`💰 Token info: ${name} (${symbol}) - ${decimals} decimals`);
      }
    } catch (error) {
      console.error('❌ Failed to initialize staking token:', error);
    }
  }
  
  async createRoomContract(roomId: string, entryFeeInTokens: number): Promise<Address | null> {
    if (!this.factoryAddress || !this.stakingToken) {
      console.warn('⚠️ Contracts not configured - skipping room contract creation');
      return null;
    }
    
    try {
      const factory = getContract({
        address: this.factoryAddress,
        abi: SNAKE_STAKE_FACTORY_ABI,
        client: { public: this.publicClient, wallet: this.walletClient },
      });
      
      // Convert entry fee to wei (assuming 18 decimals)
      const entryFeeWei = parseEther(entryFeeInTokens.toString());
      
      console.log(`🏗️ Creating room contract for ${roomId} with entry fee: ${entryFeeInTokens} tokens`);
      
      const hash = await factory.write.createRoom([roomId, entryFeeWei], {
        account: this.account,
      });
      
      console.log('📝 Transaction hash:', hash);
      
      // Wait for transaction receipt
      const receipt = await this.publicClient.waitForTransactionReceipt({ hash });
      
      // Get room address from event logs
      const roomCreatedEvent = receipt.logs.find(log => {
        return log.topics[0] === '0x' + 'RoomCreated'.padEnd(64, '0'); // This is a simplified check
      });
      
      if (roomCreatedEvent && roomCreatedEvent.topics[2]) {
        // Room address is in the second indexed parameter
        const roomAddress = '0x' + roomCreatedEvent.topics[2].slice(26) as Address;
        console.log('✅ Room contract created at:', roomAddress);
        return roomAddress;
      }
      
      // Fallback: query the contract
      const roomAddress = await factory.read.rooms([roomId]) as Address;
      console.log('✅ Room contract created at:', roomAddress);
      return roomAddress;
      
    } catch (error) {
      console.error('❌ Failed to create room contract:', error);
      return null;
    }
  }
  
  async checkPlayerStaked(roomAddress: Address, playerAddress: Address): Promise<boolean> {
    try {
      const room = getContract({
        address: roomAddress,
        abi: SNAKE_STAKE_ROOM_ABI,
        client: this.publicClient,
      });
      
      const hasJoined = await room.read.hasJoined([playerAddress]) as boolean;
      return hasJoined;
    } catch (error) {
      console.error('❌ Failed to check player stake:', error);
      return false;
    }
  }
  
  async checkPlayerBalance(playerAddress: Address): Promise<{ balance: bigint; decimals: number } | null> {
    if (!this.stakingToken) return null;
    
    try {
      const token = getContract({
        address: this.stakingToken,
        abi: ERC20_ABI,
        client: this.publicClient,
      });
      
      const [balance, decimals] = await Promise.all([
        token.read.balanceOf([playerAddress]) as Promise<bigint>,
        token.read.decimals() as Promise<number>,
      ]);
      
      return { balance, decimals };
    } catch (error) {
      console.error('❌ Failed to check player balance:', error);
      return null;
    }
  }
  
  async getRoomInfo(roomAddress: Address) {
    try {
      const room = getContract({
        address: roomAddress,
        abi: SNAKE_STAKE_ROOM_ABI,
        client: this.publicClient,
      });
      
      const [entryFee, playerCount, potSize, gameEnded] = await Promise.all([
        room.read.entryFee() as Promise<bigint>,
        room.read.playerCount() as Promise<bigint>,
        room.read.potSize() as Promise<bigint>,
        room.read.gameEnded() as Promise<boolean>,
      ]);
      
      return {
        entryFee: formatEther(entryFee),
        playerCount: Number(playerCount),
        potSize: formatEther(potSize),
        gameEnded,
      };
    } catch (error) {
      console.error('❌ Failed to get room info:', error);
      return null;
    }
  }
  
  async endGame(roomAddress: Address, winnerAddress: Address): Promise<boolean> {
    if (!this.factoryAddress) return false;
    
    try {
      const factory = getContract({
        address: this.factoryAddress,
        abi: SNAKE_STAKE_FACTORY_ABI,
        client: { public: this.publicClient, wallet: this.walletClient },
      });
      
      // Get room ID from the room contract
      const room = getContract({
        address: roomAddress,
        abi: SNAKE_STAKE_ROOM_ABI,
        client: this.publicClient,
      });
      
      const roomId = await room.read.roomId() as string;
      
      console.log(`🏁 Ending game for room ${roomId}, winner: ${winnerAddress}`);
      
      const hash = await factory.write.endGame([roomId, winnerAddress], {
        account: this.account,
      });
      
      console.log('📝 Transaction hash:', hash);
      
      // Wait for confirmation
      await this.publicClient.waitForTransactionReceipt({ hash });
      
      console.log('✅ Game ended successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to end game:', error);
      return false;
    }
  }
  
  getStakingTokenAddress(): Address | null {
    return this.stakingToken;
  }
  
  isEnabled(): boolean {
    return !!this.factoryAddress && !!this.stakingToken;
  }
}