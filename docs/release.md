# Releasing to TestFlight, the App Store and Google Play

How a store build is made, and the one-time setup each store needs. Blueprint step 16.

## Ids, versions and builds

| | Test builds (`preview` profile) | Store builds (`production` profile) |
|---|---|---|
| Name on the home screen | AetherGate Dev | AetherGate |
| iOS bundle id | `com.aethergate.AetherGate.dev` | `com.aethergate.AetherGate` (the Swift app's, so the store build replaces it) |
| Android package | `com.aethergate.app.dev` | `com.aethergate.app` |
| Icon | `assets/images/icon-dev.png` | `assets/images/icon.png` (Android: `adaptive-icon.png`, the same art sized for round masks) |
| Firebase apps | AetherGate Dev iOS / Dev Android | AetherGate iOS / AetherGate Android |
| EAS environment | `preview` | `production` |

**Version** (`VERSION` in `app.config.ts`) uses calendar versioning `YEAR.WEEK.MINOR`: the ISO week-numbering year, the ISO week, and MINOR from 0 for each extra release in the same week. No leading zeros (`2026.5.0`, not `2026.05.0`). Every store release bumps it to the current year and week (MINOR back to 0 in a new week), and it must be higher than the last release. The first store release is `2026.48.0`. Find the ISO week with `date +%G.%V` (drop a leading zero from the week).

**Build numbers** (iOS `CFBundleVersion`, Android `versionCode`) are kept by EAS (`appVersionSource: remote`) and go up by one on every production build. `FIRST_BUILD_FLOOR` (5) in `app.config.ts` seeds them the first time, so the first store build is 6, above the Swift app's last TestFlight build (5). Check with `eas build:version:get -p ios --profile production` before the first build; if it shows a number, it is used instead.

## Making a release

1. Bump `VERSION` in `app.config.ts` and add a `CHANGELOG.md` entry. Merge to `main`.
2. Build both apps in the cloud:
   `eas build --platform all --profile production`
3. Upload. Always start the command with `APP_VARIANT=production`: `eas submit` reads `app.config.ts` but not the build profile's `env`, so without it the command looks for the test app (`com.aethergate.AetherGate.dev`) and can create an "AetherGate Dev" app in App Store Connect.
   - iOS to TestFlight: `APP_VARIANT=production eas submit --platform ios --profile production --latest`
   - Android to Play internal testing: `APP_VARIANT=production eas submit --platform android --profile production --latest` (lands as a draft on the internal track; roll it out in Play Console)
4. Testers install from TestFlight and the Play internal testing link.
5. When the build is good, promote it: App Store Connect (add the build to the new version, submit for review) and Play Console (promote internal to production, or closed testing first, see below).

iOS builds use the EAS image for SDK 58 (Xcode 27), which meets Apple's current minimum SDK rule. No Mac or local Xcode is needed.

## One-time setup

### EAS (Expo)

- Upload the store Firebase config files to the `production` environment, as file variables with the same names the preview environment uses:
  - `GOOGLE_SERVICES_PLIST`: `GoogleService-Info.plist` of **AetherGate iOS** (`com.aethergate.AetherGate`)
  - `GOOGLE_SERVICES_JSON`: `google-services.json` of **AetherGate Android** (`com.aethergate.app`)
- Do **not** set `APP_CHECK_DEBUG_TOKEN` in `production`.

### Apple (App Store Connect)

- The app record already exists (the Swift app, App Store Connect id `6777325959`, saved as `ascAppId` in `eas.json`). The store build is a new version, `2026.48.0`, of that same app.
- First production build: EAS signs in to Apple and makes a provisioning profile for `com.aethergate.AetherGate`, reusing the existing distribution certificate. The App ID already has App Attest.
- First submit (done 29 Nov 2026): EAS made an App Store Connect API key with the App Manager role and keeps it on its servers.
- Encryption: `ITSAppUsesNonExemptEncryption` is `false`, so TestFlight does not ask about export compliance.
- Store listing for the new version: screenshots for 6.9" iPhone and 13" iPad (the app runs on iPad), description, keywords, support URL, privacy policy URL, age rating questions, review notes.
- App Privacy answers (same as the privacy manifest): Usage Data > Product Interaction (analytics) and User Content > Other User Content (Bug / Feedback text, app functionality). Neither linked to the person, no tracking.

### Google Play (Play Console)

- Create the app with package `com.aethergate.app`. Free, app (not game) or game, your choice.
- **The very first upload has to be by hand.** Google does not let tools upload to an app that has never had a build. Download the first production `.aab` from EAS and upload it to **Testing > Internal testing** in Play Console. After that, `eas submit` works.
- For `eas submit`: create a Google Cloud service account with access to the app in Play Console, download its JSON key, and add it to EAS credentials (`eas credentials -p android`). Never commit the key.
- Personal developer accounts made after November 2023 must run a closed test with at least 12 testers for 14 days before Google allows a production release.
- App Check: after the first upload, copy the **app signing key SHA-256** (Play Console > Test and release > App integrity), add it to the AetherGate Android app in Firebase, register that app in App Check with Play Integrity, and link the Play Console app to the Firebase Google Cloud project (App integrity > Play Integrity API).
- Store listing: app name, short description (80 characters), full description, 512 x 512 icon, 1024 x 500 feature graphic, 2 to 8 phone screenshots, contact email, privacy policy URL.
- App content forms: privacy policy, ads (none), app access (no login needed), content rating questionnaire, target audience, data safety (below).

#### Data safety answers

| Question | Answer |
|---|---|
| Does the app collect or share user data? | Collects; does not share |
| Encrypted in transit? | Yes (Firebase uses HTTPS) |
| Can people ask for their data to be deleted? | Yes, by email to aethergateapp@gmail.com |
| App activity > App interactions | Collected, required, purpose Analytics (Firebase Analytics events, no names) |
| App activity > Other user-generated content | Collected, optional, purpose App functionality (Bug / Feedback text, sent only when the person taps Send) |
| Device or other IDs | Collected, required, purpose Analytics (Firebase Analytics app instance id; no advertising id) |
| App info and performance > Diagnostics | Collected, optional, purpose App functionality (app version and phone model in a Bug / Feedback report) |

Players, pods, games and stats stay on the phone and are not collected.

## Permissions

Asked for or declared by the store build, and why:

- **Internet** and **network state**: Firebase (analytics, Bug / Feedback, App Check).
- **Vibrate**: haptics at the table.
- No camera, microphone, location, contacts, photos, storage or motion permission. `app.config.ts` removes the advertising id, activity recognition, storage and draw-over-apps permissions that libraries or the Expo template would otherwise add, and turns off the iOS motion purpose string (shake to roll dice reads the accelerometer, which needs none).
