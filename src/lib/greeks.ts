
/**
 * Black-Scholes option pricing and Greeks calculations
 * Optimized for performance with typed arrays where applicable
 */

import { BSParams, GreeksResult, OptionQuote } from '@/types';

/**
 * Standard normal cumulative distribution function
 * Uses Abramowitz and Stegun approximation for performance
 */
function normalCDF(x: number): number {
  const sign = x >= 0 ? 1 : -1;
  x = Math.abs(x) / Math.sqrt(2);
  
  // Abramowitz and Stegun approximation
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  
  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  
  return 0.5 * (1.0 + sign * y);
}

/**
 * Standard normal probability density function
 */
function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

/**
 * Calculate d1 parameter for Black-Scholes
 */
function calculateD1(params: BSParams): number {
  const { spot, strike, timeToExpiry, riskFreeRate, volatility, dividendYield = 0 } = params;
  
  if (timeToExpiry <= 0 || volatility <= 0 || spot <= 0 || strike <= 0) {
    throw new Error('Invalid parameters for Black-Scholes calculation');
  }
  
  const numerator = Math.log(spot / strike) + (riskFreeRate - dividendYield + 0.5 * volatility * volatility) * timeToExpiry;
  const denominator = volatility * Math.sqrt(timeToExpiry);
  
  return numerator / denominator;
}

/**
 * Calculate d2 parameter for Black-Scholes
 */
function calculateD2(params: BSParams): number {
  const d1 = calculateD1(params);
  const { volatility, timeToExpiry } = params;
  return d1 - volatility * Math.sqrt(timeToExpiry);
}

/**
 * Calculate option price using Black-Scholes formula
 */
export function blackScholesPrice(params: BSParams, isCall: boolean = true): number {
  const { spot, strike, timeToExpiry, riskFreeRate, dividendYield = 0 } = params;
  
  const d1 = calculateD1(params);
  const d2 = calculateD2(params);
  
  const discountFactor = Math.exp(-riskFreeRate * timeToExpiry);
  const dividendFactor = Math.exp(-dividendYield * timeToExpiry);
  
  if (isCall) {
    return spot * dividendFactor * normalCDF(d1) - strike * discountFactor * normalCDF(d2);
  } else {
    return strike * discountFactor * normalCDF(-d2) - spot * dividendFactor * normalCDF(-d1);
  }
}

/**
 * Calculate all Greeks using Black-Scholes model
 */
export function calculateGreeks(params: BSParams, isCall: boolean = true): GreeksResult {
  const { spot, strike, timeToExpiry, riskFreeRate, volatility, dividendYield = 0 } = params;
  
  const d1 = calculateD1(params);
  const d2 = calculateD2(params);
  
  const nd1 = normalCDF(d1);
  const nd2 = normalCDF(d2);
  const npd1 = normalPDF(d1);
  
  const discountFactor = Math.exp(-riskFreeRate * timeToExpiry);
  const dividendFactor = Math.exp(-dividendYield * timeToExpiry);
  
  // Delta
  const delta = isCall 
    ? dividendFactor * nd1
    : dividendFactor * (nd1 - 1);
  
  // Gamma (same for calls and puts)
  const gamma = (dividendFactor * npd1) / (spot * volatility * Math.sqrt(timeToExpiry));
  
  // Theta
  const theta1 = -(spot * dividendFactor * npd1 * volatility) / (2 * Math.sqrt(timeToExpiry));
  const theta2 = isCall
    ? -riskFreeRate * strike * discountFactor * nd2 + dividendYield * spot * dividendFactor * nd1
    : riskFreeRate * strike * discountFactor * normalCDF(-d2) - dividendYield * spot * dividendFactor * normalCDF(-d1);
  const theta = (theta1 + theta2) / 365; // Convert to daily theta
  
  // Vega (same for calls and puts)
  const vega = (spot * dividendFactor * npd1 * Math.sqrt(timeToExpiry)) / 100;
  
  // Rho
  const rho = isCall
    ? (strike * timeToExpiry * discountFactor * nd2) / 100
    : -(strike * timeToExpiry * discountFactor * normalCDF(-d2)) / 100;
  
  return { delta, gamma, theta, vega, rho };
}

