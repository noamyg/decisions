import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Me {
  login: string;
  /** `github`: this Lens needs sign-in (D-044). `env-token`: a local Lens acting as its `.env` token. */
  auth: 'github' | 'env-token';
}

/** The sign-in pages: they show while signed out and never send a person back to themselves. */
export const AUTH_PAGES = ['/sign-in', '/signed-out', '/not-allowed'];

const onAuthPage = (url: string) => AUTH_PAGES.some((p) => url === p || url.startsWith(`${p}?`));

/** Who Lens acts as, and the API's state: up, down (offline), or asking for sign-in. */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  readonly me = signal<Me | null>(null);
  readonly offline = signal(false);
  readonly signingOut = signal(false);

  ping() {
    this.http.get<Me>(`${environment.apiUrl}/me`).subscribe({
      next: (me) => {
        this.me.set(me);
        this.offline.set(false);
      },
      // A 401 is handled by the interceptor (to the sign-in page); anything else means the API is unreachable.
      error: (e: HttpErrorResponse) => this.offline.set(e.status !== 401),
    });
  }

  /** The API answered 401: the session ended or never started. Go to sign-in, remembering where the person was. */
  signedOut() {
    this.me.set(null);
    this.offline.set(false);
    // The page being opened, when the 401 arrives mid-navigation (on first load the router is still at '/').
    const nav = this.router.currentNavigation();
    const url = nav ? this.router.serializeUrl(nav.finalUrl ?? nav.extractedUrl) : this.router.url;
    if (onAuthPage(url)) return;
    void this.router.navigate(['/sign-in'], { queryParams: url && url !== '/' ? { next: url } : {} });
  }

  /** Where "Sign in with GitHub" goes: the API's login route, which redirects to GitHub (D-045). */
  loginUrl(next: string | null): string {
    const safe = next && next.startsWith('/') && !next.startsWith('//') && !onAuthPage(next) ? next : '/';
    return `${environment.apiUrl}/auth/login?next=${encodeURIComponent(safe)}`;
  }

  /** Sign-out: the API forgets the session and revokes the GitHub token. */
  signOut() {
    this.signingOut.set(true);
    this.http.post(`${environment.apiUrl}/auth/logout`, {}).subscribe({
      next: () => this.afterSignOut(),
      error: () => this.afterSignOut(),
    });
  }

  private afterSignOut() {
    this.signingOut.set(false);
    this.me.set(null);
    void this.router.navigateByUrl('/signed-out');
  }
}

/** Any API call answered 401 sends the person to sign in (D-044). */
export const signInInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(SessionService);
  return next(req).pipe(
    catchError((e: unknown) => {
      if (e instanceof HttpErrorResponse && e.status === 401 && req.url.startsWith(environment.apiUrl)) session.signedOut();
      return throwError(() => e);
    }),
  );
};
