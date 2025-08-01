import { vi } from 'vitest'

// Mock responses for different AI endpoints
export const mockResponses = {
  health: {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      vector_store: true,
      legal_research: true,
      document_processor: true,
      transcript_processor: true,
      case_analyzer: true
    },
    database: true,
    ollama: true
  },

  qa: {
    answer: 'A motion to suppress is a legal request to exclude evidence from trial based on constitutional violations.',
    sources: [
      'Florida Rules of Criminal Procedure 3.190',
      'Fourth Amendment to the U.S. Constitution',
      'Terry v. Ohio, 392 U.S. 1 (1968)'
    ],
    confidence: 0.89,
    context_used: 5
  },

  legalResearch: {
    results: [
      {
        title: 'Florida Statute § 316.193',
        citation: 'Fla. Stat. § 316.193',
        summary: 'Driving under the influence; penalties',
        text: 'A person is guilty of the offense of driving under the influence...',
        relevance: 'high',
        source: 'Florida Statutes',
        url: 'http://www.leg.state.fl.us/Statutes/'
      },
      {
        title: 'Florida v. Jardines',
        citation: '569 U.S. 1 (2013)',
        summary: 'Supreme Court case on Fourth Amendment protections',
        text: 'A police officer\'s use of a drug-sniffing dog on a homeowner\'s porch...',
        relevance: 'medium',
        source: 'U.S. Supreme Court',
        url: 'https://supreme.justia.com/cases/federal/us/569/1/'
      }
    ],
    query: 'DUI statute Florida',
    jurisdiction: 'FL',
    type: 'statutes'
  },

  documentProcess: {
    success: true,
    content: 'POLICE INCIDENT REPORT\n\nDate: July 15, 2024\nTime: 02:30 AM\nLocation: Main St & 1st Ave\n\nSUMMARY:\nOfficer initiated traffic stop for suspected DUI...',
    summary: 'Police incident report documenting a DUI traffic stop with field sobriety tests and arrest.',
    key_points: [
      'Traffic stop initiated at 2:30 AM on Main Street',
      'Driver exhibited signs of impairment (bloodshot eyes, alcohol odor)',
      'Field sobriety tests administered and failed',
      'Breathalyzer test refused by suspect',
      'Arrest made for DUI and transported to county jail'
    ],
    legal_issues: [
      'Probable cause for initial traffic stop',
      'Proper administration of field sobriety tests',
      'Miranda rights advisement timing',
      'Chain of custody for evidence collection',
      'Breathalyzer refusal implications'
    ],
    recommendations: [
      'Review dash cam footage for probable cause analysis',
      'Challenge field sobriety test administration',
      'Investigate officer training and certification',
      'File motion to suppress if constitutional violations found',
      'Consider plea negotiations based on evidence strength'
    ],
    confidence: 0.87,
    processing_time: 2.3
  },

  caseAnalysis: {
    summary: 'DUI case with potential Fourth Amendment issues and procedural concerns.',
    key_findings: [
      'Traffic stop appears to lack reasonable articulable suspicion',
      'Field sobriety tests may have been improperly administered',
      'No breath or blood test results available',
      'Officer body camera footage exists but not yet reviewed'
    ],
    recommendations: [
      'File motion to suppress evidence from traffic stop',
      'Challenge admissibility of field sobriety tests',
      'Request all video evidence including dash cam and body cam',
      'Investigate officer\'s training records and DUI arrest history',
      'Consider negotiating to lesser charge based on evidence gaps'
    ],
    strengths: [
      'No chemical test results to overcome',
      'Potential Fourth Amendment violations',
      'Client has clean driving record',
      'Stop occurred in low-traffic area with minimal witnesses'
    ],
    weaknesses: [
      'Officer observed signs of impairment',
      'Client failed field sobriety tests',
      'Client was cooperative during stop',
      'No obvious medical conditions affecting coordination'
    ],
    risks: [
      'Strong prosecution case if motion to suppress fails',
      'License suspension consequences',
      'Potential jail time for DUI conviction',
      'Increased insurance rates and costs'
    ],
    next_steps: [
      'Obtain all police reports and video evidence',
      'Schedule motion to suppress hearing',
      'Interview client about medical conditions or medications',
      'Research officer\'s DUI arrest patterns and training',
      'Prepare for plea negotiations as backup strategy'
    ],
    confidence: 0.82,
    analysis_type: 'defense_strategy'
  },

  motionGenerate: {
    motion: `MOTION TO SUPPRESS EVIDENCE

TO THE HONORABLE COURT:

COMES NOW, the Defendant, by and through undersigned counsel, and respectfully moves this Honorable Court to suppress all evidence obtained as a result of the unlawful traffic stop on July 15, 2024, and in support thereof states:

1. On July 15, 2024, at approximately 2:30 AM, Defendant was operating a motor vehicle on Main Street when stopped by law enforcement.

2. The stop was conducted without reasonable articulable suspicion of criminal activity or traffic violation, in violation of the Fourth Amendment to the United States Constitution and Article I, Section 12 of the Florida Constitution.

3. All evidence obtained as a result of this unlawful stop, including observations of the defendant's appearance, performance on field sobriety exercises, and statements made, were the product of the illegal seizure and must be suppressed as "fruit of the poisonous tree."

WHEREFORE, Defendant respectfully requests that this Honorable Court grant this Motion and suppress all evidence obtained as a result of the unlawful traffic stop.

Respectfully submitted,
[Attorney Name]
Florida Bar No. [Number]`,
    type: 'suppress',
    case_id: 'case-123'
  }
}

