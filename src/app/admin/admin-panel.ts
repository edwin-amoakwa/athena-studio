import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../services/auth.service';
import { AthenaApiService, CreateOrganizationInput, IngestedDocument, Organization } from '../services/athena-api.service';
import { DocumentList } from '../shared/document-list';
import { applicationIdFrom, messageFor } from '../shared/api-messages';

@Component({ selector: 'app-admin-panel', imports: [DatePipe, FormsModule, DocumentList], templateUrl: './admin-panel.html' })
export class AdminPanel implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly api = inject(AthenaApiService);

  protected readonly loading = signal(false);
  protected readonly notice = signal('');
  protected readonly isErrorNotice = signal(false);
  protected readonly organizations = signal<Organization[]>([]);
  /** applicationId of the organization whose documents are shown, if any. */
  protected readonly openDocsFor = signal<string>('');
  protected readonly orgDocuments = signal<IngestedDocument[]>([]);
  protected readonly orgDocumentsLoading = signal(false);
  protected readonly orgDocumentsError = signal('');
  /** Source of the document being deleted, '' when none. */
  protected readonly deletingDocument = signal('');
  protected organization: CreateOrganizationInput = { organizationName: '', username: '', password: '' };

  ngOnInit(): void {
    this.loadOrganizations();
  }

  protected createOrganization(): void {
    const token = this.auth.getToken();
    if (!token) return;
    this.loading.set(true);
    this.notice.set('');
    this.isErrorNotice.set(false);
    this.api.createOrganization(this.organization, token).subscribe({
      next: (response) => {
        this.loading.set(false);
        const id = applicationIdFrom(response);
        this.notice.set(`Organization created successfully.${id ? ` Application ID: ${id}` : ''}`);
        this.organization = { organizationName: '', username: '', password: '' };
        this.loadOrganizations();
      },
      error: (error) => this.failNotice(error, 'Unable to create the organization.'),
    });
  }

  protected loadOrganizations(): void {
    const token = this.auth.getToken();
    if (!token) return;
    this.loading.set(true);
    this.api.listOrganizations(token).subscribe({
      next: (organizations) => {
        this.organizations.set(organizations);
        this.loading.set(false);
      },
      error: (error) => this.failNotice(error, 'Unable to load organizations.'),
    });
  }

  protected toggleDocuments(applicationId: string): void {
    if (this.openDocsFor() === applicationId) {
      this.openDocsFor.set('');
      return;
    }
    this.openDocsFor.set(applicationId);
    this.orgDocuments.set([]);
    this.loadOrgDocuments(applicationId);
  }

  protected deleteOrgDocument(doc: IngestedDocument): void {
    const token = this.auth.getToken();
    const applicationId = this.openDocsFor();
    if (!token || !applicationId || this.deletingDocument()) return;
    this.deletingDocument.set(doc.source);
    this.notice.set('');
    this.api.deleteOrganizationDocument(applicationId, doc.source, token).subscribe({
      next: (result) => {
        this.deletingDocument.set('');
        this.isErrorNotice.set(false);
        this.notice.set(`Deleted ${doc.source === 'json' ? 'JSON records' : doc.source} (${result.chunksRemoved} chunks removed).`);
        this.loadOrgDocuments(applicationId);
      },
      error: (error) => {
        this.deletingDocument.set('');
        this.failNotice(error, 'Unable to delete the document.');
        this.loadOrgDocuments(applicationId);
      },
    });
  }

  private loadOrgDocuments(applicationId: string): void {
    const token = this.auth.getToken();
    if (!token) return;
    this.orgDocumentsError.set('');
    this.orgDocumentsLoading.set(true);
    this.api.listOrganizationDocuments(applicationId, token).subscribe({
      next: (docs) => {
        if (this.openDocsFor() !== applicationId) return; // another row was opened meanwhile
        this.orgDocuments.set(docs ?? []);
        this.orgDocumentsLoading.set(false);
      },
      error: (error) => {
        if (this.openDocsFor() !== applicationId) return;
        this.orgDocumentsLoading.set(false);
        this.orgDocumentsError.set(messageFor(error, 'Unable to load documents.'));
      },
    });
  }

  private failNotice(error: unknown, fallback: string): void {
    this.loading.set(false);
    this.isErrorNotice.set(true);
    this.notice.set(messageFor(error, fallback));
  }
}
