import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationError, Router, RouterOutlet } from '@angular/router';

const CHUNK_RELOAD_KEY = 'campus-admin-chunk-reload';

function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk .* failed|ChunkLoadError/i.test(message);
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    @if (routeLoadError()) {
      <main class="load-error" role="alert">
        <h1>Não foi possível carregar esta página</h1>
        <p>A versão do aplicativo foi atualizada. Recarregue a página para tentar novamente.</p>
        <button type="button" (click)="reload()">Recarregar</button>
      </main>
    } @else {
      <router-outlet />
    }
  `,
  styles: [`
    .load-error { min-height: 100vh; display: grid; place-content: center; gap: 1rem; padding: 2rem; text-align: center; font-family: sans-serif; }
    .load-error h1, .load-error p { margin: 0; }
    .load-error button { justify-self: center; min-height: 44px; padding: .7rem 1.2rem; border: 0; border-radius: .5rem; background: var(--brand); color: white; cursor: pointer; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  private readonly router = inject(Router);
  readonly routeLoadError = signal(false);

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationEnd) {
        sessionStorage.removeItem(CHUNK_RELOAD_KEY);
        this.routeLoadError.set(false);
      } else if (event instanceof NavigationError && isStaleChunkError(event.error)) {
        if (sessionStorage.getItem(CHUNK_RELOAD_KEY) !== '1') {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
          window.location.reload();
        } else {
          this.routeLoadError.set(true);
        }
      }
    });
  }

  reload(): void {
    sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    window.location.reload();
  }
}
