import { NextResponse } from 'next/server';
import { classifySignals } from '@/lib/classifier';
import { executeSignal } from '@/lib/executor';
import { logSignal } from '@/lib/supabase';

export const maxDuration = 60;

export async function POST() {
  try {
    console.log('[SignalZap] Starting agent run...');
    const signals = await classifySignals();
    console.log('[SignalZap] Classified ' + signals.length + ' signals');

    const results = [];

    for (const signal of signals) {
      const result = await executeSignal(signal);

      await logSignal({
        headline: signal.headline,
        sentiment: signal.sentiment,
        confidence: signal.confidence,
        action: signal.action,
        tx_hash: result.txHash,
        status: result.status,
      });

      results.push(result);
      console.log('[SignalZap] ' + signal.sentiment + ' | ' + signal.action + ' | ' + result.status + ' | REASON: ' + result.reason);
    }

    return NextResponse.json({ success: true, results });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[SignalZap] Agent error:', message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}