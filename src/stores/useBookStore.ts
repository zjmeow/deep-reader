import { create } from 'zustand';
import { db } from '../lib/db';
import type { Book, Chapter } from '../types';

interface BookState {
  books: Book[];
  currentBook: Book | null;
  chapters: Chapter[];
  currentChapter: Chapter | null;
  indexingProgress: Map<number, number>;

  loadBooks: () => Promise<void>;
  addBook: (book: Book) => Promise<number>;
  deleteBook: (id: number) => Promise<void>;
  setCurrentBook: (book: Book | null) => Promise<void>;
  setCurrentChapter: (chapter: Chapter | null) => void;
  updateIndexingProgress: (bookId: number, progress: number) => void;
  loadChapters: (bookId: number) => Promise<Chapter[]>;
}

export const useBookStore = create<BookState>((set, get) => ({
  books: [],
  currentBook: null,
  chapters: [],
  currentChapter: null,
  indexingProgress: new Map(),

  loadBooks: async () => {
    const books = await db.books.orderBy('dateAdded').reverse().toArray();
    set({ books });
  },

  addBook: async (book: Book) => {
    const id = await db.books.add(book);
    await get().loadBooks();
    return id as number;
  },

  deleteBook: async (id: number) => {
    await db.books.delete(id);
    await db.chapters.where('bookId').equals(id).delete();
    await db.vectors.where('bookId').equals(id).delete();
    await db.conversations.delete(id);
    await db.bookPrompts.delete(id);
    await db.actions.delete(id);
    const state = get();
    if (state.currentBook?.id === id) {
      set({ currentBook: null, chapters: [], currentChapter: null });
    }
    await get().loadBooks();
  },

  setCurrentBook: async (book: Book | null) => {
    set({ currentBook: book, currentChapter: null });
    if (book?.id) {
      const chapters = await db.chapters
        .where('bookId')
        .equals(book.id)
        .sortBy('order');
      set({ chapters, currentChapter: chapters[0] || null });
    } else {
      set({ chapters: [], currentChapter: null });
    }
  },

  setCurrentChapter: (chapter: Chapter | null) => {
    set({ currentChapter: chapter });
  },

  updateIndexingProgress: (bookId: number, progress: number) => {
    set((state) => {
      const newMap = new Map(state.indexingProgress);
      if (progress >= 100) {
        newMap.delete(bookId);
      } else {
        newMap.set(bookId, progress);
      }
      return { indexingProgress: newMap };
    });
  },

  loadChapters: async (bookId: number) => {
    const chapters = await db.chapters
      .where('bookId')
      .equals(bookId)
      .sortBy('order');
    set({ chapters });
    return chapters;
  },
}));
