import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginResponse, UserIdentity } from '../models/api.models';

const SESSION_KEY = 'campus-admin-session';

interface Session { accessToken: string; expiresAt: string; user: UserIdentity; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = signal<Session | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly authenticated = computed(() => {
    const value = this.session();
    return value !== null && Date.parse(value.expiresAt) > Date.now();
  });

  login(email: string, password: string, mfaCode: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, { email, password, mfaCode }).pipe(
      tap(response => {
        const value: Session = { accessToken: response.accessToken, expiresAt: response.expiresAt, user: response.user };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
        this.session.set(value);
      })
    );
  }

  token(): string | null { return this.authenticated() ? this.session()?.accessToken ?? null : null; }

  logout(): void {
    if (!this.authenticated()) { this.clearSession(); return; }
    this.http.post<void>(`${environment.apiUrl}/auth/logout`, {}).pipe(
      finalize(() => this.clearSession())
    ).subscribe({ error: () => undefined });
  }

  handleUnauthorized(): void { this.clearSession(); }

  private clearSession(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this.session.set(null);
    void this.router.navigate(['/login']);
  }

  private restore(): Session | null {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const value = JSON.parse(raw) as Session;
      if (Date.parse(value.expiresAt) <= Date.now()) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      return value;
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
  }
}
