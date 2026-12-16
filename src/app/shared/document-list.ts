import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { IngestedDocument } from '../services/athena-api.service';

/**
 * The documents an organization has ingested: name, type, chunk count and when it was added.
 * With [deletable], each row gets a Delete button; after the user confirms, (remove) emits the
 * document and the parent performs the deletion (it knows which endpoint and token to use).
 */
@Component({
  selector: 'app-document-list',
  imports: [DatePipe],
  template: `
    @if (loading()) {
      <p class="doc-empty">Loading documents…</p>
    } @else if (error()) {
      <p class="doc-empty doc-error">{{ error() }}</p>
    } @else if (!documents().length) {
      <p class="doc-empty">No documents ingested yet.</p>
    } @else {
      <ul class="doc-list">
        @for (doc of documents(); track doc.source) {
          <li class="doc-item" [class.doc-busy]="deleting() === doc.source" [title]="doc.source">
            <span class="doc-format">{{ label(doc) }}</span>
            <span class="doc-main">
              @if (isUrl(doc.source)) {
                <a class="doc-name" [href]="doc.source" target="_blank" rel="noopener">{{ doc.source }}</a>
              } @else {
                <span class="doc-name">{{ displayName(doc) }}</span>
              }
              <span class="doc-meta">
                {{ doc.chunks }} {{ doc.chunks === 1 ? 'chunk' : 'chunks' }}
                @if (doc.ingestedAt) { · {{ doc.ingestedAt | date: 'd MMM y, HH:mm' }} }
              </span>
            </span>
            @if (deletable()) {
              <button class="doc-delete" type="button"
                      [disabled]="!!deleting()"
                      [attr.aria-label]="'Delete ' + displayName(doc)"
                      (click)="confirmRemove(doc)">
                {{ deleting() === doc.source ? 'Deleting…' : 'Delete' }}
              </button>
            }
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .doc-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; max-height: 260px; overflow-y: auto; }
    .doc-item { display: flex; align-items: center; gap: 9px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: #fff; font-size: 13px; min-width: 0; }
    .doc-busy { opacity: .55; }
    .doc-format { flex: none; min-width: 38px; padding: 3px 6px; border-radius: 5px; background: var(--pale); color: var(--accent); font-size: 10px; font-weight: 800; letter-spacing: .05em; text-align: center; text-transform: uppercase; }
    .doc-main { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    /* Up to two lines, breaking anywhere (long file names and URLs have no spaces); full name on hover. */
    .doc-name { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; color: var(--ink); font-weight: 700; line-height: 1.3; text-decoration: none; }
    a.doc-name:hover { color: var(--accent); text-decoration: underline; }
    .doc-meta { color: var(--muted); font-size: 11px; }
    .doc-delete { flex: none; margin-left: auto; padding: 4px 9px; border: 1px solid #e3b5b5; border-radius: 6px; background: #fff; color: #a33; font-size: 11px; font-weight: 700; cursor: pointer; }
    .doc-delete:hover:not(:disabled) { background: #fbeaea; }
    .doc-delete:disabled { cursor: default; opacity: .6; }
    .doc-empty { margin: 0; color: var(--muted); font-size: 13px; }
    .doc-error { color: #a33; }
  `,
})
export class DocumentList {
  readonly documents = input<IngestedDocument[]>([]);
  readonly loading = input(false);
  readonly error = input('');
  /** Show a Delete button on each row. */
  readonly deletable = input(false);
  /** Source of the document currently being deleted, if any; disables all Delete buttons meanwhile. */
  readonly deleting = input('');
  /** Emitted after the user confirms deleting a document. */
  readonly remove = output<IngestedDocument>();

  protected isUrl(source: string): boolean {
    return /^https?:\/\//i.test(source);
  }

  protected label(doc: IngestedDocument): string {
    return doc.format || (this.isUrl(doc.source) ? 'web' : doc.source.split('.').pop() || 'doc');
  }

  protected displayName(doc: IngestedDocument): string {
    return doc.source === 'json' ? 'JSON records' : doc.source;
  }

  protected confirmRemove(doc: IngestedDocument): void {
    const chunks = `${doc.chunks} ${doc.chunks === 1 ? 'chunk' : 'chunks'}`;
    const message = `Delete "${this.displayName(doc)}"?\n\n`
      + `Its ${chunks} will be removed and Athena will no longer use it to answer questions. This cannot be undone.`;
    if (confirm(message)) this.remove.emit(doc);
  }
}
