import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function logSignal(data: {
  headline: string;
  sentiment: string;
  confidence: number;
  action: string;
  tx_hash: string | null;
  status: string;
}) {
  const { error } = await supabase.from('signals').insert(data);
  if (error) console.error('Supabase log error:', error.message);
}
