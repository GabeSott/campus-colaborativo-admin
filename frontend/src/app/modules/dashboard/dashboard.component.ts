import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { forkJoin, finalize, Subscription, timer } from 'rxjs';
import { DashboardData, MetabaseConfig, MetabaseToken, Metric, RecentPage } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';

type Status = 'OPEN' | 'RESOLVED';

function portuguesePaginator(): MatPaginatorIntl {
  const labels = new MatPaginatorIntl();
  labels.itemsPerPageLabel = 'Registros por página';
  labels.nextPageLabel = 'Próxima página';
  labels.previousPageLabel = 'Página anterior';
  labels.firstPageLabel = 'Primeira página';
  labels.lastPageLabel = 'Última página';
  labels.getRangeLabel = (page, size, total) => total === 0
    ? '0 de 0'
    : `${page * size + 1}–${Math.min((page + 1) * size, total)} de ${total}`;
  return labels;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [MatButtonModule, MatButtonToggleModule, MatCardModule, MatIconModule, MatPaginatorModule, MatProgressSpinnerModule, MatTableModule],
  providers: [{ provide: MatPaginatorIntl, useFactory: portuguesePaginator }],
  template: `
    <div class="page dashboard-page">
      <header class="dashboard-hero">
        <div class="hero-copy">
          <span class="eyebrow">Painel administrativo</span>
          <h1>Panorama de ocorrências</h1>
          <p>{{ status() === 'OPEN' ? 'Acompanhe onde as ocorrências em aberto exigem atenção.' : 'Acompanhe quanto tempo as ocorrências levam para ser resolvidas.' }}</p>
        </div>
        <div class="status-filter">
          <span class="filter-label">Mostrar ocorrências</span>
          <mat-button-toggle-group [value]="status()" (change)="changeStatus($event.value)" aria-label="Filtrar indicadores, gráficos e registros por status">
            <mat-button-toggle value="OPEN">Em aberto</mat-button-toggle>
            <mat-button-toggle value="RESOLVED">Resolvidas</mat-button-toggle>
          </mat-button-toggle-group>
          <small>Cada visão mostra indicadores e gráficos próprios do seu status.</small>
        </div>
      </header>

      <section class="period-toolbar" aria-label="Período da análise">
        <div><span class="section-kicker">Período</span><strong>Filtrar indicadores, gráficos e registros</strong></div>
        <mat-button-toggle-group [value]="periodDays()" (change)="changePeriod($event.value)" aria-label="Selecionar período da análise">
          <mat-button-toggle [value]="0">Todo o período</mat-button-toggle>
          <mat-button-toggle [value]="7">7 dias</mat-button-toggle>
          <mat-button-toggle [value]="30">30 dias</mat-button-toggle>
          <mat-button-toggle [value]="90">90 dias</mat-button-toggle>
        </mat-button-toggle-group>
      </section>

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
              <p>{{ status() === 'OPEN' ? 'Distribuição das ocorrências ainda abertas' : 'Tempo entre o registro e a resolução das ocorrências resolvidas' }} — {{ periodLabel() }}.</p>
            </div>
            <div class="metrics">
              <mat-card class="metric-card metric-primary">
                <mat-icon>fact_check</mat-icon><span>{{ status() === 'OPEN' ? 'Em aberto' : 'Resolvidas' }}</span>
                <strong>{{ totalOccurrences() }}</strong><small>ocorrências no status selecionado</small>
              </mat-card>
              @if (status() === 'OPEN') {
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
                  <mat-icon>schedule</mat-icon><span>Horário mais frequente de registro</span>
                  <strong>{{ peakHour()?.label ?? '—' }}</strong>
                  <small>{{ peakHour()?.total ?? 0 }} ocorrências</small>
                </mat-card>
              } @else {
                <mat-card class="metric-card">
                  <mat-icon>schedule</mat-icon><span>Tempo médio de resolução</span>
                  <strong>{{ formatDuration(dashboard.resolutionStats?.averageSeconds) }}</strong>
                  <small>do registro à resolução</small>
                </mat-card>
                <mat-card class="metric-card">
                  <mat-icon>timer</mat-icon><span>Tempo mediano de resolução</span>
                  <strong>{{ formatDuration(dashboard.resolutionStats?.medianSeconds) }}</strong>
                  <small>metade foi resolvida até esse tempo</small>
                </mat-card>
                <mat-card class="metric-card">
                  <mat-icon>event_available</mat-icon><span>Resolvidas em até 24 horas</span>
                  <strong>{{ withinDayPercentage() }}</strong>
                  <small>{{ dashboard.resolutionStats?.withinDay ?? 0 }} de {{ dashboard.resolutionStats?.total ?? 0 }} ocorrências</small>
                </mat-card>
              }
            </div>
          </section>

          <section class="analysis-section" aria-label="Gráficos analíticos">
            <div class="section-heading">
              <div><span class="section-kicker">Análise visual</span><h2>{{ status() === 'OPEN' ? 'Onde e quando são registradas' : 'Como evolui a resolução' }}</h2></div>
              <p>{{ status() === 'OPEN' ? 'Distribuição das ocorrências em aberto.' : 'Faixas e evolução do tempo médio de resolução.' }} Período: {{ periodLabel() }}.</p>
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
                  <p>{{ embedError() || (status() === 'RESOLVED' ? 'Configure o painel de resoluções do Metabase para visualizar os gráficos.' : 'Configure o dashboard e o segredo de incorporação do Metabase para visualizar os gráficos.') }}</p>
                </div>
                @if (embedError()) { <button mat-stroked-button (click)="refreshEmbedToken()">Tentar novamente</button> }
              </mat-card>
            }
          </section>

          <mat-card class="table-card" aria-label="Ocorrências recentes">
            <div class="card-heading">
              <div><span class="section-kicker">Registros</span><h2>{{ status() === 'OPEN' ? 'Ocorrências recentes' : 'Resoluções recentes' }}</h2></div>
              <span class="table-count">Mostrando {{ recentStart() }}–{{ recentEnd() }} de {{ dashboard.recentTotal }} registros</span>
            </div>
            @if (recentLoading()) {
              <div class="recent-loading" role="status"><mat-spinner diameter="28" /><span>Carregando registros…</span></div>
            } @else if (recentError()) {
              <div class="recent-error" role="alert"><span>{{ recentError() }}</span><button mat-stroked-button (click)="loadRecentPage()">Tentar novamente</button></div>
            } @else if (dashboard.recentOccurrences.length === 0) {
              <div class="empty"><mat-icon>check_circle</mat-icon><p>Não há ocorrências {{ status() === 'OPEN' ? 'em aberto' : 'resolvidas' }}.</p></div>
            } @else {
              <div class="table-scroll">
                <table mat-table [dataSource]="dashboard.recentOccurrences">
                  <ng-container matColumnDef="situation"><th mat-header-cell *matHeaderCellDef>Situação</th><td mat-cell *matCellDef="let row"><strong>{{ row.situation }}</strong><span class="cell-secondary">{{ row.category }}</span></td></ng-container>
                  <ng-container matColumnDef="location"><th mat-header-cell *matHeaderCellDef>Local</th><td mat-cell *matCellDef="let row"><strong>{{ row.location }}</strong><span class="cell-secondary">{{ row.department }}</span></td></ng-container>
                  <ng-container matColumnDef="reportedAt"><th mat-header-cell *matHeaderCellDef>Registro</th><td mat-cell *matCellDef="let row">{{ formatDate(row.reportedAt) }}<span class="cell-secondary">{{ shiftLabel(row.shift) }}</span></td></ng-container>
                  <ng-container matColumnDef="interactions"><th mat-header-cell *matHeaderCellDef>Interações</th><td mat-cell *matCellDef="let row"><span class="interaction-positive">{{ row.confirmations }} confirmações</span><span class="cell-secondary">{{ row.denials }} negativas</span></td></ng-container>
                  <ng-container matColumnDef="resolvedAt"><th mat-header-cell *matHeaderCellDef>Resolução</th><td mat-cell *matCellDef="let row">{{ formatDate(row.resolvedAt) }}</td></ng-container>
                  <ng-container matColumnDef="resolutionSeconds"><th mat-header-cell *matHeaderCellDef>Tempo para resolver</th><td mat-cell *matCellDef="let row">{{ formatDuration(row.resolutionSeconds) }}</td></ng-container>
                  <tr mat-header-row *matHeaderRowDef="displayedColumns()"></tr>
                  <tr mat-row *matRowDef="let row; columns: displayedColumns()"></tr>
                </table>
              </div>
            }
            @if (dashboard.recentTotal > pageSize) {
              <mat-paginator [length]="dashboard.recentTotal" [pageIndex]="page()" [pageSize]="pageSize" [hidePageSize]="true" [showFirstLastButtons]="true" (page)="changePage($event)" aria-label="Navegar entre páginas de ocorrências" />
            }
          </mat-card>
        }
      }
    </div>
  `,
  styles: [`
    .dashboard-page { display: grid; gap: 28px; padding-bottom: 48px; }
    .period-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 17px 22px; border: 1px solid #dce9df; border-radius: 16px; background: #f5faf6; }
    .period-toolbar strong { display: block; margin-top: 4px; color: #163d26; font-size: .9rem; }
    .period-toolbar mat-button-toggle-group { flex: 0 0 auto; border-radius: 9px; }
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
    .recent-loading, .recent-error { min-height: 130px; display: flex; align-items: center; justify-content: center; gap: 14px; color: #526558; }
    .recent-error { flex-wrap: wrap; padding: 20px; }
    mat-paginator { border-top: 1px solid var(--border); }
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
    @media (max-width: 760px) { .dashboard-hero, .section-heading, .period-toolbar { align-items: stretch; flex-direction: column; } .dashboard-hero { padding: 24px; } .status-filter { width: 100%; } .period-toolbar mat-button-toggle-group { display: flex; flex-wrap: wrap; } .section-heading p { text-align: left; } .card-heading { align-items: flex-start; flex-direction: column; } }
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
  private loadSequence = 0;
  private recentSequence = 0;
  readonly pageSize = 20;
  readonly page = signal(0);
  readonly recentLoading = signal(false);
  readonly recentError = signal<string | null>(null);
  readonly status = signal<Status>('OPEN');
  readonly periodDays = signal(0);
  readonly periodLabel = computed(() => this.periodDays() === 0 ? 'todo o histórico' : `últimos ${this.periodDays()} dias`);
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
  readonly recentStart = computed(() => this.data()?.recentTotal ? this.page() * this.pageSize + 1 : 0);
  readonly recentEnd = computed(() => Math.min((this.page() + 1) * this.pageSize, this.data()?.recentTotal ?? 0));
  readonly withinDayPercentage = computed(() => {
    const stats = this.data()?.resolutionStats;
    return stats?.total ? `${Math.round(100 * stats.withinDay / stats.total)}%` : '—';
  });

  constructor() {
    this.load();
    this.destroyRef.onDestroy(() => this.refresh?.unsubscribe());
  }

  changeStatus(status: Status): void {
    if (status === this.status()) return;
    this.status.set(status);
    this.page.set(0);
    this.embedToken.set(null);
    this.displayedColumns.set(status === 'RESOLVED'
      ? ['situation', 'location', 'reportedAt', 'resolvedAt', 'resolutionSeconds', 'interactions']
      : ['situation', 'location', 'reportedAt', 'interactions']);
    this.load();
  }

  changePeriod(days: number): void {
    if (![0, 7, 30, 90].includes(days) || days === this.periodDays()) return;
    this.periodDays.set(days);
    this.page.set(0);
    this.embedToken.set(null);
    this.load();
  }

  changePage(event: PageEvent): void {
    if (event.pageIndex === this.page()) return;
    this.page.set(event.pageIndex);
    this.loadRecentPage();
  }

  loadRecentPage(): void {
    const sequence = ++this.recentSequence;
    const selectedStatus = this.status();
    const selectedDays = this.periodDays();
    this.recentLoading.set(true);
    this.recentError.set(null);
    this.http.get<RecentPage>(this.api.url(`analytics/recent?status=${selectedStatus}&days=${selectedDays}&page=${this.page()}&size=${this.pageSize}`))
      .pipe(finalize(() => {
        if (sequence === this.recentSequence) this.recentLoading.set(false);
      })).subscribe({
        next: result => {
          if (sequence !== this.recentSequence || this.status() !== selectedStatus || this.periodDays() !== selectedDays) return;
          this.data.update(current => current ? { ...current, recentOccurrences: result.content, recentTotal: result.totalElements } : current);
        },
        error: () => {
          if (sequence === this.recentSequence) this.recentError.set('Não foi possível carregar esta página.');
        }
      });
  }

  formatDate(value?: string): string {
    return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
  }

  formatDuration(seconds?: number): string {
    if (seconds == null) return '—';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} h ${minutes % 60} min`;
    return `${Math.floor(hours / 24)} d ${hours % 24} h`;
  }

  shiftLabel(value: string): string {
    return { MORNING: 'Manhã', AFTERNOON: 'Tarde', EVENING: 'Noite' }[value] ?? value;
  }

  load(): void {
    const sequence = ++this.loadSequence;
    ++this.recentSequence;
    this.recentLoading.set(false);
    this.recentError.set(null);
    const selectedStatus = this.status();
    const selectedDays = this.periodDays();
    this.loading.set(true);
    this.loadError.set(null);
    const dataRequest = this.http.get<DashboardData>(this.api.url(`analytics/dashboard?status=${selectedStatus}&limit=${this.pageSize}&days=${selectedDays}`));
    const configRequest = this.http.get<MetabaseConfig>(this.api.url('analytics/metabase/config'));
    forkJoin({ data: dataRequest, config: configRequest }).pipe(finalize(() => {
      if (sequence === this.loadSequence) this.loading.set(false);
    })).subscribe({
      next: result => {
        if (sequence !== this.loadSequence) return;
        this.data.set(result.data);
        const dashboardId = selectedStatus === 'RESOLVED' ? result.config.resolvedDashboardId : result.config.dashboardId;
        const canEmbed = Boolean(result.config.enabled && result.config.url && dashboardId
          && this.isMetabaseUrl(result.config.url));
        this.metabaseConfigured.set(canEmbed);
        if (canEmbed && result.config.url) {
          this.loadEmbed(result.config.url);
        } else {
          this.embedToken.set(null);
        }
      },
      error: () => {
        if (sequence === this.loadSequence) this.loadError.set('Verifique a conexão com a API e tente novamente.');
      }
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
    const selectedDays = this.periodDays();
    this.http.post<MetabaseToken>(this.api.url(`analytics/metabase/token?status=${selectedStatus}&days=${selectedDays}`), {}).subscribe({
      next: result => {
        if (this.status() === selectedStatus && this.periodDays() === selectedDays) this.embedToken.set(result.jwt);
      },
      error: () => {
        if (this.status() === selectedStatus && this.periodDays() === selectedDays) {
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
