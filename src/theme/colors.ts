export type AppTheme = {
  text: string
  title: string
  background: string
  navBackground: string
  iconColor: string
  iconColorFocused: string
  uiBackground: string
  border: string
  primary: string
  accent: string
  danger: string
}

// Original ZankoBook teal palette.
export const Colors = {
    swatch: '#008080',
    light: {
      text: '#607777',
      title: '#183838',
      background: '#EBEBEB',
      navBackground: '#008080',
      iconColor: '#ffffff',
      iconColorFocused: '#FFFFFF',
      uiBackground: '#E6F4F2',
      border: '#C9E7E3',
      primary: '#008080',
      accent: '#009689',
      danger: '#D94A4A',
    },
    dark: {
      text: '#E6F4F2',
      title: '#FFFFFF',
      background: '#102525',
      navBackground: '#008080',
      iconColor: '#ffffff',
      iconColorFocused: '#FFFFFF',
      uiBackground: '#183838',
      border: '#009689',
      primary: '#009689',
      accent: '#37C7B7',
      danger: '#FF6B6B',
    },
  } as const
