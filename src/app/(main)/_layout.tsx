import { Ionicons } from '@expo/vector-icons'
import { Redirect, Tabs } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { View, useWindowDimensions } from 'react-native'
import { Drawer } from 'react-native-drawer-layout'
import { AppProviders } from '@/providers/app-providers'
import SessionGate from '@/components/layout/SessionGate'
import { canAccessAdmin, isSuperAdmin } from '@/features/admin/access'
import AppDrawer from '@/components/layout/AppDrawer'
import AppHeader from '@/components/layout/AppHeader'
import { useAppTheme } from '@/store/theme-store'
import { useAuthStore } from '@/store/auth-store'

export default function MainLayout() {
  const theme = useAppTheme()
  const session = useAuthStore((state) => state.sessionVersion)
  const signedIn = useAuthStore((state) => state.isAuthenticated)
  const user = useAuthStore((state) => state.user)
  const superAdmin = isSuperAdmin(user)
  const admin = canAccessAdmin(user)
  const status = useAuthStore((state) => state.sessionStatus)
  const { t } = useTranslation()
  const { width } = useWindowDimensions()
  const [open, setOpen] = useState(false)
  if (status !== 'ready') return <SessionGate />
  if (!signedIn) return <Redirect href='/(auth)/login' />

  return (
    <AppProviders key={session}>
    <Drawer open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}
      drawerPosition='left' drawerType='front' swipeEnabled
      drawerStyle={{ width: Math.min(width * 0.84, 380), backgroundColor: theme.background }}
      overlayStyle={{ backgroundColor: 'rgba(0, 0, 0, 0.36)' }}
      renderDrawerContent={() => <AppDrawer onClose={() => setOpen(false)} />}>
      <View style={{ flex: 1, backgroundColor: theme.background }}>
        <AppHeader onMenuPress={() => setOpen(true)} />
        <Tabs screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: theme.background },
          tabBarActiveTintColor: theme.primary,
          tabBarInactiveTintColor: theme.text,
          tabBarStyle: { backgroundColor: theme.background, borderTopColor: theme.border },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        }}>
          <Tabs.Screen name='dashboard' options={{
            title: t('Dashboard'),
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'grid' : 'grid-outline'} size={size} color={typeof color === 'string' ? color : theme.text} />
          }} />
          <Tabs.Screen name='user-management' options={{
            title: t('Users'),
            href: admin ? undefined : null,
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'people' : 'people-outline'} size={size} color={typeof color === 'string' ? color : theme.text} />
          }} />
          <Tabs.Screen name='universities' options={{
            title: t(superAdmin ? 'Universities' : 'Organization'),
            href: admin ? undefined : null,
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'business' : 'business-outline'} size={size} color={typeof color === 'string' ? color : theme.text} />
          }} />
          <Tabs.Screen name='buildings' options={{
            title: t('Buildings'),
            href: admin ? undefined : null,
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={typeof color === 'string' ? color : theme.text} />
          }} />
          <Tabs.Screen name='profile' options={{
            title: t('Profile'),
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} size={size} color={typeof color === 'string' ? color : theme.text} />
          }} />
        </Tabs>
      </View>
    </Drawer>
    </AppProviders>
  )
}
