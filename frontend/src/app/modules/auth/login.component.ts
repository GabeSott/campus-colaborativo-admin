import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule],
  template: `
    <main class="login-page">
      <section class="context">
        <div class="logo" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false"><path d="M13 2 3 14h7l-1 8 12-12h-7l-1-8Z" /></svg>
        </div>
        <p class="eyebrow">Campus Participativo</p>
        <h1>Informação para reduzir o desperdício de energia.</h1>
        <p>Configure o contexto institucional e acompanhe indicadores gerenciais em um único ambiente.</p>
      </section>
      <mat-card class="login-card">
        <mat-card-content>
          <h2>Acesso administrativo</h2>
          <p class="form-intro">Informe e-mail, senha e o código de seis dígitos do autenticador.</p>
          <form [formGroup]="form" (ngSubmit)="submit()">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>E-mail</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="username">
              @if (form.controls.email.touched && form.controls.email.hasError('required')) { <mat-error>Informe o e-mail.</mat-error> }
              @if (form.controls.email.touched && form.controls.email.hasError('email')) { <mat-error>Informe um e-mail válido.</mat-error> }
            </mat-form-field>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Senha</mat-label>
              <input matInput type="password" formControlName="password" autocomplete="current-password">
              @if (form.controls.password.touched && form.controls.password.hasError('required')) { <mat-error>Informe a senha.</mat-error> }
            </mat-form-field>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Código do autenticador</mat-label>
              <input matInput type="text" inputmode="numeric" maxlength="6" formControlName="mfaCode" autocomplete="one-time-code">
              <mat-hint>Informe os 6 dígitos do aplicativo autenticador.</mat-hint>
              @if (form.controls.mfaCode.touched && form.controls.mfaCode.invalid) { <mat-error>Digite os 6 dígitos do código.</mat-error> }
            </mat-form-field>
            @if (error()) { <p class="error-text" role="alert">{{ error() }}</p> }
            <button mat-flat-button type="submit" class="submit" [disabled]="loading()">
              {{ loading() ? 'Entrando…' : 'Entrar' }}
            </button>
          </form>
        </mat-card-content>
      </mat-card>
    </main>
  `,
  styles: [`
    .login-page { min-height: 100vh; display: grid; grid-template-columns: 1.2fr minmax(320px, .8fr); align-items: center; gap: clamp(24px, 6vw, 96px); padding: clamp(24px, 6vw, 96px); background: var(--surface); }
    .context { max-width: 650px; }
    .logo { width: 58px; height: 58px; display: grid; place-items: center; border-radius: 16px; background: var(--brand); color: white; }
    .logo svg { width: 32px; height: 32px; fill: currentColor; }
    .eyebrow { color: var(--brand); text-transform: uppercase; letter-spacing: .1em; font-weight: 700; margin-top: 28px; }
    h1 { font-size: clamp(2.4rem, 5vw, 4.7rem); line-height: 1.02; letter-spacing: -.04em; margin: 12px 0 24px; }
    .context > p:last-child { max-width: 560px; font-size: 1.1rem; line-height: 1.6; color: var(--text-muted); }
    .login-card { padding: 24px 16px; border: 1px solid var(--border); border-radius: 20px; box-shadow: 0 14px 38px rgba(30, 48, 45, .08); }
    h2 { margin: 0; color: var(--text); font-size: 1.5rem; }
    .form-intro { margin: 8px 0 0; color: var(--text-muted); line-height: 1.5; }
    form { padding-top: 20px; display: flex; flex-direction: column; gap: 8px; }
    .error-text { margin: 0 0 4px; color: var(--danger); }
    .submit { width: 100%; height: 48px; background: var(--brand); color: white; }
    @media (max-width: 850px) { .login-page { grid-template-columns: minmax(0, 1fr); padding: 24px; } .context > p:last-child { display: none; } h1 { font-size: 2.4rem; } }
    @media (max-width: 380px) { .login-page { padding: 16px; } .login-card { padding: 16px 8px; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
    mfaCode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
  });

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    this.auth.login(value.email, value.password, value.mfaCode).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: () => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const safeUrl = returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/dashboard';
        void this.router.navigateByUrl(safeUrl);
      },
      error: response => this.error.set(response.status === 429
        ? 'Muitas tentativas. Aguarde antes de tentar novamente.'
        : response.status === 0 || response.status >= 500
          ? 'Não foi possível conectar ao serviço. Tente novamente em instantes.'
          : 'Não foi possível entrar. Verifique os dados informados.')
    });
  }
}
