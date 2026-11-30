import { Routes } from '@angular/router';
import { CrudPageComponent } from '../../shared/crud/crud-page.component';
export const USERS_ROUTES: Routes = [{ path: '', component: CrudPageComponent, data: { resource: 'users' } }];
