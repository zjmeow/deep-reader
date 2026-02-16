import { useEffect, useCallback, useState } from 'react';
import {
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Settings,
  Upload,
} from 'lucide-react';
import { useBookStore } from '../../stores/useBookStore';
import { useUIStore } from '../../stores/useUIStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useBookProcessor } from '../../hooks/useBookProcessor';
import Sidebar from '../Sidebar/Sidebar';
import ReaderView from '../Reader/ReaderView';
import AIPanel from '../AIPanel/AIPanel';
import SettingsModal from '../Settings/SettingsModal';

export default function AppLayout() {
  const { loadBooks, currentBook } = useBookStore();
  const { loadSettings } = useSettingsStore();
  const { sidebarOpen, aiPanelOpen, toggleSidebar, toggleAIPanel, setSettingsOpen } =
    useUIStore();
  const { processFile } = useBookProcessor();
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    loadBooks();
    loadSettings();
  }, [loadBooks, loadSettings]);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const files = Array.from(e.dataTransfer.files).filter(
        (f) => f.name.endsWith('.epub') || f.name.endsWith('.txt')
      );
      for (const file of files) {
        await processFile(file);
      }
    },
    [processFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDragOver(false);
  }, []);

  return (
    <div
      className="flex h-screen w-screen overflow-hidden bg-gray-50"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      {/* Top Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between h-12 px-4 bg-white border-b border-gray-200 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            onClick={toggleSidebar}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            title={sidebarOpen ? '关闭侧边栏' : '打开侧边栏'}
          >
            {sidebarOpen ? (
              <PanelLeftClose size={18} />
            ) : (
              <PanelLeftOpen size={18} />
            )}
          </button>
          <BookOpen size={20} className="text-indigo-600" />
          <span className="font-semibold text-gray-800">DeepRead AI</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSettingsOpen(true)}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            title="设置"
          >
            <Settings size={18} />
          </button>
          <button
            onClick={toggleAIPanel}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            title={aiPanelOpen ? '关闭AI面板' : '打开AI面板'}
          >
            {aiPanelOpen ? (
              <PanelRightClose size={18} />
            ) : (
              <PanelRightOpen size={18} />
            )}
          </button>
        </div>
      </div>

      {/* Main content area below top bar */}
      <div className="flex w-full h-full pt-12">
        {/* Sidebar */}
        {sidebarOpen && (
          <div className="w-64 min-w-[256px] border-r border-gray-200 bg-white flex-shrink-0">
            <Sidebar />
          </div>
        )}

        {/* Reader */}
        <div className="flex-1 min-w-0 relative">
          {currentBook ? (
            <ReaderView />
          ) : (
            <EmptyState onFileSelect={processFile} dragOver={dragOver} />
          )}
        </div>

        {/* AI Panel */}
        {aiPanelOpen && currentBook && (
          <div className="w-96 min-w-[384px] border-l border-gray-200 bg-white flex-shrink-0">
            <AIPanel />
          </div>
        )}
      </div>

      {/* Drag overlay */}
      {dragOver && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-indigo-500/10 backdrop-blur-sm pointer-events-none">
          <div className="bg-white rounded-2xl shadow-2xl p-8 flex flex-col items-center gap-3">
            <Upload size={48} className="text-indigo-600" />
            <p className="text-lg font-medium text-gray-700">
              拖放 EPUB / TXT 文件到此处
            </p>
          </div>
        </div>
      )}

      <SettingsModal />
    </div>
  );
}

function EmptyState({
  onFileSelect,
  dragOver,
}: {
  onFileSelect: (file: File) => void;
  dragOver: boolean;
}) {
  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelect(file);
  };

  return (
    <div
      className={`flex flex-col items-center justify-center h-full transition-colors ${
        dragOver ? 'bg-indigo-50' : 'bg-gray-50'
      }`}
    >
      <BookOpen size={64} className="text-gray-300 mb-4" />
      <h2 className="text-xl font-medium text-gray-500 mb-2">
        开始阅读
      </h2>
      <p className="text-gray-400 mb-6">拖放电子书文件或点击下方按钮导入</p>
      <label className="cursor-pointer px-6 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium">
        选择文件
        <input
          type="file"
          accept=".epub,.txt"
          onChange={handleFileInput}
          className="hidden"
        />
      </label>
    </div>
  );
}
