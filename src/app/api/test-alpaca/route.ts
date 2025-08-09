import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';

export async function GET(request: NextRequest) {
  console.log('🧪 Test Alpaca API endpoint called');
  
  try {
    // Get environment variables directly
    const apiKey = process.env.ALPACA_API_KEY;
    const secretKey = process.env.ALPACA_SECRET_KEY;
    const baseUrl = process.env.ALPACA_BASE_URL;
    
    console.log('📋 Environment Variables:');
    console.log('  Base URL:', baseUrl);
    console.log('  API Key:', apiKey?.substring(0, 8) + '...');
    console.log('  Secret Key:', secretKey?.substring(0, 8) + '...');
    
    // Create axios client
    const client = axios.create({
      baseURL: baseUrl,
      timeout: 15000,
      headers: {
        'APCA-API-KEY-ID': apiKey,
        'APCA-API-SECRET-KEY': secretKey,
        'Content-Type': 'application/json',
      },
    });
    
    // Test multiple endpoints
    const tests = [
      { name: 'Account', url: '/v2/account' },
      { name: 'Options Contracts', url: '/v2/options/contracts?underlying_symbols=SPY&limit=5' },
    ];
    
    const results = [];
    
    for (const test of tests) {
      try {
        console.log(`🔍 Testing ${test.name}...`);
        console.log(`  Full URL: ${baseUrl}${test.url}`);
        
        const response = await client.get(test.url);
        
        console.log(`✅ ${test.name}: SUCCESS (${response.status})`);
        results.push({
          name: test.name,
          success: true,
          status: response.status,
          dataKeys: Object.keys(response.data || {}),
          sampleData: test.name === 'Options Contracts' ? 
            (response.data?.option_contracts?.length || 0) + ' contracts' :
            'Account data present'
        });
      } catch (error: any) {
        console.log(`❌ ${test.name}: FAILED`);
        console.log(`  Error:`, error.message);
        console.log(`  Status:`, error.response?.status);
        console.log(`  Response:`, error.response?.data);
        
        results.push({
          name: test.name,
          success: false,
          error: error.message,
          status: error.response?.status,
          responseData: error.response?.data
        });
      }
    }
    
    return NextResponse.json({
      message: 'Alpaca API test completed',
      environment: {
        baseUrl,
        apiKeyPrefix: apiKey?.substring(0, 8),
        secretKeyPrefix: secretKey?.substring(0, 8)
      },
      results
    });
    
  } catch (error: any) {
    console.error('🚨 Test endpoint error:', error);
    return NextResponse.json({
      error: 'Test endpoint failed',
      message: error.message
    }, { status: 500 });
  }
}
