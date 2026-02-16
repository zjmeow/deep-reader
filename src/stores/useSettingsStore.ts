import { create } from 'zustand';
import { db } from '../lib/db';
import type { LLMSettings } from '../types';

const DEFAULT_SETTINGS: LLMSettings = {
  apiKey: '',
  baseUrl: 'https://api.openai.com',
  model: 'gpt-4o-mini',
  systemPrompt: '你是一个有用的阅读助手。请仅基于提供的上下文回答问题。',
};

interface SettingsState {
  settings: LLMSettings;
  loaded: boolean;
  loadSettings: () => Promise<void>;
  updateSettings: (partial: Partial<LLMSettings>) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,

  loadSettings: async () => {
    const rows = await db.settings.toArray();
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.key] = row.value;
    }
    set({
      settings: {
        apiKey: map.apiKey || DEFAULT_SETTINGS.apiKey,
        baseUrl: map.baseUrl || DEFAULT_SETTINGS.baseUrl,
        model: map.model || DEFAULT_SETTINGS.model,
        systemPrompt: map.systemPrompt || DEFAULT_SETTINGS.systemPrompt,
      },
      loaded: true,
    });
  },

  updateSettings: async (partial: Partial<LLMSettings>) => {
    const current = get().settings;
    const updated = { ...current, ...partial };
    const entries = Object.entries(partial);
    for (const [key, value] of entries) {
      await db.settings.put({ key, value: value as string });
    }
    set({ settings: updated });
  },
}));
