import { writeFileSync, mkdirSync } from 'fs';

mkdirSync('app/api/run-agent', { recursive: true });

writeFileSync('app/api/run-agent/route.ts', `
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
      console.log('[SignalZap] ' + signal.sentiment + ' | ' + signal.action + ' | ' + result.status);
    }

    return NextResponse.json({ success: true, results });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[SignalZap] Agent error:', message);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
`.trim());

writeFileSync('app/page.tsx', `
'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Signal {
  id: string;
  headline: string;
  sentiment: string;
  confidence: number;
  action: string;
  tx_hash: string | null;
  status: string;
  created_at: string;
}

const sentimentColor = (s: string) =>
  s === 'BULLISH' ? '#00ff88' : s === 'BEARISH' ? '#ff4466' : '#888';

const statusIcon = (s: string) =>
  s === 'executed' ? '⚡' : s === 'skipped' ? '⏭' : '❌';

export default function Home() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<string | null>(null);

  const fetchSignals = async () => {
    const { data } = await supabase
      .from('signals')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);
    if (data) setSignals(data);
  };

  useEffect(() => {
    fetchSignals();
    const interval = setInterval(fetchSignals, 10000);
    return () => clearInterval(interval);
  }, []);

  const runAgent = async () => {
    setRunning(true);
    try {
      await fetch('/api/run-agent', { method: 'POST' });
      setLastRun(new Date().toLocaleTimeString());
      await fetchSignals();
    } finally {
      setRunning(false);
    }
  };

  const executed = signals.filter(s => s.status === 'executed').length;
  const bullish = signals.filter(s => s.sentiment === 'BULLISH').length;
  const bearish = signals.filter(s => s.sentiment === 'BEARISH').length;

  return (
    <main style={{ minHeight: '100vh', background: '#0a0a0f', color: '#e0e0e0', fontFamily: 'monospace', padding: '32px' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 28, fontWeight: 900, color: '#00ff88', letterSpacing: 2, margin: 0 }}>⚡ SIGNALZAP</h1>
          <p style={{ color: '#555', margin: '4px 0 0', fontSize: 13 }}>AI Signal Intelligence → Autonomous DeFi Execution on Starknet</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
          {([['Total Signals', signals.length, '#00ff88'],['Executed', executed, '#00aaff'],['Bullish', bullish, '#00ff88'],['Bearish', bearish, '#ff4466']] as [string, number, string][]).map(([label, val, color]) => (
            <div key={label} style={{ background: '#111', border: '1px solid #1e1e2e', borderRadius: 8, padding: '16px 20px' }}>
              <div style={{ fontSize: 11, color: '#555', marginBottom: 4 }}>{label}</div>
              <div style={{ fontSize: 28, fontWeight: 900, color }}>{val}</div>
            </div>
          ))}
        </div>

        <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 16 }}>
          <button
            onClick={runAgent}
            disabled={running}
            style={{ background: running ? '#1a1a2e' : '#00ff88', color: '#0a0a0f', border: 'none', borderRadius: 6, padding: '10px 24px', fontWeight: 900, fontSize: 14, cursor: running ? 'not-allowed' : 'pointer', letterSpacing: 1 }}
          >
            {running ? 'RUNNING AGENT...' : '▶ RUN AGENT NOW'}
          </button>
          {lastRun && <span style={{ color: '#555', fontSize: 12 }}>Last run: {lastRun}</span>}
        </div>

        <div style={{ background: '#111', border: '1px solid #1e1e2e', borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid #1e1e2e', fontSize: 11, color: '#555', display: 'grid', gridTemplateColumns: '1fr 80px 70px 140px 80px', gap: 12 }}>
            <span>HEADLINE</span><span>SENTIMENT</span><span>CONF</span><span>ACTION</span><span>STATUS</span>
          </div>
          {signals.length === 0 && (
            <div style={{ padding: 32, textAlign: 'center', color: '#333', fontSize: 13 }}>No signals yet. Run the agent to start.</div>
          )}
          {signals.map(s => (
            <div key={s.id} style={{ padding: '14px 20px', borderBottom: '1px solid #0f0f1a', display: 'grid', gridTemplateColumns: '1fr 80px 70px 140px 80px', gap: 12, alignItems: 'center', fontSize: 13 }}>
              <span style={{ color: '#ccc', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.headline}>{s.headline}</span>
              <span style={{ color: sentimentColor(s.sentiment), fontWeight: 700, fontSize: 11 }}>{s.sentiment}</span>
              <span style={{ color: '#888' }}>{s.confidence}%</span>
              <span style={{ color: '#00aaff', fontSize: 11 }}>{s.action}</span>
              <span>
                {statusIcon(s.status)}{' '}
                {s.tx_hash
                  ? <a href={'https://sepolia.voyager.online/tx/' + s.tx_hash} target='_blank' rel='noreferrer' style={{ color: '#00ff88', fontSize: 10 }}>view tx</a>
                  : <span style={{ color: '#444', fontSize: 11 }}>{s.status}</span>}
              </span>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 16, fontSize: 11, color: '#333', textAlign: 'center' }}>Powered by Starkzap · Groq · Starknet Sepolia</div>
      </div>
    </main>
  );
}
`.trim());

console.log('All files created successfully!');