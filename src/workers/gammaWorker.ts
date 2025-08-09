
/**
 * Web Worker for heavy gamma calculations
 * Runs calculations in separate thread to keep UI responsive
 */

import { 
  GammaCalculationMessage, 
  GammaCalculationResult, 
  OptionQuote, 
  GammaSurface,
  GammaSurfacePoint 
} from '../types';
import { calculateGammaBatch, calculateDaysToExpiry } from '../lib/greeks';

// Worker message handler
self.onmessage = function(event: MessageEvent<GammaCalculationMessage>) {
  const { type, payload } = event.data;

  try {
    switch (type) {
      case 'calculate_gamma':
        const result = calculateGammaSurfaceInWorker(payload);
        const response: GammaCalculationResult = {
          type: 'gamma_result',
          payload: result,
        };
        self.postMessage(response);
        break;

      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  } catch (error) {
    const errorResponse: GammaCalculationResult = {
      type: 'gamma_result',
      payload: {} as GammaSurface, // Empty placeholder
      error: error instanceof Error ? error.message : 'Unknown worker error',
    };
    self.postMessage(errorResponse);
  }
};

/**
 * Calculate gamma surface in worker thread
 */
function calculateGammaSurfaceInWorker(payload: {
  options: OptionQuote[];
  spot: number;
  riskFreeRate: number;
}): GammaSurface {
  const { options, spot, riskFreeRate } = payload;

  console.log(`Worker: Processing ${options.length} options`);

  // Calculate gamma for all options using efficient batch processing
  const gammaValues = calculateGammaBatch(options, spot, riskFreeRate);

  // Group options by strike and expiration
  const surfaceMap = new Map<string, {
    strike: number;
    dte: number;
    callOptions: { option: OptionQuote; gamma: number }[];
    putOptions: { option: OptionQuote; gamma: number }[];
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
      });
    }

    const point = surfaceMap.get(key)!;
    const optionWithGamma = { option, gamma: gammaValues[index] };

    if (option.type === 'call') {
      point.callOptions.push(optionWithGamma);
    } else {
      point.putOptions.push(optionWithGamma);
    }
  });

  // Convert to surface points
  const surfacePoints: GammaSurfacePoint[] = [];
  
  for (const point of surfaceMap.values()) {
    const callGamma = point.callOptions.reduce((sum, { gamma }) => sum + gamma, 0);
    const putGamma = point.putOptions.reduce((sum, { gamma }) => sum + gamma, 0);
    const totalGamma = callGamma + putGamma;
    
    const allOptions = [
      ...point.callOptions.map(c => c.option),
      ...point.putOptions.map(p => p.option)
    ];
    
    const totalVolume = allOptions.reduce((sum, opt) => sum + opt.volume, 0);
    const totalOpenInterest = allOptions.reduce((sum, opt) => sum + opt.openInterest, 0);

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

  // Sort by strike then by DTE for consistent ordering
  surfacePoints.sort((a, b) => {
    if (a.strike !== b.strike) return a.strike - b.strike;
    return a.dte - b.dte;
  });

  // Create optimized typed arrays for 3D rendering
  const strikes = new Float32Array(surfacePoints.map(p => p.strike));
  const dtes = new Float32Array(surfacePoints.map(p => p.dte));
  const gammas = new Float32Array(surfacePoints.map(p => p.gamma));

  // Calculate metadata bounds
  const strikeSet = new Set(surfacePoints.map(p => p.strike));
  const dteSet = new Set(surfacePoints.map(p => p.dte));
  
  const strikeArray = Array.from(strikeSet).sort((a, b) => a - b);
  const dteArray = Array.from(dteSet).sort((a, b) => a - b);

  const gammaSurface: GammaSurface = {
    points: surfacePoints,
    strikes,
    dtes,
    gammaValues: gammas,
    metadata: {
      underlying: options[0]?.underlying || 'UNKNOWN',
      spotPrice: spot,
      minStrike: Math.min(...strikeArray),
      maxStrike: Math.max(...strikeArray),
      minDTE: Math.min(...dteArray),
      maxDTE: Math.max(...dteArray),
      totalPoints: surfacePoints.length,
      timestamp: new Date().toISOString(),
    },
  };

  console.log(`Worker: Generated surface with ${surfacePoints.length} points`);
  
  return gammaSurface;
}

// Export for TypeScript module resolution
export {};
