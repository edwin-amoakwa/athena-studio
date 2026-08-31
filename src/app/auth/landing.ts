import { UserSession } from '../services/athena-api.service';

export const LOGIN_ROUTE = '/auth/login';

/** Where a signed-in user belongs, by role. */
export function landingUrl(role: UserSession['role']): string {
  return role === 'ADMIN' ? '/admin' : '/workspace';
}
