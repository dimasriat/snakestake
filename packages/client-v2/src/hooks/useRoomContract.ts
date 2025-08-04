import { useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi';
import { SNAKE_STAKE_ROOM_ABI } from '../contracts/abis';
import { formatEther } from 'viem';

export function useRoomContract(roomAddress?: `0x${string}`) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });
  
  // Read room info
  const { data: entryFee } = useReadContract({
    address: roomAddress,
    abi: SNAKE_STAKE_ROOM_ABI,
    functionName: 'entryFee',
    query: {
      enabled: !!roomAddress
    }
  });
  
  const { data: potSize, refetch: refetchPotSize } = useReadContract({
    address: roomAddress,
    abi: SNAKE_STAKE_ROOM_ABI,
    functionName: 'potSize',
    query: {
      enabled: !!roomAddress
    }
  });
  
  const { data: playerCount } = useReadContract({
    address: roomAddress,
    abi: SNAKE_STAKE_ROOM_ABI,
    functionName: 'playerCount',
    query: {
      enabled: !!roomAddress
    }
  });
  
  const joinGame = () => {
    if (!roomAddress) return;
    
    writeContract({
      address: roomAddress,
      abi: SNAKE_STAKE_ROOM_ABI,
      functionName: 'joinGame',
    } as any);
  };
  
  const claimPrize = () => {
    if (!roomAddress) return;
    
    writeContract({
      address: roomAddress,
      abi: SNAKE_STAKE_ROOM_ABI,
      functionName: 'claimPrize',
    } as any);
  };
  
  return {
    joinGame,
    claimPrize,
    isPending,
    isConfirming,
    isSuccess,
    error,
    hash,
    entryFee: entryFee ? formatEther(entryFee as bigint) : '0',
    potSize: potSize ? formatEther(potSize as bigint) : '0',
    playerCount: playerCount ? Number(playerCount) : 0,
    refetchPotSize
  };
}

export function useCheckPlayerStaked(
  roomAddress?: `0x${string}`,
  playerAddress?: `0x${string}`
) {
  const { data: hasJoined, refetch } = useReadContract({
    address: roomAddress,
    abi: SNAKE_STAKE_ROOM_ABI,
    functionName: 'hasJoined',
    args: playerAddress ? [playerAddress] : undefined,
    query: {
      enabled: !!roomAddress && !!playerAddress
    }
  });
  
  return {
    hasStaked: !!hasJoined,
    refetch
  };
}