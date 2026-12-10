import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { forkJoin, finalize, Subscription, timer } from 'rxjs';
import { DashboardData, MetabaseConfig, MetabaseToken, Metric } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';

type Status = 'OPEN' | 'RESOLVED';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [MatButtonModule, MatButtonToggleModule, MatCardModule, MatIconModule, MatProgressSpinnerModule, MatTableModule],
  template: `
    <div class="page dashboard-page">
      <header class="dashboard-hero">
        <div class="hero-copy">
          <span class="eyebrow">Painel administrativo</span>
          <h1>Panorama de ocorrências</h1>
          <p>Explore os registros de desperdício no campus e acompanhe onde a atenção é mais necessária.</p>
        </div>
        <div class="status-filter">
          <span class="filter-label">Mostrar ocorrências</span>
          <mat-button-toggle-group [value]="status()" (change)="changeStatus($event.value)" aria-label="Filtrar indicadores, gráficos e registros por status">
            <mat-button-toggle value="OPEN">Em aberto</mat-button-toggle>
            <mat-button-toggle value="RESOLVED">Resolvidas</mat-button-toggle>
          </mat-button-toggle-group>
          <small>O filtro atualiza os indicadores, os gráficos e a lista.</small>
        </div>
      </header>

      @if (loading()) {
        <div class="loading" role="status"><mat-spinner diameter="44" /><span>Atualizando indicadores…</span></div>
      } @else if (loadError()) {
        <mat-card class="notice-card" role="alert">
          <mat-icon>error_outline</mat-icon>
          <div><h2>Não foi possível carregar o painel</h2><p>{{ loadError() }}</p></div>
          <button mat-stroked-button (click)="load()">Tentar novamente</button>
        </mat-card>
      } @else {
        @if (data(); as dashboard) {
          <section class="overview-section" aria-label="Resumo das ocorrências">
            <div class="section-heading">
              <div><span class="section-kicker">Visão rápida</span><h2>{{ status() === 'OPEN' ? 'Ocorrências em aberto' : 'Ocorrências resolvidas' }}</h2></div>
              <p>Dados do status selecionado, considerando todos os registros.</p>
            </div>
            <div class="metrics">
              <mat-card class="metric-card metric-primary">
                <mat-icon>fact_check</mat-icon><span>Total de ocorrências</span>
                <strong>{{ totalOccurrences() }}</strong><small>no status selecionado</small>
              </mat-card>
              <mat-card class="metric-card">
                <mat-icon>bolt</mat-icon><span>Situação mais frequente</span>
                <strong class="metric-name">{{ topSituation()?.label ?? 'Sem registros' }}</strong>
                <small>{{ topSituation()?.total ?? 0 }} ocorrências</small>
              </mat-card>
              <mat-card class="metric-card">
                <mat-icon>place</mat-icon><span>Local com mais registros</span>
                <strong class="metric-name">{{ topLocation()?.label ?? 'Sem registros' }}</strong>
                <small>{{ topLocation()?.total ?? 0 }} ocorrências</small>
              </mat-card>
              <mat-card class="metric-card">
                <mat-icon>schedule</mat-icon><span>Horário mais frequente</span>
                <strong>{{ peakHour()?.label ?? '—' }}</strong>
                <small>{{ peakHour()?.total ?? 0 }} ocorrências</small>
              </mat-card>
            </div>
          </section>

          <section class="analysis-section" aria-label="Gráficos analíticos">
            <div class="section-heading">
              <div><span class="section-kicker">Análise visual</span><h2>Explore os padrões</h2></div>
              <p>A aba de efetividade da resolução considera sempre os registros resolvidos.</p>
            </div>
            @if (embedToken()) {
              <mat-card class="metabase-card">
                <metabase-dashboard [attr.token]="embedToken()" with-title="false" with-downloads="false" />
              </mat-card>
            } @else if (metabaseConfigured() && !embedError()) {
              <mat-card class="notice-card" role="status"><mat-spinner diameter="28" /><p>Carregando gráficos…</p></mat-card>
            } @else {
              <mat-card class="notice-card" role="alert">
                <mat-icon>insights</mat-icon>
                <div><h3>{{ embedError() ? 'Gráficos indisponíveis' : 'Metabase não configurado' }}</h3>
                  <p>{{ embedError() || 'Configure o dashboard e o segredo de incorporação do Metabase para visualizar os gráficos.' }}</p>
                </div>
                @if (embedError()) { <button mat-stroked-button (click)="refreshEmbedToken()">Tentar novamente</button> }
              </mat-card>
            }
          </section>

          <mat-card class="table-card" aria-label="Ocorrências recentes">
            <div class="card-heading">
              <div><span class="section-kicker">Registros</span><h2>Ocorrências recentes</h2></div>
              <span class="table-count">Mostrando {{ dashboard.recentOccurrences.length }} registros (máximo de 20)</span>
            </div>
            @if (dashboard.recentOccurrences.length === 0) {
              <div class="empty"><mat-icon>check_circle</mat-icon><p>Não há ocorrências {{ status() === 'OPEN' ? 'em aberto' : 'resolvidas' }}.</p></div>
            } @else {
              <div class="table-scroll">
                <table mat-table [dataSource]="dashboard.recentOccurrences">
                  <ng-container matColumnDef="situation"><th mat-header-cell *matHeaderCellDef>Situação</th><td mat-cell *matCellDef="let row"><strong>{{ row.situation }}</strong><span class="cell-secondary">{{ row.category }}</span></td></ng-container>
                  <ng-container matColumnDef="location"><th mat-header-cell *matHeaderCellDef>Local</th><td mat-cell *matCellDef="let row"><strong>{{ row.location }}</strong><span class="cell-secondary">{{ row.department }}</span></td></ng-container>
                  <ng-container matColumnDef="reportedAt"><th mat-header-cell *matHeaderCellDef>Registro</th><td mat-cell *matCellDef="let row">{{ formatDate(row.reportedAt) }}<span class="cell-secondary">{{ shiftLabel(row.shift) }}</span></td></ng-container>
                  <ng-container matColumnDef="interactions"><th mat-header-cell *matHeaderCellDef>Interações</th><td mat-cell *matCellDef="let row"><span class="interaction-positive">{{ row.confirmations }} confirmações</span><span class="cell-secondary">{{ row.denials }} negativas</span></td></ng-container>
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
    .dashboard-page { display: grid; gap: 28px; padding-bottom: 48px; }
    .dashboard-hero { display: flex; align-items: center; justify-content: space-between; gap: 28px; padding: 30px 34px; border-radius: 20px; background: linear-gradient(120deg, #0d4827, #176b3a 65%, #2b8050); color: #fff; box-shadow: 0 12px 30px rgba(13, 72, 39, .16); }
    .hero-copy { max-width: 640px; }
    .eyebrow, .section-kicker { display: block; font-size: .72rem; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; }
    .eyebrow { color: #bce7c9; }
    .dashboard-hero h1 { margin: 8px 0; font-size: clamp(1.7rem, 3vw, 2.45rem); line-height: 1.12; }
    .dashboard-hero p { margin: 0; color: #e3f2e7; line-height: 1.5; }
    .status-filter { display: grid; gap: 8px; flex: 0 0 auto; padding: 16px; border: 1px solid rgba(255,255,255,.28); border-radius: 16px; background: rgba(255,255,255,.1); }
    .filter-label { font-size: .78rem; font-weight: 700; letter-spacing: .04em; }
    .status-filter small { max-width: 260px; color: #e3f2e7; line-height: 1.35; }
    .status-filter mat-button-toggle-group { background: #fff; border: 0; border-radius: 9px; }
    .status-filter mat-button-toggle { color: #164d2c; }
    .section-heading { display: flex; align-items: end; justify-content: space-between; gap: 14px; margin-bottom: 16px; }
    .section-kicker { color: #477d59; }
    .section-heading h2, .card-heading h2 { margin: 4px 0 0; font-size: 1.35rem; line-height: 1.2; }
    .section-heading p { margin: 0; max-width: 460px; color: #607267; font-size: .88rem; line-height: 1.45; text-align: right; }
    .metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
    .metric-card { display: grid; align-content: start; gap: 9px; min-height: 165px; padding: 20px; border: 1px solid #e1eae3; border-radius: 16px; box-shadow: 0 5px 16px rgba(21, 55, 32, .04); }
    .metric-card mat-icon { color: #28804a; }
    .metric-card span { color: #526558; font-size: .85rem; font-weight: 600; }
    .metric-card strong { color: #163d26; font-size: 2rem; line-height: 1.08; overflow-wrap: anywhere; }
    .metric-card .metric-name { font-size: clamp(1.05rem, 1.6vw, 1.4rem); }
    .metric-card small { color: #63736a; }
    .metric-primary { background: #eaf5ec; border-color: #cde4d2; }
    .metric-primary strong { font-size: 2.75rem; }
    .metabase-card { overflow: hidden; border: 1px solid #e1eae3; border-radius: 16px; }
    metabase-dashboard { display: block; width: 100%; min-height: min(72vh, 820px); }
    .notice-card { display: flex; align-items: center; gap: 16px; padding: 24px; border: 1px solid #d5e4d8; border-radius: 16px; }
    .notice-card > mat-icon { color: var(--brand); font-size: 30px; width: 30px; height: 30px; }
    .notice-card > div { flex: 1; }
    .notice-card h2, .notice-card h3, .notice-card p { margin: 0; }
    .notice-card p { margin-top: 4px; color: #526558; }
    .loading { min-height: 40vh; display: grid; place-content: center; justify-items: center; gap: 16px; color: #526558; }
    .table-card { overflow: hidden; border: 1px solid #e1eae3; border-radius: 16px; }
    .card-heading { display: flex; align-items: end; justify-content: space-between; gap: 16px; padding: 21px 24px; border-bottom: 1px solid var(--border); }
    .table-count { color: #607267; font-size: .83rem; }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; min-width: 750px; }
    td.mat-mdc-cell, th.mat-mdc-header-cell { padding: 14px 18px; }
    th.mat-mdc-header-cell { color: #53675a; font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; }
    td.mat-mdc-cell strong { display: block; font-weight: 600; }
    .cell-secondary { display: block; margin-top: 3px; color: #718075; font-size: .78rem; }
    .interaction-positive { color: #176b3a; font-weight: 600; }
    .empty { min-height: 160px; display: grid; place-content: center; justify-items: center; gap: 8px; color: #617067; }
    .empty p { margin: 0; }
    .empty mat-icon { color: var(--brand); }
    @media (max-width: 1080px) { .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 760px) { .dashboard-hero, .section-heading { align-items: stretch; flex-direction: column; } .dashboard-hero { padding: 24px; } .status-filter { width: 100%; } .section-heading p { text-align: left; } .card-heading { align-items: flex-start; flex-direction: column; } }
    @media (max-width: 520px) { .metrics { grid-template-columns: 1fr; } .metric-card { min-height: 130px; } .status-filter mat-button-toggle-group { display: flex; } .status-filter mat-button-toggle { flex: 1; } }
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
  readonly loadError = signal<string | null>(null);
  readonly embedError = signal<string | null>(null);
  readonly metabaseConfigured = signal(false);
  readonly data = signal<DashboardData | null>(null);
  readonly embedToken = signal<string | null>(null);
  readonly displayedColumns = signal(['situation', 'location', 'reportedAt', 'interactions']);
  readonly totalOccurrences = computed(() => this.data()?.bySituation.reduce((total, row) => total + row.total, 0) ?? 0);
  readonly topSituation = computed(() => this.topMetric(this.data()?.bySituation));
  readonly topLocation = computed(() => this.topMetric(this.data()?.byLocation));
  readonly peakHour = computed(() => this.topMetric(this.data()?.byHour));

  constructor() {
    this.load();
    this.destroyRef.onDestroy(() => this.refresh?.unsubscribe());
  }

  changeStatus(status: Status): void {
    if (status === this.status()) return;
    this.status.set(status);
    this.embedToken.set(null);
    this.displayedColumns.set(status === 'RESOLVED'
      ? ['situation', 'location', 'reportedAt', 'interactions', 'resolvedAt']
      : ['situation', 'location', 'reportedAt', 'interactions']);
    this.load();
  }

  formatDate(value?: string): string {
    return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
  }

  shiftLabel(value: string): string {
    return { MORNING: 'Manhã', AFTERNOON: 'Tarde', EVENING: 'Noite' }[value] ?? value;
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    const dataRequest = this.http.get<DashboardData>(this.api.url(`analytics/dashboard?status=${this.status()}&limit=20`));
    const configRequest = this.http.get<MetabaseConfig>(this.api.url('analytics/metabase/config'));
    forkJoin({ data: dataRequest, config: configRequest }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: result => {
        this.data.set(result.data);
        const canEmbed = Boolean(result.config.enabled && result.config.url && result.config.dashboardId
          && this.isMetabaseUrl(result.config.url));
        this.metabaseConfigured.set(canEmbed);
        if (canEmbed && result.config.url) {
          this.loadEmbed(result.config.url);
        } else {
          this.embedToken.set(null);
        }
      },
      error: () => this.loadError.set('Verifique a conexão com a API e tente novamente.')
    });
  }

  private loadEmbed(url: string): void {
    this.embedError.set(null);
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

  refreshEmbedToken(): void {
    this.embedError.set(null);
    const selectedStatus = this.status();
    this.http.post<MetabaseToken>(this.api.url(`analytics/metabase/token?status=${selectedStatus}`), {}).subscribe({
      next: result => {
        if (this.status() === selectedStatus) this.embedToken.set(result.jwt);
      },
      error: () => {
        if (this.status() === selectedStatus) {
          this.embedToken.set(null);
          this.embedError.set('Não foi possível carregar os gráficos. Tente novamente.');
        }
      }
    });
  }

  private topMetric(metrics?: Metric[]): Metric | null {
    return metrics?.reduce<Metric | null>((best, item) => !best || item.total > best.total ? item : best, null) ?? null;
  }

  private isMetabaseUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return url.origin === value && (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost'));
    } catch { return false; }
  }
}
