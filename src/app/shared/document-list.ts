import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { IngestedDocument } from '../services/athena-api.service';

/** The documents an organization has ingested: name, type, chunk count and when it was added. */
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
          <li class="doc-item" [title]="doc.source">
            <span class="doc-format">{{ label(doc) }}</span>
            <span class="doc-main">
              @if (isUrl(doc.source)) {
                <a class="doc-name" [href]="doc.source" target="_blank" rel="noopener">{{ doc.source }}</a>
              } @else {
                <span class="doc-name">{{ doc.source === 'json' ? 'JSON records' : doc.source }}</span>
              }
              <span class="doc-meta">
                {{ doc.chunks }} {{ doc.chunks === 1 ? 'chunk' : 'chunks' }}
                @if (doc.ingestedAt) { · {{ doc.ingestedAt | date: 'd MMM y, HH:mm' }} }
              </span>
            </span>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: block; }
    .doc-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; max-height: 260px; overflow-y: auto; }
    .doc-item { display: flex; align-items: center; gap: 9px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 8px; background: #fff; font-size: 13px; min-width: 0; }
    .doc-format { flex: none; min-width: 38px; padding: 3px 6px; border-radius: 5px; background: var(--pale); color: var(--accent); font-size: 10px; font-weight: 800; letter-spacing: .05em; text-align: center; text-transform: uppercase; }
    .doc-main { display: flex; flex-direction: column; min-width: 0; }
    .doc-name { overflow: hidden; color: var(--ink); font-weight: 700; text-overflow: ellipsis; white-space: nowrap; text-decoration: none; }
    a.doc-name:hover { color: var(--accent); text-decoration: underline; }
    .doc-meta { color: var(--muted); font-size: 11px; }
    .doc-empty { margin: 0; color: var(--muted); font-size: 13px; }
    .doc-error { color: #a33; }
  `,
})
export class DocumentList {
  readonly documents = input<IngestedDocument[]>([]);
  readonly loading = input(false);
  readonly error = input('');

  protected isUrl(source: string): boolean {
    return /^https?:\/\//i.test(source);
  }

  protected label(doc: IngestedDocument): string {
    return doc.format || (this.isUrl(doc.source) ? 'web' : doc.source.split('.').pop() || 'doc');
  }
}
