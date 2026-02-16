import { MessageSquare } from 'lucide-react';
import { useBookStore } from '../../stores/useBookStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useUIStore } from '../../stores/useUIStore';

interface Props {
  text: string;
  x: number;
  y: number;
  onClose: () => void;
}

export default function SelectionMenu({ text, x, y, onClose }: Props) {
  const { currentBook } = useBookStore();
  const { settings } = useSettingsStore();
  const { setActiveAITab, setPendingQuery, aiPanelOpen } = useUIStore();

  const handleAIExplain = (e: React.MouseEvent) => {
    e.stopPropagation();

    if (!currentBook?.id || !settings.apiKey) {
      alert('请先在设置中配置 API Key');
      return;
    }

    // Just pass the text; let ChatTab handle RAG search asynchronously
    if (!aiPanelOpen) {
      useUIStore.getState().toggleAIPanel();
    }
    setActiveAITab('chat');
    setPendingQuery({ text, context: '', timestamp: Date.now() });
    onClose();
  };

  const menuStyle: React.CSSProperties = {
    position: 'fixed',
    left: Math.max(10, Math.min(x - 60, window.innerWidth - 140)),
    top: Math.max(10, y - 44),
    zIndex: 1000,
  };

  return (
    <div style={menuStyle} className="animate-fade-in-up">
      <div className="flex items-center gap-1 bg-white rounded-lg shadow-lg border border-gray-200 p-1">
        <button
          onClick={handleAIExplain}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
        >
          <MessageSquare size={14} />
          AI 解释
        </button>
      </div>
    </div>
  );
}
