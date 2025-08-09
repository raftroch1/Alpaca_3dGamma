/**
 * Advanced Gamma Exposure Analytics for Trading Decisions
 * Calculates gamma exposure, zero gamma levels, and predictive indicators
 */

import { OptionQuote, GammaSurface } from '../types';

export interface GammaExposureData {
  totalGammaExposure: number;
  zeroGammaLevel: number;
  gammaByStrike: { strike: number; totalGamma: number; callGamma: number; putGamma: number }[];
  supplyDemandZones: SupplyDemandZone[];
  gammaFlipLevel: number;
  maxGammaStrike: number;
  gammaSkew: number;
}

export interface SupplyDemandZone {
  strike: number;
  type: 'supply' | 'demand';
  strength: number;
  gammaExposure: number;
  description: string;
}

export interface TradingSignal {
  type: 'bullish' | 'bearish' | 'neutral';
  strength: number; // 0-1
  reason: string;
  targetLevels: number[];
  stopLoss?: number;
  confidence: number;
}

/**
 * Calculate comprehensive gamma exposure analytics
 */
export function calculateGammaExposure(
  options: OptionQuote[],
  spotPrice: number,
  totalVolume: number = 1000000 // Estimated daily volume
): GammaExposureData {
  console.log(`🔬 Calculating gamma exposure for ${options.length} options at spot $${spotPrice}`);

  // Group options by strike
  const strikeGroups = options.reduce((acc, option) => {
    const strike = option.strike;
    if (!acc[strike]) {
      acc[strike] = { calls: [], puts: [] };
    }
    
    if (option.type === 'call') {
      acc[strike].calls.push(option);
    } else {
      acc[strike].puts.push(option);
    }
    
    return acc;
  }, {} as Record<number, { calls: OptionQuote[]; puts: OptionQuote[] }>);

  // Calculate gamma exposure by strike
  const gammaByStrike = Object.entries(strikeGroups).map(([strikeStr, { calls, puts }]) => {
    const strike = parseFloat(strikeStr);
    
    // Estimate open interest and calculate gamma exposure
    const callGamma = calls.reduce((sum, call) => {
      const estimatedOI = call.openInterest || estimateOpenInterest(call, totalVolume);
      const gamma = call.gamma || calculateGamma(spotPrice, strike, call.expiration, call.impliedVolatility || 0.2, true);
      return sum + (gamma * estimatedOI * 100); // 100 shares per contract
    }, 0);

    const putGamma = puts.reduce((sum, put) => {
      const estimatedOI = put.openInterest || estimateOpenInterest(put, totalVolume);
      const gamma = put.gamma || calculateGamma(spotPrice, strike, put.expiration, put.impliedVolatility || 0.2, false);
      return sum + (gamma * estimatedOI * 100); // 100 shares per contract
    }, 0);

    // Net gamma exposure (calls positive, puts negative for dealers)
    const totalGamma = callGamma - putGamma;

    return {
      strike,
      totalGamma,
      callGamma,
      putGamma: -putGamma // Show as negative for puts
    };
  }).sort((a, b) => a.strike - b.strike);

  // Find zero gamma level (where net gamma crosses zero)
  const zeroGammaLevel = findZeroGammaLevel(gammaByStrike, spotPrice);
  
  // Calculate total gamma exposure
  const totalGammaExposure = gammaByStrike.reduce((sum, item) => sum + item.totalGamma, 0);

  // Find gamma flip level and max gamma strike
  const gammaFlipLevel = findGammaFlipLevel(gammaByStrike);
  const maxGammaStrike = gammaByStrike.reduce((max, item) => 
    Math.abs(item.totalGamma) > Math.abs(max.totalGamma) ? item : max
  ).strike;

  // Calculate gamma skew
  const gammaSkew = calculateGammaSkew(gammaByStrike, spotPrice);

  // Identify supply and demand zones
  const supplyDemandZones = identifySupplyDemandZones(gammaByStrike, spotPrice);

  console.log(`📊 Gamma Analysis Complete:`);
  console.log(`  Total Gamma Exposure: ${totalGammaExposure.toFixed(0)}`);
  console.log(`  Zero Gamma Level: $${zeroGammaLevel.toFixed(2)}`);
  console.log(`  Max Gamma Strike: $${maxGammaStrike}`);
  console.log(`  Supply/Demand Zones: ${supplyDemandZones.length}`);

  return {
    totalGammaExposure,
    zeroGammaLevel,
    gammaByStrike,
    supplyDemandZones,
    gammaFlipLevel,
    maxGammaStrike,
    gammaSkew
  };
}

