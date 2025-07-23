# Testing Documentation

## Overview

Second Chair implements a comprehensive testing strategy covering all layers of the application to ensure reliability, security, and performance for legal case management. This document provides guidelines for writing, running, and maintaining tests across the entire system.

## Testing Philosophy

Our testing approach is built around:
- **Legal Compliance**: Ensuring attorney-client privilege and data security
- **Reliability**: Mission-critical legal deadlines require 99.9% uptime
- **Security**: Protecting sensitive legal information
- **Performance**: Fast response times for time-sensitive legal work
- **Maintainability**: Tests that evolve with the codebase

## Test Structure

```
tests/
├── backend/           # Backend API and service tests
├── frontend/          # React component and integration tests
├── ai-backend/        # AI/ML pipeline tests
├── e2e/              # End-to-end browser tests
├── load/             # Performance and load tests
├── security/         # Security compliance tests
└── integration/      # Cross-service integration tests
```

## Testing Levels

### 1. Unit Tests

**Purpose**: Test individual functions and components in isolation

**Coverage**:
- Backend: Models, utilities, services
- Frontend: Components, hooks, utilities
- AI Backend: Chains, tools, processors

**Example**:
```javascript
// backend/tests/models/case.test.js
test('should validate case number format', () => {
  const caseData = { caseNumber: 'INVALID' };
  const validation = validateCase(caseData);
  expect(validation.isValid).toBe(false);
  expect(validation.errors).toContain('Invalid case number format');
});
```

### 2. Integration Tests

**Purpose**: Test interactions between components and services

**Coverage**:
- API endpoints with database
- Frontend component integration
- AI backend with vector store
- Service-to-service communication

**Example**:
```javascript
// backend/tests/routes/cases.test.js
test('should create case with client association', async () => {
  const client = await createTestClient();
  const caseData = {
    caseNumber: 'CF-2024-001',
    clientId: client.id,
    charges: 'Theft'
  };
  
  const response = await request(app)
    .post('/api/cases')
    .set('Authorization', `Bearer ${authToken}`)
    .send(caseData);
    
  expect(response.status).toBe(201);
  expect(response.body.clientId).toBe(client.id);
});
```

### 3. End-to-End Tests

**Purpose**: Test complete user workflows in browser environment

**Coverage**:
- User authentication flows
- Case management workflows
- Document upload and processing
- AI-powered legal research
- Court hearing management

**Example**:
```javascript
// tests/e2e/tests/case-management.spec.js
test('should create and manage a case', async ({ page }) => {
  await page.goto('/cases');
  await page.click('button:has-text("New Case")');
  
  await page.fill('[name="caseNumber"]', 'CF-2024-E2E');
  await page.selectOption('[name="clientId"]', { label: 'John Doe' });
  await page.click('button:has-text("Create Case")');
  
  await expect(page.locator('text=Case created successfully')).toBeVisible();
});
```

### 4. Security Tests

**Purpose**: Validate security controls and compliance requirements

**Coverage**:
- Authentication and authorization
- Input validation and sanitization
- SQL injection prevention
- XSS protection
- Data encryption

**Example**:
```javascript
// backend/tests/security/auth.test.js
test('should prevent brute force attacks', async () => {
  const invalidCredentials = {
    email: 'test@example.com',
    password: 'wrongpassword'
  };
  
  // Attempt multiple failed logins
  for (let i = 0; i < 6; i++) {
    await request(app)
      .post('/api/auth/login')
      .send(invalidCredentials);
  }
  
  // Next attempt should be rate limited
  const response = await request(app)
    .post('/api/auth/login')
    .send(invalidCredentials);
    
  expect(response.status).toBe(429);
  expect(response.body.error).toContain('Too many attempts');
});
```

### 5. Performance Tests

**Purpose**: Validate system performance under various load conditions

**Coverage**:
- API response times
- Database query performance
- Concurrent user handling
- Memory and CPU usage
- File upload performance

## Test Data Management

### Test Fixtures

**Backend Test Data**:
```javascript
// backend/tests/fixtures/testData.js
export const testUsers = {
  attorney: {
    email: 'test.attorney@example.com',
    password: 'TestPassword123!',
    firstName: 'Test',
    lastName: 'Attorney',
    barNumber: 'FL123456'
  }
};

export const testCases = {
  activeCase: {
    caseNumber: 'CF-2024-001',
    charges: 'Battery',
    status: 'active'
  }
};
```

**E2E Test Setup**:
```javascript
// tests/e2e/setup/global-setup.js
async function setupTestUsers(page) {
  const testUsers = [
    {
      email: 'test.attorney@example.com',
      password: 'TestPassword123!',
      firstName: 'Test',
      lastName: 'Attorney'
    }
  ];
  
  for (const user of testUsers) {
    await createUserAccount(page, user);
  }
}
```

### Data Cleanup

**Automated Cleanup**:
```javascript
// Cleanup after each test
afterEach(async () => {
  await cleanupTestData();
});

// Cleanup test database
async function cleanupTestData() {
  await db.query('DELETE FROM cases WHERE case_number LIKE ?', ['TEST_%']);
  await db.query('DELETE FROM clients WHERE email LIKE ?', ['%@test.com']);
}
```

