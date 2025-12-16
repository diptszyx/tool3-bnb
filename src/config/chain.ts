import type { Chain } from 'wagmi/chains';

const CHAIN_NAME = process.env.NEXT_PUBLIC_CHAIN || 'bsc';

let MAINNET_CHAIN: Chain;
let TESTNET_CHAIN: Chain;

if (CHAIN_NAME === 'ethereum') {
  const { mainnet, sepolia } = await import('wagmi/chains');
  MAINNET_CHAIN = mainnet;
  TESTNET_CHAIN = sepolia;
} else if (CHAIN_NAME === 'bsc') {
  const { bsc, bscTestnet } = await import('wagmi/chains');
  MAINNET_CHAIN = bsc;
  TESTNET_CHAIN = bscTestnet;
} else {
  throw new Error(`Invalid NEXT_PUBLIC_CHAIN: "${CHAIN_NAME}". Supported: ethereum, bsc`);
}

export { MAINNET_CHAIN, TESTNET_CHAIN };

export const MAINNET_RPC = process.env.NEXT_PUBLIC_RPC_MAINNET!;
export const TESTNET_RPC = process.env.NEXT_PUBLIC_RPC_TESTNET!;

export const CHAIN_CONFIG = {
  name: CHAIN_NAME,
  mainnet: { chain: MAINNET_CHAIN, rpc: MAINNET_RPC },
  testnet: { chain: TESTNET_CHAIN, rpc: TESTNET_RPC },
};
