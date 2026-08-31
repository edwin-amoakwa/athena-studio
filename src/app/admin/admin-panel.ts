import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../services/auth.service';
import { AthenaApiService, CreateOrganizationInput, Organization } from '../services/athena-api.service';
import { applicationIdFrom, messageFor } from '../shared/api-messages';

@Component({ selector: 'app-admin-panel', imports: [DatePipe, FormsModule], templateUrl: './admin-panel.html' })
export class AdminPanel implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly api = inject(AthenaApiService);

  protected readonly loading = signal(false);
  protected readonly notice = signal('');
  protected readonly isErrorNotice = signal(false);
  protected readonly organizations = signal<Organization[]>([]);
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

  private failNotice(error: unknown, fallback: string): void {
    this.loading.set(false);
    this.isErrorNotice.set(true);
    this.notice.set(messageFor(error, fallback));
  }
}
