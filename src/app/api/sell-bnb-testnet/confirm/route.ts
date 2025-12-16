import { NextResponse } from 'next/server';
import { createWalletClient, http, formatEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { getPublicClient } from '@/service/bnb/public-client';
import { TESTNET_CHAIN, TESTNET_RPC } from '@/config/chain';

interface ConfirmRequest {
  txHash: string;
  walletAddress: string;
  bnbAmount: string;
  tokenAddress: string;
}

export async function POST(request: Request) {
  try {
    const { txHash, walletAddress, bnbAmount, tokenAddress } =
      (await request.json()) as ConfirmRequest;

    if (!txHash || !walletAddress || !bnbAmount) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const adminPrivateKey = process.env.ADMIN_PRIVATE_KEY;
    const adminAddress = process.env.NEXT_PUBLIC_ADMIN_ADDRESS;

    if (!adminPrivateKey || !adminAddress) {
      return NextResponse.json({ error: 'Admin credentials not configured' }, { status: 500 });
    }

    const mainnetClient = getPublicClient('mainnet');
    const testnetClient = getPublicClient('testnet');

    const account = privateKeyToAccount(`0x${adminPrivateKey}` as `0x${string}`);

    const walletClient = createWalletClient({
      account,
      chain: TESTNET_CHAIN,
      transport: http(TESTNET_RPC),
    });

    console.log(`Waiting for mainnet transaction ${txHash}...`);

    const receipt = await mainnetClient.waitForTransactionReceipt({
      hash: txHash as `0x${string}`,
      confirmations: 2,
      timeout: 60_000,
    });

    if (receipt.status !== 'success') {
      return NextResponse.json(
        { error: 'Token transfer transaction failed on mainnet' },
        { status: 400 },
      );
    }

    console.log('Mainnet transaction confirmed!');

    const transaction = await mainnetClient.getTransaction({
      hash: txHash as `0x${string}`,
    });

    if (transaction.from.toLowerCase() !== walletAddress.toLowerCase()) {
      return NextResponse.json(
        { error: 'Transaction sender does not match wallet address' },
        { status: 400 },
      );
    }

    const isNativeBNB = tokenAddress.toLowerCase() === '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';

    if (isNativeBNB) {
      if (transaction.to?.toLowerCase() !== adminAddress.toLowerCase()) {
        return NextResponse.json(
          { error: 'Transaction recipient is not admin address' },
          { status: 400 },
        );
      }
    } else {
      if (transaction.to?.toLowerCase() !== tokenAddress.toLowerCase()) {
        return NextResponse.json(
          { error: 'Transaction is not sent to the correct token contract' },
          { status: 400 },
        );
      }

      const TRANSFER_EVENT_SIGNATURE =
        '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

      const transferLog = receipt.logs.find((log) => {
        if (log.address.toLowerCase() !== tokenAddress.toLowerCase()) return false;
        if (log.topics[0] !== TRANSFER_EVENT_SIGNATURE) return false;

        const toAddress = '0x' + log.topics[2]?.slice(-40).toLowerCase();
        return toAddress === adminAddress.toLowerCase();
      });

      if (!transferLog) {
        return NextResponse.json(
          { error: 'No valid Transfer event found to admin address' },
          { status: 400 },
        );
      }

      console.log('Transfer event verified successfully');
    }

    console.log(`Sending ${formatEther(BigInt(bnbAmount))} BNB testnet to ${walletAddress}...`);

    const bnbTxHash = await walletClient.sendTransaction({
      to: walletAddress as `0x${string}`,
      value: BigInt(bnbAmount),
    });

    console.log(`BNB testnet transaction sent: ${bnbTxHash}`);

    const bnbReceipt = await testnetClient.waitForTransactionReceipt({
      hash: bnbTxHash,
      confirmations: 1,
    });

    if (bnbReceipt.status !== 'success') {
      return NextResponse.json({ error: 'BNB testnet transfer failed' }, { status: 500 });
    }

    console.log('BNB testnet transaction confirmed!');

    return NextResponse.json({
      success: true,
      tokenTxHash: txHash,
      bnbTxHash: bnbTxHash,
      message: `Tokens received on Mainnet. Sent ${formatEther(BigInt(bnbAmount))} BNB on Testnet`,
      mainnetExplorer: `https://bscscan.com/tx/${txHash}`,
      testnetExplorer: `https://testnet.bscscan.com/tx/${bnbTxHash}`,
    });
  } catch (error) {
    console.error('Confirm error:', error);

    const errorMessage = error instanceof Error ? error.message : 'Failed to confirm and send BNB';

    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
