# condor-mobile

The Condor phone app, one app for golfers (club members) and caddies. Golfers book caddies for tee times; caddies set their availability and accept or decline loops. It talks to [condor-api](https://github.com/frankschweitzer/condor-api) on Cloud Run.

- **Stack:** Expo SDK 58 (React Native 0.88), TypeScript (strict), Expo Router (file routes in `src/app`), TanStack Query, Firebase JS SDK (auth, persisted in AsyncStorage), and an `openapi-fetch` client generated from condor-api's OpenAPI spec. ESLint and Prettier for linting, Jest (`jest-expo`) and React Native Testing Library for tests.
- **Design:** Figma file `bvuwc7w2oPXwx7coWsCXL8`. The [Mobile App page](https://www.figma.com/design/bvuwc7w2oPXwx7coWsCXL8/Condor?node-id=1-2) gives layout; the Design System page gives the tokens in `src/theme/tokens.ts`.
- **Status:** scaffold (MOB-0) plus sign-in, roles and push registration (MOB-7). The real tab screens come in MOB-1 to MOB-6.

## Getting started

Node 24 (`.nvmrc`; the Firebase SDK requires it).

```bash
npm ci
cp .env.local.example .env.local   # then fill in EXPO_PUBLIC_FIREBASE_API_KEY (see Environment)
npm start                          # Expo dev server; shows a QR code
```

### On your phone with Expo Go (quickest)

1. Install **Expo Go** from the App Store or Play Store. It must support SDK 58; update it if it says the project is incompatible.
2. Put the phone on the same Wi-Fi as your computer and run `npm start`.
3. Scan the QR code: on iPhone with the Camera app, on Android from inside Expo Go.

If the phone can't reach your computer (guest Wi-Fi, VPN, corporate network), run `npx expo start --tunnel` instead.

Everything except push notifications runs in Expo Go. Expo Go has no remote push (removed in SDK 53), so the app skips push registration there and carries on; see Push notifications. To test push you need a dev build.

### On your phone with a dev build

A dev build is your own copy of the app with the native modules this project needs, which then loads JavaScript from `npm start` just like Expo Go does.

- **Cloud build with EAS** (no Xcode or Android Studio needed): `npx eas-cli@latest build --profile development --platform ios` (or `android`), then install it from the link EAS prints. An Expo account is needed; an iPhone also needs an Apple Developer account and the device registered (`npx eas-cli@latest device:create`). Profiles are in `eas.json`.
- **Local build** with a phone plugged in: `npx expo run:ios --device` (Xcode) or `npx expo run:android --device` (Android Studio and SDK).

Then run `npm start` and open the project from the dev build.

### TestFlight

`eas.json` has three profiles: `development` (dev client), `preview` (internal install link) and `production` (App Store / TestFlight). Build numbers are kept by EAS (`appVersionSource: remote`) and bumped on every production build. `ios.config.usesNonExemptEncryption: false` in `app.json` skips App Store Connect's export-compliance question.

One-time setup:

1. `npx eas-cli@latest login`, then `npx eas-cli@latest init` to link an Expo project. `app.config.ts` passes `app.json` through, so if `init` can't write it for you, add the `extra.eas.projectId` it prints to `app.json`.
2. Add the Firebase API key, which is only in your gitignored `.env.local`, to EAS (the other `EXPO_PUBLIC_*` values come from the committed `.env`): `npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_FIREBASE_API_KEY --visibility sensitive`. Without it the app stops at startup naming the missing variable.

Each release, from an up-to-date `main`:

```bash
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

The first run signs in to your Apple Developer account, creates the signing credentials and the App Store Connect app. After Apple processes the build it shows up in TestFlight.

`ios/` and `android/` are generated (Continuous Native Generation) and gitignored. Configure native settings in `app.json` and config plugins, never by editing those folders by hand.

### Simulators

`npm run ios` (Xcode, macOS) or `npm run android` (an Android emulator) opens the app in Expo Go on a simulator.

## Scripts

| Script                     | What                                                     |
| -------------------------- | -------------------------------------------------------- |
| `npm start`                | Expo dev server                                          |
| `npm run lint`             | ESLint (`eslint-config-expo`) + Prettier check           |
| `npm run format`           | Prettier write                                           |
| `npm run typecheck`        | `tsc --noEmit`                                           |
| `npm test`                 | Jest (`jest-expo` preset) + React Native Testing Library |
| `npm run gen:api [-- ref]` | refresh the API spec + client types (see API client)     |
| `npm run gen:api:check`    | CI: spec and types match the pinned condor-api commit    |
| `npm run doctor`           | `expo-doctor`: dependency versions match the SDK         |

Add Expo and React Native packages with `npx expo install <pkg>` (not `npm install`), so their versions match SDK 58.

## Environment

The config comes from `EXPO_PUBLIC_*` variables, which Expo builds into the app bundle. None of it is secret.

- `.env` (committed): `EXPO_PUBLIC_API_BASE_URL` (dev Cloud Run, `https://condor-api-hpgw2rr6aq-uc.a.run.app`) and the Firebase web config for the dev project `condor-dev-0fa3`, the same public config condor-web uses.
- `EXPO_PUBLIC_FIREBASE_API_KEY` is not committed, to keep secret-scanning alerts quiet. Put it in `.env.local` (gitignored). Get it from condor-api: `terraform -chdir=infra/envs/dev output -json firebase_web_config | jq -r .apiKey`, or copy `VITE_FIREBASE_API_KEY` from condor-web's `.env.local`.

If a variable is missing, the app fails at startup and names it (`src/lib/parse-config.ts`). To point at a local condor-api, set `EXPO_PUBLIC_API_BASE_URL=http://<your-computer's-LAN-IP>:8080` in `.env.local`. On a phone, `localhost` is the phone itself. Restart `npm start` after changing env files.

## API client

`src/api/schema.d.ts` is generated by `openapi-typescript` from `openapi/openapi.json`, a copy of condor-api's committed spec at the commit pinned in `openapi/condor-api.sha`. Both files are committed, so builds are reproducible and an API change shows up as a diff in review. This works the same way as condor-web.

```bash
npm run gen:api            # re-download at the pinned SHA and regenerate
npm run gen:api -- main    # pin a new condor-api commit (SHA, branch or tag), then regenerate
```

`src/api/index.ts` exports `api`, an `openapi-fetch` client with `baseUrl` from config. When a user is signed in, it adds `Authorization: Bearer <Firebase ID token>`:

```ts
const { data, error } = await api.GET('/golfers/me/bookings')
```

Use it through TanStack Query (`useQuery` / `useMutation`). The `QueryClientProvider` lives in `src/app/_layout.tsx`.

Notes:

- The spec has no `servers` entry, so the client sets `baseUrl`.
- `POST /bookings` returns the plain booking row, without the nested club, caddie or golfer.
- On `*.run.app`, paths ending in `z` are blocked, so `/healthz` there needs a trailing slash.

## Firebase

`src/lib/firebase.ts` sets up the app and `auth` with `initializeAuth` and `getReactNativePersistence(AsyncStorage)`, so a session survives app restarts. Metro loads the React Native build of `firebase/auth`. `tsconfig.json` maps `firebase/auth` to the matching typings, because the package's default typings are the web ones.

## Sign-in and roles

Email and password only for the MVP (Google and Apple are MOB-8). Screens follow the Figma Sign-in frames: Choose role (`15:2`), Member sign-in (`15:16`) and Caddie sign-in (`15:39`), plus a password field that Figma doesn't have.

- **Signed out:** `/sign-in` (Choose role), then `/sign-in/member` or `/sign-in/caddie`. Each screen can sign in or create an account. Creating an account also creates the role's profile: `POST /golfers/me` (name as the club knows you, plus ZIP code, which the API requires) or `POST /caddies/me` (name). The member Club field from Figma is left to MOB-1's join-a-club flow (`homeClubId` is optional).
- **Signed in:** `/` calls `GET /me` and redirects with `resolveDestination()` (`src/lib/roles.ts`): the tabs of the profile the user holds; for someone with both, the role they last chose (kept in AsyncStorage); `/onboarding/member` or `/onboarding/caddie` when the chosen role has no profile yet; `/onboarding` (choose a role) when they have neither.
- **Guard:** `src/app/_layout.tsx` uses `Stack.Protected`, so signing in or out (or a lost session) moves the user between the two route sets.
- **Profile tab:** shows the signed-in email, a role switcher for people with both profiles ("Switch to caddie"), or "Become a caddie" / "Add a member profile", and Sign out. Sign out unregisters the push token, signs out of Firebase and clears the query cache.
- Firebase errors are turned into plain messages in `src/lib/auth-errors.ts` (wrong password, email already in use, weak password and so on).
- `useSession()` (`src/lib/session.tsx`) gives the Firebase user, the active role and `signOut`. `useMe()` (`src/lib/me.ts`) is the shared `GET /me` query.

## Push notifications

condor-api sends pushes through Firebase Cloud Messaging, so the app registers an **FCM registration token** with `POST /me/device-tokens` after sign-in and removes it with `DELETE /me/device-tokens/{token}` on sign-out (`src/lib/push.ts`). It asks for notification permission with `expo-notifications`.

| Where                | What happens                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Expo Go              | Skipped (no remote push in Expo Go since SDK 53). Sign-in works normally.                                                                                                                                                                                                                                                                                                                    |
| Simulator / emulator | Skipped (they can't receive remote pushes).                                                                                                                                                                                                                                                                                                                                                  |
| Android dev build    | Asks for permission, then registers the FCM token from `getDevicePushTokenAsync()`. Needs `google-services.json` from a Firebase Android app with package `com.condor.mobile.dev`: set `GOOGLE_SERVICES_JSON=/path/to/google-services.json` (read by `app.config.ts`) before `npx expo run:android` or an EAS build (use an EAS file env var there). Without it, registration fails quietly. |
| iOS dev build        | Asks for permission but does **not** register yet. iOS gives an APNs token, which FCM rejects; an FCM token on iOS needs the Firebase iOS SDK (`@react-native-firebase/messaging`) and an iOS app in Firebase.                                                                                                                                                                               |

The dev Firebase project has no Android or iOS app registered yet, so push needs that Firebase setup (not part of MOB-7) before it can deliver. `google-services.json` and `GoogleService-Info.plist` are gitignored.

## Layout

```
src/
  app/                 routes (Expo Router); every file here is a screen
    _layout.tsx        root: fonts, splash, QueryClientProvider, Firebase init
    index.tsx          signed-in entry: GET /me picks the tabs or profile creation
    sign-in/           signed out: Choose role, member and caddie sign-in
    onboarding/        signed in without the needed profile: create it
    member/            tabs: Caddies, My rounds, Profile (Find hidden, LATER-2)
    caddie/            tabs: Home, Bookings, Standing, Profile (Events hidden, LATER-1)
  api/                 generated schema + openapi-fetch client
  components/          shared UI (tab bar, sign-in controls, Profile account block)
  lib/                 config, Firebase, query client, session, roles, push
  theme/               design tokens (colors, type, radius, spacing) and fonts
  __tests__/           tests that import routes (kept out of src/app)
  testing/             test helpers
```

Hidden tabs use `href: null`: the route exists, but there is no tab button for it. Fonts (Cormorant Garamond Medium; DM Sans Regular and Medium) load through `expo-font` from `@expo-google-fonts/*`.

## CI

`.github/workflows/ci.yml` runs on PRs and on `main`: lint, typecheck, `gen:api:check`, tests and `expo-doctor`. It needs no secrets. `main` is protected by the "main: owner approval required" ruleset, the same one condor-api and condor-web use.
