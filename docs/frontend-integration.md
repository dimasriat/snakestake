# Frontend Smart Contract Integration Guide

## Overview

The frontend needs to integrate with the smart contracts to enable token staking for multiplayer games. This guide outlines the required changes.

## Required Frontend Changes

### 1. Contract Hooks (packages/client-v2/src/hooks/)

Create these new hooks:

#### useStakeToken.ts
```typescript
import { useReadContract, useAccount } from 'wagmi';
import { ERC20_ABI } from '../contracts/abis';

export function useStakeToken(tokenAddress?: string) {
  const { address } = useAccount();
  
  const { data: balance } = useReadContract({
    address: tokenAddress,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: [address],
    enabled: !!tokenAddress && !!address
  });
  
  const { data: allowance } = useReadContract({
    address: tokenAddress,
    abi: ERC20_ABI,
    functionName: 'allowance',
    args: [address, roomContractAddress],
    enabled: !!tokenAddress && !!address && !!roomContractAddress
  });
  
  return { balance, allowance };
}
```

#### useRoomContract.ts
```typescript
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { SNAKE_STAKE_ROOM_ABI } from '../contracts/abis';

export function useRoomContract(roomAddress?: string) {
  const { writeContract, data: hash, isPending } = useWriteContract();
  
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });
  
  const joinGame = () => {
    if (!roomAddress) return;
    
    writeContract({
      address: roomAddress,
      abi: SNAKE_STAKE_ROOM_ABI,
      functionName: 'joinGame',
    });
  };
  
  return { joinGame, isPending, isConfirming, isSuccess, hash };
}
```

### 2. Update RoomSelectionScene

Add staking UI when joining a room with entry fee:

```typescript
// In RoomSelectionScene.ts
private contractAddress?: string;
private entryFee?: string;
private stakingToken?: string;

// In roomJoined event handler:
this.networkManager.on('roomJoined', (data) => {
  this.contractAddress = data.contractAddress;
  this.entryFee = data.entryFee;
  this.stakingToken = data.stakingToken;
  
  if (this.contractAddress && this.entryFee && parseFloat(this.entryFee) > 0) {
    // Show staking UI
    this.showStakingPrompt();
  }
});

private showStakingPrompt() {
  // Create UI showing:
  // 1. Entry fee amount
  // 2. Token balance
  // 3. "Approve & Stake" button
  // 4. Loading state while transaction processes
}
```

### 3. Create StakeModal Component

```typescript
// components/StakeModal.tsx
interface StakeModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomAddress: string;
  entryFee: string;
  tokenAddress: string;
  onStakeComplete: (txHash: string) => void;
}

export function StakeModal({ ... }: StakeModalProps) {
  const { balance, allowance } = useStakeToken(tokenAddress);
  const { approve } = useApproveToken(tokenAddress);
  const { joinGame, isPending, isSuccess, hash } = useRoomContract(roomAddress);
  
  // UI with:
  // - Current balance display
  // - Entry fee display
  // - Approve button (if allowance < entryFee)
  // - Stake button (if approved)
  // - Transaction status
  
  useEffect(() => {
    if (isSuccess && hash) {
      onStakeComplete(hash);
    }
  }, [isSuccess, hash]);
}
```

### 4. Update NetworkManager

Add confirmStake call after successful transaction:

```typescript
// In NetworkManager.ts
confirmStake(transactionHash: string) {
  if (this.connected) {
    this.socket.emit('confirmStake', { transactionHash });
  }
}
```

### 5. Update MultiplayerGameScene

Show winner claim UI when game ends:

```typescript
// Listen for gameEnded event
this.networkManager.on('gameEnded', (data) => {
  if (data.winner.playerId === this.myPlayerId) {
    this.showWinnerClaimUI(data.contractAddress);
  }
});

private showWinnerClaimUI(contractAddress: string) {
  // Show "Claim Prize" button
  // Handle claim transaction
}
```

## User Flow

1. **Create Room with Stakes**:
   - User sets entry fee when creating room
   - Room contract is deployed
   - Creator must stake to join their own room

2. **Join Room with Stakes**:
   - User sees entry fee in room info
   - Clicks "Join" → Shows stake modal
   - Approves token (if needed)
   - Stakes tokens to join
   - Confirms stake to server

3. **Start Game**:
   - Creator can only start when all players have staked
   - Server verifies all stakes before allowing start

4. **Win & Claim**:
   - Last player standing wins
   - Server calls endGame on contract
   - Winner sees "Claim Prize" button
   - Winner claims tokens directly from contract

## Contract ABIs

Copy the ABIs from `packages/server/src/contracts/abis.ts` to the frontend and use them with wagmi hooks.

## Environment Variables

Add to frontend .env:
```
VITE_FACTORY_CONTRACT_ADDRESS=0x...
VITE_STAKING_TOKEN_ADDRESS=0x...
```

## Testing Locally

1. Start anvil: `anvil`
2. Deploy contracts: `forge script script/DeployLocal.s.sol --broadcast --rpc-url http://localhost:8545`
3. Update server .env with deployed addresses
4. Start server with contract features enabled
5. Test full flow with multiple wallets