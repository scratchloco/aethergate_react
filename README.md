# AetherGate (React Native)

Cross-platform rebuild of [AetherGate](https://github.com/scratchloco/aethergate), the Commander life tracker, with React Native and Expo for iOS and Android.

The rebuild plan lives in [docs/blueprint/](docs/blueprint/README.md).

## Try it on your phone (Expo Go)

You need a computer (Mac or PC) and your phone on the same Wi-Fi.

One-time setup:

1. Install **Node.js** (the LTS version) from [nodejs.org](https://nodejs.org).
2. On your phone, install **Expo Go** from the App Store or Google Play.
3. Get this code onto your computer (GitHub Desktop, or `git clone https://github.com/scratchloco/aethergate_react.git`).
4. In a Terminal window, go into the folder and run `npm install`. This downloads everything the app needs (a few minutes the first time).

Each time you want to try it:

1. In Terminal, inside the folder, run `npm start`. A QR code appears.
2. **iPhone:** open the Camera app, point it at the QR code and tap the banner. **Android:** open Expo Go and tap "Scan QR code".
3. The app opens inside Expo Go. Changes to the code show up on the phone right away.
4. Press `Ctrl + C` in Terminal to stop.

If the phone cannot connect (for example on office or hotel Wi-Fi), stop it and run `npx expo start --tunnel` instead.

Expo Go is for quick tries. Later steps (Firebase, native menus) need our own development build, made with Expo's cloud builds; that build installs as "AetherGate Dev" next to the current app.

## Store releases

TestFlight, App Store and Google Play releases are built and uploaded with EAS. Versions, build numbers, the store setup and the privacy answers are in [docs/release.md](docs/release.md); what changed in each release is in [CHANGELOG.md](CHANGELOG.md).

## For developers

| Command | What it does |
|---|---|
| `npm start` | Start the dev server |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint + Prettier, including the "tokens only" color rule |
| `npm test` | Jest tests |

Layout follows [01-architecture.md](docs/blueprint/01-architecture.md): screens in `app/` (expo-router), design tokens in `src/ui/theme/`, shared components in `src/ui/components/`. Always add packages with `npx expo install <name>` so versions match the Expo SDK.
