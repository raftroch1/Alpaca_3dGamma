'use client';

import React, { useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  TimeScale,
  ChartOptions,
} from 'chart.js';
import 'chartjs-adapter-date-fns';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  TimeScale
);

interface GammaTimeSeriesData {
  timestamp: string;
  price: number;
  totalGamma: number;
  zeroGammaLevel: number;
  gammaFlipLevel: number;
  volume: number;
  impliedVolatility: number;
}

interface GammaTimeSeriesChartProps {
  data: GammaTimeSeriesData[];
  symbol: string;
  currentPrice: number;
  timeframe: '1D' | '5D' | '1M' | '3M';
}

export default function GammaTimeSeriesChart({ 
  data, 
  symbol, 
  currentPrice, 
  timeframe 
}: GammaTimeSeriesChartProps) {
  
  const chartData = useMemo(() => {
    const timestamps = data.map(d => d.timestamp);
    
    return {
      labels: timestamps,
      datasets: [
        {
          label: 'Price',
          data: data.map(d => d.price),
          borderColor: 'rgba(255, 193, 7, 1)',
          backgroundColor: 'rgba(255, 193, 7, 0.1)',
          borderWidth: 2,
          fill: false,
          tension: 0.1,
          yAxisID: 'y1',
          pointRadius: 0,
          pointHoverRadius: 4,
        },
        {
          label: 'Total Gamma',
          data: data.map(d => d.totalGamma),
          borderColor: 'rgba(147, 51, 234, 1)',
          backgroundColor: 'rgba(147, 51, 234, 0.2)',
          borderWidth: 1,
          fill: true,
          tension: 0.2,
          yAxisID: 'y',
          pointRadius: 0,
          pointHoverRadius: 3,
        },
        {
          label: 'Zero Gamma Level',
          data: data.map(d => d.zeroGammaLevel),
          borderColor: 'rgba(59, 130, 246, 1)',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          borderWidth: 1,
          borderDash: [5, 5],
          fill: false,
          tension: 0.1,
          yAxisID: 'y1',
          pointRadius: 0,
          pointHoverRadius: 3,
        },
        {
          label: 'Gamma Flip Level',
          data: data.map(d => d.gammaFlipLevel),
          borderColor: 'rgba(16, 185, 129, 1)',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          borderWidth: 1,
          borderDash: [3, 3],
          fill: false,
          tension: 0.1,
          yAxisID: 'y1',
          pointRadius: 0,
          pointHoverRadius: 3,
        },
      ],
    };
  }, [data]);

  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index' as const,
      intersect: false,
    },
    plugins: {
      title: {
        display: true,
        text: `Daily Gamma Exposure (GEX) - ${symbol}`,
        font: {
          size: 16,
          weight: 'bold',
        },
        color: '#ffffff',
      },
      subtitle: {
        display: true,
        text: `Powered by Alpaca Markets API`,
        color: '#6b7280',
        font: {
          size: 12,
        },
      },
      legend: {
        position: 'top' as const,
        labels: {
          color: '#ffffff',
          font: {
            size: 11,
          },
          usePointStyle: true,
          pointStyle: 'line',
        },
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: '#ffffff',
        bodyColor: '#ffffff',
        borderColor: 'rgba(147, 51, 234, 1)',
        borderWidth: 1,
        callbacks: {
          title: function(tooltipItems) {
            const date = new Date(tooltipItems[0].label);
            return date.toLocaleDateString('en-US', {
              weekday: 'short',
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            });
          },
          label: function(context) {
            const label = context.dataset.label || '';
            const value = context.parsed.y;
            
            if (label === 'Price' || label.includes('Level')) {
              return `${label}: $${value.toFixed(2)}`;
            } else if (label === 'Total Gamma') {
              return `${label}: ${value.toFixed(0)}`;
            }
            return `${label}: ${value}`;
          },
          afterBody: function(tooltipItems) {
            const index = tooltipItems[0].dataIndex;
            const dataPoint = data[index];
            return [
              `Volume: ${dataPoint.volume.toLocaleString()}`,
              `IV: ${(dataPoint.impliedVolatility * 100).toFixed(1)}%`
            ];
          }
        }
      },
    },
    scales: {
      x: {
        type: 'time',
        time: {
          displayFormats: {
            hour: 'HH:mm',
            day: 'MMM dd',
            week: 'MMM dd',
            month: 'MMM yyyy'
          },
          tooltipFormat: 'PPpp'
        },
        title: {
          display: true,
          text: 'Date',
          color: '#ffffff',
          font: {
            size: 12,
            weight: 'bold',
          },
        },
        ticks: {
          color: '#9ca3af',
          maxTicksLimit: 8,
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
          text: 'Gamma',
          color: '#a855f7',
          font: {
            size: 12,
            weight: 'bold',
          },
        },
        ticks: {
          color: '#a855f7',
          callback: function(value) {
            return typeof value === 'number' ? value.toFixed(0) : value;
          },
        },
        grid: {
          color: 'rgba(168, 85, 247, 0.1)',
        },
      },
      y1: {
        type: 'linear' as const,
        display: true,
        position: 'right' as const,
        title: {
          display: true,
          text: 'Price',
          color: '#fbbf24',
          font: {
            size: 12,
            weight: 'bold',
          },
        },
        ticks: {
          color: '#fbbf24',
          callback: function(value) {
            return typeof value === 'number' ? `$${value.toFixed(0)}` : value;
          },
        },
        grid: {
          drawOnChartArea: false,
        },
      },
    },
    elements: {
      point: {
        radius: 0,
        hoverRadius: 4,
      },
      line: {
        tension: 0.1,
      },
    },
  };

  // Calculate key statistics
  const stats = useMemo(() => {
    if (data.length === 0) return null;
    
    const latest = data[data.length - 1];
    const previous = data[data.length - 2] || latest;
    
    const priceChange = latest.price - previous.price;
    const priceChangePercent = (priceChange / previous.price) * 100;
    const gammaChange = latest.totalGamma - previous.totalGamma;
    
    return {
      currentPrice: latest.price,
      priceChange,
      priceChangePercent,
      currentGamma: latest.totalGamma,
      gammaChange,
      zeroGammaLevel: latest.zeroGammaLevel,
      gammaFlipLevel: latest.gammaFlipLevel,
    };
  }, [data]);

  return (
    <div className="w-full bg-gray-900 rounded-lg p-4">
      {/* Header with current stats */}
      {stats && (
        <div className="mb-4 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gray-800 rounded-lg p-3">
            <div className="flex items-center justify-between">
              <div className="text-2xl font-bold text-white">
                {symbol}
              </div>
              <div className="text-sm text-gray-400">{timeframe}</div>
            </div>
            <div className="text-lg font-semibold text-yellow-400">
              ${stats.currentPrice.toFixed(2)}
            </div>
            <div className={`text-sm ${
              stats.priceChange >= 0 ? 'text-green-400' : 'text-red-400'
            }`}>
              {stats.priceChange >= 0 ? '+' : ''}${stats.priceChange.toFixed(2)} 
              ({stats.priceChangePercent >= 0 ? '+' : ''}{stats.priceChangePercent.toFixed(2)}%)
            </div>
          </div>
          
          <div className="bg-gray-800 rounded-lg p-3">
            <div className="text-sm text-gray-400 mb-1">Total Gamma</div>
            <div className="text-lg font-bold text-purple-400">
              {stats.currentGamma.toFixed(0)}
            </div>
            <div className={`text-sm ${
              stats.gammaChange >= 0 ? 'text-green-400' : 'text-red-400'
            }`}>
              {stats.gammaChange >= 0 ? '+' : ''}{stats.gammaChange.toFixed(0)}
            </div>
          </div>
          
          <div className="bg-gray-800 rounded-lg p-3">
            <div className="text-sm text-gray-400 mb-1">Zero Gamma</div>
            <div className="text-lg font-bold text-blue-400">
              ${stats.zeroGammaLevel.toFixed(2)}
            </div>
            <div className="text-xs text-gray-500">
              {((stats.currentPrice - stats.zeroGammaLevel) / stats.currentPrice * 100).toFixed(1)}% away
            </div>
          </div>
          
          <div className="bg-gray-800 rounded-lg p-3">
            <div className="text-sm text-gray-400 mb-1">Gamma Flip</div>
            <div className="text-lg font-bold text-green-400">
              ${stats.gammaFlipLevel.toFixed(2)}
            </div>
            <div className="text-xs text-gray-500">
              {stats.currentPrice > stats.gammaFlipLevel ? 'Above' : 'Below'} flip
            </div>
          </div>
        </div>
      )}
      
      {/* Chart */}
      <div className="h-[500px] w-full">
        <Line data={chartData} options={options} />
      </div>
      
      {/* Analysis insights */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gray-800 rounded-lg p-4">
          <h4 className="text-white font-semibold mb-2">📊 Gamma Analysis</h4>
          <div className="space-y-2 text-sm text-gray-300">
            {stats && (
              <>
                <div>
                  Current price is {stats.currentPrice > stats.zeroGammaLevel ? 'above' : 'below'} zero gamma level
                </div>
                <div>
                  {stats.currentPrice > stats.gammaFlipLevel 
                    ? 'Market makers are long gamma (supportive of price)' 
                    : 'Market makers are short gamma (resistance to moves)'
                  }
                </div>
                <div>
                  Gamma exposure trend: {stats.gammaChange >= 0 ? 'Increasing' : 'Decreasing'}
                </div>
              </>
            )}
          </div>
        </div>
        
        <div className="bg-gray-800 rounded-lg p-4">
          <h4 className="text-white font-semibold mb-2">🎯 Trading Implications</h4>
          <div className="space-y-2 text-sm text-gray-300">
            {stats && (
              <>
                <div>
                  • Watch for {stats.currentPrice > stats.zeroGammaLevel ? 'support' : 'resistance'} at zero gamma
                </div>
                <div>
                  • Volatility likely {Math.abs(stats.currentPrice - stats.zeroGammaLevel) < stats.currentPrice * 0.02 ? 'high' : 'moderate'} near current levels
                </div>
                <div>
                  • Key level: ${Math.min(stats.zeroGammaLevel, stats.gammaFlipLevel).toFixed(2)} - ${Math.max(stats.zeroGammaLevel, stats.gammaFlipLevel).toFixed(2)}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
