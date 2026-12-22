import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { exportErrorMessage, fileNameFrom } from './download';

describe('fileNameFrom', () => {
  it('reads the quoted file name', () => {
    expect(fileNameFrom('attachment; filename="basic-7-ict-test.docx"', 'docx')).toBe('basic-7-ict-test.docx');
  });

  it('falls back when the header is missing or unsafe', () => {
    expect(fileNameFrom(null, 'pdf')).toBe('athena-answer.pdf');
    expect(fileNameFrom('attachment; filename="../evil.pdf"', 'pdf')).toBe('athena-answer.pdf');
  });
});

describe('exportErrorMessage', () => {
  it('reads the message from a JSON blob body', async () => {
    const body = new Blob([JSON.stringify({ message: 'format must be docx, xlsx or pdf' })], { type: 'application/json' });
    const error = new HttpErrorResponse({ status: 400, error: body });
    expect(await exportErrorMessage(error)).toBe('format must be docx, xlsx or pdf');
  });

  it('explains an expired session', async () => {
    expect(await exportErrorMessage(new HttpErrorResponse({ status: 401 }))).toContain('Sign in again');
  });

  it('uses a generic message otherwise', async () => {
    expect(await exportErrorMessage(new Error('boom'))).toBe('Could not create the file. Please try again.');
  });
});
