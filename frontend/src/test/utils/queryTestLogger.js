/**
 * AI Query Test Logger
 * 
 * Provides structured logging and documentation for AI query tests,
 * capturing input parameters, responses, performance metrics, and validation results.
 */

import fs from 'fs/promises'
import path from 'path'

class QueryTestLogger {
  constructor() {
    this.testRun = {
      id: `test-run-${Date.now()}`,
      timestamp: new Date().toISOString(),
      queries: [],
      summary: {
        total: 0,
        passed: 0,
        failed: 0,
        avgResponseTime: 0,
        avgConfidence: 0
      }
    }
  }

  /**
   * Log an AI query test case
   * @param {Object} testCase - Test case details
   * @param {Object} result - Test execution result
   * @param {Object} metrics - Performance metrics
   */
  logQuery(testCase, result, metrics = {}) {
    const queryLog = {
      id: testCase.id || `query-${this.testRun.queries.length + 1}`,
      timestamp: new Date().toISOString(),
      
      // Input documentation
      input: {
        question: testCase.question,
        context: testCase.context,
        caseId: testCase.caseId,
        parameters: testCase.parameters || {}
      },
      
      // Expected results
      expected: {
        keywords: testCase.expectedKeywords || [],
        minimumConfidence: testCase.minimumConfidence || 0.7,
        expectedSources: testCase.expectedSources || [],
        maxResponseTime: testCase.maxResponseTime || 2000
      },
      
      // Actual results
      actual: {
        answer: result.answer,
        sources: result.sources || [],
        confidence: result.confidence || 0,
        contextUsed: result.contextUsed || 0,
        responseTime: metrics.responseTime || 0,
        success: result.success !== false
      },
      
      // Validation results
      validation: {
        contentMatch: this.validateContent(testCase, result),
        sourceMatch: this.validateSources(testCase, result),
        confidencePass: this.validateConfidence(testCase, result),
        performancePass: this.validatePerformance(testCase, metrics),
        overallPass: false // Will be calculated
      },
      
      // Error information (if any)
      error: result.error || null,
      
      // Additional metadata
      metadata: {
        testType: testCase.type || 'legal-qa',
        category: testCase.category || 'general',
        complexity: testCase.complexity || 'medium',
        tags: testCase.tags || []
      }
    }

    // Calculate overall pass/fail
    queryLog.validation.overallPass = 
      queryLog.validation.contentMatch &&
      queryLog.validation.sourceMatch &&
      queryLog.validation.confidencePass &&
      queryLog.validation.performancePass &&
      queryLog.actual.success

    this.testRun.queries.push(queryLog)
    this.updateSummary()

    // Log to console in development
    if (process.env.NODE_ENV === 'test' && process.env.VERBOSE_LOGGING) {
      this.logToConsole(queryLog)
    }

    return queryLog
  }

  /**
   * Validate content matches expected keywords
   */
  validateContent(testCase, result) {
    if (!testCase.expectedKeywords || testCase.expectedKeywords.length === 0) {
      return true
    }

    const answer = (result.answer || '').toLowerCase()
    return testCase.expectedKeywords.some(keyword => 
      answer.includes(keyword.toLowerCase())
    )
  }

  /**
   * Validate sources contain expected authorities
   */
  validateSources(testCase, result) {
    if (!testCase.expectedSources || testCase.expectedSources.length === 0) {
      return true
    }

    const sources = result.sources || []
    return testCase.expectedSources.some(expectedSource =>
      sources.some(source => 
        source.toLowerCase().includes(expectedSource.toLowerCase())
      )
    )
  }

  /**
   * Validate confidence meets minimum threshold
   */
  validateConfidence(testCase, result) {
    const minimumConfidence = testCase.minimumConfidence || 0.7
    return (result.confidence || 0) >= minimumConfidence
  }

  /**
   * Validate performance meets requirements
   */
  validatePerformance(testCase, metrics) {
    const maxResponseTime = testCase.maxResponseTime || 2000
    return (metrics.responseTime || 0) <= maxResponseTime
  }

  /**
   * Update test run summary statistics
   */
  updateSummary() {
    const { queries } = this.testRun
    const passed = queries.filter(q => q.validation.overallPass)
    const failed = queries.filter(q => !q.validation.overallPass)
    
    const totalResponseTime = queries.reduce((sum, q) => sum + (q.actual.responseTime || 0), 0)
    const totalConfidence = queries.reduce((sum, q) => sum + (q.actual.confidence || 0), 0)

    this.testRun.summary = {
      total: queries.length,
      passed: passed.length,
      failed: failed.length,
      successRate: queries.length > 0 ? (passed.length / queries.length * 100) : 0,
      avgResponseTime: queries.length > 0 ? totalResponseTime / queries.length : 0,
      avgConfidence: queries.length > 0 ? totalConfidence / queries.length : 0,
      categories: this.getCategoryBreakdown(),
      performanceMetrics: this.getPerformanceMetrics()
    }
  }

