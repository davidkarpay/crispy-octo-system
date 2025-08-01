import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CaseChat from '../CaseChat'
import aiService from '../../../services/aiService'

// Mock the AI service
vi.mock('../../../services/aiService', () => ({
  default: {
    checkHealth: vi.fn(),
    sendMessage: vi.fn()
  }
}))

describe('CaseChat', () => {
  const mockCaseId = 'test-case-123'
  
  beforeEach(() => {
    vi.clearAllMocks()
    aiService.checkHealth.mockResolvedValue(true)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Component Rendering', () => {
    it('should render with AI enabled status', async () => {
      render(<CaseChat caseId={mockCaseId} />)

      expect(screen.getByText('Case Communications')).toBeInTheDocument()
      
      await waitFor(() => {
        expect(screen.getByText('AI Ready')).toBeInTheDocument()
      })
    })

    it('should render with AI offline status when health check fails', async () => {
      aiService.checkHealth.mockResolvedValue(false)
      
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByText('AI Offline')).toBeInTheDocument()
      })
    })

    it('should show appropriate placeholder based on AI status', async () => {
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByPlaceholderText('Ask a legal question about this case...')).toBeInTheDocument()
      })
    })

    it('should display empty state message', () => {
      render(<CaseChat caseId={mockCaseId} />)

      expect(screen.getByText('No messages yet')).toBeInTheDocument()
      expect(screen.getByText('Ask a question about this case to get started with AI assistance.')).toBeInTheDocument()
    })
  })

  describe('Message Type Selection', () => {
    it('should show AI indicator for question type when AI is enabled', async () => {
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        const questionOption = screen.getByDisplayValue('question')
        expect(questionOption.textContent).toContain('(AI)')
      })
    })

    it('should allow changing message type', async () => {
      const user = userEvent.setup()
      render(<CaseChat caseId={mockCaseId} />)

      const select = screen.getByDisplayValue('question')
      await user.selectOptions(select, 'note')

      expect(screen.getByDisplayValue('note')).toBeInTheDocument()
    })

    it('should update placeholder when message type changes', async () => {
      const user = userEvent.setup()
      render(<CaseChat caseId={mockCaseId} />)

      await waitFor(() => {
        expect(screen.getByPlaceholderText('Ask a legal question about this case...')).toBeInTheDocument()
      })

      const select = screen.getByDisplayValue('question')
      await user.selectOptions(select, 'note')

      expect(screen.getByPlaceholderText('Type your message...')).toBeInTheDocument()
    })
  })

  describe('Sending Messages', () => {
    it('should send regular message without AI when type is not question', async () => {
      const user = userEvent.setup()
      render(<CaseChat caseId={mockCaseId} />)

      // Change to note type
      const select = screen.getByDisplayValue('question')
      await user.selectOptions(select, 'note')

      const textarea = screen.getByPlaceholderText('Type your message...')
      const submitButton = screen.getByRole('button', { name: /send/i })

      await user.type(textarea, 'This is a test note')
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('This is a test note')).toBeInTheDocument()
        expect(screen.getByText('You')).toBeInTheDocument()
        expect(screen.getByText('Note')).toBeInTheDocument()
      })

      // Should not call AI service for non-question messages
      expect(aiService.sendMessage).not.toHaveBeenCalled()
    })

    it('should send AI question and receive response', async () => {
      const user = userEvent.setup()
      const mockAIResponse = {
        answer: 'A motion to suppress is a legal request to exclude evidence from trial.',
        sources: ['Florida Rules of Criminal Procedure 3.190'],
        confidence: 0.9,
        contextUsed: 2
      }

      aiService.sendMessage.mockResolvedValue(mockAIResponse)
      
      render(<CaseChat caseId={mockCaseId} />)

      const textarea = screen.getByPlaceholderText('Ask a legal question about this case...')
      const submitButton = screen.getByRole('button', { name: /send/i })

      await user.type(textarea, 'What is a motion to suppress?')
      await user.click(submitButton)

      // User message should appear immediately
      await waitFor(() => {
        expect(screen.getByText('What is a motion to suppress?')).toBeInTheDocument()
      })

      // AI response should appear after processing
      await waitFor(() => {
        expect(screen.getByText('A motion to suppress is a legal request to exclude evidence from trial.')).toBeInTheDocument()
        expect(screen.getByText('AI Assistant')).toBeInTheDocument()
        expect(screen.getByText('Confidence: 90%')).toBeInTheDocument()
        expect(screen.getByText('Context Used: 2 documents')).toBeInTheDocument()
      })

      expect(aiService.sendMessage).toHaveBeenCalledWith(
        'What is a motion to suppress?',
        '',
        mockCaseId
      )
    })

    it('should show loading state during AI processing', async () => {
      const user = userEvent.setup()
      let resolvePromise
      const aiPromise = new Promise((resolve) => {
        resolvePromise = resolve
      })
      
      aiService.sendMessage.mockReturnValue(aiPromise)
      
      render(<CaseChat caseId={mockCaseId} />)

      const textarea = screen.getByPlaceholderText('Ask a legal question about this case...')
      const submitButton = screen.getByRole('button', { name: /send/i })

      await user.type(textarea, 'Test question')
      await user.click(submitButton)

      // Should show loading state
      await waitFor(() => {
        expect(screen.getByText('AI is thinking...')).toBeInTheDocument()
      })

      // Button should be disabled and show loading icon
      expect(submitButton).toBeDisabled()

      // Resolve the promise
      resolvePromise({
        answer: 'Test answer',
        sources: [],
        confidence: 0.8,
        contextUsed: 0
      })

      await waitFor(() => {
        expect(screen.queryByText('AI is thinking...')).not.toBeInTheDocument()
      })
    })

    it('should handle AI errors gracefully', async () => {
      const user = userEvent.setup()
      aiService.sendMessage.mockRejectedValue(new Error('AI service error'))
      
      render(<CaseChat caseId={mockCaseId} />)

      const textarea = screen.getByPlaceholderText('Ask a legal question about this case...')
      const submitButton = screen.getByRole('button', { name: /send/i })

      await user.type(textarea, 'Test question')
      await user.click(submitButton)

      await waitFor(() => {
        expect(screen.getByText('Failed to get AI response. Please check your connection and try again.')).toBeInTheDocument()
        expect(screen.getByText('System')).toBeInTheDocument()
        expect(screen.getByText('Error')).toBeInTheDocument()
      })
    })

    it('should not send empty messages', async () => {
      const user = userEvent.setup()
      render(<CaseChat caseId={mockCaseId} />)

      const submitButton = screen.getByRole('button', { name: /send/i })
      
      // Button should be disabled when textarea is empty
      expect(submitButton).toBeDisabled()

      // Try clicking anyway
      await user.click(submitButton)

      // No message should be added
      expect(screen.getByText('No messages yet')).toBeInTheDocument()
    })

    it('should clear textarea after sending message', async () => {
      const user = userEvent.setup()
      render(<CaseChat caseId={mockCaseId} />)

      const textarea = screen.getByPlaceholderText('Ask a legal question about this case...')
      const submitButton = screen.getByRole('button', { name: /send/i })

      await user.type(textarea, 'Test message')
      expect(textarea.value).toBe('Test message')

      await user.click(submitButton)

      await waitFor(() => {
        expect(textarea.value).toBe('')
      })
    })
  })

  describe('Message Display', () => {
    it('should display message with correct styling based on type', async () => {
      const user = userEvent.setup()
      render(<CaseChat caseId={mockCaseId} />)

      // Send a question
      const textarea = screen.getByPlaceholderText('Ask a legal question about this case...')
      await user.type(textarea, 'Test question')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        const messageContainer = screen.getByText('Test question').closest('.border')
        expect(messageContainer).toHaveClass('bg-yellow-50', 'border-yellow-200')
      })
    })

    it('should format timestamps correctly', async () => {
      const user = userEvent.setup()
      render(<CaseChat caseId={mockCaseId} />)

      const textarea = screen.getByPlaceholderText('Ask a legal question about this case...')
      await user.type(textarea, 'Test message')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        // Should contain a formatted timestamp
        const timestampRegex = /\d{1,2}\/\d{1,2}\/\d{4} at \d{1,2}:\d{2}/
        expect(screen.getByText(timestampRegex)).toBeInTheDocument()
      })
    })

    it('should display AI response sources when available', async () => {
      const user = userEvent.setup()
      const mockAIResponse = {
        answer: 'Test answer',
        sources: ['Source 1', 'Source 2'],
        confidence: 0.8,
        contextUsed: 1
      }

      aiService.sendMessage.mockResolvedValue(mockAIResponse)
      
      render(<CaseChat caseId={mockCaseId} />)

      const textarea = screen.getByPlaceholderText('Ask a legal question about this case...')
      await user.type(textarea, 'Test question')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(screen.getByText('Sources:')).toBeInTheDocument()
        expect(screen.getByText('Source 1')).toBeInTheDocument()
        expect(screen.getByText('Source 2')).toBeInTheDocument()
      })
    })
  })

  describe('Accessibility', () => {
    it('should have proper ARIA labels and roles', () => {
      render(<CaseChat caseId={mockCaseId} />)

      const textarea = screen.getByRole('textbox')
      expect(textarea).toBeInTheDocument()

      const submitButton = screen.getByRole('button', { name: /send/i })
      expect(submitButton).toBeInTheDocument()

      const select = screen.getByRole('combobox')
      expect(select).toBeInTheDocument()
    })

    it('should support keyboard navigation', async () => {
      const user = userEvent.setup()
      render(<CaseChat caseId={mockCaseId} />)

      const textarea = screen.getByRole('textbox')
      const submitButton = screen.getByRole('button', { name: /send/i })

      // Tab to textarea
      await user.tab()
      expect(textarea).toHaveFocus()

      // Type message
      await user.type(textarea, 'Test message')

      // Tab to submit button and press Enter
      await user.tab()
      await user.tab() // Skip the select
      expect(submitButton).toHaveFocus()

      await user.keyboard('{Enter}')

      await waitFor(() => {
        expect(screen.getByText('Test message')).toBeInTheDocument()
      })
    })
  })

  describe('Context Building', () => {
    it('should build context from recent messages for AI', async () => {
      const user = userEvent.setup()
      aiService.sendMessage.mockResolvedValue({
        answer: 'AI response',
        sources: [],
        confidence: 0.8,
        contextUsed: 0
      })

      render(<CaseChat caseId={mockCaseId} />)

      // Send first message as note (non-AI)
      const select = screen.getByDisplayValue('question')
      await user.selectOptions(select, 'note')
      
      const textarea = screen.getByPlaceholderText('Type your message...')
      await user.type(textarea, 'This is context message 1')
      await user.click(screen.getByRole('button', { name: /send/i }))

      // Send second message as question (AI)
      await user.selectOptions(select, 'question')
      await user.clear(textarea)
      await user.type(textarea, 'This is an AI question')
      await user.click(screen.getByRole('button', { name: /send/i }))

      await waitFor(() => {
        expect(aiService.sendMessage).toHaveBeenCalledWith(
          'This is an AI question',
          'You: This is context message 1',
          mockCaseId
        )
      })
    })
  })
})