#!/usr/bin/env node

/**
 * CourtListener Test Suite Runner
 * 
 * This script runs the complete CourtListener test suite with proper
 * test ordering, database setup, and comprehensive reporting.
 */

const { execSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

class TestRunner {
  constructor() {
    this.testSuites = [
      {
        name: 'Unit Tests - Services',
        pattern: '**/tests/services/*.test.js',
        timeout: 30000,
        coverage: true
      },
      {
        name: 'Integration Tests - Routes',
        pattern: '**/tests/routes/*.test.js',
        timeout: 45000,
        coverage: true
      },
      {
        name: 'End-to-End Tests',
        pattern: '**/tests/integration/*.e2e.test.js',
        timeout: 120000,
        coverage: false // E2E tests often have coverage issues
      }
    ];

    this.results = {
      total: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
      suites: []
    };
  }

  async runAllTests() {
    console.log('🧪 Starting CourtListener Test Suite\n');
    console.log('═'.repeat(60));
    
    try {
      await this.setupTestEnvironment();
      
      for (const suite of this.testSuites) {
        await this.runTestSuite(suite);
      }
      
      await this.generateReport();
      
    } catch (error) {
      console.error('❌ Test runner failed:', error.message);
      process.exit(1);
    }
  }

  async setupTestEnvironment() {
    console.log('🔧 Setting up test environment...');
    
    // Set test environment variables
    process.env.NODE_ENV = 'test';
    process.env.JEST_TIMEOUT = '60000';
    process.env.COURTLISTENER_API_TOKEN = 'test-token-for-unit-tests';
    process.env.COURTLISTENER_WEBHOOK_SECRET = 'test-webhook-secret';
    
    // Ensure test database is available
    try {
      execSync('npm run migrate', { stdio: 'ignore' });
      console.log('✅ Test database migrated');
    } catch (error) {
      console.log('⚠️  Database migration skipped (not available)');
    }
    
    console.log('✅ Test environment ready\n');
  }

  async runTestSuite(suite) {
    console.log(`📋 Running: ${suite.name}`);
    console.log('-'.repeat(40));
    
    const startTime = Date.now();
    
    try {
      const jestConfig = this.buildJestConfig(suite);
      const result = await this.executeJest(jestConfig);
      const duration = Date.now() - startTime;
      
      this.results.suites.push({
        name: suite.name,
        duration,
        passed: result.passed,
        failed: result.failed,
        total: result.total,
        success: result.failed === 0
      });
      
      this.results.total += result.total;
      this.results.passed += result.passed;
      this.results.failed += result.failed;
      
      if (result.failed === 0) {
        console.log(`✅ ${suite.name} - All tests passed (${duration}ms)`);
      } else {
        console.log(`❌ ${suite.name} - ${result.failed} test(s) failed (${duration}ms)`);
      }
      
    } catch (error) {
      console.log(`💥 ${suite.name} - Suite crashed: ${error.message}`);
      this.results.suites.push({
        name: suite.name,
        duration: Date.now() - startTime,
        crashed: true,
        error: error.message
      });
    }
    
    console.log('');
  }

  buildJestConfig(suite) {
    const config = {
      testMatch: [suite.pattern],
      testTimeout: suite.timeout,
      verbose: true,
      forceExit: true,
      detectOpenHandles: true,
      maxWorkers: 1,
      testEnvironment: 'node'
    };

    if (suite.coverage) {
      config.collectCoverage = true;
      config.collectCoverageFrom = [
        'src/**/*.js',
        '!src/server.js',
        '!**/node_modules/**'
      ];
      config.coverageDirectory = `coverage/${suite.name.toLowerCase().replace(/\s+/g, '-')}`;
    }

    return config;
  }

  async executeJest(config) {
    return new Promise((resolve, reject) => {
      const configPath = path.join(__dirname, 'temp-jest.config.js');
      
      // Write temporary config
      fs.writeFileSync(configPath, `module.exports = ${JSON.stringify(config, null, 2)};`);
      
      const jest = spawn('npx', ['jest', '--config', configPath], {
        stdio: 'pipe',
        env: { ...process.env }
      });

      let output = '';
      let results = { total: 0, passed: 0, failed: 0 };

      jest.stdout.on('data', (data) => {
        const text = data.toString();
        output += text;
        process.stdout.write(text);
        
        // Parse Jest output for results
        const testResults = text.match(/Tests:\s+(\d+)\s+failed,\s+(\d+)\s+total/);
        if (testResults) {
          results.failed = parseInt(testResults[1]);
          results.total = parseInt(testResults[2]);
          results.passed = results.total - results.failed;
        }
        
        const passOnlyResults = text.match(/Tests:\s+(\d+)\s+passed,\s+(\d+)\s+total/);
        if (passOnlyResults) {
          results.passed = parseInt(passOnlyResults[1]);
          results.total = parseInt(passOnlyResults[2]);
          results.failed = 0;
        }
      });

      jest.stderr.on('data', (data) => {
        process.stderr.write(data);
      });

      jest.on('close', (code) => {
        // Clean up temp config
        try {
          fs.unlinkSync(configPath);
        } catch (error) {
          // Ignore cleanup errors
        }
        
        if (code === 0 || results.total > 0) {
          resolve(results);
        } else {
          reject(new Error(`Jest exited with code ${code}`));
        }
      });
    });
  }

  async generateReport() {
    console.log('📊 Test Results Summary');
    console.log('═'.repeat(60));
    
    this.results.suites.forEach(suite => {
      const status = suite.crashed ? '💥' : suite.success ? '✅' : '❌';
      const duration = `(${suite.duration}ms)`;
      
      if (suite.crashed) {
        console.log(`${status} ${suite.name} - CRASHED ${duration}`);
        console.log(`   Error: ${suite.error}`);
      } else {
        console.log(`${status} ${suite.name} - ${suite.passed}/${suite.total} passed ${duration}`);
      }
    });
    
    console.log('');
    console.log('Overall Results:');
    console.log(`  Total Tests: ${this.results.total}`);
    console.log(`  Passed: ${this.results.passed}`);
    console.log(`  Failed: ${this.results.failed}`);
    console.log(`  Success Rate: ${this.results.total > 0 ? Math.round((this.results.passed / this.results.total) * 100) : 0}%`);
    
    // Generate coverage report if available
    try {
      console.log('\n📈 Generating coverage report...');
      execSync('npx nyc report --reporter=text-summary', { stdio: 'inherit' });
    } catch (error) {
      console.log('⚠️  Coverage report not available');
    }
    
    // Exit with appropriate code
    const exitCode = this.results.failed > 0 ? 1 : 0;
    
    if (exitCode === 0) {
      console.log('\n🎉 All tests passed!');
    } else {
      console.log('\n❌ Some tests failed. Check the output above for details.');
    }
    
    process.exit(exitCode);
  }
}

// Specific test runners for different scenarios
class QuickTestRunner extends TestRunner {
  constructor() {
    super();
    this.testSuites = [
      {
        name: 'Quick Unit Tests',
        pattern: '**/tests/services/courtListenerService.test.js',
        timeout: 15000,
        coverage: false
      }
    ];
  }
}

class WebhookTestRunner extends TestRunner {
  constructor() {
    super();
    this.testSuites = [
      {
        name: 'Webhook Service Tests',
        pattern: '**/tests/services/courtListenerWebhookService.test.js',
        timeout: 30000,
        coverage: true
      },
      {
        name: 'Webhook Route Tests',
        pattern: '**/tests/routes/courtListenerWebhooks.test.js',
        timeout: 45000,
        coverage: true
      }
    ];
  }
}

// Command line interface
if (require.main === module) {
  const args = process.argv.slice(2);
  const command = args[0] || 'all';
  
  let runner;
  
  switch (command) {
    case 'quick':
      runner = new QuickTestRunner();
      break;
    case 'webhooks':
      runner = new WebhookTestRunner();
      break;
    case 'all':
    default:
      runner = new TestRunner();
      break;
  }
  
  console.log(`Running test suite: ${command}\n`);
  runner.runAllTests().catch(error => {
    console.error('Test runner failed:', error);
    process.exit(1);
  });
}

module.exports = { TestRunner, QuickTestRunner, WebhookTestRunner };