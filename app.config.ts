import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * App config.
 *
 * Until launch (blueprint decision 2) every build uses the development ids and
 * the "AetherGate Dev" name, so it installs next to the current Swift app and
 * never replaces it. The real ids are only used when APP_VARIANT=production,
 * which the EAS production profile will set when cloud builds are added.
 */
const IS_PRODUCTION = process.env.APP_VARIANT === 'production';

const ids = IS_PRODUCTION
  ? { name: 'AetherGate', ios: 'com.aethergate.AetherGate', android: 'com.aethergate.app' }
  : {
      name: 'AetherGate Dev',
      ios: 'com.aethergate.AetherGate.dev',
      android: 'com.aethergate.app.dev',
    };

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
  version: '0.1.0',
  // iPhone and Android phones. iPad gets all four (requireFullScreen: false below); Android
  // tablets are freed at runtime (src/ui/orientation.ts).
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: BLACK,
  primaryColor: ACCENT,
  icon: './assets/images/icon-dev.png',
  ios: {
    bundleIdentifier: ids.ios,
    googleServicesFile: GOOGLE_SERVICES_PLIST,
    supportsTablet: true,
    // iPad turns freely and supports Split View and Stage Manager (large-screen plan). This also
    // makes Expo list all four iPad orientations; iPhone keeps `orientation: 'portrait'`.
    requireFullScreen: false,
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
    googleServicesFile: GOOGLE_SERVICES_JSON,
    adaptiveIcon: {
      foregroundImage: './assets/images/icon-dev.png',
      backgroundColor: BLACK,
    },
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
    [
      'expo-splash-screen',
      {
        image: './assets/images/logo.png',
        // Same as layout.splashLogo in tokens.ts: the JS splash copy must match it exactly.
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
