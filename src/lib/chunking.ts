/**
 * Split text into chunks of approximately `maxTokens` tokens
 * with `overlap` tokens of overlap between consecutive chunks.
 * We approximate 1 token ≈ 1.5 characters for Chinese, 4 characters for English.
 */
export function chunkText(
  text: string,
  maxTokens: number = 500,
  overlap: number = 100
): string[] {
  // Rough char estimation: blend between CJK and English
  const avgCharsPerToken = estimateCharsPerToken(text);
  const maxChars = Math.floor(maxTokens * avgCharsPerToken);
  const overlapChars = Math.floor(overlap * avgCharsPerToken);

  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = start + maxChars;
    if (end >= text.length) {
      chunks.push(text.slice(start).trim());
      break;
    }

    // Try to break at a sentence boundary
    const segment = text.slice(start, end + 200);
    const breakPoint = findSentenceBreak(segment, maxChars);
    end = start + breakPoint;

    const chunk = text.slice(start, end).trim();
    if (chunk.length > 0) {
      chunks.push(chunk);
    }

    start = end - overlapChars;
    if (start < 0) start = 0;
  }

  return chunks.filter((c) => c.length > 10);
}

function estimateCharsPerToken(text: string): number {
  const sample = text.slice(0, 1000);
  let cjkCount = 0;
  for (const char of sample) {
    if (/[\u4e00-\u9fff\u3400-\u4dbf]/.test(char)) {
      cjkCount++;
    }
  }
  const cjkRatio = cjkCount / Math.max(sample.length, 1);
  // CJK: ~1.5 chars per token, English: ~4 chars per token
  return 1.5 + (1 - cjkRatio) * 2.5;
}

function findSentenceBreak(segment: string, target: number): number {
  // Look for sentence-ending punctuation near the target
  const searchStart = Math.max(0, target - 100);
  const searchEnd = Math.min(segment.length, target + 100);
  const searchArea = segment.slice(searchStart, searchEnd);

  // Try to find Chinese/English sentence endings
  const patterns = [/[。！？\n]/g, /[.!?]\s/g, /[，；、,;]/g];
  for (const pattern of patterns) {
    let lastMatch = -1;
    let match;
    while ((match = pattern.exec(searchArea)) !== null) {
      lastMatch = match.index;
    }
    if (lastMatch !== -1) {
      return searchStart + lastMatch + 1;
    }
  }

  return target;
}

/**
 * Detect chapters in TXT content using heuristic patterns.
 */
export function detectTxtChapters(
  text: string
): { title: string; content: string }[] {
  const patterns = [
    /^(第[一二三四五六七八九十百千零\d]+[章节回篇部卷集][\s:：]*.{0,50})$/gm,
    /^(Chapter\s+\d+[\s:：]*.{0,50})$/gim,
    /^(CHAPTER\s+[IVXLCDM\d]+[\s:：]*.{0,50})$/gm,
    /^(Part\s+\d+[\s:：]*.{0,50})$/gim,
    /^(卷[一二三四五六七八九十\d]+[\s:：]*.{0,50})$/gm,
  ];

  interface ChapterMatch {
    title: string;
    index: number;
  }

  const matches: ChapterMatch[] = [];
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      matches.push({ title: match[1].trim(), index: match.index });
    }
  }

  // Sort by position
  matches.sort((a, b) => a.index - b.index);

  if (matches.length < 2) {
    // No clear chapters found: split by large blocks
    return splitByParagraphs(text);
  }

  const chapters: { title: string; content: string }[] = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index;
    const end = i < matches.length - 1 ? matches[i + 1].index : text.length;
    const content = text.slice(start, end).trim();
    chapters.push({ title: matches[i].title, content });
  }

  return chapters;
}

function splitByParagraphs(
  text: string
): { title: string; content: string }[] {
  const maxCharsPerChapter = 5000;
  const paragraphs = text.split(/\n\s*\n/);
  const chapters: { title: string; content: string }[] = [];
  let currentContent = '';
  let chapterNum = 1;

  for (const para of paragraphs) {
    if (
      currentContent.length + para.length > maxCharsPerChapter &&
      currentContent.length > 0
    ) {
      chapters.push({
        title: `段落 ${chapterNum}`,
        content: currentContent.trim(),
      });
      chapterNum++;
      currentContent = para;
    } else {
      currentContent += '\n\n' + para;
    }
  }

  if (currentContent.trim().length > 0) {
    chapters.push({
      title: `段落 ${chapterNum}`,
      content: currentContent.trim(),
    });
  }

  return chapters;
}
