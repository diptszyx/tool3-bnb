import React, { useEffect, useState } from 'react';
import { FormControl, FormField } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import Image from 'next/image';
import { Loader } from '@nsmr/pixelart-react';
import { UseFormReturn } from 'react-hook-form';
import { FormSellBNB } from './sell-bnb-testnet';
import { createPublicClient, http, formatEther } from 'viem';
import { bscTestnet } from 'viem/chains';

interface ReceiveBNBTestnetProps {
  form: UseFormReturn<FormSellBNB>;
  priceLoading: boolean;
  isSwapped: boolean;
  onAmountChange: (value: string) => void;
  USDPERBNB: number;
}

const ReceiveBNBTestnet: React.FC<ReceiveBNBTestnetProps> = ({
  form,
  priceLoading,
  isSwapped,
  onAmountChange,
  USDPERBNB,
}) => {
  const [maxBNB, setMaxBNB] = useState<number>(0);

  useEffect(() => {
    const fetchBalance = async () => {
      try {
        const adminAddress = process.env.NEXT_PUBLIC_ADMIN_ADDRESS;
        if (!adminAddress) return;

        const publicClient = createPublicClient({
          chain: bscTestnet,
          transport: http(),
        });

        const balance = await publicClient.getBalance({
          address: adminAddress as `0x${string}`,
        });

        setMaxBNB(parseFloat(formatEther(balance)));
      } catch (err) {
        console.error('Failed to fetch admin BNB balance:', err);
      }
    };

    fetchBalance();
  }, []);

  return (
    <div className="bg-white border-gear-gray p-3 flex flex-col min-h-[120px] justify-between pt-[18px]">
      <div className="flex items-center justify-between mb-2 h-[26px]">
        <div className="ml-[4px]">You Buy</div>
        <div className="flex flex-col items-end mr-1">
          <div>${USDPERBNB} per BNB Testnet</div>
          <div className="text-xs text-gray-500">Max available: {maxBNB.toFixed(4)}</div>
        </div>
      </div>

      <div className="flex justify-between items-center mb-2 mt-4 h-[40px] gap-4">
        <div className="flex gap-2 items-center text-gray-700 border-gear-gray px-2 py-1 ml-2">
          <Image
            src="https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/binance/info/logo.png"
            alt="BNB"
            width={24}
            height={24}
            className="rounded-full object-cover"
          />
          <div className="mt-[2px]">BNB TESTNET</div>
        </div>
        <div className="w-[200px] sm:w-[300px] h-[40px] flex items-center justify-end">
          {priceLoading && !isSwapped ? (
            <Loader className="h-6 w-6 animate-spin text-gray-500 mb-1" />
          ) : (
            <FormField
              control={form.control}
              name="bnbAmount"
              render={({ field }) => (
                <FormControl>
                  <Input
                    type="number"
                    max={maxBNB}
                    className="focus-visible:ring-0 focus-visible:border-none focus-visible:outline-none outline-none ring-0 border-none shadow-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none text-right md:!text-[32px] !text-[24px] pr-0"
                    placeholder="0.00"
                    disabled={!isSwapped}
                    {...field}
                    onChange={(e) => {
                      let value = e.target.value;
                      const numValue = parseFloat(value);

                      if (numValue < 0) value = '0';
                      if (numValue > maxBNB) value = maxBNB.toFixed(4);

                      field.onChange(value);

                      if (isSwapped) {
                        onAmountChange(value);
                      }
                    }}
                  />
                </FormControl>
              )}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default ReceiveBNBTestnet;
