'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { OptionQuote, GammaSurface } from '../types';
import { calculateGammaExposure, generateTradingSignals, GammaExposureData, TradingSignal } from '../lib/gammaAnalytics';
import GammaExposureChart from './GammaExposureChart';
import Enhanced3DSurface from './Enhanced3DSurface';
import GammaTimeSeriesChart from './GammaTimeSeriesChart';

interface TradingDashboardProps {
  options: OptionQuote[];
  gammaSurface: GammaSurface;
  spotPrice: number;
  symbol: string;
}

// Mock time series data for demonstration
const generateMockTimeSeriesData = (currentPrice: number, days: number = 30) => {
  const data = [];
  const now = new Date();
  
  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    
    // Generate realistic price movement
    const priceVariation = (Math.random() - 0.5) * currentPrice * 0.02;
    const price = currentPrice + priceVariation * (i / days);
    
    // Generate gamma data correlated with price
    const totalGamma = Math.sin(i * 0.2) * 50000 + Math.random() * 20000;
    const zeroGammaLevel = price * (0.98 + Math.random() * 0.04);
    const gammaFlipLevel = price * (0.96 + Math.random() * 0.08);
    
    data.push({
      timestamp: date.toISOString(),
      price: price,
      totalGamma: totalGamma,
      zeroGammaLevel: zeroGammaLevel,
      gammaFlipLevel: gammaFlipLevel,
      volume: Math.floor(Math.random() * 10000000) + 5000000,
      impliedVolatility: 0.15 + Math.random() * 0.25,
    });
  }
  
  return data;
};

