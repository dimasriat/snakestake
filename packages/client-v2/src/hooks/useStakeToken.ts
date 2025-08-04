import { useReadContract, useWriteContract, useWaitForTransactionReceipt, useAccount } from 'wagmi';
import { ERC20_ABI } from '../contracts/abis';
import { formatEther, parseEther } from 'viem';

export function useStakeToken(tokenAddress?: `0x${string}`) {
  const { address } = useAccount();
  
  // Read balance
  const { data: balance, refetch: refetchBalance } = useReadContract({
    address: tokenAddress,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: !!tokenAddress && !!address
    }
  });
  
  // Read token info
  const { data: decimals } = useReadContract({
    address: tokenAddress,
    abi: ERC20_ABI,
    functionName: 'decimals',
    query: {
      enabled: !!tokenAddress
    }
  });
  
  const { data: symbol } = useReadContract({
    address: tokenAddress,
    abi: ERC20_ABI,
    functionName: 'symbol',
    query: {
      enabled: !!tokenAddress
    }
  });
  
  return {
    balance: balance ? formatEther(balance as bigint) : '0',
    decimals: decimals as number | undefined,
    symbol: symbol as string | undefined,
    refetchBalance
  };
}

export function useApproveToken(tokenAddress?: `0x${string}`, spender?: `0x${string}`) {
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
    hash,
  });
  
  const approve = (amount: string) => {
    if (!tokenAddress || !spender) return;
    
    writeContract({
      address: tokenAddress,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [spender, parseEther(amount)],
    } as any);
  };
  
  return {
    approve,
    isPending,
    isConfirming,
    isSuccess,
    error,
    hash
  };
}

export function useTokenAllowance(
  tokenAddress?: `0x${string}`,
  owner?: `0x${string}`,
  spender?: `0x${string}`
) {
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: tokenAddress,
    abi: ERC20_ABI,
    functionName: 'allowance',
    args: owner && spender ? [owner, spender] : undefined,
    query: {
      enabled: !!tokenAddress && !!owner && !!spender
    }
  });
  
  return {
    allowance: allowance ? formatEther(allowance as bigint) : '0',
    refetchAllowance
  };
}