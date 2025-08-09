import { NextRequest, NextResponse } from 'next/server';
import { fetchGammaSurface } from '../../../lib/fetchSurface';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const symbol = searchParams.get('symbol') || 'SPY';

    console.log(`🚀 API Route: Fetching gamma surface for ${symbol}...`);
    
    const result = await fetchGammaSurface(symbol);
    
    console.log(`✅ API Route: Successfully fetched ${result.options.length} options`);
    
    return NextResponse.json(result);
  } catch (error) {
    console.error('❌ API Route Error:', error);
    
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to fetch gamma surface',
        details: 'Check Alpaca API credentials and market hours'
      },
      { status: 500 }
    );
  }
}

export async function POST() {
  // Health check endpoint
  try {
    // Simple health check - just verify environment variables exist
    const hasApiKey = !!process.env.ALPACA_API_KEY;
    const hasSecretKey = !!process.env.ALPACA_SECRET_KEY;
    const hasBaseUrl = !!process.env.ALPACA_BASE_URL;
    
    if (!hasApiKey || !hasSecretKey || !hasBaseUrl) {
      return NextResponse.json(
        { 
          error: 'Missing required environment variables',
          details: 'Check ALPACA_API_KEY, ALPACA_SECRET_KEY, and ALPACA_BASE_URL'
        },
        { status: 500 }
      );
    }
    
    return NextResponse.json({ 
      status: 'healthy',
      message: 'Alpaca API credentials configured'
    });
  } catch (error) {
    return NextResponse.json(
      { 
        error: 'Health check failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
