#!/usr/bin/env node

/**
 * Security Testing Runner for Legal Compliance
 * 
 * Runs comprehensive security tests for the case management system
 * to ensure compliance with legal and regulatory requirements.
 */

const SecurityTestSuite = require('./security-tests');
const app = require('../../backend/src/server');
const fs = require('fs').promises;
const path = require('path');

async function runSecurityTests() {
  console.log('🔒 Second Chair - Security Testing Suite');
  console.log('=====================================\n');

  try {
    // Initialize security test suite
    const securityTests = new SecurityTestSuite(app, {
      enableDestructiveTests: process.env.ENABLE_DESTRUCTIVE_TESTS === 'true',
      testDataRetention: process.env.TEST_DATA_RETENTION === 'true'
    });

    // Run all security tests
    const report = await securityTests.runAllSecurityTests();

    // Save report to file
    const reportPath = path.join(__dirname, 'reports', `security-report-${Date.now()}.json`);
    await fs.mkdir(path.dirname(reportPath), { recursive: true });
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2));

    console.log(`\n📄 Security report saved to: ${reportPath}`);

    // Exit with appropriate code
    const exitCode = report.summary.failed > 0 ? 1 : 0;
    
    if (exitCode === 0) {
      console.log('\n✅ All security tests passed!');
    } else {
      console.log('\n❌ Some security tests failed. Review the report for details.');
    }

    process.exit(exitCode);

  } catch (error) {
    console.error('\n🚨 Security testing failed:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n🛑 Security testing interrupted');
  process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('\n\n🛑 Security testing terminated');
  process.exit(1);
});

// Run the tests
if (require.main === module) {
  runSecurityTests();
}

module.exports = { runSecurityTests };