// Dynamic additions to app.json. Android push needs the Firebase Android
// app's google-services.json in the native build; it is not committed. Point
// GOOGLE_SERVICES_JSON at the file (locally) or at an EAS file env var when
// making a dev build. See README (Push notifications).
import type { ConfigContext, ExpoConfig } from 'expo/config'

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON
  return {
    ...(config as ExpoConfig),
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  }
}
