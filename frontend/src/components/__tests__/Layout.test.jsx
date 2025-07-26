import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import Layout from '../Layout'
import { useAuthStore } from '../../stores/authStore'

// Mock the auth store
vi.mock('../../stores/authStore')

describe('Layout Component', () => {
  const mockUser = {
    id: 1,
    firstName: 'John',
    lastName: 'Doe',
    email: 'john@example.com'
  }

  beforeEach(() => {
    useAuthStore.mockReturnValue({
      user: mockUser,
      logout: vi.fn()
    })
  })

  it('renders navigation links', () => {
    render(
      <BrowserRouter>
        <Layout>
          <div>Test Content</div>
        </Layout>
      </BrowserRouter>
    )

    expect(screen.getByText('Dashboard')).toBeInTheDocument()
    expect(screen.getByText('Clients')).toBeInTheDocument()
    expect(screen.getByText('Hearings')).toBeInTheDocument()
    expect(screen.getByText('Research')).toBeInTheDocument()
    expect(screen.getByText('Tasks')).toBeInTheDocument()
    expect(screen.getByText('Settings')).toBeInTheDocument()
  })

  it('displays user name', () => {
    render(
      <BrowserRouter>
        <Layout>
          <div>Test Content</div>
        </Layout>
      </BrowserRouter>
    )

    expect(screen.getByText('John Doe')).toBeInTheDocument()
  })

  it('toggles mobile menu', () => {
    render(
      <BrowserRouter>
        <Layout>
          <div>Test Content</div>
        </Layout>
      </BrowserRouter>
    )

    // Mobile menu should be hidden initially
    const mobileMenu = screen.getByRole('navigation', { hidden: true })
    expect(mobileMenu).toHaveClass('hidden')

    // Click menu button
    const menuButton = screen.getByRole('button', { name: /open sidebar/i })
    fireEvent.click(menuButton)

    // Mobile menu should be visible
    expect(mobileMenu).not.toHaveClass('hidden')
  })

  it('calls logout when logout button is clicked', () => {
    const mockLogout = vi.fn()
    useAuthStore.mockReturnValue({
      user: mockUser,
      logout: mockLogout
    })

    render(
      <BrowserRouter>
        <Layout>
          <div>Test Content</div>
        </Layout>
      </BrowserRouter>
    )

    const logoutButton = screen.getByRole('button', { name: /sign out/i })
    fireEvent.click(logoutButton)

    expect(mockLogout).toHaveBeenCalled()
  })
})