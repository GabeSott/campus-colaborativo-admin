import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, ValidatorFn, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute } from '@angular/router';
import { debounceTime, distinctUntilChanged, finalize } from 'rxjs';
import { ApiError, Department } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';
import { CrudDefinition, CrudField, CrudResource, EntityRow } from './crud.models';

@Component({
  selector: 'app-crud-page',
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatCardModule, MatCheckboxModule, MatFormFieldModule,
    MatIconModule, MatInputModule, MatPaginatorModule, MatProgressSpinnerModule, MatSelectModule, MatSnackBarModule, MatTableModule],
  template: `
    <div class="page">
      <header class="page-header">
        <div><h1>{{ definition.title }}</h1><p class="muted">Configure os dados utilizados em todo o Campus Participativo.</p></div>
        <button mat-flat-button class="primary" (click)="startCreate()"><mat-icon>add</mat-icon> Adicionar</button>
      </header>

      @if (editorOpen()) {
        <mat-card class="editor">
          <mat-card-header><mat-card-title>{{ editingId() ? 'Editar' : 'Adicionar' }} {{ definition.singular.toLowerCase() }}</mat-card-title></mat-card-header>
          <mat-card-content>
            <form [formGroup]="form" (ngSubmit)="save()" class="form-grid">
              @for (field of definition.fields; track field.key) {
                @if (field.type === 'checkbox') {
                  <mat-checkbox [formControlName]="field.key">{{ field.label }}</mat-checkbox>
                } @else {
                  <mat-form-field appearance="outline">
                    <mat-label>{{ field.label }}</mat-label>
                    @if (field.type === 'select') {
                      <mat-select [formControlName]="field.key">
                        @if (!field.required) { <mat-option [value]="null">Sem departamento</mat-option> }
                        @for (option of field.options ?? []; track option.value) {
                          <mat-option [value]="option.value">{{ option.label }}</mat-option>
                        }
                      </mat-select>
                    } @else {
                      <input matInput [type]="field.type" [formControlName]="field.key" [attr.maxlength]="field.maxLength ?? null">
                    }
                    @if (form.get(field.key)?.hasError('required')) { <mat-error>Campo obrigatório</mat-error> }
                    @if (form.get(field.key)?.hasError('email')) { <mat-error>Informe um e-mail válido</mat-error> }
                    @if (form.get(field.key)?.hasError('minlength')) { <mat-error>Use ao menos 12 caracteres</mat-error> }
                  </mat-form-field>
                }
              }
              <div class="form-actions">
                <button mat-button type="button" (click)="cancel()">Cancelar</button>
                <button mat-flat-button class="primary" type="submit" [disabled]="saving()">
                  {{ saving() ? 'Salvando…' : 'Salvar' }}
                </button>
              </div>
            </form>
          </mat-card-content>
        </mat-card>
      }

      @if (mfaSetup(); as setup) {
        <mat-card class="mfa-setup" role="status">
          <mat-card-header><mat-card-title>Configuração MFA — exibição única</mat-card-title></mat-card-header>
          <mat-card-content>
            <p>Cadastre esta chave em um aplicativo autenticador antes de fechar este aviso.</p>
            <code>{{ setup.key }}</code>
            <p class="muted">URI para provisionamento: {{ setup.uri }}</p>
            <button mat-button type="button" (click)="mfaSetup.set(null)">Já cadastrei</button>
          </mat-card-content>
        </mat-card>
      }

      <mat-card class="list-card">
        <div class="list-toolbar">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Buscar</mat-label><mat-icon matPrefix>search</mat-icon>
            <input matInput [formControl]="search" [attr.aria-label]="'Buscar em ' + definition.title">
          </mat-form-field>
          <span class="muted">{{ total() }} registro(s)</span>
        </div>
        @if (loading()) {
          <div class="state"><mat-spinner diameter="36" /></div>
        } @else if (loadError()) {
          <div class="state" role="alert"><p>Não foi possível carregar os registros.</p><button mat-stroked-button (click)="load()">Tentar novamente</button></div>
        } @else if (rows().length === 0) {
          <div class="state"><mat-icon>inbox</mat-icon><p>Nenhum registro encontrado.</p></div>
        } @else {
          <div class="table-scroll">
            <table mat-table [dataSource]="rows()">
              @for (field of tableFields; track field.key) {
                <ng-container [matColumnDef]="field.key">
                  <th mat-header-cell *matHeaderCellDef>{{ field.label }}</th>
                  <td mat-cell *matCellDef="let row">{{ display(row, field) }}</td>
                </ng-container>
              }
              <ng-container matColumnDef="actions">
                <th mat-header-cell *matHeaderCellDef class="actions-cell">Ações</th>
                <td mat-cell *matCellDef="let row" class="actions-cell">
                  @if (!isProtectedUser(row)) {
                    <button mat-icon-button type="button" (click)="startEdit(row)" [attr.aria-label]="'Editar ' + rowLabel(row)"><mat-icon>edit</mat-icon></button>
                  }
                  @if (definition.resource === 'users' && !isProtectedUser(row)) {
                    <button mat-icon-button type="button" (click)="resetMfa(row)" [attr.aria-label]="'Redefinir MFA de ' + rowLabel(row)"><mat-icon>key</mat-icon></button>
                  }
                  @if (!isProtectedUser(row)) {
                    <button mat-icon-button type="button" class="danger" (click)="remove(row)" [attr.aria-label]="'Excluir ' + rowLabel(row)"><mat-icon>delete</mat-icon></button>
                  }
                </td>
              </ng-container>
              <tr mat-header-row *matHeaderRowDef="columns"></tr>
              <tr mat-row *matRowDef="let row; columns: columns"></tr>
            </table>
          </div>
        }
        <mat-paginator [length]="total()" [pageIndex]="page()" [pageSize]="pageSize()"
          [pageSizeOptions]="[20, 50, 100]" (page)="changePage($event)" aria-label="Páginas de registros" />
      </mat-card>
    </div>
  `,
  styles: [`
    .primary { background: var(--brand); color: white; }
    .editor { margin-bottom: 20px; border: 1px solid var(--border); }
    .mfa-setup { margin-bottom: 20px; padding: 12px; border: 2px solid #b66a00; background: #fff8eb; }
    .mfa-setup code { display: block; padding: 12px; margin: 12px 0; font-size: 1.1rem; overflow-wrap: anywhere; background: white; }
    .form-grid { display: grid; grid-template-columns: repeat(2, minmax(220px, 1fr)); gap: 4px 16px; padding-top: 20px; }
    .form-actions { grid-column: 1 / -1; display: flex; justify-content: flex-end; gap: 8px; }
    .list-card { overflow: hidden; }
    .list-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px; border-bottom: 1px solid var(--border); }
    .list-toolbar mat-form-field { width: min(360px, 100%); }
    .table-scroll { overflow-x: auto; }
    table { width: 100%; }
    th { font-weight: 700; color: var(--text-muted); }
    .actions-cell { text-align: right; white-space: nowrap; }
    .danger { color: var(--danger); }
    .state { min-height: 240px; display: grid; place-content: center; justify-items: center; color: var(--text-muted); }
    .state > mat-icon { font-size: 42px; width: 42px; height: 42px; }
    @media (max-width: 720px) { .form-grid { grid-template-columns: 1fr; } .list-toolbar { align-items: flex-start; flex-direction: column; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CrudPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly fb = inject(UntypedFormBuilder);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly snackBar = inject(MatSnackBar);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly editorOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly mfaSetup = signal<{ key: string; uri: string } | null>(null);
  readonly rows = signal<EntityRow[]>([]);
  readonly total = signal(0);
  readonly page = signal(0);
  readonly pageSize = signal(20);
  readonly loadError = signal(false);
  readonly search = new FormControl('', { nonNullable: true });
  readonly definition = this.createDefinition(this.route.snapshot.data['resource'] as CrudResource);
  readonly tableFields = this.definition.fields.filter(field => !field.hideInTable && field.type !== 'password');
  readonly columns = [...this.tableFields.map(field => field.key), 'actions'];
  readonly form: UntypedFormGroup = this.buildForm();
  private loadSequence = 0;

  constructor() {
    this.search.valueChanges.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => {
      this.page.set(0);
      this.load();
    });
    this.loadOptions();
    this.load();
  }

  startCreate(): void {
    this.editingId.set(null);
    this.form.reset({ active: true, role: 'ROLE_ADMIN' });
    this.setPasswordRequired(true);
    this.editorOpen.set(true);
  }

  startEdit(row: EntityRow): void {
    this.editingId.set(row.id);
    const values: Record<string, unknown> = {};
    for (const field of this.definition.fields) {
      values[field.key] = field.type === 'password' ? '' : this.rawValue(row, field.formPath ?? field.key);
    }
    this.form.reset(values);
    this.setPasswordRequired(false);
    this.editorOpen.set(true);
  }

  cancel(): void { this.editorOpen.set(false); this.editingId.set(null); }

  save(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true);
    const body = { ...this.form.getRawValue() } as Record<string, unknown>;
    if (this.definition.resource === 'users' && !body['password']) delete body['password'];
    const id = this.editingId();
    const request = id ? this.api.put<EntityRow>(this.definition.resource, id, body)
      : this.api.post<EntityRow>(this.definition.resource, body);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => {
        const setupKey = response['mfaSetupKey'];
        const setupUri = response['mfaOtpAuthUri'];
        if (typeof setupKey === 'string' && typeof setupUri === 'string') {
          this.mfaSetup.set({ key: setupKey, uri: setupUri });
        }
        this.cancel(); this.notify('Registro salvo com sucesso.'); this.load();
      },
      error: error => this.handleError(error)
    });
  }

  remove(row: EntityRow): void {
    if (!window.confirm(`Excluir este(a) ${this.definition.singular.toLowerCase()}?`)) return;
    this.api.delete(this.definition.resource, row.id).subscribe({
      next: () => { this.notify('Registro excluído.'); this.load(); },
      error: error => this.handleError(error)
    });
  }

  resetMfa(row: EntityRow): void {
    if (!window.confirm('Redefinir o MFA revogará imediatamente todos os tokens deste usuário. Continuar?')) return;
    this.api.post<{ setupKey: string; otpAuthUri: string }>(`users/${row.id}/mfa/reset`, {}).subscribe({
      next: setup => {
        this.mfaSetup.set({ key: setup.setupKey, uri: setup.otpAuthUri });
        this.notify('MFA redefinido. Entregue a nova chave ao usuário por canal seguro.');
      },
      error: error => this.handleError(error)
    });
  }

  display(row: EntityRow, field: CrudField): string {
    const value = this.rawValue(row, field.tablePath ?? field.key);
    if (field.type === 'checkbox') return value ? 'Sim' : 'Não';
    if (field.key === 'role') return value === 'ROLE_ADMIN' ? 'Administrador' : String(value ?? '');
    return String(value ?? '—');
  }

  rowLabel(row: EntityRow): string {
    const field = this.tableFields[0];
    return field ? this.display(row, field) : this.definition.singular.toLowerCase();
  }

  changePage(event: PageEvent): void {
    this.page.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.load();
  }

  load(): void {
    const sequence = ++this.loadSequence;
    this.loading.set(true);
    this.loadError.set(false);
    this.api.page<EntityRow>(this.definition.resource, this.page(), this.pageSize(), this.search.value.trim())
      .pipe(finalize(() => { if (sequence === this.loadSequence) this.loading.set(false); })).subscribe({
      next: result => {
        if (sequence !== this.loadSequence) return;
        if (result.content.length === 0 && result.totalElements > 0 && this.page() > 0) {
          this.page.set(Math.max(0, Math.ceil(result.totalElements / this.pageSize()) - 1));
          this.load();
          return;
        }
        this.rows.set(result.content);
        this.total.set(result.totalElements);
      },
      error: error => {
        if (sequence !== this.loadSequence) return;
        this.loadError.set(true);
        this.handleError(error);
      }
    });
  }

  private loadOptions(): void {
    const departmentField = this.definition.fields.find(field => field.key === 'departmentId');
    if (!departmentField) return;
    this.api.list<Department>('departments').subscribe({
      next: departments => {
        departmentField.options = departments.map(item => ({ value: item.id, label: `${item.acronym} — ${item.name}` }));
        this.changeDetector.markForCheck();
      },
      error: error => this.handleError(error)
    });
  }

  isProtectedUser(row: EntityRow): boolean {
    return this.definition.resource === 'users' && row['bootstrapAdmin'] === true;
  }

  private buildForm(): UntypedFormGroup {
    const controls: Record<string, unknown> = {};
    for (const field of this.definition.fields) {
      const validators: ValidatorFn[] = [];
      if (field.required) validators.push(Validators.required);
      if (field.type === 'email') validators.push(Validators.email);
      if (field.maxLength) validators.push(Validators.maxLength(field.maxLength));
      if (field.type === 'password') validators.push(Validators.minLength(12));
      controls[field.key] = [field.type === 'checkbox' ? true : '', validators];
    }
    return this.fb.group(controls);
  }

  private setPasswordRequired(required: boolean): void {
    const control = this.form.get('password');
    if (!control) return;
    const validators = [Validators.minLength(12), Validators.maxLength(72)];
    if (required) validators.push(Validators.required);
    control.setValidators(validators);
    control.updateValueAndValidity();
  }

  private rawValue(row: EntityRow, path: string): unknown {
    return path.split('.').reduce<unknown>((current, part) => {
      if (current !== null && typeof current === 'object') return (current as Record<string, unknown>)[part];
      return undefined;
    }, row);
  }

  private handleError(error: unknown): void {
    const response = error as HttpErrorResponse;
    const apiError = response.error as ApiError | undefined;
    this.notify(apiError?.message ?? 'Não foi possível concluir a operação.');
  }

  private notify(message: string): void { this.snackBar.open(message, 'Fechar', { duration: 4500 }); }

  private createDefinition(resource: CrudResource): CrudDefinition {
    const definitions: Record<CrudResource, CrudDefinition> = {
      departments: { resource, title: 'Departamentos', singular: 'Departamento', fields: [
        { key: 'acronym', label: 'Sigla', type: 'text', required: true, maxLength: 20 },
        { key: 'name', label: 'Nome', type: 'text', required: true, maxLength: 150 }
      ] },
      locations: { resource, title: 'Locais', singular: 'Local', fields: [
        { key: 'name', label: 'Nome', type: 'text', required: true, maxLength: 150 },
        { key: 'departmentId', label: 'Departamento', type: 'select', required: true, tablePath: 'department.acronym', formPath: 'department.id', options: [] }
      ] },
      situations: { resource, title: 'Situações de desperdício', singular: 'Situação', fields: [
        { key: 'name', label: 'Nome', type: 'text', required: true, maxLength: 180 },
        { key: 'category', label: 'Categoria', type: 'text', required: true, maxLength: 100 }
      ] },
      users: { resource, title: 'Usuários', singular: 'Usuário', fields: [
        { key: 'name', label: 'Nome', type: 'text', required: true, maxLength: 150 },
        { key: 'email', label: 'E-mail', type: 'email', required: true, maxLength: 254 },
        { key: 'position', label: 'Cargo', type: 'text', required: true, maxLength: 100 },
        { key: 'departmentId', label: 'Departamento', type: 'select', tablePath: 'department.acronym', formPath: 'department.id', options: [] },
        { key: 'role', label: 'Permissão', type: 'select', required: true, options: [{ value: 'ROLE_ADMIN', label: 'Administrador' }] },
        { key: 'password', label: 'Senha', type: 'password', requiredOnCreate: true, maxLength: 72, hideInTable: true },
        { key: 'active', label: 'Ativo', type: 'checkbox' }
      ] }
    };
    return definitions[resource];
  }
}
