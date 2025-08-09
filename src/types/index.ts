
/**
 * Core type definitions for the gamma exposure application
 */

// Market data types
export interface OptionQuote {
  symbol: string;
  underlying: string;
  strike: number;
  expiration: string; // ISO date string
  type: 'call' | 'put';
  bid: number;
  ask: number;
  last: number;
  volume: number;
  openInterest: number;
  impliedVolatility?: number;
  delta?: number;
  gamma?: number;
  theta?: number;
  vega?: number;
  rho?: number;
}

export interface UnderlyingQuote {
  symbol: string;
  price: number;
  timestamp: string;
}

export interface OptionChain {
  underlying: UnderlyingQuote;
  options: OptionQuote[];
  timestamp: string;
}

// Gamma surface data structure
export interface GammaSurfacePoint {
  strike: number;
  dte: number; // Days to expiration
  gamma: number;
  callGamma: number;
  putGamma: number;
  totalVolume: number;
  totalOpenInterest: number;
}

export interface GammaSurface {
  points: GammaSurfacePoint[];
  strikes: Float32Array;
  dtes: Float32Array;
  gammaValues: Float32Array;
  metadata: {
    underlying: string;
    spotPrice: number;
    minStrike: number;
    maxStrike: number;
    minDTE: number;
    maxDTE: number;
    totalPoints: number;
    timestamp: string;
  };
}

// API response types
export interface AlpacaOptionResponse {
  option_contracts: {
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
  }[];
  next_page_token?: string | null;
  status?: string;
  count?: number;
}

export interface AlpacaErrorResponse {
  code: string;
  message: string;
}

// Black-Scholes calculation parameters
export interface BSParams {
  spot: number;
  strike: number;
  timeToExpiry: number; // In years
  riskFreeRate: number;
  volatility: number;
  dividendYield?: number;
}

export interface GreeksResult {
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
}

// Worker message types
export interface GammaCalculationMessage {
  type: 'calculate_gamma';
  payload: {
    options: OptionQuote[];
    spot: number;
    riskFreeRate: number;
  };
}

export interface GammaCalculationResult {
  type: 'gamma_result';
  payload: GammaSurface;
  error?: string;
}

// UI component props
export interface ControlPanelProps {
  symbol: string;
  onSymbolChange: (symbol: string) => void;
  refreshInterval: number;
  onRefreshIntervalChange: (interval: number) => void;
  isLoading: boolean;
  lastUpdate?: string;
  errorMessage?: string;
}

export interface SceneProps {
  gammaSurface: GammaSurface | null;
  isLoading: boolean;
}

export interface SurfaceMeshProps {
  surface: GammaSurface;
  colorScale?: (value: number) => string;
}

// Configuration types
export interface AppConfig {
  alpaca: {
    apiKey: string;
    secretKey: string;
    baseUrl: string;
  };
  app: {
    defaultSymbol: string;
    refreshInterval: number;
    maxDTE: number;
    minDTE: number;
  };
  rateLimit: {
    maxRequestsPerMinute: number;
    retryDelay: number;
    maxRetries: number;
  };
}

// Error types
export class AlpacaApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public alpacaCode?: string
  ) {
    super(message);
    this.name = 'AlpacaApiError';
  }
}

export class CalculationError extends Error {
  constructor(message: string, public context?: unknown) {
    super(message);
    this.name = 'CalculationError';
  }
}

export class ValidationError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
