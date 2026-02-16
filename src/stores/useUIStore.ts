import { create } from 'zustand';

interface PendingQuery {
  text: string;
  context: string;
  timestamp: number;
}

interface UIState {
  sidebarOpen: boolean;
  aiPanelOpen: boolean;
  activeAITab: 'chat' | 'overview' | 'actions';
  settingsOpen: boolean;
  fontSize: number;
  theme: 'light' | 'dark' | 'sepia';
  pendingQuery: PendingQuery | null;

  toggleSidebar: () => void;
  toggleAIPanel: () => void;
  setActiveAITab: (tab: 'chat' | 'overview' | 'actions') => void;
  setSettingsOpen: (open: boolean) => void;
  setFontSize: (size: number) => void;
  setTheme: (theme: 'light' | 'dark' | 'sepia') => void;
  setPendingQuery: (query: PendingQuery | null) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: true,
  aiPanelOpen: true,
  activeAITab: 'overview',
  settingsOpen: false,
  fontSize: 16,
  theme: 'light',
  pendingQuery: null,

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleAIPanel: () => set((s) => ({ aiPanelOpen: !s.aiPanelOpen })),
  setActiveAITab: (tab) => set({ activeAITab: tab }),
  setSettingsOpen: (open) => set({ settingsOpen: open }),
  setFontSize: (size) => set({ fontSize: size }),
  setTheme: (theme) => set({ theme }),
  setPendingQuery: (query) => set({ pendingQuery: query }),
}));
