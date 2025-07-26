#!/usr/bin/env node

/**
 * Comprehensive Feature Testing Script for Second Chair
 * This script performs manual and automated testing of all application features
 */

const axios = require('axios');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const API_URL = 'http://localhost:3001/api';
const TEST_USER = {
  firstName: 'Test',
  lastName: 'User',
  email: 'test@example.com',
  password: 'testpassword123',
  barNumber: '9999999'
};

let authToken = null;

// Color codes for console output
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

async function testFeature(name, testFn) {
  log(`\n📋 Testing: ${name}`, 'blue');
  try {
    await testFn();
    log(`✅ ${name} - PASSED`, 'green');
    return true;
  } catch (error) {
    log(`❌ ${name} - FAILED`, 'red');
    log(`   Error: ${error.message}`, 'red');
    return false;
  }
}

// Authentication Tests
async function testAuthentication() {
  // Test Registration
  await testFeature('User Registration', async () => {
    try {
      const response = await axios.post(`${API_URL}/auth/register`, TEST_USER);
      if (!response.data.token) throw new Error('No token received');
      if (!response.data.user) throw new Error('No user data received');
      log('   ✓ Registration successful', 'green');
    } catch (error) {
      if (error.response?.status === 409) {
        log('   ⚠️  User already exists (expected)', 'yellow');
      } else {
        throw error;
      }
    }
  });

  // Test Login
  await testFeature('User Login', async () => {
    const response = await axios.post(`${API_URL}/auth/login`, {
      email: TEST_USER.email,
      password: TEST_USER.password
    });
    if (!response.data.token) throw new Error('No token received');
    authToken = response.data.token;
    axios.defaults.headers.common['Authorization'] = `Bearer ${authToken}`;
    log('   ✓ Login successful', 'green');
  });

  // Test Protected Route
  await testFeature('Protected Route Access', async () => {
    const response = await axios.get(`${API_URL}/auth/test`);
    if (!response.data) throw new Error('No response from protected route');
    log('   ✓ Protected route accessible', 'green');
  });
}

// Client Management Tests
async function testClientManagement() {
  let clientId;

  // Create Client
  await testFeature('Create Client', async () => {
    const response = await axios.post(`${API_URL}/clients`, {
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      phone: '555-1234',
      address: '123 Main St',
      dateOfBirth: '1990-01-01'
    });
    if (!response.data.id) throw new Error('No client ID received');
    clientId = response.data.id;
    log('   ✓ Client created with ID: ' + clientId, 'green');
  });

  // Get All Clients
  await testFeature('Get All Clients', async () => {
    const response = await axios.get(`${API_URL}/clients`);
    if (!Array.isArray(response.data)) throw new Error('Expected array of clients');
    if (response.data.length === 0) throw new Error('No clients returned');
    log('   ✓ Retrieved ' + response.data.length + ' clients', 'green');
  });

  // Update Client
  await testFeature('Update Client', async () => {
    const response = await axios.put(`${API_URL}/clients/${clientId}`, {
      phone: '555-5678'
    });
    if (!response.data) throw new Error('No response from update');
    log('   ✓ Client updated successfully', 'green');
  });

  return clientId;
}

// Case Management Tests
async function testCaseManagement(clientId) {
  let caseId;

  // Create Case
  await testFeature('Create Case', async () => {
    const response = await axios.post(`${API_URL}/cases`, {
      caseNumber: 'TEST-2024-001',
      title: 'State v. Doe',
      clientId: clientId,
      type: 'criminal',
      status: 'active',
      court: 'District Court',
      judge: 'Hon. Smith',
      prosecutor: 'ADA Johnson',
      dateOpened: new Date().toISOString()
    });
    if (!response.data.id) throw new Error('No case ID received');
    caseId = response.data.id;
    log('   ✓ Case created with ID: ' + caseId, 'green');
  });

  // Get All Cases
  await testFeature('Get All Cases', async () => {
    const response = await axios.get(`${API_URL}/cases`);
    if (!Array.isArray(response.data)) throw new Error('Expected array of cases');
    log('   ✓ Retrieved ' + response.data.length + ' cases', 'green');
  });

  // Get Case Details
  await testFeature('Get Case Details', async () => {
    const response = await axios.get(`${API_URL}/cases/${caseId}`);
    if (!response.data.id) throw new Error('No case data received');
    log('   ✓ Case details retrieved', 'green');
  });

  return caseId;
}

