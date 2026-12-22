import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpResponse } from '@angular/common/http';
import { Observable, map } from 'rxjs';

const PRODUCTION_API_URL = 'https://api.athena.statelyhub.com/api';
const LOCAL_API_URL = 'http://localhost:8080/api';

// Use the local Payara API only when the app itself is served from this machine
// (ng serve). Any deployed build talks to the production API, so a local URL can
// never leak into production again.
const isLocalHost = typeof window !== 'undefined'
  && ['localhost', '127.0.0.1'].includes(window.location.hostname);

export const ATHENA_API_URL = isLocalHost ? LOCAL_API_URL : PRODUCTION_API_URL;

export interface LoginInput { username: string; password: string; }
export interface UserSession {
  token: string;
  username: string;
  role: 'ADMIN' | 'ORGANIZATION';
  organizationName?: string;
  applicationId?: string;
}
export interface CreateOrganizationInput { organizationName: string; username: string; password: string; }
export interface Organization {
  id: number;
  name: string;
  applicationId: string;
  createdAt: string;
}
export interface IngestionResult {
  status: 'success' | 'error';
  source?: string;
  format?: string;
  chunks_stored?: number;
  message?: string;
}
/** One ingested document: the chunks Athena stored for one file name, URL or "json". */
export interface IngestedDocument {
  source: string;
  format?: string;
  chunks: number;
  ingestedAt?: string;
}
export type ExportFormat = 'docx' | 'xlsx' | 'pdf';
export interface ExportInput { format: ExportFormat; content: string; title?: string; }

export interface DocumentDeletion { status: string; source: string; chunksRemoved: number; }
export type ContextParameters = Record<string, string>;

export interface AskInput {
  question: string;
  userId: string;
  sessionId: string;
  useContext: boolean;
  useMemory: boolean;
  debug: boolean;
  model?: string;
  applicationId?: string;
  contextParameters?: ContextParameters;
  chatHistory?: Array<{ role: string; content: string }>;
}

export interface AskResponse {
  answer: string;
  model?: string;
  /** Names of the documents the answer drew on, best match first. */
  sources?: string[];
  documentScores?: unknown[];
  memoryScores?: unknown[];
}

export interface ApiChatSessionMessage {
  id: string;
  kind: 'question' | 'answer';
  text: string;
  model?: string;
  timestamp?: string;
}

export interface ApiChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ApiChatSessionMessage[];
}

@Injectable({ providedIn: 'root' })
export class AthenaApiService {
  constructor(private readonly http: HttpClient) { }

  login(input: LoginInput): Observable<UserSession> {
    return this.http.post<unknown>(`${ATHENA_API_URL}/auth/login`, input).pipe(map((response) => this.toSession(response, input.username)));
  }

  createOrganization(input: CreateOrganizationInput, token: string): Observable<unknown> {
    return this.http.post(`${ATHENA_API_URL}/admin/organizations`, input, { headers: this.authHeaders(token) });
  }

  listOrganizations(token: string): Observable<Organization[]> {
    return this.http.get<Organization[]>(`${ATHENA_API_URL}/admin/organizations`, { headers: this.authHeaders(token) });
  }

  listModels(token: string): Observable<string[]> {
    return this.http.get<string[]>(`${ATHENA_API_URL}/models`, { headers: this.authHeaders(token) });
  }

  listSessions(token: string, applicationId?: string): Observable<ApiChatSession[]> {
    const url = applicationId
      ? `${ATHENA_API_URL}/sessions?applicationId=${encodeURIComponent(applicationId)}`
      : `${ATHENA_API_URL}/sessions`;
    return this.http.get<ApiChatSession[]>(url, { headers: this.authHeaders(token) });
  }

  deleteSession(sessionId: string, token: string, applicationId?: string): Observable<unknown> {
    const url = applicationId
      ? `${ATHENA_API_URL}/sessions/${sessionId}?applicationId=${encodeURIComponent(applicationId)}`
      : `${ATHENA_API_URL}/sessions/${sessionId}`;
    return this.http.delete(url, { headers: this.authHeaders(token) });
  }

