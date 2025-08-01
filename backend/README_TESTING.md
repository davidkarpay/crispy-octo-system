# CourtListener Testing Suite

This document describes the comprehensive testing suite for the CourtListener features in the 2d Chair legal assistant application.

## Test Structure

The testing suite is organized into three main categories:

### 1. Unit Tests (`tests/services/`)
- **`courtListenerService.test.js`** - Tests for the core CourtListener API service
- **`courtListenerWebhookService.test.js`** - Tests for webhook processing and management

### 2. Integration Tests (`tests/routes/`)
- **`courtListener.test.js`** - Tests for CourtListener API routes
- **`courtListenerWebhooks.test.js`** - Tests for webhook endpoint routes

### 3. End-to-End Tests (`tests/integration/`)
- **`courtListener.e2e.test.js`** - Complete workflow testing

## Running Tests

### Quick Start
```bash
# Run all CourtListener tests
npm run test:courtlistener

# Run quick unit tests only
npm run test:courtlistener:quick

# Run webhook-specific tests
npm run test:courtlistener:webhooks
```

### Individual Test Categories
```bash
# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# End-to-end tests only
npm run test:e2e

# Run with coverage
npm run test:coverage
```

### Standard Jest Commands
```bash
# Run all jest tests
npm test

# Run specific test file
npx jest tests/services/courtListenerService.test.js

# Run tests in watch mode
npx jest --watch

# Run tests with verbose output
npx jest --verbose
```

## Test Coverage

The test suite covers:

### CourtListener API Service
- ✅ Rate limiting enforcement
- ✅ Search functionality (opinions, dockets, audio)
- ✅ Comprehensive search with multiple result types
- ✅ Data import and validation
- ✅ Court information retrieval
- ✅ Error handling and API failures
- ✅ Response formatting and data transformation

### Webhook Service
- ✅ Signature verification (HMAC-SHA256)
- ✅ Event processing for all supported webhook types:
  - `docket.created`, `docket.updated`, `docket.filed`
  - `opinion.published`, `opinion.updated`
  - `audio.uploaded`, `recap.document.uploaded`
  - `case.terminated`, `case.reopened`
- ✅ Webhook management (register, list, update, delete)
- ✅ Endpoint connectivity testing
- ✅ Database logging and audit trail
- ✅ Task and alert generation
- ✅ Error handling and recovery

### API Routes
- ✅ Authentication requirements
- ✅ Input validation and sanitization
- ✅ Rate limiting compliance
- ✅ Error response handling
- ✅ Response format consistency
- ✅ Parameter validation (query length, limits, etc.)

### Webhook Routes
- ✅ Signature verification on incoming webhooks
- ✅ Public webhook endpoints (no auth required)
- ✅ Protected management endpoints (auth required)
- ✅ JSON payload validation
- ✅ Concurrent request handling
- ✅ Large payload processing

### End-to-End Workflows
- ✅ Complete search → import → webhook cycle
- ✅ Webhook registration and management
- ✅ Database persistence verification
- ✅ Security validation (XSS prevention, input sanitization)
- ✅ Performance testing (concurrent requests, rate limits)
- ✅ Error recovery and graceful degradation

## Test Configuration

### Environment Variables
The test suite uses these environment variables:
- `NODE_ENV=test`
- `COURTLISTENER_API_TOKEN=test-token-123`
- `COURTLISTENER_WEBHOOK_SECRET=test-webhook-secret`
- `DATABASE_URL` (for integration tests)

### Jest Configuration
Key settings in `jest.config.js`:
- **testTimeout**: 30 seconds (extended for API calls)
- **maxWorkers**: 1 (prevents database conflicts)
- **forceExit**: true (ensures clean shutdown)
- **detectOpenHandles**: true (identifies resource leaks)

## Mock Strategy

### External Dependencies
- **Axios**: Mocked for HTTP requests to CourtListener API
- **Database**: Mocked Sequelize models for unit tests
- **Crypto**: Real crypto functions for signature testing

### Test Data
- Realistic mock responses from CourtListener API
- Valid webhook payloads matching CourtListener's format
- Edge cases and error scenarios

## Continuous Integration

The test suite is designed for CI/CD environments:

### Pre-commit Hooks
```bash
# Run quick tests before commits
npm run test:courtlistener:quick
```

### CI Pipeline Integration
```bash
# Full test suite for CI
npm run test:courtlistener

# Generate coverage reports
npm run test:coverage
```

## Debugging Tests

### Common Issues
1. **Database Connection**: Ensure test database is available
2. **Rate Limiting**: Tests may fail if rate limits are too aggressive
3. **Async Operations**: Use proper async/await or done callbacks
4. **Mock Cleanup**: Ensure mocks are reset between tests

### Debug Commands
```bash
# Run with detailed output
npx jest --verbose --no-cache

# Debug specific test
node --inspect-brk node_modules/.bin/jest tests/services/courtListenerService.test.js --runInBand

# Check for open handles
npx jest --detectOpenHandles
```

## Performance Benchmarks

Expected test execution times:
- **Unit Tests**: < 10 seconds
- **Integration Tests**: < 30 seconds
- **End-to-End Tests**: < 2 minutes
- **Full Suite**: < 3 minutes

## Security Testing

The suite includes security-focused tests:
- Input sanitization (XSS prevention)
- Webhook signature verification
- Authentication bypass attempts
- Rate limiting enforcement
- SQL injection prevention (parameterized queries)

## Maintenance

### Adding New Tests
1. Follow existing patterns for mocking and setup
2. Use descriptive test names and organize by functionality
3. Include both success and failure scenarios
4. Add performance tests for new API endpoints

### Updating Test Data
1. Keep mock responses up-to-date with CourtListener API changes
2. Update webhook event structures as needed
3. Maintain realistic test scenarios

### Test Reporting
The custom test runner provides:
- Detailed suite execution reports
- Coverage summaries
- Performance metrics
- Error categorization

## Troubleshooting

### Common Test Failures
1. **Timeout errors**: Increase Jest timeout or check for hanging promises
2. **Mock not working**: Verify mock setup and reset between tests
3. **Database errors**: Check test database connection and migrations
4. **Rate limiting**: Reduce concurrent test requests or mock rate limiter

### Getting Help
1. Check test output for specific error messages
2. Run individual test files to isolate issues
3. Use `--verbose` flag for detailed Jest output
4. Review mock configurations and test setup

## Future Enhancements

Planned testing improvements:
- Load testing with realistic traffic patterns
- Contract testing with CourtListener API
- Visual regression tests for frontend components
- Performance monitoring integration
- Automated security scanning

---

For more information about the CourtListener integration, see the main project documentation.