// Hearing Management Tests
async function testHearingManagement(caseId) {
  let hearingId;

  // Create Hearing
  await testFeature('Create Hearing', async () => {
    const response = await axios.post(`${API_URL}/hearings`, {
      caseId: caseId,
      type: 'pretrial',
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days from now
      time: '10:00',
      location: 'Courtroom 3A',
      notes: 'Motion to suppress hearing'
    });
    if (!response.data.id) throw new Error('No hearing ID received');
    hearingId = response.data.id;
    log('   ✓ Hearing created with ID: ' + hearingId, 'green');
  });

  // Get Upcoming Hearings
  await testFeature('Get Upcoming Hearings', async () => {
    const response = await axios.get(`${API_URL}/hearings/upcoming`);
    if (!Array.isArray(response.data)) throw new Error('Expected array of hearings');
    log('   ✓ Retrieved ' + response.data.length + ' upcoming hearings', 'green');
  });
}

// Task Management Tests
async function testTaskManagement(caseId) {
  let taskId;

  // Create Task
  await testFeature('Create Task', async () => {
    const response = await axios.post(`${API_URL}/tasks`, {
      caseId: caseId,
      title: 'File motion to suppress',
      description: 'Draft and file motion to suppress evidence',
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days from now
      priority: 'high',
      status: 'pending'
    });
    if (!response.data.id) throw new Error('No task ID received');
    taskId = response.data.id;
    log('   ✓ Task created with ID: ' + taskId, 'green');
  });

  // Get Tasks
  await testFeature('Get Tasks', async () => {
    const response = await axios.get(`${API_URL}/tasks`);
    if (!Array.isArray(response.data)) throw new Error('Expected array of tasks');
    log('   ✓ Retrieved ' + response.data.length + ' tasks', 'green');
  });

  // Update Task Status
  await testFeature('Update Task Status', async () => {
    const response = await axios.put(`${API_URL}/tasks/${taskId}`, {
      status: 'completed'
    });
    if (!response.data) throw new Error('No response from update');
    log('   ✓ Task status updated', 'green');
  });
}

// Run Frontend Tests
async function runFrontendTests() {
  await testFeature('Frontend Unit Tests', async () => {
    const { stdout, stderr } = await execPromise('cd frontend && npm test -- --run');
    if (stderr && !stderr.includes('warning')) throw new Error(stderr);
    log('   ✓ All frontend tests passed', 'green');
  });
}

// Run Backend Tests
async function runBackendTests() {
  await testFeature('Backend Unit Tests', async () => {
    const { stdout, stderr } = await execPromise('cd backend && npm test');
    if (stderr && !stderr.includes('warning')) throw new Error(stderr);
    log('   ✓ All backend tests passed', 'green');
  });
}

// Main test runner
async function runAllTests() {
  log('\n🚀 Starting Comprehensive Feature Testing for Second Chair\n', 'blue');
  
  const results = {
    passed: 0,
    failed: 0
  };

  try {
    // Authentication Tests
    log('\n1️⃣  AUTHENTICATION TESTS', 'yellow');
    await testAuthentication();

    // Client Management Tests
    log('\n2️⃣  CLIENT MANAGEMENT TESTS', 'yellow');
    const clientId = await testClientManagement();

    // Case Management Tests
    log('\n3️⃣  CASE MANAGEMENT TESTS', 'yellow');
    const caseId = await testCaseManagement(clientId);

    // Hearing Management Tests
    log('\n4️⃣  HEARING MANAGEMENT TESTS', 'yellow');
    await testHearingManagement(caseId);

    // Task Management Tests
    log('\n5️⃣  TASK MANAGEMENT TESTS', 'yellow');
    await testTaskManagement(caseId);

    // Frontend Tests
    log('\n6️⃣  FRONTEND UNIT TESTS', 'yellow');
    await runFrontendTests();

    // Backend Tests
    log('\n7️⃣  BACKEND UNIT TESTS', 'yellow');
    await runBackendTests();

  } catch (error) {
    log('\n⚠️  Test suite encountered an error: ' + error.message, 'red');
  }

  log('\n📊 TEST SUMMARY', 'blue');
  log('================', 'blue');
  log(`Total Tests Run: ${results.passed + results.failed}`, 'blue');
  log(`Passed: ${results.passed}`, 'green');
  log(`Failed: ${results.failed}`, 'red');
  log('\n✨ Testing Complete!\n', 'blue');
}

// Check if servers are running
async function checkServers() {
  try {
    await axios.get('http://localhost:3001/api/auth/test');
    log('✓ Backend server is running', 'green');
  } catch (error) {
    if (error.response?.status === 401) {
      log('✓ Backend server is running', 'green');
    } else {
      log('❌ Backend server is not running. Please start it with: cd backend && npm start', 'red');
      process.exit(1);
    }
  }
}

// Run the tests
(async () => {
  await checkServers();
  await runAllTests();
})();