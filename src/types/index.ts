export interface Book {
  id?: number;
  title: string;
  author: string;
  cover?: string;
  fileData: ArrayBuffer;
  fileType: 'epub' | 'txt';
  dateAdded: Date;
  indexingProgress?: number; // 0-100
}

export interface Chapter {
  id?: number;
  bookId: number;
  title: string;
  content: string;
  order: number;
  href?: string; // EPUB spine href for navigation
  summary?: string;
  overview?: string;
}

export interface VectorChunk {
  id?: number;
  bookId: number;
  chapterId: number;
  text: string;
  embedding: number[];
}

export interface Setting {
  key: string;
  value: string;
}

export interface LLMSettings {
  apiKey: string;
  baseUrl: string;
  model: string;
  systemPrompt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

// Persistence types for AI panel data
export interface Conversation {
  bookId: number;
  messages: DisplayMessage[];
}

export interface DisplayMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ActionRecord {
  bookId: number;
  content: string;
}

export interface BookPrompts {
  bookId: number;
  chatPrompt: string;
  overviewPrompt: string;
}
