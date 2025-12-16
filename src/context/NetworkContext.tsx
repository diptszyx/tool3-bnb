'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import { useSwitchChain, useAccount } from 'wagmi';
import { route, type RouteItem } from '@/components/app-sidebar';
import { MAINNET_CHAIN, TESTNET_CHAIN } from '@/config/chain';

type NetworkType = 'mainnet' | 'testnet';

interface NetworkContextType {
  network: NetworkType;
  setNetwork: (network: NetworkType) => void;
  chainId: number;
}

const NetworkContext = createContext<NetworkContextType | undefined>(undefined);

export function NetworkProvider({ children }: { children: ReactNode }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { switchChain } = useSwitchChain();
  const { chainId: connectedChainId } = useAccount();

  const [network, setNetwork] = useState<NetworkType>(() => {
    const net = searchParams.get('network');
    return net === 'testnet' ? 'testnet' : 'mainnet';
  });

  const chainId = network === 'testnet' ? TESTNET_CHAIN.id : MAINNET_CHAIN.id;

  useEffect(() => {
    const netParam = searchParams.get('network');
    const newNetwork: NetworkType = netParam === 'testnet' ? 'testnet' : 'mainnet';

    const getAllValidPaths = (routes: RouteItem[]) => {
      const paths: string[] = [];
      routes.forEach((item) => {
        if (item.url) {
          paths.push(item.url.split('?')[0]);
        }
        if (item.submenu && Array.isArray(item.submenu)) {
          item.submenu.forEach((subItem: RouteItem) => {
            if (subItem.url) {
              paths.push(subItem.url.split('?')[0]);
            }
          });
        }
      });
      return paths;
    };

    const validTestnetPaths = getAllValidPaths(route.testnet || []);
    const validMainnetPaths = getAllValidPaths(route.mainnet || []);
    const currentPath = pathname || '/';

    const isApiPath = route.api?.some((apiPath: string) => {
      const currentPathWithoutQuery = currentPath.split('?')[0];
      return (
        currentPathWithoutQuery === apiPath || currentPathWithoutQuery.startsWith(apiPath + '/')
      );
    });

    if (isApiPath) {
      setNetwork(newNetwork);
      return;
    }

    if (newNetwork !== network) {
      setNetwork(newNetwork);

      const targetChainId = newNetwork === 'testnet' ? TESTNET_CHAIN.id : MAINNET_CHAIN.id;
      if (connectedChainId && connectedChainId !== targetChainId) {
        switchChain?.({ chainId: targetChainId });
      }

      if (newNetwork === 'testnet' && !validTestnetPaths.includes(currentPath)) {
        if (route.testnet && route.testnet.length > 0 && route.testnet[0].url) {
          router.push(route.testnet[0].url);
        }
      } else if (newNetwork === 'mainnet' && !validMainnetPaths.includes(currentPath)) {
        if (route.mainnet && route.mainnet.length > 0 && route.mainnet[0].submenu?.[0]?.url) {
          router.push(route.mainnet[0].submenu[0].url);
        }
      }
    } else {
      if (network === 'testnet' && !validTestnetPaths.includes(currentPath)) {
        if (route.testnet && route.testnet.length > 0 && route.testnet[0].url) {
          router.push(route.testnet[0].url);
        }
      } else if (network === 'mainnet' && !validMainnetPaths.includes(currentPath)) {
        if (route.mainnet && route.mainnet.length > 0 && route.mainnet[0].submenu?.[0]?.url) {
          router.push(route.mainnet[0].submenu[0].url);
        }
      }
    }
  }, [searchParams, pathname, router, network, connectedChainId, switchChain]);

  return (
    <NetworkContext.Provider value={{ network, setNetwork, chainId }}>
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork() {
  const context = useContext(NetworkContext);
  if (!context) {
    throw new Error('useNetwork must be used within a NetworkProvider');
  }
  return context;
}
