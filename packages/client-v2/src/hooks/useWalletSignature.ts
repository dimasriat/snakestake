import { useSignMessage } from 'wagmi';
import { useState, useCallback } from 'react';
import type { SignatureData } from '../utils/signatureUtils';
import { 
  generateNonce, 
  createSignatureMessage
} from '../utils/signatureUtils';

export interface UseWalletSignatureReturn {
  requestSignature: (address: string) => Promise<SignatureData | null>;
  isSignaturePending: boolean;
  signatureError: string | null;
  clearCache: () => void;
}

export function useWalletSignature(): UseWalletSignatureReturn {
  const { signMessageAsync } = useSignMessage();
  const [isSignaturePending, setIsSignaturePending] = useState(false);
  const [signatureError, setSignatureError] = useState<string | null>(null);

  const requestSignature = useCallback(async (address: string): Promise<SignatureData | null> => {
    try {
      setSignatureError(null);
      setIsSignaturePending(true);
      
      // Generate new signature
      const nonce = generateNonce();
      const timestamp = Date.now();
      const message = createSignatureMessage(nonce, timestamp);
      
      console.log('Requesting signature for message:', message);
      
      const signature = await signMessageAsync({ 
        message,
        account: address as `0x${string}`
      });
      
      const signatureData: SignatureData = {
        message,
        signature,
        timestamp,
        nonce
      };
      
      console.log('Signature obtained');
      return signatureData;
      
    } catch (error: any) {
      console.error('Signature error:', error);
      
      if (error.message?.includes('User rejected') || error.message?.includes('User denied')) {
        setSignatureError('Signature request was rejected. Please sign to play the game.');
      } else {
        setSignatureError('Failed to sign message. Please try again.');
      }
      
      return null;
    } finally {
      setIsSignaturePending(false);
    }
  }, [signMessageAsync]);

  return {
    requestSignature,
    isSignaturePending,
    signatureError,
    clearCache: () => {} // No-op since we removed caching
  };
}