## Running Tests

### Backend Tests

```bash
# Run all backend tests
cd backend && npm test

# Run specific test suite
npm test -- --grep "Case Management"

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

### Frontend Tests

```bash
# Run all frontend tests
cd frontend && npm test

# Run component tests
npm run test:components

# Run tests with coverage
npm run test:coverage

# Run tests in CI mode
npm run test:ci
```

### AI Backend Tests

```bash
# Run all AI backend tests
cd ai-backend && python -m pytest

# Run specific test file
python -m pytest tests/test_qa_chain.py

# Run with coverage
python -m pytest --cov=src tests/

# Run integration tests only
python -m pytest tests/integration/
```

### End-to-End Tests

```bash
# Run all E2E tests
cd tests/e2e && npx playwright test

# Run specific test file
npx playwright test tests/case-management.spec.js

# Run in headed mode (see browser)
npx playwright test --headed

# Run specific browser
npx playwright test --project="Desktop Chrome"

# Generate test report
npx playwright show-report
```

### Load Tests

```bash
# Run K6 load tests
cd tests/load && k6 run k6-load-test.js

# Run Artillery load tests
artillery run artillery-load-test.yml

# Run with Docker
docker-compose -f docker-compose.load.yml up
```

## Continuous Integration

### GitHub Actions Workflow

```yaml
# .github/workflows/test.yml
name: Test Suite

on: [push, pull_request]

jobs:
  backend-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
      - run: cd backend && npm ci
      - run: cd backend && npm run test:ci
      
  frontend-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
      - run: cd frontend && npm ci
      - run: cd frontend && npm run test:ci
      
  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
      - run: npx playwright install
      - run: docker-compose up -d
      - run: cd tests/e2e && npx playwright test
```

## Test Writing Guidelines

### 1. Test Naming

**Descriptive Names**:
```javascript
// Good
test('should return 401 when accessing protected route without token', () => {});

// Bad
test('auth test', () => {});
```

**BDD Style**:
```javascript
describe('Case Management API', () => {
  describe('POST /api/cases', () => {
    it('should create a new case with valid data', () => {});
    it('should return 400 when case number is missing', () => {});
    it('should return 403 when user lacks permission', () => {});
  });
});
```

### 2. Test Structure

**Arrange-Act-Assert Pattern**:
```javascript
test('should calculate case statistics correctly', () => {
  // Arrange
  const cases = [
    { status: 'active', priority: 'high' },
    { status: 'active', priority: 'low' },
    { status: 'closed', priority: 'high' }
  ];
  
  // Act
  const stats = calculateCaseStats(cases);
  
  // Assert
  expect(stats.activeCases).toBe(2);
  expect(stats.highPriorityCases).toBe(2);
  expect(stats.closedCases).toBe(1);
});
```

### 3. Error Testing

**Test Error Conditions**:
```javascript
test('should handle database connection errors gracefully', async () => {
  // Mock database error
  jest.spyOn(db, 'query').mockRejectedValue(new Error('Connection failed'));
  
  const response = await request(app)
    .get('/api/cases')
    .set('Authorization', `Bearer ${authToken}`);
    
  expect(response.status).toBe(500);
  expect(response.body.error).toBe('Internal server error');
});
```

### 4. Async Testing

**Handle Promises Properly**:
```javascript
// Good - using async/await
test('should fetch case data', async () => {
  const response = await getCaseData(123);
  expect(response.caseNumber).toBe('CF-2024-001');
});

// Good - returning promise
test('should fetch case data', () => {
  return getCaseData(123).then(response => {
    expect(response.caseNumber).toBe('CF-2024-001');
  });
});
```

## Mocking and Stubbing

### API Mocking

```javascript
// Mock external API calls
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

test('should handle court API integration', async () => {
  mockedAxios.get.mockResolvedValue({
    data: { hearings: [{ id: 1, date: '2024-01-15' }] }
  });
  
  const hearings = await fetchCourtHearings('CF-2024-001');
  expect(hearings).toHaveLength(1);
});
```

### Database Mocking

```javascript
// Mock database queries
const mockDb = {
  query: jest.fn(),
  transaction: jest.fn()
};

jest.mock('../database', () => mockDb);

test('should create case in database', async () => {
  mockDb.query.mockResolvedValue({ insertId: 123 });
  
  const result = await createCase(caseData);
  expect(result.id).toBe(123);
  expect(mockDb.query).toHaveBeenCalledWith(
    'INSERT INTO cases SET ?',
    [caseData]
  );
});
```

## Test Environment Configuration

### Environment Variables

```bash
# .env.test
NODE_ENV=test
DATABASE_URL=postgresql://testuser:testpass@localhost:5432/secondchair_test
JWT_SECRET=test-jwt-secret-key
REDIS_URL=redis://localhost:6379/1
```

### Test Database Setup

```javascript
// backend/tests/setup.js
beforeAll(async () => {
  // Setup test database
  await db.query('CREATE DATABASE IF NOT EXISTS secondchair_test');
  await runMigrations();
});

