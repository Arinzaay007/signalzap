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
  s === 'executed' ? '⚡' : s === 'skipped' ? '⏭' : s === 'simulated' ? '🔮' : '❌';

const statusColor = (s: string) =>
  s === 'executed' ? '#00ff88' : s === 'simulated' ? '#aa88ff' : s === 'skipped' ? '#555' : '#ff4466';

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
  const simulated = signals.filter(s => s.status === 'simulated').length;
  const bullish = signals.filter(s => s.sentiment === 'BULLISH').length;
  const bearish = signals.filter(s => s.sentiment === 'BEARISH').length;

  return (
    <main style={{ minHeight: '100vh', background: '#0a0a0f', color: '#e0e0e0', fontFamily: 'monospace', padding: '32px' }}>
      <div style={{ maxWidth: 960, margin: '0 auto' }}>

        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 28, fontWeight: 900, color: '#00ff88', letterSpacing: 3, margin: 0 }}>⚡ SIGNALZAP</h1>
          <p style={{ color: '#444', margin: '6px 0 0', fontSize: 13 }}>AI Signal Intelligence → Autonomous DeFi Execution on Starknet</p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, marginBottom: 28 }}>
          {([
            ['Total Signals', signals.length, '#00ff88'],
            ['Executed', executed, '#00aaff'],
            ['Simulated', simulated, '#aa88ff'],
            ['Bullish', bullish, '#00ff88'],
            ['Bearish', bearish, '#ff4466'],
          ] as [string, number, string][]).map(([label, val, color]) => (
            <div key={label} style={{ background: '#111', border: '1px solid #1a1a2e', borderRadius: 8, padding: '16px 20px' }}>
              <div style={{ fontSize: 11, color: '#444', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
              <div style={{ fontSize: 26, fontWeight: 900, color }}>{val}</div>
            </div>
          ))}
        </div>

        <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 16 }}>
          <button
            onClick={runAgent}
            disabled={running}
            style={{
              background: running ? '#1a1a2e' : '#00ff88',
              color: '#0a0a0f',
              border: 'none',
              borderRadius: 6,
              padding: '10px 28px',
              fontWeight: 900,
              fontSize: 13,
              cursor: running ? 'not-allowed' : 'pointer',
              letterSpacing: 1,
              fontFamily: 'monospace',
            }}
          >
            {running ? '● RUNNING AGENT...' : '▶ RUN AGENT NOW'}
          </button>
          {lastRun && <span style={{ color: '#444', fontSize: 12 }}>Last run: {lastRun}</span>}
          <span style={{ color: '#222', fontSize: 11, marginLeft: 'auto' }}>Auto-refresh every 10s</span>
        </div>

        <div style={{ background: '#0e0e18', border: '1px solid #1a1a2e', borderRadius: 10, overflow: 'hidden' }}>
          <div style={{
            padding: '12px 20px',
            borderBottom: '1px solid #1a1a2e',
            fontSize: 10,
            color: '#333',
            display: 'grid',
            gridTemplateColumns: '2fr 90px 60px 160px 110px',
            gap: 12,
            letterSpacing: 1,
            textTransform: 'uppercase',
          }}>
            <span>Headline</span>
            <span>Sentiment</span>
            <span>Conf</span>
            <span>Action</span>
            <span>Status</span>
          </div>

          {signals.length === 0 && (
            <div style={{ padding: 40, textAlign: 'center', color: '#222', fontSize: 13 }}>
              No signals yet — click RUN AGENT NOW to start
            </div>
          )}

          {signals.map((s, i) => (
            <div
              key={s.id}
              style={{
                padding: '14px 20px',
                borderBottom: i < signals.length - 1 ? '1px solid #0f0f1a' : 'none',
                display: 'grid',
                gridTemplateColumns: '2fr 90px 60px 160px 110px',
                gap: 12,
                alignItems: 'center',
                fontSize: 12,
                background: i % 2 === 0 ? 'transparent' : '#0a0a12',
              }}
            >
              <span style={{ color: '#aaa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.headline}>
                {s.headline}
              </span>
              <span style={{ color: sentimentColor(s.sentiment), fontWeight: 700, fontSize: 10, letterSpacing: 1 }}>
                {s.sentiment}
              </span>
              <span style={{ color: '#666' }}>{s.confidence}%</span>
              <span style={{ color: '#6699ff', fontSize: 10, letterSpacing: 0.5 }}>{s.action}</span>
              <span style={{ color: statusColor(s.status), fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}>
                {statusIcon(s.status)}{' '}
                {s.tx_hash
                  ? <a href={'https://sepolia.voyager.online/tx/' + s.tx_hash} target='_blank' rel='noreferrer' style={{ color: '#00ff88', fontSize: 10 }}>view tx</a>
                  : s.status}
              </span>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 20, fontSize: 10, color: '#1e1e2e', textAlign: 'center', letterSpacing: 1 }}>
          POWERED BY STARKZAP · GROQ LLAMA 3.3 · STARKNET SEPOLIA
        </div>
      </div>
    </main>
  );
}