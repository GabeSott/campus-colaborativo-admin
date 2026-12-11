import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { finalize } from 'rxjs';
import { AuditLog } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-audit',
  standalone: true,
  imports: [MatButtonModule, MatCardModule, MatPaginatorModule, MatProgressSpinnerModule, MatTableModule],
  template: `
    <div class="page">
      <header class="page-header">
        <div><h1>Auditoria</h1><p class="muted">Histórico imutável de autenticações e alterações administrativas.</p></div>
      </header>
      <mat-card class="table-card">
        @if (loading()) {
          <div class="loading" role="status"><mat-spinner diameter="40" /><span>Carregando auditoria…</span></div>
        } @else if (loadError()) {
          <div class="loading" role="alert"><p>Não foi possível carregar a auditoria.</p><button mat-stroked-button type="button" (click)="load()">Tentar novamente</button></div>
        } @else if (rows().length === 0) {
          <div class="loading" role="status">Nenhum registro de auditoria encontrado.</div>
        } @else {
          <div class="table-scroll">
            <table mat-table [dataSource]="rows()" aria-label="Registros de auditoria">
              <ng-container matColumnDef="occurredAt"><th mat-header-cell *matHeaderCellDef>Data</th><td mat-cell *matCellDef="let row">{{ formatDate(row.occurredAt) }}</td></ng-container>
              <ng-container matColumnDef="actor"><th mat-header-cell *matHeaderCellDef>Ator</th><td mat-cell *matCellDef="let row">{{ row.actorEmail ?? 'Sistema/desconhecido' }}</td></ng-container>
              <ng-container matColumnDef="action"><th mat-header-cell *matHeaderCellDef>Ação</th><td mat-cell *matCellDef="let row">{{ row.action }}</td></ng-container>
              <ng-container matColumnDef="entity"><th mat-header-cell *matHeaderCellDef>Entidade</th><td mat-cell *matCellDef="let row">{{ row.entityType }} {{ row.entityId ?? '' }}</td></ng-container>
              <ng-container matColumnDef="ip"><th mat-header-cell *matHeaderCellDef>IP</th><td mat-cell *matCellDef="let row">{{ row.ipAddress ?? '—' }}</td></ng-container>
              <tr mat-header-row *matHeaderRowDef="columns"></tr>
              <tr mat-row *matRowDef="let row; columns: columns"></tr>
            </table>
          </div>
          <mat-paginator [length]="total()" [pageIndex]="page()" [pageSize]="size()"
            [pageSizeOptions]="[20, 50, 100]" (page)="changePage($event)" aria-label="Páginas da auditoria" />
        }
      </mat-card>
    </div>
  `,
  styles: [`
    .table-card { overflow: hidden; }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; }
    .loading { min-height: 260px; display: grid; place-content: center; justify-items: center; gap: 12px; color: var(--text-muted); }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuditComponent {
  private readonly api = inject(ApiService);
  readonly rows = signal<AuditLog[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly page = signal(0);
  readonly size = signal(20);
  readonly total = signal(0);
  readonly columns = ['occurredAt', 'actor', 'action', 'entity', 'ip'];

  constructor() { this.load(); }

  changePage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.size.set(event.pageSize);
    this.load();
  }

  formatDate(value: string): string {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'medium' }).format(new Date(value));
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.api.page<AuditLog>('audit-logs', this.page(), this.size()).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: response => {
        this.rows.set(response.content);
        this.total.set(response.totalElements);
      },
      error: () => this.loadError.set(true)
    });
  }
}
