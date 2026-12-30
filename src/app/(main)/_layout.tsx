import { Ionicons } from '@expo/vector-icons'
import { Redirect, Tabs } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { View, useWindowDimensions } from 'react-native'
import { Drawer } from 'react-native-drawer-layout'
import AppDrawer from '@/components/layout/AppDrawer'
import AppHeader from '@/components/layout/AppHeader'
import { useAppTheme } from '@/store/theme-store'
import { useAuthStore } from '@/store/auth-store'

export default function MainLayout() {
  const theme = useAppTheme()
  const signedIn = useAuthStore((state) => state.isAuthenticated)
  const { t } = useTranslation()
  const { width } = useWindowDimensions()
  const [open, setOpen] = useState(false)
  if (!signedIn) return <Redirect href='/(auth)/login' />

  return (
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
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'grid' : 'grid-outline'} size={size} color={color} />
          }} />
          <Tabs.Screen name='profile' options={{
            title: t('Profile'),
            tabBarIcon: ({ color, size, focused }) => <Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} size={size} color={color} />
          }} />
        </Tabs>
      </View>
    </Drawer>
  )
}
