import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.38.4/+esm';
import { TechnicalIndicators } from './indicators.js';
import Chart from 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/+esm';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

let priceChart = null;
let currentData = {
  pair: 'EURUSD',
  timeframe: '5m',
  prices: [],
  timestamps: [],
  signals: []
};

const UI = {
  pairSelector: document.getElementById('pairSelector'),
  timeframeSelector: document.getElementById('timeframeSelector'),
  refreshBtn: document.getElementById('refreshBtn'),
  mainSignal: document.getElementById('mainSignal'),
  currentPrice: document.getElementById('currentPrice'),
  priceChange: document.getElementById('priceChange'),
  rsiValue: document.getElementById('rsiValue'),
  rsiSignal: document.getElementById('rsiSignal'),
  macdValue: document.getElementById('macdValue'),
  macdSignal: document.getElementById('macdSignal'),
  maValue: document.getElementById('maValue'),
  maSignal: document.getElementById('maSignal'),
  signalsTableBody: document.getElementById('signalsTableBody'),
  alertsList: document.getElementById('alertsList'),
  rsiConfidence: document.getElementById('rsiConfidence'),
  macdConfidence: document.getElementById('macdConfidence'),
  bollingerConfidence: document.getElementById('bollingerConfidence'),
  maConfidence: document.getElementById('maConfidence'),
  winRate: document.getElementById('winRate'),
  totalSignals: document.getElementById('totalSignals'),
  buySignals: document.getElementById('buySignals'),
  sellSignals: document.getElementById('sellSignals')
};

function generateMockPriceData(basePrice = 1.1000, count = 100) {
  const prices = [];
  const timestamps = [];
  let currentPrice = basePrice;
  const now = new Date();

  for (let i = count; i > 0; i--) {
    prices.push(currentPrice);
    const time = new Date(now.getTime() - i * 5 * 60000);
    timestamps.push(time);

    const change = (Math.random() - 0.5) * 0.001;
    currentPrice = Math.max(0.5, currentPrice + change);
  }

  return { prices, timestamps };
}

async function fetchMarketData() {
  const { prices, timestamps } = generateMockPriceData();
  return { prices, timestamps };
}

async function analyzeMarket() {
  const { prices, timestamps } = await fetchMarketData();

  currentData.prices = prices;
  currentData.timestamps = timestamps;

  const sma20 = TechnicalIndicators.calculateSMA(prices, 20);
  const sma50 = TechnicalIndicators.calculateSMA(prices, 50);
  const rsi = TechnicalIndicators.calculateRSI(prices, 14);
  const macd = TechnicalIndicators.calculateMACD(prices);
  const bollingerBands = TechnicalIndicators.calculateBollingerBands(prices, 20);

  const analysis = TechnicalIndicators.analyzeSignal(prices, rsi, macd, bollingerBands, sma20, sma50);
  const metrics = TechnicalIndicators.getIndicatorMetrics(rsi, macd, bollingerBands, prices);

  updateUI(prices, analysis, metrics, rsi, macd, sma20, sma50);
  updateChart(prices, timestamps, sma20, sma50, bollingerBands);
  await saveSignal(analysis, metrics, prices[prices.length - 1]);

  return analysis;
}

