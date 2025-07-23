import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');

// Test configuration
export const options = {
  stages: [
    // Ramp up to 10 users over 2 minutes
    { duration: '2m', target: 10 },
    // Stay at 10 users for 5 minutes
    { duration: '5m', target: 10 },
    // Ramp up to 50 users over 3 minutes
    { duration: '3m', target: 50 },
    // Stay at 50 users for 10 minutes
    { duration: '10m', target: 50 },
    // Ramp down to 0 users over 2 minutes
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% of requests must complete below 2s
    http_req_failed: ['rate<0.1'], // Error rate must be below 10%
    errors: ['rate<0.1'], // Custom error rate must be below 10%
  },
};

// Base URL
const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';

// Test data
let authToken = '';
let testUserId = '';
let testCaseId = '';

export function setup() {
  console.log('🚀 Starting load test setup...');
  
  // Create test user for load testing
  const registerResponse = http.post(`${BASE_URL}/api/auth/register`, {
    firstName: 'Load',
    lastName: 'Test',
    email: `loadtest.${Date.now()}@example.com`,
    password: 'LoadTest123!',
    barNumber: 'LOAD123'
  });

  if (registerResponse.status === 201) {
    const userData = JSON.parse(registerResponse.body);
    console.log('✅ Test user created for load testing');
    return {
      token: userData.token,
      userId: userData.user.id
    };
  } else {
    console.error('❌ Failed to create test user');
    return null;
  }
}

