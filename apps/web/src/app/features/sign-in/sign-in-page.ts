import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { Icon } from '../../shared/icon';

type Kind = 'sign-in' | 'signed-out' | 'not-allowed';

const PROBLEMS: Record<string, string> = {
  denied: 'GitHub sign-in was cancelled. Nothing was shared with Lens.',
  expired: 'That sign-in took too long or was started in another tab. Start it again.',
  failed: 'GitHub didn’t finish the sign-in. Try again in a moment.',
};

/**
 * Lens's own sign-in, signed-out and not-allowed pages (D-045). The only screen that isn't ours is GitHub's
 * own authorization page. Page pattern: a single focused task, one card, one action.
 */
@Component({
  selector: 'app-sign-in-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <section class="wrap">
      <article class="card banded" [attr.aria-labelledby]="'auth-title'">
        <div class="card-band" [class.lilac]="kind() !== 'not-allowed'">
          <span class="sticker">{{ sticker() }}</span>
        </div>
        <div class="card-body">
          <h1 id="auth-title">{{ title() }}</h1>
          @if (problem(); as p) {
            <p class="callout danger" role="alert">{{ p }}</p>
          }
          @switch (kind()) {
            @case ('sign-in') {
              <p>Lens shows the Markdown docs of your repositories. Sign in with GitHub to see the ones GitHub lets you see, and nothing else.</p>
            }
            @case ('signed-out') {
              <p>Your session is closed and Lens no longer holds a GitHub token for you.</p>
            }
            @case ('not-allowed') {
              <p>This Lens is open only to the people its installer listed, and that GitHub account isn’t one of them. Lens kept no session and gave the token back to GitHub.</p>
              <p class="small muted">Signed in to GitHub with another account? Choose it on GitHub’s page.</p>
            }
          }
          <a class="btn btn-cta" [href]="loginUrl()">
            <app-icon name="github" [size]="18" />{{ kind() === 'sign-in' ? 'Sign in with GitHub' : kind() === 'signed-out' ? 'Sign in again' : 'Sign in with another account' }}
          </a>
          <p class="small muted">GitHub asks you to approve the Lens app. Lens never sees your password.</p>
        </div>
      </article>
    </section>
  `,
  styles: `
    :host { display: flex; flex: 1; }
    .wrap { margin: auto; padding: 48px 0; width: 100%; max-width: 480px; }
    .card-body { display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
    h1 { font-size: var(--text-xl); }
    .callout { margin: 0; }
    .btn { margin-top: 8px; }
  `,
})
export class SignInPage {
  private readonly session = inject(SessionService);
  /** Route data. */
  readonly kind = input<Kind>('sign-in');
  /** Query params. */
  readonly next = input<string | null>(null);
  readonly problemCode = input<string | null>(null, { alias: 'problem' });

  protected readonly problem = computed(() => PROBLEMS[this.problemCode() ?? ''] ?? null);
  protected readonly title = computed(() => ({ 'sign-in': 'Sign in to Lens', 'signed-out': 'You’re signed out', 'not-allowed': 'This account can’t use this Lens' })[this.kind()]);
  protected readonly sticker = computed(() => ({ 'sign-in': 'Lens', 'signed-out': 'Signed out', 'not-allowed': 'Not allowed' })[this.kind()]);
  protected readonly loginUrl = computed(() => this.session.loginUrl(this.next()));

  constructor() {
    // A local Lens on its .env token has no sign-in: these pages lead home.
    const router = inject(Router);
    effect(() => {
      if (this.session.me()?.auth === 'env-token') void router.navigateByUrl('/');
    });
  }
}
