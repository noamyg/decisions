import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { SessionService } from './core/session.service';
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
  protected readonly toasts = inject(ToastService);
  protected readonly session = inject(SessionService);
  protected readonly me = this.session.me;
  protected readonly apiDown = this.session.offline;
  protected readonly apiUrl = environment.apiUrl;
  protected readonly hosted = environment.hosted;
  protected readonly onPages = location.hostname.endsWith('github.io') || location.hostname === 'lens.sdlc-experts.com';

  constructor() {
    this.ping();
  }

  /** Skip link: move focus to the main region without a route change (the base href would turn #main into a navigation). */
  protected skipToMain(e: Event) {
    e.preventDefault();
    document.getElementById('main')?.focus();
  }

  protected ping() {
    this.session.ping();
  }
}