  /**
   * Get breakdown by test category
   */
  getCategoryBreakdown() {
    const breakdown = {}
    
    this.testRun.queries.forEach(query => {
      const category = query.metadata.category
      if (!breakdown[category]) {
        breakdown[category] = { total: 0, passed: 0, failed: 0 }
      }
      breakdown[category].total++
      if (query.validation.overallPass) {
        breakdown[category].passed++
      } else {
        breakdown[category].failed++
      }
    })

    return breakdown
  }

  /**
   * Get performance metrics by query type
   */
  getPerformanceMetrics() {
    const metrics = {}
    
    this.testRun.queries.forEach(query => {
      const type = query.metadata.testType
      if (!metrics[type]) {
        metrics[type] = {
          count: 0,
          totalTime: 0,
          avgTime: 0,
          maxTime: 0,
          minTime: Infinity
        }
      }
      
      const responseTime = query.actual.responseTime || 0
      metrics[type].count++
      metrics[type].totalTime += responseTime
      metrics[type].maxTime = Math.max(metrics[type].maxTime, responseTime)
      metrics[type].minTime = Math.min(metrics[type].minTime, responseTime)
      metrics[type].avgTime = metrics[type].totalTime / metrics[type].count
    })

    return metrics
  }

  /**
   * Log query result to console for development
   */
  logToConsole(queryLog) {
    const status = queryLog.validation.overallPass ? '✅' : '❌'
    const confidence = Math.round((queryLog.actual.confidence || 0) * 100)
    const responseTime = queryLog.actual.responseTime || 0

    console.log(`${status} ${queryLog.id}`)
    console.log(`   Q: ${queryLog.input.question}`)
    console.log(`   A: ${(queryLog.actual.answer || '').substring(0, 100)}...`)
    console.log(`   📊 Confidence: ${confidence}% | Time: ${responseTime}ms`)
    
    if (!queryLog.validation.overallPass) {
      console.log(`   ⚠️  Validation failures:`)
      Object.entries(queryLog.validation).forEach(([key, value]) => {
        if (key !== 'overallPass' && !value) {
          console.log(`      - ${key}`)
        }
      })
    }
    
    console.log('') // Empty line for readability
  }

