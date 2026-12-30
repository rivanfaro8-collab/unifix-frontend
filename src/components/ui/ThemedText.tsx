import { Children, isValidElement, type ReactNode } from 'react'
import { Text, type TextProps } from 'react-native'
import { useTranslation } from 'react-i18next'

import { useAppTheme } from '@/store/theme-store'

type ThemedTextProps = TextProps & {
  title?: boolean
  translate?: boolean
}

function translateChildren(children: ReactNode, t: (key: string, options?: object) => string): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === 'string') {
      return t(child, { defaultValue: child })
    }
    if (Array.isArray(child)) return translateChildren(child, t)
    if (isValidElement(child)) return child
    return child
  })
}

export default function ThemedText({ style, title = false, translate = true, children, ...props }: ThemedTextProps) {
  const theme = useAppTheme()
  const { t } = useTranslation()

  return (
    <Text style={[{ color: title ? theme.title : theme.text }, style]} {...props}>
      {translate ? translateChildren(children, (key) => t(key, { defaultValue: key })) : children}
    </Text>
  )
}
