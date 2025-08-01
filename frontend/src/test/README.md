# AI-Powered Legal Assistant Test Suite

This comprehensive test suite ensures the reliability, performance, and user experience of the AI-powered legal assistant features in the 2d Chair case management system.

## 🧪 Test-Driven Development Approach

Our testing follows TDD principles:
1. **Write tests first** - Define expected behavior before implementation
2. **Red-Green-Refactor** - Write failing tests, make them pass, then optimize
3. **Comprehensive coverage** - Unit, integration, E2E, performance, and error handling tests
4. **Continuous testing** - Automated test execution in development workflow

## 📁 Test Structure

```
src/test/
├── mocks/               # Mock implementations and test data
│   └── aiBackend.js     # AI backend mock for testing
├── scenarios/           # Specific testing scenarios  
│   └── aiErrorHandling.test.js
├── performance/         # Performance and load tests
│   └── aiPerformance.test.js
├── e2e/                 # End-to-end workflow tests
│   └── aiWorkflows.test.js
├── setup.js             # Test environment setup
├── testRunner.js        # Custom test runner with reporting
└── README.md           # This documentation
```

## 🎯 Test Categories

### 1. Unit Tests (`npm run test:unit`)
- **AI Service Layer** (`aiService.test.js`)
  - API endpoint integration
  - Error handling and retry logic
  - Response parsing and validation
  - Environment configuration

**Key Test Cases:**
```javascript
// Health check functionality
it('should return true when health endpoint responds with 200')
it('should return false when health endpoint fails')

// AI message processing
it('should send message and return AI response')
it('should handle API errors gracefully')
it('should use default values for optional parameters')
```

### 2. Integration Tests (`npm run test:integration`)
- **CaseChat Component** (`CaseChat.test.jsx`)
  - Real-time AI chat functionality
  - Message type handling (question, note, update, concern)
  - Loading states and error recovery
  - Context building for AI interactions

- **DocumentAnalyzer Component** (`DocumentAnalyzer.test.jsx`)
  - File upload validation
  - Document type selection
  - AI-powered document analysis
  - Results display and metadata

**Key Test Cases:**
```javascript
// CaseChat AI integration
it('should send AI question and receive response')
it('should show loading state during AI processing')
it('should handle AI errors gracefully')

// DocumentAnalyzer workflow
it('should analyze document successfully')
it('should display analysis results correctly')
it('should handle analysis errors')
```

### 3. End-to-End Tests (`npm run test:e2e`)
- **Complete Workflows** (`aiWorkflows.test.js`)
  - Research → Analysis → Strategy workflows
  - Cross-component state management
  - Case preparation from start to finish
  - Error recovery in complex workflows

**Key Test Cases:**
```javascript
// Complete legal research workflow
it('should perform end-to-end legal research workflow')

// Document analysis to research integration
it('should analyze document and use insights for research')

// AI chat to strategy development
it('should use chat insights to develop case strategy')
```

### 4. Performance Tests (`npm run test:performance`)
- **Response Time Testing** (`aiPerformance.test.js`)
  - AI query response times
  - Document processing performance
  - UI responsiveness during AI operations
  - Memory usage and resource management

**Key Test Cases:**
```javascript
// Response time validation
it('should respond to AI queries within acceptable time limits')
it('should handle document analysis within performance bounds')

// Stress testing
it('should handle rapid user interactions without degradation')
it('should maintain UI responsiveness during AI processing')
```

### 5. Error Handling Tests (`npm run test:error-handling`)
- **Offline Scenarios** (`aiErrorHandling.test.js`)
  - Network connectivity failures
  - Service degradation handling
  - Graceful fallbacks when AI is offline
  - User experience during failures

**Key Test Cases:**
```javascript
// Network failure scenarios
it('should handle complete network failure gracefully in CaseChat')
it('should handle server errors in DocumentAnalyzer')

// Service degradation
it('should handle partial service failure - AI down but other features work')
it('should maintain usability when AI features are disabled')
```

## 🚀 Running Tests

### Quick Test Execution
```bash
# Run all AI-related tests
npm run test:ai

# Run specific test categories
npm run test:unit
npm run test:integration
npm run test:e2e
npm run test:performance
npm run test:error-handling

# Generate coverage report
npm run test:coverage

# Watch mode for development
npm run test:watch
```

### Advanced Test Runner
```bash
# Use custom test runner for comprehensive reporting
npm run test:runner

# Run specific category with coverage and HTML report
node src/test/testRunner.js ai --coverage --report html

# Run all tests with JSON report
node src/test/testRunner.js all --report json
```

## 🎭 Mock Backend

The test suite includes a comprehensive mock AI backend (`mocks/aiBackend.js`) that simulates:

