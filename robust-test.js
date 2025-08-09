const axios = require('axios');
require('dotenv').config();

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function robustApiTest() {
  console.log('🔄 Running Robust Alpaca API Test...\n');
  
  const client = axios.create({
    baseURL: process.env.ALPACA_BASE_URL,
    timeout: 15000, // Increased timeout
    headers: {
      'APCA-API-KEY-ID': process.env.ALPACA_API_KEY,
      'APCA-API-SECRET-KEY': process.env.ALPACA_SECRET_KEY,
      'Content-Type': 'application/json',
    },
  });

  // Test with retries and delays (common fix for this issue)
  async function testWithRetries(endpoint, maxRetries = 3) {
    for (let i = 0; i < maxRetries; i++) {
      try {
        console.log(`  Attempt ${i + 1}/${maxRetries}...`);
        const response = await client.get(endpoint);
        return { success: true, data: response.data, status: response.status };
      } catch (error) {
        console.log(`  ❌ Attempt ${i + 1} failed: ${error.response?.status || error.message}`);
        
        if (i < maxRetries - 1) {
          const delay = Math.pow(2, i) * 1000; // Exponential backoff
          console.log(`  ⏳ Waiting ${delay}ms before retry...`);
          await sleep(delay);
        }
      }
    }
    return { success: false };
  }

  const tests = [
    { name: 'Clock (Public)', endpoint: '/v2/clock' },
    { name: 'Account Info', endpoint: '/v2/account' },
    { name: 'Options Contracts', endpoint: '/v2/options/contracts?underlying_symbols=SPY&limit=5' },
    { name: 'Stock Quote', endpoint: '/v2/stocks/SPY/quotes/latest' },
  ];

  for (const test of tests) {
    console.log(`🧪 Testing ${test.name}...`);
    const result = await testWithRetries(test.endpoint);
    
    if (result.success) {
      console.log(`✅ ${test.name}: SUCCESS (${result.status})`);
      
      if (test.name === 'Account Info' && result.data) {
        console.log(`   Account: ${result.data.account_number}`);
        console.log(`   Status: ${result.data.status}`);
        console.log(`   Options Level: ${result.data.options_trading_level || 'Not specified'}`);
      } else if (test.name === 'Options Contracts' && result.data?.option_contracts) {
        console.log(`   Found ${result.data.option_contracts.length} contracts`);
        if (result.data.option_contracts.length > 0) {
          const contract = result.data.option_contracts[0];
          console.log(`   Sample: ${contract.symbol} (${contract.type}, $${contract.strike_price})`);
        }
      }
    } else {
      console.log(`❌ ${test.name}: FAILED after all retries`);
    }
    
    console.log(''); // Empty line for readability
    await sleep(500); // Small delay between tests
  }

  console.log('🎯 Test Summary:');
  console.log('If Account Info and Options Contracts both succeed, your gamma surface should work!');
}

robustApiTest().catch(console.error);
