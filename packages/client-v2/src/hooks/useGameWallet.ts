import { useAccount, useChainId } from 'wagmi';
import { useEffect, useState } from 'react';

export interface GameWalletState {
  isConnected: boolean;
  address: string | undefined;
  shortAddress: string | undefined;
  chainId: number | undefined;
  isCorrectNetwork: boolean;
}

// Singleton to share wallet state with Phaser game
let walletStateInstance: GameWalletState = {
  isConnected: false,
  address: undefined,
  shortAddress: undefined,
  chainId: undefined,
  isCorrectNetwork: false,
};

// Callbacks for wallet state changes
const stateListeners: Set<(state: GameWalletState) => void> = new Set();

export function getWalletState(): GameWalletState {
  return walletStateInstance;
}

export function onWalletStateChange(callback: (state: GameWalletState) => void): () => void {
  stateListeners.add(callback);
  return () => stateListeners.delete(callback);
}

function notifyListeners(state: GameWalletState) {
  stateListeners.forEach(listener => listener(state));
}

export function useGameWallet() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  
  const [walletState, setWalletState] = useState<GameWalletState>(walletStateInstance);

  useEffect(() => {
    const shortAddress = address 
      ? `${address.slice(0, 6)}...${address.slice(-4)}` 
      : undefined;

    // Check if we're on Etherlink (mainnet: 42793, testnet: 128123)
    const isCorrectNetwork = chainId === 42793 || chainId === 128123;

    const newState: GameWalletState = {
      isConnected,
      address,
      shortAddress,
      chainId: chainId,
      isCorrectNetwork,
    };

    // Update singleton
    walletStateInstance = newState;
    
    // Update local state
    setWalletState(newState);
    
    // Notify all listeners
    notifyListeners(newState);
  }, [address, isConnected, chainId]);

  return walletState;
}