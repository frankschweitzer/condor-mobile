import { CormorantGaramond_500Medium } from '@expo-google-fonts/cormorant-garamond/500Medium'
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular'
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium'

import { fonts } from './tokens'

/** The font files for expo-font's useFonts, keyed by the names in `fonts`. */
export const fontAssets = {
  [fonts.serif]: CormorantGaramond_500Medium,
  [fonts.sans]: DMSans_400Regular,
  [fonts.sansMedium]: DMSans_500Medium,
}
