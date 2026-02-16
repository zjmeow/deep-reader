import type { ChatMessage, LLMSettings } from '../types';

const DEFAULT_SYSTEM_PROMPT = '你是一个有用的阅读助手。请仅基于提供的上下文回答问题。';

export async function callLLM(
  messages: ChatMessage[],
  settings: LLMSettings,
  onStream?: (chunk: string) => void
): Promise<string> {
  const baseUrl = settings.baseUrl.replace(/\/+$/, '');
  // Smart URL: if baseUrl already ends with /v1, don't add it again
  const url = baseUrl.endsWith('/v1')
    ? `${baseUrl}/chat/completions`
    : `${baseUrl}/v1/chat/completions`;

  const body: Record<string, unknown> = {
    model: settings.model,
    messages: [
      {
        role: 'system',
        content: settings.systemPrompt || DEFAULT_SYSTEM_PROMPT,
      },
      ...messages,
    ],
    stream: !!onStream,
  };

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM API error (${response.status}): ${errorText}`);
  }

  if (onStream && response.body) {
    return streamResponse(response.body, onStream);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? '';
}

async function streamResponse(
  body: ReadableStream<Uint8Array>,
  onStream: (chunk: string) => void
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let fullContent = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data: ')) continue;
      const data = trimmed.slice(6);
      if (data === '[DONE]') break;

      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) {
          fullContent += content;
          onStream(fullContent);
        }
      } catch {
        // skip invalid JSON
      }
    }
  }

  return fullContent;
}

export async function generateSummary(
  chapterContent: string,
  settings: LLMSettings
): Promise<string> {
  const messages: ChatMessage[] = [
    {
      role: 'user',
      content: `请用不超过300字总结以下章节内容，提取核心观点和关键信息：\n\n${chapterContent.slice(0, 8000)}`,
    },
  ];
  return callLLM(messages, {
    ...settings,
    systemPrompt: '你是一个专业的阅读摘要助手。请简洁准确地总结内容。',
  });
}

export async function generateActionItems(
  allSummaries: string,
  settings: LLMSettings,
  onStream?: (chunk: string) => void
): Promise<string> {
  const messages: ChatMessage[] = [
    {
      role: 'user',
      content: `基于以下书籍内容摘要，提取可执行的行动建议和实践要点：\n\n${allSummaries}`,
    },
  ];
  return callLLM(
    messages,
    {
      ...settings,
      systemPrompt:
        '你是一个行动建议顾问。请基于书籍内容，提出具体、可执行的行动建议，用markdown格式输出。',
    },
    onStream
  );
}
