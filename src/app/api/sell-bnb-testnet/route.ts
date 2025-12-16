import { NextResponse } from 'next/server';
import { parseUnits, encodeFunctionData } from 'viem';
import { getPublicClient } from '@/service/bnb/public-client';

interface SellBNBRequest {
  walletAddress: string;
  tokenAmount: string;
  tokenAddress: string;
  bnbAmount: string;
  decimals: number;
}

const ERC20_ABI = [
  {
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'transfer',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

export async function POST(request: Request) {
  try {
    const { walletAddress, tokenAmount, tokenAddress, bnbAmount, decimals } =
      (await request.json()) as SellBNBRequest;

    if (!walletAddress || !tokenAddress || !tokenAmount || !bnbAmount) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (!isValidAddress(walletAddress) || !isValidAddress(tokenAddress)) {
      return NextResponse.json({ error: 'Invalid address format' }, { status: 400 });
    }

    const tokenAmountFloat = parseFloat(tokenAmount);
    const bnbAmountFloat = parseFloat(bnbAmount);

    if (tokenAmountFloat <= 0 || bnbAmountFloat <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than 0' }, { status: 400 });
    }

    const adminAddress = process.env.NEXT_PUBLIC_ADMIN_ADDRESS;

    if (!adminAddress || !isValidAddress(adminAddress)) {
      return NextResponse.json({ error: 'Admin address not configured' }, { status: 500 });
    }

    const testnetClient = getPublicClient('testnet');

    const adminBalance = await testnetClient.getBalance({
      address: adminAddress as `0x${string}`,
    });

    const bnbAmountWei = parseUnits(bnbAmount, 18);
    const minBalanceForGas = parseUnits('0.01', 18);

    if (adminBalance < bnbAmountWei + minBalanceForGas) {
      return NextResponse.json(
        {
          error: 'Admin wallet does not have enough BNB on Testnet',
          details: {
            required: (bnbAmountWei + minBalanceForGas).toString(),
            available: adminBalance.toString(),
          },
        },
        { status: 400 },
      );
    }

    const isNativeBNB = tokenAddress.toLowerCase() === '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';

    if (isNativeBNB) {
      const tokenAmountWei = parseUnits(tokenAmount, 18);

      return NextResponse.json({
        to: adminAddress,
        value: tokenAmountWei.toString(),
        data: '0x',
        isNative: true,
      });
    } else {
      const tokenAmountWei = parseUnits(tokenAmount, decimals);

      const data = encodeFunctionData({
        abi: ERC20_ABI,
        functionName: 'transfer',
        args: [adminAddress as `0x${string}`, tokenAmountWei],
      });

      return NextResponse.json({
        to: tokenAddress,
        data: data,
        value: '0',
        isNative: false,
      });
    }
  } catch (error) {
    console.error('Transaction preparation error:', error);
    return NextResponse.json(
      { error: (error as Error).message || 'Internal Server Error' },
      { status: 500 },
    );
  }
}