/**
 * Generate trading signals based on gamma exposure analysis
 */
export function generateTradingSignals(
  gammaData: GammaExposureData,
  spotPrice: number,
  priceHistory?: number[]
): TradingSignal[] {
  const signals: TradingSignal[] = [];

  // Signal 1: Zero Gamma Level Analysis
  const distanceFromZeroGamma = spotPrice - gammaData.zeroGammaLevel;
  const zeroGammaDistance = Math.abs(distanceFromZeroGamma) / spotPrice;

  if (zeroGammaDistance < 0.02) { // Within 2% of zero gamma
    signals.push({
      type: 'neutral',
      strength: 0.8,
      reason: `Price near Zero Gamma Level ($${gammaData.zeroGammaLevel.toFixed(2)}) - expect high volatility`,
      targetLevels: [gammaData.zeroGammaLevel],
      confidence: 0.85
    });
  }

  // Signal 2: Gamma Flip Analysis
  if (spotPrice > gammaData.gammaFlipLevel) {
    signals.push({
      type: 'bullish',
      strength: 0.7,
      reason: `Above Gamma Flip Level ($${gammaData.gammaFlipLevel.toFixed(2)}) - dealers long gamma, supportive`,
      targetLevels: [gammaData.maxGammaStrike],
      stopLoss: gammaData.gammaFlipLevel,
      confidence: 0.75
    });
  } else {
    signals.push({
      type: 'bearish',
      strength: 0.6,
      reason: `Below Gamma Flip Level ($${gammaData.gammaFlipLevel.toFixed(2)}) - dealers short gamma, resistance`,
      targetLevels: [gammaData.gammaFlipLevel],
      confidence: 0.70
    });
  }

  // Signal 3: Supply/Demand Zone Analysis
  const nearbyZones = gammaData.supplyDemandZones.filter(zone => 
    Math.abs(zone.strike - spotPrice) / spotPrice < 0.05 // Within 5%
  );

  nearbyZones.forEach(zone => {
    signals.push({
      type: zone.type === 'demand' ? 'bullish' : 'bearish',
      strength: zone.strength,
      reason: `${zone.description} at $${zone.strike.toFixed(2)}`,
      targetLevels: [zone.strike],
      confidence: zone.strength
    });
  });

  return signals.sort((a, b) => b.confidence - a.confidence);
}

/**
 * Estimate open interest based on volume and other factors
 */
function estimateOpenInterest(option: OptionQuote, totalVolume: number): number {
  // Use actual OI if available
  if (option.openInterest && option.openInterest > 0) {
    return option.openInterest;
  }

  // Estimate based on volume, moneyness, and time to expiry
  const volume = option.volume || 1;
  const baseOI = Math.max(volume * 2, 10); // Minimum realistic OI

  // Adjust for moneyness (ATM options have higher OI)
  const moneyness = option.strike / (option.last || option.strike);
  const moneynessMultiplier = Math.exp(-Math.pow(Math.log(moneyness), 2) * 2);

  // Adjust for time to expiry
  const dte = calculateDaysToExpiry(option.expiration);
  const timeMultiplier = Math.max(0.1, Math.min(2.0, dte / 30));

  return Math.round(baseOI * moneynessMultiplier * timeMultiplier);
}

/**
 * Calculate gamma using simplified Black-Scholes
 */
