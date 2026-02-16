import { useState, useCallback, useEffect } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useBookStore } from '../../stores/useBookStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { db } from '../../lib/db';
import { generateSummary, generateActionItems } from '../../lib/llm';

export default function ActionTab() {
  const currentBook = useBookStore((s) => s.currentBook);
  const [content, setContent] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Load persisted actions when book changes
  useEffect(() => {
    const bookId = currentBook?.id;
    if (!bookId) {
      setContent('');
      return;
    }
    db.actions.get(bookId).then((record) => {
      setContent(record?.content || '');
    });
  }, [currentBook?.id]);

  const handleGenerate = useCallback(async () => {
    const settings = useSettingsStore.getState().settings;
    const book = useBookStore.getState().currentBook;
    const chapters = useBookStore.getState().chapters;

    if (!book?.id || !settings.apiKey) {
      setError('请先在设置中配置 API Key');
      return;
    }

    setGenerating(true);
    setError('');
    setContent('');

    try {
      const summaries: string[] = [];
      for (const ch of chapters) {
        if (ch.summary) {
          summaries.push(`## ${ch.title}\n${ch.summary}`);
        } else {
          const summary = await generateSummary(ch.content, settings);
          if (ch.id) {
            await db.chapters.update(ch.id, { summary });
          }
          summaries.push(`## ${ch.title}\n${summary}`);
        }
      }

      let finalContent = '';
      const allSummaries = summaries.join('\n\n');
      await generateActionItems(allSummaries, settings, (chunk) => {
        finalContent = chunk;
        setContent(chunk);
      });

      // Persist to DB
      await db.actions.put({ bookId: book.id, content: finalContent });
    } catch (err) {
      setError(err instanceof Error ? err.message : '生成失败');
    } finally {
      setGenerating(false);
    }
  }, []);

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-gray-100 flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700">行动建议</span>
        <button
          onClick={handleGenerate}
          disabled={generating || !currentBook}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {generating ? '生成中...' : '生成建议'}
        </button>
      </div>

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
              <p>点击「生成建议」获取行动建议</p>
            </div>
          )
        )}
      </div>
    </div>
  );
}
