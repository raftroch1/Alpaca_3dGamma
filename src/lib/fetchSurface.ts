/**
 * High-level service for fetching and processing gamma surface data
 */

import { alpacaClient } from './alpacaClient';
import { calculateGammaBatch, calculateDaysToExpiry } from './greeks';
import { 
  OptionChain, 
  OptionQuote, 
  GammaSurface, 
  GammaSurfacePoint
} from '@/types';
import { config } from '@/config';

// Utility function to group array by key
function groupBy<T>(array: T[], key: keyof T): Record<string, T[]> {
  return array.reduce((groups, item) => {
    const groupKey = String(item[key]);
    if (!groups[groupKey]) {
      groups[groupKey] = [];
    }
    groups[groupKey].push(item);
    return groups;
  }, {} as Record<string, T[]>);
}

import { 
  MIN_VOLUME_THRESHOLD, 
  MIN_OPEN_INTEREST_THRESHOLD, 
  RISK_FREE_RATE
} from './constants';

/**
 * Transform Alpaca API response to our internal option quote format
 */
function transformAlpacaOption(alpacaOption: {
  symbol: string;
  underlying_symbol: string;
  type: 'call' | 'put';
  strike_price: number;
  expiration_date: string;
  last_quote?: {
    ask?: number;
    ask_size?: number;
    bid?: number;
    bid_size?: number;
    exchange?: number;
    last_updated?: string;
  };
  last_trade?: {
    price?: number;
    size?: number;
    exchange?: number;
    timestamp?: string;
  };
  greeks?: {
    delta?: number;
    gamma?: number;
    theta?: number;
    vega?: number;
    rho?: number;
  };
  implied_volatility?: number;
  open_interest?: number;
  volume?: number;
}): OptionQuote | null {
  try {
    // Use last quote or last trade for pricing
    const bid = alpacaOption.last_quote?.bid || 0;
    const ask = alpacaOption.last_quote?.ask || 0;
    const lastPrice = alpacaOption.last_trade?.price || (bid + ask) / 2 || 0;
    
    const quote: OptionQuote = {
      symbol: alpacaOption.symbol,
      underlying: alpacaOption.underlying_symbol,
      strike: alpacaOption.strike_price,
      expiration: alpacaOption.expiration_date,
      type: alpacaOption.type,
      bid,
      ask,
      last: lastPrice,
      volume: alpacaOption.volume || 0,
      openInterest: alpacaOption.open_interest || 0,
      impliedVolatility: alpacaOption.implied_volatility,
    };

    // Add Greeks if available
    if (alpacaOption.greeks) {
      quote.delta = alpacaOption.greeks.delta;
      quote.gamma = alpacaOption.greeks.gamma;
      quote.theta = alpacaOption.greeks.theta;
      quote.vega = alpacaOption.greeks.vega;
      quote.rho = alpacaOption.greeks.rho;
    }

    return quote;
  } catch (error) {
    console.error('Error transforming Alpaca option:', error);
    return null;
  }
}

/**
 * Filter options for 0-DTE trading - focus on closest expiring contracts
 */
