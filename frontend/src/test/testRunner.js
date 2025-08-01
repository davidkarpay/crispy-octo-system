#!/usr/bin/env node

/**
 * Test Runner for AI-Powered Legal Assistant Features
 * 
 * This script provides organized test execution for different test categories
 * and generates comprehensive reports for TDD development.
 */

import { exec } from 'child_process'
import { promisify } from 'util'
import fs from 'fs/promises'
import path from 'path'

const execAsync = promisify(exec)

const TEST_CATEGORIES = {
  unit: {
    name: 'Unit Tests',
    patterns: [
      'src/services/__tests__/*.test.js',
      'src/utils/__tests__/*.test.js',
      'src/components/**/__tests__/*.test.jsx'
    ],
    description: 'Individual component and service tests'
  },
  integration: {
    name: 'Integration Tests',
    patterns: [
      'src/components/case/__tests__/*.test.jsx'
    ],
    description: 'Component integration with AI services'
  },
  e2e: {
    name: 'End-to-End Tests',
    patterns: [
      'src/test/e2e/*.test.js'
    ],
    description: 'Complete user workflows with AI features'
  },
  performance: {
    name: 'Performance Tests',
    patterns: [
      'src/test/performance/*.test.js'
    ],
    description: 'AI feature performance and responsiveness'
  },
  errorHandling: {
    name: 'Error Handling Tests',
    patterns: [
      'src/test/scenarios/*.test.js'
    ],
    description: 'Error scenarios and offline functionality'
  },
  ai: {
    name: 'AI Feature Tests',
    patterns: [
      'src/services/__tests__/aiService.test.js',
      'src/components/case/__tests__/CaseChat.test.jsx',
      'src/components/case/__tests__/DocumentAnalyzer.test.jsx',
      'src/test/e2e/aiWorkflows.test.js',
      'src/test/performance/aiPerformance.test.js',
      'src/test/scenarios/aiErrorHandling.test.js'
    ],
    description: 'All AI-related functionality tests'
  }
}

class TestRunner {
  constructor() {
    this.results = {
      categories: {},
      summary: {
        total: 0,
        passed: 0,
        failed: 0,
        skipped: 0,
        startTime: null,
        endTime: null
      }
    }
  }

  async runCategory(categoryName, options = {}) {
    const category = TEST_CATEGORIES[categoryName]
    if (!category) {
      throw new Error(`Unknown test category: ${categoryName}`)
    }

    console.log(`\n🧪 Running ${category.name}`)
    console.log(`📋 ${category.description}`)
    console.log('─'.repeat(60))

    const startTime = Date.now()
    const patterns = category.patterns.join(' ')
    
    let command = `vitest run ${patterns}`
    
    if (options.coverage) {
      command += ' --coverage'
    }
    
    if (options.reporter) {
      command += ` --reporter=${options.reporter}`
    }

    if (options.verbose) {
      command += ' --verbose'
    }

    try {
      const { stdout, stderr } = await execAsync(command, {
        cwd: process.cwd(),
        env: { ...process.env, NODE_ENV: 'test' }
      })

      const endTime = Date.now()
      const duration = endTime - startTime

      // Parse test results (simplified)
      const results = this.parseTestOutput(stdout)
      
      this.results.categories[categoryName] = {
        ...results,
        duration,
        category: category.name,
        description: category.description
      }

      console.log(`✅ ${category.name} completed in ${duration}ms`)
      console.log(`📊 ${results.passed} passed, ${results.failed} failed, ${results.skipped} skipped`)
      
      return results

    } catch (error) {
      const endTime = Date.now()
      const duration = endTime - startTime

      console.error(`❌ ${category.name} failed:`, error.message)
      
      this.results.categories[categoryName] = {
        passed: 0,
        failed: 1,
        skipped: 0,
        duration,
        category: category.name,
        description: category.description,
        error: error.message
      }

      throw error
    }
  }

  async runAll(options = {}) {
    console.log('🚀 Starting Comprehensive AI Feature Test Suite')
    console.log('=' .repeat(60))
    
    this.results.summary.startTime = Date.now()

    const categories = options.categories || Object.keys(TEST_CATEGORIES)
    const results = {}

    for (const categoryName of categories) {
      try {
        results[categoryName] = await this.runCategory(categoryName, options)
      } catch (error) {
        console.error(`Category ${categoryName} failed, continuing with next...`)
        results[categoryName] = { error: error.message }
      }
    }

    this.results.summary.endTime = Date.now()
    this.generateSummary()
    
    if (options.report) {
      await this.generateReport(options.report)
    }

    return results
  }

  parseTestOutput(output) {
    // Simplified test output parsing
    // In a real implementation, this would parse vitest JSON output
    const lines = output.split('\n')
    
    let passed = 0
    let failed = 0
    let skipped = 0

    for (const line of lines) {
      if (line.includes('✓') || line.includes('PASS')) passed++
      if (line.includes('✗') || line.includes('FAIL')) failed++
      if (line.includes('○') || line.includes('SKIP')) skipped++
    }

    return { passed, failed, skipped, total: passed + failed + skipped }
  }

