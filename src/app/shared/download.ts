import { HttpErrorResponse } from '@angular/common/http';

/** Saves a file the API returned, without leaving the page. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked after the click has been handled; revoking at once can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The file name from a Content-Disposition header, or athena-answer.<extension>. */
export function fileNameFrom(contentDisposition: string | null, extension: string): string {
  const match = contentDisposition?.match(/filename="?([^";]+)"?/i);
  const name = match?.[1]?.trim();
  return name && !/[\\/]/.test(name) ? name : `athena-answer.${extension}`;
}

/** A blob request's error body is a Blob too: read the API's {message} out of it. */
export async function exportErrorMessage(error: unknown): Promise<string> {
  const fallback = 'Could not create the file. Please try again.';
  if (error instanceof HttpErrorResponse) {
    if (error.status === 401) return 'Your session has expired. Sign in again to download.';
    if (error.error instanceof Blob) {
      try {
        const payload = JSON.parse(await error.error.text()) as { message?: unknown };
        if (typeof payload.message === 'string' && payload.message.trim()) return payload.message;
      } catch {
        // Not JSON: fall through to the generic message.
      }
    }
  }
  return fallback;
}