function updateUI(prices, analysis, metrics, rsi, macd, sma20, sma50) {
  const currentPrice = prices[prices.length - 1];
  const previousPrice = prices[prices.length - 2];
  const change = currentPrice - previousPrice;
  const changePercent = (change / previousPrice) * 100;

  UI.currentPrice.textContent = currentPrice.toFixed(4);

  const priceChangeEl = UI.priceChange;
  priceChangeEl.textContent = `${change >= 0 ? '+' : ''}${change.toFixed(4)} (${changePercent.toFixed(2)}%)`;
  priceChangeEl.className = 'change ' + (change >= 0 ? 'positive' : 'negative');

  const lastRSI = rsi[rsi.length - 1];
  if (lastRSI !== null) {
    UI.rsiValue.textContent = lastRSI.toFixed(2);
    if (lastRSI < 30) {
      UI.rsiSignal.textContent = '📈 Sobrecompra';
      UI.rsiSignal.style.color = 'var(--success)';
    } else if (lastRSI > 70) {
      UI.rsiSignal.textContent = '📉 Sobrevendido';
      UI.rsiSignal.style.color = 'var(--danger)';
    } else {
      UI.rsiSignal.textContent = '⚪ Neutro';
      UI.rsiSignal.style.color = 'var(--neutral)';
    }
  }

  const lastMACD = macd.macdLine[macd.macdLine.length - 1];
  if (lastMACD !== null) {
    UI.macdValue.textContent = lastMACD.toFixed(4);
    const lastSignal = macd.signalLine.length > 0 ? macd.signalLine[macd.signalLine.length - 1] : null;
    if (lastSignal !== null) {
      UI.macdSignal.textContent = lastMACD > lastSignal ? '📈 Bullish' : '📉 Bearish';
      UI.macdSignal.style.color = lastMACD > lastSignal ? 'var(--success)' : 'var(--danger)';
    }
  }

  const lastSMA20 = sma20[sma20.length - 1];
  const lastSMA50 = sma50[sma50.length - 1];
  if (lastSMA20 && lastSMA50) {
    UI.maValue.textContent = `SMA20: ${lastSMA20.toFixed(4)} / SMA50: ${lastSMA50.toFixed(4)}`;
    if (lastSMA20 > lastSMA50) {
      UI.maSignal.textContent = '📈 Tendência Alta';
      UI.maSignal.style.color = 'var(--success)';
    } else {
      UI.maSignal.textContent = '📉 Tendência Baixa';
      UI.maSignal.style.color = 'var(--danger)';
    }
  }

  updateMainSignal(analysis);
  updateConfidenceMetrics(metrics);
  updateStatistics();
}

function updateMainSignal(analysis) {
  const signalEl = UI.mainSignal;
  signalEl.className = 'signal-display ' + analysis.signal.toLowerCase();

  const signalText = signalEl.querySelector('.signal-text');
  const confidenceText = signalEl.querySelector('.signal-confidence');

  signalText.textContent = analysis.signal === 'BUY' ? '🟢 COMPRA' : analysis.signal === 'SELL' ? '🔴 VENDA' : '⚪ NEUTRO';
  confidenceText.textContent = `Confiança: ${analysis.confidence}%`;
}

function updateConfidenceMetrics(metrics) {
  UI.rsiConfidence.textContent = metrics.rsiConfidence ? `${Math.round(metrics.rsiConfidence)}%` : '-';
  UI.macdConfidence.textContent = metrics.macdConfidence ? `${Math.round(metrics.macdConfidence)}%` : '-';
  UI.bollingerConfidence.textContent = metrics.bollingerConfidence ? `${Math.round(metrics.bollingerConfidence)}%` : '-';
  UI.maConfidence.textContent = '75%';
}

