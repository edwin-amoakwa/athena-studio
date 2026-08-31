import { Routes } from '@angular/router';
import { authenticatedGuard, guestGuard, landingGuard, roleGuard } from './auth/auth.guards';

export const routes: Routes = [
  { path: 'auth/login', canActivate: [guestGuard], loadComponent: () => import('./auth/login').then((m) => m.Login) },
  { path: 'admin', canActivate: [authenticatedGuard, roleGuard('ADMIN')], loadComponent: () => import('./admin/admin-panel').then((m) => m.AdminPanel) },
  { path: 'workspace', canActivate: [authenticatedGuard, roleGuard('ORGANIZATION')], loadComponent: () => import('./workspace/workspace').then((m) => m.Workspace) },
  { path: '', pathMatch: 'full', canActivate: [landingGuard], children: [] },
  { path: '**', redirectTo: '' },
];
