
/**
 * Control panel for gamma surface visualization
 */

'use client';

import { useState } from 'react';
import { ControlPanelProps } from '@/types';

export function ControlPanel({
  symbol,
  onSymbolChange,
  refreshInterval,
  onRefreshIntervalChange,
  isLoading,
  lastUpdate,
  errorMessage,
}: ControlPanelProps) {
  const [inputSymbol, setInputSymbol] = useState(symbol);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputSymbol.trim()) {
      onSymbolChange(inputSymbol.trim().toUpperCase());
    }
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="bg-white shadow-lg rounded-lg p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-900">Gamma Surface Control</h2>
        <div className="flex items-center space-x-2">
          <div 
            className={`w-3 h-3 rounded-full ${
              isLoading ? 'bg-yellow-500 animate-pulse' : 
              errorMessage ? 'bg-red-500' : 'bg-green-500'
            }`}
          />
          <span className="text-sm text-gray-600">
            {isLoading ? 'Loading...' : errorMessage ? 'Error' : 'Connected'}
          </span>
        </div>
      </div>

      {/* Symbol Input */}
      <form onSubmit={handleSubmit} className="space-y-2">
        <label htmlFor="symbol" className="block text-sm font-medium text-gray-700">
          Stock Symbol
        </label>
        <div className="flex space-x-2">
          <input
            id="symbol"
            type="text"
            value={inputSymbol}
            onChange={(e) => setInputSymbol(e.target.value)}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="e.g., SPY, AAPL"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={isLoading || !inputSymbol.trim()}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Load
          </button>
        </div>
      </form>

      {/* Refresh Interval */}
      <div className="space-y-2">
        <label htmlFor="refresh" className="block text-sm font-medium text-gray-700">
          Refresh Interval: {Math.round(refreshInterval / 1000)}s
        </label>
        <input
          id="refresh"
          type="range"
          min="10000"
          max="300000"
          step="10000"
          value={refreshInterval}
          onChange={(e) => onRefreshIntervalChange(Number(e.target.value))}
          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
          disabled={isLoading}
        />
        <div className="flex justify-between text-xs text-gray-500">
          <span>10s</span>
          <span>5min</span>
        </div>
      </div>

      {/* Status Information */}
      <div className="border-t pt-4 space-y-2">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-600">Current Symbol:</span>
            <span className="ml-2 font-medium">{symbol}</span>
          </div>
          {lastUpdate && (
            <div>
              <span className="text-gray-600">Last Update:</span>
              <span className="ml-2 font-medium">{formatTime(lastUpdate)}</span>
            </div>
          )}
        </div>

        {errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error</h3>
                <div className="mt-2 text-sm text-red-700">{errorMessage}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="border-t pt-4">
        <h3 className="text-sm font-medium text-gray-900 mb-2">3D Controls</h3>
        <div className="text-xs text-gray-600 space-y-1">
          <div>• <strong>Mouse drag:</strong> Rotate view</div>
          <div>• <strong>Mouse wheel:</strong> Zoom in/out</div>
          <div>• <strong>Right click + drag:</strong> Pan view</div>
        </div>
      </div>
    </div>
  );
}
