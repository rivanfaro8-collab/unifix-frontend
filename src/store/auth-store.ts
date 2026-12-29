import {
  login as loginService,
  logout as logoutService,
  type AuthUser,
  type LoginCredentials,
} from '@/features/auth/auth.service'
import { create } from 'zustand'

interface AuthState {
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null

  login: (credentials: LoginCredentials) => Promise<void>
  logout: () => Promise<void>
  clearError: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,

  login: async (credentials) => {
    set({ isLoading: true, error: null })

    try {
      const user = await loginService(credentials)

      set({
        user,
        isAuthenticated: true,
        error: null,
      })
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please try again.'

      set({ error: message })
      throw error
    } finally {
      set({ isLoading: false })
    }
  },

  logout: async () => {
    try {
      await logoutService()
    } finally {
      set({
        user: null,
        isAuthenticated: false,
        error: null,
        isLoading: false,
      })
    }
  },

  clearError: () => set({ error: null }),
}))