  /** Documents ingested by the signed-in organization. */
  listDocuments(token: string): Observable<IngestedDocument[]> {
    return this.http.get<IngestedDocument[]>(`${ATHENA_API_URL}/documents`, { headers: this.authHeaders(token) });
  }

  /** Admin: documents ingested by one organization. */
  listOrganizationDocuments(applicationId: string, token: string): Observable<IngestedDocument[]> {
    return this.http.get<IngestedDocument[]>(
      `${ATHENA_API_URL}/admin/organizations/${encodeURIComponent(applicationId)}/documents`,
      { headers: this.authHeaders(token) });
  }

  /** Removes one of the signed-in organization's documents (all of its chunks). */
  deleteDocument(source: string, token: string): Observable<DocumentDeletion> {
    return this.http.delete<DocumentDeletion>(`${ATHENA_API_URL}/documents`,
      { headers: this.authHeaders(token), params: { source } });
  }

  /** Admin: removes one document from an organization. */
  deleteOrganizationDocument(applicationId: string, source: string, token: string): Observable<DocumentDeletion> {
    return this.http.delete<DocumentDeletion>(
      `${ATHENA_API_URL}/admin/organizations/${encodeURIComponent(applicationId)}/documents`,
      { headers: this.authHeaders(token), params: { source } });
  }

  ingestFile(file: File, contextParameters: ContextParameters, token: string): Observable<IngestionResult> {
    const body = new FormData();
    body.append('file', file, file.name);
    body.append('contextParameters', JSON.stringify(contextParameters));
    return this.http.post<IngestionResult>(`${ATHENA_API_URL}/documents/ingest`, body, { headers: this.authHeaders(token) });
  }

  ingestUrl(url: string, contextParameters: ContextParameters, token: string): Observable<IngestionResult> {
    return this.http.post<IngestionResult>(`${ATHENA_API_URL}/documents/ingest-url`, { url, contextParameters }, { headers: this.authHeaders(token) });
  }

  ask(input: AskInput, token: string): Observable<AskResponse> {
    return this.http.post<AskResponse>(`${ATHENA_API_URL}/ask`, input, { headers: this.authHeaders(token) });
  }

  /** Turns an answer's Markdown into a Word, Excel or PDF file. */
  exportAnswer(input: ExportInput, token: string): Observable<HttpResponse<Blob>> {
    return this.http.post(`${ATHENA_API_URL}/export`, input,
      { headers: this.authHeaders(token), responseType: 'blob', observe: 'response' });
  }

  private authHeaders(token: string): HttpHeaders { return new HttpHeaders({ Authorization: `Bearer ${token}` }); }

  private toSession(response: unknown, fallbackUsername: string): UserSession {
    const payload = this.asRecord(response);
    const nested = this.asRecord(payload['data']);
    const source = Object.keys(nested).length ? nested : payload;
    const token = this.firstString(source, ['token', 'accessToken', 'jwt']);
    if (!token) throw new Error('The login response did not contain a JWT token.');

    const claims = this.jwtClaims(token);
    const rawRole = this.firstString(source, ['role', 'userRole']) || this.firstString(claims, ['role', 'roles', 'authorities']);
    return {
      token,
      username: this.firstString(source, ['username', 'userName']) || this.firstString(claims, ['sub', 'username']) || fallbackUsername,
      role: /ADMIN/i.test(rawRole) && !/ORGANIZATION/i.test(rawRole) ? 'ADMIN' : 'ORGANIZATION',
      organizationName: this.firstString(source, ['organizationName']) || this.firstString(claims, ['organizationName']),
      applicationId: this.firstString(source, ['applicationId']) || this.firstString(claims, ['applicationId']),
    };
  }

  private asRecord(value: unknown): Record<string, unknown> { return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}; }
  private firstString(source: Record<string, unknown>, keys: string[]): string {
    for (const key of keys) {
      const value = source[key];
      if (typeof value === 'string' && value.trim()) return value;
      if (Array.isArray(value)) return value.join(',');
    }
    return '';
  }
  private jwtClaims(token: string): Record<string, unknown> {
    try {
      const encoded = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
      return encoded ? this.asRecord(JSON.parse(atob(encoded))) : {};
    } catch { return {}; }
  }
}
