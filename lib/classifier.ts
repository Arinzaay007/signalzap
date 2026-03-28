import Groq from 'groq-sdk';

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export type Sentiment = 'BULLISH' | 'BEARISH' | 'NEUTRAL';

export interface Signal {
  headline: string;
  sentiment: Sentiment;
  confidence: number;
  action: string;
}

const CRYPTO_HEADLINES = [
  'Bitcoin surges past $100k as institutional demand accelerates',
  'Fed signals rate cuts incoming, risk assets rally',
  'Major exchange reports record trading volume in STRK',
  'Starknet ecosystem TVL hits all-time high',
  'Crypto markets bleed as macro fears dominate sentiment',
  'SEC cracks down on DeFi protocols, uncertainty rises',
];

export async function classifySignals(): Promise<Signal[]> {
  const signals: Signal[] = [];

  for (const headline of CRYPTO_HEADLINES) {
    await new Promise(r => setTimeout(r, 500));

    const response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: `You are a crypto market intelligence analyst. Analyze headlines and return ONLY valid JSON with this shape: {"sentiment": "BULLISH"|"BEARISH"|"NEUTRAL", "confidence": 0-100, "action": "SWAP_TO_STRK"|"DCA_INTO_STRK"|"SWAP_TO_USDC"|"HOLD"}. Rules: BULLISH >75 confidence = SWAP_TO_STRK. BULLISH 50-75 = DCA_INTO_STRK. BEARISH >60 = SWAP_TO_USDC. Else = HOLD. Return ONLY JSON, no other text.`,
        },
        { role: 'user', content: headline },
      ],
      temperature: 0.1,
      max_tokens: 100,
    });

    try {
      const text = response.choices[0].message.content || '{}';
      const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
      signals.push({
        headline,
        sentiment: parsed.sentiment,
        confidence: parsed.confidence,
        action: parsed.action,
      });
    } catch {
      signals.push({ headline, sentiment: 'NEUTRAL', confidence: 0, action: 'HOLD' });
    }
  }

  return signals;
}
