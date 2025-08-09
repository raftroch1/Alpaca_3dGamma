const axios = require('axios');
require('dotenv').config();

async function testOptionsSnapshots() {
  console.log('🔍 Testing Alternative Options Endpoints...\n');
  
  // Test both data API and trading API
  const clients = [
    {
      name: 'Trading API',
      client: axios.create({
        baseURL: process.env.ALPACA_BASE_URL,
        timeout: 10000,
        headers: {
          'APCA-API-KEY-ID': process.env.ALPACA_API_KEY,
          'APCA-API-SECRET-KEY': process.env.ALPACA_SECRET_KEY,
          'Content-Type': 'application/json',
        },
      })
    },
    {
      name: 'Data API',
      client: axios.create({
        baseURL: 'https://data.alpaca.markets',
        timeout: 10000,
        headers: {
          'APCA-API-KEY-ID': process.env.ALPACA_API_KEY,
          'APCA-API-SECRET-KEY': process.env.ALPACA_SECRET_KEY,
          'Content-Type': 'application/json',
        },
      })
    }
  ];

  const endpoints = [
    { path: '/v2/options/contracts?underlying_symbols=SPY&limit=5', name: 'Options Contracts (v2)' },
    { path: '/v1beta1/options/snapshots/SPY', name: 'Options Snapshots (v1beta1)' },
    { path: '/v2/stocks/SPY/quotes/latest', name: 'Stock Quote' },
  ];

  for (const { name, client } of clients) {
    console.log(`🧪 Testing ${name}...`);
    
    for (const endpoint of endpoints) {
      try {
        console.log(`  📡 ${endpoint.name}...`);
        const response = await client.get(endpoint.path);
        console.log(`  ✅ SUCCESS (${response.status})`);
        
        if (endpoint.name.includes('Options')) {
          const data = response.data;
          if (data.option_contracts) {
            console.log(`     Found ${data.option_contracts.length} contracts`);
          } else if (data.snapshots) {
            console.log(`     Found ${Object.keys(data.snapshots).length} snapshots`);
          } else {
            console.log(`     Data keys: ${Object.keys(data).join(', ')}`);
          }
        }
      } catch (error) {
        console.log(`  ❌ FAILED: ${error.response?.status || error.message}`);
        if (error.response?.status === 404) {
          console.log(`     This endpoint might not exist or need different parameters`);
        }
      }
    }
    console.log('');
  }
  
  console.log('💡 If any options endpoint works, we can modify the code to use that one!');
}

testOptionsSnapshots().catch(console.error);
