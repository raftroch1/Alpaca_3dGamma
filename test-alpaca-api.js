const axios = require('axios');

// Load environment variables
require('dotenv').config();

const client = axios.create({
  baseURL: process.env.ALPACA_BASE_URL,
  timeout: 10000,
  headers: {
    'APCA-API-KEY-ID': process.env.ALPACA_API_KEY,
    'APCA-API-SECRET-KEY': process.env.ALPACA_SECRET_KEY,
    'Content-Type': 'application/json',
  },
});

async function testEndpoints() {
  console.log('Testing Alpaca API endpoints...');
  console.log('Base URL:', process.env.ALPACA_BASE_URL);
  console.log('API Key:', process.env.ALPACA_API_KEY?.substring(0, 8) + '...');
  
  const endpoints = [
    { name: 'Account Info', path: '/v2/account' },
    { name: 'Clock', path: '/v2/clock' },
    { name: 'Assets', path: '/v2/assets' },
    { name: 'Stock Quote (SPY)', path: '/v2/stocks/SPY/quotes/latest' },
    { name: 'Options Contracts', path: '/v2/options/contracts?underlying_symbols=SPY&limit=10' },
  ];

  for (const endpoint of endpoints) {
    try {
      console.log(`\n🧪 Testing ${endpoint.name}...`);
      const response = await client.get(endpoint.path);
      console.log(`✅ ${endpoint.name}: SUCCESS (${response.status})`);
      
      // Show some data for successful responses
      if (endpoint.name === 'Options Contracts' && response.data?.option_contracts) {
        console.log(`   Found ${response.data.option_contracts.length} option contracts`);
      } else if (endpoint.name === 'Account Info' && response.data?.account_number) {
        console.log(`   Account: ${response.data.account_number}`);
        console.log(`   Trading Blocked: ${response.data.trading_blocked}`);
        console.log(`   Options Trading Level: ${response.data.options_trading_level || 'Not specified'}`);
      }
    } catch (error) {
      console.log(`❌ ${endpoint.name}: FAILED`);
      if (error.response) {
        console.log(`   Status: ${error.response.status}`);
        console.log(`   Message: ${error.response.data?.message || error.response.statusText}`);
        if (error.response.data?.code) {
          console.log(`   Code: ${error.response.data.code}`);
        }
      } else {
        console.log(`   Error: ${error.message}`);
      }
    }
  }
}

testEndpoints().catch(console.error);
