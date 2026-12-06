import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Analysis, Conflicts, RepoList, ScanResult, StatusPr } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  readonly base = environment.apiUrl;

  repos(): Promise<RepoList> {
    return firstValueFrom(this.http.get<RepoList>(`${this.base}/repos`));
  }

  scan(repo: string, fresh = false): Promise<ScanResult> {
    return firstValueFrom(this.http.get<ScanResult>(`${this.base}/repos/${repo}/decisions${fresh ? '?fresh=1' : ''}`));
  }

  analyze(repo: string, id: string): Promise<Analysis> {
    return firstValueFrom(this.http.post<Analysis>(`${this.base}/repos/${repo}/decisions/${id}/analysis`, {}));
  }

  conflicts(repo: string, id: string): Promise<Conflicts> {
    return firstValueFrom(this.http.post<Conflicts>(`${this.base}/repos/${repo}/decisions/${id}/conflicts`, {}));
  }

  changeStatus(repo: string, id: string, status: string): Promise<StatusPr> {
    return firstValueFrom(this.http.post<StatusPr>(`${this.base}/repos/${repo}/decisions/${id}/status`, { status }));
  }
}

/** A failure as the UI shows it: plain words + a recovery step, with technical detail kept for "Copy error details". */
export interface UiError {
  message: string;
  details: string;
}

export function toUiError(e: unknown, what: string): UiError {
  if (e instanceof HttpErrorResponse) {
    const body = e.error as { message?: string | string[]; detail?: string } | null;
    const server = [Array.isArray(body?.message) ? body.message.join(', ') : body?.message, body?.detail].filter(Boolean).join(' — ');
    const details = `${e.status} ${e.statusText} ${e.url ?? ''}\n${server || e.message}`.trim();
    if (e.status === 0) return { message: `Couldn’t reach the local API, so ${what} didn’t load. Start it with npm run api, then try again.`, details };
    if (e.status === 400 || e.status === 409) return { message: `${server || 'GitHub refused the change'}. Pick another option and try again.`, details };
    if (e.status === 401 || e.status === 403) return { message: `GitHub didn’t allow access, so ${what} didn’t load. Check the token and app access, then try again.`, details };
    if (e.status === 404) return { message: `GitHub couldn’t find it, so ${what} didn’t load. Refresh the repository and try again.`, details };
    return { message: `GitHub had a problem, so ${what} didn’t load. Try again in a moment.`, details };
  }
  const msg = e instanceof Error ? e.message : String(e);
  return { message: `Something went wrong, so ${what} didn’t load. Try again.`, details: msg };
}
