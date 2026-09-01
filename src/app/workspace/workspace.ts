import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../services/auth.service';
import { AthenaApiService, ContextParameters } from '../services/athena-api.service';
import { answerFrom, ingestionNotice, messageFor } from '../shared/api-messages';

type Message = { id: string; kind: 'question' | 'answer'; text: string };
type ContextParameterRow = { key: string; value: string };

@Component({ selector: 'app-workspace', imports: [FormsModule], templateUrl: './workspace.html' })
export class Workspace {
  readonly auth = inject(AuthService);
  private readonly api = inject(AthenaApiService);

  protected readonly loading = signal(false);
  protected readonly notice = signal('');
  protected readonly isErrorNotice = signal(false);
  protected readonly messages = signal<Message[]>([]);
  protected readonly contextParameters = signal<ContextParameterRow[]>([{ key: '', value: '' }]);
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
    this.api.ingestFile(file, this.contextParametersPayload(), token).subscribe({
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
    this.api.ingestUrl(this.sourceUrl.trim(), this.contextParametersPayload(), token).subscribe({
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
      .ask({ question, userId: this.userId, sessionId: this.sessionId, useContext: true, useMemory: false, debug: true, contextParameters: this.contextParametersPayload() }, token)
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

  protected addContextParameter(): void {
    this.contextParameters.update((items) => [...items, { key: '', value: '' }]);
  }

  protected removeContextParameter(index: number): void {
    this.contextParameters.update((items) => items.filter((_, i) => i !== index));
  }

  protected updateContextParameter(index: number, field: keyof ContextParameterRow, value: string): void {
    this.contextParameters.update((items) => items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  /** Rows without a key are omitted. The payload is used for ingestion and retrieval. */
  private contextParametersPayload(): ContextParameters {
    return Object.fromEntries(this.contextParameters().filter((item) => item.key.trim()).map((item) => [item.key.trim(), item.value.trim()]));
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
