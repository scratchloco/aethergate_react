import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * App config.
 *
 * Test builds (the preview profile) use the development ids, the "AetherGate Dev" name and the
 * dev icon, so they install next to the store app and never replace it. The store ids, name
 * and icon are only used when APP_VARIANT=production, which the EAS production profile sets
 * (step 16). The iOS store id is the Swift app's, so the store release replaces it.
 */
const IS_PRODUCTION = process.env.APP_VARIANT === 'production';

const ids = IS_PRODUCTION
  ? {
      name: 'AetherGate',
      ios: 'com.aethergate.AetherGate',
      android: 'com.aethergate.app',
      icon: './assets/images/icon.png',
      adaptiveIcon: './assets/images/adaptive-icon.png',
    }
  : {
      name: 'AetherGate Dev',
      ios: 'com.aethergate.AetherGate.dev',
      android: 'com.aethergate.app.dev',
      icon: './assets/images/icon-dev.png',
      adaptiveIcon: './assets/images/icon-dev.png',
    };

/**
 * Store version: calendar versioning YEAR.WEEK.MINOR (ISO week-numbering year and week, no
 * leading zeros, MINOR from 0 for each extra release in the same week). Bump it for every
 * store release; it must be higher than the last one. See docs/release.md.
 */
const VERSION = '2026.48.0';

/**
 * Build numbers (iOS CFBundleVersion, Android versionCode) are kept by EAS (eas.json
 * "appVersionSource": "remote") and go up by one on every production build. EAS starts each
 * app id from the value below the first time, so the first store build is 6: above the Swift
 * app's last TestFlight build (5). After that EAS ignores these two values.
 */
const FIRST_BUILD_FLOOR = 5;

/**
 * Firebase config files. Not in the repo (it is public): EAS builds get them from the
 * GOOGLE_SERVICES_PLIST / GOOGLE_SERVICES_JSON file variables of the build's environment;
 * local builds read them from the project folder. Development and preview builds use the
 * "AetherGate Dev" Firebase apps, so test data stays apart from the App Store app.
 */
const GOOGLE_SERVICES_PLIST = process.env.GOOGLE_SERVICES_PLIST ?? './GoogleService-Info.plist';
const GOOGLE_SERVICES_JSON = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';

/**
 * Privacy manifest, same answers as the Swift app's PrivacyInfo.xcprivacy: no tracking;
 * analytics (product interaction) and the feedback text (other user content), neither linked
 * to the person. UserDefaults reason CA92.1 (Firebase reads its own settings there).
 */
const PRIVACY_MANIFESTS = {
  NSPrivacyTracking: false,
  NSPrivacyTrackingDomains: [],
  NSPrivacyCollectedDataTypes: [
    {
      NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeProductInteraction',
      NSPrivacyCollectedDataTypeLinked: false,
      NSPrivacyCollectedDataTypeTracking: false,
      NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAnalytics'],
    },
    {
      NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeOtherUserContent',
      NSPrivacyCollectedDataTypeLinked: false,
      NSPrivacyCollectedDataTypeTracking: false,
      NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
    },
  ],
  NSPrivacyAccessedAPITypes: [
    {
      NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
      NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
    },
  ],
};

// Same values as tokens.ts (color.field / color.accent). Config files cannot import app code.
const BLACK = '#000000';
const ACCENT = '#FF9F0A';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: ids.name,
  slug: 'aethergate',
  owner: 'recasper',
  platforms: ['ios', 'android'],
  scheme: 'aethergate',
  version: VERSION,
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: BLACK,
  primaryColor: ACCENT,
  icon: ids.icon,
  ios: {
    bundleIdentifier: ids.ios,
    buildNumber: String(FIRST_BUILD_FLOOR),
    googleServicesFile: GOOGLE_SERVICES_PLIST,
    supportsTablet: true,
    requireFullScreen: true,
    infoPlist: {
      UIStatusBarHidden: true,
      UIViewControllerBasedStatusBarAppearance: false,
      ITSAppUsesNonExemptEncryption: false,
    },
    privacyManifests: PRIVACY_MANIFESTS,
    // App Check uses App Attest in release builds (the App ID already has the capability).
    // Dev builds use the App Check debug provider and need no entitlement.
    ...(IS_PRODUCTION
      ? { entitlements: { 'com.apple.developer.devicecheck.appattest-environment': 'production' } }
      : {}),
  },
  android: {
    package: ids.android,
    versionCode: FIRST_BUILD_FLOOR,
    googleServicesFile: GOOGLE_SERVICES_JSON,
    adaptiveIcon: {
      foregroundImage: ids.adaptiveIcon,
      backgroundColor: BLACK,
    },
    // Not used, so not asked for: the advertising id (Firebase Analytics would add it; we
    // collect no ad data) and activity recognition (expo-sensors' step counter; the shake to
    // roll dice only reads the accelerometer, which needs no permission).
    // Also drops three the Expo template adds by default that the app never uses (no files,
    // no drawing over other apps), so Google Play shows no storage or overlay access.
    blockedPermissions: [
      'com.google.android.gms.permission.AD_ID',
      'android.permission.ACTIVITY_RECOGNITION',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ],
  },
  plugins: [
    '@react-native-firebase/app',
    '@react-native-firebase/app-check',
    // No advertising id: analytics only, nothing for App Tracking Transparency.
    ['@react-native-firebase/analytics', { ios: { withoutAdIdSupport: true } }],
    // Firebase's Apple SDK comes through Swift Package Manager and needs dynamic frameworks.
    ['expo-build-properties', { ios: { useFrameworks: 'dynamic' } }],
    'expo-router',
    'expo-image',
    'expo-sqlite',
    // Shake to roll dice reads the accelerometer only, which needs no motion permission. Without
    // this, iOS gets a vague "access your device motion" purpose string App Review can flag.
    ['expo-sensors', { motionPermission: false }],
    [
      'expo-splash-screen',
      {
        image: './assets/images/logo.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: BLACK,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    ...config.extra,
    eas: { projectId: '42c7eb45-899d-4162-aad7-8f7d14573a6a' },
    appVariant: IS_PRODUCTION ? 'production' : 'development',
    // App Check debug token for dev and preview builds only (EAS secret, registered in the
    // Firebase console). Never set for production.
    appCheckDebugToken: IS_PRODUCTION ? undefined : process.env.APP_CHECK_DEBUG_TOKEN,
  },
});
