import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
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
  imports: [MatCardModule, MatPaginatorModule, MatProgressSpinnerModule, MatTableModule],
  template: `
    <div class="page">
      <header class="page-header">
        <div><h1>Auditoria</h1><p class="muted">Histórico imutável de autenticações e alterações administrativas.</p></div>
      </header>
      <mat-card class="table-card">
        @if (loading()) {
          <div class="loading"><mat-spinner diameter="40" /></div>
        } @else {
          <div class="table-scroll">
            <table mat-table [dataSource]="rows()">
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
            [pageSizeOptions]="[20, 50, 100]" (page)="changePage($event)" />
        }
      </mat-card>
    </div>
  `,
  styles: [`
    .table-card { overflow: hidden; }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; }
    .loading { min-height: 260px; display: grid; place-content: center; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AuditComponent {
  private readonly api = inject(ApiService);
  readonly rows = signal<AuditLog[]>([]);
  readonly loading = signal(true);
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

  private load(): void {
    this.loading.set(true);
    this.api.page<AuditLog>('audit-logs', this.page(), this.size()).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe(response => {
      this.rows.set(response.content);
      this.total.set(response.totalElements);
    });
  }
}