/**
 * Estimate implied volatility using Newton-Raphson method
 */
export function impliedVolatility(
  marketPrice: number,
  spot: number,
  strike: number,
  timeToExpiry: number,
  riskFreeRate: number,
  isCall: boolean = true,
  dividendYield: number = 0,
  tolerance: number = 1e-6,
  maxIterations: number = 100
): number {
  if (marketPrice <= 0 || timeToExpiry <= 0) {
    return 0;
  }
  
  // Initial guess using Brenner-Subrahmanyam approximation
  let volatility = Math.sqrt(2 * Math.PI / timeToExpiry) * marketPrice / spot;
  
  // Ensure reasonable bounds
  volatility = Math.max(0.01, Math.min(5.0, volatility));
  
  for (let i = 0; i < maxIterations; i++) {
    try {
      const params: BSParams = {
        spot,
        strike,
        timeToExpiry,
        riskFreeRate,
        volatility,
        dividendYield,
      };
      
      const theoreticalPrice = blackScholesPrice(params, isCall);
      const priceDiff = theoreticalPrice - marketPrice;
      
      if (Math.abs(priceDiff) < tolerance) {
        return volatility;
      }
      
      // Calculate vega for Newton-Raphson step
      const greeks = calculateGreeks(params, isCall);
      const vega = greeks.vega * 100; // Convert back from percentage
      
      if (Math.abs(vega) < 1e-10) {
        break; // Avoid division by zero
      }
      
      // Newton-Raphson update
      const newVolatility = volatility - priceDiff / vega;
      
      // Ensure volatility stays within reasonable bounds
      volatility = Math.max(0.001, Math.min(5.0, newVolatility));
      
    } catch (_error) {
      break; // Exit on calculation error
    }
  }
  
  return volatility;
}

/**
 * Calculate gamma for an array of options efficiently using typed arrays
 */
export function calculateGammaBatch(
  options: OptionQuote[],
  spot: number,
  riskFreeRate: number
): Float32Array {
  const gammaValues = new Float32Array(options.length);
  
  for (let i = 0; i < options.length; i++) {
    const option = options[i];
    
    try {
      // Calculate time to expiry in years
      const expiryDate = new Date(option.expiration);
      const now = new Date();
      const timeToExpiry = (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 365);
      
      if (timeToExpiry <= 0) {
        gammaValues[i] = 0;
        continue;
      }
      
      // Use implied volatility if available, otherwise estimate it
      let volatility = option.impliedVolatility || 0;
      
      if (volatility <= 0) {
        const marketPrice = (option.bid + option.ask) / 2;
        if (marketPrice > 0) {
          volatility = impliedVolatility(
            marketPrice,
            spot,
            option.strike,
            timeToExpiry,
            riskFreeRate,
            option.type === 'call'
          );
        }
      }
      
      if (volatility > 0) {
        const params: BSParams = {
          spot,
          strike: option.strike,
          timeToExpiry,
          riskFreeRate,
          volatility,
        };
        
        const greeks = calculateGreeks(params, option.type === 'call');
        gammaValues[i] = greeks.gamma;
      } else {
        gammaValues[i] = 0;
      }
      
    } catch (_error) {
      gammaValues[i] = 0;
    }
  }
  
  return gammaValues;
}

/**
 * Utility function to calculate time to expiry in years
 */
export function calculateTimeToExpiry(expirationDate: string): number {
  const expiry = new Date(expirationDate);
  const now = new Date();
  return (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 365);
}

/**
 * Utility function to calculate days to expiry
 */
export function calculateDaysToExpiry(expirationDate: string): number {
  const expiry = new Date(expirationDate);
  const now = new Date();
  return Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Validate Black-Scholes parameters
 */
export function validateBSParams(params: BSParams): void {
  const { spot, strike, timeToExpiry, riskFreeRate, volatility } = params;
  
  if (spot <= 0) throw new Error('Spot price must be positive');
  if (strike <= 0) throw new Error('Strike price must be positive');
  if (timeToExpiry <= 0) throw new Error('Time to expiry must be positive');
  if (volatility <= 0) throw new Error('Volatility must be positive');
  if (riskFreeRate < -1 || riskFreeRate > 1) throw new Error('Risk-free rate must be between -100% and 100%');
}
