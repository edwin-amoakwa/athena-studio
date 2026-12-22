import { afterRenderEffect, Component, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../services/auth.service';
import { AthenaApiService, ContextParameters, ExportFormat, IngestedDocument } from '../services/athena-api.service';
import { DocumentList } from '../shared/document-list';
import { answerFrom, ingestionNotice, messageFor } from '../shared/api-messages';
import { renderMarkdown } from '../shared/markdown';
import { downloadBlob, exportErrorMessage, fileNameFrom } from '../shared/download';

const DEFAULT_MODEL = 'qwen2.5:7b-instruct-q4_K_M';

type Message = { id: string; kind: 'question' | 'answer'; text: string; model?: string; sources?: string[]; failed?: boolean };
type ContextParameterRow = { key: string; value: string };

export type ChatSession = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
};

@Component({ selector: 'app-workspace', imports: [FormsModule, DocumentList], templateUrl: './workspace.html' })
export class Workspace implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(AthenaApiService);
  private readonly conversation = viewChild<ElementRef<HTMLElement>>('conversation');

  constructor() {
    // The conversation scrolls in its own box, so keep the newest message (or the
    // "Thinking…" indicator) in view whenever messages change or a reply starts loading.
    afterRenderEffect(() => {
      this.messages();
      this.loading();
      const el = this.conversation()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  protected readonly loading = signal(false);
  protected readonly notice = signal('');
  protected readonly isErrorNotice = signal(false);
  protected readonly messages = signal<Message[]>([]);
  protected readonly sessions = signal<ChatSession[]>([]);
  protected readonly activeSessionId = signal<string>('');
  protected readonly documents = signal<IngestedDocument[]>([]);
  protected readonly documentsLoading = signal(false);
  protected readonly documentsError = signal('');
  /** Source of the document being deleted, '' when none. */
  protected readonly deletingDocument = signal('');
  protected readonly exportFormats: { format: ExportFormat; label: string }[] = [
    { format: 'docx', label: 'Word' },
    { format: 'pdf', label: 'PDF' },
    { format: 'xlsx', label: 'Excel' },
  ];
  protected readonly exporting = signal<{ id: string; format: ExportFormat } | null>(null);
  protected readonly exportFailure = signal<{ id: string; text: string } | null>(null);
  protected readonly contextParameters = signal<ContextParameterRow[]>([{ key: '', value: '' }]);
  protected readonly availableModels = signal<string[]>([
    'qwen2.5:1.5b',
    'qwen2.5:7b-instruct-q4_K_M',
    'llama3.1:8b-instruct-q4_K_M',
  ]);
  /** Pre-selected model; matches ModelWarmService.DEFAULT_MODEL on the backend. */
  protected selectedModel = DEFAULT_MODEL;
  protected sourceUrl = '';
  protected question = '';
  protected selectedFile: File | null = null;

  private readonly userId = crypto.randomUUID();

  ngOnInit(): void {
    this.loadSessionsFromStorage();

    const token = this.auth.getToken();
    const appId = this.auth.session()?.applicationId || this.auth.session()?.username;

    if (token) {
      this.api.listSessions(token, appId).subscribe({
        next: (apiSessions) => {
          if (apiSessions && apiSessions.length > 0) {
            const list: ChatSession[] = apiSessions.map((s) => ({
              id: s.id,
              title: s.title,
              createdAt: s.createdAt,
              updatedAt: s.updatedAt,
              messages: (s.messages || []).map((m) => ({
                id: m.id,
                kind: m.kind,
                text: m.text,
                model: m.model,
              })),
            }));
            this.sessions.set(list);
            this.activeSessionId.set(list[0].id);
            this.messages.set(list[0].messages || []);
            this.saveSessionsToStorage(list);
          }
        },
        error: () => {
          // Fall back to local storage if API is offline
        },
      });

      this.loadDocuments();

      this.api.listModels(token).subscribe({
        next: (models) => {
          if (models && models.length > 0) {
            this.availableModels.set(models);
            if (!models.includes(this.selectedModel)) {
              this.selectedModel = models[0];
            }
          }
        },
        error: () => {
          // Fall back to default model list if endpoint fails or offline
        },
      });
    }
  }

  protected createNewSession(): void {
    const newId = crypto.randomUUID();
    const newSession: ChatSession = {
      id: newId,
      title: 'New Chat',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
    const updated = [newSession, ...this.sessions()];
    this.activeSessionId.set(newId);
    this.messages.set([]);
    this.saveSessionsToStorage(updated);
  }

  protected selectSession(id: string): void {
    const target = this.sessions().find((s) => s.id === id);
    if (target) {
      this.activeSessionId.set(id);
      this.messages.set(target.messages || []);
    }
  }

  protected deleteSession(id: string, event: Event): void {
    event.stopPropagation();
    const token = this.auth.getToken();
    const appId = this.auth.session()?.applicationId || this.auth.session()?.username;

    if (token) {
      this.api.deleteSession(id, token, appId).subscribe({ error: () => {} });
    }

    const updated = this.sessions().filter((s) => s.id !== id);
    if (this.activeSessionId() === id) {
      if (updated.length > 0) {
        this.activeSessionId.set(updated[0].id);
        this.messages.set(updated[0].messages || []);
        this.saveSessionsToStorage(updated);
      } else {
        this.saveSessionsToStorage([]);
        this.createNewSession();
      }
    } else {
      this.saveSessionsToStorage(updated);
    }
  }

  protected loadDocuments(): void {
    const token = this.auth.getToken();
    if (!token) return;
    this.documentsLoading.set(true);
    this.documentsError.set('');
    this.api.listDocuments(token).subscribe({
      next: (docs) => {
        this.documents.set(docs ?? []);
        this.documentsLoading.set(false);
      },
      error: (error) => {
        this.documentsLoading.set(false);
        this.documentsError.set(messageFor(error, 'Unable to load documents.'));
      },
    });
  }

  protected deleteDocument(doc: IngestedDocument): void {
    const token = this.auth.getToken();
    if (!token || this.deletingDocument()) return;
    this.deletingDocument.set(doc.source);
    this.notice.set('');
    this.api.deleteDocument(doc.source, token).subscribe({
      next: (result) => {
        this.deletingDocument.set('');
        this.isErrorNotice.set(false);
        this.notice.set(`Deleted ${doc.source === 'json' ? 'JSON records' : doc.source} (${result.chunksRemoved} chunks removed).`);
        this.loadDocuments();
      },
      error: (error) => {
        this.deletingDocument.set('');
        this.isErrorNotice.set(true);
        this.notice.set(messageFor(error, 'Unable to delete the document.'));
        this.loadDocuments(); // the list may be stale (e.g. 404: already deleted elsewhere)
      },
    });
  }

  protected exportAnswer(message: Message, format: ExportFormat): void {
    const token = this.auth.getToken();
    if (!token || this.exporting()) return;
    this.exporting.set({ id: message.id, format });
    this.exportFailure.set(null);
    this.api.exportAnswer({ format, content: message.text }, token).subscribe({
      next: (response) => {
        this.exporting.set(null);
        if (response.body) downloadBlob(response.body, fileNameFrom(response.headers.get('Content-Disposition'), format));
      },
      error: async (error) => {
        this.exporting.set(null);
        this.exportFailure.set({ id: message.id, text: await exportErrorMessage(error) });
      },
    });
  }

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
        if (response.status === 'success') this.loadDocuments();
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
        if (response.status === 'success') this.loadDocuments();
      },
      error: (error) => this.failNotice(error, 'Unable to ingest that URL. Verify it is publicly accessible and try again.'),
    });
  }

  protected ask(): void {
    const token = this.auth.getToken();
    const question = this.question.trim();
    if (!token || !question) return;

    if (!this.activeSessionId()) {
      this.createNewSession();
    }

    const currentSessionId = this.activeSessionId();
    const currentModel = this.selectedModel;
    const appId = this.auth.session()?.applicationId || this.auth.session()?.username;
    const existingMessages = this.messages();

    const historyPayload = existingMessages.map((m) => ({
      role: m.kind === 'question' ? 'user' : 'assistant',
      content: m.text,
    }));

    const questionMessage: Message = { id: crypto.randomUUID(), kind: 'question', text: question };
    const updatedMessages = [...existingMessages, questionMessage];
    this.messages.set(updatedMessages);
    this.question = '';
    this.loading.set(true);
    this.notice.set('');

    this.updateActiveSessionMessages(currentSessionId, updatedMessages, question);

    this.api
      .ask(
        {
          question,
          userId: this.userId,
          sessionId: currentSessionId,
          useContext: true,
          useMemory: false,
          debug: true,
          model: currentModel,
          applicationId: appId,
          contextParameters: this.contextParametersPayload(),
          chatHistory: historyPayload,
        },
        token
      )
      .subscribe({
        next: (response) => {
          this.loading.set(false);
          const usedModel = response.model || currentModel;
          const answerMessage: Message = {
            id: crypto.randomUUID(),
            kind: 'answer',
            text: answerFrom(response),
            model: usedModel,
            sources: Array.isArray(response.sources) ? response.sources : [],
          };
          const finalMessages = [...this.messages(), answerMessage];
          this.messages.set(finalMessages);
          this.updateActiveSessionMessages(currentSessionId, finalMessages);
        },
        error: (error) => {
          this.loading.set(false);
          const errorMessage: Message = {
            id: crypto.randomUUID(),
            kind: 'answer',
            text: messageFor(error, 'I could not retrieve an answer right now. Please try again.'),
            model: currentModel,
            failed: true,
          };
          const finalMessages = [...this.messages(), errorMessage];
          this.messages.set(finalMessages);
          this.updateActiveSessionMessages(currentSessionId, finalMessages);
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

  /** Formats text by converting asterisk-wrapped words (*word* or **word**) into bold HTML elements safely. */
  protected formatMessageText(text: string): string {
    return renderMarkdown(text);
  }

  private updateActiveSessionMessages(sessionId: string, newMessages: Message[], firstQuestion?: string): void {
    const list = this.sessions().map((s) => {
      if (s.id === sessionId) {
        let title = s.title;
        if (firstQuestion && (title === 'New Chat' || !title)) {
          title = firstQuestion.length > 28 ? firstQuestion.slice(0, 28) + '…' : firstQuestion;
        }
        return { ...s, title, messages: newMessages, updatedAt: Date.now() };
      }
      return s;
    });
    this.saveSessionsToStorage(list);
  }

  private storageKey(): string {
    const appId = this.auth.session()?.applicationId || this.auth.session()?.username || 'default';
    return `athena_studio_sessions_${appId}`;
  }

  private loadSessionsFromStorage(): void {
    try {
      const raw = localStorage.getItem(this.storageKey());
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const list = parsed as ChatSession[];
          this.sessions.set(list);
          this.activeSessionId.set(list[0].id);
          this.messages.set(list[0].messages || []);
          return;
        }
      }
    } catch {
      // Degrade silently
    }
    this.createNewSession();
  }

  private saveSessionsToStorage(list: ChatSession[]): void {
    this.sessions.set(list);
    try {
      localStorage.setItem(this.storageKey(), JSON.stringify(list));
    } catch {
      // Degrade silently
    }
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
