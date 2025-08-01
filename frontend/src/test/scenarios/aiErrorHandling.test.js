import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createErrorScenarios, generateTestData } from '../mocks/aiBackend'
import CaseChat from '../../components/case/CaseChat'
import DocumentAnalyzer from '../../components/case/DocumentAnalyzer'
import CaseStrategyAssistant from '../../components/case/CaseStrategyAssistant'

describe('AI Error Handling and Offline Scenarios', () => {
  const mockCaseId = generateTestData.caseId()
  let originalFetch
  let errorScenarios

  beforeEach(() => {
    originalFetch = global.fetch
    errorScenarios = createErrorScenarios()
    vi.clearAllMocks()
  })

  afterEach(() => {
    global.fetch = originalFetch
    vi.restoreAllMocks()
  })

  describe('Network Connectivity Issues', () => {
    it('should handle complete network failure gracefully in CaseChat', async () => {
      const user = userEvent.setup()
      errorScenarios.networkError()

      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Offline')).toBeInTheDocument()
      })

      // Try to send a question
      const textarea = screen.getByRole('textbox')
      const submitButton = screen.getByRole('button', { name: /send/i })

      await user.type(textarea, 'What is a motion to suppress?')
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('Failed to get AI response. Please check your connection and try again.')).toBeInTheDocument()
      })
    })

    it('should handle server errors in DocumentAnalyzer', async () => {
      const user = userEvent.setup()
      errorScenarios.serverError()

      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = generateTestData.mockFile()
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Failed to analyze document. Please check your connection and try again.')).toBeInTheDocument()
      })
    })

    it('should handle request timeouts in CaseStrategyAssistant', async () => {
      const user = userEvent.setup()
      errorScenarios.timeout()

      render(<CaseStrategyAssistant caseId={mockCaseId} />)

      // Wait for AI status check to complete
      await waitFor(() => {
        expect(screen.getByText('AI Offline')).toBeInTheDocument()
      })

      const analyzeButton = screen.getByText('Generate Analysis')
      expect(analyzeButton).toBeDisabled()
    })
  })

  describe('Service Degradation Scenarios', () => {
    it('should handle partial service failure - AI down but other features work', async () => {
      const user = userEvent.setup()
      
      // Mock health check failure but keep other functionality
      global.fetch = vi.fn().mockImplementation((url) => {
        if (url.includes('/health')) {
          return Promise.resolve({
            ok: false,
            status: 503,
            json: async () => ({ error: 'Service unavailable' })
          })
        }
        return originalFetch(url)
      })

      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Offline')).toBeInTheDocument()
      })

      // User should still be able to send regular notes
      const select = screen.getByDisplayValue('question')
      await user.selectOptions(select, 'note')

      const textarea = screen.getByRole('textbox')
      await user.type(textarea, 'Regular note without AI')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText('Regular note without AI')).toBeInTheDocument()
        expect(screen.getByText('Note')).toBeInTheDocument()
      })
    })

    it('should handle malformed responses gracefully', async () => {
      const user = userEvent.setup()
      errorScenarios.malformedResponse()

      render(<CaseChat caseId={mockCaseId} />)

      // AI status check should fail due to malformed response
      await waitFor(() => {
        expect(screen.getByText('AI Offline')).toBeInTheDocument()
      })

      // Try to send question anyway (if AI was detected as online)
      const textarea = screen.getByRole('textbox')
      await user.type(textarea, 'Test question')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText('Failed to get AI response. Please check your connection and try again.')).toBeInTheDocument()
      })
    })
  })

  describe('Data Validation and Edge Cases', () => {
    it('should handle empty AI responses', async () => {
      const user = userEvent.setup()
      
      global.fetch = vi.fn().mockImplementation((url) => {
        if (url.includes('/health')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ status: 'healthy' })
          })
        }
        if (url.includes('/qa')) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({}) // Empty response
          })
        }
        return Promise.reject(new Error('Unhandled endpoint'))
      })

      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      await user.type(textarea, 'Test question')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        // Should handle empty response gracefully
        expect(screen.getByText('AI Assistant')).toBeInTheDocument()
        // Confidence should default to 80%
        expect(screen.getByText('Confidence: 80%')).toBeInTheDocument()
      })
    })

    it('should handle missing case ID in DocumentAnalyzer', async () => {
      const user = userEvent.setup()
      
      render(<DocumentAnalyzer caseId={null} />)

      const file = generateTestData.mockFile()
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      // Analyze button should not appear or be disabled without case ID
      await waitFor(() => {
        expect(screen.queryByText('Analyze Document')).not.toBeInTheDocument()
      })
    })

    it('should handle large file uploads appropriately', async () => {
      const user = userEvent.setup()
      
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      // Create file over 10MB limit
      const largeFile = generateTestData.mockFile(
        'large.pdf', 
        'application/pdf', 
        'x'.repeat(11 * 1024 * 1024) // 11MB
      )
      
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, largeFile)

      await waitFor(() => {
        expect(screen.getByText('File size must be less than 10MB')).toBeInTheDocument()
      })

      // Analyze button should not be available
      expect(screen.queryByText('Analyze Document')).not.toBeInTheDocument()
    })
  })

  describe('Recovery and Retry Mechanisms', () => {
    it('should recover when AI service comes back online', async () => {
      const user = userEvent.setup()
      
      // Start with service down
      let serviceUp = false
      global.fetch = vi.fn().mockImplementation((url) => {
        if (url.includes('/health')) {
          return Promise.resolve({
            ok: serviceUp,
            status: serviceUp ? 200 : 503,
            json: async () => serviceUp ? { status: 'healthy' } : { error: 'Service down' }
          })
        }
        return Promise.reject(new Error('Service down'))
      })

      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Offline')).toBeInTheDocument()
      })

      // Service comes back online
      serviceUp = true

      // Re-render component or trigger health check
      // In real app, this might be triggered by a retry mechanism or user action
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })
    })

    it('should allow retry after failed document analysis', async () => {
      const user = userEvent.setup()
      
      let attemptCount = 0
      global.fetch = vi.fn().mockImplementation((url) => {
        if (url.includes('/document/process')) {
          attemptCount++
          if (attemptCount === 1) {
            // First attempt fails
            return Promise.resolve({
              ok: false,
              status: 500,
              json: async () => ({ error: 'Processing failed' })
            })
          } else {
            // Second attempt succeeds
            return Promise.resolve({
              ok: true,
              status: 200,
              json: async () => ({
                success: true,
                summary: 'Document processed successfully on retry'
              })
            })
          }
        }
        return Promise.resolve({ ok: true, json: async () => ({}) })
      })

      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = generateTestData.mockFile()
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      // First attempt
      let analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Processing failed')).toBeInTheDocument()
      })

      // Reset for retry
      const analyzeAnotherButton = screen.getByText('Analyze Another')
      await user.click(analyzeAnotherButton)

      // Upload file again
      await user.upload(input, file)

      // Second attempt
      analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Document processed successfully on retry')).toBeInTheDocument()
      })
    })
  })

  describe('User Experience During Failures', () => {
    it('should maintain usability when AI features are disabled', async () => {
      const user = userEvent.setup()
      errorScenarios.serviceUnavailable()

      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Offline')).toBeInTheDocument()
      })

      // User should still see helpful messaging
      expect(screen.getByText('Track notes, updates, and communications for this case.')).toBeInTheDocument()

      // All message types except AI questions should work
      const select = screen.getByDisplayValue('question')
      await user.selectOptions(select, 'note')

      const textarea = screen.getByRole('textbox')
      await user.type(textarea, 'Manual note entry')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText('Manual note entry')).toBeInTheDocument()
      })
    })

    it('should provide clear error messages and next steps', async () => {
      const user = userEvent.setup()
      errorScenarios.networkError()

      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = generateTestData.mockFile()
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        const errorMessage = screen.getByText('Failed to analyze document. Please check your connection and try again.')
        expect(errorMessage).toBeInTheDocument()
        
        // Error should be prominently displayed
        expect(errorMessage.closest('.bg-red-50')).toBeInTheDocument()
      })
    })

    it('should prevent multiple simultaneous requests during failures', async () => {
      const user = userEvent.setup()
      
      let requestCount = 0
      global.fetch = vi.fn().mockImplementation((url) => {
        if (url.includes('/qa')) {
          requestCount++
          return new Promise((resolve) => {
            setTimeout(() => {
              resolve({
                ok: false,
                status: 500,
                json: async () => ({ error: 'Server error' })
              })
            }, 1000)
          })
        }
        return Promise.resolve({ ok: true, json: async () => ({}) })
      })

      render(<CaseChat caseId={mockCaseId} />)

      const textarea = screen.getByRole('textbox')
      const submitButton = screen.getByRole('button', { name: /send/i })

      await user.type(textarea, 'First question')
      await user.click(submitButton)

      // Try to send another message immediately
      await user.type(textarea, 'Second question')
      
      // Button should be disabled during processing
      expect(submitButton).toBeDisabled()

      await waitFor(() => {
        expect(screen.getByText('Failed to get AI response. Please check your connection and try again.')).toBeInTheDocument()
      }, { timeout: 2000 })

      // Should only have made one request
      expect(requestCount).toBe(1)
    })
  })

  describe('Performance Under Stress', () => {
    it('should handle rapid successive requests gracefully', async () => {
      const user = userEvent.setup()
      
      let requestCount = 0
      global.fetch = vi.fn().mockImplementation((url) => {
        if (url.includes('/qa')) {
          requestCount++
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({
              answer: `Response ${requestCount}`,
              sources: [],
              confidence: 0.8,
              context_used: 0
            })
          })
        }
        return Promise.resolve({ ok: true, json: async () => ({ status: 'healthy' }) })
      })

      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })

      const textarea = screen.getByRole('textbox')
      const submitButton = screen.getByRole('button', { name: /send/i })

      // Send multiple questions
      for (let i = 1; i <= 3; i++) {
        await user.clear(textarea)
        await user.type(textarea, `Question ${i}`)
        await user.click(submitButton)

        // Wait for response before next request
        await waitFor(() => {
          expect(screen.getByText(`Response ${i}`)).toBeInTheDocument()
        })
      }

      // Should have made exactly 3 requests
      expect(requestCount).toBe(3)
    })
  })
})