import api, { TOKEN_KEY } from '@/api/client'
import axios from 'axios'
import * as SecureStore from 'expo-secure-store'

export interface LoginCredentials {
  email: string
  password: string
}

export interface AuthUser {
  id: number
  name: string
  email: string
  phone: string | null
  type: string
  is_active: number
  roles: {
    id: number
    name: string
  }[]
  scopes?: {
    id: number
    role: { id: number; name: string }
    scope_type: string
    scope_id: number | null
    scope?: { id: number | null; name: string | null; university?: { id: number | null; name: string | null }; faculty?: { id: number | null; name: string | null; university?: { id: number | null; name: string | null } } }
  }[]
}

interface LoginResponse {
  success: boolean
  message: string
  data: {
    token: string
    userData: AuthUser
  }
}

export function getAuthErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data

    if (data?.errors) {
      const firstError = Object.values(
        data.errors as Record<string, string[]>,
      ).flat()[0]

      if (firstError) return firstError
    }

    if (typeof data?.message === 'string') {
      return data.message
    }

    if (!error.response) {
      return 'Cannot reach the server. Check your Tailscale connection.'
    }

    if (error.response.status >= 500) {
      return 'The server encountered an error. Please try again.'
    }
  }

  if (error instanceof Error) return error.message

  return 'Something went wrong. Please try again.'
}

export async function login(credentials: LoginCredentials): Promise<AuthUser> {
  try {
    const response = await api.post<LoginResponse>('/auth/login', credentials)

    const { success, data, message } = response.data

    if (!success || !data?.token || !data?.userData) {
      throw new Error(message || 'Login failed.')
    }

    await SecureStore.setItemAsync(TOKEN_KEY, data.token)

    return data.userData
  } catch (error) {
    throw new Error(getAuthErrorMessage(error))
  }
}

export async function restoreSession(): Promise<AuthUser | null> {
  const token = await SecureStore.getItemAsync(TOKEN_KEY)
  if (!token) return null

  try {
    const response = await api.get<{ success: boolean; message: string; data: AuthUser }>('/auth/me')
    const { success, data, message } = response.data
    if (!success || !data?.id) throw new Error(message || 'Could not restore your session.')
    if (!data.is_active) {
      await SecureStore.deleteItemAsync(TOKEN_KEY)
      return null
    }
    return data
  } catch (error) {
    if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) {
      await SecureStore.deleteItemAsync(TOKEN_KEY)
      return null
    }
    // A disconnected VPN or stopped backend is not an expired login.
    throw new Error(getAuthErrorMessage(error))
  }
}

export async function logout(): Promise<void> {
  const token = await SecureStore.getItemAsync(TOKEN_KEY)
  // Clear the local session before waiting for the remote server.
  await SecureStore.deleteItemAsync(TOKEN_KEY)
  if (token) {
    // Use the captured old token, even if another user signs in immediately.
    void api.post('/auth/logout', undefined, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 5000,
    }).catch(() => {
      // Local logout succeeds even if the backend is temporarily unreachable.
    })
  }
}

export async function changePassword(credentials: { currentPassword: string; newPassword: string }): Promise<void> {
  try {
    const response = await api.post<{ success: boolean; message: string }>('/auth/change-password', {
      current_password: credentials.currentPassword,
      password: credentials.newPassword,
    })
    if (!response.data.success) throw new Error(response.data.message)
  } catch (error) {
    throw new Error(getAuthErrorMessage(error))
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  try {
    const response = await api.post<{ success: boolean; message: string }>('/auth/forget-password', { email })
    if (!response.data.success) throw new Error(response.data.message)
  } catch (error) {
    throw new Error(getAuthErrorMessage(error))
  }
}
