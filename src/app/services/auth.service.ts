import { Injectable, signal, computed } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AthenaApiService, UserSession } from './athena-api.service';

export type { UserSession } from './athena-api.service';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  readonly session = signal<UserSession | null>(null);
  readonly isAuthenticated = computed(() => this.session() !== null);
  readonly isAdmin = computed(() => this.session()?.role === 'ADMIN');
  readonly isOrg = computed(() => this.session()?.role === 'ORGANIZATION');

  constructor(private api: AthenaApiService, private router: Router) {
    this.loadSession();
  }

  login(username: string, password: string): Observable<UserSession> {
    return this.api.login({ username, password })
      .pipe(
        tap(session => {
          this.session.set(session);
          sessionStorage.setItem('athena_session', JSON.stringify(session));
        })
      );
  }

  logout() {
    this.session.set(null);
    sessionStorage.removeItem('athena_session');
  }

  private loadSession() {
    const data = sessionStorage.getItem('athena_session');
    if (data) {
      try {
        this.session.set(JSON.parse(data));
      } catch {
        sessionStorage.removeItem('athena_session');
      }
    }
  }

  getToken(): string | null {
    return this.session()?.token || null;
  }
}
