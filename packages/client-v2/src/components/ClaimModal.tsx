import { useEffect } from 'react';
import { useRoomContract } from '../hooks/useRoomContract';

interface ClaimModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomAddress: `0x${string}`;
  onClaimComplete: () => void;
}

export function ClaimModal({
  isOpen,
  onClose,
  roomAddress,
  onClaimComplete
}: ClaimModalProps) {
  const {
    claimPrize,
    isPending,
    isConfirming,
    isSuccess,
    potSize,
    refetchPotSize
  } = useRoomContract(roomAddress);
  
  useEffect(() => {
    if (isSuccess) {
      refetchPotSize();
      onClaimComplete();
    }
  }, [isSuccess, refetchPotSize, onClaimComplete]);
  
  if (!isOpen) return null;
  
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
        fontFamily: 'monospace',
        textAlign: 'center'
      }}>
        <h1 style={{ color: '#FFD700', marginTop: 0 }}>🏆 VICTORY! 🏆</h1>
        
        <div style={{ marginBottom: '20px' }}>
          <p style={{ fontSize: '24px', margin: '10px 0' }}>You Won!</p>
          <p style={{ fontSize: '20px' }}>Prize: <strong>{potSize} SNAKE</strong></p>
        </div>
        
        {!isSuccess ? (
          <button
            onClick={claimPrize}
            disabled={isPending || isConfirming}
            style={{
              width: '100%',
              padding: '15px',
              backgroundColor: '#FFD700',
              color: '#000',
              border: 'none',
              borderRadius: '5px',
              fontSize: '18px',
              fontWeight: 'bold',
              cursor: isPending || isConfirming ? 'not-allowed' : 'pointer',
              opacity: isPending || isConfirming ? 0.5 : 1
            }}
          >
            {isPending ? 'Waiting for wallet...' :
             isConfirming ? 'Confirming...' :
             'Claim Prize'}
          </button>
        ) : (
          <div style={{
            backgroundColor: '#4CAF50',
            padding: '15px',
            borderRadius: '5px',
            fontSize: '18px'
          }}>
            ✅ Prize claimed successfully!
          </div>
        )}
        
        <button
          onClick={onClose}
          style={{
            width: '100%',
            padding: '10px',
            marginTop: '10px',
            backgroundColor: '#666',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          {isSuccess ? 'Close' : 'Claim Later'}
        </button>
      </div>
    </div>
  );
}