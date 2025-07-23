import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginPage from '../LoginPage'
import { renderWithProviders, fillForm, submitForm } from '../../test/utils'
import toast from 'react-hot-toast'

// Mock the auth store
const mockAuthStore = {
  login: vi.fn(),
  register: vi.fn(),
  isLoading: false
}

vi.mock('../../stores/authStore', () => ({
  useAuthStore: () => mockAuthStore
}))

describe('LoginPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockAuthStore.isLoading = false
  })

  describe('Initial Render', () => {
    it('renders login form by default', () => {
      renderWithProviders(<LoginPage />)

      expect(screen.getByText('Second Chair')).toBeInTheDocument()
      expect(screen.getByText('Sign in to your account')).toBeInTheDocument()
      expect(screen.getByText('Public Defender Case Management System')).toBeInTheDocument()
      
      expect(screen.getByPlaceholderText('Email address')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Password')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument()
    })

    it('shows toggle to registration mode', () => {
      renderWithProviders(<LoginPage />)

      expect(screen.getByText("Don't have an account? Sign up")).toBeInTheDocument()
    })

    it('displays security message', () => {
      renderWithProviders(<LoginPage />)

      expect(screen.getByText('Secure • Encrypted • HIPAA Compliant')).toBeInTheDocument()
    })
  })

  describe('Login Functionality', () => {
    it('submits login form with valid data', async () => {
      const user = userEvent.setup()
      mockAuthStore.login.mockResolvedValue({ success: true })

      renderWithProviders(<LoginPage />)

      await user.type(screen.getByPlaceholderText('Email address'), 'test@example.com')
      await user.type(screen.getByPlaceholderText('Password'), 'password123')
      await user.click(screen.getByRole('button', { name: 'Sign In' }))

      await waitFor(() => {
        expect(mockAuthStore.login).toHaveBeenCalledWith('test@example.com', 'password123')
      })
    })

    it('shows error message on login failure', async () => {
      const user = userEvent.setup()
      mockAuthStore.login.mockResolvedValue({ 
        success: false, 
        error: 'Invalid credentials' 
      })

      renderWithProviders(<LoginPage />)

      await user.type(screen.getByPlaceholderText('Email address'), 'test@example.com')
      await user.type(screen.getByPlaceholderText('Password'), 'wrongpassword')
      await user.click(screen.getByRole('button', { name: 'Sign In' }))

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('Invalid credentials')
      })
    })

    it('validates email format', async () => {
      const user = userEvent.setup()
      renderWithProviders(<LoginPage />)

      await user.type(screen.getByPlaceholderText('Email address'), 'invalid-email')
      await user.type(screen.getByPlaceholderText('Password'), 'password123')
      await user.click(screen.getByRole('button', { name: 'Sign In' }))

      await waitFor(() => {
        expect(screen.getByText('Please enter a valid email')).toBeInTheDocument()
      })

      expect(mockAuthStore.login).not.toHaveBeenCalled()
    })

    it('validates required fields', async () => {
      const user = userEvent.setup()
      renderWithProviders(<LoginPage />)

      await user.click(screen.getByRole('button', { name: 'Sign In' }))

      await waitFor(() => {
        expect(screen.getByText('Email is required')).toBeInTheDocument()
        expect(screen.getByText('Password is required')).toBeInTheDocument()
      })

      expect(mockAuthStore.login).not.toHaveBeenCalled()
    })

    it('shows loading state during login', async () => {
      const user = userEvent.setup()
      mockAuthStore.isLoading = true

      renderWithProviders(<LoginPage />)

      const submitButton = screen.getByRole('button')
      expect(submitButton).toBeDisabled()
      expect(submitButton.querySelector('.animate-spin')).toBeInTheDocument()
    })
  })

  describe('Registration Mode', () => {
    it('switches to registration form', async () => {
      const user = userEvent.setup()
      renderWithProviders(<LoginPage />)

      await user.click(screen.getByText("Don't have an account? Sign up"))

      expect(screen.getByText('Create your account')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('First name')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Last name')).toBeInTheDocument()
      expect(screen.getByPlaceholderText('Bar number (optional)')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Create Account' })).toBeInTheDocument()
    })

    it('switches back to login form', async () => {
      const user = userEvent.setup()
      renderWithProviders(<LoginPage />)

      // Switch to registration
      await user.click(screen.getByText("Don't have an account? Sign up"))
      
      // Switch back to login
      await user.click(screen.getByText('Already have an account? Sign in'))

      expect(screen.getByText('Sign in to your account')).toBeInTheDocument()
      expect(screen.queryByPlaceholderText('First name')).not.toBeInTheDocument()
    })

    it('submits registration form with valid data', async () => {
      const user = userEvent.setup()
      mockAuthStore.register.mockResolvedValue({ success: true })

      renderWithProviders(<LoginPage />)

      // Switch to registration mode
      await user.click(screen.getByText("Don't have an account? Sign up"))

      // Fill registration form
      await user.type(screen.getByPlaceholderText('First name'), 'John')
      await user.type(screen.getByPlaceholderText('Last name'), 'Doe')
      await user.type(screen.getByPlaceholderText('Email address'), 'john@example.com')
      await user.type(screen.getByPlaceholderText('Password'), 'password123')
      await user.type(screen.getByPlaceholderText('Bar number (optional)'), 'FL123456')

      await user.click(screen.getByRole('button', { name: 'Create Account' }))

      await waitFor(() => {
        expect(mockAuthStore.register).toHaveBeenCalledWith({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          password: 'password123',
          barNumber: 'FL123456'
        })
      })
    })

    it('validates registration form fields', async () => {
      const user = userEvent.setup()
      renderWithProviders(<LoginPage />)

      // Switch to registration mode
      await user.click(screen.getByText("Don't have an account? Sign up"))

      await user.click(screen.getByRole('button', { name: 'Create Account' }))

      await waitFor(() => {
        expect(screen.getByText('First name is required')).toBeInTheDocument()
        expect(screen.getByText('Last name is required')).toBeInTheDocument()
        expect(screen.getByText('Email is required')).toBeInTheDocument()
        expect(screen.getByText('Password is required')).toBeInTheDocument()
      })

      expect(mockAuthStore.register).not.toHaveBeenCalled()
    })

    it('validates password length in registration', async () => {
      const user = userEvent.setup()
      renderWithProviders(<LoginPage />)

      // Switch to registration mode
      await user.click(screen.getByText("Don't have an account? Sign up"))

      await user.type(screen.getByPlaceholderText('First name'), 'John')
      await user.type(screen.getByPlaceholderText('Last name'), 'Doe')
      await user.type(screen.getByPlaceholderText('Email address'), 'john@example.com')
      await user.type(screen.getByPlaceholderText('Password'), 'short')

      await user.click(screen.getByRole('button', { name: 'Create Account' }))

      await waitFor(() => {
        expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument()
      })

      expect(mockAuthStore.register).not.toHaveBeenCalled()
    })

    it('shows error message on registration failure', async () => {
      const user = userEvent.setup()
      mockAuthStore.register.mockResolvedValue({ 
        success: false, 
        error: 'User already exists' 
      })

      renderWithProviders(<LoginPage />)

      // Switch to registration mode
      await user.click(screen.getByText("Don't have an account? Sign up"))

      // Fill form with valid data
      await user.type(screen.getByPlaceholderText('First name'), 'John')
      await user.type(screen.getByPlaceholderText('Last name'), 'Doe')
      await user.type(screen.getByPlaceholderText('Email address'), 'existing@example.com')
      await user.type(screen.getByPlaceholderText('Password'), 'password123')

      await user.click(screen.getByRole('button', { name: 'Create Account' }))

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('User already exists')
      })
    })

    it('resets form when switching modes', async () => {
      const user = userEvent.setup()
      renderWithProviders(<LoginPage />)

      // Fill login form
      await user.type(screen.getByPlaceholderText('Email address'), 'test@example.com')
      await user.type(screen.getByPlaceholderText('Password'), 'password')

      // Switch to registration
      await user.click(screen.getByText("Don't have an account? Sign up"))

      // Form should be reset
      expect(screen.getByPlaceholderText('Email address')).toHaveValue('')
      expect(screen.getByPlaceholderText('Password')).toHaveValue('')
    })
  })

  describe('Error Handling', () => {
    it('handles unexpected errors gracefully', async () => {
      const user = userEvent.setup()
      mockAuthStore.login.mockRejectedValue(new Error('Network error'))

      renderWithProviders(<LoginPage />)

      await user.type(screen.getByPlaceholderText('Email address'), 'test@example.com')
      await user.type(screen.getByPlaceholderText('Password'), 'password123')
      await user.click(screen.getByRole('button', { name: 'Sign In' }))

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledWith('An unexpected error occurred')
      })
    })

    it('clears form errors when switching modes', async () => {
      const user = userEvent.setup()
      renderWithProviders(<LoginPage />)

      // Trigger validation errors
      await user.click(screen.getByRole('button', { name: 'Sign In' }))

      await waitFor(() => {
        expect(screen.getByText('Email is required')).toBeInTheDocument()
      })

      // Switch to registration
      await user.click(screen.getByText("Don't have an account? Sign up"))

      // Errors should be cleared
      await waitFor(() => {
        expect(screen.queryByText('Email is required')).not.toBeInTheDocument()
      })
    })
  })

  describe('Accessibility', () => {
    it('has proper form labels and structure', () => {
      renderWithProviders(<LoginPage />)

      const emailInput = screen.getByPlaceholderText('Email address')
      const passwordInput = screen.getByPlaceholderText('Password')

      expect(emailInput).toHaveAttribute('type', 'email')
      expect(passwordInput).toHaveAttribute('type', 'password')
    })

    it('provides screen reader labels', () => {
      renderWithProviders(<LoginPage />)

      expect(screen.getByLabelText('Email address')).toBeInTheDocument()
      expect(screen.getByLabelText('Password')).toBeInTheDocument()
    })
  })
})