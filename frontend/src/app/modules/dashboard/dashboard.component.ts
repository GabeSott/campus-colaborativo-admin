import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { forkJoin, finalize } from 'rxjs';
import { DashboardData, PowerBiConfig } from '../../core/models/api.models';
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
        <mat-button-toggle-group [value]="status()" (change)="changeStatus($event.value)" aria-label="Estado das ocorrências">
          <mat-button-toggle value="OPEN">Não resolvidas</mat-button-toggle>
          <mat-button-toggle value="RESOLVED">Resolvidas</mat-button-toggle>
        </mat-button-toggle-group>
      </header>

      @if (loading()) {
        <div class="loading"><mat-spinner diameter="44" /></div>
      } @else {
        @if (embedUrl()) {
          <mat-card class="power-bi-card">
            <iframe [src]="embedUrl()" title="Dashboard do Power BI" allowfullscreen
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"></iframe>
          </mat-card>
        } @else {
          <mat-card class="configuration-card">
            <mat-icon>insights</mat-icon>
            <div><h2>Power BI pronto para configuração</h2>
              <p>Defina <code>POWER_BI_REPORT_ID</code> e <code>POWER_BI_EMBED_URL</code> para incorporar o relatório publicado. As views analíticas já estão disponíveis no PostgreSQL.</p>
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
            <div class="card-heading"><h2>Ocorrências recentes</h2><span class="muted">Consulta otimizada para conferência e Power BI</span></div>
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
    .power-bi-card { overflow: hidden; margin-bottom: 20px; }
    iframe { display: block; width: 100%; height: min(72vh, 820px); border: 0; }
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
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardComponent {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);
  private readonly sanitizer = inject(DomSanitizer);
  readonly status = signal<Status>('OPEN');
  readonly loading = signal(true);
  readonly data = signal<DashboardData | null>(null);
  readonly embedUrl = signal<SafeResourceUrl | null>(null);
  readonly displayedColumns = signal(['situation', 'location', 'reportedAt', 'interactions']);

  constructor() { this.load(); }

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
    const configRequest = this.http.get<PowerBiConfig>(this.api.url('analytics/power-bi/config'));
    forkJoin({ data: dataRequest, config: configRequest }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: result => {
        this.data.set(result.data);
        if (result.config.enabled && result.config.embedUrl && this.isPowerBiUrl(result.config.embedUrl)) {
          this.embedUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(result.config.embedUrl));
        }
      }
    });
  }

  private isPowerBiUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && (url.hostname === 'app.powerbi.com' || url.hostname.endsWith('.powerbi.com'));
    } catch { return false; }
  }
}
