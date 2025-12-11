export class TechnicalIndicators {
  static calculateSMA(prices, period) {
    const result = [];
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

  static calculateEMA(prices, period) {
    const result = [];
    const k = 2 / (period + 1);

    let ema = null;
    for (let i = 0; i < prices.length; i++) {
      if (ema === null) {
        ema = prices[i];
      } else {
        ema = prices[i] * k + ema * (1 - k);
      }
      result.push(ema);
    }
    return result;
  }

  static calculateRSI(prices, period = 14) {
    const deltas = [];
    for (let i = 1; i < prices.length; i++) {
      deltas.push(prices[i] - prices[i - 1]);
    }

    const result = [];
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

  static calculateMACD(prices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
    const fastEMA = this.calculateEMA(prices, fastPeriod);
    const slowEMA = this.calculateEMA(prices, slowPeriod);

    const macdLine = fastEMA.map((fast, i) =>
      fast !== null && slowEMA[i] !== null ? fast - slowEMA[i] : null
    );

    const signalLine = this.calculateEMA(
      macdLine.filter(v => v !== null),
      signalPeriod
    );

    const histogram = macdLine.map((macd, i) => {
      if (macd === null) return null;
      let signalIndex = i - (macdLine.filter((v, j) => j < i && v !== null).length - signalLine.length);
      return signalLine[signalIndex] !== undefined ? macd - signalLine[signalIndex] : null;
    });

    return { macdLine, signalLine, histogram };
  }

  static calculateBollingerBands(prices, period = 20, deviation = 2) {
    const sma = this.calculateSMA(prices, period);
    const result = [];

    for (let i = period - 1; i < prices.length; i++) {
      const subset = prices.slice(i - period + 1, i + 1);
      const mean = subset.reduce((a, b) => a + b) / period;
      const variance = subset.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
      const stdDev = Math.sqrt(variance);

      result.push({
        upper: sma[i] + deviation * stdDev,
        middle: sma[i],
        lower: sma[i] - deviation * stdDev
      });
    }

    return result;
  }

  static analyzeSignal(prices, rsi, macd, bollingerBands, sma20, sma50) {
    if (!prices || prices.length === 0) {
      return { signal: 'NEUTRAL', confidence: 0, reasons: [] };
    }

    const currentPrice = prices[prices.length - 1];
    const reasons = [];
    let bullishScore = 0;
    let bearishScore = 0;

    const lastRSI = rsi[rsi.length - 1];
    if (lastRSI !== null) {
      if (lastRSI < 30) {
        reasons.push('RSI em sobrevenda (sobrecompra)');
        bullishScore += 2;
      } else if (lastRSI > 70) {
        reasons.push('RSI em sobrevendido');
        bearishScore += 2;
      }
    }

    const lastMACD = macd.macdLine[macd.macdLine.length - 1];
    const lastSignal = macd.signalLine.length > 0 ? macd.signalLine[macd.signalLine.length - 1] : null;
    if (lastMACD !== null && lastSignal !== null) {
      if (lastMACD > lastSignal) {
        reasons.push('MACD cruzamento positivo');
        bullishScore += 1.5;
      } else if (lastMACD < lastSignal) {
        reasons.push('MACD cruzamento negativo');
        bearishScore += 1.5;
      }
    }

    if (bollingerBands.length > 0) {
      const lastBB = bollingerBands[bollingerBands.length - 1];
      if (currentPrice < lastBB.lower) {
        reasons.push('Preço abaixo da banda inferior');
        bullishScore += 1;
      } else if (currentPrice > lastBB.upper) {
        reasons.push('Preço acima da banda superior');
        bearishScore += 1;
      }
    }

    if (sma20 && sma50) {
      const lastSMA20 = sma20[sma20.length - 1];
      const lastSMA50 = sma50[sma50.length - 1];
      if (lastSMA20 !== null && lastSMA50 !== null) {
        if (lastSMA20 > lastSMA50) {
          reasons.push('SMA20 acima de SMA50 (tendência alta)');
          bullishScore += 1;
        } else if (lastSMA20 < lastSMA50) {
          reasons.push('SMA20 abaixo de SMA50 (tendência baixa)');
          bearishScore += 1;
        }
      }
    }

    const totalScore = bullishScore + bearishScore;
    let confidence = totalScore > 0 ? Math.min((Math.max(bullishScore, bearishScore) / totalScore) * 100, 100) : 50;

    let signal = 'NEUTRAL';
    if (bullishScore > bearishScore) {
      signal = 'BUY';
    } else if (bearishScore > bullishScore) {
      signal = 'SELL';
    }

    return { signal, confidence: Math.round(confidence), reasons, bullishScore, bearishScore };
  }

  static getIndicatorMetrics(rsi, macd, bollingerBands, prices) {
    const metrics = {};

    const lastRSI = rsi[rsi.length - 1];
    metrics.rsi = lastRSI !== null ? Math.round(lastRSI * 100) / 100 : null;
    metrics.rsiConfidence = this.calculateIndicatorConfidence(lastRSI, 30, 70);

    const lastMACD = macd.macdLine[macd.macdLine.length - 1];
    metrics.macd = lastMACD !== null ? Math.round(lastMACD * 10000) / 10000 : null;
    const lastSignal = macd.signalLine.length > 0 ? macd.signalLine[macd.signalLine.length - 1] : null;
    metrics.macdConfidence = (lastMACD !== null && lastSignal !== null)
      ? Math.abs(lastMACD - lastSignal) > 0.0001 ? 75 : 50
      : 0;

    if (bollingerBands.length > 0) {
      const lastBB = bollingerBands[bollingerBands.length - 1];
      const currentPrice = prices[prices.length - 1];
      const range = lastBB.upper - lastBB.lower;
      const position = (currentPrice - lastBB.lower) / range;
      metrics.bollingerConfidence = position < 0.2 || position > 0.8 ? 85 : 50;
    }

    return metrics;
  }

  static calculateIndicatorConfidence(value, lowerBound, upperBound) {
    if (value === null || value === undefined) return 0;

    if (value < lowerBound) {
      const distance = Math.abs(value - lowerBound) / lowerBound;
      return Math.min(distance * 100, 100);
    } else if (value > upperBound) {
      const distance = Math.abs(value - upperBound) / (100 - upperBound);
      return Math.min(distance * 100, 100);
    }
    return 50;
  }
}
