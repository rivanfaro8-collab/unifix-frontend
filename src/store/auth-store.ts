import {
  login as loginService,
  logout as logoutService,
  restoreSession as restoreSessionService,
  getAuthErrorMessage,
  type AuthUser,
  type LoginCredentials,
} from '@/features/auth/auth.service'
import { create } from 'zustand'

type SessionStatus = 'checking' | 'ready' | 'error'

interface AuthState {
  sessionVersion: number
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  sessionStatus: SessionStatus
  sessionError: string | null
  restoreSession: () => Promise<void>
  login: (credentials: LoginCredentials) => Promise<void>
  logout: () => Promise<void>
  clearError: () => void
}

let restoreInFlight: Promise<void> | null = null

export const useAuthStore = create<AuthState>((set, get) => ({
  sessionVersion: 0,
  user: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
  sessionStatus: 'checking',
  sessionError: null,

  restoreSession: () => {
    if (restoreInFlight) return restoreInFlight
    set({ sessionStatus: 'checking', sessionError: null })
    restoreInFlight = (async () => {
      try {
        const user = await restoreSessionService()
        set({ sessionVersion: get().sessionVersion + 1, user, isAuthenticated: !!user, sessionStatus: 'ready', sessionError: null })
      } catch (error) {
        set({ user: null, isAuthenticated: false, sessionStatus: 'error', sessionError: getAuthErrorMessage(error) })
      } finally {
        restoreInFlight = null
      }
    })()
    return restoreInFlight
  },

  login: async (credentials) => {
    set({ isLoading: true, error: null })
    try {
      const user = await loginService(credentials)
      set({ sessionVersion: get().sessionVersion + 1, user, isAuthenticated: true, error: null, sessionStatus: 'ready', sessionError: null })
    } catch (error) {
      set({ error: getAuthErrorMessage(error) })
      throw error
    } finally {
      set({ isLoading: false })
    }
  },

  logout: async () => {
    // If secure storage cannot be cleared, don't pretend the session was removed.
    await logoutService()
    set({
      sessionVersion: get().sessionVersion + 1, user: null, isAuthenticated: false, error: null, isLoading: false,
      sessionStatus: 'ready', sessionError: null,
    })
  },

  clearError: () => set({ error: null }),
}))
