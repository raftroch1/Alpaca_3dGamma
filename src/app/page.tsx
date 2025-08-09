'use client';

import { useState, useEffect } from 'react';
import TradingDashboard from '../components/TradingDashboard';
import { GammaSurface, OptionQuote } from '../types';

interface GammaSurfaceResponse {
  options: OptionQuote[];
  gammaSurface: GammaSurface;
  spotPrice: number;
}

export default function Home() {
  const [gammaSurface, setGammaSurface] = useState<GammaSurface | null>(null);
  const [options, setOptions] = useState<OptionQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [symbol, setSymbol] = useState('SPY');
  const [spotPrice, setSpotPrice] = useState(0);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        console.log(`🚀 Loading gamma surface for ${symbol}...`);
        
        const response = await fetch(`/api/gamma-surface?symbol=${symbol}`);
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || `HTTP ${response.status}`);
        }
        
        const result: GammaSurfaceResponse = await response.json();
        console.log(`✅ Loaded ${result.options.length} options and ${result.gammaSurface.points.length} surface points`);
        
        setOptions(result.options);
        setGammaSurface(result.gammaSurface);
        setSpotPrice(result.spotPrice);
      } catch (err) {
        console.error('❌ Error loading gamma surface:', err);
        setLoadError(err instanceof Error ? err.message : 'Failed to load gamma surface');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [symbol]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold text-white mb-2">🔬 Analyzing Gamma Exposure</h2>
          <p className="text-gray-400 mb-2">Fetching real-time options data from Alpaca Markets...</p>
          <div className="text-sm text-gray-500">
            <div>📊 Processing options chain</div>
            <div>🎯 Filtering for 0-DTE contracts</div>
            <div>🔍 Calculating gamma surface</div>
            <div>📈 Generating trading signals</div>
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="text-6xl mb-4">⚠️</div>
          <h2 className="text-xl font-semibold text-white mb-2">Error Loading Data</h2>
          <p className="text-gray-400 mb-4">{loadError}</p>
          <div className="space-y-2 mb-4 text-sm text-gray-500">
            <div>• Check Alpaca API credentials</div>
            <div>• Verify market hours (9:30 AM - 4:00 PM ET)</div>
            <div>• Ensure options trading permissions</div>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-2 rounded-lg transition-colors mr-4"
          >
            🔄 Retry
          </button>
          <button
            onClick={() => setSymbol(symbol === 'SPY' ? 'QQQ' : 'SPY')}
            className="bg-gray-700 hover:bg-gray-600 text-white px-6 py-2 rounded-lg transition-colors"
          >
            📊 Try {symbol === 'SPY' ? 'QQQ' : 'SPY'}
          </button>
        </div>
      </div>
    );
  }

  if (!gammaSurface) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4">📊</div>
          <h2 className="text-xl font-semibold text-white mb-2">No Data Available</h2>
          <p className="text-gray-400">Unable to generate gamma surface</p>
        </div>
      </div>
    );
  }

  return (
    <TradingDashboard
      options={options}
      gammaSurface={gammaSurface}
      spotPrice={spotPrice}
      symbol={symbol}
    />
  );
}
