import { type ViewProps, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useAppTheme } from '@/store/theme-store'

type ThemedViewProps = ViewProps & {
  safe?: boolean
  edges?: import('react-native-safe-area-context').Edge[]
}

export default function ThemedView({ safe = false, edges, style, ...props }: ThemedViewProps) {
  const theme = useAppTheme()
  const themedStyle = [{ backgroundColor: theme.background }, style]
  return safe ? <SafeAreaView {...props} edges={edges} style={themedStyle} /> : <View {...props} style={themedStyle} />
}
