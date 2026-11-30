import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatListModule, MatSidenavModule, MatToolbarModule,
    RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <mat-sidenav-container class="shell">
      <mat-sidenav #drawer class="sidenav" mode="side" opened>
        <div class="brand">
          <div class="brand-mark"><mat-icon>bolt</mat-icon></div>
          <div><strong>Campus Participativo</strong><small>Administrativo</small></div>
        </div>
        <mat-nav-list>
          @for (item of navigation; track item.path) {
            <a mat-list-item [routerLink]="item.path" routerLinkActive="active-link">
              <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
              <span matListItemTitle>{{ item.label }}</span>
            </a>
          }
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content>
        <mat-toolbar class="toolbar">
          <button mat-icon-button class="menu-button" (click)="drawer.toggle()" aria-label="Alternar menu">
            <mat-icon>menu</mat-icon>
          </button>
          <span class="spacer"></span>
          <span class="user-name">{{ auth.user()?.name }}</span>
          <button mat-icon-button (click)="auth.logout()" aria-label="Sair"><mat-icon>logout</mat-icon></button>
        </mat-toolbar>
        <main><router-outlet /></main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .shell { min-height: 100vh; }
    .sidenav { width: 260px; border-right: 1px solid var(--border); }
    .brand { height: 78px; display: flex; align-items: center; gap: 12px; padding: 16px; color: var(--brand-dark); }
    .brand-mark { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 12px; color: white; background: var(--brand); }
    .brand strong, .brand small { display: block; }
    .brand small { margin-top: 2px; color: #617067; }
    .toolbar { position: sticky; top: 0; z-index: 10; border-bottom: 1px solid var(--border); background: rgba(255, 255, 255, .95); }
    .spacer { flex: 1; }
    .user-name { font-size: .9rem; margin-right: 8px; }
    .active-link { background: #dcefe3; color: var(--brand-dark); }
    main { min-height: calc(100vh - 64px); }
    @media (min-width: 901px) { .menu-button { display: none; } }
    @media (max-width: 900px) { .sidenav { width: 230px; } .user-name { display: none; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminLayoutComponent {
  readonly auth = inject(AuthService);
  readonly navigation = [
    { path: '/dashboard', label: 'Dashboards', icon: 'dashboard' },
    { path: '/usuarios', label: 'Usuários', icon: 'group' },
    { path: '/departamentos', label: 'Departamentos', icon: 'domain' },
    { path: '/locais', label: 'Locais', icon: 'place' },
    { path: '/situacoes', label: 'Situações', icon: 'warning' },
    { path: '/app-ocorrencias', label: 'App Ocorrências', icon: 'phone_android' },
    { path: '/auditoria', label: 'Auditoria', icon: 'history' }
  ];
}
