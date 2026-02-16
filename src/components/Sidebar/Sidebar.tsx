import { useCallback } from 'react';
import {
  BookPlus,
  Trash2,
  Loader2,
} from 'lucide-react';
import { useBookStore } from '../../stores/useBookStore';
import { useBookProcessor } from '../../hooks/useBookProcessor';

export default function Sidebar() {
  const { books, currentBook, setCurrentBook, deleteBook, chapters, indexingProgress } =
    useBookStore();
  const { processFile } = useBookProcessor();

  const handleFileInput = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) await processFile(file);
    },
    [processFile]
  );

  return (
    <div className="flex flex-col h-full">
      {/* Import button */}
      <div className="p-3 border-b border-gray-100">
        <label className="flex items-center justify-center gap-2 w-full px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer text-sm font-medium">
          <BookPlus size={16} />
          导入书籍
          <input
            type="file"
            accept=".epub,.txt"
            onChange={handleFileInput}
            className="hidden"
          />
        </label>
      </div>

      {/* Book list */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-2">
        {books.length === 0 ? (
          <p className="text-center text-gray-400 text-sm mt-8">
            暂无书籍，请导入
          </p>
        ) : (
          <div className="space-y-1">
            {books.map((book) => {
              const isActive = currentBook?.id === book.id;
              const progress = book.id ? indexingProgress.get(book.id) : undefined;
              return (
                <div
                  key={book.id}
                  className={`group flex items-start gap-2 p-2 rounded-lg cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-indigo-50 border border-indigo-200'
                      : 'hover:bg-gray-50'
                  }`}
                  onClick={() => setCurrentBook(book)}
                >
                  {/* Cover thumbnail */}
                  <div className="w-10 h-14 rounded bg-gradient-to-br from-indigo-100 to-indigo-200 flex-shrink-0 flex items-center justify-center overflow-hidden">
                    {book.cover ? (
                      <img
                        src={book.cover}
                        alt=""
                        className="w-full h-full object-cover rounded"
                      />
                    ) : (
                      <span className="text-xs text-indigo-400 font-bold">
                        {book.fileType.toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${
                        isActive ? 'text-indigo-700' : 'text-gray-700'
                      }`}
                    >
                      {book.title}
                    </p>
                    <p className="text-xs text-gray-400 truncate">
                      {book.author}
                    </p>
                    {progress !== undefined && progress < 100 && (
                      <div className="mt-1 flex items-center gap-1.5">
                        <Loader2 size={12} className="animate-spin text-indigo-500" />
                        <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-indigo-500 rounded-full transition-all"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-400">
                          {progress}%
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (book.id) deleteBook(book.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 transition-all"
                    title="删除"
                  >
                    <Trash2 size={14} className="text-red-400" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Chapter list (when a book is selected) */}
      {currentBook && chapters.length > 0 && (
        <div className="border-t border-gray-100">
          <div className="px-3 py-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              目录
            </p>
          </div>
          <div className="max-h-48 overflow-y-auto scrollbar-thin px-2 pb-2">
            <ChapterList />
          </div>
        </div>
      )}
    </div>
  );
}

function ChapterList() {
  const { chapters, currentChapter, setCurrentChapter } = useBookStore();

  return (
    <div className="space-y-0.5">
      {chapters.map((ch) => (
        <button
          key={ch.id}
          onClick={() => setCurrentChapter(ch)}
          className={`w-full text-left px-2 py-1.5 rounded text-sm transition-colors truncate ${
            currentChapter?.id === ch.id
              ? 'bg-indigo-50 text-indigo-700 font-medium'
              : 'text-gray-600 hover:bg-gray-50'
          }`}
        >
          {ch.title}
        </button>
      ))}
    </div>
  );
}
