import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Loader2, Settings2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useBookStore } from '../../stores/useBookStore';
import { useSettingsStore } from '../../stores/useSettingsStore';
import { useUIStore } from '../../stores/useUIStore';
import { db } from '../../lib/db';
import { callLLM } from '../../lib/llm';
import type { ChatMessage, DisplayMessage } from '../../types';

export default function ChatTab() {
  const currentBook = useBookStore((s) => s.currentBook);
  const { pendingQuery, setPendingQuery } = useUIStore();
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [chatPrompt, setChatPrompt] = useState('');
  const [showPromptEditor, setShowPromptEditor] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const handledQueryRef = useRef<number>(0);
  const loadedBookIdRef = useRef<number | null>(null);
  const promptLoadedBookRef = useRef<number | null>(null);

  // Load persisted conversation when book changes
  useEffect(() => {
    const bookId = currentBook?.id;
    if (!bookId) {
      setMessages([]);
      loadedBookIdRef.current = null;
      return;
    }
    if (bookId === loadedBookIdRef.current) return;
    loadedBookIdRef.current = bookId;

    db.conversations.get(bookId).then((conv) => {
      setMessages(conv?.messages || []);
    });
  }, [currentBook?.id]);

  // Persist conversation whenever messages change
  useEffect(() => {
    const bookId = currentBook?.id;
    if (!bookId || messages.length === 0) return;
    db.conversations.put({ bookId, messages });
  }, [messages, currentBook?.id]);

  // Load per-book chat prompt
  useEffect(() => {
    const bookId = currentBook?.id;
    if (!bookId) {
      setChatPrompt('');
      promptLoadedBookRef.current = null;
      return;
    }
    if (bookId === promptLoadedBookRef.current) return;
    promptLoadedBookRef.current = bookId;

    db.bookPrompts.get(bookId).then((record) => {
      setChatPrompt(record?.chatPrompt || '');
    });
  }, [currentBook?.id]);

  // Save chat prompt to DB
  const saveChatPrompt = useCallback(
    async (newPrompt: string) => {
      const bookId = currentBook?.id;
      if (!bookId) return;
      const existing = await db.bookPrompts.get(bookId);
      if (existing) {
        await db.bookPrompts.update(bookId, { chatPrompt: newPrompt });
      } else {
        await db.bookPrompts.put({
          bookId,
          chatPrompt: newPrompt,
          overviewPrompt: '',
        });
      }
    },
    [currentBook?.id]
  );

  // Pick up pending queries from the store (from selection menu)
  useEffect(() => {
    if (pendingQuery && pendingQuery.timestamp > handledQueryRef.current) {
      handledQueryRef.current = pendingQuery.timestamp;
      const { text, context } = pendingQuery;
      setPendingQuery(null);
      handleQuery(text, context);
    }
  }, [pendingQuery]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleQuery = async (query: string, preContext?: string) => {
    const settings = useSettingsStore.getState().settings;
    const book = useBookStore.getState().currentBook;

    if (!settings.apiKey) {
      setMessages((prev) => [
        ...prev,
        { role: 'user' as const, content: query },
        { role: 'assistant' as const, content: '请先在设置中配置 API Key 后再使用 AI 功能。' },
      ]);
      return;
    }

    setMessages((prev) => [...prev, { role: 'user' as const, content: query }]);
    setStreaming(true);

    try {
      let context = preContext || '';

      // Only try RAG if we have vectors (non-blocking check)
      if (!context && book?.id) {
        try {
          const vectorCount = await db.vectors.where('bookId').equals(book.id).count();
          if (vectorCount > 0) {
            // Dynamic import to avoid blocking
            const { embedText, cosineSimilarity } = await import('../../lib/embedding');
            const queryEmbedding = await embedText(query);
            const vectors = await db.vectors.where('bookId').equals(book.id).toArray();
            const scored = vectors
              .map((v) => ({ text: v.text, score: cosineSimilarity(queryEmbedding, v.embedding) }))
              .sort((a, b) => b.score - a.score)
              .slice(0, 5);
            context = scored.map((r) => r.text).join('\n\n---\n\n');
          }
        } catch {
          // RAG not available, proceed without context
        }
      }

      const llmMessages: ChatMessage[] = [];
      if (context) {
        llmMessages.push({
          role: 'user',
          content: `参考以下上下文回答问题：\n\n${context}\n\n问题：${query}`,
        });
      } else {
        llmMessages.push({ role: 'user', content: query });
      }

      setMessages((prev) => [...prev, { role: 'assistant' as const, content: '' }]);

      // Use per-book prompt if available
      let systemPrompt = settings.systemPrompt;
      if (book?.id) {
        const bookPrompts = await db.bookPrompts.get(book.id);
        if (bookPrompts?.chatPrompt) {
          systemPrompt = bookPrompts.chatPrompt;
        }
      }

      await callLLM(llmMessages, { ...settings, systemPrompt }, (chunk) => {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: 'assistant', content: chunk };
          return updated;
        });
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '请求失败，请检查设置。';
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last?.role === 'assistant' && last.content === '') {
          updated[updated.length - 1] = { role: 'assistant', content: `错误：${errorMsg}` };
        } else {
          updated.push({ role: 'assistant', content: `错误：${errorMsg}` });
        }
        return updated;
      });
    } finally {
      setStreaming(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = input.trim();
    if (!query || streaming) return;
    setInput('');
    handleQuery(query);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Prompt editor */}
      <div className="px-3 pt-2 flex justify-end">
        <button
          onClick={() => setShowPromptEditor(!showPromptEditor)}
          className={`p-1.5 rounded-lg transition-colors ${
            showPromptEditor
              ? 'bg-indigo-100 text-indigo-600'
              : 'text-gray-400 hover:text-gray-600'
          }`}
          title="编辑聊天 Prompt"
        >
          <Settings2 size={14} />
        </button>
      </div>
      {showPromptEditor && (
        <div className="px-3 pb-2">
          <textarea
            value={chatPrompt}
            onChange={(e) => setChatPrompt(e.target.value)}
            onBlur={(e) => saveChatPrompt(e.target.value)}
            placeholder="自定义聊天系统 Prompt（留空使用全局设置）"
            className="w-full px-2 py-1.5 text-xs border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-1 focus:ring-indigo-500"
            rows={3}
          />
          <p className="text-xs text-gray-400 mt-1">
            当前书籍的聊天 Prompt（留空使用全局设置）
          </p>
        </div>
      )}

      <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 text-sm">
            <p>选中文字点击「AI 解释」</p>
            <p>或在下方输入问题</p>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                  msg.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-800'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <div className="markdown-content">
                    <ReactMarkdown>{msg.content || '...'}</ReactMarkdown>
                  </div>
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={handleSubmit} className="border-t border-gray-200 p-3 flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="输入问题..."
          className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          disabled={streaming}
        />
        <button
          type="submit"
          disabled={streaming || !input.trim()}
          className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {streaming ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </button>
      </form>
    </div>
  );
}
