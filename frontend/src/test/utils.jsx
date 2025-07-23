import { render } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from 'react-query'
import { vi } from 'vitest'

// Test utilities for consistent test setup
export const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      cacheTime: 0
    },
    mutations: {
      retry: false
    }
  },
  logger: {
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn()
  }
})

export const TestWrapper = ({ children, queryClient = createTestQueryClient() }) => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      {children}
    </BrowserRouter>
  </QueryClientProvider>
)

export const renderWithProviders = (ui, options = {}) => {
  const { queryClient, ...renderOptions } = options
  
  const Wrapper = ({ children }) => (
    <TestWrapper queryClient={queryClient}>
      {children}
    </TestWrapper>
  )

  return render(ui, { wrapper: Wrapper, ...renderOptions })
}

// Mock API responses
export const mockApiResponse = (data, status = 200) => ({
  data,
  status,
  statusText: 'OK',
  headers: {},
  config: {}
})

export const mockApiError = (message = 'API Error', status = 500) => ({
  response: {
    data: { error: message },
    status,
    statusText: 'Internal Server Error'
  },
  message
})

// Mock user data
export const mockUser = {
  id: 1,
  email: 'test@example.com',
  firstName: 'Test',
  lastName: 'User',
  role: 'attorney'
}

export const mockClient = {
  id: 1,
  firstName: 'John',
  lastName: 'Doe',
  email: 'john.doe@email.com',
  phoneNumber: '555-0123',
  jailStatus: 'released'
}

export const mockCase = {
  id: 1,
  caseNumber: 'CF-2024-001',
  status: 'active',
  charges: ['Theft - Third Degree'],
  courtDivision: 'Criminal Division A',
  client: mockClient,
  hearings: [],
  files: []
}

export const mockHearing = {
  id: 1,
  caseId: 1,
  hearingType: 'Arraignment',
  scheduledDate: '2024-02-15T10:00:00Z',
  courtroom: 'A-1',
  case: mockCase
}

export const mockAlert = {
  id: 1,
  title: 'Upcoming Court Date',
  message: 'You have a hearing scheduled for tomorrow',
  alertType: 'court_date',
  priority: 'high',
  status: 'unread',
  createdAt: '2024-01-14T10:00:00Z'
}

// Test helpers
export const waitForLoadingToFinish = async () => {
  await new Promise(resolve => setTimeout(resolve, 0))
}

export const mockAuthStore = {
  user: mockUser,
  token: 'mock-jwt-token',
  isAuthenticated: true,
  isLoading: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  updateUser: vi.fn()
}

// Form test helpers
export const fillForm = async (container, formData) => {
  const { user } = await import('@testing-library/user-event')
  
  for (const [name, value] of Object.entries(formData)) {
    const input = container.querySelector(`[name="${name}"]`)
    if (input) {
      await user.clear(input)
      await user.type(input, value)
    }
  }
}

export const submitForm = async (container) => {
  const { user } = await import('@testing-library/user-event')
  const submitButton = container.querySelector('button[type="submit"]')
  if (submitButton) {
    await user.click(submitButton)
  }
}