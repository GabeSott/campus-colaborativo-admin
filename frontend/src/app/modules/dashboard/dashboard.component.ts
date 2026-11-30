import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, signal } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { forkJoin, finalize, Subscription, timer } from 'rxjs';
import { DashboardData, MetabaseConfig, MetabaseToken } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';

type Status = 'OPEN' | 'RESOLVED';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [MatButtonToggleModule, MatCardModule, MatIconModule, MatProgressSpinnerModule, MatTableModule],
  template: `
    <div class="page">
      <header class="page-header">
        <div><h1>Dashboards</h1><p class="muted">Indicadores de desperdício de energia para apoio à tomada de decisão.</p></div>
        <mat-button-toggle-group [value]="status()" (change)="changeStatus($event.value)" aria-label="Filtro de status dos indicadores e das ocorrências recentes">
          <mat-button-toggle value="OPEN">Não resolvidas</mat-button-toggle>
          <mat-button-toggle value="RESOLVED">Resolvidas</mat-button-toggle>
        </mat-button-toggle-group>
      </header>

      @if (loading()) {
        <div class="loading"><mat-spinner diameter="44" /></div>
      } @else {
        @if (embedToken()) {
          <mat-card class="metabase-card">
            <metabase-dashboard [attr.token]="embedToken()" with-title="false" with-downloads="false" />
          </mat-card>
        } @else {
          <mat-card class="configuration-card">
            <mat-icon>insights</mat-icon>
            <div><h2>Metabase pronto para configuração</h2>
              <p>Configure o dashboard e o segredo de incorporação do Metabase. As views analíticas já estão disponíveis no PostgreSQL.</p>
            </div>
          </mat-card>
        }

        @if (data(); as dashboard) {
          <section class="metrics" aria-label="Resumo dos dados disponíveis">
            <mat-card><span>Ocorrências recentes</span><strong>{{ dashboard.recentOccurrences.length }}</strong></mat-card>
            <mat-card><span>Tipos com registros</span><strong>{{ dashboard.bySituation.length }}</strong></mat-card>
            <mat-card><span>Locais com registros</span><strong>{{ dashboard.byLocation.length }}</strong></mat-card>
          </section>
          <mat-card class="table-card">
            <div class="card-heading"><h2>Ocorrências recentes</h2><span class="muted">Dados da API analítica</span></div>
            @if (dashboard.recentOccurrences.length === 0) {
              <div class="empty"><mat-icon>check_circle</mat-icon><p>Não há ocorrências nesta situação.</p></div>
            } @else {
              <div class="table-scroll">
                <table mat-table [dataSource]="dashboard.recentOccurrences">
                  <ng-container matColumnDef="situation"><th mat-header-cell *matHeaderCellDef>Situação</th><td mat-cell *matCellDef="let row">{{ row.situation }}</td></ng-container>
                  <ng-container matColumnDef="location"><th mat-header-cell *matHeaderCellDef>Local</th><td mat-cell *matCellDef="let row">{{ row.location }} ({{ row.department }})</td></ng-container>
                  <ng-container matColumnDef="reportedAt"><th mat-header-cell *matHeaderCellDef>Registro</th><td mat-cell *matCellDef="let row">{{ formatDate(row.reportedAt) }}</td></ng-container>
                  <ng-container matColumnDef="interactions"><th mat-header-cell *matHeaderCellDef>Interações</th><td mat-cell *matCellDef="let row">{{ row.totalInteractions }}</td></ng-container>
                  <ng-container matColumnDef="resolvedAt"><th mat-header-cell *matHeaderCellDef>Resolução</th><td mat-cell *matCellDef="let row">{{ formatDate(row.resolvedAt) }}</td></ng-container>
                  <tr mat-header-row *matHeaderRowDef="displayedColumns()"></tr>
                  <tr mat-row *matRowDef="let row; columns: displayedColumns()"></tr>
                </table>
              </div>
            }
          </mat-card>
        }
      }
    </div>
  `,
  styles: [`
    .loading { min-height: 50vh; display: grid; place-content: center; }
    .metabase-card { overflow: hidden; margin-bottom: 20px; }
    metabase-dashboard { display: block; width: 100%; min-height: min(72vh, 820px); }
    .configuration-card { display: flex; gap: 18px; align-items: flex-start; padding: 24px; margin-bottom: 20px; border: 1px dashed #9bbba5; background: #f7fcf8; }
    .configuration-card > mat-icon { color: var(--brand); font-size: 36px; width: 36px; height: 36px; }
    .configuration-card h2, .configuration-card p { margin: 0 0 8px; }
    .metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 20px; }
    .metrics mat-card { padding: 20px; }
    .metrics span, .metrics strong { display: block; }
    .metrics strong { font-size: 2rem; margin-top: 8px; color: var(--brand-dark); }
    .table-card { overflow: hidden; }
    .card-heading { padding: 20px; border-bottom: 1px solid var(--border); }
    .card-heading h2 { margin: 0 0 4px; }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; }
    .empty { min-height: 180px; display: grid; place-content: center; justify-items: center; color: #617067; }
    .empty mat-icon { color: var(--brand); }
    code { overflow-wrap: anywhere; }
    @media (max-width: 760px) { .metrics { grid-template-columns: 1fr; } mat-button-toggle-group { width: 100%; } mat-button-toggle { flex: 1; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class DashboardComponent {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  private refresh?: Subscription;
  readonly status = signal<Status>('OPEN');
  readonly loading = signal(true);
  readonly data = signal<DashboardData | null>(null);
  readonly embedToken = signal<string | null>(null);
  readonly displayedColumns = signal(['situation', 'location', 'reportedAt', 'interactions']);

  constructor() {
    this.load();
    this.destroyRef.onDestroy(() => this.refresh?.unsubscribe());
  }

  changeStatus(status: Status): void {
    this.status.set(status);
    this.displayedColumns.set(status === 'RESOLVED'
      ? ['situation', 'location', 'reportedAt', 'interactions', 'resolvedAt']
      : ['situation', 'location', 'reportedAt', 'interactions']);
    this.load();
  }

  formatDate(value?: string): string {
    return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
  }

  private load(): void {
    this.loading.set(true);
    const dataRequest = this.http.get<DashboardData>(this.api.url(`analytics/dashboard?status=${this.status()}&limit=20`));
    const configRequest = this.http.get<MetabaseConfig>(this.api.url('analytics/metabase/config'));
    forkJoin({ data: dataRequest, config: configRequest }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: result => {
        this.data.set(result.data);
        if (result.config.enabled && result.config.url && result.config.dashboardId && this.isMetabaseUrl(result.config.url)) {
          this.loadEmbed(result.config.url);
        }
      }
    });
  }

  private loadEmbed(url: string): void {
    (window as Window & { metabaseConfig?: object }).metabaseConfig = {
      isGuest: true,
      instanceUrl: url,
      locale: 'pt-BR'
    };
    if (!document.querySelector('script[data-metabase-embed]')) {
      const script = document.createElement('script');
      script.src = `${url}/app/embed.js`;
      script.defer = true;
      script.dataset['metabaseEmbed'] = 'true';
      document.head.appendChild(script);
    }
    if (!this.refresh) {
      this.refresh = timer(8 * 60 * 1000, 8 * 60 * 1000).subscribe(() => this.refreshEmbedToken());
    }
    this.refreshEmbedToken();
  }

  private refreshEmbedToken(): void {
    const selectedStatus = this.status();
    this.http.post<MetabaseToken>(this.api.url(`analytics/metabase/token?status=${selectedStatus}`), {}).subscribe({
      next: result => {
        if (this.status() === selectedStatus) this.embedToken.set(result.jwt);
      },
      error: () => {
        if (this.status() === selectedStatus) this.embedToken.set(null);
      }
    });
  }

  private isMetabaseUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return url.origin === value && (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost'));
    } catch { return false; }
  }
}
