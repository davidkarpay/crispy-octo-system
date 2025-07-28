# 2d Chair Deployment Testing Suite

This testing suite validates the complete deployment implementation including single-user deployment, VPN mesh networking, service discovery, case sharing, and backup systems.

## Test Structure

```
tests/deployment/
├── unit/               # Unit tests for individual components
├── integration/        # Integration tests for service interactions
├── e2e/               # End-to-end deployment validation
├── performance/       # Performance and load testing
├── fixtures/          # Test data and configurations
└── utils/             # Testing utilities and helpers
```

## Test Categories

### 1. Deployment Validation Tests
- Docker Compose configuration validation
- Environment variable validation
- Service startup and health checks
- Network connectivity tests

### 2. Health Check Integration Tests
- API endpoint health validation
- Database connectivity tests
- Ollama integration tests
- Service dependency validation

### 3. Backup & Restore Tests
- Backup creation and validation
- Encryption/decryption tests
- Restore functionality tests
- Data integrity validation

### 4. VPN Configuration Tests
- WireGuard configuration validation
- Key generation and security tests
- Network topology tests
- Connectivity validation

### 5. Service Discovery Tests
- Consul integration tests
- Service registration/deregistration
- Practice member discovery
- Health monitoring tests

### 6. Case Sharing Tests
- Encryption/decryption validation
- Sharing API endpoint tests
- Conflict detection tests
- Authentication and authorization

### 7. End-to-End Tests
- Complete deployment workflow
- Multi-node practice setup
- Cross-service communication
- Failure recovery tests

### 8. Performance Tests
- Load testing for APIs
- VPN throughput tests
- Database performance under load
- Concurrent user scenarios

## Running Tests

### Prerequisites
```bash
# Install test dependencies
pip install pytest pytest-asyncio pytest-docker requests
npm install jest supertest
```

### Run All Tests
```bash
# From project root
./scripts/test/run-deployment-tests.sh
```

### Run Specific Test Categories
```bash
# Unit tests only
pytest tests/deployment/unit/

# Integration tests
pytest tests/deployment/integration/

# E2E tests (requires Docker)
pytest tests/deployment/e2e/

# Performance tests
pytest tests/deployment/performance/
```

### Test Configuration

Tests use environment variables for configuration:
- `TEST_ENV_FILE`: Path to test environment file (default: .env.test)
- `TEST_COMPOSE_FILE`: Docker compose file for testing (default: docker-compose.test.yml)
- `TEST_TIMEOUT`: Test timeout in seconds (default: 300)
- `TEST_PARALLEL`: Run tests in parallel (default: true)

## Test Reports

Test results are generated in multiple formats:
- JUnit XML: `tests/deployment/reports/junit.xml`
- HTML Report: `tests/deployment/reports/index.html`
- Coverage Report: `tests/deployment/reports/coverage/`
- Performance Metrics: `tests/deployment/reports/performance.json`

## Continuous Integration

The test suite integrates with CI/CD pipelines:
- GitHub Actions workflow: `.github/workflows/deployment-tests.yml`
- Test containers for isolated testing
- Automated test reporting and notifications