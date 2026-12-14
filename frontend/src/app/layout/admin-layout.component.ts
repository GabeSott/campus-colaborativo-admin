import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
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
    <a class="skip-link" href="#main-content">Ir para o conteúdo principal</a>
    <mat-sidenav-container class="shell">
      <mat-sidenav #drawer class="sidenav" [mode]="compact() ? 'over' : 'side'" [opened]="!compact()" aria-label="Menu principal">
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false"><path d="M13 2 3 14h7l-1 8 12-12h-7l-1-8Z" /></svg>
          </div>
          <div><strong>Campus Participativo</strong><small>Administrativo</small></div>
        </div>
        <mat-nav-list aria-label="Navegação principal">
          @for (item of navigation; track item.path) {
            <a mat-list-item [routerLink]="item.path" routerLinkActive="active-link" ariaCurrentWhenActive="page" (click)="compact() && drawer.close()">
              <mat-icon matListItemIcon>{{ item.icon }}</mat-icon>
              <span matListItemTitle>{{ item.label }}</span>
            </a>
          }
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content>
        <mat-toolbar class="toolbar">
          <button mat-icon-button type="button" class="menu-button" (click)="drawer.toggle()" [attr.aria-expanded]="drawer.opened" aria-label="Alternar menu principal">
            <mat-icon>menu</mat-icon>
          </button>
          <span class="spacer"></span>
          <span class="user-name">{{ auth.user()?.name }}</span>
          <button mat-icon-button type="button" (click)="auth.logout()" aria-label="Sair da conta"><mat-icon>logout</mat-icon></button>
        </mat-toolbar>
        <main id="main-content" tabindex="-1"><router-outlet /></main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`
    .shell { min-height: 100vh; }
    .sidenav { width: 260px; border-right: 1px solid var(--border); background: #fff; }
    .brand { height: 78px; display: flex; align-items: center; gap: 12px; padding: 16px; color: var(--brand-dark); }
    .brand-mark { flex: 0 0 42px; width: 42px; height: 42px; display: grid; place-items: center; border-radius: 12px; color: white; background: var(--brand); }
    .brand-mark svg { display: block; width: 24px; height: 24px; fill: currentColor; }
    .brand strong, .brand small { display: block; }
    .brand small { margin-top: 2px; color: var(--text-muted); }
    .toolbar { position: sticky; top: 0; z-index: 10; border-bottom: 1px solid var(--border); background: rgba(255, 255, 255, .95); }
    .spacer { flex: 1; }
    .user-name { font-size: .9rem; margin-right: 8px; }
    .active-link { background: var(--brand-soft); color: var(--brand-dark); font-weight: 700; }
    main { min-height: calc(100vh - 64px); }
    @media (min-width: 901px) { .menu-button { display: none; } }
    @media (max-width: 900px) { .sidenav { width: 230px; } .user-name { display: none; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly breakpointObserver = inject(BreakpointObserver);
  readonly compact = signal(this.breakpointObserver.isMatched('(max-width: 900px)'));
  readonly navigation = [
    { path: '/dashboard', label: 'Dashboards', icon: 'dashboard' },
    { path: '/usuarios', label: 'Usuários', icon: 'group' },
    { path: '/departamentos', label: 'Departamentos', icon: 'domain' },
    { path: '/locais', label: 'Locais', icon: 'place' },
    { path: '/situacoes', label: 'Situações', icon: 'warning' },
    { path: '/app-ocorrencias', label: 'App Ocorrências', icon: 'phone_android' },
    { path: '/auditoria', label: 'Auditoria', icon: 'history' }
  ];

  constructor() {
    this.breakpointObserver.observe('(max-width: 900px)').pipe(takeUntilDestroyed()).subscribe(({ matches }) => this.compact.set(matches));
  }
}
