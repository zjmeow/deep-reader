import { useCallback } from 'react';
import { db } from '../lib/db';
import { embedText, cosineSimilarity } from '../lib/embedding';

interface SearchResult {
  text: string;
  score: number;
  chapterId: number;
}

export async function searchBookRAG(
  query: string,
  bookId: number,
  topK: number = 5
): Promise<SearchResult[]> {
  const queryEmbedding = await embedText(query);
  const vectors = await db.vectors.where('bookId').equals(bookId).toArray();

  const results: SearchResult[] = vectors.map((v) => ({
    text: v.text,
    score: cosineSimilarity(queryEmbedding, v.embedding),
    chapterId: v.chapterId,
  }));

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, topK);
}

export function useRAG() {
  const search = useCallback(
    async (query: string, bookId: number, topK: number = 5) => {
      return searchBookRAG(query, bookId, topK);
    },
    []
  );

  return { search };
}
