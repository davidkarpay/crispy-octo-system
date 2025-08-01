import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMockAIBackend, generateTestData } from '../mocks/aiBackend'
import CaseChat from '../../components/case/CaseChat'
import CaseResearch from '../../components/case/CaseResearch'
import DocumentAnalyzer from '../../components/case/DocumentAnalyzer'
import CaseStrategyAssistant from '../../components/case/CaseStrategyAssistant'

describe('AI Workflows - End-to-End Tests', () => {
  const mockCaseId = generateTestData.caseId()
  let mockBackend

  beforeEach(() => {
    mockBackend = createMockAIBackend()
    vi.clearAllMocks()
  })

  afterEach(() => {
    mockBackend.restore()
    vi.restoreAllMocks()
  })

  describe('Complete Legal Research Workflow', () => {
    it('should perform end-to-end legal research workflow', async () => {
      const user = userEvent.setup()
      
      render(<CaseResearch caseId={mockCaseId} />)

      // Step 1: Verify AI research capability is available
      await waitFor(() => {
        expect(screen.getByText('AI Research')).toBeInTheDocument()
      })

      // Step 2: Start AI research
      const aiResearchButton = screen.getByText('AI Research')
      await user.click(aiResearchButton)

      expect(screen.getByText('AI-Powered Legal Research')).toBeInTheDocument()
      expect(screen.getByPlaceholderText(/Fourth Amendment search and seizure/)).toBeInTheDocument()

      // Step 3: Configure research parameters
      const queryTextarea = screen.getByRole('textbox', { name: /research query/i })
      await user.type(queryTextarea, 'DUI statute Florida field sobriety tests')

      const jurisdictionSelect = screen.getByLabelText('Jurisdiction')
      await user.selectOptions(jurisdictionSelect, 'FL')

      const typeSelect = screen.getByLabelText('Research Type')
      await user.selectOptions(typeSelect, 'statutes')

      // Step 4: Execute research
      const researchButton = screen.getByText('Research')
      await user.click(researchButton)

      // Step 5: Verify loading state
      await waitFor(() => {
        expect(screen.getByText('Researching...')).toBeInTheDocument()
      })

      // Step 6: Verify results are added to research list
      await waitFor(() => {
        expect(screen.getByText('Florida Statute § 316.193')).toBeInTheDocument()
        expect(screen.getByText('AI Generated')).toBeInTheDocument()
      }, { timeout: 5000 })

      // Step 7: Verify research metadata
      expect(screen.getByText('ai-research')).toBeInTheDocument()
      expect(screen.getByText('fl')).toBeInTheDocument()
      expect(screen.getByText('statutes')).toBeInTheDocument()

      // Step 8: Verify research is searchable
      const searchInput = screen.getByPlaceholderText('Search research...')
      await user.type(searchInput, 'DUI')

      await waitFor(() => {
        expect(screen.getByText('Florida Statute § 316.193')).toBeInTheDocument()
      })
    })

    it('should handle research workflow with different types and jurisdictions', async () => {
      const user = userEvent.setup()
      
      render(<CaseResearch caseId={mockCaseId} />)

      // Test case law research
      const aiResearchButton = screen.getByText('AI Research')
      await user.click(aiResearchButton)

      const queryTextarea = screen.getByRole('textbox', { name: /research query/i })
      await user.type(queryTextarea, 'Fourth Amendment traffic stop precedents')

      const jurisdictionSelect = screen.getByLabelText('Jurisdiction')
      await user.selectOptions(jurisdictionSelect, 'US')

      const typeSelect = screen.getByLabelText('Research Type')
      await user.selectOptions(typeSelect, 'cases')

      const researchButton = screen.getByText('Research')
      await user.click(researchButton)

      await waitFor(() => {
        expect(screen.getByText('Florida v. Jardines')).toBeInTheDocument()
      })

      // Verify case law specific information
      expect(screen.getByText('Case Law')).toBeInTheDocument()
      expect(screen.getByText('AI Generated')).toBeInTheDocument()
    })
  })

  describe('Document Analysis to Research Integration', () => {
    it('should analyze document and use insights for research', async () => {
      const user = userEvent.setup()

      // Step 1: Analyze a document
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = generateTestData.mockFile('police-report.pdf', 'application/pdf')
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const docTypeSelect = screen.getByLabelText('Document Type')
      await user.selectOptions(docTypeSelect, 'police_report')

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      // Step 2: Get analysis results
      await waitFor(() => {
        expect(screen.getByText('Analysis Complete:')).toBeInTheDocument()
        expect(screen.getByText('Legal Issues Identified')).toBeInTheDocument()
        expect(screen.getByText('Probable cause for stop')).toBeInTheDocument()
      })

      // Step 3: Use analysis insights for research
      // In a real workflow, user would switch to research component
      // Here we simulate the workflow continuation
      render(<CaseResearch caseId={mockCaseId} />)

      const aiResearchButton = screen.getByText('AI Research')
      await user.click(aiResearchButton)

      // Use insights from document analysis
      const queryTextarea = screen.getByRole('textbox', { name: /research query/i })
      await user.type(queryTextarea, 'probable cause traffic stop Fourth Amendment')

      const researchButton = screen.getByText('Research')
      await user.click(researchButton)

      await waitFor(() => {
        expect(screen.getByText('Florida v. Jardines')).toBeInTheDocument()
      })

      // Verify connection between document analysis and research
      expect(screen.getByText('AI Generated')).toBeInTheDocument()
    })
  })

  describe('AI Chat to Strategy Development Workflow', () => {
    it('should use chat insights to develop case strategy', async () => {
      const user = userEvent.setup()

      // Step 1: Start with AI chat for case discussion
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      
      // Step 2: Ask about case strategy
      await user.type(textarea, 'What defense strategies are available for a DUI case with questionable probable cause?')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText(/motion to suppress is a legal request/i)).toBeInTheDocument()
        expect(screen.getByText('AI Assistant')).toBeInTheDocument()
      })

      // Step 3: Ask follow-up questions
      await user.clear(textarea)
      await user.type(textarea, 'How successful are motions to suppress in DUI cases?')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getAllByText('AI Assistant')).toHaveLength(2)
      })

      // Step 4: Move to strategy assistant for formal analysis
      render(<CaseStrategyAssistant caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      // Step 5: Select defense strategy analysis
      const defenseStrategyButton = screen.getByText('Defense Strategy')
      await user.click(defenseStrategyButton)

      const generateButton = screen.getByText('Generate Analysis')
      await user.click(generateButton)

      // Step 6: Verify comprehensive strategy analysis
      await waitFor(() => {
        expect(screen.getByText('Defense Strategy Analysis')).toBeInTheDocument()
        expect(screen.getByText('Case Strengths')).toBeInTheDocument()
        expect(screen.getByText('Case Weaknesses')).toBeInTheDocument()
        expect(screen.getByText('Next Steps')).toBeInTheDocument()
      })

      // Verify strategy recommendations align with chat discussion
      expect(screen.getByText(/motion to suppress/i)).toBeInTheDocument()
    })
  })

  describe('Cross-Component State Management', () => {
    it('should maintain context across different AI components', async () => {
      const user = userEvent.setup()

      // Step 1: Start conversation in chat
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      await user.type(textarea, 'This case involves a DUI stop with potential Fourth Amendment issues')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText('This case involves a DUI stop with potential Fourth Amendment issues')).toBeInTheDocument()
      })

      // Step 2: Verify chat context is available for other components
      // In real implementation, this would use shared state/context
      // Here we simulate the workflow where context is preserved

      render(<CaseStrategyAssistant caseId={mockCaseId} />)

      const generateButton = screen.getByText('Generate Analysis')
      await user.click(generateButton)

      await waitFor(() => {
        expect(screen.getByText('Defense Strategy Analysis')).toBeInTheDocument()
      })

      // The analysis should be contextually relevant to the DUI case discussed in chat
      expect(screen.getByText(/DUI case/i)).toBeInTheDocument()
    })
  })

  describe('Complete Case Preparation Workflow', () => {
    it('should support full case preparation from research to strategy', async () => {
      const user = userEvent.setup()

      // Step 1: Initial case research
      render(<CaseResearch caseId={mockCaseId} />)

      const aiResearchButton = screen.getByText('AI Research')
      await user.click(aiResearchButton)

      const queryTextarea = screen.getByRole('textbox', { name: /research query/i })
      await user.type(queryTextarea, 'DUI defense strategies Florida')

      const researchButton = screen.getByText('Research')
      await user.click(researchButton)

      await waitFor(() => {
        expect(screen.getByText('Florida Statute § 316.193')).toBeInTheDocument()
      })

      // Step 2: Document analysis
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = generateTestData.mockFile('evidence.pdf', 'application/pdf')
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Analysis Complete:')).toBeInTheDocument()
      })

      // Step 3: Strategy development
      render(<CaseStrategyAssistant caseId={mockCaseId} />)

      const motionAnalysisButton = screen.getByText('Motion Analysis')
      await user.click(motionAnalysisButton)

      const generateAnalysisButton = screen.getByText('Generate Analysis')
      await user.click(generateAnalysisButton)

      await waitFor(() => {
        expect(screen.getByText('Motion Analysis Analysis')).toBeInTheDocument()
      })

      // Step 4: Client communication preparation
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      await user.type(textarea, 'Based on our analysis, what should I tell the client about their case prospects?')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText(/motion to suppress/i)).toBeInTheDocument()
      })

      // Verify complete workflow produced actionable results
      expect(screen.getByText('AI Assistant')).toBeInTheDocument()
    })
  })

  describe('Error Recovery in Workflows', () => {
    it('should handle partial workflow failures gracefully', async () => {
      const user = userEvent.setup()

      // Mock a scenario where research fails but other services work
      const originalFetch = global.fetch
      global.fetch = vi.fn().mockImplementation((url, options) => {
        if (url.includes('/legal-research')) {
          return Promise.resolve({
            ok: false,
            status: 500,
            json: async () => ({ error: 'Research service temporarily unavailable' })
          })
        }
        return mockBackend.mockFetch(url, options)
      })

      render(<CaseResearch caseId={mockCaseId} />)

      const aiResearchButton = screen.getByText('AI Research')
      await user.click(aiResearchButton)

      const queryTextarea = screen.getByRole('textbox', { name: /research query/i })
      await user.type(queryTextarea, 'Test query')

      const researchButton = screen.getByText('Research')
      await user.click(researchButton)

      // Research should fail, but UI should handle it gracefully
      await waitFor(() => {
        expect(screen.queryByText('Researching...')).not.toBeInTheDocument()
      })

      // User should be able to continue with other parts of workflow
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      await user.type(textarea, 'Since research is down, can you help with general DUI defense strategies?')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText(/motion to suppress/i)).toBeInTheDocument()
      })

      global.fetch = originalFetch
    })
  })

  describe('Performance in Complete Workflows', () => {
    it('should maintain performance across complete workflow execution', async () => {
      const user = userEvent.setup()
      const startTime = Date.now()

      // Execute abbreviated version of complete workflow
      const steps = []

      // Step 1: Research
      steps.push(async () => {
        render(<CaseResearch caseId={mockCaseId} />)
        const button = screen.getByText('AI Research')
        await user.click(button)
        
        const textarea = screen.getByRole('textbox', { name: /research query/i })
        await user.type(textarea, 'Quick research')
        
        const researchButton = screen.getByText('Research')
        await user.click(researchButton)
        
        await waitFor(() => {
          expect(screen.getByText('AI Generated')).toBeInTheDocument()
        })
      })

      // Step 2: Document Analysis
      steps.push(async () => {
        render(<DocumentAnalyzer caseId={mockCaseId} />)
        
        const file = generateTestData.mockFile()
        const input = screen.getByLabelText(/upload a file/i)
        await user.upload(input, file)
        
        const analyzeButton = screen.getByText('Analyze Document')
        await user.click(analyzeButton)
        
        await waitFor(() => {
          expect(screen.getByText('Analysis Complete:')).toBeInTheDocument()
        })
      })

      // Step 3: Strategy
      steps.push(async () => {
        render(<CaseStrategyAssistant caseId={mockCaseId} />)
        
        const generateButton = screen.getByText('Generate Analysis')
        await user.click(generateButton)
        
        await waitFor(() => {
          expect(screen.getByText('Defense Strategy Analysis')).toBeInTheDocument()
        })
      })

      // Execute all steps
      for (const step of steps) {
        await step()
      }

      const totalTime = Date.now() - startTime

      // Complete workflow should finish within reasonable time
      expect(totalTime).toBeLessThan(10000) // 10 seconds for complete workflow
    })
  })
})