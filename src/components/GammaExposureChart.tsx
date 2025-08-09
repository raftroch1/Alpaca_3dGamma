'use client';

import React, { useMemo } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ChartOptions,
} from 'chart.js';
import { GammaExposureData, TradingSignal } from '../lib/gammaAnalytics';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

interface GammaExposureChartProps {
  gammaData: GammaExposureData;
  spotPrice: number;
  signals: TradingSignal[];
  symbol: string;
}

export default function GammaExposureChart({ 
  gammaData, 
  spotPrice, 
  signals, 
  symbol 
}: GammaExposureChartProps) {
  
  const chartData = useMemo(() => {
    const strikes = gammaData.gammaByStrike.map(item => item.strike);
    const totalGamma = gammaData.gammaByStrike.map(item => item.totalGamma);
    const callGamma = gammaData.gammaByStrike.map(item => item.callGamma);
    const putGamma = gammaData.gammaByStrike.map(item => item.putGamma);

    return {
      labels: strikes.map(strike => `$${strike}`),
      datasets: [
        {
          type: 'bar' as const,
          label: 'Call Gamma',
          data: callGamma,
          backgroundColor: 'rgba(34, 197, 94, 0.7)',
          borderColor: 'rgba(34, 197, 94, 1)',
          borderWidth: 1,
          yAxisID: 'y',
        },
        {
          type: 'bar' as const,
          label: 'Put Gamma',
          data: putGamma,
          backgroundColor: 'rgba(239, 68, 68, 0.7)',
          borderColor: 'rgba(239, 68, 68, 1)',
          borderWidth: 1,
          yAxisID: 'y',
        },
        {
          type: 'line' as const,
          label: 'Net Gamma',
          data: totalGamma,
          borderColor: 'rgba(147, 51, 234, 1)',
          backgroundColor: 'rgba(147, 51, 234, 0.1)',
          borderWidth: 3,
          fill: true,
          tension: 0.4,
          yAxisID: 'y',
        },
      ],
    };
  }, [gammaData]);

  const options: ChartOptions<'bar' | 'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index' as const,
      intersect: false,
    },
    plugins: {
      title: {
        display: true,
        text: `${symbol} TOTAL GAMMA EXPOSURE`,
        font: {
          size: 16,
          weight: 'bold',
        },
        color: '#ffffff',
      },
      subtitle: {
        display: true,
        text: `Total Gamma: ${gammaData.totalGammaExposure.toFixed(0)} | Zero Gamma: $${gammaData.zeroGammaLevel.toFixed(2)}`,
        color: '#a1a1aa',
      },
      legend: {
        position: 'top' as const,
        labels: {
          color: '#ffffff',
          font: {
            size: 12,
          },
        },
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: '#ffffff',
        bodyColor: '#ffffff',
        borderColor: 'rgba(147, 51, 234, 1)',
        borderWidth: 1,
        callbacks: {
          label: function(context) {
            const label = context.dataset.label || '';
            const value = context.parsed.y;
            return `${label}: ${value.toFixed(0)}`;
          },
          afterBody: function(tooltipItems) {
            const index = tooltipItems[0].dataIndex;
            const strike = gammaData.gammaByStrike[index].strike;
            const distance = ((strike - spotPrice) / spotPrice * 100).toFixed(1);
            return [`Strike: $${strike}`, `Distance: ${distance}%`];
          }
        }
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: 'Strike Price',
          color: '#ffffff',
          font: {
            size: 14,
            weight: 'bold',
          },
        },
        ticks: {
          color: '#a1a1aa',
          maxTicksLimit: 15,
        },
        grid: {
          color: 'rgba(255, 255, 255, 0.1)',
        },
      },
      y: {
        type: 'linear' as const,
        display: true,
        position: 'left' as const,
        title: {
          display: true,
          text: 'Gamma Exposure',
          color: '#ffffff',
          font: {
            size: 14,
            weight: 'bold',
          },
        },
        ticks: {
          color: '#a1a1aa',
          callback: function(value) {
            return typeof value === 'number' ? value.toFixed(0) : value;
          },
        },
        grid: {
          color: 'rgba(255, 255, 255, 0.1)',
        },
      },
    },
    elements: {
      point: {
        radius: 0,
        hoverRadius: 6,
      },
    },
  };

  // Add annotations for key levels
  const annotations = useMemo(() => {
    const spotIndex = gammaData.gammaByStrike.findIndex(item => 
      Math.abs(item.strike - spotPrice) === Math.min(...gammaData.gammaByStrike.map(g => Math.abs(g.strike - spotPrice)))
    );
    
    return [
      // Current price line
      {
        type: 'line' as const,
        xMin: spotIndex,
        xMax: spotIndex,
        borderColor: 'rgba(255, 255, 0, 0.8)',
        borderWidth: 2,
        borderDash: [5, 5],
        label: {
          content: `Current: $${spotPrice.toFixed(2)}`,
          enabled: true,
          position: 'top' as const,
        },
      },
      // Zero gamma line
      {
        type: 'line' as const,
        yMin: 0,
        yMax: 0,
        borderColor: 'rgba(255, 255, 255, 0.6)',
        borderWidth: 1,
        borderDash: [3, 3],
        label: {
          content: 'Zero Gamma',
          enabled: true,
          position: 'start' as const,
        },
      },
    ];
  }, [gammaData, spotPrice]);

  return (
    <div className="w-full bg-gray-900 rounded-lg p-4">
      <div className="h-[600px] w-full">
        <Bar data={chartData} options={options} />
      </div>
      
      {/* Trading Signals Panel */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {signals.slice(0, 3).map((signal, index) => (
          <div
            key={index}
            className={`p-3 rounded-lg border ${
              signal.type === 'bullish' 
                ? 'bg-green-900/20 border-green-500/30' 
                : signal.type === 'bearish'
                ? 'bg-red-900/20 border-red-500/30'
                : 'bg-yellow-900/20 border-yellow-500/30'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className={`text-sm font-semibold ${
                signal.type === 'bullish' ? 'text-green-400' :
                signal.type === 'bearish' ? 'text-red-400' : 'text-yellow-400'
              }`}>
                {signal.type.toUpperCase()}
              </span>
              <span className="text-xs text-gray-400">
                {Math.round(signal.confidence * 100)}% confidence
              </span>
            </div>
            <p className="text-xs text-gray-300 mb-2">{signal.reason}</p>
            {signal.targetLevels.length > 0 && (
              <div className="text-xs text-gray-400">
                Target: ${signal.targetLevels[0].toFixed(2)}
              </div>
            )}
            {signal.stopLoss && (
              <div className="text-xs text-gray-400">
                Stop: ${signal.stopLoss.toFixed(2)}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Key Metrics */}
      <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
        <div className="bg-gray-800 rounded-lg p-3">
          <div className="text-lg font-bold text-white">
            {gammaData.totalGammaExposure.toFixed(0)}
          </div>
          <div className="text-xs text-gray-400">Total Gamma</div>
        </div>
        <div className="bg-gray-800 rounded-lg p-3">
          <div className="text-lg font-bold text-yellow-400">
            ${gammaData.zeroGammaLevel.toFixed(2)}
          </div>
          <div className="text-xs text-gray-400">Zero Gamma</div>
        </div>
        <div className="bg-gray-800 rounded-lg p-3">
          <div className="text-lg font-bold text-purple-400">
            ${gammaData.maxGammaStrike.toFixed(0)}
          </div>
          <div className="text-xs text-gray-400">Max Gamma</div>
        </div>
        <div className="bg-gray-800 rounded-lg p-3">
          <div className="text-lg font-bold text-blue-400">
            {gammaData.supplyDemandZones.length}
          </div>
          <div className="text-xs text-gray-400">S/D Zones</div>
        </div>
      </div>
    </div>
  );
}
