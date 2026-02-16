import { useEffect, useRef, useState, useCallback } from 'react';
import ePub, { type Book as EpubBook, type Rendition } from 'epubjs';
import { useBookStore } from '../../stores/useBookStore';
import { useUIStore } from '../../stores/useUIStore';
import SelectionMenu from './SelectionMenu';

export default function ReaderView() {
  const { currentBook, currentChapter, chapters, setCurrentChapter } =
    useBookStore();
  const { fontSize, theme } = useUIStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const txtContentRef = useRef<HTMLDivElement>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const bookRef = useRef<EpubBook | null>(null);
  const [selection, setSelection] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);

  // EPUB rendering
  useEffect(() => {
    if (!currentBook || currentBook.fileType !== 'epub' || !containerRef.current)
      return;

    const container = containerRef.current;
    container.innerHTML = '';

    const book = ePub(currentBook.fileData);
    bookRef.current = book;

    const rendition = book.renderTo(container, {
      width: '100%',
      height: '100%',
      spread: 'none',
      flow: 'scrolled-doc',
    });

    renditionRef.current = rendition;
    rendition.display();

    // Apply theme
    rendition.themes.fontSize(`${fontSize}px`);
    applyTheme(rendition, theme);

    // Handle text selection
    rendition.on('selected', (cfiRange: string) => {
      const range = rendition.getRange(cfiRange);
      const text = range.toString().trim();
      if (text.length > 0) {
        const rect = range.getBoundingClientRect();
        setSelection({
          text,
          x: rect.left + rect.width / 2,
          y: rect.top - 10,
        });
      }
    });

    return () => {
      rendition.destroy();
      book.destroy();
      renditionRef.current = null;
      bookRef.current = null;
    };
  }, [currentBook]);

  // Navigate EPUB to chapter when currentChapter changes
  useEffect(() => {
    if (
      !currentBook ||
      currentBook.fileType !== 'epub' ||
      !renditionRef.current ||
      !currentChapter?.href
    )
      return;
    renditionRef.current.display(currentChapter.href);
  }, [currentChapter, currentBook]);

  // Scroll TXT content to top when chapter changes
  useEffect(() => {
    if (currentBook?.fileType === 'txt' && txtContentRef.current) {
      txtContentRef.current.scrollTop = 0;
    }
  }, [currentChapter, currentBook]);

  // Update font size on change
  useEffect(() => {
    if (renditionRef.current) {
      renditionRef.current.themes.fontSize(`${fontSize}px`);
    }
  }, [fontSize]);

  // Update theme on change
  useEffect(() => {
    if (renditionRef.current) {
      applyTheme(renditionRef.current, theme);
    }
  }, [theme]);

  // Close selection menu on click outside
  const handleClick = useCallback(() => {
    setSelection(null);
  }, []);

  // Navigate chapters for TXT
  const goToChapter = useCallback(
    (dir: 'prev' | 'next') => {
      const { currentChapter: ch, chapters: chs, setCurrentChapter: setCh } =
        useBookStore.getState();
      if (!ch || chs.length === 0) return;
      const idx = chs.findIndex((c) => c.id === ch.id);
      if (dir === 'prev' && idx > 0) setCh(chs[idx - 1]);
      else if (dir === 'next' && idx < chs.length - 1) setCh(chs[idx + 1]);
    },
    []
  );

  // Shared keyboard handler for both window and epub iframe
  const keyHandler = useCallback(
    (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const SCROLL_STEP = 200;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToChapter('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToChapter('next');
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const delta = e.key === 'ArrowDown' ? SCROLL_STEP : -SCROLL_STEP;

        if (txtContentRef.current) {
          txtContentRef.current.scrollTop += delta;
        }
        if (containerRef.current) {
          scrollEpubContent(containerRef.current, delta);
        }
      }
    },
    [goToChapter]
  );

  // Register keyboard handler on window
  useEffect(() => {
    window.addEventListener('keydown', keyHandler);
    return () => window.removeEventListener('keydown', keyHandler);
  }, [keyHandler]);

  // Also register keyboard handler inside epub iframe (iframe captures focus on click)
  useEffect(() => {
    const rendition = renditionRef.current;
    if (!rendition) return;

    const onRendered = () => {
      const iframe = containerRef.current?.querySelector('iframe');
      const doc = iframe?.contentDocument;
      if (doc) {
        doc.removeEventListener('keydown', keyHandler);
        doc.addEventListener('keydown', keyHandler);
      }
    };

    rendition.on('rendered', onRendered);
    // Also attach to the current iframe right away
    onRendered();

    return () => {
      rendition.off('rendered', onRendered);
      const iframe = containerRef.current?.querySelector('iframe');
      iframe?.contentDocument?.removeEventListener('keydown', keyHandler);
    };
  }, [keyHandler, currentBook]);

  // Handle text selection for TXT
  const handleMouseUp = useCallback(() => {
    const sel = window.getSelection();
    if (sel && sel.toString().trim().length > 0) {
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setSelection({
        text: sel.toString().trim(),
        x: rect.left + rect.width / 2,
        y: rect.top - 10,
      });
    }
  }, []);

  if (!currentBook) return null;

  const bgClass =
    theme === 'dark'
      ? 'bg-gray-900 text-gray-100'
      : theme === 'sepia'
        ? 'bg-amber-50 text-gray-800'
        : 'bg-white text-gray-800';

  // TXT reader
  if (currentBook.fileType === 'txt') {
    return (
      <div className={`h-full flex flex-col ${bgClass}`} onClick={handleClick}>
        {/* Chapter navigation */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
          <button
            onClick={() => goToChapter('prev')}
            className="text-sm text-gray-500 hover:text-gray-700 disabled:opacity-30"
            disabled={
              !currentChapter ||
              chapters.findIndex((c) => c.id === currentChapter.id) === 0
            }
          >
            上一章
          </button>
          <span className="text-sm font-medium text-gray-600">
            {currentChapter?.title || ''}
          </span>
          <button
            onClick={() => goToChapter('next')}
            className="text-sm text-gray-500 hover:text-gray-700 disabled:opacity-30"
            disabled={
              !currentChapter ||
              chapters.findIndex((c) => c.id === currentChapter.id) ===
                chapters.length - 1
            }
          >
            下一章
          </button>
        </div>

        {/* Content */}
        <div
          ref={txtContentRef}
          className="flex-1 overflow-y-auto scrollbar-thin px-8 py-6 max-w-3xl mx-auto w-full"
          style={{ fontSize: `${fontSize}px`, lineHeight: 1.8 }}
          onMouseUp={handleMouseUp}
        >
          <h2 className="text-xl font-bold mb-4">{currentChapter?.title}</h2>
          <div className="whitespace-pre-wrap">{currentChapter?.content}</div>
        </div>

        {selection && (
          <SelectionMenu
            text={selection.text}
            x={selection.x}
            y={selection.y}
            onClose={() => setSelection(null)}
          />
        )}
      </div>
    );
  }

  // EPUB reader
  return (
    <div className={`h-full relative ${bgClass}`} onClick={handleClick}>
      <div ref={containerRef} className="epub-container h-full w-full" />
      {selection && (
        <SelectionMenu
          text={selection.text}
          x={selection.x}
          y={selection.y}
          onClose={() => setSelection(null)}
        />
      )}
    </div>
  );
}

