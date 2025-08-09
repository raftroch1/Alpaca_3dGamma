
/**
 * Main application page
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import useSWR from 'swr';
import { Scene } from '@/components/Scene';
import { ControlPanel } from '@/components/ControlPanel';
import { GammaSurface } from '@/types';
import { config } from '@/config';

const fetcher = async (url: string): Promise<GammaSurface> => {
  const response = await fetch(url);
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
  }
  
  return response.json();
};

export default function HomePage() {
  const [symbol, setSymbol] = useState(config.app.defaultSymbol);
  const [refreshInterval, setRefreshInterval] = useState(config.app.refreshInterval);
  const [errorMessage, setErrorMessage] = useState<string>();

  // SWR for data fetching with auto-refresh
  const { data: gammaSurface, error, isLoading, mutate } = useSWR<GammaSurface>(
    `/api/surface?symbol=${symbol}`,
    fetcher,
    {
      refreshInterval,
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      shouldRetryOnError: true,
      errorRetryCount: 3,
      errorRetryInterval: 5000,
      onError: (error) => {
        console.error('Data fetch error:', error);
        setErrorMessage(error.message);
      },
      onSuccess: () => {
        setErrorMessage(undefined);
      },
    }
  );

  const handleSymbolChange = useCallback((newSymbol: string) => {
    setSymbol(newSymbol);
    setErrorMessage(undefined);
    // Force immediate refetch
    mutate();
  }, [mutate]);

  const handleRefreshIntervalChange = useCallback((newInterval: number) => {
    setRefreshInterval(newInterval);
  }, []);

  // Health check on mount
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const response = await fetch('/api/surface', { method: 'POST' });
        if (!response.ok) {
          const data = await response.json();
          setErrorMessage(`Health check failed: ${data.error || 'Unknown error'}`);
        }
      } catch (error) {
        setErrorMessage(`Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    };

    checkHealth();
  }, []);

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-gray-900">
                3D Gamma Exposure Chart
              </h1>
            </div>
            <div className="text-sm text-gray-500">
              Powered by Alpaca Markets API
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Control Panel */}
          <div className="lg:col-span-1">
            <ControlPanel
              symbol={symbol}
              onSymbolChange={handleSymbolChange}
              refreshInterval={refreshInterval}
              onRefreshIntervalChange={handleRefreshIntervalChange}
              isLoading={isLoading}
              lastUpdate={gammaSurface?.metadata.timestamp}
              errorMessage={errorMessage || error?.message}
            />
          </div>

          {/* 3D Scene */}
          <div className="lg:col-span-3">
            <div 
              className="bg-white rounded-lg shadow-lg overflow-hidden" 
              style={{ height: '600px' }}
            >
              <Scene 
                gammaSurface={gammaSurface || null}
                isLoading={isLoading}
              />
            </div>

            {/* Surface Statistics */}
            {gammaSurface && (
              <div className="mt-4 bg-white rounded-lg shadow p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Surface Statistics</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div className="bg-gray-50 p-3 rounded">
                    <div className="font-medium text-gray-600">Strike Range</div>
                    <div className="text-lg font-bold">
                      ${gammaSurface.metadata.minStrike} - ${gammaSurface.metadata.maxStrike}
                    </div>
                  </div>
                  <div className="bg-gray-50 p-3 rounded">
                    <div className="font-medium text-gray-600">DTE Range</div>
                    <div className="text-lg font-bold">
                      {gammaSurface.metadata.minDTE} - {gammaSurface.metadata.maxDTE} days
                    </div>
                  </div>
                  <div className="bg-gray-50 p-3 rounded">
                    <div className="font-medium text-gray-600">Total Points</div>
                    <div className="text-lg font-bold">
                      {gammaSurface.metadata.totalPoints.toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-gray-50 p-3 rounded">
                    <div className="font-medium text-gray-600">Spot Price</div>
                    <div className="text-lg font-bold">
                      ${gammaSurface.metadata.spotPrice.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="text-center text-sm text-gray-500">
            <p>
              This application is for educational purposes only. Not for live trading.
            </p>
            <p className="mt-2">
              Built with Next.js, Three.js, and React Three Fiber
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
