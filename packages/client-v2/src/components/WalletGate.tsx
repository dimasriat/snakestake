import React from 'react';
import { useGameWallet } from '../hooks/useGameWallet';
import { ConnectButton } from '@rainbow-me/rainbowkit';

interface WalletGateProps {
  children: React.ReactNode;
}

export const WalletGate: React.FC<WalletGateProps> = ({ children }) => {
  const { isConnected, isCorrectNetwork } = useGameWallet();

  if (!isConnected) {
    return (
      <div className="wallet-gate">
        <div className="wallet-gate-content">
          <h2 className="wallet-gate-title">Connect Your Wallet to Play</h2>
          <p className="wallet-gate-subtitle">
            Connect your wallet to join the Snake Stake battle royale!
          </p>
          <div className="wallet-gate-button">
            <ConnectButton />
          </div>
        </div>
      </div>
    );
  }

  if (!isCorrectNetwork) {
    return (
      <div className="wallet-gate">
        <div className="wallet-gate-content">
          <h2 className="wallet-gate-title">Wrong Network</h2>
          <p className="wallet-gate-subtitle">
            Please switch to Etherlink Mainnet or Testnet to play.
          </p>
          <div className="wallet-gate-button">
            <ConnectButton />
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};