export default function(data) {
  if (!data) {
    console.error('❌ No setup data available');
    return;
  }

  authToken = data.token;
  testUserId = data.userId;

  const headers = {
    'Authorization': `Bearer ${authToken}`,
    'Content-Type': 'application/json',
  };

  group('Authentication Load Test', () => {
    // Test login endpoint under load
    const loginPayload = {
      email: `loadtest.${Date.now()}@example.com`,
      password: 'LoadTest123!'
    };

    const loginResponse = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify(loginPayload), {
      headers: { 'Content-Type': 'application/json' }
    });

    const loginSuccess = check(loginResponse, {
      'login status is 200 or 400': (r) => r.status === 200 || r.status === 400,
      'login response time < 1000ms': (r) => r.timings.duration < 1000,
    });

    if (!loginSuccess) {
      errorRate.add(1);
    }
  });

  group('Dashboard Load Test', () => {
    // Test dashboard endpoint
    const dashboardResponse = http.get(`${BASE_URL}/api/dashboard/stats`, { headers });

    const dashboardSuccess = check(dashboardResponse, {
      'dashboard status is 200': (r) => r.status === 200,
      'dashboard response time < 1500ms': (r) => r.timings.duration < 1500,
      'dashboard has required fields': (r) => {
        const body = JSON.parse(r.body);
        return body.activeCases !== undefined && body.totalClients !== undefined;
      }
    });

    if (!dashboardSuccess) {
      errorRate.add(1);
    }
  });

  group('Case Management Load Test', () => {
    // Create a test case
    const casePayload = {
      caseNumber: `LOAD-${Date.now()}-${__VU}`,
      clientId: testUserId, // Using user ID as client ID for simplicity
      charges: 'Load Test Charge',
      courtDivision: 'Load Test Division',
      status: 'active'
    };

    const createCaseResponse = http.post(`${BASE_URL}/api/cases`, JSON.stringify(casePayload), { headers });

    const createCaseSuccess = check(createCaseResponse, {
      'create case status is 201': (r) => r.status === 201,
      'create case response time < 2000ms': (r) => r.timings.duration < 2000,
    });

    if (createCaseResponse.status === 201) {
      const caseData = JSON.parse(createCaseResponse.body);
      testCaseId = caseData.id;
    }

    if (!createCaseSuccess) {
      errorRate.add(1);
    }

    // List cases
    const listCasesResponse = http.get(`${BASE_URL}/api/cases`, { headers });

    const listCasesSuccess = check(listCasesResponse, {
      'list cases status is 200': (r) => r.status === 200,
      'list cases response time < 1000ms': (r) => r.timings.duration < 1000,
    });

    if (!listCasesSuccess) {
      errorRate.add(1);
    }

    // Get specific case if created
    if (testCaseId) {
      const getCaseResponse = http.get(`${BASE_URL}/api/cases/${testCaseId}`, { headers });

      const getCaseSuccess = check(getCaseResponse, {
        'get case status is 200': (r) => r.status === 200,
        'get case response time < 1000ms': (r) => r.timings.duration < 1000,
      });

      if (!getCaseSuccess) {
        errorRate.add(1);
      }
    }
  });

  group('Client Management Load Test', () => {
    // Create a test client
    const clientPayload = {
      firstName: `LoadTest${__VU}`,
      lastName: 'Client',
      dateOfBirth: '1990-01-01',
      phoneNumber: `555-${String(__VU).padStart(4, '0')}`,
      email: `loadclient.${Date.now()}.${__VU}@email.com`
    };

    const createClientResponse = http.post(`${BASE_URL}/api/clients`, JSON.stringify(clientPayload), { headers });

    const createClientSuccess = check(createClientResponse, {
      'create client status is 201': (r) => r.status === 201,
      'create client response time < 1500ms': (r) => r.timings.duration < 1500,
    });

    if (!createClientSuccess) {
      errorRate.add(1);
    }

    // List clients
    const listClientsResponse = http.get(`${BASE_URL}/api/clients`, { headers });

    const listClientsSuccess = check(listClientsResponse, {
      'list clients status is 200': (r) => r.status === 200,
      'list clients response time < 1000ms': (r) => r.timings.duration < 1000,
    });

    if (!listClientsSuccess) {
      errorRate.add(1);
    }
  });

  group('Hearing Management Load Test', () => {
    if (testCaseId) {
      // Create a test hearing
      const hearingPayload = {
        caseId: testCaseId,
        hearingType: 'Load Test Hearing',
        scheduledDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        courtroom: `Load-${__VU}`,
        judge: 'Load Test Judge'
      };

      const createHearingResponse = http.post(`${BASE_URL}/api/hearings`, JSON.stringify(hearingPayload), { headers });

      const createHearingSuccess = check(createHearingResponse, {
        'create hearing status is 201': (r) => r.status === 201,
        'create hearing response time < 1500ms': (r) => r.timings.duration < 1500,
      });

      if (!createHearingSuccess) {
        errorRate.add(1);
      }
    }

    // List hearings
    const listHearingsResponse = http.get(`${BASE_URL}/api/hearings`, { headers });

    const listHearingsSuccess = check(listHearingsResponse, {
      'list hearings status is 200': (r) => r.status === 200,
      'list hearings response time < 1000ms': (r) => r.timings.duration < 1000,
    });

    if (!listHearingsSuccess) {
      errorRate.add(1);
    }
  });

  group('File Upload Load Test', () => {
    if (testCaseId) {
      // Simulate file upload
      const fileData = {
        caseId: testCaseId,
        fileName: `load-test-${__VU}.txt`,
        fileType: 'document',
        description: 'Load test document'
      };

      const uploadResponse = http.post(`${BASE_URL}/api/files/upload`, JSON.stringify(fileData), { headers });

      const uploadSuccess = check(uploadResponse, {
        'file upload response time < 3000ms': (r) => r.timings.duration < 3000,
        'file upload status is 200 or 201': (r) => r.status === 200 || r.status === 201,
      });

      if (!uploadSuccess) {
        errorRate.add(1);
      }
    }
  });

  group('Search and Filter Load Test', () => {
    // Test case search
    const searchResponse = http.get(`${BASE_URL}/api/cases?search=LOAD`, { headers });

    const searchSuccess = check(searchResponse, {
      'search status is 200': (r) => r.status === 200,
      'search response time < 1500ms': (r) => r.timings.duration < 1500,
    });

    if (!searchSuccess) {
      errorRate.add(1);
    }

    // Test case filtering
    const filterResponse = http.get(`${BASE_URL}/api/cases?status=active`, { headers });

    const filterSuccess = check(filterResponse, {
      'filter status is 200': (r) => r.status === 200,
      'filter response time < 1500ms': (r) => r.timings.duration < 1500,
    });

    if (!filterSuccess) {
      errorRate.add(1);
    }
  });

  // Add realistic think time between requests
  sleep(Math.random() * 3 + 1); // 1-4 seconds
}

export function teardown(data) {
  if (!data) return;

  console.log('🧹 Cleaning up load test data...');
  
  const headers = {
    'Authorization': `Bearer ${data.token}`,
    'Content-Type': 'application/json',
  };

  // Clean up test cases created during load test
  const casesResponse = http.get(`${BASE_URL}/api/cases?search=LOAD`, { headers });
  if (casesResponse.status === 200) {
    const cases = JSON.parse(casesResponse.body);
    cases.forEach(testCase => {
      if (testCase.caseNumber.startsWith('LOAD-')) {
        http.del(`${BASE_URL}/api/cases/${testCase.id}`, null, { headers });
      }
    });
  }

  console.log('✅ Load test cleanup complete');
}