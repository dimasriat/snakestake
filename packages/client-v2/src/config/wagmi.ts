import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { defineChain } from 'viem';

// Etherlink chain configuration
export const etherlink = defineChain({
  id: 42793,
  name: 'Etherlink Mainnet',
  nativeCurrency: { name: 'XTZ', symbol: 'XTZ', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://node.mainnet.etherlink.com'] },
    public: { http: ['https://node.mainnet.etherlink.com'] },
  },
  blockExplorers: {
    default: {
      name: 'Etherlink Explorer',
      url: 'https://explorer.etherlink.com',
    },
  },
});

// Etherlink Testnet configuration  
export const etherlinkTestnet = defineChain({
  id: 128123, // Note: Update this to actual testnet chain ID if different
  name: 'Etherlink Testnet',
  nativeCurrency: { name: 'XTZ', symbol: 'XTZ', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://node.ghostnet.etherlink.com'] },
    public: { http: ['https://node.ghostnet.etherlink.com'] },
  },
  blockExplorers: {
    default: {
      name: 'Etherlink Testnet Explorer',
      url: 'https://testnet.explorer.etherlink.com',
    },
  },
});

export const wagmiConfig = getDefaultConfig({
  appName: 'Snake Stake',
  projectId: 'YOUR_PROJECT_ID', // Replace with your WalletConnect project ID
  chains: [etherlink, etherlinkTestnet],
  ssr: false,
});
