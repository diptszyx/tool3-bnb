'use client';

import { WagmiProvider, createConfig, http } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import { MAINNET_CHAIN, TESTNET_CHAIN, MAINNET_RPC, TESTNET_RPC } from '@/config/chain';
import { injected } from 'wagmi/connectors';

const queryClient = new QueryClient();

const config = createConfig({
  chains: [MAINNET_CHAIN, TESTNET_CHAIN],
  connectors: [injected()],
  transports: {
    [MAINNET_CHAIN.id]: http(MAINNET_RPC),
    [TESTNET_CHAIN.id]: http(TESTNET_RPC),
  },
});

export default function WalletProviderComponent({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}
