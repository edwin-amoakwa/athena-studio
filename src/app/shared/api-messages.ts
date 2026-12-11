import { HttpErrorResponse } from '@angular/common/http';
import { IngestionResult } from '../services/athena-api.service';

/** Pulls a human-readable message off an API error, falling back to a caller-supplied default. */
export function messageFor(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse && typeof error.error === 'object' && error.error) {
    const payload = error.error as { message?: unknown; answer?: unknown };
    if (typeof payload.message === 'string' && payload.message.trim()) return payload.message;
    if (typeof payload.answer === 'string' && payload.answer.trim()) return payload.answer;
  }
  return fallback;
}

export function applicationIdFrom(response: unknown): string {
  const data = response as { applicationId?: string; data?: { applicationId?: string } };
  return data?.applicationId || data?.data?.applicationId || '';
}

export function ingestionNotice(response: IngestionResult): string {
  return response.status === 'success'
    ? `${response.source ?? 'Source'} ingested as ${response.format?.toUpperCase() ?? 'document'} (${response.chunks_stored ?? 0} chunks stored).`
    : response.message || 'The source could not be ingested.';
}

/** The API has returned the answer under a few different keys; accept any of them. */
export function answerFrom(response: unknown): string {
  if (typeof response === 'string') return response;
  const data = response as { answer?: unknown; response?: unknown; message?: unknown; data?: { answer?: unknown; response?: unknown } };
  const value = data?.answer ?? data?.response ?? data?.message ?? data?.data?.answer ?? data?.data?.response;
  return typeof value === 'string' ? value : 'Athena returned a response, but its text could not be read.';
}
