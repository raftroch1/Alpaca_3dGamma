const axios = require('axios');
require('dotenv').config();

async function verifyKeys() {
  console.log('🔍 Verifying Alpaca API Key Configuration...\n');
  
  // Check environment variables
  console.log('📋 Environment Check:');
  console.log(`Base URL: ${process.env.ALPACA_BASE_URL}`);
  console.log(`API Key: ${process.env.ALPACA_API_KEY?.substring(0, 8)}...`);
  console.log(`Secret Key: ${process.env.ALPACA_SECRET_KEY?.substring(0, 8)}...`);
  
  // Determine if keys are for paper or live trading
  const isPaperKey = process.env.ALPACA_API_KEY?.startsWith('PK');
  const isLiveKey = process.env.ALPACA_API_KEY?.startsWith('AK');
  const baseUrl = process.env.ALPACA_BASE_URL;
  
  console.log('\n🔑 Key Type Analysis:');
  if (isPaperKey) {
    console.log('✅ API Key format: PAPER TRADING (starts with PK)');
    if (baseUrl?.includes('paper-api')) {
      console.log('✅ Base URL: Correctly set for paper trading');
    } else {
      console.log('❌ Base URL: MISMATCH! Using live URL with paper keys');
      console.log('   Fix: Change ALPACA_BASE_URL to https://paper-api.alpaca.markets');
    }
  } else if (isLiveKey) {
    console.log('✅ API Key format: LIVE TRADING (starts with AK)');
    if (baseUrl?.includes('api.alpaca.markets') && !baseUrl?.includes('paper')) {
      console.log('✅ Base URL: Correctly set for live trading');
    } else {
      console.log('❌ Base URL: MISMATCH! Using paper URL with live keys');
      console.log('   Fix: Change ALPACA_BASE_URL to https://api.alpaca.markets');
    }
  } else {
    console.log('❓ API Key format: UNKNOWN - should start with PK (paper) or AK (live)');
  }
  
  // Test basic connectivity
  console.log('\n🧪 Testing API Connectivity:');
  
  const client = axios.create({
    baseURL: process.env.ALPACA_BASE_URL,
    timeout: 10000,
    headers: {
      'APCA-API-KEY-ID': process.env.ALPACA_API_KEY,
      'APCA-API-SECRET-KEY': process.env.ALPACA_SECRET_KEY,
      'Content-Type': 'application/json',
    },
  });
  
  try {
    const response = await client.get('/v2/account');
    console.log('✅ Account access: SUCCESS');
    console.log(`   Account Number: ${response.data.account_number}`);
    console.log(`   Status: ${response.data.status}`);
    console.log(`   Trading Blocked: ${response.data.trading_blocked}`);
    console.log(`   Options Trading Level: ${response.data.options_trading_level || 'Not specified'}`);
    console.log(`   Day Trading Buying Power: $${response.data.daytrading_buying_power || 'N/A'}`);
  } catch (error) {
    console.log('❌ Account access: FAILED');
    if (error.response) {
      console.log(`   Status: ${error.response.status}`);
      console.log(`   Error: ${error.response.data?.message || error.response.statusText}`);
      console.log(`   Code: ${error.response.data?.code || 'N/A'}`);
      
      if (error.response.status === 401) {
        console.log('\n💡 Troubleshooting 401 Unauthorized:');
        console.log('   1. Verify you\'re using the correct API keys for your account type');
        console.log('   2. Check if keys were generated from the correct dashboard section');
        console.log('   3. Ensure keys haven\'t been revoked or expired');
        console.log('   4. Verify account is in good standing');
      }
    }
  }
}

verifyKeys().catch(console.error);
