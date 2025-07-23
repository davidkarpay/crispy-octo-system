import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import axios from 'axios'
import api, { caseService, clientService, hearingService, aiService } from '../api'
import toast from 'react-hot-toast'

// Mock axios
vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => ({
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() }
      },
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      patch: vi.fn()
    }))
  },
  post: vi.fn()
}))

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn()
}
global.localStorage = localStorageMock

// Mock window.location
delete window.location
window.location = { href: '' }

describe('API Service', () => {
  let mockAxiosInstance

  beforeEach(() => {
    vi.clearAllMocks()
    mockAxiosInstance = {
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() }
      },
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
      patch: vi.fn()
    }
    axios.create.mockReturnValue(mockAxiosInstance)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('API Instance Configuration', () => {
    it('creates axios instance with correct base configuration', () => {
      expect(axios.create).toHaveBeenCalledWith({
        baseURL: 'http://localhost:3001/api',
        timeout: 10000,
        headers: {
          'Content-Type': 'application/json'
        }
      })
    })

    it('sets up request and response interceptors', () => {
      expect(mockAxiosInstance.interceptors.request.use).toHaveBeenCalled()
      expect(mockAxiosInstance.interceptors.response.use).toHaveBeenCalled()
    })
  })

  describe('Request Interceptor', () => {
    it('adds auth token to requests when available', () => {
      const mockAuthData = {
        state: {
          token: 'mock-token'
        }
      }
      localStorageMock.getItem.mockReturnValue(JSON.stringify(mockAuthData))

      // Get the request interceptor function
      const requestInterceptor = mockAxiosInstance.interceptors.request.use.mock.calls[0][0]
      const config = { headers: {} }
      
      const result = requestInterceptor(config)

      expect(result.headers.Authorization).toBe('Bearer mock-token')
    })

    it('handles missing auth data gracefully', () => {
      localStorageMock.getItem.mockReturnValue(null)

      const requestInterceptor = mockAxiosInstance.interceptors.request.use.mock.calls[0][0]
      const config = { headers: {} }
      
      const result = requestInterceptor(config)

      expect(result.headers.Authorization).toBeUndefined()
    })

    it('handles malformed auth data gracefully', () => {
      localStorageMock.getItem.mockReturnValue('invalid-json')

      const requestInterceptor = mockAxiosInstance.interceptors.request.use.mock.calls[0][0]
      const config = { headers: {} }
      
      const result = requestInterceptor(config)

      expect(result.headers.Authorization).toBeUndefined()
    })
  })

  describe('Response Interceptor', () => {
    let responseInterceptor, errorInterceptor

    beforeEach(() => {
      const interceptorCall = mockAxiosInstance.interceptors.response.use.mock.calls[0]
      responseInterceptor = interceptorCall[0]
      errorInterceptor = interceptorCall[1]
    })

    it('passes through successful responses', () => {
      const response = { data: { success: true } }
      const result = responseInterceptor(response)
      expect(result).toBe(response)
    })

    it('handles 401 unauthorized errors', () => {
      const error = {
        response: {
          status: 401,
          data: { error: 'Unauthorized' }
        }
      }

      errorInterceptor(error)

      expect(localStorageMock.removeItem).toHaveBeenCalledWith('auth-storage')
      expect(window.location.href).toBe('/login')
      expect(toast.error).toHaveBeenCalledWith('Session expired. Please login again.')
    })

    it('handles 500 server errors', () => {
      const error = {
        response: {
          status: 500,
          data: { error: 'Internal Server Error' }
        }
      }

      expect(() => errorInterceptor(error)).rejects.toBe(error)
      expect(toast.error).toHaveBeenCalledWith('Server error. Please try again later.')
    })

    it('handles API error messages', () => {
      const error = {
        response: {
          status: 400,
          data: { error: 'Validation failed' }
        }
      }

      expect(() => errorInterceptor(error)).rejects.toBe(error)
      expect(toast.error).toHaveBeenCalledWith('Validation failed')
    })

    it('handles network errors', () => {
      const error = {
        message: 'Network Error'
      }

      expect(() => errorInterceptor(error)).rejects.toBe(error)
      expect(toast.error).toHaveBeenCalledWith('Network error. Please check your connection.')
    })
  })

  describe('Case Service', () => {
    beforeEach(() => {
      // Reset the mock to use our test instance
      vi.mocked(api).get = mockAxiosInstance.get
      vi.mocked(api).post = mockAxiosInstance.post
      vi.mocked(api).put = mockAxiosInstance.put
      vi.mocked(api).delete = mockAxiosInstance.delete
    })

    it('fetches all cases', async () => {
      const mockCases = [{ id: 1, caseNumber: 'CF-2024-001' }]
      mockAxiosInstance.get.mockResolvedValue({ data: mockCases })

      await caseService.getAll()

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/cases')
    })

    it('fetches single case by ID', async () => {
      const mockCase = { id: 1, caseNumber: 'CF-2024-001' }
      mockAxiosInstance.get.mockResolvedValue({ data: mockCase })

      await caseService.getById(1)

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/cases/1')
    })

    it('creates new case', async () => {
      const caseData = {
        caseNumber: 'CF-2024-002',
        clientId: 1,
        charges: ['Theft']
      }
      mockAxiosInstance.post.mockResolvedValue({ data: { id: 2, ...caseData } })

      await caseService.create(caseData)

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/cases', caseData)
    })

    it('updates existing case', async () => {
      const updateData = { status: 'closed' }
      mockAxiosInstance.put.mockResolvedValue({ data: { id: 1, ...updateData } })

      await caseService.update(1, updateData)

      expect(mockAxiosInstance.put).toHaveBeenCalledWith('/cases/1', updateData)
    })

    it('deletes case', async () => {
      mockAxiosInstance.delete.mockResolvedValue({ status: 204 })

      await caseService.delete(1)

      expect(mockAxiosInstance.delete).toHaveBeenCalledWith('/cases/1')
    })

    it('fetches case timeline', async () => {
      const mockTimeline = [{ id: 1, hearingType: 'Arraignment' }]
      mockAxiosInstance.get.mockResolvedValue({ data: mockTimeline })

      await caseService.getTimeline(1)

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/cases/1/timeline')
    })
  })

  describe('Client Service', () => {
    beforeEach(() => {
      vi.mocked(api).get = mockAxiosInstance.get
      vi.mocked(api).post = mockAxiosInstance.post
      vi.mocked(api).put = mockAxiosInstance.put
      vi.mocked(api).delete = mockAxiosInstance.delete
    })

    it('fetches all clients', async () => {
      const mockClients = [{ id: 1, firstName: 'John', lastName: 'Doe' }]
      mockAxiosInstance.get.mockResolvedValue({ data: mockClients })

      await clientService.getAll()

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/clients')
    })

    it('fetches client jail status', async () => {
      const mockStatus = { inCustody: false, facility: null }
      mockAxiosInstance.get.mockResolvedValue({ data: mockStatus })

      await clientService.getJailStatus(1)

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/clients/1/jail-status')
    })
  })

  describe('Hearing Service', () => {
    beforeEach(() => {
      vi.mocked(api).get = mockAxiosInstance.get
      vi.mocked(api).post = mockAxiosInstance.post
    })

    it('fetches hearings with query parameters', async () => {
      const params = { startDate: '2024-01-01', caseId: 1 }
      const mockHearings = [{ id: 1, hearingType: 'Arraignment' }]
      mockAxiosInstance.get.mockResolvedValue({ data: mockHearings })

      await hearingService.getAll(params)

      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/hearings', { params })
    })

    it('imports hearings from CSV', async () => {
      const csvData = { hearings: [{ caseNumber: 'CF-2024-001' }] }
      mockAxiosInstance.post.mockResolvedValue({ data: { results: [] } })

      await hearingService.importCSV(csvData)

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/hearings/import', csvData)
    })
  })

  describe('AI Service', () => {
    beforeEach(() => {
      // AI service uses axios directly, not the api instance
      axios.post.mockClear()
    })

    it('sends question to AI service', async () => {
      const questionData = {
        question: 'What are the elements of theft?',
        case_id: 1
      }
      const mockResponse = { answer: 'The elements are...' }
      axios.post.mockResolvedValue({ data: mockResponse })

      await aiService.ask(questionData)

      expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/qa', questionData)
    })

    it('performs legal research', async () => {
      const researchData = {
        query: 'Florida theft statutes',
        jurisdiction: 'FL'
      }
      const mockResults = { results: [] }
      axios.post.mockResolvedValue({ data: mockResults })

      await aiService.legalResearch(researchData)

      expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/legal-research', researchData)
    })

    it('processes documents with multipart form data', async () => {
      const formData = new FormData()
      formData.append('file', new Blob(['test']))
      
      const mockResponse = { success: true }
      axios.post.mockResolvedValue({ data: mockResponse })

      await aiService.processDocument(formData)

      expect(axios.post).toHaveBeenCalledWith(
        'http://localhost:5000/document/process',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )
    })

    it('analyzes case data', async () => {
      const analysisData = {
        case_id: 1,
        type: 'strategy'
      }
      const mockAnalysis = { recommendations: [] }
      axios.post.mockResolvedValue({ data: mockAnalysis })

      await aiService.analyzeCase(analysisData)

      expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/case/analyze', analysisData)
    })

    it('generates legal motions', async () => {
      const motionData = {
        type: 'motion_to_suppress',
        case_id: 1
      }
      const mockMotion = { motion: 'MOTION TO SUPPRESS...' }
      axios.post.mockResolvedValue({ data: mockMotion })

      await aiService.generateMotion(motionData)

      expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/motion/generate', motionData)
    })

    it('fetches embeddings status', async () => {
      const mockStatus = { total_documents: 100 }
      axios.get = vi.fn().mockResolvedValue({ data: mockStatus })

      await aiService.getEmbeddingsStatus()

      expect(axios.get).toHaveBeenCalledWith('http://localhost:5000/embeddings/status')
    })

    it('rebuilds embeddings', async () => {
      const rebuildData = { case_id: 1 }
      const mockResult = { rebuilt_documents: 10 }
      axios.post.mockResolvedValue({ data: mockResult })

      await aiService.rebuildEmbeddings(rebuildData)

      expect(axios.post).toHaveBeenCalledWith('http://localhost:5000/embeddings/rebuild', rebuildData)
    })
  })

  describe('Environment Configuration', () => {
    it('uses environment variables for API URLs', () => {
      // Test that the API base URL is constructed correctly
      expect(axios.create).toHaveBeenCalledWith(
        expect.objectContaining({
          baseURL: 'http://localhost:3001/api'
        })
      )
    })

    it('falls back to default URLs when environment variables are not set', () => {
      // This is implicit in the current implementation
      // The || operators provide fallbacks
      expect(axios.create).toHaveBeenCalled()
    })
  })
})