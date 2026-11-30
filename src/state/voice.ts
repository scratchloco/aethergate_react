/** The app's voice (Spicy by default, Clean when the setting is on) and its text. */
import { voiceFor, voiceText, type Voice, type VoiceText } from '../rules/voice';
import { settingsStore, useSettings } from './settingsStore';

export function useVoice(): Voice {
  return useSettings((s) => voiceFor(s.cleanVoice));
}

/** The app text in the current voice; screens re-render when the setting changes. */
export function useVoiceText(): VoiceText {
  return voiceText(useVoice());
}

/** The current voice, for code outside React (alerts, picking quips). */
export function currentVoice(): Voice {
  return voiceFor(settingsStore.getState().settings.cleanVoice);
}

export function currentVoiceText(): VoiceText {
  return voiceText(currentVoice());
}
