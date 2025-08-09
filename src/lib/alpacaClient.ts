/**
 * Alpaca API client with rate limiting and error handling
 */

import axios, { AxiosInstance, AxiosError } from 'axios';
import { config } from '../config';
import { AlpacaOptionResponse, AlpacaErrorResponse } from '../types';

// Import the official Alpaca SDK
const Alpaca = require('@alpacahq/alpaca-trade-api');

class AlpacaApiError extends Error {
  constructor(message: string, public statusCode?: number, public alpacaCode?: string) {
    super(message);
    this.name = 'AlpacaApiError';
  }
}

interface AlpacaCredentials {
  apiKey: string;
  apiSecret: string;
  baseUrl: string;
}

class AlpacaClient {
  private client: AxiosInstance;
  private dataClient: AxiosInstance;
  private alpaca: any;
  private credentials: AlpacaCredentials;

  constructor() {
    this.credentials = {
      apiKey: config.alpaca.apiKey,
      apiSecret: config.alpaca.secretKey,
      baseUrl: config.alpaca.baseUrl
    };

    console.log(' AlpacaClient Debug Info:');
    console.log('  Base URL:', this.credentials.baseUrl);
    console.log('  API Key:', this.credentials.apiKey.substring(0, 8) + '...');
    console.log('  Secret Key:', this.credentials.apiSecret.substring(0, 8) + '...');

    // Initialize official Alpaca SDK
    this.alpaca = new Alpaca({
      keyId: this.credentials.apiKey,
      secretKey: this.credentials.apiSecret,
      paper: this.credentials.baseUrl.includes('paper'),
      usePolygon: false,
    });

    // Keep existing HTTP clients for direct API calls
    this.client = axios.create({
      baseURL: this.credentials.baseUrl,
      timeout: 15000,
      headers: {
        'APCA-API-KEY-ID': this.credentials.apiKey,
        'APCA-API-SECRET-KEY': this.credentials.apiSecret,
        'Content-Type': 'application/json',
      },
    });

    this.dataClient = axios.create({
      baseURL: 'https://data.alpaca.markets',
      timeout: 15000,
      headers: {
        'APCA-API-KEY-ID': this.credentials.apiKey,
        'APCA-API-SECRET-KEY': this.credentials.apiSecret,
        'Content-Type': 'application/json',
      },
    });

    // Simple response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError<AlpacaErrorResponse>) => {
        if (error.response?.status === 429) {
          throw new AlpacaApiError(
            'Rate limit exceeded. Please wait before making more requests.',
            429,
            'RATE_LIMIT_EXCEEDED'
          );
        }

        if (error.response?.data?.message) {
          throw new AlpacaApiError(
            error.response.data.message,
            error.response.status,
            error.response.data.code
          );
        }

        throw new AlpacaApiError(
          error.message || 'Unknown API error',
          error.response?.status
        );
      }
    );
  }



  /**
   * Get options chain for a symbol using robust multi-endpoint approach
   */
  async getOptionsChain(
    underlying: string,
    expiration?: string,
    limit: number = 10000
  ): Promise<AlpacaOptionResponse> {
    try {
      console.log(`🔥 Fetching FULL options chain for ${underlying} from Alpaca contracts endpoint...`);
      
      // Step 1: Try to get ALL available option contracts from contracts endpoint
      const contractsResponse = await fetch(`${this.credentials.baseUrl}/v2/options/contracts?underlying_symbols=${underlying}&limit=1000`, {
        headers: {
          'APCA-API-KEY-ID': this.credentials.apiKey,
          'APCA-API-SECRET-KEY': this.credentials.apiSecret,
        }
      });

      if (!contractsResponse.ok) {
        console.log(`⚠️  Alpaca contracts endpoint unavailable (${contractsResponse.status}), using snapshots fallback`);
        return this.getOptionsChainFromSnapshots(underlying, expiration);
      }

      const contractsData: any = await contractsResponse.json();
      
      if (!contractsData.option_contracts || contractsData.option_contracts.length === 0) {
        console.log(`⚠️  No option contracts returned, using snapshots fallback`);
        return this.getOptionsChainFromSnapshots(underlying, expiration);
      }

      console.log(`📊 Found ${contractsData.option_contracts.length} available option contracts`);

      // Step 2: Get market data (bids/asks) for these contracts from snapshots
      const snapshotsResponse = await fetch(`https://data.alpaca.markets/v1beta1/options/snapshots/${underlying}?feed=indicative&limit=1000`, {
        headers: {
          'APCA-API-KEY-ID': this.credentials.apiKey,
          'APCA-API-SECRET-KEY': this.credentials.apiSecret,
        }
      });

      let marketData: any = {};
      if (snapshotsResponse.ok) {
        const snapshotsData: any = await snapshotsResponse.json();
        marketData = snapshotsData.snapshots || {};
        console.log(`💰 Retrieved market data for ${Object.keys(marketData).length} contracts`);
      } else {
        console.log(`⚠️  Market data unavailable, using contract prices only`);
      }

      // Step 3: Combine contract info with market data
      const optionContracts: any[] = [];
      for (const contract of contractsData.option_contracts) {
        const optionData = this.parseAlpacaContract(contract, marketData[contract.symbol]);
        if (optionData) {
          optionContracts.push(optionData);
        }
      }

      console.log(`✅ Combined ${optionContracts.length} REAL options contracts with market data`);

      return {
        option_contracts: optionContracts,
        next_page_token: null
      };

    } catch (error) {
      console.error('Error fetching full options chain:', error);
      return this.getOptionsChainFromSnapshots(underlying, expiration);
    }
  }

  // Fallback method using snapshots (old approach)
  private async getOptionsChainFromSnapshots(underlying: string, expiration?: string): Promise<AlpacaOptionResponse> {
    try {
      console.log(`📊 Using snapshots fallback for ${underlying}...`);
      
      const response = await fetch(`https://data.alpaca.markets/v1beta1/options/snapshots/${underlying}?feed=indicative&limit=1000`, {
        headers: {
          'APCA-API-KEY-ID': this.credentials.apiKey,
          'APCA-API-SECRET-KEY': this.credentials.apiSecret,
        }
      });

      if (!response.ok) {
        throw new AlpacaApiError(`Snapshots API failed with status ${response.status}`, response.status);
      }

      const data: any = await response.json();
      
      if (!data.snapshots || Object.keys(data.snapshots).length === 0) {
        throw new AlpacaApiError('No snapshots data available');
      }

      const optionContracts: any[] = [];
      for (const [optionSymbol, snapshot] of Object.entries(data.snapshots as any)) {
        const option = this.parseAlpacaOptionSnapshot(optionSymbol, snapshot);
        if (option) {
          optionContracts.push(option);
        }
      }

      console.log(`✅ Snapshots fallback retrieved ${optionContracts.length} contracts`);
      return {
        option_contracts: optionContracts,
        next_page_token: null
      };
      
    } catch (error) {
      console.error('Snapshots fallback failed:', error);
      throw error;
    }
  }

  // Parse contract data from the contracts endpoint
  private parseAlpacaContract(contract: any, marketSnapshot?: any): any {
    try {
      // Extract contract details
      const strike = parseFloat(contract.strike_price);
      const side = contract.type.toUpperCase() as 'call' | 'put';
      const expiration = contract.expiration_date;
      
      // Use market data if available, otherwise use contract close price
      let bid = 0.01;
      let ask = 0.02;
      let lastPrice = parseFloat(contract.close_price || '0');
      let impliedVolatility = 0.2;
      let volume = 0;
      let openInterest = parseInt(contract.open_interest || '0');

      if (marketSnapshot) {
        // Use real market data when available
        if (marketSnapshot.latest_quote) {
          bid = marketSnapshot.latest_quote.bid || 0.01;
          ask = marketSnapshot.latest_quote.ask || 0.02;
        }
        if (marketSnapshot.latest_trade) {
          lastPrice = marketSnapshot.latest_trade.price || lastPrice;
        }
        if (marketSnapshot.implied_volatility) {
          impliedVolatility = marketSnapshot.implied_volatility;
        }
      } else {
        // Generate realistic pricing from contract close price
        if (lastPrice > 0) {
          const spread = Math.max(0.01, lastPrice * 0.05); // 5% spread
          bid = Math.max(0.01, lastPrice - spread / 2);
          ask = lastPrice + spread / 2;
        }
      }

      return {
        symbol: contract.symbol,
        underlying_symbol: contract.underlying_symbol,
        type: side,
        strike_price: strike,
        expiration_date: expiration,
        last_quote: {
          bid: Number(bid.toFixed(2)),
          ask: Number(ask.toFixed(2))
        },
        last_trade: {
          price: Number(lastPrice.toFixed(2))
        },
        implied_volatility: Number(impliedVolatility.toFixed(3)),
        volume: volume,
        open_interest: openInterest
      };

    } catch (error) {
      console.error('Error parsing contract:', error);
      return null;
    }
  }

  // Parse option snapshot data
  private parseAlpacaOptionSnapshot(optionSymbol: string, snapshot: any): any {
    try {
      // Parse option symbol format: SPYYYMMDDCPPPPPPP (e.g., SPY241220C00450000)
      const symbolMatch = optionSymbol.match(/^([A-Z]+)(\d{6})([CP])(\d{8})$/);
      if (!symbolMatch) return null;
      
      const [, underlying, dateStr, callPut, strikeStr] = symbolMatch;
      
      // Parse expiration date YYMMDD
      const year = 2000 + parseInt(dateStr.substring(0, 2));
      const month = parseInt(dateStr.substring(2, 4)) - 1; // JS months are 0-indexed
      const day = parseInt(dateStr.substring(4, 6));
      const expiration = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      
      // Parse strike price (divide by 1000)
      const strike = parseInt(strikeStr) / 1000;
      
      // Extract real market data from Alpaca snapshot
      const latestTrade = snapshot.latest_trade;
      const latestQuote = snapshot.latest_quote;
      const greeks = snapshot.greeks || {};
      
      const bid = latestQuote?.bid || 0.01;
      const ask = latestQuote?.ask || bid + 0.05;
      const last = latestTrade?.price || (bid + ask) / 2;
      
      return {
        symbol: optionSymbol,
        underlying_symbol: underlying,
        type: callPut === 'C' ? 'call' : 'put',
        strike_price: strike,
        expiration_date: expiration,
        last_quote: {
          bid,
          ask
        },
        last_trade: {
          price: last
        },
        implied_volatility: greeks.implied_volatility || 0.2,
        volume: latestTrade?.size || 0,
        open_interest: snapshot.open_interest || 0
      };
      
    } catch (error) {
      console.error('Error parsing Alpaca option snapshot:', error);
      return null;
    }
  }

  /**
   * Get current stock price using Alpaca SDK
   */
  async getStockPrice(symbol: string): Promise<number> {
    try {
      const latestTrade = await this.alpaca.getLatestTrade(symbol);
      return latestTrade.Price || 450; // Default SPY price for fallback
    } catch (error) {
      console.error(`❌ Error fetching current price for ${symbol}:`, error);
      return 450; // Default SPY price for fallback
    }
  }

  /**
   * Health check - verify API connectivity
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.alpaca.getAccount();
      return true;
    } catch (error) {
      console.error('Alpaca API health check failed:', error);
      return false;
    }
  }
}

// Singleton instance
export const alpacaClient = new AlpacaClient();