// In scrolled-doc mode, epubjs creates wrapper divs inside the container that
// handle scrolling. The actual scrollable element is NOT the iframe body but a
// parent wrapper. Try all candidates: the container, its children, and the
// iframe content as a fallback. Setting scrollTop on a non-scrollable element
// is a harmless no-op.
function scrollEpubContent(container: HTMLElement, delta: number) {
  // 1. The container itself (epubjs may set overflow on it)
  container.scrollTop += delta;

  // 2. Direct children of the container (epubjs wrapper divs)
  for (const child of Array.from(container.children)) {
    if (child instanceof HTMLElement) {
      child.scrollTop += delta;
    }
  }

  // 3. Iframe content as fallback
  const iframe = container.querySelector('iframe');
  if (iframe?.contentDocument) {
    const doc = iframe.contentDocument;
    doc.documentElement.scrollTop += delta;
    if (doc.body) doc.body.scrollTop += delta;
  }
}

function applyTheme(rendition: Rendition, theme: string) {
  if (theme === 'dark') {
    rendition.themes.override('color', '#e5e7eb');
    rendition.themes.override('background', '#111827');
  } else if (theme === 'sepia') {
    rendition.themes.override('color', '#1f2937');
    rendition.themes.override('background', '#fffbeb');
  } else {
    rendition.themes.override('color', '#1f2937');
    rendition.themes.override('background', '#ffffff');
  }
}
