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
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: BLACK,
  primaryColor: ACCENT,
  icon: './assets/images/icon-dev.png',
  ios: {
    bundleIdentifier: ids.ios,
    supportsTablet: true,
    requireFullScreen: true,
    infoPlist: {
      UIStatusBarHidden: true,
      UIViewControllerBasedStatusBarAppearance: false,
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: ids.android,
    adaptiveIcon: {
      foregroundImage: './assets/images/icon-dev.png',
      backgroundColor: BLACK,
    },
  },
  plugins: [
    'expo-router',
    'expo-image',
    'expo-sqlite',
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
  },
});
