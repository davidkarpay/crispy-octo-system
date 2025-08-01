#!/usr/bin/env node

/**
 * CourtListener Integration Test Script
 * Tests the backend API endpoints for CourtListener integration
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3001/api/courtlistener';

async function testCourtListenerIntegration() {
  console.log('🏛️  Testing CourtListener Integration\n');

  try {
    // Test 1: Health Check
    console.log('1. Testing health endpoint...');
    const healthResponse = await axios.get(`${BASE_URL}/health`);
    console.log('✅ Health check passed');
    console.log(`   Status: ${healthResponse.data.status}\n`);

    // Test 2: API Status
    console.log('2. Testing API status...');
    const statusResponse = await axios.get(`${BASE_URL}/status`);
    console.log('✅ API status check passed');
    console.log(`   Authenticated: ${statusResponse.data.authenticated}`);
    if (statusResponse.data.error) {
      console.log(`   Note: ${statusResponse.data.error}`);
    }
    console.log('');

    // Test 3: Courts List
    console.log('3. Testing courts endpoint...');
    try {
      const courtsResponse = await axios.get(`${BASE_URL}/courts`);
      console.log('✅ Courts endpoint accessible');
      console.log(`   Found ${courtsResponse.data.count || courtsResponse.data.results?.length || 0} courts\n`);
    } catch (error) {
      console.log('⚠️  Courts endpoint limited (likely due to no API token)');
      console.log(`   Error: ${error.response?.data?.message || error.message}\n`);
    }

    // Test 4: Search Opinions (basic test)
    console.log('4. Testing opinion search...');
    try {
      const searchResponse = await axios.get(`${BASE_URL}/opinions/search`, {
        params: {
          q: 'privacy',
          pageSize: 5
        }
      });
      console.log('✅ Opinion search working');
      console.log(`   Found ${searchResponse.data.count || 0} results\n`);
    } catch (error) {
      console.log('⚠️  Opinion search limited (likely due to no API token)');
      console.log(`   Error: ${error.response?.data?.message || error.message}\n`);
    }

    // Test 5: Comprehensive Search
    console.log('5. Testing comprehensive search...');
    try {
      const compSearchResponse = await axios.get(`${BASE_URL}/search/comprehensive`, {
        params: {
          q: 'constitutional',
          limit: 3,
          includeOpinions: true,
          includeDockets: false,
          includeAudio: false
        }
      });
      console.log('✅ Comprehensive search working');
      console.log(`   Total results: ${compSearchResponse.data.summary?.totalResults || 0}`);
      console.log(`   Opinions: ${compSearchResponse.data.summary?.opinionCount || 0}`);
      console.log(`   Dockets: ${compSearchResponse.data.summary?.docketCount || 0}\n`);
    } catch (error) {
      console.log('⚠️  Comprehensive search limited (likely due to no API token)');
      console.log(`   Error: ${error.response?.data?.message || error.message}\n`);
    }

  } catch (error) {
    console.log('❌ Integration test failed');
    console.log(`Error: ${error.message}`);
    
    if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Make sure the backend server is running on port 3001');
      console.log('   Run: cd backend && npm run dev');
    }
  }
}

async function showSetupInstructions() {
  console.log('\n📝 Setup Instructions:');
  console.log('===================');
  console.log('');
  console.log('To get full CourtListener functionality:');
  console.log('');
  console.log('1. Get a CourtListener API token:');
  console.log('   - Visit https://www.courtlistener.com/');
  console.log('   - Create account or login');
  console.log('   - Go to Profile Settings');
  console.log('   - Generate API token');
  console.log('');
  console.log('2. Add token to backend environment:');
  console.log('   - Copy backend/.env.example to backend/.env');
  console.log('   - Set COURTLISTENER_API_TOKEN=your-token-here');
  console.log('   - Restart backend service');
  console.log('');
  console.log('3. Test with authentication:');
  console.log('   - Run this script again');
  console.log('   - Should see "Authenticated: true"');
  console.log('   - Full search functionality available');
  console.log('');
}

// Run the test
testCourtListenerIntegration()
  .then(() => {
    showSetupInstructions();
  })
  .catch(error => {
    console.error('Test script error:', error.message);
    process.exit(1);
  });