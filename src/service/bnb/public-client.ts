import { createPublicClient, http } from 'viem';
import { MAINNET_CHAIN, TESTNET_CHAIN, MAINNET_RPC, TESTNET_RPC } from '@/config/chain';

if (!TESTNET_RPC) {
  throw new Error('Environment variable NEXT_PUBLIC_RPC_TESTNET is not set!');
}

if (!MAINNET_RPC) {
  throw new Error('Environment variable NEXT_PUBLIC_RPC_MAINNET is not set!');
}

export const publicClientTestnet = createPublicClient({
  chain: TESTNET_CHAIN,
  transport: http(TESTNET_RPC),
});

export const publicClientMainnet = createPublicClient({
  chain: MAINNET_CHAIN,
  transport: http(MAINNET_RPC),
});

export const getPublicClient = (network: 'mainnet' | 'testnet') => {
  return network === 'testnet' ? publicClientTestnet : publicClientMainnet;
};
