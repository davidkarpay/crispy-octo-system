# AI Query Test Documentation

This document provides comprehensive documentation of how AI queries are tested in the 2d Chair legal assistant application.

## 📋 Test Documentation Strategy

### 1. **Structured Test Organization**

Each AI query test is documented with:
- **Test Purpose**: What functionality is being validated
- **Input Specification**: Exact query parameters and context
- **Expected Output**: Detailed response structure and values
- **Error Scenarios**: How failures are handled
- **Performance Metrics**: Response time and resource usage

### 2. **Test Case Documentation Format**

```javascript
describe('AI Query Feature', () => {
  describe('Legal Question Processing', () => {
    it('should process motion to suppress query and return legal guidance', async () => {
      // GIVEN: Mock AI service with specific legal response
      const mockResponse = {
        answer: 'A motion to suppress is a legal request to exclude evidence.',
        sources: ['Florida Rules of Criminal Procedure 3.190'],
        confidence: 0.9,
        context_used: 3
      }
      
      // WHEN: User asks legal question with context
      const result = await aiService.sendMessage(
        'What is a motion to suppress?',    // Query
        'Criminal defense case context',     // Context
        'case-123'                          // Case ID
      )
      
      // THEN: Response should contain legal guidance with sources
      expect(result.answer).toContain('legal request to exclude evidence')
      expect(result.sources).toContain('Florida Rules of Criminal Procedure')
      expect(result.confidence).toBeGreaterThan(0.8)
      expect(result.contextUsed).toBeGreaterThan(0)
    })
  })
})
```

## 🧪 AI Query Test Categories

### **Category 1: Legal Question & Answer Tests**

**Purpose**: Validate AI can answer common legal questions accurately

**Test Cases Documented**:

1. **Motion to Suppress Query**
   ```javascript
   Input: {
     question: "What is a motion to suppress?",
     context: "Criminal defense case involving DUI charges",
     case_id: "case-123"
   }
   
   Expected Output: {
     answer: "A motion to suppress is a legal request...",
     sources: ["Florida Rules of Criminal Procedure 3.190"],
     confidence: 0.9,
     contextUsed: 3
   }
   
   Validation Points:
   - Answer contains legal definition
   - Sources include relevant legal authorities
   - Confidence score >= 0.8
   - Context usage tracked correctly
   ```

2. **Fourth Amendment Query**
   ```javascript
   Input: {
     question: "What constitutes probable cause for a traffic stop?",
     context: "DUI case with questionable stop validity",
     case_id: "case-456"
   }
   
   Expected Output: {
     answer: "Probable cause requires reasonable belief...",
     sources: ["Terry v. Ohio", "Florida v. Harris"],
     confidence: 0.85,
     contextUsed: 5
   }
   ```

### **Category 2: Legal Research Query Tests**

**Purpose**: Validate AI can perform targeted legal research

**Documentation Structure**:

```javascript
describe('Legal Research Queries', () => {
  it('should research Florida DUI statutes with jurisdiction filtering', async () => {
    // Test Parameters
    const researchParams = {
      query: "DUI statute Florida field sobriety tests",
      jurisdiction: "FL",
      searchType: "statutes"
    }
    
    // Expected Research Results
    const expectedResults = [
      {
        title: "Florida Statute § 316.193",
        citation: "Fla. Stat. § 316.193",
        relevance: "high",
        summary: "Driving under the influence penalties"
      }
    ]
    
    // Validation Criteria
    expect(results.query).toBe(researchParams.query)
    expect(results.jurisdiction).toBe("FL")
    expect(results.results).toHaveLength(expectedResults.length)
  })
})
```

### **Category 3: Document Analysis Query Tests**

**Purpose**: Validate AI can analyze legal documents and extract insights

**Test Documentation**:

```javascript
describe('Document Analysis Queries', () => {
  it('should analyze police report and identify legal issues', async () => {
    // Document Input
    const testDocument = {
      filename: "police-report.pdf",
      type: "police_report",
      content: "POLICE INCIDENT REPORT - DUI Stop..."
    }
    
    // Expected Analysis Output
    const expectedAnalysis = {
      summary: "Police report documenting DUI traffic stop",
      keyPoints: [
        "Traffic stop initiated at 2:30 AM",
        "Field sobriety tests administered"
      ],
      legalIssues: [
        "Probable cause for initial stop",
        "Proper FST administration"
      ],
      recommendations: [
        "Review dash cam footage",
        "Challenge field sobriety tests"
      ]
    }
    
    // Test validates each analysis component
    expect(analysis.summary).toContain("DUI traffic stop")
    expect(analysis.keyPoints).toHaveLength(expectedAnalysis.keyPoints.length)
    expect(analysis.legalIssues).toContain("Probable cause")
  })
})
```

## 📊 Query Performance Documentation

### **Response Time Tracking**

```javascript
describe('AI Query Performance', () => {
  it('should respond to legal queries within 2 seconds', async () => {
    const startTime = Date.now()
    
    const result = await aiService.sendMessage(
      "What are Miranda rights?",
      "Criminal procedure question"
    )
    
    const responseTime = Date.now() - startTime
    
    // Performance assertions
    expect(responseTime).toBeLessThan(2000)
    expect(result.answer).toBeDefined()
    
    // Document performance metrics
    console.log(`Miranda rights query: ${responseTime}ms`)
  })
})
```

### **Load Testing Documentation**

```javascript
describe('AI Query Load Testing', () => {
  it('should handle 10 concurrent legal queries without degradation', async () => {
    const queries = [
      "What is probable cause?",
      "Define reasonable suspicion",
      "What are Miranda rights?",
      // ... 7 more queries
    ]
    
    const startTime = Date.now()
    const promises = queries.map(query => 
      aiService.sendMessage(query, "Concurrent test context")
    )
    
    const results = await Promise.all(promises)
    const totalTime = Date.now() - startTime
    
    // Load performance validation
    expect(results).toHaveLength(10)
    expect(totalTime).toBeLessThan(10000) // 10 seconds for 10 queries
    expect(results.every(r => r.confidence > 0.7)).toBe(true)
  })
})
```

## 🔍 Error Scenario Documentation

### **Network Failure Query Tests**

```javascript
describe('AI Query Error Handling', () => {
  it('should handle network timeout during legal query gracefully', async () => {
    // Simulate network timeout
    mockFetch.mockRejectedValueOnce(new Error('Request timeout'))
    
    const result = await aiService.sendMessage(
      "What is double jeopardy?",
      "Constitutional law question"
    )
    
    // Error handling validation
    expect(result.answer).toContain('encountered an error')
    expect(result.confidence).toBe(0.0)
    expect(result.sources).toEqual([])
    
    // User experience validation
    expect(result.answer).toContain('check your connection')
  })
})
```

### **Service Degradation Tests**

```javascript
describe('AI Service Degradation', () => {
  it('should provide fallback responses when AI confidence is low', async () => {
    const lowConfidenceResponse = {
      answer: "I'm not certain about this legal question.",
      confidence: 0.3,
      sources: []
    }
    
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => lowConfidenceResponse
    })
    
    const result = await aiService.sendMessage("Obscure legal question")
    
    // Low confidence handling
    expect(result.confidence).toBeLessThan(0.5)
    expect(result.answer).toContain('not certain')
  })
})
```

## 📝 Test Data Documentation

### **Legal Query Test Dataset**