- **Health Checks** - Service availability status
- **QA Endpoints** - Legal question answering
- **Legal Research** - Statute and case law search
- **Document Processing** - PDF/document analysis
- **Case Analysis** - Strategic case review
- **Motion Generation** - Legal document creation

### Using Mock Responses
```javascript
import { createMockAIBackend, generateTestData } from '../mocks/aiBackend'

// Setup mock backend
const mockBackend = createMockAIBackend()

// Generate test data
const testFile = generateTestData.mockFile('test.pdf', 'application/pdf')
const testQuestion = generateTestData.legalQuestion()

// Cleanup
mockBackend.restore()
```

## 📊 Test Data and Fixtures

### Generated Test Data
- **Case IDs** - Unique test case identifiers
- **Mock Files** - Various document types and sizes
- **Legal Questions** - Common legal queries for testing
- **Research Queries** - Legal research test scenarios

### Realistic Mock Responses
- **Confidence Scores** - Realistic AI confidence ratings
- **Source Attribution** - Legal authority citations
- **Legal Analysis** - Case strengths, weaknesses, recommendations
- **Processing Metadata** - Response times, context usage

## 🔧 Test Configuration

### Environment Setup (`setup.js`)
- **Global Mocks** - IntersectionObserver, ResizeObserver, fetch
- **Storage Mocks** - localStorage, sessionStorage
- **Environment Variables** - Test-specific configurations
- **Cleanup Handlers** - Automatic test cleanup

### Vitest Configuration (`vitest.config.js`)
```javascript
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'src/test/', '**/*.config.js']
    }
  }
})
```

## 📈 Coverage Goals

### Target Coverage Metrics
- **Statements**: >90%
- **Branches**: >85%
- **Functions**: >90%
- **Lines**: >90%

### Critical Path Coverage
- AI service integration: 100%
- Error handling paths: 95%
- User interaction flows: 90%
- Performance critical sections: 85%

## 🚦 Continuous Integration

### Pre-commit Hooks
```bash
# Run tests before commit
npm run test:ai

# Lint and test
npm run lint && npm run test:unit
```

### CI/CD Pipeline Integration
```yaml
# Example GitHub Actions
- name: Run AI Feature Tests
  run: |
    npm run test:ai
    npm run test:coverage
    
- name: Generate Test Report
  run: |
    node src/test/testRunner.js all --report html
```

## 🐛 Debugging Tests

### Common Issues and Solutions

1. **Mock not working**
   ```javascript
   // Ensure proper mock setup
   beforeEach(() => {
     vi.clearAllMocks()
     mockBackend = createMockAIBackend()
   })
   ```

2. **Async test failures**
   ```javascript
   // Use proper waitFor with timeouts
   await waitFor(() => {
     expect(screen.getByText('Expected text')).toBeInTheDocument()
   }, { timeout: 5000 })
   ```

3. **File upload testing**
   ```javascript
   // Use proper file mock
   const file = new File(['content'], 'test.pdf', { type: 'application/pdf' })
   await user.upload(input, file)
   ```

### Debug Mode
```bash
# Run with verbose output
npm run test:ai -- --verbose

# Run single test file
npx vitest run src/services/__tests__/aiService.test.js
```

## 📚 Best Practices

### Writing AI Feature Tests
1. **Test real user workflows** - Focus on complete user interactions
2. **Mock external dependencies** - Use realistic but controlled responses
3. **Test error scenarios** - Ensure graceful handling of failures
4. **Validate performance** - Set realistic performance expectations
5. **Maintain test data** - Keep mock responses current and realistic

### Test Organization
1. **Descriptive test names** - Clearly state what is being tested
2. **Logical grouping** - Group related tests in describe blocks
3. **Setup and cleanup** - Proper test isolation and cleanup
4. **Reusable utilities** - Share common test patterns

### Assertion Patterns
```javascript
// Good: Specific and descriptive
expect(screen.getByText('AI Assistant')).toBeInTheDocument()
expect(screen.getByText('Confidence: 90%')).toBeInTheDocument()

// Bad: Generic and unclear
expect(component).toBeTruthy()
expect(result).toBeDefined()
```

## 🎯 Future Enhancements

### Planned Test Additions
- **Visual regression tests** - UI consistency validation
- **Accessibility tests** - WCAG compliance verification
- **Load testing** - High-volume AI request handling
- **Security tests** - Input validation and XSS prevention

### Testing Tools Integration
- **Playwright** - Browser automation for E2E tests
- **Jest-axe** - Automated accessibility testing
- **Storybook** - Component testing and documentation
- **MSW** (Mock Service Worker) - Network request mocking

## 📞 Support

For questions about the test suite:
1. Check existing test files for patterns
2. Review mock implementations for realistic data
3. Consult test runner documentation for execution options
4. Refer to component tests for integration examples

---

**Remember**: Tests are living documentation. They should clearly express the intended behavior of AI features and serve as reliable validation of system functionality.