function filterOptions(options: OptionQuote[]): OptionQuote[] {
  console.log(`🎯 Filtering ${options.length} options for 0-DTE trading...`);
  
  // First, find the closest expiration date (0-DTE or nearest)
  const dtes = options.map(option => calculateDaysToExpiry(option.expiration));
  const minDTE = Math.min(...dtes);
  const maxAllowedDTE = Math.max(2, minDTE + 1); // Allow 0-DTE + next day max
  
  console.log(`📅 Closest expiration: ${minDTE} DTE, filtering for ${minDTE}-${maxAllowedDTE} DTE`);
  
  const filtered = options.filter(option => {
    // Focus on 0-DTE or closest expiring contracts only
    const dte = calculateDaysToExpiry(option.expiration);
    if (dte > maxAllowedDTE) {
      return false;
    }
    
    // For 0-DTE trading, be more permissive with volume/OI since liquidity can be lower
    // Accept options with any volume/OI > 0, or if both are 0 but have valid pricing
    const hasLiquidity = option.volume > 0 || option.openInterest > 0;
    const hasValidPricing = option.bid > 0 && option.ask > 0 && option.last > 0;
    
    if (!hasLiquidity && !hasValidPricing) {
      return false;
    }

    // For 0-DTE, allow wider spreads since they're more volatile
    if (option.bid > 0 && option.ask > 0) {
      const spread = (option.ask - option.bid) / ((option.ask + option.bid) / 2);
      if (spread > 1.0) { // 100% spread threshold for 0-DTE
        return false;
      }
    }

    return true;
  });
  
  console.log(`✅ Filtered to ${filtered.length} 0-DTE options`);
  
  // Log some details about what we kept
  const dteGroups = filtered.reduce((acc, option) => {
    const dte = calculateDaysToExpiry(option.expiration);
    acc[dte] = (acc[dte] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);
  
  console.log(`📊 Options by DTE:`, dteGroups);
  
  return filtered;
}

/**
 * Fetch complete options chain for a symbol
 */
export async function fetchOptionsChain(symbol: string): Promise<OptionChain> {
  try {
    console.log(`Fetching options chain for ${symbol}`);

    // Get current stock price
    const spotPrice = await alpacaClient.getStockPrice(symbol);
    console.log(`Current ${symbol} price: $${spotPrice}`);

    // Get options chain
    const alpacaResponse = await alpacaClient.getOptionsChain(symbol);
    
    if (!alpacaResponse.option_contracts || alpacaResponse.option_contracts.length === 0) {
      throw new Error(`No options data found for ${symbol}`);
    }

    // Transform and filter options
    const rawOptions = alpacaResponse.option_contracts
      .map(transformAlpacaOption)
      .filter((option): option is OptionQuote => option !== null);

    const validOptions = rawOptions.filter(option => {
      const dte = calculateDaysToExpiry(option.expiration);
      return dte <= 30;
    });

    // Group by DTE and select multiple DTEs for proper 3D surface
    const dteGroups: Record<number, OptionQuote[]> = {};
    validOptions.forEach(option => {
      const dte = calculateDaysToExpiry(option.expiration);
      if (!dteGroups[dte]) {
        dteGroups[dte] = [];
      }
      dteGroups[dte].push(option);
    });
    const availableDtes = Object.keys(dteGroups).map(Number).sort((a, b) => a - b);
    
    console.log(`📅 Available DTEs: ${availableDtes.join(', ')}`);
    
    // Select multiple DTEs for rich 3D surface (0-30 days)
    const targetDtes = availableDtes.filter(dte => dte <= 30).slice(0, 6); // Max 6 DTEs
    const filteredOptions: OptionQuote[] = [];
    
    for (const dte of targetDtes) {
      const dteOptions = dteGroups[dte] || [];
      filteredOptions.push(...dteOptions);
    }
    
    console.log(`🎯 Selected DTEs: ${targetDtes.join(', ')} with ${filteredOptions.length} total contracts`);
    
    if (filteredOptions.length === 0) {
      console.warn('⚠️  No options found for target DTEs');
      return { 
        underlying: {
          symbol,
          price: spotPrice,
          timestamp: new Date().toISOString(),
        },
        options: [],
        timestamp: new Date().toISOString(),
      };
    }

    console.log(`Fetched ${rawOptions.length} options, ${filteredOptions.length} after filtering`);

    const optionChain: OptionChain = {
      underlying: {
        symbol,
        price: spotPrice,
        timestamp: new Date().toISOString(),
      },
      options: filteredOptions,
      timestamp: new Date().toISOString(),
    };

    return optionChain;

  } catch (error) {
    console.error(`Error fetching options chain for ${symbol}:`, error);
    throw error;
  }
}

/**
 * Generate gamma surface from options chain
 */
export async function generateGammaSurface(
  optionChain: OptionChain
): Promise<GammaSurface> {
  try {
    const { options, underlying } = optionChain;
    
    if (options.length === 0) {
      throw new Error('No options data available for gamma surface generation');
    }

    console.log(`Generating gamma surface from ${options.length} options`);

    // Calculate gamma for all options
    const gammaValues = calculateGammaBatch(options, underlying.price, RISK_FREE_RATE);

    // Group options by strike and expiration to create surface points
    const surfaceMap = new Map<string, {
      strike: number;
      dte: number;
      callOptions: OptionQuote[];
      putOptions: OptionQuote[];
      callGamma: number[];
      putGamma: number[];
    }>();

    options.forEach((option, index) => {
      const dte = calculateDaysToExpiry(option.expiration);
      const key = `${option.strike}_${dte}`;
      
      if (!surfaceMap.has(key)) {
        surfaceMap.set(key, {
          strike: option.strike,
          dte,
          callOptions: [],
          putOptions: [],
          callGamma: [],
          putGamma: [],
        });
      }

      const point = surfaceMap.get(key)!;
      if (option.type === 'call') {
        point.callOptions.push(option);
        point.callGamma.push(gammaValues[index]);
      } else {
        point.putOptions.push(option);
        point.putGamma.push(gammaValues[index]);
      }
    });

    // Convert to surface points
    const surfacePoints: GammaSurfacePoint[] = [];
    
    for (const point of surfaceMap.values()) {
      const callGamma = point.callGamma.reduce((sum, g) => sum + g, 0);
      const putGamma = point.putGamma.reduce((sum, g) => sum + g, 0);
      const totalGamma = callGamma + putGamma;
      
      const totalVolume = [...point.callOptions, ...point.putOptions]
        .reduce((sum, opt) => sum + opt.volume, 0);
      
      const totalOpenInterest = [...point.callOptions, ...point.putOptions]
        .reduce((sum, opt) => sum + opt.openInterest, 0);

      surfacePoints.push({
        strike: point.strike,
        dte: point.dte,
        gamma: totalGamma,
        callGamma,
        putGamma,
        totalVolume,
        totalOpenInterest,
      });
    }

    // Sort by strike then by DTE
    surfacePoints.sort((a, b) => {
      if (a.strike !== b.strike) return a.strike - b.strike;
      return a.dte - b.dte;
    });

    // Create typed arrays for efficient 3D rendering
    const strikes = new Float32Array(surfacePoints.map(p => p.strike));
    const dtes = new Float32Array(surfacePoints.map(p => p.dte));
    const gammas = new Float32Array(surfacePoints.map(p => p.gamma));

    // Calculate metadata
    const strikes_arr = Array.from(new Set(surfacePoints.map(p => p.strike))).sort((a, b) => a - b);
    const dtes_arr = Array.from(new Set(surfacePoints.map(p => p.dte))).sort((a, b) => a - b);

    const gammaSurface: GammaSurface = {
      points: surfacePoints,
      strikes,
      dtes,
      gammaValues: gammas,
      metadata: {
        underlying: underlying.symbol,
        spotPrice: underlying.price,
        minStrike: Math.min(...strikes_arr),
        maxStrike: Math.max(...strikes_arr),
        minDTE: Math.min(...dtes_arr),
        maxDTE: Math.max(...dtes_arr),
        totalPoints: surfacePoints.length,
        timestamp: new Date().toISOString(),
      },
    };

    console.log(`Generated gamma surface with ${surfacePoints.length} points`);
    console.log(`Strike range: $${gammaSurface.metadata.minStrike} - $${gammaSurface.metadata.maxStrike}`);
    console.log(`DTE range: ${gammaSurface.metadata.minDTE} - ${gammaSurface.metadata.maxDTE} days`);

    return gammaSurface;

  } catch (error) {
    console.error('Error generating gamma surface:', error);
    throw error;
  }
}

/**
 * Main function to fetch complete gamma surface for a symbol
 * Returns the complete data structure needed by the trading dashboard
 */
export async function fetchGammaSurface(symbol: string): Promise<{
  options: OptionQuote[];
  gammaSurface: GammaSurface;
  spotPrice: number;
}> {
  try {
    console.log(`Starting gamma surface fetch for ${symbol}`);
    
    const optionChain = await fetchOptionsChain(symbol);
    const gammaSurface = await generateGammaSurface(optionChain);
    
    console.log(`Successfully generated gamma surface for ${symbol}`);
    
    // Return the complete structure expected by the dashboard
    return {
      options: optionChain.options, // The filtered 0-DTE options
      gammaSurface,
      spotPrice: optionChain.underlying.price
    };

  } catch (error) {
    console.error(`Failed to fetch gamma surface for ${symbol}:`, error);
    throw error;
  }
}

/**
 * Health check for the entire data pipeline
 */
export async function healthCheck(): Promise<{
  alpaca: boolean;
  testSymbol?: string;
  error?: string;
}> {
  try {
    const alpacaHealthy = await alpacaClient.healthCheck();
    
    if (!alpacaHealthy) {
      return { alpaca: false, error: 'Alpaca API not responding' };
    }

    // Try to fetch a small amount of data
    const testSymbol = 'SPY';
    await alpacaClient.getStockPrice(testSymbol);

    return { alpaca: true, testSymbol };

  } catch (error) {
    return {
      alpaca: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
