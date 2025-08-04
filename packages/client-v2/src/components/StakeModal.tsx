import { useEffect, useState } from 'react';
import { useAccount } from 'wagmi';
import { useStakeToken, useApproveToken, useTokenAllowance } from '../hooks/useStakeToken';
import { useRoomContract } from '../hooks/useRoomContract';

interface StakeModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomAddress: `0x${string}`;
  tokenAddress: `0x${string}`;
  entryFee: string;
  onStakeComplete: (txHash: string) => void;
}

export function StakeModal({
  isOpen,
  onClose,
  roomAddress,
  tokenAddress,
  entryFee,
  onStakeComplete
}: StakeModalProps) {
  const { address } = useAccount();
  const [step, setStep] = useState<'approve' | 'stake' | 'done'>('approve');
  
  const { balance, symbol } = useStakeToken(tokenAddress);
  const { allowance, refetchAllowance } = useTokenAllowance(tokenAddress, address, roomAddress);
  
  const {
    approve,
    isPending: isApproving,
    isConfirming: isApproveTxConfirming,
    isSuccess: isApproveSuccess
  } = useApproveToken(tokenAddress, roomAddress);
  
  const {
    joinGame,
    isPending: isStaking,
    isConfirming: isStakeTxConfirming,
    isSuccess: isStakeSuccess,
    hash: stakeHash
  } = useRoomContract(roomAddress);
  
  useEffect(() => {
    if (parseFloat(allowance) >= parseFloat(entryFee)) {
      setStep('stake');
    }
  }, [allowance, entryFee]);
  
  useEffect(() => {
    if (isApproveSuccess) {
      refetchAllowance();
      setStep('stake');
    }
  }, [isApproveSuccess, refetchAllowance]);
  
  useEffect(() => {
    if (isStakeSuccess && stakeHash) {
      setStep('done');
      onStakeComplete(stakeHash);
    }
  }, [isStakeSuccess, stakeHash, onStakeComplete]);
  
  if (!isOpen) return null;
  
  const hasEnoughBalance = parseFloat(balance) >= parseFloat(entryFee);
  const needsApproval = parseFloat(allowance) < parseFloat(entryFee);
  
  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000
    }}>
      <div style={{
        backgroundColor: '#1a1a2e',
        padding: '30px',
        borderRadius: '10px',
        maxWidth: '400px',
        width: '90%',
        color: 'white',
        fontFamily: 'monospace'
      }}>
        <h2 style={{ marginTop: 0 }}>Stake to Join Game</h2>
        
        <div style={{ marginBottom: '20px' }}>
          <p>Entry Fee: <strong>{entryFee} {symbol}</strong></p>
          <p>Your Balance: <strong>{balance} {symbol}</strong></p>
        </div>
        
        {!hasEnoughBalance && (
          <div style={{
            backgroundColor: '#ff4444',
            padding: '10px',
            borderRadius: '5px',
            marginBottom: '20px'
          }}>
            ⚠️ Insufficient balance! You need {entryFee} {symbol} to join.
          </div>
        )}
        
        {hasEnoughBalance && (
          <div style={{ marginBottom: '20px' }}>
            {step === 'approve' && needsApproval && (
              <>
                <p style={{ marginBottom: '10px' }}>Step 1: Approve token spending</p>
                <button
                  onClick={() => approve(entryFee)}
                  disabled={isApproving || isApproveTxConfirming}
                  style={{
                    width: '100%',
                    padding: '10px',
                    backgroundColor: '#4CAF50',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: isApproving || isApproveTxConfirming ? 'not-allowed' : 'pointer',
                    opacity: isApproving || isApproveTxConfirming ? 0.5 : 1
                  }}
                >
                  {isApproving ? 'Waiting for wallet...' :
                   isApproveTxConfirming ? 'Confirming...' :
                   'Approve'}
                </button>
              </>
            )}
            
            {step === 'stake' && (
              <>
                <p style={{ marginBottom: '10px' }}>Step 2: Stake tokens to join</p>
                <button
                  onClick={joinGame}
                  disabled={isStaking || isStakeTxConfirming}
                  style={{
                    width: '100%',
                    padding: '10px',
                    backgroundColor: '#2196F3',
                    color: 'white',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: isStaking || isStakeTxConfirming ? 'not-allowed' : 'pointer',
                    opacity: isStaking || isStakeTxConfirming ? 0.5 : 1
                  }}
                >
                  {isStaking ? 'Waiting for wallet...' :
                   isStakeTxConfirming ? 'Confirming...' :
                   'Stake & Join'}
                </button>
              </>
            )}
            
            {step === 'done' && (
              <div style={{
                backgroundColor: '#4CAF50',
                padding: '10px',
                borderRadius: '5px',
                textAlign: 'center'
              }}>
                ✅ Successfully staked! You're in the game!
              </div>
            )}
          </div>
        )}
        
        <button
          onClick={onClose}
          style={{
            width: '100%',
            padding: '10px',
            backgroundColor: '#666',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          {step === 'done' ? 'Close' : 'Cancel'}
        </button>
      </div>
    </div>
  );
}