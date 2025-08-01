import { verifyMessage } from 'viem';

export class SignatureVerifier {
  // Store used nonces to prevent replay attacks
  // In production, this should be Redis or similar
  private usedNonces: Map<string, number> = new Map();
  private readonly SIGNATURE_MAX_AGE = 5 * 60 * 1000; // 5 minutes
  private readonly CLEANUP_INTERVAL = 60 * 1000; // 1 minute
  
  constructor() {
    // Periodically clean up old nonces
    setInterval(() => this.cleanupOldNonces(), this.CLEANUP_INTERVAL);
  }
  
  /**
   * Verifies that a signature matches the claimed wallet address
   * @returns true if valid, false otherwise
   */
  async verifySignature(
    walletAddress: string,
    signature: string,
    message: string,
    nonce: string,
    timestamp: number
  ): Promise<{ valid: boolean; error?: string }> {
    try {
      // Check timestamp is recent
      const now = Date.now();
      const age = now - timestamp;
      
      if (age > this.SIGNATURE_MAX_AGE) {
        return { valid: false, error: 'Signature expired' };
      }
      
      if (age < 0) {
        return { valid: false, error: 'Invalid timestamp (future)' };
      }
      
      // Check nonce hasn't been used
      if (this.usedNonces.has(nonce)) {
        return { valid: false, error: 'Nonce already used' };
      }
      
      // Verify the signature
      const recoveredAddress = await verifyMessage({
        address: walletAddress as `0x${string}`,
        message,
        signature: signature as `0x${string}`
      });
      
      if (!recoveredAddress) {
        return { valid: false, error: 'Invalid signature' };
      }
      
      // Store the nonce with timestamp
      this.usedNonces.set(nonce, timestamp);
      
      console.log(`✅ Signature verified for wallet: ${walletAddress}`);
      return { valid: true };
      
    } catch (error: any) {
      console.error('Signature verification error:', error);
      return { valid: false, error: 'Verification failed' };
    }
  }
  
  /**
   * Clean up old nonces to prevent memory leak
   */
  private cleanupOldNonces() {
    const now = Date.now();
    const expiredTime = now - this.SIGNATURE_MAX_AGE;
    
    for (const [nonce, timestamp] of this.usedNonces.entries()) {
      if (timestamp < expiredTime) {
        this.usedNonces.delete(nonce);
      }
    }
  }
  
  /**
   * Clear all stored nonces (useful for testing)
   */
  clearNonces() {
    this.usedNonces.clear();
  }
}