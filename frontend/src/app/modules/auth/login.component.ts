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
        <div class="logo"><mat-icon>bolt</mat-icon></div>
        <p class="eyebrow">Campus Participativo</p>
        <h1>Informação para reduzir o desperdício de energia.</h1>
        <p>Configure o contexto institucional e acompanhe indicadores gerenciais em um único ambiente.</p>
      </section>
      <mat-card class="login-card">
        <mat-card-header><mat-card-title>Acesso administrativo</mat-card-title></mat-card-header>
        <mat-card-content>
          <form [formGroup]="form" (ngSubmit)="submit()">
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>E-mail</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="username">
            </mat-form-field>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Senha</mat-label>
              <input matInput type="password" formControlName="password" autocomplete="current-password">
            </mat-form-field>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Código do autenticador</mat-label>
              <input matInput type="text" inputmode="numeric" maxlength="6" formControlName="mfaCode" autocomplete="one-time-code">
              <mat-hint>Informe os 6 dígitos do aplicativo autenticador.</mat-hint>
            </mat-form-field>
            @if (error()) { <p class="error-text" role="alert">{{ error() }}</p> }
            <button mat-flat-button type="submit" class="submit" [disabled]="form.invalid || loading()">
              {{ loading() ? 'Entrando…' : 'Entrar' }}
            </button>
          </form>
        </mat-card-content>
      </mat-card>
    </main>
  `,
  styles: [`
    .login-page { min-height: 100vh; display: grid; grid-template-columns: 1.2fr minmax(340px, .8fr); align-items: center; gap: 8vw; padding: 8vw; background: linear-gradient(125deg, #eef7f0 0%, #f7f9f7 55%, #dcefe3 100%); }
    .context { max-width: 650px; }
    .logo { width: 58px; height: 58px; display: grid; place-items: center; border-radius: 16px; background: var(--brand); color: white; }
    .eyebrow { color: var(--brand); text-transform: uppercase; letter-spacing: .14em; font-weight: 700; margin-top: 28px; }
    h1 { font-size: clamp(2.4rem, 5vw, 4.7rem); line-height: 1.02; letter-spacing: -.04em; margin: 12px 0 24px; }
    .context > p:last-child { max-width: 560px; font-size: 1.1rem; line-height: 1.6; color: #526158; }
    .login-card { padding: 24px 16px; border-radius: 20px; box-shadow: 0 18px 55px rgba(25, 65, 40, .14); }
    form { padding-top: 24px; display: flex; flex-direction: column; gap: 8px; }
    .error-text { margin: 0 0 4px; color: #b3261e; }
    .submit { width: 100%; height: 48px; background: var(--brand); color: white; }
    @media (max-width: 850px) { .login-page { grid-template-columns: 1fr; padding: 24px; } .context > p:last-child { display: none; } h1 { font-size: 2.4rem; } }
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
    if (this.form.invalid) return;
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
        : 'E-mail, senha ou código do autenticador inválidos.')
    });
  }
}
