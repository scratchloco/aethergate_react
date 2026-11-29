import { requireOptionalNativeModule } from 'expo';

type TapClickModule = { play(): void };

/**
 * The iOS keyboard click from our own native module. Undefined in Expo Go, on Android
 * (haptic only, 07-hard-parts.md item 3, fallback 2) and in tests.
 */
export const TapClick: TapClickModule | undefined =
  requireOptionalNativeModule<TapClickModule>('TapClick') ?? undefined;
