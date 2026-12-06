import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { ToastService } from './core/toast.service';
import { Icon } from './shared/icon';
import { Logo } from './shared/logo';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, Logo, Icon],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly http = inject(HttpClient);
  protected readonly toasts = inject(ToastService);
  protected readonly me = signal<{ login: string } | null>(null);
  protected readonly apiDown = signal(false);
  protected readonly apiUrl = environment.apiUrl;
  protected readonly onPages = location.hostname.endsWith('github.io') || location.hostname === 'decisions.sdlc-experts.com';

  constructor() {
    this.ping();
  }

  /** Skip link: move focus to the main region without a route change (the base href would turn #main into a navigation). */
  protected skipToMain(e: Event) {
    e.preventDefault();
    document.getElementById('main')?.focus();
  }

  protected ping() {
    this.http.get<{ login: string }>(`${environment.apiUrl}/me`).subscribe({
      next: (me) => {
        this.me.set(me);
        this.apiDown.set(false);
      },
      error: () => this.apiDown.set(true),
    });
  }
}
