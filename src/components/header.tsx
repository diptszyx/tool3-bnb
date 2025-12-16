'use client';

import { useNetwork } from '@/context/NetworkContext';
import WalletConnectButton from './custom-wallet-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Globe } from 'lucide-react';
import { Check, ChevronDown } from '@nsmr/pixelart-react';
import { useRouter, usePathname } from 'next/navigation';

type NetworkType = 'mainnet' | 'testnet';

export default function Header() {
  const { network, setNetwork } = useNetwork();
  const router = useRouter();
  const pathname = usePathname();

  const handleNetworkChange = (selectedNetwork: NetworkType) => {
    setNetwork(selectedNetwork);
    const newUrl =
      selectedNetwork === 'testnet'
        ? '/?network=testnet'
        : pathname.replace(/\?network=testnet/, '');
    router.push(newUrl);
  };

  return (
    <header className="w-full py-4">
      <div className="mx-auto md:px-4 flex justify-end items-center space-x-4">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="flex items-center gap-2 border-gear-white rounded-none border-none bg-white hover:bg-gray-50 !px-2 !py-0 !h-[28px] cursor-pointer"
            >
              <Globe className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-medium">
                {network === 'mainnet' ? 'Mainnet' : 'Testnet'}
              </span>
              <ChevronDown className="h-4 w-4 opacity-70" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[160px]">
            <DropdownMenuItem
              className="flex items-center justify-between cursor-pointer"
              onClick={() => handleNetworkChange('mainnet')}
            >
              <span>Mainnet</span>
              {network === 'mainnet' && <Check className="h-4 w-4 text-green-600" />}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="flex items-center justify-between cursor-pointer"
              onClick={() => handleNetworkChange('testnet')}
            >
              <span>Testnet</span>
              {network === 'testnet' && <Check className="h-4 w-4 text-green-600" />}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <WalletConnectButton />
      </div>
    </header>
  );
}
