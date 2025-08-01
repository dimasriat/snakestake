import type { SignatureData } from '../utils/signatureUtils';

// Singleton for sharing signature functionality with non-React code
let signatureRequestCallback: ((address: string) => Promise<SignatureData | null>) | null = null;

export function setSignatureRequestCallback(callback: (address: string) => Promise<SignatureData | null>) {
  signatureRequestCallback = callback;
}

export async function requestSignatureForAddress(address: string): Promise<SignatureData | null> {
  if (!signatureRequestCallback) {
    throw new Error('Signature request callback not set. Make sure the app is properly initialized.');
  }
  return signatureRequestCallback(address);
}
