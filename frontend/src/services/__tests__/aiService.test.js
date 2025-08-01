import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import aiService from '../aiService'

// Mock fetch globally
const mockFetch = vi.fn()
global.fetch = mockFetch

describe('AIService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Reset service state
    aiService.baseURL = 'http://localhost:5000'
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('checkHealth', () => {
    it('should return true when health endpoint responds with 200', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        status: 200
      })

      const result = await aiService.checkHealth()

      expect(result).toBe(true)
      expect(mockFetch).toHaveBeenCalledWith('http://localhost:5000/health')
    })

    it('should return false when health endpoint fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500
      })

      const result = await aiService.checkHealth()

      expect(result).toBe(false)
    })

    it('should return false when fetch throws an error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'))

      const result = await aiService.checkHealth()

      expect(result).toBe(false)
    })
  })

  describe('sendMessage', () => {
    const mockSuccessResponse = {
      answer: 'A motion to suppress is a legal request to exclude evidence.',
      sources: ['Florida Rules of Criminal Procedure'],
      confidence: 0.9,
      context_used: 3
    }

    it('should send message and return AI response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSuccessResponse
      })

      const result = await aiService.sendMessage(
        'What is a motion to suppress?',
        'Legal context',
        'case-123'
      )

      expect(result).toEqual({
        answer: 'A motion to suppress is a legal request to exclude evidence.',
        sources: ['Florida Rules of Criminal Procedure'],
        confidence: 0.9,
        contextUsed: 3
      })

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:5000/qa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: 'What is a motion to suppress?',
          context: 'Legal context',
          case_id: 'case-123'
        })
      })
    })

    it('should handle API errors gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500
      })

      const result = await aiService.sendMessage('Test question')

      expect(result.answer).toContain('I apologize, but I encountered an error')
      expect(result.confidence).toBe(0.0)
      expect(result.sources).toEqual([])
    })

    it('should handle network errors gracefully', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'))

      const result = await aiService.sendMessage('Test question')

      expect(result.answer).toContain('I apologize, but I encountered an error')
      expect(result.confidence).toBe(0.0)
    })

    it('should use default values for optional parameters', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockSuccessResponse, sources: undefined })
      })

      const result = await aiService.sendMessage('Test question')

      expect(result.sources).toEqual([])
      expect(result.confidence).toBe(0.9) // from response
      expect(result.contextUsed).toBe(3)
    })
  })

  describe('performLegalResearch', () => {
    const mockResearchResponse = {
      results: [
        {
          title: 'Florida Statute § 316.193',
          summary: 'DUI statute details',
          relevance: 'high',
          source: 'Florida Statutes'
        }
      ],
      query: 'DUI statute',
      jurisdiction: 'FL',
      type: 'statutes'
    }

    it('should perform legal research successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResearchResponse
      })

      const result = await aiService.performLegalResearch(
        'DUI statute',
        'FL',
        'statutes'
      )

      expect(result).toEqual(mockResearchResponse)
      expect(mockFetch).toHaveBeenCalledWith('http://localhost:5000/legal-research', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: 'DUI statute',
          jurisdiction: 'FL',
          type: 'statutes'
        })
      })
    })

    it('should use default values for optional parameters', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResearchResponse
      })

      await aiService.performLegalResearch('Test query')

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:5000/legal-research', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: 'Test query',
          jurisdiction: 'FL',
          type: 'statutes'
        })
      })
    })

    it('should throw error when API fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500
      })

      await expect(aiService.performLegalResearch('Test query'))
        .rejects.toThrow('Legal research error: 500')
    })
  })

  describe('analyzeCase', () => {
    const mockAnalysisResponse = {
      summary: 'Case involves DUI charges with weak evidence',
      key_findings: ['Lack of probable cause', 'Procedural violations'],
      recommendations: ['File motion to suppress', 'Challenge field sobriety tests'],
      confidence: 0.85
    }

    it('should analyze case successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResponse
      })

      const result = await aiService.analyzeCase('case-123', 'defense_strategy')

      expect(result).toEqual(mockAnalysisResponse)
      expect(mockFetch).toHaveBeenCalledWith('http://localhost:5000/case/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          case_id: 'case-123',
          type: 'defense_strategy'
        })
      })
    })

    it('should use default analysis type', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockAnalysisResponse
      })

      await aiService.analyzeCase('case-123')

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:5000/case/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          case_id: 'case-123',
          type: 'overview'
        })
      })
    })
  })

  describe('processDocument', () => {
    it('should process document successfully', async () => {
      const mockFile = new File(['content'], 'test.pdf', { type: 'application/pdf' })
      const mockResponse = {
        success: true,
        content: 'Extracted document content',
        summary: 'Document summary',
        key_points: ['Key point 1', 'Key point 2']
      }

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse
      })

      const result = await aiService.processDocument(mockFile, 'case-123', 'police_report')

      expect(result).toEqual(mockResponse)
      
      // Verify FormData was created correctly
      const [url, options] = mockFetch.mock.calls[0]
      expect(url).toBe('http://localhost:5000/document/process')
      expect(options.method).toBe('POST')
      expect(options.body).toBeInstanceOf(FormData)
    })

    it('should use default document type', async () => {
      const mockFile = new File(['content'], 'test.pdf', { type: 'application/pdf' })
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true })
      })

      await aiService.processDocument(mockFile, 'case-123')

      const formData = mockFetch.mock.calls[0][1].body
      expect(formData.get('type')).toBe('general')
    })
  })

  describe('generateMotion', () => {
    const mockMotionResponse = {
      motion: 'MOTION TO SUPPRESS EVIDENCE...',
      type: 'suppress',
      case_id: 'case-123'
    }

    it('should generate motion successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockMotionResponse
      })

      const result = await aiService.generateMotion(
        'suppress',
        'case-123',
        ['Fourth Amendment violation'],
        'template-1'
      )

      expect(result).toEqual(mockMotionResponse)
      expect(mockFetch).toHaveBeenCalledWith('http://localhost:5000/motion/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'suppress',
          case_id: 'case-123',
          arguments: ['Fourth Amendment violation'],
          template_id: 'template-1'
        })
      })
    })

    it('should use default values for optional parameters', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockMotionResponse
      })

      await aiService.generateMotion('suppress', 'case-123')

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:5000/motion/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'suppress',
          case_id: 'case-123',
          arguments: [],
          template_id: null
        })
      })
    })
  })

  describe('Environment Configuration', () => {
    it('should use correct base URL based on environment', () => {
      // Test the current service instance configuration
      expect(aiService.baseURL).toBeDefined()
      expect(typeof aiService.baseURL).toBe('string')
    })
  })

  describe('Error Handling Edge Cases', () => {
    it('should handle malformed JSON responses', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => {
          throw new Error('Invalid JSON')
        }
      })

      const result = await aiService.sendMessage('Test question')

      expect(result.answer).toContain('I apologize, but I encountered an error')
      expect(result.confidence).toBe(0.0)
    })

    it('should handle empty responses', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({})
      })

      const result = await aiService.sendMessage('Test question')

      expect(result.answer).toBeUndefined()
      expect(result.sources).toEqual([])
      expect(result.confidence).toBe(0.8) // default value
    })

    it('should handle timeout errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Request timeout'))

      const result = await aiService.sendMessage('Test question')

      expect(result.answer).toContain('I apologize, but I encountered an error')
    })
  })
})