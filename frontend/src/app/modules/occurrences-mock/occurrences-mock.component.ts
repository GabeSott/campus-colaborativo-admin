import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { finalize, forkJoin } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import {
  CreateOccurrenceRequest,
  CreateOccurrenceResponse,
  DashboardData,
  Location,
  RecentPage,
  Situation
} from '../../core/models/api.models';

type Status = 'OPEN' | 'RESOLVED';

@Component({
  selector: 'app-occurrences-mock',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatSnackBarModule,
    MatTableModule
  ],
  template: `
    <div class="page">
      <header class="hero">
        <div>
          <p class="eyebrow">App de ocorrências</p>
          <h1>Registrar e acompanhar pelo mesmo backend.</h1>
          <p class="muted">Registre uma ocorrência e acompanhe os registros por situação.</p>
        </div>
        <div class="status-toggle">
          <button mat-stroked-button type="button" [class.active]="status() === 'OPEN'" [attr.aria-pressed]="status() === 'OPEN'" (click)="changeStatus('OPEN')">Abertas</button>
          <button mat-stroked-button type="button" [class.active]="status() === 'RESOLVED'" [attr.aria-pressed]="status() === 'RESOLVED'" (click)="changeStatus('RESOLVED')">Resolvidas</button>
        </div>
      </header>

      @if (loading()) {
        <div class="loading"><mat-spinner diameter="44"></mat-spinner></div>
      } @else {
        @if (dashboard(); as data) {
          <section class="metrics">
            <mat-card><span>Ocorrências</span><strong>{{ data.recentTotal }}</strong></mat-card>
            <mat-card><span>Situações</span><strong>{{ data.bySituation.length }}</strong></mat-card>
            <mat-card><span>Locais</span><strong>{{ data.byLocation.length }}</strong></mat-card>
            <mat-card><span>Horários</span><strong>{{ data.byHour.length }}</strong></mat-card>
          </section>
        }

        <section class="content-grid">
          <mat-card class="panel">
            <div class="panel-head">
              <div>
                <h2>Nova ocorrência</h2>
                <p class="muted">Selecione a situação, o local e o turno para registrar.</p>
              </div>
            </div>

            <form [formGroup]="form" (ngSubmit)="submit()" class="form-grid">
              <mat-form-field appearance="outline">
                <mat-label>Situação</mat-label>
                <mat-select formControlName="situationId">
                  @for (item of situations(); track item.id) {
                    <mat-option [value]="item.id">{{ item.name }} — {{ item.category }}</mat-option>
                  }
                </mat-select>
                @if (form.get('situationId')?.hasError('required')) { <mat-error>Selecione a situação</mat-error> }
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Local</mat-label>
                <mat-select formControlName="locationId">
                  @for (item of locations(); track item.id) {
                    <mat-option [value]="item.id">{{ item.name }} — {{ item.department.acronym }}</mat-option>
                  }
                </mat-select>
                @if (form.get('locationId')?.hasError('required')) { <mat-error>Selecione o local</mat-error> }
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Turno</mat-label>
                <mat-select formControlName="shift">
                  <mat-option value="MORNING">Manhã</mat-option>
                  <mat-option value="AFTERNOON">Tarde</mat-option>
                  <mat-option value="EVENING">Noite</mat-option>
                </mat-select>
              </mat-form-field>

              <div class="form-actions">
                <button mat-flat-button class="primary" type="submit" [disabled]="saving()">
                  {{ saving() ? 'Enviando…' : 'Registrar ocorrência' }}
                </button>
              </div>
            </form>

            @if (lastCreated(); as created) {
              <div class="success-box" role="status">
                <mat-icon>check_circle</mat-icon>
                <div>
                  <strong>Última ocorrência enviada</strong>
                  <p>{{ created.situation }} · {{ created.location }} · {{ formatDate(created.reportedAt) }}</p>
                </div>
              </div>
            }
          </mat-card>

          <mat-card class="panel">
            <div class="panel-head">
              <div>
                <h2>Ocorrências recentes</h2>
                <p class="muted">Registros do backend, organizados em páginas.</p>
              </div>
            </div>

            @if (dashboard(); as data) {
              @if (recentLoading()) {
                <div class="empty" role="status"><mat-spinner diameter="28" /><p>Carregando registros…</p></div>
              } @else if (recentError()) {
                <div class="empty" role="alert"><p>Não foi possível carregar esta página.</p><button mat-stroked-button (click)="loadRecentPage()">Tentar novamente</button></div>
              } @else if (data.recentOccurrences.length === 0) {
                <div class="empty">
                  <mat-icon>check_circle</mat-icon>
                  <p>Não há ocorrências nesta situação.</p>
                </div>
              } @else {
                <div class="table-scroll">
                  <table mat-table [dataSource]="data.recentOccurrences">
                    <ng-container matColumnDef="situation">
                      <th mat-header-cell *matHeaderCellDef>Situação</th>
                      <td mat-cell *matCellDef="let row">{{ row.situation }}</td>
                    </ng-container>
                    <ng-container matColumnDef="location">
                      <th mat-header-cell *matHeaderCellDef>Local</th>
                      <td mat-cell *matCellDef="let row">{{ row.location }}</td>
                    </ng-container>
                    <ng-container matColumnDef="department">
                      <th mat-header-cell *matHeaderCellDef>Depto.</th>
                      <td mat-cell *matCellDef="let row">{{ row.department }}</td>
                    </ng-container>
                    <ng-container matColumnDef="reportedAt">
                      <th mat-header-cell *matHeaderCellDef>Registro</th>
                      <td mat-cell *matCellDef="let row">{{ formatDate(row.reportedAt) }}</td>
                    </ng-container>
                    <ng-container matColumnDef="interactions">
                      <th mat-header-cell *matHeaderCellDef>Interações</th>
                      <td mat-cell *matCellDef="let row">{{ row.confirmations }} confirmam · {{ row.denials }} negam</td>
                    </ng-container>
                    <ng-container matColumnDef="resolvedAt">
                      <th mat-header-cell *matHeaderCellDef>Resolução</th>
                      <td mat-cell *matCellDef="let row">{{ formatDate(row.resolvedAt) }}</td>
                    </ng-container>
                    <ng-container matColumnDef="actions">
                      <th mat-header-cell *matHeaderCellDef>Ações</th>
                      <td mat-cell *matCellDef="let row">
                        <div class="row-actions">
                          <button mat-stroked-button type="button" [disabled]="actionPendingId() !== null"
                            [attr.aria-label]="'Confirmar ocorrência ' + row.situation + ' em ' + row.location"
                            (click)="evaluate(row, 'CONFIRM')">Confirmar</button>
                          <button mat-stroked-button type="button" [disabled]="actionPendingId() !== null"
                            [attr.aria-label]="'Negar ocorrência ' + row.situation + ' em ' + row.location"
                            (click)="evaluate(row, 'DENY')">Não procede</button>
                          @if (status() === 'OPEN') {
                            <button mat-flat-button class="primary" type="button" [disabled]="actionPendingId() !== null"
                              [attr.aria-label]="'Marcar ocorrência ' + row.situation + ' em ' + row.location + ' como resolvida'"
                              (click)="resolve(row)">Resolver</button>
                          }
                        </div>
                      </td>
                    </ng-container>
                    <tr mat-header-row *matHeaderRowDef="displayedColumns()"></tr>
                    <tr mat-row *matRowDef="let row; columns: displayedColumns()"></tr>
                  </table>
                </div>
              }
              <mat-paginator [length]="data.recentTotal" [pageIndex]="page()" [pageSize]="pageSize"
                [hidePageSize]="true" [showFirstLastButtons]="true" (page)="changePage($event)"
                aria-label="Navegar entre páginas de ocorrências" />
            }
          </mat-card>
        </section>
      }
    </div>
  `,
  styles: [`
    .page { padding: 24px; background: var(--surface); min-height: 100%; }
    .hero { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; margin-bottom: 20px; }
    .eyebrow { margin: 0 0 10px; text-transform: uppercase; letter-spacing: .08em; color: var(--brand); font-weight: 700; font-size: .82rem; }
    h1 { margin: 0 0 12px; font-size: clamp(2rem, 4vw, 3rem); line-height: 1.05; }
    .muted { margin: 0; color: var(--text-muted); max-width: 72ch; }
    code { overflow-wrap: anywhere; }
    .status-toggle { display: flex; gap: 8px; flex-wrap: wrap; }
    .status-toggle button.active { background: var(--brand-soft); color: var(--brand-dark); }
    .loading { min-height: 36vh; display: grid; place-content: center; }
    .metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 20px; }
    .metrics mat-card { padding: 16px; }
    .metrics span, .metrics strong { display: block; }
    .metrics strong { font-size: 2rem; margin-top: 8px; color: var(--brand-dark); }
    .content-grid { display: grid; grid-template-columns: minmax(320px, .9fr) minmax(420px, 1.1fr); gap: 20px; align-items: start; }
    .panel { padding: 18px; }
    .panel h2 { margin: 0; }
    .panel-head { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 16px; }
    .form-grid { display: grid; gap: 12px; }
    .form-actions { display: flex; justify-content: flex-end; }
    .primary { background: var(--brand); color: white; }
    .success-box { margin-top: 16px; padding: 12px; border-radius: 16px; background: var(--brand-soft); display: flex; gap: 12px; align-items: center; }
    .success-box mat-icon { color: var(--brand); }
    .success-box p { margin: 4px 0 0; color: var(--text-muted); }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; }
    .row-actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 0; min-width: 190px; }
    .empty { min-height: 170px; display: grid; place-content: center; justify-items: center; color: var(--text-muted); }
    .empty mat-icon { color: var(--brand); }
    @media (max-width: 980px) {
      .content-grid { grid-template-columns: 1fr; }
      .metrics { grid-template-columns: 1fr 1fr; }
      .hero { align-items: start; flex-direction: column; }
    }
    @media (max-width: 640px) {
      .page { padding: 16px; }
      .metrics { grid-template-columns: 1fr; }
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OccurrencesMockComponent {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);

  readonly status = signal<Status>('OPEN');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly dashboard = signal<DashboardData | null>(null);
  readonly situations = signal<Situation[]>([]);
  readonly locations = signal<Location[]>([]);
  readonly lastCreated = signal<CreateOccurrenceResponse | null>(null);
  readonly page = signal(0);
  readonly pageSize = 20;
  readonly recentLoading = signal(false);
  readonly recentError = signal(false);
  readonly actionPendingId = signal<string | null>(null);
  private recentSequence = 0;
  private dashboardSequence = 0;
  readonly displayedColumns = computed(() =>
    this.status() === 'RESOLVED'
      ? ['situation', 'location', 'department', 'reportedAt', 'interactions', 'resolvedAt', 'actions']
      : ['situation', 'location', 'department', 'reportedAt', 'interactions', 'actions']
  );

  readonly form = this.fb.nonNullable.group({
    situationId: ['', Validators.required],
    locationId: ['', Validators.required],
    shift: ['MORNING' as const, Validators.required]
  });

  constructor() {
    this.load();
  }

  changeStatus(value: Status): void {
    if (this.status() === value) return;
    this.status.set(value);
    this.page.set(0);
    this.loadDashboard();
  }

  changePage(event: PageEvent): void {
    if (event.pageIndex === this.page()) return;
    this.page.set(event.pageIndex);
    this.loadRecentPage();
  }

  loadRecentPage(): void {
    const sequence = ++this.recentSequence;
    const selectedStatus = this.status();
    this.recentLoading.set(true);
    this.recentError.set(false);
    this.http.get<RecentPage>(this.api.url(`analytics/recent?status=${selectedStatus}&page=${this.page()}&size=${this.pageSize}`))
      .pipe(finalize(() => { if (sequence === this.recentSequence) this.recentLoading.set(false); }))
      .subscribe({
        next: result => {
          if (sequence !== this.recentSequence || selectedStatus !== this.status()) return;
          this.dashboard.update(data => data ? { ...data, recentOccurrences: result.content, recentTotal: result.totalElements } : data);
        },
        error: () => { if (sequence === this.recentSequence) this.recentError.set(true); }
      });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const body = this.form.getRawValue() as CreateOccurrenceRequest;
    this.http.post<CreateOccurrenceResponse>(this.api.url('occurrences'), body).pipe(
      finalize(() => this.saving.set(false))
    ).subscribe({
      next: created => {
        this.lastCreated.set(created);
        this.snackBar.open('Ocorrência registrada com sucesso.', 'Fechar', { duration: 4000 });
        this.page.set(0);
        this.loadDashboard();
      },
      error: error => this.snackBar.open(this.errorMessage(error), 'Fechar', { duration: 5000 })
    });
  }

  resolve(row: DashboardData['recentOccurrences'][number]): void {
    if (!window.confirm(`Marcar a ocorrência “${row.situation}” em “${row.location}” como resolvida?`)) return;
    this.actionPendingId.set(row.id);
    this.http.post(this.api.url(`occurrences/${row.id}/resolve`), {}).pipe(
      finalize(() => this.actionPendingId.set(null))
    ).subscribe({
      next: () => {
        this.snackBar.open('Ocorrência marcada como resolvida.', 'Fechar', { duration: 4000 });
        this.page.set(0);
        this.loadDashboard();
      },
      error: error => this.snackBar.open(this.errorMessage(error), 'Fechar', { duration: 5000 })
    });
  }

  evaluate(row: DashboardData['recentOccurrences'][number], type: 'CONFIRM' | 'DENY'): void {
    this.actionPendingId.set(row.id);
    this.http.put(this.api.url(`occurrences/${row.id}/evaluation`), { type }).pipe(
      finalize(() => this.actionPendingId.set(null))
    ).subscribe({
      next: () => {
        this.snackBar.open('Avaliação registrada. Você pode alterá-la depois.', 'Fechar', { duration: 4000 });
        this.loadDashboard();
      },
      error: error => this.snackBar.open(this.errorMessage(error), 'Fechar', { duration: 5000 })
    });
  }

  formatDate(value?: string): string {
    return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';
  }

  private load(): void {
    const sequence = ++this.dashboardSequence;
    const selectedStatus = this.status();
    this.loading.set(true);
    forkJoin({
      dashboard: this.http.get<DashboardData>(this.api.url(`analytics/dashboard?status=${selectedStatus}&limit=20`)),
      situations: this.api.list<Situation>('situations'),
      locations: this.api.list<Location>('locations')
    }).pipe(finalize(() => { if (sequence === this.dashboardSequence) this.loading.set(false); })).subscribe({
      next: result => {
        if (sequence === this.dashboardSequence) this.dashboard.set(result.dashboard);
        this.situations.set(result.situations);
        this.locations.set(result.locations);
        this.applyDefaultSelection();
      },
      error: error => { if (sequence === this.dashboardSequence) this.snackBar.open(this.errorMessage(error), 'Fechar', { duration: 5000 }); }
    });
  }

  private loadDashboard(): void {
    const sequence = ++this.dashboardSequence;
    ++this.recentSequence;
    this.recentLoading.set(false);
    this.recentError.set(false);
    this.loading.set(true);
    const selectedStatus = this.status();
    this.http.get<DashboardData>(this.api.url(`analytics/dashboard?status=${selectedStatus}&limit=20`)).pipe(
      finalize(() => { if (sequence === this.dashboardSequence) this.loading.set(false); })
    ).subscribe({
      next: dashboard => {
        if (sequence !== this.dashboardSequence) return;
        this.dashboard.set(dashboard);
        if (this.page() > 0) this.loadRecentPage();
      },
      error: error => { if (sequence === this.dashboardSequence) this.snackBar.open(this.errorMessage(error), 'Fechar', { duration: 5000 }); }
    });
  }

  private applyDefaultSelection(): void {
    if (!this.form.value.situationId && this.situations().length > 0) {
      this.form.patchValue({ situationId: this.situations()[0].id });
    }
    if (!this.form.value.locationId && this.locations().length > 0) {
      this.form.patchValue({ locationId: this.locations()[0].id });
    }
  }

  private errorMessage(error: unknown): string {
    const response = error as { error?: { message?: string }; status?: number };
    if (response.status === 401) return 'Sessão expirada. Faça login novamente.';
    return response.error?.message ?? 'Não foi possível concluir a operação.';
  }
}
