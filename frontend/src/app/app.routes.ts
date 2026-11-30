import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';
import { AdminLayoutComponent } from './layout/admin-layout.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./modules/auth/login.component').then(module => module.LoginComponent)
  },
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', loadChildren: () => import('./modules/dashboard/dashboard.routes').then(module => module.DASHBOARD_ROUTES) },
      { path: 'usuarios', loadChildren: () => import('./modules/users/users.routes').then(module => module.USERS_ROUTES) },
      { path: 'departamentos', loadChildren: () => import('./modules/departments/departments.routes').then(module => module.DEPARTMENTS_ROUTES) },
      { path: 'locais', loadChildren: () => import('./modules/locations/locations.routes').then(module => module.LOCATIONS_ROUTES) },
      { path: 'situacoes', loadChildren: () => import('./modules/situations/situations.routes').then(module => module.SITUATIONS_ROUTES) },
      { path: 'app-ocorrencias', loadChildren: () => import('./modules/occurrences-mock/occurrences-mock.routes').then(module => module.OCCURRENCES_MOCK_ROUTES) },
      { path: 'auditoria', loadChildren: () => import('./modules/audit/audit.routes').then(module => module.AUDIT_ROUTES) },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' }
    ]
  },
  { path: '**', redirectTo: '' }
];
