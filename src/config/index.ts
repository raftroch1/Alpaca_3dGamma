
/**
 * Application configuration loaded from environment variables
 */
export const config = {
  alpaca: {
    apiKey: process.env.ALPACA_API_KEY || '',
    secretKey: process.env.ALPACA_SECRET_KEY || '',
    baseUrl: process.env.ALPACA_BASE_URL || 'https://paper-api.alpaca.markets',
  },
  app: {
    defaultSymbol: process.env.NEXT_PUBLIC_DEFAULT_SYMBOL || 'SPY',
    refreshInterval: parseInt(process.env.NEXT_PUBLIC_REFRESH_INTERVAL_MS || '30000'),
    maxDTE: parseInt(process.env.NEXT_PUBLIC_MAX_DTE || '60'),
    minDTE: parseInt(process.env.NEXT_PUBLIC_MIN_DTE || '1'),
  },
  rateLimit: {
    maxRequestsPerMinute: 200,
    retryDelay: 1000,
    maxRetries: 3,
  },
} as const;

/**
 * Validate required environment variables
 */
export function validateConfig(): void {
  const required = [
    'ALPACA_API_KEY',
    'ALPACA_SECRET_KEY',
  ];

  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}\n` +
      `Please copy .env.example to .env and fill in your Alpaca API credentials.`
    );
  }
}
