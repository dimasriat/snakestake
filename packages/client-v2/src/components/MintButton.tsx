import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther } from 'viem';
import { ERC20_ABI } from '../contracts/abis';
import { useState, useEffect } from 'react';

export function MintButton() {
  const { address, isConnected } = useAccount();
  const [hasMinted, setHasMinted] = useState(false);
  
  // Get token address from environment
  const tokenAddress = (import.meta.env.VITE_TOKEN_ADDRESS || 
    '0x0E376F9a367BD9148d97F4195b017E78999fB554') as `0x${string}`;
  
  const {
    writeContract,
    data: hash,
    isPending,
    isError,
    error
  } = useWriteContract();
  
  const { 
    isLoading: isConfirming, 
    isSuccess 
  } = useWaitForTransactionReceipt({
    hash,
  });
  
  useEffect(() => {
    if (isSuccess) {
      setHasMinted(true);
      // Reset after 5 seconds
      setTimeout(() => setHasMinted(false), 5000);
    }
  }, [isSuccess]);
  
  const handleMint = () => {
    if (!address) return;
    
    writeContract({
      address: tokenAddress,
      abi: ERC20_ABI,
      functionName: 'mint',
      args: [address, parseEther('1000')] // Mint 1000 tokens
    });
  };
  
  if (!isConnected) return null;
  
  return (
    <button
      onClick={handleMint}
      disabled={isPending || isConfirming}
      style={{
        padding: '10px 20px',
        backgroundColor: hasMinted ? '#4CAF50' : '#FFD700',
        color: '#000',
        border: 'none',
        borderRadius: '5px',
        fontWeight: 'bold',
        fontSize: '14px',
        cursor: isPending || isConfirming ? 'not-allowed' : 'pointer',
        opacity: isPending || isConfirming ? 0.6 : 1,
        transition: 'all 0.3s',
        marginLeft: '10px'
      }}
      onMouseEnter={(e) => {
        if (!isPending && !isConfirming && !hasMinted) {
          e.currentTarget.style.backgroundColor = '#FFC700';
        }
      }}
      onMouseLeave={(e) => {
        if (!hasMinted) {
          e.currentTarget.style.backgroundColor = '#FFD700';
        }
      }}
    >
      {isPending ? 'Waiting...' :
       isConfirming ? 'Minting...' :
       hasMinted ? '✅ Minted 1000 SNAKE!' :
       isError ? 'Error! Try again' :
       'Mint 1000 SNAKE'}
    </button>
  );
}