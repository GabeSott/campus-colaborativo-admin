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
          <span class="eyebrow">Campus Participativo · Painel administrativo</span>
          <h1>Panorama de ocorrências</h1>
          <p>{{ status() === 'OPEN' ? 'Acompanhe os registros recentes ainda abertos e a idade de todas as pendências.' : 'Acompanhe o tempo até o encerramento registrado das ocorrências.' }}</p>
        </div>
        <div class="update-info">
          <span>Fonte: registros do Campus Participativo</span>
          @if (lastUpdatedAt()) { <span>Atualizado às {{ lastUpdatedAt() }}</span> }
          <button mat-stroked-button type="button" (click)="refreshDashboard()" aria-label="Atualizar indicadores, gráficos e registros"><mat-icon>refresh</mat-icon> Atualizar</button>
        </div>
      </header>

      <section class="filter-toolbar" aria-label="Filtros do painel">
        <div class="filter-group">
          <span class="filter-label">Status das ocorrências</span>
          <mat-button-toggle-group [value]="status()" (change)="changeStatus($event.value)" aria-label="Filtrar indicadores, gráficos e registros por status">
            <mat-button-toggle value="OPEN">Em aberto</mat-button-toggle>
            <mat-button-toggle value="RESOLVED">Resolvidas</mat-button-toggle>
          </mat-button-toggle-group>
        </div>
        <div class="filter-group">
          <span class="filter-label">Período</span>
          <mat-button-toggle-group [value]="periodDays()" (change)="changePeriod($event.value)" aria-label="Selecionar período da análise">
            <mat-button-toggle [value]="0">Todo o histórico</mat-button-toggle>
            <mat-button-toggle [value]="7">7 dias</mat-button-toggle>
            <mat-button-toggle [value]="30">30 dias</mat-button-toggle>
            <mat-button-toggle [value]="90">90 dias</mat-button-toggle>
          </mat-button-toggle-group>
        </div>
        <p class="filter-context">Período pela data de {{ status() === 'OPEN' ? 'registro' : 'resolução' }}. Indicadores, gráficos e registros recentes seguem este recorte; a idade do estoque aberto considera todas as pendências.</p>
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
              <p>{{ status() === 'OPEN' ? 'Distribuição das ocorrências ainda abertas' : 'Tempo entre o registro e a resolução das ocorrências resolvidas' }} · {{ periodLabel() }}.</p>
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
                  <strong>{{ formatHour(peakHour()?.label) }}</strong>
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
                  <small>{{ dashboard.resolutionStats?.withinDay ?? 0 }} de {{ dashboard.resolutionStats?.total ?? 0 }} ocorrências · faixa descritiva</small>
                </mat-card>
              }
            </div>
          </section>

          @if (status() === 'OPEN' && dashboard.openBacklog; as backlog) {
            <section class="overview-section" aria-label="Idade de todas as pendências">
              <div class="section-heading"><div><span class="section-kicker">Estoque completo</span><h2>Idade das ocorrências em aberto</h2></div><p>Desde o registro até a atualização, sem filtro de período.</p></div>
              <div class="metrics backlog-metrics">
                <mat-card class="metric-card"><mat-icon>pending_actions</mat-icon><span>Total pendente</span><strong>{{ backlog.total }}</strong><small>todos os registros ainda abertos</small></mat-card>
                <mat-card class="metric-card"><mat-icon>hourglass_empty</mat-icon><span>Idade mediana</span><strong>{{ formatDuration(backlog.medianAgeSeconds) }}</strong><small>desde o registro; não mede duração do desperdício</small></mat-card>
                <mat-card class="metric-card"><mat-icon>history</mat-icon><span>Pendentes há mais de 7 dias</span><strong>{{ backlog.olderThanWeek }}</strong><small>limite descritivo, não uma meta</small></mat-card>
              </div>
            </section>
          }

          <section class="analysis-section" aria-label="Gráficos analíticos">
            <div class="section-heading">
              <div><span class="section-kicker">Análise visual</span><h2>{{ status() === 'OPEN' ? 'Onde e quando são registradas' : 'Como evolui a resolução' }}</h2></div>
              <p>{{ status() === 'OPEN' ? 'Compare situações, locais, departamentos, turnos e horas de registro.' : 'Compare duração, categorias e evolução semanal das resoluções.' }} Período: {{ periodLabel() }}.</p>
            </div>
            @if (totalOccurrences() === 0) {
              <mat-card class="notice-card" role="status"><mat-icon>inbox</mat-icon><div><h3>Sem dados no período</h3><p>Escolha outro período ou status para visualizar os gráficos.</p></div></mat-card>
            } @else if (embedToken()) {
              <div class="metabase-card" #chartPanel>
                <div class="visual-panel-heading">
                  <div><strong>Gráficos {{ status() === 'OPEN' ? 'de ocorrências em aberto' : 'de resoluções' }}</strong><span>Período: {{ periodLabel() }}</span></div>
                  <button mat-stroked-button type="button" (click)="toggleFullscreen(chartPanel)" [attr.aria-label]="fullscreenElement() === chartPanel ? 'Sair da tela cheia dos gráficos' : 'Ver gráficos em tela cheia'">
                    <mat-icon>{{ fullscreenElement() === chartPanel ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon>
                    {{ fullscreenElement() === chartPanel ? 'Sair da tela cheia' : 'Tela cheia' }}
                  </button>
                </div>
                <metabase-dashboard [attr.token]="embedToken()" with-title="false" with-downloads="false" />
              </div>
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
            @if (fullscreenError()) { <p class="fullscreen-error" role="alert">{{ fullscreenError() }}</p> }
            <p class="source-note">Fonte: ocorrências registradas no Campus Participativo. {{ status() === 'OPEN' ? 'Contagens de registros em aberto.' : 'Tempos do registro ao encerramento; médias em horas. Consulte o número de casos na tabela semanal.' }}</p>
            @if (status() === 'OPEN' && totalOccurrences() > 0) {
              <p class="source-note">Os 10 principais no gráfico cobrem {{ topTenTotal(dashboard.bySituation) }} de {{ totalOccurrences() }} registros por situação e {{ topTenTotal(dashboard.byLocation) }} de {{ totalOccurrences() }} por local; as tabelas incluem todas as categorias.</p>
            }
            @if (status() === 'OPEN' && totalOccurrences() > 0) {
              <details class="data-details">
                <summary>Ver dados das distribuições em tabelas</summary>
                <div class="data-tables">
                  <div class="distribution-card" #situationTable><div class="distribution-card-heading"><h3>Ocorrências por situação</h3><button mat-icon-button type="button" (click)="toggleFullscreen(situationTable)" [attr.aria-label]="fullscreenElement() === situationTable ? 'Sair da tela cheia da tabela de situações' : 'Ver tabela de situações em tela cheia'"><mat-icon>{{ fullscreenElement() === situationTable ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon></button></div><table><thead><tr><th scope="col">Situação</th><th scope="col">Ocorrências</th></tr></thead><tbody>
                    @for (item of dashboard.bySituation; track item.label) { <tr><td>{{ item.label }}</td><td>{{ item.total }}</td></tr> }
                  </tbody></table></div>
                  <div class="distribution-card" #locationTable><div class="distribution-card-heading"><h3>Ocorrências por local</h3><button mat-icon-button type="button" (click)="toggleFullscreen(locationTable)" [attr.aria-label]="fullscreenElement() === locationTable ? 'Sair da tela cheia da tabela de locais' : 'Ver tabela de locais em tela cheia'"><mat-icon>{{ fullscreenElement() === locationTable ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon></button></div><table><thead><tr><th scope="col">Local</th><th scope="col">Ocorrências</th></tr></thead><tbody>
                    @for (item of dashboard.byLocation; track item.label) { <tr><td>{{ item.label }}</td><td>{{ item.total }}</td></tr> }
                  </tbody></table></div>
                  <div class="distribution-card" #hourTable><div class="distribution-card-heading"><h3>Registros por horário</h3><button mat-icon-button type="button" (click)="toggleFullscreen(hourTable)" [attr.aria-label]="fullscreenElement() === hourTable ? 'Sair da tela cheia da tabela de horários' : 'Ver tabela de horários em tela cheia'"><mat-icon>{{ fullscreenElement() === hourTable ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon></button></div><table><thead><tr><th scope="col">Hora</th><th scope="col">Ocorrências</th></tr></thead><tbody>
                    @for (item of sortedHours(); track item.label) { <tr><td>{{ formatHour(item.label) }}</td><td>{{ item.total }}</td></tr> }
                  </tbody></table></div>
                  <div class="distribution-card" #departmentTable><div class="distribution-card-heading"><h3>Ocorrências por departamento</h3><button mat-icon-button type="button" (click)="toggleFullscreen(departmentTable)" [attr.aria-label]="fullscreenElement() === departmentTable ? 'Sair da tela cheia da tabela de departamentos' : 'Ver tabela de departamentos em tela cheia'"><mat-icon>{{ fullscreenElement() === departmentTable ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon></button></div><table><thead><tr><th scope="col">Departamento</th><th scope="col">Ocorrências</th></tr></thead><tbody>
                    @for (item of dashboard.byDepartment; track item.label) { <tr><td>{{ item.label }}</td><td>{{ item.total }}</td></tr> }
                  </tbody></table></div>
                  <div class="distribution-card" #shiftTable><div class="distribution-card-heading"><h3>Ocorrências por turno</h3><button mat-icon-button type="button" (click)="toggleFullscreen(shiftTable)" [attr.aria-label]="fullscreenElement() === shiftTable ? 'Sair da tela cheia da tabela de turnos' : 'Ver tabela de turnos em tela cheia'"><mat-icon>{{ fullscreenElement() === shiftTable ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon></button></div><table><thead><tr><th scope="col">Turno</th><th scope="col">Ocorrências</th></tr></thead><tbody>
                    @for (item of dashboard.byShift; track item.label) { <tr><td>{{ item.label }}</td><td>{{ item.total }}</td></tr> }
                  </tbody></table></div>
                </div>
              </details>
            } @else if (totalOccurrences() > 0) {
              <details class="data-details">
                <summary>Ver dados de resolução em tabelas</summary>
                <div class="data-tables">
                  <div class="distribution-card" #durationTable><div class="distribution-card-heading"><h3>Faixas de duração</h3><button mat-icon-button type="button" (click)="toggleFullscreen(durationTable)" [attr.aria-label]="fullscreenElement() === durationTable ? 'Sair da tela cheia da tabela de duração' : 'Ver tabela de duração em tela cheia'"><mat-icon>{{ fullscreenElement() === durationTable ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon></button></div><table><thead><tr><th scope="col">Duração</th><th scope="col">Resolvidas</th></tr></thead><tbody>
                    @for (item of dashboard.resolutionBuckets; track item.label) { <tr><td>{{ item.label }}</td><td>{{ item.total }}</td></tr> }
                  </tbody></table></div>
                  <div class="distribution-card" #resolvedSituationTable><div class="distribution-card-heading"><h3>Tempo médio por situação</h3><button mat-icon-button type="button" (click)="toggleFullscreen(resolvedSituationTable)" [attr.aria-label]="fullscreenElement() === resolvedSituationTable ? 'Sair da tela cheia da tabela de tempo por situação' : 'Ver tabela de tempo por situação em tela cheia'"><mat-icon>{{ fullscreenElement() === resolvedSituationTable ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon></button></div><table><thead><tr><th scope="col">Situação</th><th scope="col">Média</th><th scope="col">Casos</th></tr></thead><tbody>
                    @for (item of dashboard.resolutionBySituation; track item.label) { <tr><td>{{ item.label }}</td><td>{{ formatDuration(item.averageSeconds) }}</td><td>{{ item.total }}</td></tr> }
                  </tbody></table></div>
                  <div class="distribution-card" #resolvedLocationTable><div class="distribution-card-heading"><h3>Tempo médio por local</h3><button mat-icon-button type="button" (click)="toggleFullscreen(resolvedLocationTable)" [attr.aria-label]="fullscreenElement() === resolvedLocationTable ? 'Sair da tela cheia da tabela de tempo por local' : 'Ver tabela de tempo por local em tela cheia'"><mat-icon>{{ fullscreenElement() === resolvedLocationTable ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon></button></div><table><thead><tr><th scope="col">Local</th><th scope="col">Média</th><th scope="col">Casos</th></tr></thead><tbody>
                    @for (item of dashboard.resolutionByLocation; track item.label) { <tr><td>{{ item.label }}</td><td>{{ formatDuration(item.averageSeconds) }}</td><td>{{ item.total }}</td></tr> }
                  </tbody></table></div>
                  <div class="distribution-card" #weeklyTable><div class="distribution-card-heading"><h3>Evolução semanal</h3><button mat-icon-button type="button" (click)="toggleFullscreen(weeklyTable)" [attr.aria-label]="fullscreenElement() === weeklyTable ? 'Sair da tela cheia da tabela semanal' : 'Ver tabela semanal em tela cheia'"><mat-icon>{{ fullscreenElement() === weeklyTable ? 'fullscreen_exit' : 'fullscreen' }}</mat-icon></button></div><table><thead><tr><th scope="col">Semana de</th><th scope="col">Média</th><th scope="col">Resolvidas</th></tr></thead><tbody>
                    @for (item of dashboard.resolutionByWeek; track item.week) { <tr><td>{{ formatWeek(item.week) }}</td><td>{{ formatDuration(item.averageSeconds) }}</td><td>{{ item.total }}</td></tr> }
                  </tbody></table></div>
                </div>
              </details>
            }
          </section>

          @if (status() === 'OPEN') {
            <section class="analysis-section" aria-label="Novos registros por semana">
              <div class="section-heading"><div><span class="section-kicker">Fluxo de registros</span><h2>Novos registros por semana</h2></div><p>Todos os status, pela data de registro · {{ periodLabel() }}. Semanas nas bordas do período podem ser parciais.</p></div>
              @if (dashboard.openedByWeek.length === 0) {
                <p>Não há novos registros no período.</p>
              } @else {
                <div class="distribution-card weekly-flow"><table><thead><tr><th scope="col">Semana de</th><th scope="col">Registros</th></tr></thead><tbody>
                  @for (item of dashboard.openedByWeek; track item.label) { <tr><td>{{ formatWeek(item.label) }}</td><td>{{ item.total }}</td></tr> }
                </tbody></table></div>
              }
            </section>
          }

          <mat-card class="table-card" aria-label="Ocorrências recentes">
            <div class="card-heading">
              <div><span class="section-kicker">Registros</span><h2>{{ status() === 'OPEN' ? 'Ocorrências recentes' : 'Resoluções recentes' }}</h2></div>
              <span class="table-count">{{ recentLoading() ? 'Atualizando registros…' : 'Mostrando ' + recentStart() + '–' + recentEnd() + ' de ' + dashboard.recentTotal + ' registros' }}</span>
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
    .dashboard-page { display: grid; gap: 24px; padding-bottom: 48px; }
    .dashboard-hero { display: flex; align-items: end; justify-content: space-between; gap: 24px; padding: 24px 28px; border: 1px solid var(--border); border-radius: 18px; background: #fff; }
    .hero-copy { max-width: 640px; }
    .eyebrow, .section-kicker { display: block; font-size: .8rem; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
    .eyebrow { color: var(--brand); }
    .dashboard-hero h1 { margin: 8px 0; color: var(--text); font-size: clamp(1.7rem, 3vw, 2.3rem); line-height: 1.12; }
    .dashboard-hero p { margin: 0; color: var(--text-muted); line-height: 1.5; }
    .update-info { display: grid; gap: 5px; justify-items: end; color: var(--text-muted); font-size: .8rem; white-space: nowrap; }
    .update-info button { margin-top: 4px; }
    .filter-toolbar { display: flex; align-items: start; gap: 16px 28px; flex-wrap: wrap; padding: 18px 22px; border: 1px solid var(--border); border-radius: 16px; background: var(--surface-soft); }
    .filter-group { display: grid; gap: 8px; }
    .filter-label { color: var(--text); font-size: .84rem; font-weight: 700; }
    .filter-group mat-button-toggle-group { border-radius: 9px; background: #fff; }
    .filter-context { flex-basis: 100%; margin: 0; color: var(--text-muted); font-size: .82rem; line-height: 1.4; }
    mat-button-toggle-group:focus-within, button:focus-visible, summary:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
    .section-heading { display: flex; align-items: end; justify-content: space-between; gap: 14px; margin-bottom: 16px; }
    .section-kicker { color: var(--brand); }
    .section-heading h2, .card-heading h2 { margin: 4px 0 0; font-size: 1.35rem; line-height: 1.2; }
    .section-heading p { margin: 0; max-width: 460px; color: var(--text-muted); font-size: .88rem; line-height: 1.45; text-align: right; }
    .metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
    .backlog-metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .weekly-flow { max-width: 600px; }
    .metric-card { display: grid; align-content: start; gap: 9px; min-height: 165px; padding: 20px; border: 1px solid var(--border); border-radius: 16px; box-shadow: 0 5px 16px rgba(30, 48, 45, .05); }
    .metric-card mat-icon { color: var(--brand); }
    .metric-card span { color: var(--text-muted); font-size: .85rem; font-weight: 600; }
    .metric-card strong { color: var(--text); font-size: 2rem; line-height: 1.08; overflow-wrap: anywhere; }
    .metric-card .metric-name { font-size: clamp(1.05rem, 1.6vw, 1.4rem); }
    .metric-card small { color: var(--text-muted); }
    .metric-primary { background: var(--brand-soft); border-color: var(--border); }
    .metric-primary strong { font-size: 2.75rem; }
    .metabase-card { overflow: hidden; border: 1px solid var(--border); border-radius: 16px; background: #fff; }
    .visual-panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 18px; border-bottom: 1px solid var(--border); }
    .visual-panel-heading > div { display: grid; gap: 2px; }
    .visual-panel-heading strong { color: var(--text); }
    .visual-panel-heading span { color: var(--text-muted); font-size: .8rem; }
    metabase-dashboard { display: block; width: 100%; min-height: min(72vh, 820px); }
    .metabase-card:fullscreen { display: flex; flex-direction: column; width: 100vw; height: 100dvh; border: 0; border-radius: 0; }
    .metabase-card:fullscreen metabase-dashboard { flex: 1; min-height: 0; height: calc(100dvh - 66px); }
    .fullscreen-error { margin: 12px 0; color: var(--danger); }
    .source-note { margin: 10px 2px 0; color: var(--text-muted); font-size: .82rem; }
    .data-details { margin-top: 16px; padding: 16px 18px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface-soft); }
    .data-details summary { color: var(--brand); font-weight: 700; cursor: pointer; }
    .data-tables { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: 16px; margin-top: 18px; }
    .notice-card { display: flex; align-items: center; gap: 16px; padding: 24px; border: 1px solid var(--border); border-radius: 16px; }
    .notice-card > mat-icon { color: var(--brand); font-size: 30px; width: 30px; height: 30px; }
    .notice-card > div { flex: 1; }
    .notice-card h2, .notice-card h3, .notice-card p { margin: 0; }
    .notice-card p { margin-top: 4px; color: var(--text-muted); }
    .loading { min-height: 40vh; display: grid; place-content: center; justify-items: center; gap: 16px; color: var(--text-muted); }
    .table-card { overflow: hidden; border: 1px solid var(--border); border-radius: 16px; }
    .card-heading { display: flex; align-items: end; justify-content: space-between; gap: 16px; padding: 21px 24px; border-bottom: 1px solid var(--border); }
    .table-count { color: var(--text-muted); font-size: .88rem; }
    .recent-loading, .recent-error { min-height: 130px; display: flex; align-items: center; justify-content: center; gap: 14px; color: var(--text-muted); }
    .recent-error { flex-wrap: wrap; padding: 20px; }
    mat-paginator { border-top: 1px solid var(--border); }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; min-width: 750px; }
    td.mat-mdc-cell, th.mat-mdc-header-cell { padding: 14px 18px; }
    th.mat-mdc-header-cell { color: var(--text-muted); font-size: .8rem; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; }
    td.mat-mdc-cell strong { display: block; font-weight: 600; }
    .cell-secondary { display: block; margin-top: 3px; color: var(--text-muted); font-size: .85rem; }
    .interaction-positive { color: var(--brand); font-weight: 600; }
    .empty { min-height: 160px; display: grid; place-content: center; justify-items: center; gap: 8px; color: var(--text-muted); }
    .empty p { margin: 0; }
    .empty mat-icon { color: var(--brand); }
    @media (max-width: 1080px) { .metrics, .backlog-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 760px) { .dashboard-hero, .section-heading { align-items: stretch; flex-direction: column; } .dashboard-hero { padding: 22px; } .update-info { justify-items: start; white-space: normal; } .section-heading p { text-align: left; } .card-heading { align-items: flex-start; flex-direction: column; } }
    @media (max-width: 760px) { .data-tables { grid-template-columns: 1fr; } }
    @media (max-width: 600px) { .filter-toolbar { padding: 16px; } .filter-group { width: 100%; } .filter-group mat-button-toggle-group { display: flex; flex-wrap: wrap; } .filter-group mat-button-toggle { flex: 1; } .visual-panel-heading { align-items: start; flex-direction: column; } }
    @media (max-width: 520px) { .metrics, .backlog-metrics { grid-template-columns: 1fr; } .metric-card { min-height: 130px; } }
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
  readonly fullscreenError = signal<string | null>(null);
  readonly fullscreenElement = signal<Element | null>(null);
  readonly metabaseConfigured = signal(false);
  readonly data = signal<DashboardData | null>(null);
  readonly embedToken = signal<string | null>(null);
  readonly lastUpdatedAt = signal<string | null>(null);
  readonly displayedColumns = signal(['situation', 'location', 'reportedAt', 'interactions']);
  readonly totalOccurrences = computed(() => this.data()?.totalOccurrences ?? 0);
  readonly topSituation = computed(() => this.topMetric(this.data()?.bySituation));
  readonly topLocation = computed(() => this.topMetric(this.data()?.byLocation));
  readonly peakHour = computed(() => this.topMetric(this.data()?.byHour));
  readonly sortedHours = computed(() => [...(this.data()?.byHour ?? [])].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { numeric: true })));
  readonly recentStart = computed(() => this.data()?.recentTotal ? this.page() * this.pageSize + 1 : 0);
  readonly recentEnd = computed(() => Math.min((this.page() + 1) * this.pageSize, this.data()?.recentTotal ?? 0));
  readonly withinDayPercentage = computed(() => {
    const stats = this.data()?.resolutionStats;
    return stats?.total ? `${Math.round(100 * stats.withinDay / stats.total)}%` : '—';
  });

  constructor() {
    this.load();
    const onFullscreenChange = () => this.fullscreenElement.set(document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    this.destroyRef.onDestroy(() => {
      this.refresh?.unsubscribe();
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    });
  }

  async toggleFullscreen(element: HTMLElement): Promise<void> {
    this.fullscreenError.set(null);
    try {
      if (document.fullscreenElement === element) await document.exitFullscreen();
      else await element.requestFullscreen();
    } catch {
      this.fullscreenError.set('Não foi possível abrir a tela cheia neste navegador.');
    }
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

  refreshDashboard(): void {
    this.page.set(0);
    this.embedToken.set(null);
    this.load();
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
    return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Manaus' }).format(new Date(value)) : '—';
  }

  formatHour(value?: string): string {
    if (!value) return '—';
    return /^\d{1,2}$/.test(value) ? `${value.padStart(2, '0')}:00` : value;
  }

  formatWeek(value: string): string {
    const [year, month, day] = value.split('-');
    return year && month && day ? `${day}/${month}/${year}` : value;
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
        this.lastUpdatedAt.set(new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date()));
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

  topTenTotal(metrics: Metric[]): number {
    return metrics.slice(0, 10).reduce((sum, item) => sum + item.total, 0);
  }

  private isMetabaseUrl(value: string): boolean {
    try {
      const url = new URL(value);
      return url.origin === value && (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost'));
    } catch { return false; }
  }
}
