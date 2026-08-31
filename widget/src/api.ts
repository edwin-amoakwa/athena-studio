import { AthenaApiError } from './types';
import type { WidgetConfig } from './types';

export const DEFAULT_API_BASE_URL = 'https://api.athena.statelyhub.com/api';

// Matches the server-side Ollama read timeout; a cold model load alone can take ~25s.
const REQUEST_TIMEOUT_MS = 120_000;

type AskArgs = {
  config: WidgetConfig;
  question: string;
  userId: string;
  sessionId: string;
};

function answerFrom(payload: unknown): string {
  if (typeof payload === 'string') return payload;
  const data = payload as { answer?: unknown; response?: unknown; message?: unknown };
  const value = data?.answer ?? data?.response ?? data?.message;
  return typeof value === 'string' && value.trim()
    ? value
    : 'Athena returned a response, but its text could not be read.';
}

export async function askPublic({ config, question, userId, sessionId }: AskArgs): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${config.apiBaseUrl}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        applicationId: config.applicationId,
        userId,
        sessionId,
        useContext: true,
        useMemory: config.useMemory,
        debug: false,
        contextParams: config.contextParams,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AthenaApiError(`Athena responded with status ${response.status}.`, response.status);
    }

    return answerFrom(await response.json());
  } catch (error) {
    if (error instanceof AthenaApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new AthenaApiError('That took too long to answer. Please try again.');
    }
    throw new AthenaApiError('Athena could not be reached. Please try again.');
  } finally {
    clearTimeout(timer);
  }
}
