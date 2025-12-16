'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { toast } from 'sonner';

import { useAccount, useWalletClient, useSwitchChain } from 'wagmi';
import { parseUnits } from 'viem';

import SelectToken from '../transfer/select-token';
import ReceiveBNBTestnet from './receive-bnb-testnet';
import { useIsMobile } from '@/hooks/use-mobile';
import { UserToken } from '@/hooks/useUserTokens';

import { debounce } from 'lodash';
import { ArrowsVertical } from '@nsmr/pixelart-react';

const formSchema = z.object({
  amount: z.string(),
  bnbAmount: z.string(),
});

export type FormSellBNB = z.infer<typeof formSchema>;

const BSC_MAINNET_CHAIN_ID = 56;
const NATIVE_BNB_ADDRESS = '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';
const WBNB_ADDRESS = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';

export default function SellBNBTestnet() {
  const isMobile = useIsMobile();

  const [selectedToken, setSelectedToken] = useState<UserToken | null>(null);
  const [loading, setLoading] = useState(false);
  const [priceLoading, setPriceLoading] = useState(false);
  const [isSwapped, setIsSwapped] = useState(true);

  const { address, chainId } = useAccount();
  const { data: walletClient } = useWalletClient();
  const { switchChain } = useSwitchChain();

  const USDPERBNB = 1;

  const form = useForm<FormSellBNB>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      amount: '',
      bnbAmount: '',
    },
  });

  const fetchPrice = useCallback(
    async (inputAmount: string) => {
      if (!inputAmount || Number(inputAmount) === 0 || !selectedToken) {
        form.setValue(isSwapped ? 'amount' : 'bnbAmount', '0.00');
        return;
      }

      try {
        setPriceLoading(true);

        let tokenAddress = selectedToken.address;
        if (tokenAddress.toLowerCase() === NATIVE_BNB_ADDRESS) {
          tokenAddress = WBNB_ADDRESS;
        }

        const res = await fetch(
          `https://api.coingecko.com/api/v3/simple/token_price/bsc?contract_addresses=${tokenAddress}&vs_currencies=usd`,
        );

        if (!res.ok) {
          throw new Error('Failed to fetch price');
        }

        const data = await res.json();
        const priceInUSD = data[tokenAddress.toLowerCase()]?.usd;

        if (!priceInUSD) {
          toast.error('Price data not available for this token');
          return;
        }

        const amount = parseFloat(inputAmount);
        if (isNaN(amount) || amount <= 0) return;

        if (isSwapped) {
          const tokenAmount = (amount * USDPERBNB) / priceInUSD;
          form.setValue('amount', tokenAmount.toFixed(selectedToken.decimals));
        } else {
          const bnbAmount = (amount * priceInUSD) / USDPERBNB;
          form.setValue('bnbAmount', bnbAmount.toFixed(18));
        }
      } catch {
        toast.error('Failed to fetch price data');
      } finally {
        setPriceLoading(false);
      }
    },
    [selectedToken, isSwapped, form, USDPERBNB],
  );

  const debouncedFetchPrice = useMemo(() => debounce(fetchPrice, 300), [fetchPrice]);

  const handleSwap = () => {
    setIsSwapped((prev) => !prev);
    form.setValue('amount', '');
    form.setValue('bnbAmount', '');
  };

  const onSubmit = async (values: FormSellBNB) => {
    try {
      setLoading(true);

      if (!address || !walletClient) {
        toast.error('Please connect your wallet first');
        return;
      }

      if (chainId !== BSC_MAINNET_CHAIN_ID) {
        toast.error('Please switch to BSC Mainnet');
        switchChain?.({ chainId: BSC_MAINNET_CHAIN_ID });
        return;
      }

      if (!selectedToken) {
        toast.error('Please select a token');
        return;
      }

      const tokenAmount = parseFloat(values.amount);
      const bnbAmount = parseFloat(values.bnbAmount);

      if (isNaN(tokenAmount) || isNaN(bnbAmount) || tokenAmount <= 0 || bnbAmount <= 0) {
        toast.error('Amount must be greater than 0');
        return;
      }

      if (tokenAmount > parseFloat(selectedToken.balance)) {
        toast.error(`Insufficient ${selectedToken.symbol} balance`);
        return;
      }

      const response = await fetch('/api/sell-bnb-testnet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletAddress: address,
          tokenAddress: selectedToken.address,
          tokenAmount: values.amount,
          bnbAmount: values.bnbAmount,
          decimals: selectedToken.decimals,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to create transaction');
      }

      toast.info('Please confirm the transaction in your wallet');

      const hash = await walletClient.sendTransaction({
        to: data.to,
        data: data.data,
        value: BigInt(data.value || 0),
      });

      const confirmRes = await fetch('/api/sell-bnb-testnet/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          txHash: hash,
          walletAddress: address,
          bnbAmount: parseUnits(values.bnbAmount, 18).toString(),
          tokenAddress: selectedToken.address,
        }),
      });

      const confirmData = await confirmRes.json();
      if (!confirmRes.ok) {
        throw new Error(confirmData.error || 'Failed to receive BNB Testnet');
      }

      toast.success('🎉 Buy BNB Testnet Successful!', {
        description: `You sold ${values.amount} ${selectedToken.symbol} for ${values.bnbAmount} BNB Testnet`,
        action: {
          label: 'View Transaction',
          onClick: () => window.open(confirmData.testnetExplorer, '_blank'),
        },
      });

      setSelectedToken(null);
      form.reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const value = form.getValues(isSwapped ? 'bnbAmount' : 'amount');
    if (value && selectedToken) {
      debouncedFetchPrice(value);
    }

    return () => {
      debouncedFetchPrice.cancel();
    };
  }, [selectedToken, isSwapped, debouncedFetchPrice, form]);

  return (
    <div className={`md:p-2 max-w-[550px] mx-auto my-2 ${!isMobile && 'border-gear'}`}>
      <h1 className="text-2xl font-bold text-gray-900 mb-8 text-center">Buy BNB Testnet</h1>

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-4 flex flex-col justify-center"
        >
          <div className="px-[5px] space-y-6">
            {isSwapped ? (
              <ReceiveBNBTestnet
                form={form}
                priceLoading={priceLoading}
                isSwapped
                onAmountChange={debouncedFetchPrice}
                USDPERBNB={USDPERBNB}
              />
            ) : (
              <SelectToken
                title="You Pay"
                selectedToken={selectedToken}
                setSelectedToken={setSelectedToken}
                amount={form.watch('amount')}
                onAmountChange={(v) => {
                  form.setValue('amount', v);
                  debouncedFetchPrice(v);
                }}
                excludeToken={[NATIVE_BNB_ADDRESS]}
                network="mainnet"
              />
            )}

            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="border-gear-gray bg-white text-gray-700 hover:bg-gray-100 cursor-pointer"
                onClick={handleSwap}
              >
                <ArrowsVertical className="h-6 w-6" />
              </Button>
            </div>

            {isSwapped ? (
              <SelectToken
                title="You Pay"
                selectedToken={selectedToken}
                setSelectedToken={setSelectedToken}
                onAmountChange={(value) => {
                  form.setValue('amount', value);
                }}
                amount={form.watch('amount')}
                disabled
                amountLoading={priceLoading}
                excludeToken={[NATIVE_BNB_ADDRESS]}
                network="mainnet"
              />
            ) : (
              <ReceiveBNBTestnet
                form={form}
                priceLoading={priceLoading}
                isSwapped={false}
                onAmountChange={debouncedFetchPrice}
                USDPERBNB={USDPERBNB}
              />
            )}
          </div>

          <Button
            type="submit"
            className="w-full text-white font-semibold py-2 rounded-lg transition-colors duration-200 cursor-pointer mt-4"
            variant="default"
            disabled={loading || !address || chainId !== BSC_MAINNET_CHAIN_ID}
          >
            {loading
              ? 'Processing...'
              : chainId !== BSC_MAINNET_CHAIN_ID
                ? 'Switch to BSC Mainnet'
                : 'Buy BNB Testnet'}
          </Button>
        </form>
      </Form>
    </div>
  );
}
