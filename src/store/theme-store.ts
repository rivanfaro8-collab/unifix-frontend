import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { Colors, type AppTheme } from '@/theme/colors'

export type ThemeMode = 'light' | 'dark'
type ThemeState = { themeMode: ThemeMode; toggleTheme: () => void; setThemeMode: (mode: ThemeMode) => void }
const storage: StateStorage = {
  getItem: (key) => SecureStore.getItemAsync(key),
  setItem: (key, value) => SecureStore.setItemAsync(key, value),
  removeItem: (key) => SecureStore.deleteItemAsync(key),
}
export const useThemeStore = create<ThemeState>()(persist(
  (set) => ({
    themeMode: 'light',
    toggleTheme: () => set((state) => ({ themeMode: state.themeMode === 'dark' ? 'light' : 'dark' })),
    setThemeMode: (themeMode) => set({ themeMode }),
  }),
  { name: 'unifix-theme-mode', storage: createJSONStorage(() => storage), partialize: (state) => ({ themeMode: state.themeMode }) },
))
export const useAppTheme = (): AppTheme => Colors[useThemeStore((state) => state.themeMode)]
