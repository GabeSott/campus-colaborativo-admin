import { Routes } from '@angular/router';

export const OCCURRENCES_MOCK_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./occurrences-mock.component').then(module => module.OccurrencesMockComponent)
  }
];
