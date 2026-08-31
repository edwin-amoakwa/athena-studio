import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { messageFor } from '../shared/api-messages';
import { landingUrl } from './landing';

@Component({ selector: 'app-login', imports: [FormsModule], templateUrl: './login.html' })
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected credentials = { username: '', password: '' };

  protected signIn(): void {
    this.error.set('');
    this.loading.set(true);
    this.auth.login(this.credentials.username.trim(), this.credentials.password).subscribe({
      next: (session) => {
        this.loading.set(false);
        this.router.navigateByUrl(landingUrl(session.role));
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(messageFor(error, 'Unable to sign in. Check your credentials and try again.'));
      },
    });
  }
}