  generateSummary() {
    console.log('\n📋 Test Summary')
    console.log('=' .repeat(60))

    let totalPassed = 0
    let totalFailed = 0
    let totalSkipped = 0
    let totalDuration = 0

    for (const [categoryName, result] of Object.entries(this.results.categories)) {
      totalPassed += result.passed || 0
      totalFailed += result.failed || 0
      totalSkipped += result.skipped || 0
      totalDuration += result.duration || 0

      const status = result.error ? '❌' : (result.failed === 0 ? '✅' : '⚠️')
      console.log(`${status} ${result.category}: ${result.passed}✓ ${result.failed}✗ ${result.skipped}○ (${result.duration}ms)`)
    }

    const totalTime = this.results.summary.endTime - this.results.summary.startTime

    console.log('─'.repeat(60))
    console.log(`📊 Overall: ${totalPassed} passed, ${totalFailed} failed, ${totalSkipped} skipped`)
    console.log(`⏱️  Total time: ${totalTime}ms`)
    console.log(`🎯 Success rate: ${Math.round((totalPassed / (totalPassed + totalFailed)) * 100)}%`)

    this.results.summary = {
      ...this.results.summary,
      total: totalPassed + totalFailed + totalSkipped,
      passed: totalPassed,
      failed: totalFailed,
      skipped: totalSkipped,
      duration: totalTime,
      successRate: Math.round((totalPassed / (totalPassed + totalFailed)) * 100)
    }
  }

  async generateReport(format = 'json') {
    const reportDir = path.join(process.cwd(), 'test-reports')
    
    try {
      await fs.mkdir(reportDir, { recursive: true })
    } catch (error) {
      // Directory might already exist
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename = `ai-test-report-${timestamp}.${format}`
    const filepath = path.join(reportDir, filename)

    if (format === 'json') {
      await fs.writeFile(filepath, JSON.stringify(this.results, null, 2))
    } else if (format === 'html') {
      const html = this.generateHTMLReport()
      await fs.writeFile(filepath, html)
    }

    console.log(`📄 Report generated: ${filepath}`)
    return filepath
  }

  generateHTMLReport() {
    const { summary, categories } = this.results
    
    return `
<!DOCTYPE html>
<html>
<head>
    <title>AI Feature Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .summary { background: #f5f5f5; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .category { border: 1px solid #ddd; margin: 10px 0; border-radius: 4px; }
        .category-header { background: #333; color: white; padding: 10px; }
        .category-content { padding: 15px; }
        .passed { color: #28a745; }
        .failed { color: #dc3545; }
        .skipped { color: #ffc107; }
        .metric { display: inline-block; margin-right: 20px; }
    </style>
</head>
<body>
    <h1>🤖 AI-Powered Legal Assistant Test Report</h1>
    
    <div class="summary">
        <h2>📊 Summary</h2>
        <div class="metric"><strong>Total Tests:</strong> ${summary.total}</div>
        <div class="metric"><strong class="passed">Passed:</strong> ${summary.passed}</div>
        <div class="metric"><strong class="failed">Failed:</strong> ${summary.failed}</div>
        <div class="metric"><strong class="skipped">Skipped:</strong> ${summary.skipped}</div>
        <div class="metric"><strong>Success Rate:</strong> ${summary.successRate}%</div>
        <div class="metric"><strong>Duration:</strong> ${summary.duration}ms</div>
    </div>

    ${Object.entries(categories).map(([name, result]) => `
        <div class="category">
            <div class="category-header">
                <h3>${result.category}</h3>
            </div>
            <div class="category-content">
                <p>${result.description}</p>
                <div class="metric"><span class="passed">Passed: ${result.passed}</span></div>
                <div class="metric"><span class="failed">Failed: ${result.failed}</span></div>
                <div class="metric"><span class="skipped">Skipped: ${result.skipped}</span></div>
                <div class="metric">Duration: ${result.duration}ms</div>
                ${result.error ? `<p class="failed">Error: ${result.error}</p>` : ''}
            </div>
        </div>
    `).join('')}

    <footer>
        <p>Generated at: ${new Date().toISOString()}</p>
        <p>🚀 2d Chair Legal Assistant - AI Features Test Suite</p>
    </footer>
</body>
</html>
    `
  }
}

// CLI Interface
async function main() {
  const args = process.argv.slice(2)
  const runner = new TestRunner()

  if (args.length === 0) {
    console.log('Usage: node testRunner.js [category] [options]')
    console.log('\nAvailable categories:')
    Object.entries(TEST_CATEGORIES).forEach(([key, category]) => {
      console.log(`  ${key}: ${category.description}`)
    })
    console.log('\nOptions:')
    console.log('  --coverage: Generate coverage report')
    console.log('  --verbose: Verbose output')
    console.log('  --report [format]: Generate report (json|html)')
    console.log('\nExamples:')
    console.log('  node testRunner.js ai --coverage')
    console.log('  node testRunner.js unit --report html')
    console.log('  node testRunner.js all --coverage --report json')
    return
  }

  const category = args[0]
  const options = {
    coverage: args.includes('--coverage'),
    verbose: args.includes('--verbose'),
    report: args.includes('--report') ? args[args.indexOf('--report') + 1] || 'json' : null
  }

  try {
    if (category === 'all') {
      await runner.runAll(options)
    } else if (TEST_CATEGORIES[category]) {
      await runner.runCategory(category, options)
    } else {
      console.error(`Unknown category: ${category}`)
      process.exit(1)
    }
  } catch (error) {
    console.error('Test run failed:', error.message)
    process.exit(1)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main()
}

export { TestRunner, TEST_CATEGORIES }