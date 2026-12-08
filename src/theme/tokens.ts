// Condor design tokens. Source: Figma file bvuwc7w2oPXwx7coWsCXL8,
// Design System page (node 5:14 "Condor Design Tokens") and the Mobile App
// frames (page 1:2). Same values as condor-web's src/index.css.

export const colors = {
  brand: '#1E4E2E',
  brand2: '#2D693D',
  brandForeground: '#FAF2E6',
  gold: '#C9A64D',
  background: '#FAF2E6',
  foreground: '#142318',
  card: '#FFFAF2',
  muted: '#F2E6D6',
  mutedForeground: '#4D5950',
  destructive: '#AC312C',
  border: '#E1D6C6',
  input: '#D6D0C6',
  /** Error text on the brand green (sign-in screens); destructive is too dark there. */
  destructiveOnBrand: '#F4C3BE',
} as const

/**
 * Font family names, as registered with expo-font in src/app/_layout.tsx.
 * Figma type scale: Heading Cormorant Garamond Medium 48, Subheading
 * Cormorant Garamond Medium 30, Body DM Sans Regular 16, Label DM Sans Medium 12.
 */
export const fonts = {
  serif: 'CormorantGaramond_500Medium',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
} as const

export const type = {
  heading: { fontFamily: fonts.serif, fontSize: 48, lineHeight: 52 },
  subheading: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36 },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 16, letterSpacing: 1.2 },
} as const

/** Figma: radius 20 for cards, 16 for buttons. */
export const radius = {
  card: 20,
  button: 16,
} as const

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const
