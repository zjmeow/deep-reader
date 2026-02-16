import { MessageSquare, Lightbulb, BookOpen } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import ChatTab from './ChatTab';
import ActionTab from './ActionTab';
import ChapterOverviewTab from './ChapterOverviewTab';

const tabs = [
  { id: 'chat' as const, label: '聊天', icon: MessageSquare },
  { id: 'actions' as const, label: '行动建议', icon: Lightbulb },
  { id: 'overview' as const, label: '章节概览', icon: BookOpen },
];

export default function AIPanel() {
  const { activeAITab, setActiveAITab } = useUIStore();

  return (
    <div className="flex flex-col h-full">
      {/* Tab bar */}
      <div className="flex border-b border-gray-200">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeAITab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveAITab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'text-indigo-600 border-b-2 border-indigo-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content - keep all tabs mounted, hide with CSS to preserve state */}
      <div className="flex-1 overflow-hidden relative">
        <div className={`absolute inset-0 ${activeAITab === 'chat' ? '' : 'hidden'}`}>
          <ChatTab />
        </div>
        <div className={`absolute inset-0 ${activeAITab === 'actions' ? '' : 'hidden'}`}>
          <ActionTab />
        </div>
        <div className={`absolute inset-0 ${activeAITab === 'overview' ? '' : 'hidden'}`}>
          <ChapterOverviewTab />
        </div>
      </div>
    </div>
  );
}