function calculateGamma(
  spotPrice: number,
  strike: number,
  expiration: string,
  iv: number,
  isCall: boolean
): number {
  const dte = calculateDaysToExpiry(expiration);
  const timeToExpiry = Math.max(1/365, dte / 365); // Minimum 1 day
  const riskFreeRate = 0.05;

  const d1 = (Math.log(spotPrice / strike) + (riskFreeRate + 0.5 * iv * iv) * timeToExpiry) / 
             (iv * Math.sqrt(timeToExpiry));

  // Gamma is the same for calls and puts
  const gamma = Math.exp(-0.5 * d1 * d1) / (spotPrice * iv * Math.sqrt(2 * Math.PI * timeToExpiry));
  
  return gamma;
}

/**
 * Calculate days to expiry from expiration string
 */
function calculateDaysToExpiry(expiration: string): number {
  const expiryDate = new Date(expiration);
  const now = new Date();
  const diffTime = expiryDate.getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
}

/**
 * Find the zero gamma level where net gamma exposure crosses zero
 */
function findZeroGammaLevel(gammaByStrike: any[], spotPrice: number): number {
  // Find the strike where gamma changes sign
  for (let i = 0; i < gammaByStrike.length - 1; i++) {
    const current = gammaByStrike[i];
    const next = gammaByStrike[i + 1];
    
    if (current.totalGamma * next.totalGamma <= 0) {
      // Linear interpolation to find exact zero crossing
      const ratio = Math.abs(current.totalGamma) / (Math.abs(current.totalGamma) + Math.abs(next.totalGamma));
      return current.strike + (next.strike - current.strike) * ratio;
    }
  }
  
  // If no zero crossing found, return current spot price
  return spotPrice;
}

/**
 * Find gamma flip level (transition from negative to positive net gamma)
 */
function findGammaFlipLevel(gammaByStrike: any[]): number {
  // Find where total gamma changes from negative to positive
  for (let i = 0; i < gammaByStrike.length - 1; i++) {
    if (gammaByStrike[i].totalGamma < 0 && gammaByStrike[i + 1].totalGamma > 0) {
      return (gammaByStrike[i].strike + gammaByStrike[i + 1].strike) / 2;
    }
  }
  
  return gammaByStrike[Math.floor(gammaByStrike.length / 2)]?.strike || 0;
}

/**
 * Calculate gamma skew (asymmetry in gamma distribution)
 */
function calculateGammaSkew(gammaByStrike: any[], spotPrice: number): number {
  const totalGamma = gammaByStrike.reduce((sum, item) => sum + Math.abs(item.totalGamma), 0);
  if (totalGamma === 0) return 0;

  const weightedSum = gammaByStrike.reduce((sum, item) => {
    const distance = item.strike - spotPrice;
    return sum + (distance * Math.abs(item.totalGamma));
  }, 0);

  return weightedSum / totalGamma; // Positive = upside skew, Negative = downside skew
}

/**
 * Identify key supply and demand zones based on gamma concentration
 */
function identifySupplyDemandZones(gammaByStrike: any[], spotPrice: number): SupplyDemandZone[] {
  const zones: SupplyDemandZone[] = [];
  
  // Find significant gamma concentrations
  const avgGamma = gammaByStrike.reduce((sum, item) => sum + Math.abs(item.totalGamma), 0) / gammaByStrike.length;
  const threshold = avgGamma * 1.5; // 50% above average

  gammaByStrike.forEach(item => {
    const absGamma = Math.abs(item.totalGamma);
    
    if (absGamma > threshold) {
      const isSupply = item.totalGamma < 0; // Negative gamma = supply (resistance)
      const strength = Math.min(1.0, absGamma / (threshold * 2));
      
      zones.push({
        strike: item.strike,
        type: isSupply ? 'supply' : 'demand',
        strength,
        gammaExposure: item.totalGamma,
        description: `${isSupply ? 'Resistance' : 'Support'} zone with ${absGamma.toFixed(0)} gamma exposure`
      });
    }
  });

  return zones.sort((a, b) => Math.abs(b.gammaExposure) - Math.abs(a.gammaExposure));
}
