/*
  # Create Binary Options Trading Signals Tables

  1. New Tables
    - `signals` - Store generated buy/sell signals
      - `id` (uuid, primary key)
      - `pair` (text) - Currency pair (EUR/USD, etc)
      - `signal_type` (text) - 'BUY' or 'SELL'
      - `price` (numeric) - Price when signal was generated
      - `confidence` (numeric) - Confidence percentage
      - `indicators` (jsonb) - JSON data with RSI, MACD, Bollinger values
      - `timestamp` (timestamptz) - When signal was generated
      - `created_at` (timestamptz)
    
    - `signal_results` - Track if signals were correct
      - `id` (uuid, primary key)
      - `signal_id` (uuid, foreign key)
      - `entry_price` (numeric)
      - `exit_price` (numeric)
      - `profit_loss` (numeric)
      - `was_correct` (boolean)
      - `closed_at` (timestamptz)
      - `created_at` (timestamptz)

    - `trading_alerts` - Alert configuration and history
      - `id` (uuid, primary key)
      - `pair` (text)
      - `alert_type` (text) - Type of alert
      - `threshold` (numeric)
      - `is_active` (boolean)
      - `created_at` (timestamptz)
      - `triggered_at` (timestamptz)

    - `market_data_cache` - Cache market data for analysis
      - `id` (uuid, primary key)
      - `pair` (text)
      - `timeframe` (text)
      - `prices` (jsonb)
      - `last_updated` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for public read access to signals
    - Add policies for system functions to write data

  3. Indexes
    - Index on pair and timestamp for fast queries
    - Index on signal_type for filtering
*/

CREATE TABLE IF NOT EXISTS signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pair text NOT NULL,
  signal_type text NOT NULL CHECK (signal_type IN ('BUY', 'SELL')),
  price numeric NOT NULL,
  confidence numeric NOT NULL CHECK (confidence >= 0 AND confidence <= 100),
  indicators jsonb NOT NULL DEFAULT '{}'::jsonb,
  timestamp timestamptz NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS signal_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  signal_id uuid NOT NULL REFERENCES signals(id) ON DELETE CASCADE,
  entry_price numeric NOT NULL,
  exit_price numeric,
  profit_loss numeric,
  was_correct boolean,
  closed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trading_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pair text NOT NULL,
  alert_type text NOT NULL,
  threshold numeric NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  triggered_at timestamptz
);

CREATE TABLE IF NOT EXISTS market_data_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pair text NOT NULL UNIQUE,
  timeframe text NOT NULL,
  prices jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_updated timestamptz DEFAULT now()
);

ALTER TABLE signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE signal_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE trading_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_data_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read signals"
  ON signals FOR SELECT
  USING (true);

CREATE POLICY "System can insert signals"
  ON signals FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can read signal results"
  ON signal_results FOR SELECT
  USING (true);

CREATE POLICY "System can insert signal results"
  ON signal_results FOR INSERT
  WITH CHECK (true);

CREATE POLICY "System can update signal results"
  ON signal_results FOR UPDATE
  WITH CHECK (true);

CREATE POLICY "Anyone can read alerts"
  ON trading_alerts FOR SELECT
  USING (true);

CREATE POLICY "System can manage alerts"
  ON trading_alerts FOR INSERT
  WITH CHECK (true);

CREATE POLICY "System can update alerts"
  ON trading_alerts FOR UPDATE
  WITH CHECK (true);

CREATE POLICY "System can read market data"
  ON market_data_cache FOR SELECT
  USING (true);

CREATE POLICY "System can manage market data"
  ON market_data_cache FOR INSERT
  WITH CHECK (true);

CREATE POLICY "System can update market data"
  ON market_data_cache FOR UPDATE
  WITH CHECK (true);

CREATE INDEX idx_signals_pair_timestamp ON signals(pair, timestamp DESC);
CREATE INDEX idx_signals_type ON signals(signal_type);
CREATE INDEX idx_signal_results_signal_id ON signal_results(signal_id);
CREATE INDEX idx_alerts_pair ON trading_alerts(pair);
CREATE INDEX idx_market_data_pair ON market_data_cache(pair);
