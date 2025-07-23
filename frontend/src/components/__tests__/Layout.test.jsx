import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Layout from '../Layout'
import { renderWithProviders, mockAuthStore } from '../../test/utils'

// Mock the auth store
vi.mock('../../stores/authStore', () => ({
  useAuthStore: () => mockAuthStore
}))

// Mock react-router-dom location
const mockLocation = { pathname: '/' }
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useLocation: () => mockLocation,
    Link: ({ children, to, className, onClick }) => (
      <a href={to} className={className} onClick={onClick}>
        {children}
      </a>
    )
  }
})

describe('Layout Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the main layout structure', () => {
    renderWithProviders(
      <Layout>
        <div data-testid="test-content">Test Content</div>
      </Layout>
    )

    expect(screen.getByText('Second Chair')).toBeInTheDocument()
    expect(screen.getByTestId('test-content')).toBeInTheDocument()
  })

  it('renders all navigation links', () => {
    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    expect(screen.getByText('Dashboard')).toBeInTheDocument()
    expect(screen.getByText('Clients')).toBeInTheDocument()
    expect(screen.getByText('Hearings')).toBeInTheDocument()
    expect(screen.getByText('Research')).toBeInTheDocument()
    expect(screen.getByText('Tasks')).toBeInTheDocument()
    expect(screen.getByText('Settings')).toBeInTheDocument()
  })

  it('displays user information in sidebar', () => {
    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    expect(screen.getByText('Test User')).toBeInTheDocument()
    expect(screen.getByText('test@example.com')).toBeInTheDocument()
  })

  it('highlights active navigation item', () => {
    mockLocation.pathname = '/clients'
    
    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    const clientsLink = screen.getByText('Clients').closest('a')
    expect(clientsLink).toHaveClass('active')
  })

  it('opens mobile sidebar when hamburger menu is clicked', async () => {
    const user = userEvent.setup()
    
    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    // Mobile sidebar should be hidden initially
    const mobileSidebar = document.querySelector('.lg\\:hidden .fixed')
    expect(mobileSidebar).toHaveClass('hidden')

    // Click hamburger menu
    const hamburgerButton = screen.getByRole('button', { name: /open sidebar/i }) ||
                           document.querySelector('.lg\\:hidden button')
    
    if (hamburgerButton) {
      await user.click(hamburgerButton)
      await waitFor(() => {
        expect(mobileSidebar).not.toHaveClass('hidden')
      })
    }
  })

  it('closes mobile sidebar when close button is clicked', async () => {
    const user = userEvent.setup()
    
    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    // First open the sidebar
    const hamburgerButton = document.querySelector('.lg\\:hidden button')
    if (hamburgerButton) {
      await user.click(hamburgerButton)
    }

    // Then close it
    const closeButton = screen.getByRole('button', { name: /close sidebar/i }) ||
                       document.querySelector('[data-testid="close-sidebar"]')
    
    if (closeButton) {
      await user.click(closeButton)
      
      await waitFor(() => {
        const mobileSidebar = document.querySelector('.lg\\:hidden .fixed')
        expect(mobileSidebar).toHaveClass('hidden')
      })
    }
  })

  it('closes mobile sidebar when navigation link is clicked', async () => {
    const user = userEvent.setup()
    
    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    // Open sidebar first
    const hamburgerButton = document.querySelector('.lg\\:hidden button')
    if (hamburgerButton) {
      await user.click(hamburgerButton)
    }

    // Click a navigation link
    const dashboardLink = screen.getAllByText('Dashboard')[1] // Mobile version
    await user.click(dashboardLink)

    await waitFor(() => {
      const mobileSidebar = document.querySelector('.lg\\:hidden .fixed')
      expect(mobileSidebar).toHaveClass('hidden')
    })
  })

  it('calls logout function when logout button is clicked', async () => {
    const user = userEvent.setup()
    
    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    const logoutButton = screen.getByTitle('Logout')
    await user.click(logoutButton)

    expect(mockAuthStore.logout).toHaveBeenCalled()
  })

  it('renders notification bell', () => {
    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    const notificationButton = document.querySelector('[data-testid="notifications"]') ||
                              screen.getByRole('button', { name: /notifications/i })
    expect(notificationButton).toBeInTheDocument()
  })

  it('applies correct CSS classes for responsive design', () => {
    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    // Check main layout structure
    const mainContent = document.querySelector('.lg\\:pl-64')
    expect(mainContent).toBeInTheDocument()

    // Check desktop sidebar
    const desktopSidebar = document.querySelector('.hidden.lg\\:fixed')
    expect(desktopSidebar).toBeInTheDocument()
  })

  it('renders children content correctly', () => {
    const testContent = (
      <div>
        <h1>Test Page</h1>
        <p>This is test content</p>
      </div>
    )

    renderWithProviders(
      <Layout>
        {testContent}
      </Layout>
    )

    expect(screen.getByText('Test Page')).toBeInTheDocument()
    expect(screen.getByText('This is test content')).toBeInTheDocument()
  })

  it('handles missing user data gracefully', () => {
    const mockEmptyAuthStore = {
      ...mockAuthStore,
      user: null
    }

    vi.mocked(vi.importActual('../../stores/authStore')).useAuthStore = () => mockEmptyAuthStore

    renderWithProviders(
      <Layout>
        <div>Content</div>
      </Layout>
    )

    // Should not crash, layout should still render
    expect(screen.getByText('Second Chair')).toBeInTheDocument()
  })
})