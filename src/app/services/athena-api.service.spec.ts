import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AthenaApiService } from './athena-api.service';

describe('AthenaApiService', () => {
  let service: AthenaApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [AthenaApiService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AthenaApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('normalizes a login response and posts to the deployed API', () => {
    let sessionToken = '';
    service.login({ username: 'acme_admin', password: 'secret' }).subscribe((session) => {
      sessionToken = session.token;
      expect(session.role).toBe('ORGANIZATION');
    });

    const request = http.expectOne('https://api.athena.statelyhub.com/api/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ username: 'acme_admin', password: 'secret' });
    request.flush({ token: 'jwt-token', username: 'acme_admin', role: 'ORGANIZATION' });

    expect(sessionToken).toBe('jwt-token');
  });

  it('posts a secured question with the expected request body', () => {
    service.ask(
      { question: 'What are the listing requirements?', userId: 'user-1', sessionId: 'session-1', useContext: true, useMemory: false, debug: true },
      'jwt-token',
    ).subscribe();

    const request = http.expectOne('https://api.athena.statelyhub.com/api/ask');
    expect(request.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    expect(request.request.body.question).toBe('What are the listing requirements?');
    request.flush({ answer: 'Answer' });
  });

  it('retrieves the admin organization list with the JWT', () => {
    service.listOrganizations('admin-token').subscribe();

    const request = http.expectOne('https://api.athena.statelyhub.com/api/admin/organizations');
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Authorization')).toBe('Bearer admin-token');
    request.flush([]);
  });

  it('uploads a supported document as the multipart file field', () => {
    const file = new File(['listing requirements'], 'requirements.pdf', { type: 'application/pdf' });
    service.ingestFile(file, 'org-token').subscribe();

    const request = http.expectOne('https://api.athena.statelyhub.com/api/documents/ingest');
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.get('Authorization')).toBe('Bearer org-token');
    const uploaded = (request.request.body as FormData).get('file') as File;
    expect(uploaded.name).toBe('requirements.pdf');
    expect(uploaded.type).toBe('application/pdf');
    request.flush({ status: 'success', source: 'requirements.pdf', format: 'pdf', chunks_stored: 1 });
  });
});
