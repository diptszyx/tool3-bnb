import { useState, useEffect, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { toast } from 'sonner';
import { useNetwork } from '@/context/NetworkContext';
import { formatUnits } from 'viem';

export interface UserToken {
  address: string;
  name: string;
  balance: string;
  symbol: string;
  logoURI: string;
  decimals: number;
}

interface TokenBalance {
  contractAddress: string;
  tokenBalance: string;
  error?: string;
}

interface TokenMetadata {
  name?: string;
  symbol?: string;
  decimals?: number;
  logo?: string;
}

export const useUserTokens = (excludeToken?: string[], showZeroBalance: boolean = false) => {
  const [tokens, setTokens] = useState<UserToken[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const { address } = useAccount();
  const { chainId } = useNetwork();

  const fetchTokens = useCallback(async () => {
    if (!address) {
      setTokens([]);
      setError(null);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const ALCHEMY_API_KEY = process.env.NEXT_PUBLIC_ALCHEMY_API_KEY;
      if (!ALCHEMY_API_KEY) {
        throw new Error('Alchemy API key not configured');
      }

      const alchemyNetwork = getAlchemyNetwork(chainId);
      const alchemyUrl = `https://${alchemyNetwork}.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;

      const nativeBalanceResponse = await fetch(alchemyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_getBalance',
          params: [address, 'latest'],
          id: 1,
        }),
      });
      const nativeData = await nativeBalanceResponse.json();
      const nativeBalanceWei = BigInt(nativeData.result || '0');
      const nativeBalanceFormatted = formatUnits(nativeBalanceWei, 18);

      const tokenBalancesResponse = await fetch(alchemyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'alchemy_getTokenBalances',
          params: [address, 'erc20'],
          id: 1,
        }),
      });

      if (!tokenBalancesResponse.ok) {
        throw new Error(`HTTP error: ${tokenBalancesResponse.status}`);
      }

      const tokenData = await tokenBalancesResponse.json();
      const tokenBalances: TokenBalance[] = tokenData.result?.tokenBalances || [];

      const tokensWithMetadata = await Promise.all(
        tokenBalances
          .filter((token) => !token.error && BigInt(token.tokenBalance || '0') > 0n)
          .map(async (token) => {
            try {
              const metadataResponse = await fetch(alchemyUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  jsonrpc: '2.0',
                  method: 'alchemy_getTokenMetadata',
                  params: [token.contractAddress],
                  id: 1,
                }),
              });

              const metadataData = await metadataResponse.json();
              const metadata: TokenMetadata = metadataData.result || {};

              const balance = metadata.decimals
                ? formatUnits(BigInt(token.tokenBalance), metadata.decimals)
                : '0';

              return {
                address: token.contractAddress,
                name: metadata.name || 'Unknown Token',
                symbol: metadata.symbol || '???',
                balance,
                decimals: metadata.decimals || 18,
                logoURI: metadata.logo,
              };
            } catch (err) {
              console.error(`Error fetching metadata for ${token.contractAddress}:`, err);
              return null;
            }
          }),
      );

      const validTokens = tokensWithMetadata
        .filter((token): token is UserToken => token !== null)
        .filter(
          (token) =>
            !excludeToken?.includes(token.address) &&
            (showZeroBalance || parseFloat(token.balance) > 0),
        );

      const nativeToken: UserToken = {
        address: '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',
        name: getNativeTokenName(chainId),
        symbol: getNativeTokenSymbol(chainId),
        balance: nativeBalanceFormatted,
        decimals: 18,
        logoURI: getNativeTokenLogo(chainId),
      };

      const allTokens = excludeToken?.includes(nativeToken.address)
        ? validTokens
        : [nativeToken, ...validTokens];

      setTokens(allTokens);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch tokens';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [address, chainId, excludeToken, showZeroBalance]);

  useEffect(() => {
    fetchTokens();
  }, [fetchTokens]);

  return { tokens, loading, error, refetch: fetchTokens };
};

function getAlchemyNetwork(chainId: number): string {
  const networks: Record<number, string> = {
    1: 'eth-mainnet',
    56: 'bnb-mainnet',
    137: 'polygon-mainnet',
    42161: 'arb-mainnet',
    8453: 'base-mainnet',
    10: 'opt-mainnet',
    11155111: 'eth-sepolia',
    97: 'bnb-testnet',
    80002: 'polygon-amoy',
  };
  return networks[chainId] || 'eth-mainnet';
}

function getNativeTokenName(chainId: number): string {
  const names: Record<number, string> = {
    1: 'Ethereum',
    56: 'BNB',
    137: 'Polygon',
    42161: 'Arbitrum',
    8453: 'Base',
    11155111: 'Sepolia ETH',
    97: 'BNB Testnet',
    80002: 'Polygon Amoy',
  };
  return names[chainId] || 'Native Token';
}

function getNativeTokenSymbol(chainId: number): string {
  const symbols: Record<number, string> = {
    1: 'ETH',
    56: 'BNB',
    137: 'MATIC',
    42161: 'ETH',
    8453: 'ETH',
    11155111: 'ETH',
    97: 'BNB',
    80002: 'MATIC',
  };
  return symbols[chainId] || 'ETH';
}

function getNativeTokenLogo(chainId: number): string {
  const logos: Record<number, string> = {
    1: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    56: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png',
    137: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png',
  };
  return logos[chainId] || '';
}
