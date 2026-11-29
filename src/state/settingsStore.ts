/** Settings, saved on every change. */
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  updateSettings,
  type Settings,
} from './settings';
import { services } from './services';

type SettingsStore = {
  settings: Settings;
  /** Reads saved settings (start, or tests). */
  load: () => void;
  update: (patch: Partial<Settings>) => void;
};

/** Called after a change, for effects on other stores (Auto-death on settles pending deaths). */
type ChangeListener = (next: Settings, previous: Settings) => void;
const changeListeners = new Set<ChangeListener>();

export function onSettingsChange(listener: ChangeListener): () => void {
  changeListeners.add(listener);
  return () => void changeListeners.delete(listener);
}

export const settingsStore = createStore<SettingsStore>()((set, get) => ({
  settings: { ...DEFAULT_SETTINGS },
  load: () => set({ settings: loadSettings(services().kv) }),
  update: (patch) => {
    const previous = get().settings;
    const next = updateSettings(previous, patch);
    saveSettings(services().kv, next, previous);
    set({ settings: next });
    for (const listener of changeListeners) listener(next, previous);
  },
}));

export function useSettings<T>(select: (s: Settings) => T): T {
  return useStore(settingsStore, (s) => select(s.settings));
}

export function updateSettingsNow(patch: Partial<Settings>): void {
  settingsStore.getState().update(patch);
}