export default function TradingDashboard({ 
  options, 
  gammaSurface, 
  spotPrice, 
  symbol 
}: TradingDashboardProps) {
  const [activeTab, setActiveTab] = useState<'exposure' | '3d' | 'timeseries' | 'signals'>('exposure');
  const [timeframe, setTimeframe] = useState<'1D' | '5D' | '1M' | '3M'>('1M');
  const [isLive, setIsLive] = useState(false);

  // Calculate gamma exposure analytics
  const gammaData: GammaExposureData = useMemo(() => {
    console.log('🔄 Calculating gamma exposure analytics...');
    return calculateGammaExposure(options, spotPrice);
  }, [options, spotPrice]);

  // Generate trading signals
  const tradingSignals: TradingSignal[] = useMemo(() => {
    console.log('🎯 Generating trading signals...');
    return generateTradingSignals(gammaData, spotPrice);
  }, [gammaData, spotPrice]);

  // Mock time series data
  const timeSeriesData = useMemo(() => {
    const days = timeframe === '1D' ? 1 : timeframe === '5D' ? 5 : timeframe === '1M' ? 30 : 90;
    return generateMockTimeSeriesData(spotPrice, days);
  }, [spotPrice, timeframe]);

  // Auto-refresh simulation
  useEffect(() => {
    if (!isLive) return;
    
    const interval = setInterval(() => {
      console.log('🔄 Live data refresh simulation...');
      // In a real implementation, this would fetch fresh data
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [isLive]);

  const tabs = [
    { id: 'exposure', label: 'Gamma Exposure', icon: '📊' },
    { id: '3d', label: '3D Surface', icon: '🌊' },
    { id: 'timeseries', label: 'Time Series', icon: '📈' },
    { id: 'signals', label: 'Trading Signals', icon: '🎯' },
  ];

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <h1 className="text-2xl font-bold text-white">
              🚀 Gamma Surface Trading Analytics
            </h1>
            <div className="flex items-center space-x-2">
              <div className={`w-2 h-2 rounded-full ${isLive ? 'bg-green-500' : 'bg-gray-500'}`}></div>
              <span className="text-sm text-gray-400">
                {isLive ? 'Live' : 'Static'} Data
              </span>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setIsLive(!isLive)}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                isLive 
                  ? 'bg-green-600 hover:bg-green-700 text-white' 
                  : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
              }`}
            >
              {isLive ? '⏸️ Pause' : '▶️ Go Live'}
            </button>
            
            <select
              value={timeframe}
              onChange={(e) => setTimeframe(e.target.value as any)}
              className="bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white"
            >
              <option value="1D">1 Day</option>
              <option value="5D">5 Days</option>
              <option value="1M">1 Month</option>
              <option value="3M">3 Months</option>
            </select>
          </div>
        </div>

        {/* Key Metrics Bar */}
        <div className="mt-4 grid grid-cols-2 md:grid-cols-6 gap-4">
          <div className="bg-gray-800 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-yellow-400">${spotPrice.toFixed(2)}</div>
            <div className="text-xs text-gray-400">Current Price</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-blue-400">${gammaData.zeroGammaLevel.toFixed(2)}</div>
            <div className="text-xs text-gray-400">Zero Gamma</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-purple-400">{gammaData.totalGammaExposure.toFixed(0)}</div>
            <div className="text-xs text-gray-400">Total Gamma</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-green-400">${gammaData.maxGammaStrike.toFixed(0)}</div>
            <div className="text-xs text-gray-400">Max Gamma</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-red-400">{gammaData.supplyDemandZones.length}</div>
            <div className="text-xs text-gray-400">S/D Zones</div>
          </div>
          <div className="bg-gray-800 rounded-lg p-3 text-center">
            <div className="text-lg font-bold text-orange-400">{options.length}</div>
            <div className="text-xs text-gray-400">Options</div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-gray-900 border-b border-gray-800">
        <div className="flex space-x-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center space-x-2 px-6 py-4 font-medium transition-colors border-b-2 ${
                activeTab === tab.id
                  ? 'border-purple-500 bg-gray-800 text-white'
                  : 'border-transparent text-gray-400 hover:text-white hover:bg-gray-800'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="p-6">
        {activeTab === 'exposure' && (
          <div className="space-y-6">
            <GammaExposureChart
              gammaData={gammaData}
              spotPrice={spotPrice}
              signals={tradingSignals}
              symbol={symbol}
            />
            
            {/* Supply/Demand Zones */}
            <div className="bg-gray-900 rounded-lg p-4">
              <h3 className="text-lg font-semibold text-white mb-4">🎯 Key Supply & Demand Zones</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {gammaData.supplyDemandZones.slice(0, 6).map((zone, index) => (
                  <div
                    key={index}
                    className={`p-4 rounded-lg border ${
                      zone.type === 'supply'
                        ? 'bg-red-900/20 border-red-500/30'
                        : 'bg-green-900/20 border-green-500/30'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className={`font-semibold ${
                        zone.type === 'supply' ? 'text-red-400' : 'text-green-400'
                      }`}>
                        {zone.type === 'supply' ? '🔴 RESISTANCE' : '🟢 SUPPORT'}
                      </span>
                      <span className="text-sm text-gray-400">
                        {Math.round(zone.strength * 100)}%
                      </span>
                    </div>
                    <div className="text-lg font-bold text-white mb-1">
                      ${zone.strike.toFixed(2)}
                    </div>
                    <div className="text-xs text-gray-400 mb-2">
                      {((zone.strike - spotPrice) / spotPrice * 100).toFixed(1)}% from current
                    </div>
                    <div className="text-xs text-gray-300">
                      {zone.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === '3d' && (
          <div className="space-y-6">
            <Enhanced3DSurface
              gammaSurface={gammaSurface}
              gammaData={gammaData}
              spotPrice={spotPrice}
              symbol={symbol}
              showGrid={true}
              showLabels={true}
              colorScheme="professional"
            />
            
            {/* 3D Controls and Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-gray-900 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-white mb-4">🎮 3D Controls</h3>
                <div className="space-y-3 text-sm text-gray-300">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-gray-700 rounded flex items-center justify-center">🖱️</div>
                    <div>
                      <div className="font-medium">Mouse Drag</div>
                      <div className="text-gray-400">Rotate the surface</div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-gray-700 rounded flex items-center justify-center">🔍</div>
                    <div>
                      <div className="font-medium">Mouse Wheel</div>
                      <div className="text-gray-400">Zoom in/out</div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-gray-700 rounded flex items-center justify-center">📊</div>
                    <div>
                      <div className="font-medium">Color Coding</div>
                      <div className="text-gray-400">Red = High +Gamma, Blue = High -Gamma</div>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="bg-gray-900 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-white mb-4">📈 Surface Analysis</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Data Points:</span>
                    <span className="text-white font-medium">{gammaSurface.points.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Strike Range:</span>
                    <span className="text-white font-medium">
                      ${Math.min(...gammaSurface.points.map(p => p.strike)).toFixed(0)} - 
                      ${Math.max(...gammaSurface.points.map(p => p.strike)).toFixed(0)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Max Gamma:</span>
                    <span className="text-green-400 font-medium">
                      {Math.max(...gammaSurface.points.map(p => p.gamma)).toFixed(4)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Min Gamma:</span>
                    <span className="text-red-400 font-medium">
                      {Math.min(...gammaSurface.points.map(p => p.gamma)).toFixed(4)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'timeseries' && (
          <div className="space-y-6">
            <GammaTimeSeriesChart
              data={timeSeriesData}
              symbol={symbol}
              currentPrice={spotPrice}
              timeframe={timeframe}
            />
          </div>
        )}

        {activeTab === 'signals' && (
          <div className="space-y-6">
            <div className="bg-gray-900 rounded-lg p-6">
              <h3 className="text-xl font-semibold text-white mb-6">🎯 Live Trading Signals</h3>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {tradingSignals.map((signal, index) => (
                  <div
                    key={index}
                    className={`p-6 rounded-lg border-2 ${
                      signal.type === 'bullish'
                        ? 'bg-green-900/20 border-green-500/50'
                        : signal.type === 'bearish'
                        ? 'bg-red-900/20 border-red-500/50'
                        : 'bg-yellow-900/20 border-yellow-500/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-3">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl ${
                          signal.type === 'bullish' ? 'bg-green-600' :
                          signal.type === 'bearish' ? 'bg-red-600' : 'bg-yellow-600'
                        }`}>
                          {signal.type === 'bullish' ? '📈' : signal.type === 'bearish' ? '📉' : '⚖️'}
                        </div>
                        <div>
                          <div className={`text-lg font-bold ${
                            signal.type === 'bullish' ? 'text-green-400' :
                            signal.type === 'bearish' ? 'text-red-400' : 'text-yellow-400'
                          }`}>
                            {signal.type.toUpperCase()} SIGNAL
                          </div>
                          <div className="text-sm text-gray-400">
                            Confidence: {Math.round(signal.confidence * 100)}%
                          </div>
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <div className="text-sm text-gray-400">Strength</div>
                        <div className="text-lg font-bold text-white">
                          {Math.round(signal.strength * 100)}%
                        </div>
                      </div>
                    </div>
                    
                    <div className="mb-4">
                      <div className="text-sm text-gray-400 mb-2">Analysis:</div>
                      <div className="text-white">{signal.reason}</div>
                    </div>
                    
                    {signal.targetLevels.length > 0 && (
                      <div className="mb-4">
                        <div className="text-sm text-gray-400 mb-2">Target Levels:</div>
                        <div className="flex flex-wrap gap-2">
                          {signal.targetLevels.map((target, i) => (
                            <span key={i} className="px-3 py-1 bg-gray-700 rounded-full text-sm text-white">
                              ${target.toFixed(2)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {signal.stopLoss && (
                      <div>
                        <div className="text-sm text-gray-400 mb-1">Stop Loss:</div>
                        <div className="text-red-400 font-medium">${signal.stopLoss.toFixed(2)}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            
            {/* Market Context */}
            <div className="bg-gray-900 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-white mb-4">📊 Market Context</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <div className="text-2xl mb-2">
                    {spotPrice > gammaData.zeroGammaLevel ? '🟢' : '🔴'}
                  </div>
                  <div className="text-sm text-gray-400 mb-1">Position vs Zero Gamma</div>
                  <div className="text-white font-medium">
                    {spotPrice > gammaData.zeroGammaLevel ? 'Above' : 'Below'} Zero Gamma
                  </div>
                  <div className="text-xs text-gray-500">
                    {Math.abs((spotPrice - gammaData.zeroGammaLevel) / spotPrice * 100).toFixed(1)}% away
                  </div>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl mb-2">
                    {gammaData.totalGammaExposure > 0 ? '📈' : '📉'}
                  </div>
                  <div className="text-sm text-gray-400 mb-1">Market Maker Position</div>
                  <div className="text-white font-medium">
                    {gammaData.totalGammaExposure > 0 ? 'Long Gamma' : 'Short Gamma'}
                  </div>
                  <div className="text-xs text-gray-500">
                    {gammaData.totalGammaExposure > 0 ? 'Supportive' : 'Resistive'}
                  </div>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl mb-2">⚡</div>
                  <div className="text-sm text-gray-400 mb-1">Expected Volatility</div>
                  <div className="text-white font-medium">
                    {Math.abs(spotPrice - gammaData.zeroGammaLevel) < spotPrice * 0.02 ? 'High' : 'Moderate'}
                  </div>
                  <div className="text-xs text-gray-500">
                    Near zero gamma = higher vol
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
