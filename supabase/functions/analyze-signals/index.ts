const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface AnalysisRequest {
  pair: string;
  prices: number[];
}

class TechnicalAnalyzer {
  static calculateSMA(prices: number[], period: number): (number | null)[] {
    const result: (number | null)[] = [];
    for (let i = 0; i < prices.length; i++) {
      if (i < period - 1) {
        result.push(null);
      } else {
        const sum = prices.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
        result.push(sum / period);
      }
    }
    return result;
  }

  static calculateRSI(prices: number[], period: number = 14): (number | null)[] {
    const deltas: number[] = [];
    for (let i = 1; i < prices.length; i++) {
      deltas.push(prices[i] - prices[i - 1]);
    }

    const result: (number | null)[] = [];
    let gains = 0;
    let losses = 0;

    for (let i = 0; i < period && i < deltas.length; i++) {
      if (deltas[i] > 0) gains += deltas[i];
      else losses -= deltas[i];
    }

    for (let i = period; i < deltas.length; i++) {
      gains = (gains * (period - 1) + (deltas[i] > 0 ? deltas[i] : 0)) / period;
      losses = (losses * (period - 1) + (deltas[i] < 0 ? -deltas[i] : 0)) / period;

      const rs = gains / losses;
      const rsi = 100 - 100 / (1 + rs);
      result.push(rsi);
    }

    return result.map((v, i) => i < period ? null : v);
  }

  static analyzeSignal(prices: number[], rsi: (number | null)[], sma20: (number | null)[], sma50: (number | null)[]) {
    let bullishScore = 0;
    let bearishScore = 0;
    const reasons: string[] = [];

    const lastRSI = rsi[rsi.length - 1];
    if (lastRSI !== null) {
      if (lastRSI < 30) {
        reasons.push('RSI em sobrevenda');
        bullishScore += 2;
      } else if (lastRSI > 70) {
        reasons.push('RSI em sobrevendido');
        bearishScore += 2;
      }
    }

    const lastSMA20 = sma20[sma20.length - 1];
    const lastSMA50 = sma50[sma50.length - 1];
    if (lastSMA20 && lastSMA50) {
      if (lastSMA20 > lastSMA50) {
        reasons.push('SMA20 > SMA50: Tendência alta');
        bullishScore += 1.5;
      } else {
        reasons.push('SMA20 < SMA50: Tendência baixa');
        bearishScore += 1.5;
      }
    }

    const totalScore = bullishScore + bearishScore;
    const confidence = totalScore > 0 ? Math.round((Math.max(bullishScore, bearishScore) / totalScore) * 100) : 50;

    let signal = 'NEUTRAL';
    if (bullishScore > bearishScore) signal = 'BUY';
    else if (bearishScore > bullishScore) signal = 'SELL';

    return { signal, confidence, reasons };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { pair, prices }: AnalysisRequest = await req.json();

    if (!prices || prices.length < 50) {
      return new Response(
        JSON.stringify({ error: 'Not enough price data. Need at least 50 prices.' }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    const sma20 = TechnicalAnalyzer.calculateSMA(prices, 20);
    const sma50 = TechnicalAnalyzer.calculateSMA(prices, 50);
    const rsi = TechnicalAnalyzer.calculateRSI(prices, 14);

    const analysis = TechnicalAnalyzer.analyzeSignal(prices, rsi, sma20, sma50);

    const response = {
      pair,
      currentPrice: prices[prices.length - 1],
      analysis,
      indicators: {
        rsi: rsi[rsi.length - 1],
        sma20: sma20[sma20.length - 1],
        sma50: sma50[sma50.length - 1],
      },
      timestamp: new Date().toISOString(),
    };

    return new Response(JSON.stringify(response), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    });
  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', message: error.message }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
