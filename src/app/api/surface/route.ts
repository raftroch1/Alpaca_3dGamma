
/**
 * API route for fetching gamma surface data
 */

import { NextRequest, NextResponse } from 'next/server';
import { fetchGammaSurface, healthCheck } from '@/lib/fetchSurface';
import { validateConfig } from '@/config';
import { AlpacaApiError, ValidationError } from '@/types';

// Enable streaming for large responses
export const runtime = 'nodejs';

/**
 * GET /api/surface - Fetch gamma surface for a symbol
 */
export async function GET(request: NextRequest) {
  try {
    // Validate configuration
    validateConfig();

    const { searchParams } = new URL(request.url);
    const symbol = searchParams.get('symbol')?.toUpperCase();

    if (!symbol) {
      return NextResponse.json(
        { error: 'Missing required parameter: symbol' },
        { status: 400 }
      );
    }

    // Basic symbol validation
    if (!/^[A-Z]{1,5}$/.test(symbol)) {
      return NextResponse.json(
        { error: 'Invalid symbol format' },
        { status: 400 }
      );
    }

    console.log(`API: Fetching gamma surface for ${symbol}`);
    const startTime = Date.now();

    const gammaSurface = await fetchGammaSurface(symbol);
    
    const duration = Date.now() - startTime;
    console.log(`API: Generated gamma surface for ${symbol} in ${duration}ms`);

    // Add performance metadata
    const response = {
      ...gammaSurface,
      performance: {
        duration,
        timestamp: new Date().toISOString(),
      },
    };

    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'public, max-age=30', // Cache for 30 seconds
        'Content-Type': 'application/json',
      },
    });

  } catch (error) {
    console.error('API Error:', error);

    if (error instanceof AlpacaApiError) {
      return NextResponse.json(
        { 
          error: error.message,
          code: error.alpacaCode,
          type: 'ALPACA_API_ERROR'
        },
        { status: error.statusCode || 500 }
      );
    }

    if (error instanceof ValidationError) {
      return NextResponse.json(
        { 
          error: error.message,
          field: error.field,
          type: 'VALIDATION_ERROR'
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { 
        error: 'Internal server error',
        type: 'UNKNOWN_ERROR'
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/surface - Health check endpoint
 */
export async function POST() {
  try {
    validateConfig();
    
    const health = await healthCheck();
    
    return NextResponse.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      checks: health,
    });

  } catch (error) {
    console.error('Health check failed:', error);
    
    return NextResponse.json(
      {
        status: 'error',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
