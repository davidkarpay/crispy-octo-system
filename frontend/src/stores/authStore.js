import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import api from '../services/api'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email, password) => {
        set({ isLoading: true })
        try {
          console.log('Attempting login with email:', email)
          const response = await api.post('/auth/login', { email, password })
          const { user, token } = response.data
          
          console.log('Login successful, user:', user)
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false
          })
          
          // Set token for future requests
          api.defaults.headers.common['Authorization'] = `Bearer ${token}`
          
          return { success: true }
        } catch (error) {
          console.error('Login error:', error.response?.data || error.message)
          set({ isLoading: false })
          return {
            success: false,
            error: error.response?.data?.message || error.response?.data?.error || 'Login failed'
          }
        }
      },

      register: async (userData) => {
        set({ isLoading: true })
        try {
          console.log('Registering user with data:', userData)
          const response = await api.post('/auth/register', userData)
          const { user, token } = response.data
          
          set({
            user,
            token,
            isAuthenticated: true,
            isLoading: false
          })
          
          api.defaults.headers.common['Authorization'] = `Bearer ${token}`
          
          return { success: true }
        } catch (error) {
          console.error('Registration error:', error.response?.data || error.message)
          set({ isLoading: false })
          return {
            success: false,
            error: error.response?.data?.message || error.response?.data?.error || 'Registration failed'
          }
        }
      },

      logout: () => {
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false
        })
        
        delete api.defaults.headers.common['Authorization']
      },

      updateUser: (userData) => {
        set((state) => ({
          user: { ...state.user, ...userData }
        }))
      },

      initializeAuth: () => {
        const { token } = get()
        if (token) {
          api.defaults.headers.common['Authorization'] = `Bearer ${token}`
        }
      }
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated
      })
    }
  )
)

// Initialize auth on app start
useAuthStore.getState().initializeAuth()