# Load Testing Configuration

This directory contains comprehensive load testing configurations for the Second Chair case management system, designed to ensure the application can handle production-level traffic and maintain performance under various load conditions.

## Overview

Load testing validates that the application can handle:
- Multiple concurrent users
- High request volumes
- Database query performance
- Memory and CPU utilization
- Response time requirements
- Error rate thresholds

## Testing Tools

### 1. K6 Load Testing
- **File**: `k6-load-test.js`
- **Purpose**: Comprehensive load testing with realistic user scenarios
- **Features**:
  - Multi-stage load testing (warm-up, ramp-up, sustained, peak, cool-down)
  - Authentication flow testing
  - CRUD operations for cases, clients, hearings
  - File upload simulation
  - Search and filter operations
  - Custom metrics and thresholds

### 2. Artillery Load Testing
- **File**: `artillery-load-test.yml`
- **Purpose**: Alternative load testing tool with YAML configuration
- **Features**:
  - Scenario-based testing
  - CSV test data integration
  - Multiple user flows with different weights
  - Performance threshold validation
  - HTTP-focused load testing

## Test Configurations

### Load Test Stages

1. **Warm-up** (2 minutes): 5-10 users
   - Application initialization
   - Database connection pooling
   - Cache warming

2. **Ramp-up** (3-5 minutes): 10-25 users
   - Gradual load increase
   - Performance baseline establishment

3. **Sustained Load** (10 minutes): 25-50 users
   - Normal operating conditions
   - Performance stability validation

4. **Peak Load** (3 minutes): 50+ users
   - Maximum expected traffic
   - System breaking point identification

5. **Cool-down** (2 minutes): 5 users
   - System recovery validation
   - Resource cleanup

### Performance Thresholds

- **Response Time**: 95% < 2 seconds, 99% < 5 seconds
- **Error Rate**: < 5% overall, < 10% during peak
- **Throughput**: Minimum requests per second targets
- **Resource Usage**: CPU < 80%, Memory < 85%

## Running Load Tests

### Prerequisites

```bash
# Install required tools
npm install -g k6
npm install -g artillery

# Or use Docker
docker pull grafana/k6:latest
docker pull artilleryio/artillery:latest
```

### K6 Load Testing

```bash
# Run K6 load test
k6 run k6-load-test.js

# Run with custom configuration
BASE_URL=http://localhost:3001 k6 run k6-load-test.js

# Run with results output
k6 run --out json=results/k6-results.json k6-load-test.js
```

### Artillery Load Testing

```bash
# Run Artillery load test
artillery run artillery-load-test.yml

# Run with custom target
artillery run --target http://localhost:3001 artillery-load-test.yml

# Generate HTML report
artillery run --output results/artillery-report.json artillery-load-test.yml
artillery report results/artillery-report.json
```

### Docker-based Load Testing

```bash
# Run comprehensive load test environment
docker-compose -f docker-compose.load.yml up

# Run specific load test
docker-compose -f docker-compose.load.yml run k6
docker-compose -f docker-compose.load.yml run artillery

# Clean up
docker-compose -f docker-compose.load.yml down -v
```

## Monitoring and Observability

### Prometheus Metrics
- Application performance metrics
- Database query performance
- Resource utilization
- Custom business metrics

### Grafana Dashboards
- Real-time performance visualization
- Load test result analysis
- System health monitoring
- Alert management

### Key Metrics to Monitor

1. **Application Metrics**:
   - Request duration (p50, p95, p99)
   - Request rate (RPS)
   - Error rate
   - Active users

2. **Database Metrics**:
   - Query execution time
   - Connection pool utilization
   - Lock contention
   - Index usage

3. **System Metrics**:
   - CPU utilization
   - Memory usage
   - Disk I/O
   - Network throughput

## Test Scenarios

### 1. Authentication Load Test
- User registration and login
- JWT token validation
- Session management
- Brute force protection

### 2. Case Management Load Test
- Case creation and updates
- Case listing and searching
- File attachments
- Case status changes

### 3. Client Management Load Test
- Client CRUD operations
- Client search and filtering
- Contact information updates
- Client-case associations

### 4. Hearing Management Load Test
- Hearing scheduling
- Calendar operations
- Reminder notifications
- Hearing status updates

### 5. Search and Filter Load Test
- Full-text search across cases
- Complex filter combinations
- Pagination handling
- Sort operations

## Legal Compliance Considerations

### Data Protection
- Test data anonymization
- PII handling in test environments
- Data retention policies
- Secure test data cleanup

### Performance Requirements
- Attorney-client privilege protection
- Document access response times
- Real-time alert delivery
- Audit trail performance

## Troubleshooting

### Common Issues

1. **High Error Rates**
   - Check database connection limits
   - Verify authentication token expiry
   - Monitor memory usage

2. **Slow Response Times**
   - Analyze database query performance
   - Check network latency
   - Review application logs

3. **Resource Exhaustion**
   - Monitor CPU and memory usage
   - Check database connection pools
   - Verify disk space availability

### Performance Tuning

1. **Database Optimization**
   - Index optimization
   - Query performance tuning
   - Connection pool sizing

2. **Application Optimization**
   - Code profiling
   - Memory leak detection
   - Caching strategies

3. **Infrastructure Scaling**
   - Horizontal scaling
   - Load balancing
   - CDN integration

## Results Interpretation

### Success Criteria
- All performance thresholds met
- Error rates within acceptable limits
- System stability maintained
- Resource usage optimized

### Failure Analysis
- Performance bottleneck identification
- Error pattern analysis
- Resource usage spikes
- System recovery assessment

## Continuous Integration

Load tests should be integrated into the CI/CD pipeline:

```bash
# In GitHub Actions
- name: Run Load Tests
  run: |
    docker-compose -f tests/load/docker-compose.load.yml up -d backend postgres
    k6 run tests/load/k6-load-test.js
    docker-compose -f tests/load/docker-compose.load.yml down
```

## Best Practices

1. **Test Environment**
   - Mirror production configuration
   - Use realistic test data
   - Isolate test environment

2. **Test Execution**
   - Run tests regularly
   - Monitor test environment health
   - Document performance baselines

3. **Result Analysis**
   - Compare against baselines
   - Identify performance regressions
   - Track performance trends

4. **Performance Budgets**
   - Set performance thresholds
   - Alert on threshold violations
   - Regular performance reviews

## Security Considerations

- Use dedicated test credentials
- Implement rate limiting testing
- Validate authentication flows
- Test authorization boundaries
- Monitor for security vulnerabilities

This load testing configuration ensures the Second Chair application can handle real-world usage patterns while maintaining the performance and reliability required for legal case management.