  /**
   * Generate detailed test report
   */
  async generateReport(format = 'json', outputDir = './test-reports') {
    try {
      await fs.mkdir(outputDir, { recursive: true })
    } catch (error) {
      // Directory might already exist
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename = `ai-query-test-${timestamp}.${format}`
    const filepath = path.join(outputDir, filename)

    if (format === 'json') {
      await fs.writeFile(filepath, JSON.stringify(this.testRun, null, 2))
    } else if (format === 'html') {
      const html = this.generateHTMLReport()
      await fs.writeFile(filepath, html)
    } else if (format === 'csv') {
      const csv = this.generateCSVReport()
      await fs.writeFile(filepath, csv)
    }

    return filepath
  }

  /**
   * Generate HTML report
   */
  generateHTMLReport() {
    const { summary, queries } = this.testRun
    
    return `
<!DOCTYPE html>
<html>
<head>
    <title>AI Query Test Report - ${this.testRun.id}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
        .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-bottom: 30px; }
        .metric { background: white; border: 1px solid #dee2e6; padding: 15px; border-radius: 4px; text-align: center; }
        .metric-value { font-size: 2em; font-weight: bold; color: #007bff; }
        .metric-label { color: #6c757d; font-size: 0.9em; }
        .query { border: 1px solid #dee2e6; margin: 10px 0; border-radius: 4px; overflow: hidden; }
        .query-header { background: #f8f9fa; padding: 10px; display: flex; justify-content: space-between; align-items: center; }
        .query-content { padding: 15px; }
        .pass { color: #28a745; }
        .fail { color: #dc3545; }
        .question { font-weight: bold; margin-bottom: 10px; }
        .answer { color: #495057; margin: 10px 0; }
        .sources { background: #e9ecef; padding: 10px; border-radius: 4px; margin: 10px 0; }
        .validation { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-top: 15px; }
        .validation-item { text-align: center; padding: 5px; border-radius: 4px; }
        .validation-pass { background: #d4edda; color: #155724; }
        .validation-fail { background: #f8d7da; color: #721c24; }
    </style>
</head>
<body>
    <div class="header">
        <h1>🤖 AI Query Test Report</h1>
        <p><strong>Test Run:</strong> ${this.testRun.id}</p>
        <p><strong>Generated:</strong> ${new Date(this.testRun.timestamp).toLocaleString()}</p>
    </div>

    <div class="summary">
        <div class="metric">
            <div class="metric-value">${summary.total}</div>
            <div class="metric-label">Total Queries</div>
        </div>
        <div class="metric">
            <div class="metric-value pass">${summary.passed}</div>
            <div class="metric-label">Passed</div>
        </div>
        <div class="metric">
            <div class="metric-value fail">${summary.failed}</div>
            <div class="metric-label">Failed</div>
        </div>
        <div class="metric">
            <div class="metric-value">${Math.round(summary.successRate)}%</div>
            <div class="metric-label">Success Rate</div>
        </div>
        <div class="metric">
            <div class="metric-value">${Math.round(summary.avgResponseTime)}ms</div>
            <div class="metric-label">Avg Response Time</div>
        </div>
        <div class="metric">
            <div class="metric-value">${Math.round(summary.avgConfidence * 100)}%</div>
            <div class="metric-label">Avg Confidence</div>
        </div>
    </div>

    <h2>Query Details</h2>
    ${queries.map(query => `
        <div class="query">
            <div class="query-header">
                <h3>${query.id}</h3>
                <span class="${query.validation.overallPass ? 'pass' : 'fail'}">
                    ${query.validation.overallPass ? '✅ PASS' : '❌ FAIL'}
                </span>
            </div>
            <div class="query-content">
                <div class="question">Q: ${query.input.question}</div>
                <div class="answer">A: ${query.actual.answer || 'No response'}</div>
                
                ${query.actual.sources.length > 0 ? `
                    <div class="sources">
                        <strong>Sources:</strong> ${query.actual.sources.join(', ')}
                    </div>
                ` : ''}
                
                <div class="validation">
                    <div class="validation-item ${query.validation.contentMatch ? 'validation-pass' : 'validation-fail'}">
                        Content Match: ${query.validation.contentMatch ? '✓' : '✗'}
                    </div>
                    <div class="validation-item ${query.validation.sourceMatch ? 'validation-pass' : 'validation-fail'}">
                        Source Match: ${query.validation.sourceMatch ? '✓' : '✗'}
                    </div>
                    <div class="validation-item ${query.validation.confidencePass ? 'validation-pass' : 'validation-fail'}">
                        Confidence: ${Math.round((query.actual.confidence || 0) * 100)}%
                    </div>
                    <div class="validation-item ${query.validation.performancePass ? 'validation-pass' : 'validation-fail'}">
                        Performance: ${query.actual.responseTime || 0}ms
                    </div>
                </div>
            </div>
        </div>
    `).join('')}

    <footer style="margin-top: 40px; text-align: center; color: #6c757d;">
        <p>Generated by 2d Chair AI Query Test Suite</p>
    </footer>
</body>
</html>
    `
  }

  /**
   * Generate CSV report for data analysis
   */
  generateCSVReport() {
    const headers = [
      'ID', 'Question', 'Category', 'Expected_Confidence', 'Actual_Confidence',
      'Response_Time', 'Content_Match', 'Source_Match', 'Performance_Pass',
      'Overall_Pass', 'Answer_Length', 'Source_Count'
    ]

    const rows = this.testRun.queries.map(query => [
      query.id,
      `"${query.input.question.replace(/"/g, '""')}"`,
      query.metadata.category,
      query.expected.minimumConfidence,
      query.actual.confidence || 0,
      query.actual.responseTime || 0,
      query.validation.contentMatch,
      query.validation.sourceMatch,
      query.validation.performancePass,
      query.validation.overallPass,
      (query.actual.answer || '').length,
      (query.actual.sources || []).length
    ])

    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n')
  }

  /**
   * Get current test run data
   */
  getTestRun() {
    return this.testRun
  }

  /**
   * Reset test run for new test session
   */
  reset() {
    this.testRun = {
      id: `test-run-${Date.now()}`,
      timestamp: new Date().toISOString(),
      queries: [],
      summary: {
        total: 0,
        passed: 0,
        failed: 0,
        avgResponseTime: 0,
        avgConfidence: 0
      }
    }
  }
}

// Create singleton instance
const queryTestLogger = new QueryTestLogger()

export default queryTestLogger
export { QueryTestLogger }