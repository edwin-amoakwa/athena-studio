import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../services/auth.service';
import { AthenaApiService } from '../services/athena-api.service';
import { answerFrom, ingestionNotice, messageFor } from '../shared/api-messages';

type Message = { id: string; kind: 'question' | 'answer'; text: string };
type ContextParam = { key: string; value: string };

@Component({ selector: 'app-workspace', imports: [FormsModule], templateUrl: './workspace.html' })
export class Workspace {
  readonly auth = inject(AuthService);
  private readonly api = inject(AthenaApiService);

  protected readonly loading = signal(false);
  protected readonly notice = signal('');
  protected readonly isErrorNotice = signal(false);
  protected readonly messages = signal<Message[]>([]);
  protected readonly contextParams = signal<ContextParam[]>([{ key: '', value: '' }]);
  protected sourceUrl = '';
  protected question = '';
  protected selectedFile: File | null = null;

  private readonly userId = crypto.randomUUID();
  private readonly sessionId = crypto.randomUUID();

  protected selectFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedFile = input.files?.[0] ?? null;
    this.isErrorNotice.set(false);
    this.notice.set('');
  }

  protected ingestFile(): void {
    const token = this.auth.getToken();
    const file = this.selectedFile;
    if (!token || !file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx', 'txt'].includes(extension ?? '')) {
      this.isErrorNotice.set(true);
      this.notice.set('Athena accepts PDF, DOCX, and TXT files.');
      return;
    }
    this.startRequest();
    this.api.ingestFile(file, token).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.notice.set(ingestionNotice(response));
        this.selectedFile = null;
      },
      error: (error) => this.failNotice(error, 'Unable to ingest that file.'),
    });
  }

  protected ingestUrl(): void {
    const token = this.auth.getToken();
    if (!token) return;
    this.startRequest();
    this.api.ingestUrl(this.sourceUrl.trim(), token).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.notice.set(ingestionNotice(response));
        this.sourceUrl = '';
      },
      error: (error) => this.failNotice(error, 'Unable to ingest that URL. Verify it is publicly accessible and try again.'),
    });
  }

  protected ask(): void {
    const token = this.auth.getToken();
    const question = this.question.trim();
    if (!token || !question) return;
    this.messages.update((items) => [...items, { id: crypto.randomUUID(), kind: 'question', text: question }]);
    this.question = '';
    this.loading.set(true);
    this.notice.set('');
    this.api
      .ask({ question, userId: this.userId, sessionId: this.sessionId, useContext: true, useMemory: false, debug: true, contextParams: this.contextParamsPayload() }, token)
      .subscribe({
        next: (response) => {
          this.loading.set(false);
          this.messages.update((items) => [...items, { id: crypto.randomUUID(), kind: 'answer', text: answerFrom(response) }]);
        },
        error: (error) => {
          this.loading.set(false);
          this.messages.update((items) => [...items, { id: crypto.randomUUID(), kind: 'answer', text: messageFor(error, 'I could not retrieve an answer right now. Please try again.') }]);
        },
      });
  }

  protected useSuggestion(value: string): void {
    this.question = value;
  }

  protected addContextParam(): void {
    this.contextParams.update((items) => [...items, { key: '', value: '' }]);
  }

  protected removeContextParam(index: number): void {
    this.contextParams.update((items) => items.filter((_, i) => i !== index));
  }

  protected updateContextParam(index: number, field: 'key' | 'value', value: string): void {
    this.contextParams.update((items) => items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  /** Rows without a key are dropped; the rest become the object sent with each question. */
  private contextParamsPayload(): Record<string, string> {
    return Object.fromEntries(this.contextParams().filter((item) => item.key.trim()).map((item) => [item.key.trim(), item.value]));
  }

  private startRequest(): void {
    this.loading.set(true);
    this.notice.set('');
    this.isErrorNotice.set(false);
  }

  private failNotice(error: unknown, fallback: string): void {
    this.loading.set(false);
    this.isErrorNotice.set(true);
    this.notice.set(messageFor(error, fallback));
  }
}
