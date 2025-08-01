export interface SignatureData {
  message: string;
  signature: string;
  timestamp: number;
  nonce: string;
}

export function generateNonce(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

export function createSignatureMessage(nonce: string, timestamp: number): string {
  return `Sign to play Snake Stake on Etherlink\n\nThis signature verifies you own this wallet address.\n\nNonce: ${nonce}\nTimestamp: ${timestamp}`;
}

export function isSignatureExpired(timestamp: number, maxAgeMinutes: number = 5): boolean {
  const now = Date.now();
  const age = now - timestamp;
  const maxAge = maxAgeMinutes * 60 * 1000; // Convert to milliseconds
  return age > maxAge;
}

// Cache for storing recent signatures to avoid re-prompting
const signatureCache = new Map<string, SignatureData>();

export function getCachedSignature(address: string): SignatureData | null {
  const cached = signatureCache.get(address.toLowerCase());
  if (!cached) return null;
  
  // Check if signature is expired
  if (isSignatureExpired(cached.timestamp)) {
    signatureCache.delete(address.toLowerCase());
    return null;
  }
  
  return cached;
}

export function cacheSignature(address: string, data: SignatureData): void {
  signatureCache.set(address.toLowerCase(), data);
}

export function clearSignatureCache(): void {
  signatureCache.clear();
}