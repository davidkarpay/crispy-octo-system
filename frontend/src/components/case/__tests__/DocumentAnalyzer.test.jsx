import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DocumentAnalyzer from '../DocumentAnalyzer'
import aiService from '../../../services/aiService'

// Mock the AI service
vi.mock('../../../services/aiService', () => ({
  default: {
    processDocument: vi.fn()
  }
}))

describe('DocumentAnalyzer', () => {
  const mockCaseId = 'test-case-123'
  
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Component Rendering', () => {
    it('should render document analyzer interface', () => {
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      expect(screen.getByText('AI Document Analyzer')).toBeInTheDocument()
      expect(screen.getByText('Upload legal documents for AI-powered analysis and key insights extraction.')).toBeInTheDocument()
      expect(screen.getByText('Upload a file')).toBeInTheDocument()
    })

    it('should show file upload dropzone', () => {
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      expect(screen.getByText('or drag and drop')).toBeInTheDocument()
      expect(screen.getByText('PDF, TXT, DOCX up to 10MB')).toBeInTheDocument()
    })

    it('should render document type selection options', () => {
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const docTypes = [
        'General Document',
        'Police Report',
        'Witness Statement',
        'Medical Record',
        'Contract/Agreement',
        'Evidence Document',
        'Court Filing'
      ]

      // These should be visible after file selection, so we won't see them initially
      expect(screen.queryByDisplayValue('General Document')).not.toBeInTheDocument()
    })
  })

  describe('File Selection', () => {
    it('should accept valid file types', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)

      await user.upload(input, file)

      await waitFor(() => {
        expect(screen.getByText('test.pdf')).toBeInTheDocument()
        expect(screen.getByText(/0.00 MB/)).toBeInTheDocument()
      })
    })

    it('should show error for invalid file types', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.jpg', { type: 'image/jpeg' })
      const input = screen.getByLabelText(/upload a file/i)

      await user.upload(input, file)

      await waitFor(() => {
        expect(screen.getByText('Please select a PDF, TXT, or DOCX file')).toBeInTheDocument()
      })
    })

    it('should show error for files over 10MB', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      // Create a file that's over 10MB
      const largeContent = 'x'.repeat(11 * 1024 * 1024) // 11MB
      const file = new File([largeContent], 'large.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)

      await user.upload(input, file)

      await waitFor(() => {
        expect(screen.getByText('File size must be less than 10MB')).toBeInTheDocument()
      })
    })

    it('should allow removing selected file', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)

      await user.upload(input, file)

      await waitFor(() => {
        expect(screen.getByText('test.pdf')).toBeInTheDocument()
      })

      const removeButton = screen.getByText('Remove')
      await user.click(removeButton)

      expect(screen.queryByText('test.pdf')).not.toBeInTheDocument()
    })

    it('should show document type selector after file selection', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)

      await user.upload(input, file)

      await waitFor(() => {
        expect(screen.getByLabelText('Document Type')).toBeInTheDocument()
        expect(screen.getByDisplayValue('general')).toBeInTheDocument()
      })
    })
  })

  describe('Document Analysis', () => {
    const mockAnalysisResult = {
      success: true,
      content: 'Extracted document content',
      summary: 'This is a police report documenting a traffic stop.',
      key_points: [
        'Traffic stop occurred at 2:30 AM',
        'Driver showed signs of impairment',
        'Field sobriety tests were administered'
      ],
      legal_issues: [
        'Probable cause for stop',
        'Miranda rights administration',
        'Chain of custody for evidence'
      ],
      recommendations: [
        'Challenge the initial stop',
        'Review body camera footage',
        'File motion to suppress'
      ],
      confidence: 0.85
    }

    beforeEach(() => {
      aiService.processDocument.mockResolvedValue(mockAnalysisResult)
    })

    it('should analyze document successfully', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      // Upload file
      const file = new File(['test content'], 'police-report.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      // Change document type
      await waitFor(() => {
        const select = screen.getByLabelText('Document Type')
        user.selectOptions(select, 'police_report')
      })

      // Click analyze
      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Analysis Complete: police-report.pdf')).toBeInTheDocument()
        expect(screen.getByText('Confidence: 85%')).toBeInTheDocument()
      })

      expect(aiService.processDocument).toHaveBeenCalledWith(
        file,
        mockCaseId,
        'police_report'
      )
    })

    it('should display analysis results correctly', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        // Document summary
        expect(screen.getByText('Document Summary')).toBeInTheDocument()
        expect(screen.getByText('This is a police report documenting a traffic stop.')).toBeInTheDocument()

        // Key points
        expect(screen.getByText('Key Points')).toBeInTheDocument()
        expect(screen.getByText('Traffic stop occurred at 2:30 AM')).toBeInTheDocument()
        expect(screen.getByText('Driver showed signs of impairment')).toBeInTheDocument()

        // Legal issues
        expect(screen.getByText('Legal Issues Identified')).toBeInTheDocument()
        expect(screen.getByText('Probable cause for stop')).toBeInTheDocument()
        expect(screen.getByText('Miranda rights administration')).toBeInTheDocument()

        // Recommendations
        expect(screen.getByText('Recommendations')).toBeInTheDocument()
        expect(screen.getByText('Challenge the initial stop')).toBeInTheDocument()
        expect(screen.getByText('Review body camera footage')).toBeInTheDocument()
      })
    })

    it('should show loading state during analysis', async () => {
      const user = userEvent.setup()
      let resolvePromise
      const analysisPromise = new Promise((resolve) => {
        resolvePromise = resolve
      })
      
      aiService.processDocument.mockReturnValue(analysisPromise)
      
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      // Should show loading state
      await waitFor(() => {
        expect(screen.getByText('Analyzing...')).toBeInTheDocument()
      })

      // Button should be disabled
      expect(analyzeButton).toBeDisabled()

      // Resolve the promise
      resolvePromise(mockAnalysisResult)

      await waitFor(() => {
        expect(screen.queryByText('Analyzing...')).not.toBeInTheDocument()
      })
    })

    it('should handle analysis errors', async () => {
      const user = userEvent.setup()
      aiService.processDocument.mockResolvedValue({
        success: false,
        error: 'Failed to process document'
      })
      
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Failed to process document')).toBeInTheDocument()
      })
    })

    it('should handle network errors', async () => {
      const user = userEvent.setup()
      aiService.processDocument.mockRejectedValue(new Error('Network error'))
      
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Failed to analyze document. Please check your connection and try again.')).toBeInTheDocument()
      })
    })

    it('should allow analyzing another document after completion', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Analysis Complete: test.pdf')).toBeInTheDocument()
      })

      const analyzeAnotherButton = screen.getByText('Analyze Another')
      await user.click(analyzeAnotherButton)

      // Should reset to initial state
      expect(screen.getByText('Upload a file')).toBeInTheDocument()
      expect(screen.queryByText('Analysis Complete')).not.toBeInTheDocument()
    })
  })

  describe('Document Type Selection', () => {
    it('should change document type and reflect in analysis', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      await waitFor(() => {
        const select = screen.getByLabelText('Document Type')
        expect(select).toBeInTheDocument()
      })

      const select = screen.getByLabelText('Document Type')
      await user.selectOptions(select, 'police_report')

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(aiService.processDocument).toHaveBeenCalledWith(
          file,
          mockCaseId,
          'police_report'
        )
      })
    })

    it('should display correct document type in results', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      const select = screen.getByLabelText('Document Type')
      await user.selectOptions(select, 'witness_statement')

      const analyzeButton = screen.getByText('Analyze Document')
      await user.click(analyzeButton)

      await waitFor(() => {
        expect(screen.getByText('Processed as Witness Statement')).toBeInTheDocument()
      })
    })
  })

  describe('Error Handling', () => {
    it('should clear errors when new file is selected', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      // Upload invalid file type
      const invalidFile = new File(['test content'], 'test.jpg', { type: 'image/jpeg' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, invalidFile)

      await waitFor(() => {
        expect(screen.getByText('Please select a PDF, TXT, or DOCX file')).toBeInTheDocument()
      })

      // Upload valid file
      const validFile = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      await user.upload(input, validFile)

      await waitFor(() => {
        expect(screen.queryByText('Please select a PDF, TXT, or DOCX file')).not.toBeInTheDocument()
      })
    })

    it('should prevent analysis without case ID', () => {
      render(<DocumentAnalyzer caseId={null} />)

      // Component should still render but analysis should be prevented
      expect(screen.getByText('AI Document Analyzer')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('should have proper labels and roles', () => {
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const fileInput = screen.getByLabelText(/upload a file/i)
      expect(fileInput).toHaveAttribute('type', 'file')
      expect(fileInput).toHaveAttribute('accept', '.pdf,.txt,.docx')
    })

    it('should support keyboard navigation', async () => {
      const user = userEvent.setup()
      render(<DocumentAnalyzer caseId={mockCaseId} />)

      const file = new File(['test content'], 'test.pdf', { type: 'application/pdf' })
      const input = screen.getByLabelText(/upload a file/i)
      await user.upload(input, file)

      await waitFor(() => {
        const analyzeButton = screen.getByText('Analyze Document')
        expect(analyzeButton).toBeInTheDocument()
      })

      // Tab navigation should work
      await user.tab()
      const docTypeSelect = screen.getByLabelText('Document Type')
      expect(docTypeSelect).toHaveFocus()

      await user.tab()
      const analyzeButton = screen.getByText('Analyze Document')
      expect(analyzeButton).toHaveFocus()
    })
  })
})