afterAll(async () => {
  // Cleanup
  await db.query('DROP DATABASE secondchair_test');
  await db.close();
});
```

## Code Coverage

### Coverage Requirements

- **Minimum Coverage**: 80% overall
- **Critical Paths**: 95% coverage
- **Security Functions**: 100% coverage
- **API Endpoints**: 90% coverage

### Coverage Reports

```bash
# Generate coverage report
npm run test:coverage

# View HTML coverage report
open coverage/lcov-report/index.html

# Coverage in CI
npm run test:coverage -- --coverageReporters=json-summary
```

## Legal Compliance Testing

### Attorney-Client Privilege

```javascript
test('should protect attorney-client communications', async () => {
  const privilegedData = {
    type: 'attorney_client_communication',
    content: 'Confidential legal advice'
  };
  
  // Should be encrypted in database
  const stored = await db.query('SELECT * FROM communications WHERE id = ?', [1]);
  expect(stored.content).not.toBe(privilegedData.content);
  expect(stored.encrypted).toBe(true);
});
```

### Data Access Controls

```javascript
test('should restrict access to case data by attorney', async () => {
  const attorney1Token = await getAuthToken('attorney1@example.com');
  const attorney2Token = await getAuthToken('attorney2@example.com');
  
  // Attorney 1 creates case
  const caseResponse = await request(app)
    .post('/api/cases')
    .set('Authorization', `Bearer ${attorney1Token}`)
    .send(caseData);
    
  const caseId = caseResponse.body.id;
  
  // Attorney 2 should not access attorney 1's case
  const accessResponse = await request(app)
    .get(`/api/cases/${caseId}`)
    .set('Authorization', `Bearer ${attorney2Token}`);
    
  expect(accessResponse.status).toBe(403);
});
```

## Performance Testing Guidelines

### Response Time Testing

```javascript
test('should respond to case queries within 500ms', async () => {
  const startTime = Date.now();
  
  const response = await request(app)
    .get('/api/cases')
    .set('Authorization', `Bearer ${authToken}`);
    
  const responseTime = Date.now() - startTime;
  
  expect(response.status).toBe(200);
  expect(responseTime).toBeLessThan(500);
});
```

### Memory Leak Testing

```javascript
test('should not leak memory during bulk operations', async () => {
  const initialMemory = process.memoryUsage().heapUsed;
  
  // Perform bulk operations
  for (let i = 0; i < 1000; i++) {
    await processCaseDocument(testDocument);
  }
  
  // Force garbage collection
  if (global.gc) global.gc();
  
  const finalMemory = process.memoryUsage().heapUsed;
  const memoryIncrease = finalMemory - initialMemory;
  
  // Memory increase should be reasonable
  expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024); // 50MB
});
```

## Debugging Tests

### Debug Configuration

```javascript
// jest.config.js
module.exports = {
  // Run tests in band for debugging
  runInBand: true,
  
  // Increase timeout for debugging
  testTimeout: 30000,
  
  // Verbose output
  verbose: true
};
```

### Debugging Commands

```bash
# Debug specific test
node --inspect-brk node_modules/.bin/jest --runInBand test.spec.js

# Debug with breakpoints
npm test -- --detectOpenHandles --forceExit test.spec.js
```

## Best Practices

### 1. Test Independence
- Each test should be able to run in isolation
- Tests should not depend on other tests
- Use proper setup and teardown

### 2. Realistic Test Data
- Use data similar to production
- Include edge cases and boundary conditions
- Anonymize sensitive legal information

### 3. Fast Test Execution
- Mock external dependencies
- Use in-memory databases for unit tests
- Parallelize test execution where possible

### 4. Clear Test Failures
- Write descriptive error messages
- Include relevant context in assertions
- Use custom matchers for domain-specific validation

### 5. Regular Test Maintenance
- Update tests when requirements change
- Remove obsolete tests
- Refactor tests to reduce duplication

## Common Testing Patterns

### Test Factories

```javascript
// tests/factories/caseFactory.js
export const createTestCase = (overrides = {}) => ({
  caseNumber: 'CF-2024-001',
  charges: 'Battery',
  status: 'active',
  createdAt: new Date(),
  ...overrides
});
```

### Custom Matchers

```javascript
// tests/matchers/customMatchers.js
expect.extend({
  toBeValidCaseNumber(received) {
    const pass = /^CF-\d{4}-\w+$/.test(received);
    return {
      message: () => `expected ${received} to be valid case number format`,
      pass
    };
  }
});
```

### Test Utilities

```javascript
// tests/utils/testUtils.js
export const createAuthenticatedRequest = (app, token) => {
  return request(app).set('Authorization', `Bearer ${token}`);
};

export const waitForElement = async (page, selector, timeout = 5000) => {
  await page.waitForSelector(selector, { timeout });
  return page.locator(selector);
};
```

This comprehensive testing documentation ensures that the Second Chair application maintains the highest standards of quality, security, and performance required for legal case management systems.