// Create mock server handlers
export const createMockAIBackend = () => {
  const originalFetch = global.fetch

  const mockFetch = vi.fn().mockImplementation(async (url, options) => {
    const endpoint = url.split('/').pop()
    const method = options?.method || 'GET'

    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 100))

    switch (true) {
      case url.includes('/health'):
        return {
          ok: true,
          status: 200,
          json: async () => mockResponses.health
        }

      case url.includes('/qa') && method === 'POST':
        const qaBody = JSON.parse(options.body)
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...mockResponses.qa,
            // Customize response based on question
            answer: qaBody.question.toLowerCase().includes('motion to suppress') 
              ? 'A motion to suppress is a legal request to exclude evidence from trial based on constitutional violations.'
              : mockResponses.qa.answer
          })
        }

      case url.includes('/legal-research') && method === 'POST':
        const researchBody = JSON.parse(options.body)
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...mockResponses.legalResearch,
            query: researchBody.query,
            jurisdiction: researchBody.jurisdiction,
            type: researchBody.type
          })
        }

      case url.includes('/document/process') && method === 'POST':
        return {
          ok: true,
          status: 200,
          json: async () => mockResponses.documentProcess
        }

      case url.includes('/case/analyze') && method === 'POST':
        const analysisBody = JSON.parse(options.body)
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...mockResponses.caseAnalysis,
            analysis_type: analysisBody.type
          })
        }

      case url.includes('/motion/generate') && method === 'POST':
        const motionBody = JSON.parse(options.body)
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ...mockResponses.motionGenerate,
            type: motionBody.type,
            case_id: motionBody.case_id
          })
        }

      default:
        return {
          ok: false,
          status: 404,
          json: async () => ({ error: 'Endpoint not found' })
        }
    }
  })

  global.fetch = mockFetch

  return {
    restore: () => {
      global.fetch = originalFetch
    },
    mockFetch
  }
}

// Error scenarios for testing
export const createErrorScenarios = () => {
  return {
    networkError: () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Network error'))
    },
    
    serverError: () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ error: 'Internal server error' })
      })
    },
    
    timeout: () => {
      global.fetch = vi.fn().mockImplementation(() => 
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Request timeout')), 5000)
        )
      )
    },
    
    malformedResponse: () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error('Invalid JSON')
        }
      })
    },
    
    serviceUnavailable: () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ error: 'Service unavailable' })
      })
    }
  }
}

// Test data generators
export const generateTestData = {
  caseId: () => `test-case-${Date.now()}`,
  
  mockFile: (name = 'test.pdf', type = 'application/pdf', content = 'test content') => {
    return new File([content], name, { type })
  },
  
  legalQuestion: () => {
    const questions = [
      'What is a motion to suppress?',
      'What are the elements of burglary in Florida?',
      'How do I challenge probable cause?',
      'What is the exclusionary rule?',
      'Can I file a motion to dismiss?'
    ]
    return questions[Math.floor(Math.random() * questions.length)]
  },
  
  researchQuery: () => {
    const queries = [
      'DUI statute Florida',
      'Fourth Amendment search and seizure',
      'Miranda rights requirements',
      'Probable cause traffic stop',
      'Field sobriety test reliability'
    ]
    return queries[Math.floor(Math.random() * queries.length)]
  }
}

// Integration test helpers
export const aiTestHelpers = {
  // Wait for AI response to complete
  waitForAIResponse: async (timeout = 5000) => {
    return new Promise((resolve) => {
      setTimeout(resolve, timeout)
    })
  },
  
  // Simulate typing with realistic delays
  typeSlowly: async (user, element, text, delay = 50) => {
    for (const char of text) {
      await user.type(element, char)
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  },
  
  // Check for loading states
  expectLoadingState: (screen) => {
    expect(
      screen.getByText(/thinking|analyzing|processing|loading/i)
    ).toBeInTheDocument()
  },
  
  // Verify error handling
  expectErrorState: (screen, errorMessage) => {
    expect(screen.getByText(errorMessage)).toBeInTheDocument()
  }
}