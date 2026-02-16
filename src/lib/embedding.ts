// Use dynamic import to avoid blocking initial page load
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let embeddingPipeline: any = null;
let loading = false;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const waiters: Array<(p: any) => void> = [];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getEmbeddingPipeline(): Promise<any> {
  if (embeddingPipeline) return embeddingPipeline;

  if (loading) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return new Promise<any>((resolve) => {
      waiters.push(resolve);
    });
  }

  loading = true;
  const { pipeline } = await import('@xenova/transformers');
  embeddingPipeline = await pipeline(
    'feature-extraction',
    'Xenova/all-MiniLM-L6-v2'
  );
  loading = false;

  for (const resolve of waiters) {
    resolve(embeddingPipeline);
  }
  waiters.length = 0;

  return embeddingPipeline;
}

export async function embedText(text: string): Promise<number[]> {
  const pipe = await getEmbeddingPipeline();
  const output = await pipe(text, { pooling: 'mean', normalize: true });
  return Array.from(output.data as Float32Array);
}

export async function embedTexts(
  texts: string[],
  onProgress?: (done: number, total: number) => void
): Promise<number[][]> {
  const pipe = await getEmbeddingPipeline();
  const results: number[][] = [];

  for (let i = 0; i < texts.length; i++) {
    const output = await pipe(texts[i], { pooling: 'mean', normalize: true });
    results.push(Array.from(output.data as Float32Array));
    onProgress?.(i + 1, texts.length);
  }

  return results;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
