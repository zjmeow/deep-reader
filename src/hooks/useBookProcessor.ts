import { useCallback } from 'react';
import ePub from 'epubjs';
import { convert } from 'html-to-text';
import { db } from '../lib/db';
import { useBookStore } from '../stores/useBookStore';
import { chunkText, detectTxtChapters } from '../lib/chunking';
import { embedTexts } from '../lib/embedding';
import type { Book, Chapter } from '../types';

export function useBookProcessor() {
  const { addBook, updateIndexingProgress, loadChapters } = useBookStore();

  const processFile = useCallback(
    async (file: File) => {
      const fileType = file.name.endsWith('.epub') ? 'epub' : 'txt';
      const arrayBuffer = await file.arrayBuffer();

      let title = file.name.replace(/\.(epub|txt)$/i, '');
      let author = 'Unknown';
      let cover: string | undefined;
      let chapters: { title: string; content: string; href?: string }[] = [];

      if (fileType === 'epub') {
        const result = await parseEpub(arrayBuffer);
        title = result.title || title;
        author = result.author || author;
        cover = result.cover;
        chapters = result.chapters;
      } else {
        const text = new TextDecoder().decode(arrayBuffer);
        chapters = detectTxtChapters(text);
      }

      const book: Book = {
        title,
        author,
        cover,
        fileData: arrayBuffer,
        fileType,
        dateAdded: new Date(),
      };

      const bookId = await addBook(book);
      updateIndexingProgress(bookId, 1);

      // Save chapters
      const chapterRecords: Chapter[] = chapters.map((ch, i) => ({
        bookId,
        title: ch.title,
        content: ch.content,
        order: i,
        href: ch.href,
      }));

      const chapterIds = await db.chapters.bulkAdd(chapterRecords, {
        allKeys: true,
      });
      await loadChapters(bookId);

      // Index in background
      indexBook(bookId, chapters, chapterIds as number[], updateIndexingProgress);

      return bookId;
    },
    [addBook, updateIndexingProgress, loadChapters]
  );

  return { processFile };
}

async function parseEpub(data: ArrayBuffer) {
  const book = ePub(data);
  await book.ready;

  const metadata = book.packaging?.metadata;
  const title = metadata?.title || '';
  const author = metadata?.creator || '';

  let cover: string | undefined;
  try {
    const coverUrl = await book.coverUrl();
    if (coverUrl) cover = coverUrl;
  } catch {
    // no cover
  }

  const spine = book.spine as unknown as { items: Array<{ href: string }> };
  const chapters: { title: string; content: string; href: string }[] = [];

  // Get TOC for chapter titles
  const toc = (await book.loaded.navigation).toc;
  const tocMap = new Map<string, string>();
  for (const item of toc) {
    tocMap.set(item.href.split('#')[0], item.label.trim());
  }

  for (let i = 0; i < spine.items.length; i++) {
    const item = spine.items[i];
    try {
      const doc = await book.load(item.href);
      const serializer = new XMLSerializer();
      const html = serializer.serializeToString(doc as Document);
      const text = convert(html, {
        wordwrap: false,
        selectors: [
          { selector: 'img', format: 'skip' },
          { selector: 'style', format: 'skip' },
          { selector: 'script', format: 'skip' },
        ],
      }).trim();

      if (text.length > 50) {
        const chTitle = tocMap.get(item.href) || `Chapter ${i + 1}`;
        chapters.push({ title: chTitle, content: text, href: item.href });
      }
    } catch {
      // skip problematic sections
    }
  }

  book.destroy();
  return { title, author, cover, chapters };
}

async function indexBook(
  bookId: number,
  chapters: { title: string; content: string }[],
  chapterIds: number[],
  onProgress: (bookId: number, progress: number) => void
) {
  // Collect all chunks with their chapter references
  const allChunks: { text: string; chapterId: number }[] = [];

  for (let i = 0; i < chapters.length; i++) {
    const chunks = chunkText(chapters[i].content);
    for (const chunk of chunks) {
      allChunks.push({ text: chunk, chapterId: chapterIds[i] });
    }
  }

  if (allChunks.length === 0) {
    onProgress(bookId, 100);
    return;
  }

  // Embed in batches
  const batchSize = 5;
  for (let i = 0; i < allChunks.length; i += batchSize) {
    const batch = allChunks.slice(i, i + batchSize);
    const texts = batch.map((c) => c.text);
    const embeddings = await embedTexts(texts);

    const vectors = batch.map((chunk, j) => ({
      bookId,
      chapterId: chunk.chapterId,
      text: chunk.text,
      embedding: embeddings[j],
    }));

    await db.vectors.bulkAdd(vectors);

    const progress = Math.min(
      99,
      Math.round(((i + batch.length) / allChunks.length) * 100)
    );
    onProgress(bookId, progress);
  }

  onProgress(bookId, 100);
}