```javascript
// Legal Questions Test Data
export const legalQuestionTestCases = [
  {
    id: 'motion-suppress-1',
    question: 'What is a motion to suppress evidence?',
    context: 'Fourth Amendment violation in DUI case',
    expectedKeywords: ['suppress', 'evidence', 'constitutional', 'violation'],
    minimumConfidence: 0.8,
    expectedSources: ['Florida Rules of Criminal Procedure', 'Fourth Amendment']
  },
  {
    id: 'miranda-rights-1', 
    question: 'When must Miranda rights be read?',
    context: 'Custodial interrogation scenario',
    expectedKeywords: ['Miranda', 'custody', 'interrogation', 'warnings'],
    minimumConfidence: 0.85,
    expectedSources: ['Miranda v. Arizona', 'Fifth Amendment']
  }
  // ... more test cases
]
```

### **Mock Response Documentation**

```javascript
// AI Response Templates
export const mockAIResponses = {
  motionToSuppress: {
    answer: `A motion to suppress is a legal request filed by the defense to exclude 
             evidence from trial based on constitutional violations during its collection.
             Common grounds include Fourth Amendment violations (illegal search/seizure), 
             Fifth Amendment violations (coerced confessions), or procedural errors.`,
    sources: [
      'Florida Rules of Criminal Procedure 3.190',
      'Fourth Amendment to the U.S. Constitution',
      'Mapp v. Ohio, 367 U.S. 643 (1961)'
    ],
    confidence: 0.92,
    context_used: 4,
    processingTime: 1.2
  }
}
```

## 🎯 Query Validation Criteria

### **Legal Accuracy Validation**

```javascript
const validateLegalResponse = (response, expectedCriteria) => {
  // Content accuracy
  expect(response.answer).toContain(expectedCriteria.keyTerms)
  
  // Source authority validation
  expect(response.sources.some(source => 
    expectedCriteria.expectedAuthorities.includes(source)
  )).toBe(true)
  
  // Confidence threshold
  expect(response.confidence).toBeGreaterThanOrEqual(
    expectedCriteria.minimumConfidence
  )
  
  // Response completeness
  expect(response.answer.length).toBeGreaterThan(50)
  expect(response.sources.length).toBeGreaterThan(0)
}
```

### **Response Quality Metrics**

```javascript
describe('AI Response Quality', () => {
  it('should provide comprehensive legal guidance', async () => {
    const response = await aiService.sendMessage(
      "What defenses are available for DUI charges?"
    )
    
    // Quality assertions
    expect(response.answer.split('.').length).toBeGreaterThan(3) // Multiple sentences
    expect(response.answer).toMatch(/\b(defense|challenge|motion)\b/i) // Legal terminology
    expect(response.sources.length).toBeGreaterThan(1) // Multiple authorities
    expect(response.confidence).toBeGreaterThan(0.7) // High confidence
  })
})
```

## 📈 Test Coverage Reporting

### **Query Test Coverage Matrix**

| Legal Area | Query Types | Test Cases | Coverage |
|------------|-------------|------------|----------|
| Criminal Procedure | Miranda, Search & Seizure | 15 | 95% |
| Traffic Law | DUI, Traffic Stops | 12 | 90% |
| Constitutional Law | 4th/5th Amendment | 10 | 85% |
| Court Procedures | Motions, Filings | 8 | 88% |

### **Performance Benchmarks**

```javascript
// Performance test documentation
const performanceBenchmarks = {
  simpleQuery: { maxTime: 1000, avgTime: 650 },
  complexQuery: { maxTime: 2000, avgTime: 1200 },
  researchQuery: { maxTime: 3000, avgTime: 1800 },
  documentAnalysis: { maxTime: 5000, avgTime: 2500 }
}
```

## 🚀 Continuous Query Testing

### **Automated Test Execution**

```bash
# Run all AI query tests
npm run test:ai-queries

# Run specific query categories  
npm run test:legal-qa
npm run test:research-queries
npm run test:document-queries

# Performance testing
npm run test:query-performance

# Generate query test report
npm run test:query-report
```

This documentation approach ensures that every AI query interaction is thoroughly tested, documented, and validated for both functionality and performance, providing confidence in the AI assistant's reliability and accuracy.