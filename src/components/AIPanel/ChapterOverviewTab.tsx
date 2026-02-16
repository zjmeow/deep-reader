import { useState, useCallback, useEffect, useRef } from 'react';
import { Loader2, BookOpen, Settings2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useBookStore } from '../../stores/useBookStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useUIStore } from '../../stores/useUIStore';
import { db } from '../../lib/db';
import { callLLM } from '../../lib/llm';
import type { ChatMessage } from '../../types';

const DEFAULT_OVERVIEW_PROMPT =
  '你是一个专业的阅读助手。请基于提供的章节内容，给出详细的章节概览，包括核心观点、关键论据和重要细节的分析。';

export default function ChapterOverviewTab() {
  const currentBook = useBookStore((s) => s.currentBook);
  const currentChapter = useBookStore((s) => s.currentChapter);
  const [content, setContent] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [prompt, setPrompt] = useState('');
  const [showPromptEditor, setShowPromptEditor] = useState(false);
  const promptLoadedBookRef = useRef<number | null>(null);
  // Guards stale streaming callbacks when user switches chapters rapidly
  const activeChapterIdRef = useRef<number | null>(null);

  // Load per-book prompt when book changes
  useEffect(() => {
    const bookId = currentBook?.id;
    if (!bookId) {
      setPrompt('');
      promptLoadedBookRef.current = null;
      return;
    }
    if (bookId === promptLoadedBookRef.current) return;
    promptLoadedBookRef.current = bookId;

    db.bookPrompts.get(bookId).then((record) => {
      setPrompt(record?.overviewPrompt || '');
    });
  }, [currentBook?.id]);

  // Core generation logic, used by both auto and manual triggers
  const doGenerate = useCallback(async (forChapterId: number) => {
    const settings = useSettingsStore.getState().settings;
    const book = useBookStore.getState().currentBook;
    const chapter = useBookStore.getState().currentChapter;

    if (!book?.id || !chapter?.id || !settings.apiKey) {
      setError('请先在设置中配置 API Key');
      return;
    }
    if (!chapter.content) {
      setError('当前章节没有内容');
      return;
    }

    setGenerating(true);
    setError('');
    setContent('');

    try {
      const bookPrompts = await db.bookPrompts.get(book.id);
      const systemPrompt =
        bookPrompts?.overviewPrompt || DEFAULT_OVERVIEW_PROMPT;

      const messages: ChatMessage[] = [
        {
          role: 'user',
          content: `请对以下章节内容进行概览分析：\n\n## ${chapter.title}\n\n${chapter.content.slice(0, 12000)}`,
        },
      ];

      let finalContent = '';
      await callLLM(
        messages,
        { ...settings, systemPrompt },
        (chunk) => {
          // Skip if user already switched to another chapter
          if (activeChapterIdRef.current !== forChapterId) return;
          finalContent = chunk;
          setContent(chunk);
        }
      );

      // Only save if still on the same chapter
      if (activeChapterIdRef.current === forChapterId) {
        await db.chapters.update(chapter.id, { overview: finalContent });
      }
    } catch (err) {
      if (activeChapterIdRef.current === forChapterId) {
        setError(err instanceof Error ? err.message : '生成失败');
      }
    } finally {
      if (activeChapterIdRef.current === forChapterId) {
        setGenerating(false);
      }
    }
  }, []);

  // When chapter changes: switch to overview tab, load saved overview or auto-generate
  useEffect(() => {
    const chapterId = currentChapter?.id ?? null;
    activeChapterIdRef.current = chapterId;

    if (!chapterId) {
      setContent('');
      setGenerating(false);
      setError('');
      return;
    }

    // Switch to overview tab
    useUIStore.getState().setActiveAITab('overview');

    // Load from DB, auto-generate if empty
    setError('');
    db.chapters.get(chapterId).then((ch) => {
      if (activeChapterIdRef.current !== chapterId) return;
      const saved = (ch as any)?.overview || '';
      setContent(saved);
      if (!saved) {
        doGenerate(chapterId);
      }
    });
  }, [currentChapter?.id, doGenerate]);

  // Save prompt to DB
  const savePrompt = useCallback(
    async (newPrompt: string) => {
      const bookId = currentBook?.id;
      if (!bookId) return;
      const existing = await db.bookPrompts.get(bookId);
      if (existing) {
        await db.bookPrompts.update(bookId, { overviewPrompt: newPrompt });
      } else {
        await db.bookPrompts.put({
          bookId,
          chatPrompt: '',
          overviewPrompt: newPrompt,
        });
      }
    },
    [currentBook?.id]
  );

  // Manual generate button
  const handleGenerate = useCallback(() => {
    const chapterId = currentChapter?.id;
    if (!chapterId) return;
    activeChapterIdRef.current = chapterId;
    doGenerate(chapterId);
  }, [currentChapter?.id, doGenerate]);

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-gray-100">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-gray-700">章节概览</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPromptEditor(!showPromptEditor)}
              className={`p-1.5 rounded-lg transition-colors ${
                showPromptEditor
                  ? 'bg-indigo-100 text-indigo-600'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
              title="编辑 Prompt"
            >
              <Settings2 size={14} />
            </button>
            <button
              onClick={handleGenerate}
              disabled={generating || !currentBook || !currentChapter}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {generating ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <BookOpen size={14} />
              )}
              {generating ? '生成中...' : '生成概览'}
            </button>
          </div>
        </div>

        {showPromptEditor && (
          <div className="mt-2">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onBlur={(e) => savePrompt(e.target.value)}
              placeholder={DEFAULT_OVERVIEW_PROMPT}
              className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500"
              rows={3}
            />
            <p className="text-xs text-gray-400 mt-1">
              当前书籍的章节概览 Prompt（留空使用默认）
            </p>
          </div>
        )}
      </div>

      {currentChapter && (
        <div className="px-3 py-1.5 bg-gray-50 text-xs text-gray-500 border-b border-gray-100 truncate">
          {currentChapter.title}
        </div>
      )}

      {error && (
        <div className="px-3 py-2 bg-red-50 text-red-600 text-xs">{error}</div>
      )}

      <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
        {content ? (
          <div className="markdown-content text-sm">
            <ReactMarkdown>{content}</ReactMarkdown>
          </div>
        ) : (
          !generating && (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">
              <p>
                {currentChapter
                  ? '点击「生成概览」获取章节概览'
                  : '请先选择章节'}
              </p>
            </div>
          )
        )}
      </div>
    </div>
  );
}
