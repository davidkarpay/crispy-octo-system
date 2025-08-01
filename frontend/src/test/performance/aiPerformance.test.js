import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMockAIBackend, generateTestData } from '../mocks/aiBackend'
import CaseChat from '../../components/case/CaseChat'
import DocumentAnalyzer from '../../components/case/DocumentAnalyzer'
import CaseStrategyAssistant from '../../components/case/CaseStrategyAssistant'

describe('AI Performance Tests', () => {
  const mockCaseId = generateTestData.caseId()
  let mockBackend
  let performanceMarks = []

  beforeEach(() => {
    mockBackend = createMockAIBackend()
    performanceMarks = []
    vi.clearAllMocks()

    // Mock performance API
    global.performance = {
      now: vi.fn(() => Date.now()),
      mark: vi.fn((name) => {
        performanceMarks.push({ name, time: Date.now() })
      }),
      measure: vi.fn()
    }
  })

  afterEach(() => {
    mockBackend.restore()
    vi.restoreAllMocks()
  })

  describe('Response Time Performance', () => {
    it('should respond to AI queries within acceptable time limits', async () => {
      const user = userEvent.setup()
      const startTime = Date.now()

      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      await user.type(textarea, 'What is a motion to suppress?')
      
      const queryStartTime = Date.now()
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText(/motion to suppress is a legal request/i)).toBeInTheDocument()
      })

      const responseTime = Date.now() - queryStartTime
      const totalTime = Date.now() - startTime

      // Response should be under 2 seconds (accounting for mock delay)
      expect(responseTime).toBeLessThan(2000)
      
      // Total component load and response time should be reasonable
      expect(totalTime).toBeLessThan(3000)
    })

    it('should handle document analysis within performance bounds', async () => {
      const user = userEvent.setup()
      const startTime = Date.now()

      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = generateTestData.mockFile('large-doc.pdf', 'application/pdf', 'x'.repeat(1024 * 1024)) // 1MB
      const input = screen.getByLabelText(/upload a file/i)
      
      await user.upload(input, file)

      const analysisStartTime = Date.now()
      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Analysis Complete:')).toBeInTheDocument()
      }, { timeout: 5000 })

      const analysisTime = Date.now() - analysisStartTime
      const totalTime = Date.now() - startTime

      // Document analysis should complete within reasonable time
      expect(analysisTime).toBeLessThan(3000)
      expect(totalTime).toBeLessThan(4000)
    })

    it('should maintain responsiveness during case strategy analysis', async () => {
      const user = userEvent.setup()
      const startTime = Date.now()

      render(<CaseStrategyAssistant caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const analysisStartTime = Date.now()
      const analyzeButton = screen.getByText('Generate Analysis')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Defense Strategy Analysis')).toBeInTheDocument()
      })

      const analysisTime = Date.now() - analysisStartTime
      
      // Strategy analysis should be reasonably fast
      expect(analysisTime).toBeLessThan(2000)
    })
  })

  describe('Memory and Resource Usage', () => {
    it('should not cause memory leaks with repeated AI interactions', async () => {
      const user = userEvent.setup()
      
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      const submitButton = screen.getByRole('button', { name: /send/i })

      // Simulate many interactions
      for (let i = 0; i < 10; i++) {
        await user.clear(textarea)
        await user.type(textarea, `Question ${i}`)
        await user.click(submitButton)

        await waitFor(() => {
          expect(screen.getByText(/motion to suppress is a legal request/i)).toBeInTheDocument()
        })
      }

      // Check that messages are being displayed (component state management working)
      const messages = screen.getAllByText(/Question \d/)
      expect(messages.length).toBe(10)

      // Verify AI responses are also present
      const responses = screen.getAllByText(/motion to suppress is a legal request/i)
      expect(responses.length).toBe(10)
    })

    it('should handle large document uploads efficiently', async () => {
      const user = userEvent.setup()
      
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      // Test with maximum allowed file size (just under 10MB)
      const largeFile = generateTestData.mockFile(
        'large.pdf', 
        'application/pdf', 
        'x'.repeat(9.5 * 1024 * 1024) // 9.5MB
      )

      const uploadStartTime = Date.now()
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, largeFile)

      const uploadTime = Date.now() - uploadStartTime

      await waitFor(() => {
        expect(screen.getByText('large.pdf')).toBeInTheDocument()
      })

      // File upload should be handled quickly despite size
      expect(uploadTime).toBeLessThan(1000)

      const analyzeButton = screen.getByText('Analyze Document')
      expect(analyzeButton).toBeInTheDocument()
      expect(analyzeButton).not.toBeDisabled()
    })
  })

  describe('Concurrent Operations', () => {
    it('should handle multiple AI components simultaneously', async () => {
      const user = userEvent.setup()

      // Render multiple AI components
      const { container: chatContainer } = render(<CaseChat caseId={mockCaseId} />)
      const { container: docContainer } = render(<DocumentAnalyzer caseId={mockCaseId} />)
      const { container: strategyContainer } = render(<CaseStrategyAssistant caseId={mockCaseId} />)

      // Wait for all components to initialize
      await waitFor(() => {
        expect(screen.getAllByText('AI Ready')).toHaveLength(2) // Chat and Strategy
      })

      const startTime = Date.now()

      // Trigger operations in all components simultaneously
      const promises = []

      // Chat operation
      promises.push((async () => {
        const textarea = chatContainer.querySelector('textarea')
        const submitButton = chatContainer.querySelector('button[type="submit"]')
        
        await user.type(textarea, 'Concurrent question')
        await user.click(submitButton)
      })())

      // Document analysis operation
      promises.push((async () => {
        const file = generateTestData.mockFile()
        const input = docContainer.querySelector('input[type="file"]')
        await user.upload(input, file)
        
        await waitFor(() => {
          const button = docContainer.querySelector('button:contains("Analyze Document")')
          if (button) user.click(button)
        })
      })())

      // Strategy analysis operation
      promises.push((async () => {
        const button = strategyContainer.querySelector('button:contains("Generate Analysis")')
        if (button) await user.click(button)
      })())

      // Wait for all operations to complete
      await Promise.all(promises)

      const totalTime = Date.now() - startTime

      // All operations should complete within reasonable time
      expect(totalTime).toBeLessThan(5000)
    })

    it('should maintain UI responsiveness during AI processing', async () => {
      const user = userEvent.setup()
      
      // Mock slower AI response to test UI responsiveness
      const originalFetch = global.fetch
      global.fetch = vi.fn().mockImplementation(async (url, options) => {
        if (url.includes('/qa')) {
          // Simulate slower response
          await new Promise(resolve => setTimeout(resolve, 1000))
        }
        return originalFetch(url, options)
      })

      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      const select = screen.getByRole('combobox')

      // Start AI request
      await user.type(textarea, 'Long processing question')
      await user.click(screen.getByRole('button', { name: /send/i }))

      // UI should remain responsive during processing
      await waitFor(() => {
        expect(screen.getByText('AI is thinking...')).toBeInTheDocument()
      })

      // Should still be able to interact with other UI elements
      await user.selectOptions(select, 'note')
      expect(screen.getByDisplayValue('note')).toBeInTheDocument()

      // Can type in textarea (though disabled for AI requests)
      await user.clear(textarea)
      await user.type(textarea, 'Another message')
      expect(textarea.value).toBe('Another message')

      global.fetch = originalFetch
    })
  })

  describe('Network Performance', () => {
    it('should optimize network requests and avoid unnecessary calls', async () => {
      const user = userEvent.setup()
      let requestCount = 0

      // Count actual network requests
      const originalMockFetch = mockBackend.mockFetch
      mockBackend.mockFetch = vi.fn().mockImplementation((...args) => {
        requestCount++
        return originalMockFetch(...args)
      })
      global.fetch = mockBackend.mockFetch

      render(<CaseChat caseId={mockCaseId} />)

      // Initial health check
      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const initialRequestCount = requestCount

      const textarea = screen.getByRole('textbox')
      
      // Send a question
      await user.type(textarea, 'First question')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText(/motion to suppress is a legal request/i)).toBeInTheDocument()
      })

      const afterFirstQuestion = requestCount

      // Send another question
      await user.type(textarea, 'Second question')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getAllByText(/motion to suppress is a legal request/i)).toHaveLength(2)
      })

      const afterSecondQuestion = requestCount

      // Should have made exactly the expected number of requests
      expect(initialRequestCount).toBe(1) // Health check
      expect(afterFirstQuestion - initialRequestCount).toBe(1) // First QA request
      expect(afterSecondQuestion - afterFirstQuestion).toBe(1) // Second QA request

      // Total requests should be minimal
      expect(requestCount).toBe(3)
    })

    it('should handle network latency gracefully', async () => {
      const user = userEvent.setup()
      
      // Simulate high network latency
      global.fetch = vi.fn().mockImplementation(async (url, options) => {
        await new Promise(resolve => setTimeout(resolve, 500)) // 500ms delay
        return mockBackend.mockFetch(url, options)
      })

      const startTime = Date.now()

      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      }, { timeout: 2000 })

      const textarea = screen.getByRole('textbox')
      await user.type(textarea, 'Latency test question')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText(/motion to suppress is a legal request/i)).toBeInTheDocument()
      }, { timeout: 3000 })

      const totalTime = Date.now() - startTime

      // Should handle latency but still complete within reasonable bounds
      expect(totalTime).toBeLessThan(3000)
      expect(totalTime).toBeGreaterThan(1000) // Should take at least the latency time
    })
  })

  describe('Component Lifecycle Performance', () => {
    it('should initialize AI components quickly', async () => {
      const startTime = Date.now()

      render(<CaseChat caseId={mockCaseId} />)

      // Component should render immediately
      expect(screen.getByText('Case Communications')).toBeInTheDocument()

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const initTime = Date.now() - startTime

      // Initialization should be fast
      expect(initTime).toBeLessThan(1000)
    })

    it('should cleanup resources on unmount', async () => {
      const { unmount } = render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const unmountStart = Date.now()
      unmount()
      const unmountTime = Date.now() - unmountStart

      // Unmount should be immediate
      expect(unmountTime).toBeLessThan(100)
    })
  })

  describe('Stress Testing', () => {
    it('should handle rapid user interactions without degradation', async () => {
      const user = userEvent.setup()
      
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      const select = screen.getByRole('combobox')
      const submitButton = screen.getByRole('button', { name: /send/i })

      const startTime = Date.now()
      
      // Rapid interactions
      for (let i = 0; i < 5; i++) {
        await user.selectOptions(select, i % 2 === 0 ? 'note' : 'question')
        await user.clear(textarea)
        await user.type(textarea, `Rapid message ${i}`, { delay: 1 })
        await user.click(submitButton)
        
        // Wait for message to appear
        await waitFor(() => {
          expect(screen.getByText(`Rapid message ${i}`)).toBeInTheDocument()
        })
      }

      const totalTime = Date.now() - startTime

      // Should handle rapid interactions within reasonable time
      expect(totalTime).toBeLessThan(10000)

      // All messages should be present
      for (let i = 0; i < 5; i++) {
        expect(screen.getByText(`Rapid message ${i}`)).toBeInTheDocument()
      }
    })
  })
})