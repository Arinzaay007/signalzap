import { StarkZap, StarkSigner, Amount, getPresets, AvnuSwapProvider, AvnuDcaProvider } from 'starkzap';
import type { Signal } from './classifier';

export interface ExecutionResult {
  signal: Signal;
  txHash: string | null;
  status: 'executed' | 'skipped' | 'simulated' | 'error';
  reason: string;
}

export async function executeSignal(signal: Signal): Promise<ExecutionResult> {
  if (signal.action === 'HOLD') {
    return { signal, txHash: null, status: 'skipped', reason: 'Action is HOLD' };
  }

  try {
    const sdk = new StarkZap({ network: 'sepolia' });
    const wallet = await sdk.connectWallet({
      account: { signer: new StarkSigner(process.env.STARKNET_PRIVATE_KEY!) },
      swapProviders: [new AvnuSwapProvider()],
      defaultSwapProviderId: 'avnu',
      dcaProviders: [new AvnuDcaProvider()],
      defaultDcaProviderId: 'avnu',
    });

    const tokens = getPresets(wallet.getChainId());
    const STRK = tokens.STRK;
    const USDC = tokens.USDC;

    // Check if wallet is deployed before attempting execution
    const isDeployed = await wallet.isDeployed().catch(() => false);

    if (!isDeployed) {
      // Simulate the action — show what WOULD have been executed
      const simulatedAction =
        signal.action === 'SWAP_TO_STRK' ? 'Would swap 5 USDC → STRK via AVNU' :
        signal.action === 'DCA_INTO_STRK' ? 'Would create DCA: 5 USDC/day into STRK' :
        signal.action === 'SWAP_TO_USDC' ? 'Would swap 5 STRK → USDC via AVNU' :
        'No action';

      return {
        signal,
        txHash: null,
        status: 'simulated',
        reason: simulatedAction,
      };
    }

    let tx;

    if (signal.action === 'SWAP_TO_STRK') {
      tx = await wallet.swap({
        tokenIn: USDC,
        tokenOut: STRK,
        amountIn: Amount.parse('5', USDC),
        slippageBps: 100n,
      });
    } else if (signal.action === 'DCA_INTO_STRK') {
      tx = await wallet.dca().create({
        sellToken: USDC,
        buyToken: STRK,
        sellAmount: Amount.parse('20', USDC),
        sellAmountPerCycle: Amount.parse('5', USDC),
        frequency: 'P1D',
      });
    } else if (signal.action === 'SWAP_TO_USDC') {
      tx = await wallet.swap({
        tokenIn: STRK,
        tokenOut: USDC,
        amountIn: Amount.parse('5', STRK),
        slippageBps: 100n,
      });
    }

    if (!tx) return { signal, txHash: null, status: 'skipped', reason: 'No tx built' };

    await tx.wait();
    return { signal, txHash: tx.hash ?? null, status: 'executed', reason: signal.action };

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { signal, txHash: null, status: 'error', reason: message };
  }
}