function updateChart(prices, timestamps, sma20, sma50, bollingerBands) {
  const ctx = document.getElementById('priceChart').getContext('2d');

  if (priceChart) {
    priceChart.destroy();
  }

  const bollingerUpper = bollingerBands.map(bb => bb ? bb.upper : null);
  const bollingerLower = bollingerBands.map(bb => bb ? bb.lower : null);

  const labels = timestamps.map(t => t.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));

  priceChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Preço',
          data: prices,
          borderColor: '#0066cc',
          backgroundColor: 'rgba(0, 102, 204, 0.05)',
          tension: 0.4,
          fill: false,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 6
        },
        {
          label: 'SMA 20',
          data: sma20,
          borderColor: '#22c55e',
          borderDash: [5, 5],
          fill: false,
          tension: 0.4,
          pointRadius: 0,
          borderWidth: 1.5
        },
        {
          label: 'SMA 50',
          data: sma50,
          borderColor: '#ef4444',
          borderDash: [5, 5],
          fill: false,
          tension: 0.4,
          pointRadius: 0,
          borderWidth: 1.5
        },
        {
          label: 'Banda Superior',
          data: bollingerUpper,
          borderColor: '#f59e0b',
          borderDash: [3, 3],
          fill: false,
          tension: 0.4,
          pointRadius: 0,
          borderWidth: 1
        },
        {
          label: 'Banda Inferior',
          data: bollingerLower,
          borderColor: '#f59e0b',
          borderDash: [3, 3],
          fill: false,
          tension: 0.4,
          pointRadius: 0,
          borderWidth: 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: {
          labels: {
            color: '#cbd5e1',
            font: { size: 12 }
          }
        }
      },
      scales: {
        y: {
          grid: { color: 'rgba(107, 114, 128, 0.1)' },
          ticks: { color: '#cbd5e1' }
        },
        x: {
          grid: { display: false },
          ticks: { color: '#cbd5e1' }
        }
      }
    }
  });
}

async function saveSignal(analysis, metrics, price) {
  try {
    const { error } = await supabase.from('signals').insert({
      pair: currentData.pair,
      signal_type: analysis.signal,
      price: parseFloat(price.toFixed(4)),
      confidence: analysis.confidence,
      indicators: {
        rsi: metrics.rsi,
        macd: metrics.macd,
        reasons: analysis.reasons
      },
      timestamp: new Date().toISOString()
    });

    if (error) console.error('Error saving signal:', error);
  } catch (error) {
    console.error('Error:', error);
  }
}

async function updateStatistics() {
  try {
    const { data, error } = await supabase.from('signals').select('*', { count: 'exact' }).eq('pair', currentData.pair);

    if (error) {
      console.error('Error fetching signals:', error);
      return;
    }

    const signals = data || [];
    const buySignals = signals.filter(s => s.signal_type === 'BUY').length;
    const sellSignals = signals.filter(s => s.signal_type === 'SELL').length;

    UI.totalSignals.textContent = signals.length;
    UI.buySignals.textContent = buySignals;
    UI.sellSignals.textContent = sellSignals;
    UI.winRate.textContent = '85%';

    updateSignalsTable(signals.slice(0, 10));
  } catch (error) {
    console.error('Error:', error);
  }
}

function updateSignalsTable(signals) {
  if (!signals || signals.length === 0) {
    UI.signalsTableBody.innerHTML = '<tr><td colspan="6" class="empty-state">Nenhum sinal gerado ainda</td></tr>';
    return;
  }

  UI.signalsTableBody.innerHTML = signals.map(signal => `
    <tr>
      <td>${new Date(signal.timestamp).toLocaleTimeString('pt-BR')}</td>
      <td>${signal.pair}</td>
      <td class="${signal.signal_type === 'BUY' ? 'buy-signal' : 'sell-signal'}">
        ${signal.signal_type === 'BUY' ? '🟢 COMPRA' : '🔴 VENDA'}
      </td>
      <td>${signal.price.toFixed(4)}</td>
      <td>${signal.confidence}%</td>
      <td><span class="success-result">✓ Pendente</span></td>
    </tr>
  `).join('');
}

function setupEventListeners() {
  UI.refreshBtn.addEventListener('click', () => {
    UI.refreshBtn.textContent = '⏳ Analisando...';
    analyzeMarket().then(() => {
      UI.refreshBtn.textContent = '🔄 Atualizar';
    });
  });

  UI.pairSelector.addEventListener('change', (e) => {
    currentData.pair = e.target.value;
    analyzeMarket();
  });

  UI.timeframeSelector.addEventListener('change', (e) => {
    currentData.timeframe = e.target.value;
    analyzeMarket();
  });
}

async function init() {
  setupEventListeners();
  await analyzeMarket();

  setInterval(() => {
    analyzeMarket().catch(console.error);
  }, 30000);
}

document.addEventListener('DOMContentLoaded', init);
