import axios from 'axios'
import toast from 'react-hot-toast'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
})

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem('auth-storage')
    if (token) {
      try {
        const authData = JSON.parse(token)
        // Support both Zustand persist format and direct token
        const actualToken = authData?.state?.token || authData?.token
        if (actualToken) {
          config.headers.Authorization = `Bearer ${actualToken}`
        }
      } catch (error) {
        console.warn('Failed to parse auth token:', error)
      }
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response
  },
  (error) => {
    if (error.response?.status === 401) {
      // Clear auth and redirect to login
      localStorage.removeItem('auth-storage')
      window.location.href = '/login'
      toast.error('Session expired. Please login again.')
    } else if (error.response?.status >= 500) {
      toast.error('Server error. Please try again later.')
    } else if (error.response?.data?.error) {
      toast.error(error.response.data.error)
    } else if (error.message === 'Network Error') {
      toast.error('Network error. Please check your connection.')
    }
    
    return Promise.reject(error)
  }
)

export default api

// API service functions
export const caseService = {
  getAll: () => api.get('/cases'),
  getById: (id) => api.get(`/cases/${id}`),
  create: (data) => api.post('/cases', data),
  update: (id, data) => api.put(`/cases/${id}`, data),
  delete: (id) => api.delete(`/cases/${id}`),
  getTimeline: (id) => api.get(`/cases/${id}/timeline`)
}

export const clientService = {
  getAll: () => api.get('/clients'),
  getById: (id) => api.get(`/clients/${id}`),
  create: (data) => api.post('/clients', data),
  update: (id, data) => api.put(`/clients/${id}`, data),
  delete: (id) => api.delete(`/clients/${id}`),
  getJailStatus: (id) => api.get(`/clients/${id}/jail-status`)
}

export const hearingService = {
  getAll: (params) => api.get('/hearings', { params }),
  getById: (id) => api.get(`/hearings/${id}`),
  create: (data) => api.post('/hearings', data),
  update: (id, data) => api.put(`/hearings/${id}`, data),
  delete: (id) => api.delete(`/hearings/${id}`),
  importCSV: (data) => api.post('/hearings/import', data)
}

export const alertService = {
  getAll: (params) => api.get('/alerts', { params }),
  markAsRead: (id) => api.patch(`/alerts/${id}/read`),
  markAllAsRead: () => api.patch('/alerts/mark-all-read'),
  delete: (id) => api.delete(`/alerts/${id}`),
  getStats: () => api.get('/alerts/stats')
}

export const chatService = {
  getThreads: (caseId) => api.get(`/chat/case/${caseId}`),
  getThread: (threadId) => api.get(`/chat/thread/${threadId}`),
  createThread: (data) => api.post('/chat/thread', data),
  addMessage: (threadId, data) => api.post(`/chat/thread/${threadId}/message`, data),
  updateThread: (threadId, data) => api.patch(`/chat/thread/${threadId}`, data),
  deleteThread: (threadId) => api.delete(`/chat/thread/${threadId}`),
  search: (params) => api.get('/chat/search', { params })
}

export const fileService = {
  upload: (caseId, formData) => {
    return api.post(`/files/upload/${caseId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },
  getForCase: (caseId) => api.get(`/files/case/${caseId}`),
  download: (fileId) => api.get(`/files/download/${fileId}`, { responseType: 'blob' }),
  delete: (fileId) => api.delete(`/files/${fileId}`),
  updateMetadata: (fileId, data) => api.patch(`/files/${fileId}`, data)
}

// AI service functions
const AI_API_URL = import.meta.env.VITE_AI_API_URL || 'http://localhost:5000'

export const aiService = {
  ask: (data) => axios.post(`${AI_API_URL}/qa`, data),
  legalResearch: (data) => axios.post(`${AI_API_URL}/legal-research`, data),
  processDocument: (formData) => {
    return axios.post(`${AI_API_URL}/document/process`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  },
  processTranscript: (data) => axios.post(`${AI_API_URL}/transcript/process`, data),
  analyzeCase: (data) => axios.post(`${AI_API_URL}/case/analyze`, data),
  generateMotion: (data) => axios.post(`${AI_API_URL}/motion/generate`, data),
  getEmbeddingsStatus: () => axios.get(`${AI_API_URL}/embeddings/status`),
  rebuildEmbeddings: (data) => axios.post(`${AI_API_URL}/embeddings/rebuild`, data)
}