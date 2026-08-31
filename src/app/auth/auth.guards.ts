import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { LOGIN_ROUTE, landingUrl } from './landing';

/** Signed-out users are sent to the login page. */
export const authenticatedGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() || inject(Router).parseUrl(LOGIN_ROUTE);
};

/** Keeps each role on its own page rather than showing it a view it cannot use. */
export const roleGuard = (role: 'ADMIN' | 'ORGANIZATION'): CanActivateFn => () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const session = auth.session();
  if (!session) return router.parseUrl(LOGIN_ROUTE);
  return session.role === role || router.parseUrl(landingUrl(session.role));
};

/** A signed-in user hitting the login page goes to their workspace instead. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const session = auth.session();
  return !session || inject(Router).parseUrl(landingUrl(session.role));
};

/** `/` resolves to the login page or the right workspace, depending on session state. */
export const landingGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const session = auth.session();
  return router.parseUrl(session ? landingUrl(session.role) : LOGIN_ROUTE);
};
