import Dexie, { type Table } from 'dexie';
import type {
  Book,
  Chapter,
  VectorChunk,
  Setting,
  Conversation,
  ActionRecord,
  BookPrompts,
} from '../types';

class DeepReadDB extends Dexie {
  books!: Table<Book>;
  chapters!: Table<Chapter>;
  vectors!: Table<VectorChunk>;
  settings!: Table<Setting>;
  conversations!: Table<Conversation>;
  actions!: Table<ActionRecord>;
  bookPrompts!: Table<BookPrompts>;

  constructor() {
    super('DeepReadDB');
    this.version(1).stores({
      books: '++id, title, author, dateAdded',
      chapters: '++id, bookId, title, order',
      vectors: '++id, bookId, chapterId',
      settings: 'key',
    });
    this.version(2).stores({
      books: '++id, title, author, dateAdded',
      chapters: '++id, bookId, title, order',
      vectors: '++id, bookId, chapterId',
      settings: 'key',
      conversations: 'bookId',
      mindmaps: 'bookId',
      actions: 'bookId',
    });
    this.version(3).stores({
      books: '++id, title, author, dateAdded',
      chapters: '++id, bookId, title, order',
      vectors: '++id, bookId, chapterId',
      settings: 'key',
      conversations: 'bookId',
      mindmaps: null,
      actions: 'bookId',
      bookPrompts: 'bookId',
    });
  }
}

export const db = new DeepReadDB();
